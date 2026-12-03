// Generatoren-Test: Jede Aufgabe wird tausendfach erzeugt und unabhängig nachgerechnet.
import { suite } from './lib/harness.mjs';
import { qty, wordTime, evalExpr, strip, num } from './lib/quantity.mjs';
import { PACKS } from '../js/content.js';
import { checkField, fieldText } from '../js/core/check.js';
import { packSkills } from '../js/core/planner.js';
import { RAID_PACK } from '../js/world/raid.js';

export const typedOf = p => fieldText(p).match(/^[−\d\u202f\u00a0 ,]+/)[0].trim();
const N = Number(process.env.N || 250);
const T = suite('Generatoren');
const BAD = /undefined|NaN|\bnull\b|Infinity|\[object/;
const near = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));
const F = { mm: 1, cm: 10, dm: 100, m: 1000, km: 1e6, mg: 1, g: 1e3, kg: 1e6, t: 1e9, ct: 1, '€': 100, s: 1, min: 60, h: 3600, d: 86400 };
const fields = t => (t.kind === 'steps' ? t.stages.flatMap(s => s.parts) : t.parts || []).filter(p => p && typeof p === 'object');
const allText = t => { const out = []; const walk = (v, k) => { if (k === 'vis' || k === 'gen') return; if (typeof v === 'string') { if (!(k === 'fig' && /svg/.test(v))) out.push(v); } else if (v && typeof v === 'object') for (const [kk, vv] of Object.entries(v)) walk(vv, kk); }; walk(t, ''); return out.join(' ¦ '); };

function structural(t, where) {
  T.ok(!BAD.test(allText(t)), `${where}: verdächtiger Text (${(allText(t).match(new RegExp('.{40}(' + BAD.source + ').{20}')) || [''])[0]})`);
  T.ok(t.prompt && t.skill && t.seed, `${where}: Aufgabe ohne Frage/Thema/Seed`);
  T.ok(t.kind === 'steps' ? t.stages.every(s => s.steps?.length && s.hint) : (t.steps && t.steps.filter(Boolean).length > 0), `${where}: kein Lösungsweg`);
  T.ok(t.kind === 'steps' || t.hint, `${where}: kein Tipp`);
  for (const p of fields(t)) {
    T.ok(Number.isFinite(p.ans) || Array.isArray(p.acc), `${where}: Feld ohne gültige Lösung`);
    if (Number.isFinite(p.ans)) {
      T.ok(p.ans >= 0, `${where}: negative Lösung ${p.ans}`);
      T.ok(Math.abs(p.ans * 1000 - Math.round(p.ans * 1000)) < 1e-6, `${where}: mehr als 3 Nachkommastellen (${p.ans})`);
      // Die eigene Musterlösung muss als richtig erkannt werden
      const typed = fieldText(p).match(/^[−\d\u202f\u00a0 ,]+/)[0].trim();
      T.ok(checkField(p, typed).ok, `${where}: Musterlösung „${typed}“ wird nicht akzeptiert`);
    }
  }
  if (t.kind === 'choice') {
    const o = t.opts.map(x => strip(x));
    T.ok(new Set(o).size === o.length, `${where}: doppelte Antwortoptionen ${o.join(' | ')}`);
    T.ok(Number.isInteger(t.ans) && t.ans >= 0 && t.ans < o.length, `${where}: Lösungsindex außerhalb`);
    T.ok(o.every(x => x.length > 0), `${where}: leere Option`);
  }
  if (t.kind === 'order') {
    T.ok(new Set(t.items).size === t.items.length, `${where}: doppelte Kärtchen`);
    T.ok([...t.ord].sort().join() === t.items.map((_, i) => i).join(), `${where}: Reihenfolge keine Permutation`);
  }
  if (t.kind === 'match') {
    T.ok(new Set(t.right).size === t.right.length && new Set(t.left).size === t.left.length, `${where}: doppelte Zuordnungskarten`);
    T.ok([...t.pairs].sort().join() === t.left.map((_, i) => i).join(), `${where}: Zuordnung keine Permutation`);
  }
  if (t.kind === 'cloze') {
    T.ok(t.gaps.every(g => t.bank.includes(g)), `${where}: Lösungswort fehlt in der Wörterbank`);
    T.ok(new Set(t.bank).size === t.bank.length, `${where}: doppelte Wörter in der Bank`);
  }
  if (t.kind === 'mark') {
    T.ok(t.ans.length >= 1 && t.ans.every(i => i >= 0 && i < t.tokens.length), `${where}: Markier-Lösung außerhalb`);
    T.ok(new Set(t.tokens).size === t.tokens.length, `${where}: doppelte Zeilen`);
  }
  if (t.kind === 'line') T.ok(Number.isInteger(t.ans) && t.ans > 0 && t.ans < t.ticks, `${where}: Zielstrich außerhalb (${t.ans}/${t.ticks})`);
  // Lösungsweg passt zur Lösung: jede Lösungszahl kommt im Lösungsweg vor
  if (t.kind === 'fill' || t.kind === 'steps') {
    const stepsTxt = strip((t.kind === 'steps' ? t.stages.flatMap(s => s.steps) : t.steps).join(' ')).replace(/[  ]/g, ' ');
    for (const p of fields(t)) {
      if (!Number.isFinite(p.ans) || p.ans === 0) continue;
      const n1 = fieldText(p).replace(/ ?[^\d\s,−]+$/, '').replace(/:$/, '').replace(/[  ]/g, ' ').trim();
      const alt = [n1, n1.replace(/^0(\d)$/, '$1'), n1.replace(/,(\d)0$/, ',$1'), String(p.ans).replace('.', ','), n1.replace(/ /g, '')];
      T.ok(alt.some(a => stepsTxt.includes(a)), `${where}: Lösung ${n1} steht nicht im Lösungsweg`);
    }
  }
}

