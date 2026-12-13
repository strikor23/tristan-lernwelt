// Inhaltspaket „Die Formen-Ruinen“ (Latein, Cursus Lektion 1–3): Präsens der ā-, ē-, ī-Konjugation und esse.
// Erstes Kapitel der Latein-Insel. Die Verben sind Grundwortschatz aus Lektion 1–2 (eigene Kurzbedeutungen).
// Geprüft wird ohne Längenstriche: „clamatis“ gilt genauso wie „clāmātis“. Groß/klein ist bei Formen egal.
import { setSeed, newSeed, pick, shuf, R } from '../../core/rng.js';

/* ================= Grammatik ================= */
export const PERS = ['1. Person Singular', '2. Person Singular', '3. Person Singular', '1. Person Plural', '2. Person Plural', '3. Person Plural'];
export const PK = ['1. P. Sg.', '2. P. Sg.', '3. P. Sg.', '1. P. Pl.', '2. P. Pl.', '3. P. Pl.'];
export const PRON = ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie'];
const SIGN = ['-ō', '-s', '-t', '-mus', '-tis', '-nt'];
export const CLS = {
  a: { name: 'ā-Konjugation', kv: 'ā', inf: 'āre', end: ['ō', 'ās', 'at', 'āmus', 'ātis', 'ant'] },
  e: { name: 'ē-Konjugation', kv: 'ē', inf: 'ēre', end: ['eō', 'ēs', 'et', 'ēmus', 'ētis', 'ent'] },
  i: { name: 'ī-Konjugation', kv: 'ī', inf: 'īre', end: ['iō', 'īs', 'it', 'īmus', 'ītis', 'iunt'] },
  esse: { name: 'Sonderkonjugation (esse)', kv: '', inf: 'se' },
};
export const ESSE = ['sum', 'es', 'est', 'sumus', 'estis', 'sunt'];
const ESSE_DE = ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'];

// st = Wortstock ohne Kennvokal, de = Grundbedeutung, g = deutsche Formen (ich … sie)
const VB = (st, cls, de, g) => ({ st, cls, de, g: g.split(','), inf: st + CLS[cls].inf });
export const VERBS = [
  VB('clām', 'a', 'rufen, schreien', 'rufe,rufst,ruft,rufen,ruft,rufen'),
  VB('exspect', 'a', 'warten, erwarten', 'warte,wartest,wartet,warten,wartet,warten'),
  VB('cōgit', 'a', 'denken', 'denke,denkst,denkt,denken,denkt,denken'),
  VB('proper', 'a', 'eilen', 'eile,eilst,eilt,eilen,eilt,eilen'),
  VB('salūt', 'a', 'grüßen', 'grüße,grüßt,grüßt,grüßen,grüßt,grüßen'),
  VB('cess', 'a', 'zögern', 'zögere,zögerst,zögert,zögern,zögert,zögern'),
  VB('st', 'a', 'stehen', 'stehe,stehst,steht,stehen,steht,stehen'),
  VB('dēlect', 'a', 'erfreuen', 'erfreue,erfreust,erfreut,erfreuen,erfreut,erfreuen'),
  VB('apport', 'a', 'mitbringen', 'bringe mit,bringst mit,bringt mit,bringen mit,bringt mit,bringen mit'),
  VB('appropinqu', 'a', 'sich nähern', 'nähere mich,näherst dich,nähert sich,nähern uns,nähert euch,nähern sich'),
  VB('tac', 'e', 'schweigen', 'schweige,schweigst,schweigt,schweigen,schweigt,schweigen'),
  VB('iac', 'e', 'liegen', 'liege,liegst,liegt,liegen,liegt,liegen'),
  VB('tim', 'e', 'fürchten', 'fürchte,fürchtest,fürchtet,fürchten,fürchtet,fürchten'),
  VB('rīd', 'e', 'lachen', 'lache,lachst,lacht,lachen,lacht,lachen'),
  VB('plac', 'e', 'gefallen', 'gefalle,gefällst,gefällt,gefallen,gefallt,gefallen'),
  VB('appār', 'e', 'erscheinen', 'erscheine,erscheinst,erscheint,erscheinen,erscheint,erscheinen'),
  VB('gaud', 'e', 'sich freuen', 'freue mich,freust dich,freut sich,freuen uns,freut euch,freuen sich'),
  VB('pat', 'e', 'offen stehen', 'stehe offen,stehst offen,steht offen,stehen offen,steht offen,stehen offen'),
  VB('ven', 'i', 'kommen', 'komme,kommst,kommt,kommen,kommt,kommen'),
  VB('aud', 'i', 'hören', 'höre,hörst,hört,hören,hört,hören'),
];
export const ESSE_V = { st: '', cls: 'esse', de: 'sein', g: ESSE_DE, inf: 'esse' };
export const forms = v => v.cls === 'esse' ? ESSE.slice() : CLS[v.cls].end.map(e => v.st + e);
export const plain = s => String(s).normalize('NFD').replace(/[̄̆]/g, '').normalize('NFC');
const stem = v => v.cls === 'esse' ? 'es- / s-' : v.st + CLS[v.cls].kv;
const deForm = (v, p) => `${PRON[p]} ${v.g[p]}`;
const deOne = (v, p) => `${p === 2 ? pick(['er', 'sie', 'es']) : PRON[p]} ${v.g[p]}`;
const verbsOf = sys => sys === 'esse' ? [ESSE_V] : VERBS.filter(v => v.cls === sys);
const A = s => [...new Set([s, plain(s)])];
const field = s => ({ acc: A(s), ci: true, w: s.length });

