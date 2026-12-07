// Spielstand-Test: alter Spielstand lädt weiter, Sicherung/Wiederherstellung, kaputte Daten, Lernlogik.
import { suite } from './lib/harness.mjs';
import { readFileSync } from 'node:fs';
import { blank, migrate, load, save, exportBackup, importBackup, KEY, VERSION, MIGRATIONS } from '../js/core/store.js';
import { review, isDue, interval, gradeFromDay } from '../js/core/srs.js';
import * as P from '../js/core/planner.js';
import { PACKS, EXAMS } from '../js/content.js';
import { rankOf, RANK_XP } from '../js/world/settings.js';
import * as RAID from '../js/world/raid.js';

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
T.eq(s.v, VERSION, 'alter Stand: auf aktuelle Version gehoben');
T.ok(Array.isArray(s.exams) && s.exams.length === 0 && typeof s.focus === 'object' && s.raid && s.raid.wins === 0 && typeof s.grades === 'object', 'Migration 1→2: Arbeiten, Stärken/Schwächen, Raid, Noten angelegt');
// Ränge wurden teurer: wer schon einen Rang hatte, behält ihn
T.eq(s.profile.rankFloor, 3, 'Migration 1→2: erreichter Rang (1234 XP = Rang 4 alt) bleibt erhalten');
T.eq(rankOf('klingen', s.xp, s.profile.rankFloor).i, 3, 'Rang mit Untergrenze');
T.eq(rankOf('klingen', 700).i, 1, 'neue Rangstufen: 700 XP = Rang 2');
T.eq(rankOf('klingen', RANK_XP[6] + 5, 2).i, 6, 'Untergrenze bremst Aufstieg nicht');
T.eq(migrate({ v: 1, xp: 100, profile: {} }).profile.rankFloor, 0, 'Migration: ohne alten Rang keine Untergrenze');
T.eq(migrate({ v: 1, xp: 5000, profile: {} }).profile.rankFloor, 6, 'Migration: Legende bleibt Legende');
// Ein Stand der Version 2 bleibt beim Laden unverändert
const v2 = migrate(fix); v2.exams.push({ id: 'e1', kind: 'test', subject: 'mathe', date: '2026-12-10', title: 'Test', packs: ['mathe-groessen'], sections: { 'mathe-groessen': ['len'] } }); v2.focus['mathe-groessen'] = { sec: { wt: 'schwach' }, note: 'x' };
const v2b = migrate(JSON.parse(JSON.stringify(v2))); T.ok(v2b.exams.length === 1 && v2b.focus['mathe-groessen'].sec.wt === 'schwach' && v2b.profile.rankFloor === 3, 'Stand Version 2: Laden verändert nichts');
// Migration 2 → 3: Vokabeltraining bekommt einen eigenen Bereich, alles andere bleibt
const v2raw = JSON.parse(JSON.stringify(v2b)); v2raw.v = 2; delete v2raw.vocab;
const v3 = migrate(v2raw);
T.ok(v3.v === VERSION && v3.vocab && typeof v3.vocab === 'object' && !Array.isArray(v3.vocab), 'Migration 2→3: Vokabelbereich angelegt');
T.ok(v3.xp === 1234 && v3.exams.length === 1 && v3.profile.rankFloor === 3 && v3.packs['mathe-groessen'].lv['0-0'].stars === 3, 'Migration 2→3: nichts geht verloren');
v3.vocab['en-gl1'] = { w: { 'p184:dog': { r: 2, x: 1, ok: true, od: ['2026-12-06', '2026-12-07'] } }, upto: 'p194', tests: [], conf: {}, probes: [] };
T.eq(migrate(JSON.parse(JSON.stringify(v3))).vocab['en-gl1'].w['p184:dog'].r, 2, 'Stand Version 3: Vokabel-Lernstand bleibt beim Laden erhalten');
T.ok(typeof migrate({ v: 2, xp: 1, profile: {}, vocab: [] }).vocab === 'object' && !Array.isArray(migrate({ v: 2, xp: 1, profile: {}, vocab: [] }).vocab), 'Migration 2→3: kaputter Vokabelbereich wird ersetzt');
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

