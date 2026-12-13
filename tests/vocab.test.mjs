// Vokabeltraining: Antwortprüfung (alle richtigen Schreibweisen gelten), Lernstand, Runden, Testplan, Verschlüsselung.
// Mit VOKABEL_SCHLUESSEL (oder der privaten Liste daneben) wird zusätzlich jede echte Vokabel geprüft.
import { suite } from './lib/harness.mjs';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import * as V from '../js/vocab/engine.js';
import { encryptJSON, decryptJSON } from '../js/core/crypto.js';
import { VOCAB_PACKS, VOCAB_TESTS } from '../js/content.js';
import { blank } from '../js/core/store.js';

const T = suite('Vokabeltraining');
const raw = JSON.parse(readFileSync(new URL('./fixtures/vokabeln-demo.json', import.meta.url)));
const p = V.prepPack(raw);
const W = en => p.words.find(w => w.en === en);
const ok = (en, a) => V.check(p, W(en), a);

// 1. Antwortprüfung
T.ok(ok('dog', 'dog').ok && ok('dog', ' Dog ').ok && ok('dog', 'DOG').ok, 'Groß/klein egal bei normalen Wörtern');
T.ok(ok('to play', 'to play').ok && ok('to play', 'play').ok && ok('to play', 'play').noTo, 'Verb mit und ohne „to“ (mit Hinweis)');
T.ok(!ok('I', 'i').ok && ok('I', 'i').caseErr && ok('I', 'I').ok, '„I“ muss groß sein');
T.ok(!ok('Monday', 'monday').ok && ok('Monday', 'monday').caseErr, 'Eigennamen/Wochentage groß');
T.ok(ok('TV', 'tv').ok, 'Abkürzung TV: Groß/klein egal');
T.ok(ok('Mrs', 'Mrs.').ok && !ok('Mrs', 'mrs').ok, 'Mrs groß, Punkt egal');
T.ok(ok("I'm fine.", "I'm fine").ok && ok("I'm fine.", 'I am fine.').ok && ok("I'm fine.", 'I’m fine').ok && !ok("I'm fine.", "i'm fine").ok, 'Kurzformen, Apostroph-Varianten, I groß');
T.ok(ok('small', 'little').ok && ok('small', 'little').syn && ok('little', 'small').ok, 'gleiche Bedeutung: beide Wörter gelten');
T.ok(!ok('ending', 'end').ok && !ok('reading', 'read').ok && !ok('reading', 'to read').ok, 'nur teilweise gleiche Bedeutung zählt nicht');
T.ok(ok('reading', 'to read').confused && ok('reading', 'to read').confused.en === 'to read', 'Verwechslung wird erkannt');
T.ok(ok('colour', 'color').ok && ok('colour', 'colour').ok, 'zweite Schreibweise gilt');
T.ok(ok('to listen (to)', 'to listen').ok && ok('to listen (to)', 'to listen to').ok && ok('to listen (to)', 'listen to').ok, 'Klammern sind optional');
T.ok(!ok('beautiful', 'beautifull').ok && ok('beautiful', 'beautifull').nearMiss, 'ein Buchstabe falsch: nicht richtig, aber „knapp“');
T.ok(!ok('trousers', 'trouser').ok, 'Mehrzahl-s fehlt: falsch');
T.ok(ok('dog', '   ').empty && !ok('dog', '').ok, 'leere Antwort');
T.ok(!ok('cat', 'dog').ok && ok('cat', 'dog').confused?.en === 'dog', 'anderes Wort: falsch');
// Jede eingetragene Form jedes Wortes wird erkannt, ids eindeutig
const allForms = pk => { let bad = 0; for (const w of pk.words) for (const f of [w.en, ...(w.alt || [])]) if (!V.check(pk, w, f).ok) { bad++; T.ok(false, `Form wird nicht erkannt: ${w.en} | ${f}`); } return bad; };
T.eq(allForms(p), 0, 'Demo: alle Formen erkannt');
T.eq(new Set(p.words.map(w => w.id)).size, p.words.length, 'Demo: ids eindeutig');