// Wie entsteht die Form? (für Lösungswege)
export function build(v, p) {
  const f = forms(v)[p];
  if (v.cls === 'esse') {
    const how = ['s + u + m (Person-Zeichen -m, u = Sprechvokal)', 'es + s (aus es-s wird es)', 'es + t', 's + u + mus (u = Sprechvokal)', 'es + tis', 's + u + nt (u = Sprechvokal)'][p];
    return `${how} = <b>${f}</b>`;
  }
  const s = stem(v);
  if (v.cls === 'a' && p === 0) return `${s} + ō: ā und ō verschmelzen zu ō → <b>${f}</b>`;
  if (v.cls === 'e' && p === 0) return `${s} + ō: das e bleibt (kurz) erhalten → <b>${f}</b>`;
  if (v.cls === 'i' && p === 0) return `${s} + ō: das i bleibt (kurz) erhalten → <b>${f}</b>`;
  if (v.cls === 'i' && p === 5) return `${s} + nt mit Sprechvokal u: ${plain(v.st)}i-u-nt → <b>${f}</b>`;
  return `${s} + ${SIGN[p].slice(1)} = <b>${f}</b>`;
}
function table(v, hi) {
  const fs = forms(v);
  return `<table class="tbl"><thead><tr><th></th><th>${v.inf}</th><th>${v.de.split(',')[0]}</th></tr></thead><tbody>${fs.map((f, i) => `<tr${i === hi ? ' class="hl"' : ''}><td>${PK[i]}</td><td>${i === hi ? '<b>' + f + '</b>' : f}</td><td>${deForm(v, i)}</td></tr>`).join('')}</tbody></table>`;
}
const clsLine = v => v.cls === 'esse' ? 'esse ist ein Sonderfall (Sonderkonjugation): Der Stamm wechselt zwischen <b>es-</b> und <b>s-</b>.' : `${v.inf} gehört zur <b>${CLS[v.cls].name}</b> (Kennvokal ${CLS[v.cls].kv}). Präsensstamm: <b>${stem(v)}</b>`;
const hintOf = v => v.cls === 'esse' ? 'Sag die Reihe einmal leise auf: sum, es, est, sumus, estis, sunt.' : `Präsensstamm ${stem(v)}, dann das Person-Zeichen: -ō, -s, -t, -mus, -tis, -nt.`;

