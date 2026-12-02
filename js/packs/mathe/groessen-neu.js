// Neue Aufgabentypen für die Größen-Saga: Lineal/Zahlenstrahl, Tabelle, Lückentext,
// Diktat (Hören und schreiben), Fehlerzeile antippen, Schritt-für-Schritt-Sachaufgabe.
import { R, pick, shuf } from '../../core/rng.js';
import { NB, TS, fmt, fmt2, pad2, SYS, Q, MIX, F, val, stairs, hm, durTxt, hopsFor, timeline, NAMES } from './groessen-gen.js';

/* ---------- Zahlwörter (für das Diktat) ---------- */
const EINER = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
const ZEHNER = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];
function unter100(n) {
  if (n < 20) return EINER[n];
  const z = Math.floor(n / 10), e = n % 10;
  return (e ? (e === 1 ? 'ein' : EINER[e]) + 'und' : '') + ZEHNER[z];
}
function unter1000(n) {
  const h = Math.floor(n / 100), r = n % 100;
  return (h ? (h === 1 ? 'ein' : EINER[h]) + 'hundert' : '') + (r ? unter100(r) : '');
}
export function zahlwort(n) {
  if (!Number.isInteger(n) || n < 0 || n > 999999) throw new Error('zahlwort: ' + n);
  if (n === 0) return 'null';
  const t = Math.floor(n / 1000), r = n % 1000;
  return (t ? (t === 1 ? 'ein' : unter1000(t)) + 'tausend' : '') + (r ? unter1000(r) : '');
}
const UW = { km: 'Kilometer', m: 'Meter', dm: 'Dezimeter', cm: 'Zentimeter', mm: 'Millimeter', t: 'Tonnen', kg: 'Kilogramm', g: 'Gramm', mg: 'Milligramm', '€': 'Euro', ct: 'Cent', h: 'Stunden', min: 'Minuten', s: 'Sekunden', d: 'Tage' };

function gListen(sk, t) {
  const S = SYS[sk];
  const P = { len: [['km', 'm', 'm'], ['m', 'cm', 'cm'], ['m', 'cm', 'mm']], wt: [['kg', 'g', 'g'], ['t', 'kg', 'kg'], ['kg', 'g', 'g']], eur: [['€', 'ct', 'ct'], ['€', 'ct', '€']], time: [['h', 'min', 'min'], ['min', 's', 's'], ['d', 'h', 'h']] }[sk];
  const [big, small, tgt] = t === 1 ? P[0] : pick(P);
  const ratio = S.f[big] / S.f[small];
  const a = R(2, sk === 'time' ? 9 : 25);
  const r = t === 1 ? R(2, Math.min(ratio - 1, 99)) : R(2, ratio - 1);
  const base = a * S.f[big] + r * S.f[small];
  const say = `${zahlwort(a)} ${UW[big]} ${sk === 'eur' || sk === 'time' ? 'und ' : ''}${zahlwort(r)} ${UW[small]}`;
  const shown = MIX(sk, base, big, small);
  return {
    sys: sk, kind: 'fill', prompt: `Hör genau hin und schreib die Größe in ${UW[tgt]}.`, say,
    text: 'Tippe auf den Lautsprecher. Du kannst ihn so oft antippen, wie du willst.',
    parts: [F(base / S.f[tgt], tgt)],
    hint: `Schreib dir erst beide Teile auf: ${UW[big]} und ${UW[small]}. Dann wandle in ${tgt} um: 1${NB}${big} = ${fmt(ratio)}${NB}${small}.`,
    steps: [`Gesagt wurde: „${say}“, also <b>${shown}</b>.`, `${a}${NB}${big} = ${Q(sk, a * S.f[big], tgt)}` + (small !== tgt ? `, ${r}${NB}${small} = ${Q(sk, r * S.f[small], tgt)}` : `, dazu ${r}${NB}${small}`) + '.', `Zusammen: <b>${Q(sk, base, tgt)}</b>`],
    vis: stairs(sk, big, tgt),
  };
}