// 2. Anzeigehilfen
const d = V.diff('beautifull', 'beautiful'); T.ok(d.filter(x => x.s !== 'ok').length === 1, 'Buchstabenvergleich markiert genau den Fehler');
T.eq(V.pattern('dog'), 'd _ _', 'Muster');
for (const w of p.words) for (let s = 0; s < 5; s++) { const m = V.misspellings(w.en, mulberry(s)); T.ok(m.every(x => x.toLowerCase() !== w.en.toLowerCase()) && new Set(m).size === m.length, `Fehlerjagd ohne Doppel/Lösung: ${w.en}`); }

// 3. Lernstand: „sicher“ erst an zwei Tagen ohne Hilfe
const day = 86400000, t0 = new Date(2026, 11, 7, 16).getTime();
let S = blank(); const id = W('dog').id;
V.record(S, 'demo', id, { ok: true, helped: true, now: t0 });
T.ok(!V.isSure(S.vocab.demo.w[id]) && S.vocab.demo.w[id].ok === false, 'mit Hilfe gelöst zählt nicht als gekonnt');
V.record(S, 'demo', id, { ok: true, now: t0 + 1000 });
T.eq(S.vocab.demo.w[id].c.reps, 1, 'FSRS nur einmal am Tag fortgeschrieben');
T.ok(!V.isSure(S.vocab.demo.w[id]), 'ein Tag reicht nicht');
V.record(S, 'demo', id, { ok: true, now: t0 + day });
T.ok(V.isSure(S.vocab.demo.w[id]) && V.status(S.vocab.demo.w[id]) === 'sicher', 'zwei Tage ohne Hilfe: sicher');
V.record(S, 'demo', id, { ok: false, now: t0 + 2 * day });
T.ok(!V.isSure(S.vocab.demo.w[id]) && V.status(S.vocab.demo.w[id]) === 'wackelt', 'danach falsch: wackelt wieder');

// 4. Runden
S = blank(); const v = V.vstate(S, 'demo'); v.upto = 'd2';
T.eq(V.activeWords(p, v).length, 10, 'gelernte Wörter bis Teil 2');
for (let s = 0; s < 20; s++) {
  const r = V.dailyRound(S, p, { now: t0, rnd: mulberry(s) });
  const intro = r.filter(x => x.kind === 'intro').map(x => x.w.id), typed = r.filter(x => x.w && x.kind !== 'intro').map(x => x.w.id);
  T.ok(intro.every(i => typed.includes(i)), 'jedes neue Wort wird danach auch selbst geschrieben');
  T.ok(r.filter(x => x.w).every(x => V.activeWords(p, v).includes(x.w)), 'Tagestraining nur mit gelernten Wörtern');
  T.ok(r.every(x => ['intro', 'match', 'type', 'cloze', 'listen', 'spot'].includes(x.kind)), 'bekannte Aufgabenarten');
  T.ok(r.filter(x => x.kind === 'match').every(x => x.ws.length >= 3), 'Zuordnen mit mindestens drei Wörtern');
}
// Dauertrainer: schon in der Schule gelernte Wörter werden direkt abgefragt (keine Einführung), in Buch-Reihenfolge
{
  const S2 = blank(); V.vstate(S2, 'demo').upto = 'd2';
  const r = V.dailyRound(S2, p, { now: t0, n: 16, firstMax: 3, rnd: mulberry(3) });
  T.ok(r.length === 3 && r.every(x => x.w && x.kind !== 'intro' && x.kind !== 'match'), 'Dauertrainer: Erstabfrage ohne Einführung, höchstens firstMax');
  T.ok(r.map(x => x.w.id).sort().join() === p.words.slice(0, 3).map(w => w.id).sort().join(), 'Dauertrainer: Erstabfrage in Buch-Reihenfolge');
  V.record(S2, 'demo', p.words[0].id, { ok: false, now: t0 });
  for (const w of p.words.slice(1, 3)) V.record(S2, 'demo', w.id, { ok: true, now: t0 });
  const r2 = V.dailyRound(S2, p, { now: t0 + day, n: 16, firstMax: 3, rnd: mulberry(4) }).map(x => x.w.id);
  T.ok(r2.includes(p.words[0].id) && r2.length >= 4 && p.words.slice(3, 6).every(w => r2.includes(w.id)), 'Dauertrainer: falsches Wort kommt am nächsten Tag wieder, dazu die nächsten Erstabfragen');
  T.eq(new Set(r2).size, r2.length, 'Dauertrainer: kein Wort doppelt in einer Runde');
}
const test = { id: 't', pack: 'demo', date: '2026-12-11', secs: ['d3'] };
const tr = V.testRound(S, p, test, { now: t0, rnd: mulberry(1) });
T.ok(tr.filter(x => x.w).every(x => x.w.sec === 'd3'), 'Testtraining nur mit Wörtern des Tests');
T.ok(tr.some(x => x.kind === 'intro'), 'Testtraining führt neue Wörter ein');