/* ================= Aufgabentypen ================= */
// Form bilden (eintippen)
function gBilden(sys, t) {
  const v = pick(verbsOf(sys));
  if (t >= 3) {
    // Umformen: Singular ↔ Plural oder andere Person
    const p = R(0, 5), q = t === 3 ? (p + 3) % 6 : pick([0, 1, 2, 3, 4, 5].filter(x => x !== p));
    const f = forms(v)[p], g = forms(v)[q];
    return { kind: 'fill', prompt: 'Forme um.', text: `<b>${f}</b> (${PK[p]}) → ${PERS[q]}`, parts: [field(g)], ansText: g, chk: { inf: v.inf, p: q },
      hint: `${f} kommt von ${v.inf}. ${hintOf(v)}`, steps: [`${f} ist ${PERS[p]} von <b>${v.inf}</b>.`, clsLine(v), `${PERS[q]}: ${build(v, q)}`], vis: table(v, q) };
  }
  const p = t === 1 ? pick([1, 2, 3, 4, 5, 0]) : R(0, 5);
  const f = forms(v)[p];
  return { kind: 'fill', prompt: 'Bilde die Form.', text: `<b>${v.inf}</b> → ${PERS[p]}`, parts: [field(f)], ansText: f, chk: { inf: v.inf, p },
    hint: hintOf(v), steps: [clsLine(v), `${PERS[p]}: Person-Zeichen ${v.cls === 'esse' && p === 0 ? '-m' : SIGN[p]}.`, build(v, p)], vis: table(v, p) };
}
// Form bestimmen (antippen)
function gBestimmen(sys, t) {
  const v = pick(verbsOf(sys)), fs = forms(v);
  if (t >= 3) {
    // Welche Form ist richtig gebildet?
    const p = R(0, 5), right = fs[p];
    const wrong = [...new Set([WRONG[v.cls](v, p), v.cls === 'esse' ? ['som', 'eses', 'ist', 'summus', 'estes', 'sund'][p] : null, ...Object.keys(CLS).filter(c => c !== 'esse' && c !== v.cls).map(c => v.cls === 'esse' ? null : v.st + CLS[c].end[p]), fs[(p + 3) % 6]].filter(Boolean))]
      .filter(x => plain(x) !== plain(right));
    const opts = shuf([right, ...shuf(wrong).slice(0, 3)]);
    return { kind: 'choice', prompt: 'Welche Form ist richtig?', text: `${PERS[p]} von <b>${v.inf}</b>`, opts, ans: opts.indexOf(right), ansText: right, chk: { inf: v.inf, p },
      hint: hintOf(v), steps: [clsLine(v), build(v, p)], vis: table(v, p) };
  }
  const p = R(0, 5), f = fs[p];
  const opts = t === 1 ? PERS.slice() : shuf(PERS.slice());
  return { kind: 'choice', prompt: 'Bestimme die Form: Welche Person?', text: `<b>${f}</b> (von ${v.inf})`, opts, ans: opts.indexOf(PERS[p]), ansText: PERS[p], chk: { inf: v.inf, p, form: f },
    hint: 'Schau aufs Ende: -ō/-m ich, -s du, -t er/sie/es, -mus wir, -tis ihr, -nt sie.', steps: [`Endung von ${f}: ${v.cls === 'esse' && p === 0 ? '-m' : SIGN[p]}`, `Also: <b>${PERS[p]}</b> (${deForm(v, p)})`], vis: table(v, p) };
}
// Latein → Deutsch (antippen)
function gDeutsch(sys, t) {
  const v = pick(verbsOf(sys)), p = R(0, 5), f = forms(v)[p];
  let others = [0, 1, 2, 3, 4, 5].filter(q => q !== p).map(q => deForm(v, q));
  if (t >= 2) { const w = pick(VERBS.filter(x => x !== v && x.cls !== 'esse')); others = others.concat([deForm(w, p)]); }
  const right = deForm(v, p);
  const opts = shuf([right, ...shuf([...new Set(others)].filter(x => x !== right)).slice(0, 3)]);
  return { kind: 'choice', prompt: 'Was heißt das?', text: `<b>${f}</b>`, opts, ans: opts.indexOf(right), ansText: right, chk: { inf: v.inf, p, form: f },
    hint: `${f} kommt von ${v.inf} (${v.de}). Welche Person verrät die Endung?`, steps: [`${f} kommt von <b>${v.inf}</b> = ${v.de}.`, `Endung ${v.cls === 'esse' && p === 0 ? '-m' : SIGN[p]}: ${PERS[p]}.`, `Also: <b>${right}</b>`], vis: table(v, p) };
}
// Deutsch → Latein (eintippen)
function gLatein(sys, t) {
  const v = pick(verbsOf(sys)), p = R(0, 5), f = forms(v)[p], de = deOne(v, p);
  return { kind: 'fill', prompt: 'Übersetze ins Lateinische.', text: `<b>${de}</b>${t >= 3 ? '' : ` (${v.inf})`}`, parts: [field(f)], ansText: f, chk: { inf: v.inf, p },
    hint: t >= 3 ? `Das lateinische Verb heißt ${v.inf}. ${hintOf(v)}` : hintOf(v), steps: [`„${v.de.split(',')[0]}“ heißt <b>${v.inf}</b>.`, `${de.split(' ')[0]} = ${PERS[p]}.`, build(v, p)], vis: table(v, p) };
}
// Ganze Tabelle konjugieren
function gTabelle(sys, t) {
  const v = pick(verbsOf(sys)), fs = forms(v);
  const n = t === 1 ? 3 : t === 2 ? 5 : 6;
  const blank = new Set(shuf([0, 1, 2, 3, 4, 5]).slice(0, n));
  const parts = [], rows = [];
  fs.forEach((f, i) => {
    if (blank.has(i)) { rows.push([{ txt: PK[i] }, { f: parts.length }, { txt: deForm(v, i) }]); parts.push(field(f)); }
    else rows.push([{ txt: PK[i] }, { txt: `<b>${f}</b>` }, { txt: deForm(v, i) }]);
  });
  return { kind: 'fill', prompt: n === 6 ? 'Konjugiere im Präsens. Die ganze Tabelle!' : 'Fülle die Tabelle aus.', text: `<b>${v.inf}</b> (${v.de})`, table: { head: ['', 'Latein', 'Deutsch'], rows }, parts,
    ansText: fs.filter((_, i) => blank.has(i)).join(', '), chk: { inf: v.inf, blank: [...blank].sort() },
    hint: hintOf(v), steps: [clsLine(v), ...fs.map((_, i) => `${PK[i]}: ${build(v, i)}`)], vis: table(v) };
}
// Konjugationsklasse erkennen
const KL = ['ā-Konjugation', 'ē-Konjugation', 'ī-Konjugation', 'Sonderkonjugation (esse)'];
const KI = { a: 0, e: 1, i: 2, esse: 3 };
function gKlasse(sys, t) {
  const v = pick(verbsOf(sys));
  if (t >= 3) {
    const right = v.cls === 'esse' ? 'es- / s-' : stem(v) + '-';
    const opts = shuf(v.cls === 'esse' ? ['es- / s-', 'ess-', 'sum-', 'est-'] : [right, v.st + '-', v.inf + '-', v.st + (v.cls === 'a' ? 'ē' : 'ā') + '-']);
    return { kind: 'choice', prompt: 'Wie lautet der Präsensstamm?', text: `<b>${v.inf}</b>`, opts, ans: opts.indexOf(right), ansText: right, chk: { inf: v.inf },
      hint: 'Präsensstamm = Infinitiv ohne -re (bei esse: ohne -se, und der Stamm wechselt).', steps: [v.cls === 'esse' ? `es-se: Stamm es-, aber auch s- (sum, sumus, sunt).` : `${v.inf} − re = <b>${stem(v)}-</b>`, clsLine(v)] };
  }
  const p = t === 1 ? null : R(1, 5);
  const shown = p == null ? v.inf : forms(v)[p];
  return { kind: 'choice', prompt: 'Zu welcher Konjugationsklasse gehört das Verb?', text: `<b>${shown}</b>${p == null ? '' : ` (${PK[p]})`}`, opts: KL.slice(), ans: KI[v.cls], ansText: KL[KI[v.cls]], chk: { inf: v.inf },
    hint: 'Der Kennvokal am Ende des Präsensstamms verrät die Klasse: ā, ē oder ī. esse ist ein Sonderfall.', steps: [p == null ? '' : `${shown} kommt von ${v.inf}.`, clsLine(v)].filter(Boolean) };
}
// Fehlerjagd in der Tabelle (antippen, was falsch ist)
const WRONG = {
  a: (v, p) => v.st + ['aō', 'is', 'et', 'imus', 'itis', 'unt'][p],
  e: (v, p) => v.st + ['ō', 'ās', 'it', 'imus', 'itis', 'unt'][p],
  i: (v, p) => v.st + ['ō', 'es', 'et', 'ēmus', 'ētis', 'int'][p],
  esse: (v, p) => ['esum', 'ess', 'sut', 'esmus', 'sumtis', 'esunt'][p],
};
function gFehler(sys, t) {
  const v = pick(verbsOf(sys)), fs = forms(v);
  const nBad = t >= 3 ? 2 : 1;
  const bad = shuf(v.cls === 'i' && t === 1 ? [5] : [0, 1, 2, 3, 4, 5]).slice(0, nBad).sort();
  const shown = fs.map((f, i) => bad.includes(i) ? WRONG[v.cls](v, i) : f);
  const tokens = shown.map((f, i) => `${PK[i]}: ${f}`);
  return { kind: 'mark', lines: true, prompt: nBad > 1 ? 'Fehlerjagd: Zwei Formen sind falsch. Tippe beide an.' : 'Fehlerjagd: Eine Form ist falsch. Tippe sie an.', text: `Präsens von <b>${v.inf}</b>`, tokens, ans: bad,
    ansText: bad.map(i => `${PK[i]}: ${shown[i]} → richtig: ${fs[i]}`).join('; '), chk: { inf: v.inf, bad, shown },
    hint: 'Lies jede Form einzeln: Stimmt der Kennvokal? Stimmt das Person-Zeichen?', steps: bad.map(i => `${PK[i]}: nicht ${shown[i]}, sondern ${build(v, i)}`), vis: table(v) };
}
// Lückensatz: passende Form einsetzen
const SUBJ = [['asinus', 'Der Esel', 2], ['amīcus', 'Der Freund', 2], ['amīca', 'Die Freundin', 2], ['servus', 'Der Sklave', 2], ['serva', 'Die Sklavin', 2], ['mātrōna', 'Die Frau', 2], ['equus', 'Das Pferd', 2],
  ['servī', 'Die Sklaven', 5], ['amīcī', 'Die Freunde', 5], ['amīcae', 'Die Freundinnen', 5], ['servae', 'Die Sklavinnen', 5], ['mātrōnae', 'Die Frauen', 5], ['equī', 'Die Pferde', 5]];