// ---------- unabhängiges Nachrechnen ----------
function verify(t, where) {
  const g = t.g || t.skill.split(':')[0];
  const fs = fields(t);
  const firstStr = (t.parts || []).find(p => typeof p === 'string');
  try {
    if (g === 'conv') {
      const m = strip(firstStr).match(/^(.+) \((\S+)\) =$/);
      const src = /[a-zäöü]$/i.test(m[1]) && !/ (mm|cm|dm|m|km|mg|g|kg|t|ct|€|s|min|h|d)$/.test(m[1]) ? wordTime(m[1]) : qty(m[1]);
      T.ok(near(fs[0].ans * F[m[2]], src.base), `${where}: Umrechnung falsch: ${m[1]} → ${fs[0].ans} ${m[2]}`);
      T.eq(fs[0].suf, m[2], `${where}: Einheit im Feld passt nicht zur Klammer`);
    } else if (g === 'three') {
      const giv = qty(strip(firstStr).replace(/ =$/, '')).base;
      const sum = fs.length === 3 ? [fs[0].ans * 100 + fs[1].ans, fs[2].suf === 'ct' ? fs[2].ans : Math.round(fs[2].ans * 100)] : [Math.round(fs[0].ans * 100), fs[1].ans];
      T.ok(sum.every(v => near(v, giv)), `${where}: drei Schreibweisen passen nicht (${giv} ct)`);
    } else if (g === 'cmp') {
      const [a, b] = strip(t.fig.replace(/<[^>]+>/g, ' ')).split(' ▢ ').map(qty);
      const sym = near(a.base, b.base) ? '=' : a.base < b.base ? '<' : '>';
      T.eq(t.opts[t.ans], sym, `${where}: Vergleichszeichen falsch (${strip(t.fig)})`);
    } else if (g === 'fill') {
      const m = strip(t.fig).match(/^(.+) = ([\d\s,]+) ▢$/); const left = qty(m[1]); const rv = num(m[2]);
      const okUnits = t.opts.filter(u => near(rv * F[u], left.base));
      T.ok(okUnits.length === 1 && okUnits[0] === t.opts[t.ans], `${where}: fehlende Einheit nicht eindeutig/richtig (${strip(t.fig)})`);
    } else if (g === 'order') {
      const v = t.items.map(x => qty(x).base);
      T.ok(new Set(v).size === v.length, `${where}: zwei gleich große Angaben beim Ordnen`);
      const sorted = t.ord.map(i => v[i]);
      T.ok(sorted.every((x, i) => i === 0 || (t.asc ? x > sorted[i - 1] : x < sorted[i - 1])), `${where}: Reihenfolge falsch`);
    } else if (g === 'same') {
      const target = qty(strip(t.fig)).base; const v = t.opts.map(o => evalExpr(o).base);
      T.ok(v.filter(x => near(x, target)).length === 1 && near(v[t.ans], target), `${where}: „gleiche Kärtchen“ nicht eindeutig (${t.opts.join(' | ')})`);
    } else if (g === 'odd') {
      const v = t.opts.map(o => qty(o).base); const odd = v[t.ans]; const rest = v.filter((_, i) => i !== t.ans);
      T.ok(rest.every(x => near(x, rest[0])) && !near(odd, rest[0]), `${where}: Ausreißer nicht eindeutig (${t.opts.join(' | ')})`);
    } else if (g === 'calc') {
      const ex = evalExpr(strip(firstStr).replace(/ =$/, ''));
      const got = fs.reduce((a, p) => a + p.ans * F[p.suf], 0);
      T.ok(near(got, ex.base), `${where}: Rechnung falsch: ${strip(firstStr)} ${fs.map(p => p.ans + ' ' + p.suf).join(' ')}`);
    } else if (g === 'round') {
      const m = strip(firstStr).match(/^(.+?)(?: \((\S+)\))? ≈$/); const v = qty(m[1]);
      const step = /Runde auf (\d+)/.test(t.prompt) ? Number(t.prompt.match(/Runde auf (\d+)/)[1]) * 100 : 100 * F[m[1].trim().split(' ').pop()];
      const r = Math.round(v.base / step) * step;
      T.ok(near(fs[0].ans * F[fs[0].suf], r), `${where}: Runden falsch: ${strip(firstStr)} → ${fs[0].ans}`);
    } else if (g === 'howmany') {
      const m = strip(t.text).match(/passen (.+) in (.+)\?$/);
      T.ok(near(fs[0].ans, qty(m[2]).base / qty(m[1]).base), `${where}: „wie oft“ falsch`);
    } else if (g === 'months') {
      const D = { Januar: 31, Februar: 28, März: 31, April: 30, Mai: 31, Juni: 30, Juli: 31, August: 31, September: 30, Oktober: 31, November: 30, Dezember: 31 };
      T.eq(Number(t.opts[t.ans]), D[strip(t.fig)], `${where}: Monatslänge falsch`);
    } else if (g === 'clock') {
      const tm = strip(t.text).match(/(\d\d):(\d\d) Uhr/g).map(x => { const [h, m] = x.match(/\d\d/g).map(Number); return h * 60 + m; });
      if (/später/.test(t.text)) {
        const dm = strip(t.text).match(/Uhr\. Wie spät ist es (.+) später/)[1]; const d = qty(dm).base / 60;
        T.ok(fs[0].ans === Math.floor((tm[0] + d) / 60) % 24 && fs[1].ans === (tm[0] + d) % 60, `${where}: Uhrzeit danach falsch`);
      } else if (tm.length >= 2) T.ok(fs[0].ans * 60 + fs[1].ans === tm[1] - tm[0], `${where}: Zeitspanne falsch`);
    } else if (g === 'table') {
      for (const row of t.table.rows) {
        const givenIdx = row.findIndex(c => c.txt != null); const base = num(strip(row[givenIdx].txt)) * F[t.table.head[givenIdx]];
        row.forEach((c, i) => { if (c.f != null) T.ok(near(t.parts[c.f].ans * F[t.table.head[i]], base), `${where}: Tabellenwert falsch`); });
      }
    } else if (g === 'line') {
      const [left] = t.ansLabel.split(' = '); let v;
      if (t.unit === 'Uhr') { const [h, m] = left.match(/\d+/g).map(Number); v = (h * 60 + m - 8 * 60) / 5; }
      else { const q = qty(left); const per = { cm: 1, km: 1e5, kg: 1e5, '€': 10 }[t.unit]; v = q.base / per; }
      T.ok(near(v, t.ans), `${where}: Lineal-Ziel passt nicht zur Lösung (${t.ansLabel})`);
      // Was markiert werden soll, muss zur Lösung passen
      const said = strip(t.text).match(/(?:Markiere|Ergebnis:) (.+?)(?:\. Das Lineal| auf der Waage|\.$)/);
      if (said && t.unit !== 'Uhr' && !/−/.test(said[1])) T.ok(near(qty(said[1]).base, qty(left).base), `${where}: „${said[1]}“ ≠ ${left}`);
      if (/−/.test(t.text)) { const e = evalExpr(strip(t.text).match(/: (.+?)\.$/)[1]); T.ok(near(e.base, qty(left).base), `${where}: Rechnung auf dem Strahl falsch`); }
      if (t.unit === 'Uhr' && /später|früher/.test(t.text)) {
        const s = strip(t.text); const [h, m] = s.match(/(\d\d):(\d\d)/).slice(1).map(Number); const d = qty(s.match(/Uhrzeit (.+) (später|früher)/)[1]).base / 60;
        T.ok(8 * 60 + t.ans * 5 === h * 60 + m + (/später/.test(s) ? d : -d), `${where}: Zeitstrahl-Rechnung falsch`);
      }
    } else if (g === 'listen') {
      const v = wordsToQty(t.say); T.ok(near(fs[0].ans * F[fs[0].suf], v), `${where}: Diktat „${t.say}“ ≠ ${fs[0].ans} ${fs[0].suf}`);
    } else if (g === 'markline') {
      // Alle Zeilen außer der falschen müssen denselben Wert haben wie die erste
      const val = s => evalExpr(strip(s).replace(/^= /, '').replace(/(\d+) · (\d+)(\w+)/, (m0, a, b, u) => `${a * b} ${u}`)).base;
      const v0 = qty(t.tokens[0]).base;
      t.tokens.forEach((tok, i) => { if (i === 0) return; const v = val(tok); T.ok(i === t.ans[0] ? !near(v, v0) : near(v, v0), `${where}: Zeile ${i} „${strip(tok)}“ ${i === t.ans[0] ? 'sollte falsch sein' : 'ist falsch, aber nicht markiert'}`); });
    }
  } catch (e) { T.ok(false, `${where}: nicht nachrechenbar (${e.message})`); }
}