/* ---------- Lineal / Zahlenstrahl ---------- */
// ticks: Anzahl Abschnitte, ans: Index des richtigen Strichs, labels: {Index: Text}
function line(o) { return Object.assign({ kind: 'line' }, o); }
function gLine(sk, t) {
  if (sk === 'len') {
    if (t <= 2) {
      const v = R(5, 95); if (v % 10 === 0) return gLine(sk, t); // 0,5 … 9,5 cm in mm
      const say = t === 1 ? `${fmt(v / 10)}${NB}cm` : pick([`${v}${NB}mm`, `${Math.floor(v / 10)}${NB}cm ${v % 10}${NB}mm`]);
      const labels = {}; for (let i = 0; i <= 10; i++) labels[i * 10] = String(i);
      return line({ sys: sk, prompt: 'Tippe auf dem Lineal die richtige Stelle an.', text: `Markiere <b>${say}</b>. Das Lineal zeigt Zentimeter (cm).`, ticks: 100, major: 10, mid: 5, labels, unit: 'cm', ans: v, ansLabel: `${fmt(v / 10)}${NB}cm = ${v}${NB}mm`,
        hint: 'Zwischen zwei Zahlen auf dem Lineal ist 1 cm. Jeder kleine Strich ist 1 mm, also 10 kleine Striche pro cm.',
        steps: ['Lange Striche mit Zahl: ganze Zentimeter. Kleine Striche: Millimeter (10 pro cm).', `${say} = ${Math.floor(v / 10)}${NB}cm ${v % 10}${NB}mm.`, `Also bis zur <b>${Math.floor(v / 10)}</b>, dann noch <b>${v % 10}</b> kleine Striche weiter.`] });
    }
    const v = R(1, 49); if (v % 10 === 0) return gLine(sk, t);
    const base = v * 100; // in m
    const say = pick([`${fmt(base / 1000)}${NB}km`, `${base}${NB}m`, MIX('len', base * 1000, 'km', 'm')]);
    const labels = {}; for (let i = 0; i <= 5; i++) labels[i * 10] = i + `${NB}km`;
    return line({ sys: sk, prompt: 'Tippe auf dem Zahlenstrahl die richtige Stelle an.', text: `Markiere <b>${say}</b>.`, ticks: 50, major: 10, mid: 5, labels, unit: 'km', ans: v, ansLabel: `${fmt(base / 1000)}${NB}km = ${base}${NB}m`,
      hint: 'Zwischen zwei langen Strichen liegt 1 km = 1000 m. Wie viel ist dann ein kleiner Strich?',
      steps: ['10 kleine Abschnitte pro km: Jeder kleine Strich ist 1000 m : 10 = <b>100 m</b>.', `${say} = ${base}${NB}m = ${Math.floor(v / 10)}${NB}km ${(v % 10) * 100}${NB}m.`, `Also bis ${Math.floor(v / 10)}${NB}km, dann noch <b>${v % 10}</b> kleine Striche.`] });
  }
  if (sk === 'wt') {
    const v = R(1, 29); if (v % 10 === 0) return gLine(sk, t);
    const g = v * 100;
    let say, txt, calc = '';
    if (t === 3) {
      const a = R(v + 3, 29); if (a % 10 === 0) return gLine(sk, t);
      const b = (a - v) * 100; say = `${fmt(a / 10)}${NB}kg − ${b}${NB}g`;
      txt = `Rechne erst aus und markiere dann das Ergebnis: <b>${say}</b>.`;
      calc = `${fmt(a / 10)}${NB}kg = ${a * 100}${NB}g, und ${a * 100} − ${b} = ${g}${NB}g.`;
    } else { say = pick(t === 1 ? [`${g}${NB}g`, MIX('wt', g * 1000, 'kg', 'g')] : [`${fmt(g / 1000)}${NB}kg`, `${g}${NB}g`]); txt = `Markiere <b>${say}</b> auf der Waage-Skala.`; }
    const labels = {}; for (let i = 0; i <= 3; i++) labels[i * 10] = i + `${NB}kg`;
    return line({ sys: sk, prompt: 'Tippe auf der Skala die richtige Stelle an.', text: txt, ticks: 30, major: 10, mid: 5, labels, unit: 'kg', ans: v, ansLabel: `${fmt(g / 1000)}${NB}kg = ${g}${NB}g`,
      hint: 'Zwischen 0 kg und 1 kg sind 10 kleine Abschnitte. 1 kg = 1000 g, also ist ein kleiner Strich 100 g.',
      steps: ['Jeder kleine Strich ist 1000 g : 10 = <b>100 g</b>.', calc, `${g}${NB}g = ${MIX('wt', g * 1000, 'kg', 'g')}: also <b>${v}</b> kleine Striche ab der 0.`].filter(Boolean) });
  }
  if (sk === 'eur') {
    const v = R(1, 49); if (v % 10 === 0) return gLine(sk, t);
    const c = v * 10;
    let say, txt;
    if (t === 3) { const a = R(v + 2, 50); if (a % 10 === 0 || a === 50) return gLine(sk, t); say = `${fmt2(a / 10)}${NB}€ − ${(a - v) * 10}${NB}ct`; txt = `Rechne und markiere das Ergebnis: <b>${say}</b>.`; }
    else { say = pick(t === 1 ? [`${fmt2(c / 100)}${NB}€`] : [`${c}${NB}ct`, `${Math.floor(c / 100)}${NB}€ ${c % 100}${NB}ct`]); txt = `Markiere <b>${say}</b>.`; }
    const labels = {}; for (let i = 0; i <= 5; i++) labels[i * 10] = i + `${NB}€`;
    return line({ sys: sk, prompt: 'Tippe auf dem Zahlenstrahl die richtige Stelle an.', text: txt, ticks: 50, major: 10, mid: 5, labels, unit: '€', ans: v, ansLabel: `${fmt2(c / 100)}${NB}€ = ${c}${NB}ct`,
      hint: '1 € = 100 ct. Zwischen zwei Euro-Strichen sind 10 Abschnitte, also ist jeder kleine Strich 10 ct.',
      steps: ['Jeder kleine Strich ist 100 ct : 10 = <b>10 ct</b>.', say === `${fmt2(c / 100)}${NB}€` ? `${say} = <b>${c}${NB}ct</b>.` : `${say} = <b>${fmt2(c / 100)}${NB}€</b> = ${c}${NB}ct.`, `Also bis ${Math.floor(c / 100)}${NB}€, dann noch <b>${v % 10}</b> kleine Striche.`] });
  }
  // Zeit: Zeitstrahl 8:00 bis 12:00 in 5-min-Schritten
  const start = 8 * 60;
  const v = R(1, 47); if (v % 12 === 0) return gLine(sk, t);
  const e = start + v * 5;
  let txt, steps;
  if (t === 1) { txt = `Markiere <b>${hm(e)} Uhr</b>.`; steps = [`${hm(e)} Uhr: erst die volle Stunde ${hm(e - e % 60)}, dann noch ${e % 60} min = <b>${striche((e % 60) / 5)}</b> (je 5 min).`]; }
  else {
    const fwd = t === 2 || rnd2(); const d = R(4, 30) * 5;
    const s = fwd ? e - d : e + d;
    if (s < start || s > start + 240) return gLine(sk, t);
    txt = fwd ? `Es ist <b>${hm(s)} Uhr</b>. Markiere die Uhrzeit <b>${durTxt(d)} später</b>.` : `Es ist <b>${hm(s)} Uhr</b>. Markiere die Uhrzeit <b>${durTxt(d)} früher</b>.`;
    steps = [fwd ? `${hm(s)} + ${durTxt(d)} = <b>${hm(e)} Uhr</b>.` : `${hm(s)} − ${durTxt(d)} = <b>${hm(e)} Uhr</b>.`, `Auf dem Strahl: Stunde ${hm(e - e % 60)}, dann ${striche((e % 60) / 5)} (je 5 min).`];
  }
  const labels = {}; for (let i = 0; i <= 4; i++) labels[i * 12] = (8 + i) + ':00';
  return line({ sys: 'time', prompt: 'Tippe auf dem Zeitstrahl die richtige Stelle an.', text: txt, ticks: 48, major: 12, mid: 6, labels, unit: 'Uhr', ans: v, ansLabel: `${hm(e)} Uhr`,
    hint: 'Zwischen zwei vollen Stunden sind 12 kleine Abschnitte. 60 min : 12 = 5 min pro Strich.',
    steps: ['Jeder kleine Strich ist <b>5 min</b>, der mittlere lange Strich ist halb.', ...steps] });
}
const rnd2 = () => R(0, 1) === 1;
const striche = n => n === 0 ? 'kein kleiner Strich' : n === 1 ? 'ein kleiner Strich' : n + ' kleine Striche';