const ADV = [['subitō', 'plötzlich'], ['nunc', 'jetzt'], ['iam', 'schon'], ['tum', 'dann'], ['tandem', 'endlich'], ['ibi', 'dort'], ['etiam', 'auch']];
const cap = s => s[0].toUpperCase() + s.slice(1);
function gSatz(sys, t) {
  const v = pick(verbsOf(sys)), fs = forms(v);
  const bank = fs.slice();
  const one = () => {
    if (v.cls === 'esse') {
      const tpl = pick([0, 1, 2]);
      if (tpl === 0) { const s = pick(SUBJ); return { seg: ['Ubi ', null, ` ${s[0]}?`], p: s[2], de: `Wo ${s[2] === 2 ? 'ist' : 'sind'} ${s[1][0].toLowerCase() + s[1].slice(1)}?`, why: `Subjekt ${s[0]} = ${s[1]}: ${s[2] === 2 ? 'Singular' : 'Plural'}` }; }
      if (tpl === 1) { const s = pick(SUBJ); return { seg: [`${cap(s[0])} ibi `, null, '.'], p: s[2], de: `${s[1]} ${s[2] === 2 ? 'ist' : 'sind'} dort.`, why: `Subjekt ${s[0]} = ${s[1]}: ${s[2] === 2 ? 'Singular' : 'Plural'}` }; }
      const p = pick([0, 1, 3, 4]); const fr = [['(ich) Nunc ibi ', null, '.'], ['(du) Ubi ', null, '?'], null, ['(wir) Ibi ', null, '.'], ['(ihr) Cūr nōn ibi ', null, '?']][p];
      return { seg: fr, p, de: ['Jetzt bin ich dort.', 'Wo bist du?', '', 'Wir sind dort.', 'Warum seid ihr nicht dort?'][p], why: `In Klammern steht die Person: ${PRON[p]}` };
    }
    if (t === 1 || pick([0, 1])) { const s = pick(SUBJ), a = pick(ADV); return { seg: [`${cap(s[0])} ${a[0]} `, null, '.'], p: s[2], de: v.g[s[2]].includes(' ') ? '' : `${s[1]} ${v.g[s[2]]} ${a[1]}.`, why: `Subjekt ${s[0]} = ${s[1]}: ${s[2] === 2 ? 'Singular' : 'Plural'}, also ${PERS[s[2]]}` }; }
    const p = pick([0, 1, 3, 4]), a = pick(ADV);
    return { seg: [`(${PRON[p]}) ${cap(a[0])} `, null, '.'], p, de: '', why: `In Klammern steht die Person: ${PRON[p]}` };
  };
  let parts = [one()];
  if (t >= 3) { let b = one(), k = 0; while (b.p === parts[0].p && k++ < 20) b = one(); if (b.p !== parts[0].p) parts.push(b); }
  const seg = [], gaps = [];
  parts.forEach((x, k) => { if (k) seg.push(' '); for (const s of x.seg) if (s === null) { seg.push({ gap: gaps.length }); gaps.push(fs[x.p]); } else seg.push(s); });
  return { kind: 'cloze', prompt: `Setz die passende Form von <b>${v.inf}</b> ein. Erst Wort antippen, dann die Lücke.`, seg, gaps, bank: shuf(bank), ansText: gaps.join(' | '), chk: { inf: v.inf, ps: parts.map(x => x.p) },
    hint: 'Wer tut etwas? Ein Subjekt im Singular (-us, -a) braucht die 3. P. Sg., im Plural (-ī, -ae) die 3. P. Pl.', steps: parts.flatMap(x => [`${x.why} → <b>${fs[x.p]}</b>`, x.de ? `Übersetzt: ${x.de}` : '']).filter(Boolean), vis: table(v) };
}
// Regeln (antippen)
const RULES = {
  a: [['Woraus ist clāmō entstanden?', 'clāmā + ō (Vokale verschmelzen)', ['clām + ō', 'clāmāre + ō', 'clāmā + m']],
    ['Welcher Kennvokal gehört zur ā-Konjugation?', 'ā wie in clāmāre', ['ē wie in tacēre', 'ī wie in venīre', 'u wie in sumus']]],
  e: [['Warum heißt es taceō, aber clāmō?', 'Bei der ē-Konjugation bleibt das e vor dem -ō erhalten.', ['Bei taceō ist das e ein Sprechvokal.', 'taceō ist eine Ausnahme, die man auswendig lernt.', 'Bei der ē-Konjugation heißt das Person-Zeichen -eō statt -ō.']],
    ['Woran erkennst du tacēre als ē-Konjugation?', 'Am Kennvokal ē vor der Infinitiv-Endung -re', ['An der Endung -ō', 'Am Buchstaben t am Anfang', 'An der Endung -nt']]],
  i: [['Warum heißt es audiunt und nicht audint?', 'Das u ist ein Sprechvokal, damit man es besser aussprechen kann.', ['Das u ist das Person-Zeichen der 3. P. Pl.', 'Weil audīre zur ā-Konjugation gehört', 'Das u zeigt an, dass es Vergangenheit ist.']],
    ['Welche Form hat einen Sprechvokal?', 'veniunt', ['venit', 'venīmus', 'venītis']]],
  esse: [['Bei den Präsensformen von esse wechselt der Stamm. Zwischen welchen Stämmen?', 'es- und s-', ['ess- und su-', 'sum- und est-', 'e- und s-']],
    ['Welches Person-Zeichen hat sum in der 1. P. Sg.?', '-m', ['-ō', '-s', '-um']],
    ['Was ist das u in sumus und sunt?', 'ein Sprechvokal', ['der Kennvokal', 'das Zeichen für den Plural', 'das Person-Zeichen']],
    ['Zu welcher Konjugationsklasse gehört esse?', 'Sonderkonjugation', ['ā-Konjugation', 'ē-Konjugation', 'ī-Konjugation']]],
  all: [['Welches Person-Zeichen steht für „wir“?', '-mus', ['-tis', '-nt', '-s']], ['Welches Person-Zeichen steht für „ihr“?', '-tis', ['-mus', '-nt', '-t']],
    ['Welches Person-Zeichen steht für „sie“ (Plural)?', '-nt', ['-t', '-tis', '-mus']], ['Welches Person-Zeichen steht für „du“?', '-s', ['-t', '-ō', '-tis']],
    ['Was zeigt der Kennvokal an?', 'zu welcher Konjugationsklasse das Verb gehört', ['welche Person gemeint ist', 'ob es Singular oder Plural ist', 'wie das Verb auf Deutsch heißt']]],
};
function gRegel(sys) {
  const [q, right, wrong] = pick(RULES[sys].concat(RULES.all));
  const opts = shuf([right, ...wrong]);
  return { kind: 'choice', prompt: 'Grammatik-Check', text: q, opts, ans: opts.indexOf(right), ansText: right, chk: { rule: q },
    hint: 'Denk an die Tabelle aus dem Begleitband: Präsensstamm + Person-Zeichen.', steps: [`Richtig: <b>${right}</b>`, sys === 'esse' ? 'esse: sum, es, est, sumus, estis, sunt. Stamm es- bzw. s-, u = Sprechvokal.' : 'Präsensstamm (mit Kennvokal) + Person-Zeichen -ō, -s, -t, -mus, -tis, -nt.'] };
}
// Paare: Formen den Personen (Stufe 1) oder der deutschen Bedeutung (ab Stufe 2) zuordnen
function gPaare(sys, t) {
  const v = pick(verbsOf(sys)), fs = forms(v);
  const ps = shuf([0, 1, 2, 3, 4, 5]).slice(0, t === 1 ? 4 : 6);
  const left = ps.map(p => fs[p]);
  const rightOf = p => t === 1 ? PK[p] : deForm(v, p);
  const right = shuf(ps.map(rightOf));
  return { kind: 'match', prompt: t === 1 ? 'Ordne jeder Form die Person zu. Erst links antippen, dann rechts.' : 'Ordne jeder Form die Übersetzung zu. Erst links antippen, dann rechts.', text: `Verb: <b>${v.inf}</b>`, left, right, pairs: ps.map(p => right.indexOf(rightOf(p))),
    ansText: ps.map(p => `${fs[p]} = ${rightOf(p)}`).join('; '), chk: { inf: v.inf, ps },
    hint: 'Schau nur aufs Ende: -ō/-m, -s, -t, -mus, -tis, -nt.', steps: ps.map(p => `${fs[p]} → ${rightOf(p)}`), vis: table(v) };
}