// Zahlwörter zurück in Zahlen (unabhängig vom Generator)
const EIN = { null: 0, eins: 1, ein: 1, zwei: 2, drei: 3, vier: 4, 'fünf': 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, 'zwölf': 12, dreizehn: 13, vierzehn: 14, 'fünfzehn': 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19 };
const ZEHN = { zwanzig: 20, 'dreißig': 30, vierzig: 40, 'fünfzig': 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
export function wordNum(w) {
  let total = 0, cur = 0, s = w;
  const take = () => { for (const [k, v] of Object.entries(ZEHN)) if (s.startsWith(k)) { s = s.slice(k.length); return v; } for (const [k, v] of Object.entries(EIN).sort((a, b) => b[0].length - a[0].length)) if (s.startsWith(k)) { s = s.slice(k.length); return v; } throw new Error('Zahlwort: ' + w); };
  while (s.length) {
    if (s.startsWith('tausend')) { total += (cur || 1) * 1000; cur = 0; s = s.slice(7); continue; }
    if (s.startsWith('hundert')) { cur = (cur || 1) * 100; s = s.slice(7); continue; }
    if (s.startsWith('und')) { s = s.slice(3); continue; }
    const v = take();
    if (s.startsWith('und')) { s = s.slice(3); cur += v + take(); } else cur += v;
  }
  return total + cur;
}
const UWF = { Kilometer: 1e6, Meter: 1000, Dezimeter: 100, Zentimeter: 10, Millimeter: 1, Tonnen: 1e9, Kilogramm: 1e6, Gramm: 1e3, Milligramm: 1, Euro: 100, Cent: 1, Stunden: 3600, Minuten: 60, Sekunden: 1, Tage: 86400 };
function wordsToQty(s) { const w = s.replace(/ und /g, ' ').split(' '); let v = 0; for (let i = 0; i < w.length; i += 2) v += wordNum(w[i]) * UWF[w[i + 1]]; return v; }

// ---------- alle Themen aller Pakete ----------
for (const pack of PACKS) {
  const entries = new Map();
  for (const s of pack.sections) for (const l of s.lv) for (const e of l.mix) entries.set(e[0] + ':' + e[1] + ':' + (e[4] || ''), e);
  for (const b of pack.boss.tasks) entries.set(b[0] + ':' + b[1] + ':' + (b[3] || ''), [b[0], b[1], b[2], 1, b[3]]);
  // Themen, die aus „gemischt“ entstehen, auch einzeln (Schwachstellen-Training ruft sie so auf)
  const resolved = new Set();
  let total = 0;
  for (const [, e] of entries) for (const tier of [1, 2, 3, 4]) for (let i = 1; i <= N; i++) {
    const seed = (i * 2654435761 + tier * 97 + e[0].length * 13) >>> 0 || 1;
    let t; const where = `${pack.id} ${e[0]}/${e[1]} Stufe ${tier} Seed ${seed}`;
    try { t = pack.make(e[0], e[1], tier, e[4], seed); } catch (err) { T.ok(false, `${where}: Absturz ${err.message}`); continue; }
    total++; resolved.add(t.skill);
    structural(t, where); verify(t, where);
    const again = pack.make(e[0], e[1], tier, e[4], seed);
    T.ok(JSON.stringify(again) === JSON.stringify(t), `${where}: gleicher Seed ergibt andere Aufgabe`);
  }
  for (const sk of resolved) { const [g, sys] = sk.split(':'); for (const tier of [1, 2, 3]) for (let i = 1; i <= 60; i++) { const seed = i * 7 + tier; try { const t = pack.make(g, sys, tier, null, seed); structural(t, `${pack.id} ${sk} (einzeln) Stufe ${tier} Seed ${seed}`); total++; } catch (err) { T.ok(false, `${pack.id} ${sk} einzeln: Absturz ${err.message}`); } } }
  for (const id of packSkills(pack).keys()) T.ok(pack.skillName(id.split('/')[1]).length > 3, `${id}: kein Name`);
  console.log(`  ${pack.id}: ${entries.size} Aufgabenvorlagen, ${resolved.size} Themen, ${total} Aufgaben erzeugt`);
}

// ---------- Raid-Rechnen (Mitspieler ohne eigene Lernwelt): unabhängig nachgerechnet ----------
{
  const LIM = { k2: [0, 100], k3: [0, 1000], k4: [0, 20000], profi: [0, 20000] };
  let total = 0;
  for (const lvl of RAID_PACK.levels) for (const tier of [1, 2]) for (let i = 1; i <= N * 4; i++) {
    const seed = (i * 2246822519 + tier * 31 + lvl.length) >>> 0 || 1; const where = `raid ${lvl} Stufe ${tier} Seed ${seed}`;
    let t; try { t = RAID_PACK.make('rechnen', lvl, tier, null, seed); } catch (err) { T.ok(false, `${where}: Absturz ${err.message}`); continue; }
    total++; structural(t, where);
    const m = strip(t.parts[0]).replace(/[\u202f\u00a0 ]/g, '').match(/^(\d+)([+−·:])(\d+)=$/);
    T.ok(m, `${where}: Aufgabe nicht lesbar: ${t.parts[0]}`); if (!m) continue;
    const a = +m[1], b = +m[3], ans = t.parts[1].ans;
    const want = m[2] === '+' ? a + b : m[2] === '−' ? a - b : m[2] === '·' ? a * b : a / b;
    T.ok(Number.isInteger(want) && want === ans, `${where}: ${a} ${m[2]} ${b} ≠ ${ans}`);
    T.ok(want >= 0 && want <= LIM[lvl][1] && Math.max(a, b) <= LIM[lvl][1], `${where}: Zahl außerhalb des Bereichs für ${lvl}: ${a} ${m[2]} ${b}`);
    if (lvl === 'k2' || lvl === 'k3') T.ok(!(m[2] === '·' || m[2] === ':') || Math.min(a, b) <= 10 && (m[2] === ':' ? ans <= 10 && b <= 10 : Math.max(a, b) <= 10), `${where}: kein Einmaleins: ${a} ${m[2]} ${b}`);
    T.eq(RAID_PACK.answerText(t), fieldText(t.parts[1]), `${where}: Lösungstext passt nicht`);
    T.ok(JSON.stringify(RAID_PACK.make('rechnen', lvl, tier, null, seed)) === JSON.stringify(t), `${where}: gleicher Seed ergibt andere Aufgabe`);
  }
  console.log(`  raid-rechnen: ${RAID_PACK.levels.length} Niveaus, ${total} Aufgaben erzeugt`);
}
process.exitCode = T.done() ? 0 : 1;