/* ---------- Tabelle füllen ---------- */
const TAB = {
  len: { 1: ['m', 'dm', 'cm'], 2: ['km', 'm', 'dm'], 3: ['m', 'cm', 'mm'] },
  wt: { 1: ['kg', 'g'], 2: ['t', 'kg', 'g'], 3: ['kg', 'g', 'mg'] },
  eur: { 1: ['€', 'ct'], 2: ['€', 'ct'], 3: ['€', 'ct'] },
  time: { 1: ['h', 'min'], 2: ['h', 'min', 's'], 3: ['d', 'h', 'min'] },
};
function gTable(sk, t) {
  const S = SYS[sk]; const tt = Math.min(3, t); const cols = TAB[sk][tt];
  const big = cols[0], small = cols[cols.length - 1];
  const nRows = tt === 1 ? 2 : 3;
  const rows = [], parts = [], steps = [], used = new Set();
  let guard = 0;
  while (rows.length < nRows && guard++ < 100) {
    let base;
    if (sk === 'eur') base = tt === 1 ? R(2, 40) * 100 : R(105, 4999);
    else if (sk === 'time') base = R(2, tt === 3 ? 5 : 9) * S.f[big];
    else if (tt === 3) base = (R(1, 9) * 10 + R(1, 9)) * S.f[big] / 10;      // z. B. 2,5 m
    else base = R(2, 40) * S.f[big];
    if (sk === 'eur' && tt >= 2 && base % 100 === 0) continue;
    if (used.has(base)) continue;
    const giv = sk === 'time' ? 0 : pick(cols.map((_, i) => i));
    // nur Werte mit höchstens 3 Nachkommastellen
    if (cols.some(u => { const x = base / S.f[u]; return Math.abs(x * 1000 - Math.round(x * 1000)) > 1e-6; })) continue;
    used.add(base);
    const row = cols.map((u, i) => {
      if (i === giv) return { txt: val(sk, base, u) };
      parts.push(F(base / S.f[u], u)); return { f: parts.length - 1 };
    });
    rows.push(row);
    steps.push(`${Q(sk, base, cols[giv])} = ${cols.filter((_, i) => i !== giv).map(u => `<b>${Q(sk, base, u)}</b>`).join(' = ')}`);
  }
  const fac = cols.slice(0, -1).map((u, i) => `1${NB}${u} = ${fmt(S.f[u] / S.f[cols[i + 1]])}${NB}${cols[i + 1]}`).join(', ');
  return { sys: sk, kind: 'fill', prompt: 'Fülle die Umrechnungs-Tabelle aus. In jeder Zeile steht dieselbe Größe.', table: { head: cols, rows }, ansText: steps.join(' · '),
    parts, hint: `${fac}. Nach rechts wird die Einheit kleiner, also die Zahl größer.`, steps: [fac + '.', ...steps], vis: stairs(sk, big, small) };
}