const GEN = { bilden: gBilden, bestimmen: gBestimmen, deutsch: gDeutsch, latein: gLatein, tabelle: gTabelle, klasse: gKlasse, fehler: gFehler, satz: gSatz, regel: gRegel, paare: gPaare };
const GN = { bilden: 'Formen bilden', bestimmen: 'Formen bestimmen', deutsch: 'Latein → Deutsch', latein: 'Deutsch → Latein', tabelle: 'Tabelle konjugieren', klasse: 'Konjugationsklasse', fehler: 'Fehlerjagd', satz: 'Lückensatz', regel: 'Grammatik-Regeln', paare: 'Formen zuordnen' };
const SN = { a: 'ā-Konjugation', e: 'ē-Konjugation', i: 'ī-Konjugation', esse: 'esse', mix: 'gemischt' };

export function make(g, sys, tier, key, seed) {
  if (seed == null) seed = newSeed();
  setSeed(seed);
  if (!GEN[g]) throw new Error('Unbekannter Generator ' + g);
  const s = sys === 'mix' ? pick(['a', 'e', 'i', 'esse', 'a', 'e', 'i']) : sys;
  if (!SN[s]) throw new Error('Unbekannte Klasse ' + sys);
  const task = GEN[g](s, Math.max(1, Math.min(4, tier || 1)), key);
  Object.assign(task, { sys: s, g, skill: g + ':' + s, tier, seed, gen: [g, sys, tier, key || null], uid: 'u' + seed.toString(36) + g });
  return task;
}
export const answerText = t => t.ansText;

