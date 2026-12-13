// Latein-Paket: Jede Aufgabe wird tausendfach erzeugt und mit einer unabhängigen Konjugationstabelle nachgeprüft.
// Dazu: Schreibweisen (mit/ohne Längenstriche, groß/klein) werden über die echte Prüfung als richtig erkannt.
import { suite } from './lib/harness.mjs';
import { strip } from './lib/quantity.mjs';
import PACK, { VERBS } from '../js/packs/latein/konjugation.js';
import { checkField } from '../js/core/check.js';

const T = suite('Latein: Konjugation');
const N = Number(process.env.N || 250);
const pl = s => String(s).normalize('NFD').replace(/[̄̆]/g, '').normalize('NFC');
// Unabhängige Konjugation aus dem Infinitiv (ohne Längenstriche)
function conj(inf) {
  const i = pl(inf);
  if (i === 'esse') return ['sum', 'es', 'est', 'sumus', 'estis', 'sunt'];
  const st = i.slice(0, -3), k = i.slice(-3);
  const E = { are: ['o', 'as', 'at', 'amus', 'atis', 'ant'], ere: ['eo', 'es', 'et', 'emus', 'etis', 'ent'], ire: ['io', 'is', 'it', 'imus', 'itis', 'iunt'] }[k];
  if (!E) throw new Error('unbekannter Infinitiv ' + inf);
  return E.map(e => st + e);
}
const PERS = ['1. Person Singular', '2. Person Singular', '3. Person Singular', '1. Person Plural', '2. Person Plural', '3. Person Plural'];
const PRON = [/^ich /, /^du /, /^(er|sie|es|er\/sie\/es) /, /^wir /, /^ihr /, /^sie /];
const deVerb = inf => inf === 'esse' ? ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'] : VERBS.find(v => v.inf === inf).g;
const CLS = { are: 'ā-Konjugation', ere: 'ē-Konjugation', ire: 'ī-Konjugation' };
const clsOf = inf => pl(inf) === 'esse' ? 'Sonderkonjugation (esse)' : CLS[pl(inf).slice(-3)];

// Stichproben gegen die Tabelle aus dem Buch (S. 18)
T.eq(conj('clāmāre').join(), 'clamo,clamas,clamat,clamamus,clamatis,clamant', 'ā-Konjugation wie im Buch');
T.eq(conj('tacēre').join(), 'taceo,taces,tacet,tacemus,tacetis,tacent', 'ē-Konjugation wie im Buch');
T.eq(conj('audīre').join(), 'audio,audis,audit,audimus,auditis,audiunt', 'ī-Konjugation wie im Buch');

