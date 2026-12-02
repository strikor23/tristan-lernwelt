// Spielstand-Test: alter Spielstand lädt weiter, Sicherung/Wiederherstellung, kaputte Daten, Lernlogik.
import { suite } from './lib/harness.mjs';
import { readFileSync } from 'node:fs';
import { blank, migrate, load, save, exportBackup, importBackup, KEY, VERSION, MIGRATIONS } from '../js/core/store.js';
import { review, isDue, interval, gradeFromDay } from '../js/core/srs.js';
import * as P from '../js/core/planner.js';
import { PACKS, EXAMS } from '../js/content.js';

const T = suite('Spielstand und Lernlogik');
class Mem { constructor() { this.m = new Map(); } getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } }

// 1. Leerer Start und Rundreise
let st = new Mem(); let s = load(st);
T.eq(s.v, VERSION, 'neuer Stand hat aktuelle Version');
s.xp = 42; save(st, s); T.eq(load(st).xp, 42, 'Speichern und Laden');

// 2. Alle mitgelieferten alten Spielstände laden ohne Verlust
const fix = JSON.parse(readFileSync(new URL('./fixtures/spielstand-v1.json', import.meta.url)));
st = new Mem(); st.setItem(KEY, JSON.stringify(fix)); s = load(st);
T.eq(s.xp, 1234, 'alter Stand: XP erhalten');
T.eq(s.profile.heroName, 'Sturmfaust', 'alter Stand: Heldenname erhalten');
T.eq(s.packs['mathe-groessen'].lv['0-0'].stars, 3, 'alter Stand: Sterne erhalten');
T.eq(s.skills['mathe-groessen/conv:len'].r, 20, 'alter Stand: Statistik erhalten');
T.eq(s.err.length, 1, 'alter Stand: Fehlerliste erhalten');
T.ok(Array.isArray(s.reported) && typeof s.titles === 'object', 'alter Stand: neue Felder ergänzt');
// Felder, die es in alten Ständen noch nicht gab, werden ergänzt
const partial = { v: 1, xp: 5, profile: { name: 'Tristan' } }; s = migrate(partial);
T.ok(s.xp === 5 && s.profile.setting === '' && s.skills && s.packs && Array.isArray(s.err), 'fehlende Felder werden ergänzt');
// Jede Migration ist lückenlos
for (let v = 1; v < VERSION; v++) T.ok(typeof MIGRATIONS[v] === 'function', `Migration ${v}→${v + 1} vorhanden`);

// 3. Kaputter Stand: wird gesichert, nicht überschrieben
st = new Mem(); st.setItem(KEY, '{kaputt'); s = load(st);
T.eq(s.xp, 0, 'kaputter Stand: neuer Start');
T.ok([...st.m.keys()].some(k => k.startsWith(KEY + '_defekt_')), 'kaputter Stand wird gesichert');

// 4. Sicherung und Wiederherstellung
const b = exportBackup(migrate(fix)); const r = importBackup(b);
T.eq(r.xp, 1234, 'Sicherung → Wiederherstellung');
let threw = false; try { importBackup('{"app":"etwas"}'); } catch (e) { threw = true; } T.ok(threw, 'fremde Datei wird abgelehnt');
threw = false; try { migrate({ v: VERSION + 1 }); } catch (e) { threw = true; } T.ok(threw, 'Stand aus neuerer Version wird nicht zerstört');

// 5. Wiederholungsplaner (FSRS)
const day = 86400000, t0 = new Date(2026, 11, 1, 16).getTime();
let c = review(null, 3, t0); T.ok(c.reps === 1 && c.due > t0, 'erste Wiederholung geplant');
let c2 = review(c, 3, c.due + 1000); T.ok(c2.s > c.s, 'gut gewusst: Abstand wächst');
let c3 = review(c2, 1, c2.due + 1000); T.ok(c3.s < c2.s && c3.lapses === 1 && c3.due - c2.due <= 2 * day, 'vergessen: kommt bald wieder');
T.ok(interval(10) >= 9 && interval(10) <= 11, 'Intervall bei 90 % Behaltensziel ≈ Stabilität');
T.eq(gradeFromDay(9, 1), 3, 'Tagesnote gut'); T.eq(gradeFromDay(3, 3), 1, 'Tagesnote vergessen'); T.eq(gradeFromDay(5, 0), 4, 'Tagesnote leicht');
T.ok(!isDue(c, t0) && isDue(c, c.due + 1), 'Fälligkeit');

// 6. Schwierigkeitsregler, Beherrschung, Schwachstellen
s = blank();
for (let i = 0; i < 12; i++) P.recordResult(s, 'p/conv:len', true, t0);
T.ok(s.skills['p/conv:len'].tier >= 2, 'Regler: viele Treffer → schwerer');
for (let i = 0; i < 12; i++) P.recordResult(s, 'p/calc:time', i % 3 === 0, t0);
T.eq(s.skills['p/calc:time'].tier, 1, 'Regler: viele Fehler → bleibt leicht');
T.ok(P.weakSkills(s).includes('p/calc:time') && !P.weakSkills(s).includes('p/conv:len'), 'Schwachstellen erkannt');
T.ok(!s.skills['p/conv:len'].mastered, 'Beherrschung braucht zwei Tage');
for (let i = 0; i < 5; i++) P.recordResult(s, 'p/conv:len', true, t0 + day);
T.ok(s.skills['p/conv:len'].mastered, 'Beherrschung nach 90 % an zwei Tagen');
P.closeDay(s, t0 + day); T.ok(s.skills['p/conv:len'].card && s.skills['p/conv:len'].card.reps === 1, 'Tagesabschluss plant Wiederholung');

// 7. Tagesquest und Arbeits-Countdown
s = blank();
let q = P.buildQuest(s, PACKS, EXAMS, t0);
T.ok(q.rounds.length >= 2 && q.rounds.some(r => r.id === 'new'), 'Tagesquest für Neustart hat ein neues Level');
const exams = [{ date: '2026-12-08', subject: 'mathe', title: 'Test', packs: ['mathe-groessen'] }];
q = P.buildQuest(s, PACKS, exams, t0); T.ok(q.examMode && q.rounds.some(r => r.id === 'exam') && q.minutes >= 40, 'Arbeit in einer Woche: Arbeits-Training, mehr Zeit');
q = P.buildQuest(s, PACKS, exams, new Date(2026, 11, 7, 15).getTime()); T.ok(q.rounds.some(r => r.id === 'boss') && !q.rounds.some(r => r.id === 'new'), 'Vortag: nur Wiederholung und Probe-Arbeit');
s = migrate(fix); q = P.buildQuest(s, PACKS, EXAMS, new Date(2026, 11, 5, 15).getTime());
T.ok(q.rounds.some(r => r.id === 'review') && q.rounds.some(r => r.id === 'weak'), 'Tagesquest enthält fällige Wiederholung und Schwachstellen');
T.eq(P.daysUntil('2026-12-08', t0), 7, 'Tage bis zur Arbeit');
T.eq(P.gradeFromPct(0.95), 1, 'Noten-Prognose 1'); T.eq(P.gradeFromPct(0.6), 4, 'Noten-Prognose 4');
process.exitCode = T.done() ? 0 : 1;
