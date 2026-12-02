// Lernlogik ohne Bildschirm: Statistik, Schwierigkeitsregler, Beherrschung, Tagesquest, Arbeits-Countdown.
import { review, gradeFromDay, isDue, currentR, dayKey } from './srs.js';

export const TARGET = { lo: 0.75, hi: 0.85 };   // Ziel-Trefferquote

export function skillKey(pack, task) { return pack.id + '/' + task.skill; }
export function splitSkill(id) { const [packId, rest] = id.split('/'); const [g, sys] = rest.split(':'); return { packId, g, sys }; }

export function skillRec(S, id) {
  return S.skills[id] || (S.skills[id] = { r: 0, w: 0, tier: 1, recent: [], days: {}, card: null, lastDay: null, mastered: false });
}

// Ein Ersttreffer (ok) oder Erstfehler (!ok) einer Aufgabe
export function recordResult(S, id, ok, now = Date.now(), tierHint) {
  const k = skillRec(S, id);
  const today = dayKey(now);
  if (ok) k.r++; else k.w++;
  k.recent.push(ok ? 1 : 0); if (k.recent.length > 12) k.recent.shift();
  const d = k.days[today] || (k.days[today] = [0, 0]); d[ok ? 0 : 1]++;
  if (tierHint && !k.seenTier) { k.tier = Math.max(1, Math.min(3, tierHint)); k.seenTier = 1; }
  regulate(k);
  k.mastered = isMastered(k);
  return k;
}

// Schwierigkeitsregler: hält die Trefferquote bei 75–85 %
export function regulate(k) {
  if (k.recent.length < 8) return k.tier;
  const acc = k.recent.reduce((a, b) => a + b, 0) / k.recent.length;
  if (acc > TARGET.hi && k.tier < 3) { k.tier++; k.recent = k.recent.slice(-4); }
  else if (acc < TARGET.lo && k.tier > 1) { k.tier--; k.recent = k.recent.slice(-4); }
  return k.tier;
}

// Beherrschung: mindestens 90 % an zwei verschiedenen Tagen (je mind. 4 Aufgaben)
export function isMastered(k) {
  const good = Object.values(k.days).filter(([r, w]) => r + w >= 4 && r / (r + w) >= 0.9).length;
  return good >= 2;
}

// Einmal pro Tag und Thema: FSRS-Karte mit der Tagesnote fortschreiben
export function closeDay(S, now = Date.now()) {
  const today = dayKey(now);
  for (const k of Object.values(S.skills)) {
    const d = k.days[today];
    if (!d || k.lastDay === today) continue;
    const g = gradeFromDay(d[0], d[1]);
    if (g) { k.card = review(k.card, g, now); k.lastDay = today; }
  }
}

export function accuracy(k) { const n = k.r + k.w; return n ? k.r / n : null; }

export function weakSkills(S, packIds) {
  return Object.entries(S.skills)
    .filter(([id, k]) => (!packIds || packIds.includes(id.split('/')[0])) && k.w > 0 && k.r + k.w >= 2)
    .map(([id, k]) => { const recent = k.recent.length ? k.recent.reduce((a, b) => a + b, 0) / k.recent.length : 1; return [id, Math.min(accuracy(k), recent)]; })
    .filter(([, a]) => a < 0.75)
    .sort((a, b) => a[1] - b[1]).map(x => x[0]);
}

export function dueSkills(S, now = Date.now(), packIds) {
  return Object.entries(S.skills)
    .filter(([id, k]) => (!packIds || packIds.includes(id.split('/')[0])) && isDue(k.card, now))
    .sort((a, b) => currentR(a[1].card, now) - currentR(b[1].card, now)).map(x => x[0]);
}

export function daysUntil(date, now = Date.now()) {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(y, m - 1, d).getTime();
  const n = new Date(now); n.setHours(0, 0, 0, 0);
  return Math.round((t - n.getTime()) / 86400000);
}
export function nextExam(exams, now = Date.now()) {
  return exams.filter(e => daysUntil(e.date, now) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0] || null;
}

// Alle Themen (Generator:System) eines Pakets mit Vorschlags-Stufe
export function packSkills(pack) {
  const m = new Map();
  for (const s of pack.sections) for (const l of s.lv) for (const e of l.mix) {
    if (e[1] === 'mix') continue;
    const id = pack.id + '/' + e[0] + ':' + e[1];
    if (!m.has(id) || m.get(id)[2] > e[2]) m.set(id, [e[0], e[1], Math.min(3, e[2])]);
  }
  return m;
}