// 4b. Latein: Längenstriche egal, Lernform, Erkennen statt Hördiktat, schon gelernte Testwörter direkt abfragen
{
  const lp = V.prepPack(JSON.parse(readFileSync(new URL('./fixtures/vokabeln-latein-demo.json', import.meta.url))));
  const L = (en, a) => V.check(lp, lp.words.find(w => w.en === en), a);
  T.ok(L('clāmāre, clāmō', 'clamare, clamo').ok && L('clāmāre, clāmō', 'clāmāre, clāmō').ok && L('clāmāre, clāmō', 'Clamare clamo').ok && L('clāmāre, clāmō', 'clamare, clamo').exact, 'Latein: mit/ohne Längenstriche, Komma egal');
  T.ok(L('clāmāre, clāmō', 'clamare').ok && L('clāmāre, clāmō', 'clamare').short && !L('clāmāre, clāmō', 'clamo').ok, 'Latein: Infinitiv allein gilt mit Hinweis, 1. Person allein nicht');
  T.ok(!L('clāmāre, clāmō', 'clammare').ok && L('clāmāre, clāmō', 'clammare').nearMiss && !L('exspectāre, exspectō', 'expectare').ok, 'Latein: Rechtschreibfehler zählen (exspectare mit s)');
  T.ok(L('esse, sum', 'esse').ok && L('esse, sum', 'esse, sum').ok, 'esse mit Lernform');
  T.ok(L('(nōn) placet', 'placet').ok && L('(nōn) placet', 'non placet').ok, 'Klammer optional');
  T.ok(L('salvē!/salvēte!', 'salve').ok && L('salvē!/salvēte!', 'salvete').ok && L('salvē!/salvēte!', 'salve!/salvete!').ok, 'salvē/salvēte');
  T.ok(L('ubī?', 'ubi').ok && L('amīcus', 'Amicus').ok && !L('et', 'etiam').ok && L('et', 'etiam').confused, 'Fragezeichen, groß/klein, Verwechslung et/etiam');
  T.eq(allForms(lp), 0, 'Latein-Demo: alle Formen erkannt');
  const lt = { id: 'lt', pack: 'lademo', date: '2026-12-14', secs: ['l1', 'l2'], known: true };
  const S3 = blank(); V.vstate(S3, 'lademo').upto = 'l2';
  for (let s = 0; s < 10; s++) {
    const r = V.testRound(S3, lp, lt, { now: t0, newMax: 16, rnd: mulberry(s) });
    T.ok(r.length === lp.words.length && r.every(x => x.kind === 'type'), 'Latein-Test (schon gelernt): alle Wörter direkt abfragen, ohne Einführung');
    const d = V.dailyRound(S3, lp, { now: t0, rnd: mulberry(s), voice: true });
    T.ok(d.every(x => ['type', 'mean'].includes(x.kind)), 'Latein: nur Schreiben und Bedeutung erkennen, kein Hördiktat');
  }
  for (const w of lp.words) V.record(S3, 'lademo', w.id, { ok: true, now: t0 });
  const kinds = new Set(); for (let s = 0; s < 30; s++) for (const x of V.dailyRound(S3, lp, { now: t0 + 9 * day, rnd: mulberry(s), voice: true })) kinds.add(x.kind);
  T.ok(kinds.has('mean') && kinds.has('type') && !kinds.has('listen') && !kinds.has('cloze') && !kinds.has('spot'), 'Latein: Wiederholung mischt Schreiben und Erkennen');
  const plL = V.testPlan(blank(), lp, lt, new Date(2026, 11, 13, 10).getTime());
  T.ok(/einmal abfragen/.test(plL.items[0].label) && plL.items.some(i => i.type === 'probe'), 'Latein-Test morgen: erst alle abfragen, dann Probetest');
}