function verify(t, where) {
  const c = t.chk || {}; const g = t.g;
  const fs = (t.parts || []).filter(p => p && typeof p === 'object');
  // jede Eingabe-Lösung: mit und ohne Längenstriche, groß und klein
  for (const p of fs) for (const v of [p.acc[0], pl(p.acc[0]), pl(p.acc[0]).toUpperCase(), ' ' + pl(p.acc[0]) + ' ']) T.ok(checkField(p, v).ok, `${where}: „${v}“ wird nicht akzeptiert`);
  for (const p of fs) T.ok(!checkField(p, pl(p.acc[0]) + 's').ok && !checkField(p, pl(p.acc[0]).slice(0, -1)).ok, `${where}: falsche Form wird akzeptiert`);
  const txt = strip(t.text || '');
  if (g === 'bilden' || g === 'latein') {
    T.eq(pl(fs[0].acc[0]), conj(c.inf)[c.p], `${where}: Form falsch`);
    if (g === 'bilden' && t.tier < 3) T.ok(txt.includes(c.inf) && txt.includes(PERS[c.p]), `${where}: Frage passt nicht (${txt})`);
    if (g === 'bilden' && t.tier >= 3) { const m = txt.match(/^(\S+) \(/); T.ok(m && conj(c.inf).includes(pl(m[1])) && txt.endsWith(PERS[c.p]), `${where}: Umformen passt nicht (${txt})`); }
    if (g === 'latein') { const de = txt.replace(/ \(.*\)$/, ''); T.ok(PRON[c.p].test(de) && de.endsWith(deVerb(c.inf)[c.p]), `${where}: deutsche Vorgabe passt nicht zur Form (${de})`); }
  } else if (g === 'bestimmen') {
    if (t.tier < 3) { T.eq(t.opts[t.ans], PERS[conj(c.inf).indexOf(pl(c.form))], `${where}: Person falsch bestimmt`); T.ok(txt.startsWith(c.form), `${where}: Form fehlt in der Frage`); }
    else { T.eq(pl(t.opts[t.ans]), conj(c.inf)[c.p], `${where}: richtige Form falsch`); T.ok(t.opts.filter((o, i) => i !== t.ans).every(o => pl(o) !== conj(c.inf)[c.p]), `${where}: zweite richtige Option`); }
  } else if (g === 'deutsch') {
    const p = conj(c.inf).indexOf(pl(c.form)); T.ok(p >= 0, `${where}: Form gibt es nicht`);
    const a = t.opts[t.ans]; T.ok(PRON[p].test(a) && a.endsWith(deVerb(c.inf)[p]), `${where}: Übersetzung falsch (${a})`);
    T.ok(t.opts.filter(o => PRON[p].test(o) && o.endsWith(' ' + deVerb(c.inf)[p])).length === 1, `${where}: mehrere Übersetzungen passen`);
  } else if (g === 'tabelle') {
    const all = conj(c.inf);
    t.table.rows.forEach((r, i) => { const cell = r[1]; if (cell.f != null) T.eq(pl(t.parts[cell.f].acc[0]), all[i], `${where}: Tabellenfeld ${i + 1} falsch`); else T.eq(pl(strip(cell.txt)), all[i], `${where}: vorgegebene Form ${i + 1} falsch`); T.ok(PRON[i].test(strip(r[2].txt)), `${where}: deutsche Spalte Zeile ${i + 1}`); });
  } else if (g === 'klasse') {
    if (t.tier < 3) T.eq(t.opts[t.ans], clsOf(c.inf), `${where}: Klasse falsch`);
    else { const i = pl(c.inf); T.eq(pl(t.opts[t.ans]), i === 'esse' ? 'es- / s-' : i.slice(0, -2) + '-', `${where}: Präsensstamm falsch`); }
  } else if (g === 'fehler') {
    const all = conj(c.inf);
    t.tokens.forEach((tok, i) => { const f = pl(tok.split(': ')[1]); T.ok(t.ans.includes(i) ? f !== all[i] : f === all[i], `${where}: Zeile ${i + 1} „${tok}“ ${t.ans.includes(i) ? 'ist doch richtig' : 'ist falsch, aber nicht markiert'}`); });
  } else if (g === 'satz') {
    const all = conj(c.inf);
    t.gaps.forEach((gp, k) => T.eq(pl(gp), all[c.ps[k]], `${where}: Lücke ${k + 1} falsch`));
    T.eq(t.bank.map(pl).sort().join(), [...all].sort().join(), `${where}: Wörterbank ist nicht die Tabelle`);
    // Subjekt bzw. Personenangabe passt zur Lösung
    const segTxt = t.seg.map(s => typeof s === 'string' ? s : '¦').join('');
    segTxt.split(/(?<=[.?]) (?=[A-ZĀĒĪŌŪ(])/).forEach((part, k) => {
      const p = c.ps[k]; const hint = part.match(/\((ich|du|wir|ihr)\)/);
      if (hint) T.eq(['ich', 'du', '', 'wir', 'ihr'].indexOf(hint[1]), p, `${where}: Personenangabe passt nicht`);
      else { const pluralSubj = /(^|\s)(servī|amīcī|amīcae|servae|mātrōnae|equī)(\s|\?|$)/i.test(part); T.eq(p, pluralSubj ? 5 : 2, `${where}: Subjekt und Form passen nicht (${part})`); }
    });
  } else if (g === 'paare') {
    t.left.forEach((f, i) => { const p = conj(c.inf).indexOf(pl(f)); const r = t.right[t.pairs[i]]; T.ok(t.tier === 1 ? r === ['1. P. Sg.', '2. P. Sg.', '3. P. Sg.', '1. P. Pl.', '2. P. Pl.', '3. P. Pl.'][p] : PRON[p].test(r) && r.endsWith(deVerb(c.inf)[p]), `${where}: Paar ${f} – ${r} falsch`); });
  } else if (g === 'regel') {
    T.ok(t.opts.length === 4, `${where}: Regel ohne 4 Optionen`);
  } else T.ok(false, `${where}: unbekannter Typ ${g}`);
  T.ok(t.ansText && !/undefined|NaN|null/.test(JSON.stringify(Object.assign({}, t, { gen: 0 }))), `${where}: kaputter Text`);
}

const entries = new Map();
for (const s of PACK.sections) for (const l of s.lv) for (const e of l.mix) entries.set(e[0] + ':' + e[1], e);
for (const b of PACK.boss.tasks) entries.set(b[0] + ':' + b[1], b);
let total = 0;
for (const [, e] of entries) for (const tier of [1, 2, 3, 4]) for (let i = 1; i <= N; i++) {
  const seed = (i * 2246822519 + tier * 131 + e[0].length) >>> 0 || 1; const where = `${e[0]}/${e[1]} Stufe ${tier} Seed ${seed}`;
  let t; try { t = PACK.make(e[0], e[1], tier, null, seed); } catch (err) { T.ok(false, `${where}: Absturz ${err.message}`); continue; }
  total++; verify(t, where);
}
// Alle Verben aus dem Paket sind echte Verben der Lektionen 1–3 und richtig eingeordnet
for (const v of VERBS) T.ok(/(āre|ēre|īre)$/.test(v.inf) && v.g.length === 6, `Verb ${v.inf} vollständig`);
// Merkblatt rendert
T.ok(PACK.sheet().includes('sumus') && PACK.sheet().includes('audiunt'), 'Wissens-Schriftrolle enthält esse und audiunt');
console.log(`  latein-konjugation: ${entries.size} Vorlagen, ${total} Aufgaben unabhängig nachgeprüft`);
process.exitCode = T.done() ? 0 : 1;