// 8. Arbeiten selbst eintragen, Lernplan rückwärts vom Termin, Stärken und Schwächen
s = blank();
const ex = { id: 'e1', kind: 'arbeit', subject: 'mathe', date: '2026-12-11', title: 'Mathe-Arbeit', packs: ['mathe-groessen'], sections: { 'mathe-groessen': ['len', 'wt'] } };
s.exams.push(ex);
T.ok(P.allExams(s, EXAMS).some(e => e.id === 'e1') && P.allExams(s, EXAMS).length === EXAMS.length + 1, 'eigene Arbeit kommt zu den Arbeiten aus dem Inhaltsverzeichnis');
T.eq(P.allExams({ exams: [{ id: 'x', date: EXAMS[0].date, subject: EXAMS[0].subject, title: 'gleich' }] }, EXAMS).length, EXAMS.length, 'gleiche Arbeit doppelt eingetragen: nur einmal');
for (const [d, ph] of [[0, 'tag'], [1, 'probe'], [3, 'intensiv'], [7, 'festigen'], [14, 'aufbau'], [30, 'frueh']]) T.eq(P.examPhase(d).id, ph, `Lernphase ${d} Tage vorher`);
const now = new Date(2026, 11, 1, 15).getTime();
let pl = P.examPlan(s, PACKS, ex, now);
T.eq(pl.dLeft, 10, 'Plan: 10 Tage bis zur Arbeit');
T.eq(pl.days.length, 11, 'Plan: ein Eintrag pro Tag bis zur Arbeit');
const lessons = pl.days.flatMap(d => d.items.filter(i => i.type === 'lesson'));
T.eq(lessons.length, 6, 'Plan: alle 6 Lektionen der beiden Abschnitte sind verteilt');
T.ok(pl.days.filter(d => d.items.some(i => i.type === 'lesson')).every(d => d.dLeft >= 4), 'Plan: Lektionen nur bis 4 Tage vorher, danach üben');
const ord = lessons.map(l => l.si * 10 + l.li); T.ok(ord.every((v, i) => !i || v > ord[i - 1]), 'Plan: Lektionen in der richtigen Reihenfolge (Grundlagen zuerst)');
T.ok(lessons.every(l => [1, 2].includes(l.si)), 'Plan: nur Abschnitte der Arbeit');
const byD = Object.fromEntries(pl.days.map(d => [d.dLeft, d.items.map(i => i.type)]));
T.ok(byD[1].includes('boss') && byD[2].includes('boss') && byD[0].includes('warm') && !byD[0].includes('lesson'), 'Plan: Probe-Arbeiten vorher, am Tag selbst nur aufwärmen');
T.ok(pl.days.every(d => d.minutes > 0 && d.items.length > 0), 'Plan: jeder Tag hat Zeit und etwas zu tun');
// Stärke: Knobelstufe freiwillig; Schwäche: eigene Vertiefung
s.focus['mathe-groessen'] = { sec: { len: 'stark', wt: 'schwach' } };
pl = P.examPlan(s, PACKS, ex, now);
T.eq(pl.days.flatMap(d => d.items.filter(i => i.type === 'lesson')).length, 5, 'Stärke: Knobelstufe dieses Abschnitts ist freiwillig');
T.ok(pl.days.some(d => d.items.some(i => i.type === 'deep' && i.sec === 'wt')), 'Schwäche: Vertiefung ist eingeplant');
T.ok(P.focusFactor(s, PACKS[0], ['conv', 'wt', 1, 1]) > 1 && P.focusFactor(s, PACKS[0], ['conv', 'len', 1, 1]) < 1 && P.focusFactor(s, PACKS[0], ['conv', 'time', 1, 1]) === 1, 'Schwäche kommt öfter, Stärke seltener, Rest normal');
T.ok(P.focusWeakSkills(s, PACKS).length > 3 && P.focusWeakSkills(s, PACKS).every(id => /:wt$/.test(id)), 'markierte Schwächen sind Schwachstellen, auch ohne Daten');
let q8 = P.buildQuest(s, PACKS, P.allExams(s, []), now);
T.ok(q8.rounds.some(r => r.id === 'weak'), 'Tagesquest: markierte Schwäche bekommt eine Schwachstellen-Runde');
const nl = q8.rounds.find(r => r.id === 'new'); T.ok(nl && nl.level[1] === 1, 'Tagesquest: neues Level aus den Themen der Arbeit (Längen statt Geld)');
// Lektionen erledigt → nicht mehr im Plan; Fortschritt zählt
s.packs['mathe-groessen'] = { lv: { '1-0': { done: 1 }, '1-1': { done: 1 } }, boss: { best: null, wins: 0, tries: 0 } };
pl = P.examPlan(s, PACKS, ex, now); T.eq(pl.progress.done, 2, 'Lernpfad: erledigte Lektionen werden gezählt');
T.ok(!pl.days.some(d => d.items.some(i => i.type === 'lesson' && i.si === 1 && i.li < 2)), 'Lernplan: erledigte Lektionen fallen raus');
// Knapp dran: Crashkurs ohne Knobelstufe, Vortag nur Grundlagen, Tag selbst nichts Neues
const nowLate = new Date(2026, 11, 9, 15).getTime(); s.packs = {};
pl = P.examPlan(s, PACKS, ex, nowLate); T.ok(pl.crash && pl.days[0].items.filter(i => i.type === 'lesson').every(i => i.li < 2), '2 Tage vorher: Crashkurs ohne Knobelstufe');
pl = P.examPlan(s, PACKS, ex, new Date(2026, 11, 10, 15).getTime()); T.ok(pl.days[0].items.filter(i => i.type === 'lesson').every(i => i.li === 0) && pl.days[0].items.some(i => i.type === 'boss'), 'Vortag: nur Grundlagen und Generalprobe');
pl = P.examPlan(s, PACKS, ex, new Date(2026, 11, 11, 7).getTime()); T.ok(pl.days.length === 1 && pl.days[0].items.every(i => i.type === 'warm'), 'Tag der Arbeit: nur aufwärmen');
pl = P.examPlan(s, PACKS, { id: 'z', date: '2026-12-20', subject: 'latein', title: 'Latein-Test', packs: [] }, now); T.ok(!pl.hasStuff && pl.days.every(d => d.items[0].type === 'none'), 'Arbeit ohne Stoff: Hinweis statt Plan');
pl = P.examPlan(blank(), PACKS, { id: 'f', date: '2027-01-30', subject: 'mathe', title: 'X', packs: ['mathe-groessen'] }, now); T.ok(pl.days.length === 22 && pl.phase.id === 'frueh', 'weit weg: Plan für drei Wochen, Phase „Früh dran“');