/* ---------- Lückentext mit Wörterbank ---------- */
// [Text mit {Lücke}, Distraktoren]
const CLOZE = {
  len: [['Von km nach m rechnet man {mal} {1000}.', ['geteilt', '100', '10']], ['Wird die Einheit kleiner, wird die Maßzahl {größer}.', ['kleiner', 'gleich']], ['1 m = {10} dm = {100} cm = {1000} mm.', ['60', '10 000']], ['Von mm nach cm teilt man durch {10}, von cm nach m durch {100}.', ['1000', '60']]],
  wt: [['1 t = {1000} kg und 1 kg = {1000} g. Bei Gewichten ist der Faktor immer {1000}.', []], ['Von g nach kg rechnet man {geteilt} durch 1000, das Komma rutscht {3} Stellen nach {links}.', ['mal', '2', 'rechts']], ['Ein Hühnerei wiegt etwa 60 {g}, ein Auto etwa 1 {t}.', ['kg', 'mg']]],
  eur: [['1 € = {100} ct. Nach dem Komma stehen beim Geld immer {zwei} Ziffern.', ['1000', 'drei']], ['3,05 € sind {305} ct, aber 3,50 € sind {350} ct.', ['35', '3050']], ['Rechne beim Geld am besten in {Cent}, dann gibt es kein Komma-Chaos.', ['Euro', 'Metern']]],
  time: [['1 h = {60} min und 1 min = {60} s. Bei der Zeit wird nicht mit {100} gerechnet.', ['10', '24']], ['Ein Tag hat {24} Stunden, eine Woche hat {7} Tage.', ['12', '10', '60']], ['Eine Viertelstunde sind {15} min, eine Dreiviertelstunde sind {45} min.', ['25', '75', '30']], ['2,5 h sind {2 h 30 min}, nicht 2 h 50 min.', ['2 h 5 min', '2 h 50 min']]],
  mix: [['Bevor man zwei Größen addiert, bringt man sie in {dieselbe} Einheit.', ['eine größere', 'keine']], ['Teilt man eine Größe durch eine Größe derselben Art, kommt eine {Anzahl} heraus.', ['Länge', 'Einheit']], ['Beim Runden schaut man auf die Ziffer {rechts} von der Rundungsstelle. Bei 5 bis 9 rundet man {auf}.', ['links', 'ab']]],
};
function gCloze(sk) {
  const L = CLOZE[sk] || CLOZE.mix;
  const [txt, dis] = pick(L);
  const seg = [], gaps = [];
  txt.split(/(\{[^}]+\})/).forEach(p => { if (/^\{.*\}$/.test(p)) { gaps.push(p.slice(1, -1)); seg.push({ gap: gaps.length - 1 }); } else if (p) seg.push(p); });
  const bank = shuf([...new Set([...gaps, ...dis.filter(d => !gaps.includes(d))])]);
  const full = seg.map(s => typeof s === 'string' ? s : `<b>${gaps[s.gap]}</b>`).join('');
  return { sys: sk, kind: 'cloze', prompt: 'Lückentext: Tippe ein Wort und dann die Lücke an. Wörter können auch mehrfach passen.', seg, gaps, bank,
    hint: 'Lies den ganzen Satz einmal laut im Kopf. Welche Umrechnungszahl gehört zu diesen Einheiten?', steps: [full], ansText: full.replace(/<[^>]+>/g, '') };
}

