// Eingabe-Test: Jede richtige Antwort wird so eingetippt, wie ein Kind sie tippen könnte,
// und muss als richtig erkannt werden. Falsche Antworten müssen abgelehnt werden.
import { suite } from './lib/harness.mjs';
import { PACKS } from '../js/content.js';
import { checkField, checkTextField, parseNum, fieldText, classifyError, nearMissNum } from '../js/core/check.js';

const T = suite('Eingaben');
const fields = t => (t.kind === 'steps' ? t.stages.flatMap(s => s.parts) : t.parts || []).filter(p => p && typeof p === 'object');

function variants(p) {
  const a = p.ans, out = new Set();
  const de = fieldText(p).match(/^[−\d   ,]+/)[0].trim();
  out.add(de); out.add(de.replace(/[   ]/g, '')); out.add(de.replace(/[  ]/g, ' '));
  out.add(String(a)); out.add(String(a).replace('.', ','));
  out.add(' ' + de + ' ');
  if (Number.isInteger(a) && a >= 1000) out.add(String(a).replace(/\B(?=(\d{3})+(?!\d))/g, '.'));      // 12.500
  if (!Number.isInteger(a)) { out.add(String(a).replace('.', ',') + '0'); out.add('0' === String(a)[0] ? String(a).replace('0.', ',') : String(a).replace('.', ',')); }
  if (p.suf && /^[a-zA-Z€]+$/.test(p.suf)) { out.add(de + ' ' + p.suf); out.add(de + p.suf); }
  if (p.mod || p.suf === 'Uhr') { out.add(String(a).padStart(2, '0')); out.add(String(a)); }
  return [...out];
}
function wrongs(p) {
  const a = p.ans; const w = [a + 1, a * 10, a + 0.1];
  if (a !== 0) w.push(a / 10, a * 100);
  return w.filter(x => p.mod ? ((Math.round(x) % p.mod) !== a % p.mod || !Number.isInteger(x)) : Math.abs(x - a) > 1e-9).map(x => String(Math.round(x * 1e6) / 1e6).replace('.', ','));
}

let n = 0;
for (const pack of PACKS) {
  const entries = new Map();
  for (const s of pack.sections) for (const l of s.lv) for (const e of l.mix) entries.set(e[0] + ':' + e[1], e);
  for (const [, e] of entries) for (const tier of [1, 2, 3, 4]) for (let i = 1; i <= 80; i++) {
    const t = pack.make(e[0], e[1], tier, e[4], i * 104729 + tier);
    for (const p of fields(t)) {
      if (!Number.isFinite(p.ans)) continue;
      for (const v of variants(p)) { n++; T.ok(checkField(p, v).ok, `${e[0]}/${e[1]}: „${v}“ für ${p.ans} ${p.suf} nicht akzeptiert`); }
      for (const v of wrongs(p)) T.ok(!checkField(p, v).ok, `${e[0]}/${e[1]}: falsche Antwort „${v}“ für ${p.ans} ${p.suf} akzeptiert`);
    }
  }
}
// Zahlen lesen
const P = [['3,5', 3.5], ['3.5', 3.5], ['12 500', 12500], ['12.500', 12500], ['1.234,5', 1234.5], ['2,50 €', 2.5], ['€ 4', 4], ['5kg', 5], ['7 min', 7], ['0,05', 0.05], [',5', 0.5], ['09', 9], ['12 500', 12500], ['', null], ['abc', NaN], ['3,5,1', NaN], ['1 h', 1], ['3 Std.', 3]];
for (const [s, v] of P) { const r = parseNum(s); T.ok(Number.isNaN(v) ? Number.isNaN(r) : r === v, `parseNum(„${s}“) = ${r}, erwartet ${v}`); }
// Wörter exakt (für Vokabeln/Rechtschreibung)
const f = { acc: ['der Hund', 'Hund'] };
T.ok(checkTextField(f, 'der Hund').ok, 'Vokabel exakt');
T.ok(checkTextField(f, '  der   Hund ').ok, 'Leerzeichen egal');
T.ok(!checkTextField(f, 'der hund').ok && checkTextField(f, 'der hund').caseOnly, 'Groß/klein wird geprüft und erkannt');
T.ok(!checkTextField({ acc: ['Mädchen'] }, 'Madchen').ok, 'Umlaute werden geprüft');
T.ok(checkTextField({ acc: ['Mädchen'] }, 'Madchen').dist === 1, 'Tippfehler-Abstand erkannt');
T.ok(checkTextField({ acc: ["don't"] }, 'don’t').ok, 'Apostroph-Varianten');
T.ok(checkTextField({ acc: ['amare, amo, amavi, amatum'] }, 'amare,amo, amavi,  amatum').ok, 'Lernform mit Kommas');
T.ok(checkTextField({ acc: ['Hund'], ci: true }, 'hund').ok, 'ci erlaubt Kleinschreibung');
// Fehler-Kategorien
T.eq(classifyError({ methodSignal: true, nearMiss: true }), 'Methode', 'Methoden-Signal geht vor');
T.eq(classifyError({ nearMiss: true, skillAcc: 0.2, skillN: 10 }), 'Flüchtigkeit', 'knapp daneben = Flüchtigkeit');
T.eq(classifyError({ skillAcc: 0.95, skillN: 10 }), 'Flüchtigkeit', 'sonst sicher = Flüchtigkeit');
T.eq(classifyError({ skillAcc: 0.3, skillN: 10 }), 'Methode', 'oft falsch = Methode');
T.ok(nearMissNum(1243, 1234) && nearMissNum(1235, 1234) && !nearMissNum(12340, 1234), 'Zahlendreher erkannt');
console.log(`  ${n} richtige Schreibweisen getestet`);
process.exitCode = T.done() ? 0 : 1;