// 9. Raid: Team-Logik
let rs = RAID.raidStart(2);
T.ok(rs.hp > 0 && rs.hearts === 4 && rs.turns === 10, 'Raid: Start für 2 Helden');
let o = RAID.raidHit(rs, 0, 'klinge', true, false); T.eq(o.dmg, 10, 'Klingentänzer: erster Treffer 10');
o = RAID.raidHit(rs, 1, 'licht', false, false); T.ok(o.heartLost && rs.hearts === 3, 'Fehler: Team verliert ein Herz');
o = RAID.raidHit(rs, 0, 'klinge', true, false); T.eq(o.dmg, 13, 'Klingentänzer: Serie macht mehr Schaden');
o = RAID.raidHit(rs, 1, 'licht', true, false); T.ok(o.healed === 1 && rs.hearts === 4, 'Lichtrufer heilt');
o = RAID.raidHit(rs, 0, 'klinge', true, false); T.ok(o.special === 'Wirbelklinge' && o.dmg === 16 + 15, 'Spezialattacke nach drei Treffern in Folge');
rs = RAID.raidStart(2); RAID.raidHit(rs, 0, 'schild', true, false); o = RAID.raidHit(rs, 1, 'rune', false, false);
T.ok(o.blocked && rs.hearts === 4 && rs.shield === 0, 'Bollwerk-Schild fängt einen Gegenschlag ab');
o = RAID.raidHit(rs, 1, 'rune', true, true); T.eq(o.dmg, 20, 'Runenweber: schnell und richtig doppelt');
o = RAID.raidHit(rs, 1, 'rune', true, false); T.eq(o.dmg, 10, 'Runenweber: langsam normal');
rs = RAID.raidStart(3); while (!RAID.raidOver(rs)) RAID.raidHit(rs, rs.turn % 3, 'klinge', true, false);
T.eq(RAID.raidOver(rs), 'win', 'Raid: Team ohne Fehler gewinnt');
T.ok(rs.turn < rs.turns, 'Raid: fehlerfreies Team gewinnt vor dem letzten Zug');
rs = RAID.raidStart(2); for (let i = 0; i < 10; i++) RAID.raidHit(rs, i % 2, i % 4 === 3 ? 'klinge' : 'rune', i % 4 !== 3, false);
T.ok(RAID.raidOver(rs) === 'win', 'Raid: 75 % Treffer reichen zum Sieg');
rs = RAID.raidStart(2); for (let i = 0; i < 10 && !RAID.raidOver(rs); i++) RAID.raidHit(rs, i % 2, 'klinge', false, false);
T.eq(RAID.raidOver(rs), 'lose', 'Raid: nur Fehler = Rückzug');
rs = RAID.raidStart(4); T.ok(rs.turns === 16 && rs.hearts === 6, 'Raid: Start für 4 Helden');
process.exitCode = T.done() ? 0 : 1;