/* ---------- Fehlerzeile antippen ---------- */
function gMarkLine(sk, t) {
  const S = SYS[sk];
  if (sk === 'time') {
    const h = R(2, 5), m = R(5, 55);
    const ok = [`${h}${NB}h ${m}${NB}min`, `= ${h} · 60${NB}min + ${m}${NB}min`, `= ${h * 60}${NB}min + ${m}${NB}min`, `= ${h * 60 + m}${NB}min`, `= ${fmt((h * 60 + m) * 60)}${NB}s`];
    const bad = pick([[1, `= ${h} · 100${NB}min + ${m}${NB}min`], [2, `= ${h * 100}${NB}min + ${m}${NB}min`], [4, `= ${fmt((h * 60 + m) * 100)}${NB}s`]]);
    const lines = ok.slice(); lines[bad[0]] = bad[1];
    return { sys: sk, kind: 'mark', prompt: 'Eine Zeile dieser Rechnung ist falsch. Tippe sie an.', tokens: lines, ans: [bad[0]], lines: true,
      hint: 'Prüfe jede Zeile einzeln: Wie viele Minuten hat eine Stunde, wie viele Sekunden eine Minute?',
      steps: [`Falsch ist: <b>${bad[1]}</b>`, `Richtig wäre: <b>${ok[bad[0]]}</b>. Denk dran: 1 h = 60 min, 1 min = 60 s.`] };
  }
  const chain = { len: ['km', 'm', 'dm', 'cm'], wt: ['t', 'kg', 'g'], eur: ['€', 'ct'] }[sk];
  const startI = sk === 'len' ? R(0, 1) : 0;
  const units = chain.slice(startI);
  const big = units[0], sm = units[1];
  const ratio = S.f[big] / S.f[sm];
  const a = R(2, 15), r = sk === 'eur' ? R(1, 99) : R(1, ratio - 1);
  const base = a * S.f[big] + r * S.f[sm];
  const first = `${a}${NB}${big} ${r}${NB}${sm}`;
  const lines = [first, `= ${Q(sk, a * S.f[big], sm)} + ${r}${NB}${sm}`, ...units.slice(1).map(u => `= ${Q(sk, base, u)}`)];
  if (sk === 'eur') lines.push(`= ${fmt2(base / 100)}${NB}€`);
  // eine Zeile (nicht die erste) verfälschen
  const idx = R(1, lines.length - 1);
  let wrong;
  if (idx === 1) wrong = sk === 'eur' ? `= ${a * 10}${NB}ct + ${r}${NB}ct` : `= ${Q(sk, a * S.f[big] * 10, sm)} + ${r}${NB}${sm}`;
  if (idx > 1) {
    const realU = sk === 'eur' ? (idx === lines.length - 1 ? '€' : 'ct') : units[idx - 1];
    const factor = pick([10, 0.1]);
    const fake = base * factor;
    wrong = realU === '€' ? `= ${fmt2(fake / 100)}${NB}€` : `= ${Q(sk, fake, realU)}`;
    if (realU === 'ct' && !Number.isInteger(fake)) wrong = `= ${base * 10}${NB}ct`;
  }
  if (!wrong || wrong === lines[idx]) return gMarkLine(sk, t);
  const right = lines[idx];
  lines[idx] = wrong;
  return { sys: sk, kind: 'mark', prompt: 'Eine Zeile dieser Rechnung ist falsch. Tippe sie an.', tokens: lines, ans: [idx], lines: true,
    hint: `Prüfe jede Zeile einzeln mit der Einheiten-Treppe: 1${NB}${big} = ${fmt(ratio)}${NB}${sm}.`,
    steps: [`Falsch ist: <b>${wrong}</b>`, `Richtig wäre: <b>${right}</b>.`, 'Tipp für die Arbeit: Bei jeder Zeile kurz prüfen, ob die Zahl zur Einheit passt (kleinere Einheit, größere Zahl).'],
    vis: stairs(sk, big, units[units.length - 1]) };
}