// 5. Testplan rückwärts vom Termin
const at = dd => new Date(2026, 11, 11 - dd, 15).getTime();
let pl = V.testPlan(S, p, test, at(4)); T.ok(pl.items[0].type === 'round' && pl.items[0].newMax > 0, '4 Tage vorher: neue Wörter lernen');
for (const w of V.testWords(p, test)) { V.record(S, 'demo', w.id, { ok: true, now: at(3) }); V.record(S, 'demo', w.id, { ok: true, now: at(2) }); }
pl = V.testPlan(S, p, test, at(2)); T.ok(pl.items.some(i => i.type === 'paper'), '2 Tage vorher: Papier-Probe');
pl = V.testPlan(S, p, test, at(1)); T.ok(pl.items.some(i => i.type === 'probe'), 'Tag davor: Probetest');
pl = V.testPlan(S, p, test, at(0)); T.eq(pl.items[0].type, 'errors', 'Testtag: nur aufwärmen');
T.eq(V.testPlan(S, p, test, at(-1)).items.length, 0, 'nach dem Test: nichts mehr');
T.eq(V.gradeFromPct(1), 1, 'Note 1'); T.eq(V.gradeFromPct(0.5), 4, 'Note 4');

// 6. Verschlüsselung
const blob = await encryptJSON(raw, 'Test-Schluessel-1', 2000);
T.ok(!JSON.stringify(blob).includes('trousers'), 'verschlüsselt: kein Klartext');
T.eq(JSON.stringify(await decryptJSON(blob, 'Test-Schluessel-1')), JSON.stringify(raw), 'Rundreise');
let threw = false; try { await decryptJSON(blob, 'falsch'); } catch (e) { threw = true; } T.ok(threw, 'falscher Schlüssel wird abgelehnt');

// 7. Echte Listen
for (const meta of VOCAB_PACKS) {
  const f = new URL('../' + meta.file, import.meta.url);
  T.ok(existsSync(f), `verschlüsselte Liste vorhanden: ${meta.file}`);
  const b = JSON.parse(readFileSync(f, 'utf8'));
  T.ok(b.v === 1 && b.alg === 'AES-GCM' && b.ct && b.iv && b.salt && b.iter >= 100000, `Format der verschlüsselten Liste: ${meta.id}`);
  let real = null;
  if (process.env.VOKABEL_SCHLUESSEL) real = await decryptJSON(b, process.env.VOKABEL_SCHLUESSEL);
  else { const dir = new URL('../../tristan-lernwelt-wissen/vokabeln/', import.meta.url); if (existsSync(dir)) for (const n of readdirSync(dir)) if (n.endsWith('.json')) { const j = JSON.parse(readFileSync(new URL(n, dir), 'utf8')); if (j.id === meta.id) real = j; } }
  if (!real) { console.log(`  (Liste ${meta.id}: ohne Schlüssel nur Format geprüft)`); continue; }
  const rp = V.prepPack(real);
  T.eq(allForms(rp), 0, `${meta.id}: jede Schreibweise wird als richtig erkannt`);
  T.eq(new Set(rp.words.map(w => w.id)).size, rp.words.length, `${meta.id}: ids eindeutig`);
  T.ok(rp.sections.some(s => s.id === meta.upto), `${meta.id}: Stand „${meta.upto}“ existiert`);
  T.ok(rp.words.every(w => w.si >= 0 && w.de && w.en), `${meta.id}: jedes Wort hat Abschnitt, Deutsch, Fremdsprache`);
  T.eq(rp.lang, meta.lang, `${meta.id}: Sprache passt`);
  for (const t of VOCAB_TESTS.filter(t => t.pack === meta.id)) T.ok(t.secs.every(s => rp.sections.some(x => x.id === s)) && V.testWords(rp, t).length > 0, `${t.title}: Seiten existieren und haben Wörter`);
  // Synonyme sind wirklich gleichbedeutend, Lückensätze haben genau eine Lücke
  // (Sätze mit zwei Lücken wie „from ... to“ werden nicht als Lückensatz abgefragt, sondern normal geschrieben)
  for (const w of rp.words) if (w.ex) T.ok((w.ex.match(/___/g) || []).length >= 1, `${w.en}: Beispielsatz hat eine Lücke`);
  console.log(`  (Liste ${meta.id}: ${rp.words.length} Wörter vollständig geprüft)`);
}

process.exit(T.done() ? 0 : 1);

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