const L = (name, story, mix) => ({ name, story, mix });
export const PACK = {
  id: 'latein-konjugation',
  subject: 'latein',
  title: 'Die Formen-Ruinen',
  short: 'Konjugation',
  sub: 'Präsens: ā-, ē-, ī-Konjugation und esse',
  villain: 'Morphos',
  prolog: 'Tief in den Ruinen schläft ein Tor aus Stein, bedeckt mit Verbformen. Wer sie richtig liest, öffnet es. <b>Morphos, der Formenfresser</b>, hat die Endungen von den Wänden gekratzt und vertauscht. {mentor}: „{hero}, du kennst die Reihe. Setz die Endungen zurück, Tor für Tor.“',
  make, answerText,
  skillName: k => { const [g, s] = k.split(':'); return `${GN[g] || g} (${SN[s] || s})`; },
  care: () => [pick(['fehler', 'fehler', 'bestimmen']), pick(['a', 'e', 'i', 'esse']), 2],
  ctrl: ['Jede Form nochmal lesen: Stimmt der Kennvokal (ā, ē, ī)?', 'Person-Zeichen richtig: -ō, -s, -t, -mus, -tis, -nt?', 'Bei esse: sum, es, est, sumus, estis, sunt. Bei der ī-Konjugation: -iunt.'],
  sections: [
    { id: 'a', topic: 'ā-Konjugation', name: 'Tor der Rufer', sub: 'clāmāre, exspectāre, properāre …', col: '#c2410c', attack: 'Schrei-Welle', gear: 'Rufer-Horn',
      story: 'Das erste Tor. Auf jedem Stein steht ein Verb mit ā. Morphos hat die Endungen vertauscht, und das Tor bleibt zu.',
      lv: [
        L('Die Steintafeln', '{mentor} wischt den Staub von einer Tafel: „clāmō, clāmās, clāmat … Du weißt, wie es weitergeht.“', [['bilden', 'a', 1, 2], ['bestimmen', 'a', 1, 1], ['tabelle', 'a', 2, 2], ['deutsch', 'a', 1, 1], ['latein', 'a', 2, 1], ['paare', 'a', 1, 1], ['regel', 'a', 1, 1]]),
        L('Knobel: Das Echo', 'Aus dem Gang kommt ein Echo, aber es klingt falsch. Finde die verdrehten Formen.', [['bilden', 'a', 3, 2], ['fehler', 'a', 3, 1], ['bestimmen', 'a', 3, 1], ['satz', 'a', 3, 1], ['latein', 'a', 3, 1], ['tabelle', 'a', 3, 1]]),
      ] },
    { id: 'e', topic: 'ē-Konjugation', name: 'Halle des Schweigens', sub: 'tacēre, timēre, rīdēre …', col: '#0f766e', attack: 'Stille Klinge', gear: 'Schweige-Umhang',
      story: 'Eine Halle, so still, dass man den Staub fallen hört. Hier gilt die ē-Konjugation. Achtung: taceō, nicht tacō!',
      lv: [
        L('Die stummen Wächter', 'Steinwächter mit verschlossenem Mund. Jeder trägt eine Form auf der Brust.', [['bilden', 'e', 1, 2], ['bestimmen', 'e', 1, 1], ['tabelle', 'e', 2, 2], ['deutsch', 'e', 1, 1], ['latein', 'e', 2, 1], ['fehler', 'e', 1, 1], ['regel', 'e', 1, 1]]),
        L('Knobel: Das Lachen im Dunkeln', 'Jemand lacht in der Dunkelheit: rīdet? rīdent? Hör genau hin.', [['bilden', 'e', 3, 2], ['fehler', 'e', 3, 1], ['bestimmen', 'e', 3, 1], ['satz', 'e', 3, 1], ['latein', 'e', 3, 1], ['tabelle', 'e', 3, 1]]),
      ] },
    { id: 'i', topic: 'ī-Konjugation', name: 'Gang der Ankunft', sub: 'venīre, audīre', col: '#1d4ed8', attack: 'Hörsturm', gear: 'Lauscher-Amulett',
      story: 'Ein langer Gang. Schritte kommen näher: veniunt! Merk dir das u: audiunt, veniunt.',
      lv: [
        L('Schritte im Gang', '„Hörst du das?“, flüstert {mentor}. „audiō … audīs … und dann?“', [['bilden', 'i', 1, 2], ['fehler', 'i', 1, 1], ['tabelle', 'i', 2, 2], ['deutsch', 'i', 1, 1], ['latein', 'i', 2, 1], ['regel', 'i', 1, 1], ['bestimmen', 'i', 1, 1]]),
        L('Knobel: Der Sprechvokal', 'Morphos hat das u gestohlen. Ohne u klingt der Gang wie ein Knurren: audint. Hol es zurück.', [['bilden', 'i', 3, 2], ['fehler', 'i', 3, 1], ['bestimmen', 'i', 3, 1], ['satz', 'i', 3, 1], ['tabelle', 'i', 3, 1], ['latein', 'i', 3, 1]]),
      ] },
    { id: 'esse', topic: 'esse', name: 'Kammer des Seins', sub: 'Sonderfall esse: sum, es, est …', col: '#7c3aed', attack: 'Sum-Schlag', gear: 'Kern des Seins',
      story: 'Die innerste Kammer. Hier gelten andere Regeln: esse hat keinen Kennvokal, der Stamm wechselt zwischen es- und s-.',
      lv: [
        L('Sum, es, est', 'Sechs Formen, die man auswendig kann. Morphos wettet, dass du eine vergisst.', [['bilden', 'esse', 1, 2], ['tabelle', 'esse', 2, 1], ['bestimmen', 'esse', 1, 1], ['deutsch', 'esse', 1, 1], ['latein', 'esse', 2, 1], ['satz', 'esse', 1, 1], ['regel', 'esse', 1, 1], ['fehler', 'esse', 1, 1]]),
        L('Knobel: Die falsche Inschrift', 'An der Wand: „esmus“, „sumtis“. Das war Morphos. Räum auf.', [['fehler', 'esse', 3, 1], ['bilden', 'esse', 3, 2], ['tabelle', 'esse', 3, 1], ['satz', 'esse', 3, 1], ['bestimmen', 'esse', 3, 1], ['regel', 'esse', 2, 1]]),
      ] },
    { id: 'mix', topic: 'gemischt', name: 'Das Steintor', sub: 'alles gemischt', col: '#b91c1c', attack: 'Formen-Sturm', gear: 'Tor-Schlüssel',
      story: 'Vor dem großen Tor: alle Klassen durcheinander, so wie im Test.',
      lv: [
        L('Gemischte Runen', 'ā, ē, ī oder esse? Erst erkennen, dann bilden.', [['klasse', 'mix', 1, 1], ['klasse', 'mix', 2, 1], ['bilden', 'mix', 2, 2], ['deutsch', 'mix', 2, 1], ['latein', 'mix', 2, 1], ['bestimmen', 'mix', 2, 1], ['paare', 'mix', 2, 1], ['satz', 'mix', 2, 1]]),
        L('Knobel: Morphos’ Rätsel', 'Morphos flüstert Fragen aus dem Schatten. Nur wer die Regeln kennt, antwortet richtig.', [['klasse', 'mix', 3, 1], ['regel', 'mix', 2, 1], ['latein', 'mix', 3, 2], ['fehler', 'mix', 3, 1], ['satz', 'mix', 3, 1], ['tabelle', 'mix', 3, 1]]),
      ] },
  ],
  boss: { name: 'Morphos', minutes: 15,
    intro: 'Das Tor bebt. Aus dem Staub erhebt sich Morphos, ein Schatten aus tausend vertauschten Endungen. „Du glaubst, du kennst die Formen, {hero}? Beweis es!“',
    tasks: [['tabelle', 'a', 3], ['tabelle', 'esse', 3], ['tabelle', 'e', 3], ['tabelle', 'i', 3], ['bilden', 'mix', 2], ['latein', 'mix', 3], ['latein', 'esse', 2], ['deutsch', 'mix', 2], ['bestimmen', 'mix', 2], ['klasse', 'mix', 1], ['fehler', 'mix', 2], ['satz', 'mix', 2], ['bilden', 'mix', 3], ['regel', 'esse', 1]] },
  sheet: () => {
    const rule = (t, b) => `<section class="pn"><h3>${t}</h3>${b}</section>`;
    const tb = vs => `<div class="scroll"><table class="tbl"><thead><tr><th></th>${vs.map(v => `<th>${v.inf}</th>`).join('')}</tr></thead><tbody>${PK.map((k, i) => `<tr><td>${k}</td>${vs.map(v => `<td>${forms(v)[i]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    return [
      rule('Konjugationsklassen', '<p>Der <b>Kennvokal</b> am Ende des Präsensstamms zeigt die Klasse: clāmā-re → <b>ā</b>-Konjugation, tacē-re → <b>ē</b>-Konjugation, venī-re → <b>ī</b>-Konjugation. es-se ist die <b>Sonderkonjugation</b>.</p>'),
      rule('Person-Zeichen', '<p>-ō (bei esse -m) ich · -s du · -t er/sie/es · -mus wir · -tis ihr · -nt sie</p><p>Form = Präsensstamm + Person-Zeichen: clāmā + mus = clāmāmus</p>'),
      rule('ā-, ē-, ī-Konjugation im Präsens', tb([VERBS[0], VERBS[10], VERBS[19]]) + '<p>clāmō aus clāmā-ō (Vokale verschmelzen). taceō, audiō: e bzw. i bleibt. audiunt: u ist Sprechvokal.</p>'),
      rule('esse: der Sonderfall', tb([ESSE_V]) + '<p>Der Stamm wechselt: <b>es-</b> (es, est, estis) und <b>s-</b> (sum, sumus, sunt). Das u ist ein Sprechvokal, das Person-Zeichen der 1. P. Sg. ist hier <b>-m</b>.</p><p>sum ich bin · es du bist · est er/sie/es ist · sumus wir sind · estis ihr seid · sunt sie sind</p>'),
      rule('Kontroll-Blick im Test', '<ol class="steps"><li>Infinitiv ansehen: āre, ēre oder īre?</li><li>Stamm + Endung, jede Zeile einzeln.</li><li>Stolperfallen: taceō (nicht tacō), audiunt (nicht audint), estis (nicht sumtis).</li></ol>'),
    ].join('');
  },
};
export default PACK;