// Tagesquest: ca. 30 Minuten in Runden zu 6–8 Aufgaben.
// Reihenfolge: Wiederholen (fällig) → Neu (nächstes Level) → Schwachstellen → Sorgfalt.
export function buildQuest(S, packs, exams, now = Date.now()) {
  const exam = nextExam(exams, now);
  const dLeft = exam ? daysUntil(exam.date, now) : null;
  const examMode = exam && dLeft <= 7;
  const examPacks = examMode ? exam.packs : null;
  const rounds = [];
  const due = dueSkills(S, now, examPacks);
  const weak = weakSkills(S, examPacks);
  if (due.length) rounds.push({ id: 'review', name: 'Wiederholen', desc: `${due.length} Thema${due.length > 1 ? 'en sind' : ' ist'} heute fällig. Bunt gemischt.`, skills: due.slice(0, 6), n: 7 });
  if (!(examMode && dLeft <= 1)) {
    const nx = nextLevelAll(S, packs, examPacks);
    if (nx) rounds.push({ id: 'new', name: 'Neues Level', desc: `${nx.pack.title}: ${nx.level.name}`, level: [nx.pack.id, nx.si, nx.li] });
  }
  if (weak.length) rounds.push({ id: 'weak', name: 'Schwachstellen', desc: 'Was zuletzt gewackelt hat, mit Extra-Anteil.', skills: weak.slice(0, 4), n: 7 });
  rounds.push({ id: 'care', name: 'Sorgfalts-Runde', desc: 'Fehler finden, genau lesen, Kontroll-Blick.', care: true, n: 6 });
  if (examMode) {
    if (dLeft <= 1) rounds.push({ id: 'boss', name: 'Probe-Arbeit', desc: 'Der Endboss als Generalprobe.', boss: exam.packs[0] });
    else rounds.push({ id: 'exam', name: 'Arbeits-Training', desc: `Gemischt aus allen Themen der Arbeit.`, examMix: exam.packs, n: 8 });
  }
  // Ohne Lernstand: Einstieg statt leerer Wiederholung
  if (!rounds.some(r => r.id === 'review' || r.id === 'new' || r.id === 'weak')) rounds.unshift({ id: 'mixed', name: 'Gemischtes Training', desc: 'Querbeet durch alles, was du schon kannst.', examMix: packs.map(p => p.id), n: 7 });
  return { exam, dLeft, examMode, minutes: examMode ? (dLeft <= 2 ? 45 : 40) : 30, rounds };
}

export function levelKey(si, li) { return si + '-' + li; }
export function packState(S, packId) { return S.packs[packId] || (S.packs[packId] = { lv: {}, boss: { best: null, wins: 0, tries: 0 } }); }

export function nextLevel(S, pack) {
  const ps = S.packs[pack.id] || { lv: {} };
  for (let si = 0; si < pack.sections.length; si++)
    for (let li = 0; li < pack.sections[si].lv.length; li++)
      if (!(ps.lv[levelKey(si, li)] || {}).done) return { si, li, level: pack.sections[si].lv[li] };
  return null;
}
export function nextLevelAll(S, packs, only) {
  for (const p of packs) { if (only && !only.includes(p.id)) continue; const n = nextLevel(S, p); if (n) return Object.assign(n, { pack: p }); }
  return null;
}
export function hearts(S, pack) {
  const ps = S.packs[pack.id]; if (!ps) return 0;
  let h = 0; for (const x of Object.values(ps.lv)) if (x.done) { h++; if (x.stars === 3) h++; }
  return Math.min(h, 10);
}
export function packProgress(S, pack) {
  let n = 0, done = 0; pack.sections.forEach((s, si) => s.lv.forEach((l, li) => { n++; if ((S.packs[pack.id]?.lv[levelKey(si, li)] || {}).done) done++; }));
  const sk = [...packSkills(pack).keys()]; const m = sk.filter(id => S.skills[id]?.mastered).length;
  return { levels: n, done, skills: sk.length, mastered: m };
}

// Noten-Prognose aus Probe-Arbeit-Quote (Skala wie in vielen 5. Klassen)
export function gradeFromPct(p) { return p >= 0.92 ? 1 : p >= 0.81 ? 2 : p >= 0.67 ? 3 : p >= 0.5 ? 4 : p >= 0.3 ? 5 : 6; }