/* ---------- Schritt-für-Schritt-Sachaufgabe ---------- */
function stage(q, parts, hint, steps) { return { q, parts, hint, steps }; }
function gSteps(sk, t) {
  const nm = pick(NAMES);
  if (sk === 'eur') {
    const n = R(3, 9), p = pick([25, 30, 35, 40, 45, 55]), q = R(11, 19) * 5, T = n * p + q, X = T < 450 ? 5 : 10, c = X * 100 - T;
    return { sys: sk, kind: 'steps', prompt: 'Sachaufgabe Schritt für Schritt.', text: `${nm} kauft ${n} Brötchen zu je ${p}${NB}ct und eine Brezel für ${q}${NB}ct und bezahlt mit einem ${X}-€-Schein.`,
      stages: [stage('Was kosten die Brötchen zusammen?', [F(n * p, 'ct')], 'Anzahl mal Preis.', [`${n} · ${p}${NB}ct = <b>${n * p}${NB}ct</b>`]),
        stage('Was kostet alles zusammen?', [F(T, 'ct')], 'Brezel dazurechnen.', [`${n * p} + ${q} = <b>${T}${NB}ct</b>`]),
        stage('Wie viel Rückgeld bekommt ' + nm + '? Gib es in Euro an.', [F(c / 100, '€')], `Schein in Cent: ${X}${NB}€ = ${X * 100}${NB}ct. Dann abziehen.`, [`${X * 100} − ${T} = ${c}${NB}ct = <b>${fmt2(c / 100)}${NB}€</b>`])] };
  }
  if (sk === 'len') {
    const k = R(3, 6), d = pick([400, 600, 800]), pz = pick([100, 200]);
    const L = k * d, P = (k - 1) * pz, tot = L + P;
    return { sys: sk, kind: 'steps', prompt: 'Sachaufgabe Schritt für Schritt.', text: `${nm} läuft im Training ${k}-mal ${d}${NB}m. Zwischen zwei Läufen trabt ${nm} jeweils ${pz}${NB}m locker.`,
      stages: [stage('Wie viele Meter sind die schnellen Läufe zusammen?', [F(L, 'm')], 'Anzahl mal Strecke.', [`${k} · ${d}${NB}m = <b>${L}${NB}m</b>`]),
        stage('Wie viele Trabpausen gibt es?', [F(k - 1, 'Pausen')], `Achtung: Bei ${k} Läufen liegen die Pausen nur dazwischen.`, [`Zwischen ${k} Läufen gibt es <b>${k - 1}</b> Pausen.`]),
        stage('Wie lang ist das ganze Training? Gib es in km an.', [F(tot / 1000, 'km')], `Pausen-Meter dazu, dann in km: 1${NB}km = 1000${NB}m.`, [`${L} + ${k - 1} · ${pz} = ${tot}${NB}m = <b>${fmt(tot / 1000)}${NB}km</b>`])] };
  }
  if (sk === 'wt') {
    const n = R(20, 45), g = pick([80, 100, 120, 125, 150]), pk = 500;
    const tot = n * g, packs = Math.ceil(tot / pk);
    return { sys: sk, kind: 'steps', prompt: 'Sachaufgabe Schritt für Schritt.', text: `Für das Klassenfest kocht die 5b Nudeln für ${n} Personen, ${g}${NB}g pro Person. Nudeln gibt es in ${pk}-g-Packungen.`,
      stages: [stage('Wie viel Gramm Nudeln braucht die Klasse?', [F(tot, 'g')], 'Personen mal Menge pro Person.', [`${n} · ${g}${NB}g = <b>${fmt(tot)}${NB}g</b>`]),
        stage('Wie viel ist das in Kilogramm?', [F(tot / 1000, 'kg')], '1 kg = 1000 g, Komma 3 Stellen nach links.', [`${fmt(tot)}${NB}g = <b>${fmt(tot / 1000)}${NB}kg</b>`]),
        stage('Wie viele Packungen müssen sie kaufen?', [F(packs, 'Packungen')], 'Teilen, und an den Rest denken: Eine angebrochene Packung muss man trotzdem kaufen.', [`${tot} : ${pk} = ${Math.floor(tot / pk)} Rest ${tot % pk}` + (tot % pk ? ` → es fehlt noch etwas, also <b>${packs}</b> Packungen.` : ` → genau <b>${packs}</b> Packungen.`)])] };
  }
  const s = R(7, 15) * 60 + R(0, 11) * 5, dl = R(2, 9) * 5, e = s + dl + R(90, 200);
  const real = s + dl, d = e - real;
  return { sys: 'time', kind: 'steps', prompt: 'Sachaufgabe Schritt für Schritt.', text: `Der Zug soll um ${hm(s)} Uhr abfahren, hat aber ${dl}${NB}min Verspätung. Er kommt um ${hm(e)} Uhr an.`,
    stages: [stage('Wann fährt der Zug wirklich ab?', [F(Math.floor(real / 60), ':', { mod: 24, w: 2 }), F(real % 60, 'Uhr', { w: 2 })], 'Verspätung zur Abfahrtszeit dazurechnen.', [`${hm(s)} + ${dl}${NB}min = <b>${hm(real)} Uhr</b>`]),
      stage('Wie lange dauert die Fahrt?', [F(Math.floor(d / 60), 'h'), F(d % 60, 'min')], 'Zeitstrahl: erst bis zur vollen Stunde, dann volle Stunden, dann Rest.', [`${hopsFor(real, e).map(([a, b]) => `${hm(a)} → ${hm(b)}: ${durTxt(b - a)}`).join('; ')}`, `Zusammen: <b>${durTxt(d)}</b>`])],
    vis: timeline(hopsFor(real, e)) };
}

export const NEU = { listen: gListen, line: gLine, table: gTable, cloze: gCloze, markline: gMarkLine, steps: gSteps };
export const NEU_NAMES = { listen: 'Diktat: Hören und schreiben', line: 'Lineal und Zahlenstrahl', table: 'Umrechnungs-Tabelle', cloze: 'Lückentext Regeln', markline: 'Fehlerzeile finden', steps: 'Sachaufgabe Schritt für Schritt' };
