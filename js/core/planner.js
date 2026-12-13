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
  for (const id of focusWeakSkills(S, packs, examPacks)) if (!weak.includes(id) && weak.length < 4) weak.push(id);
  if (due.length) rounds.push({ id: 'review', name: 'Wiederholen', desc: `${due.length} Thema${due.length > 1 ? 'en sind' : ' ist'} heute fällig. Bunt gemischt.`, skills: due.slice(0, 6), n: 7 });
  // Turbo am Vortag: Arbeit morgen, aber noch Lektionen offen. Dann die Grundlagen-Lektionen aus dem Crashkurs-Plan
  if (examMode && dLeft === 1) {
    const L = examPlan(S, packs, exam, now).today.items.filter(i => i.type === 'lesson');
    L.forEach((it, k) => rounds.push({ id: 'turbo' + k, name: 'Turbo-Lektion ' + (k + 1) + ' von ' + L.length, desc: it.label.replace(/^Lektion /, ''), level: [it.pack, it.si, it.li], exact: true }));
  }
  if (!(examMode && dLeft <= 1)) {
    const nx = (exam && dLeft <= 14 && nextLevelAll(S, packs, exam.packs, exam)) || nextLevelAll(S, packs, examPacks);
    if (nx) rounds.push({ id: 'new', name: 'Neues Level', desc: `${nx.pack.title}: ${nx.level.name}`, level: [nx.pack.id, nx.si, nx.li] });
  }
  if (weak.length) rounds.push({ id: 'weak', name: 'Schwachstellen', desc: 'Was zuletzt gewackelt hat oder als Schwäche markiert ist, mit Extra-Anteil.', skills: weak.slice(0, 4), n: 7 });
  rounds.push({ id: 'care', name: 'Sorgfalts-Runde', desc: 'Fehler finden, genau lesen, Kontroll-Blick.', care: true, n: 6, packs: examPacks || null });
  if (examMode) {
    if (dLeft <= 1) rounds.push({ id: 'boss', name: 'Probe-Arbeit', desc: 'Die Generalprobe unter echten Bedingungen.', boss: exam.packs[0], examBoss: examId(exam) });
    else rounds.push({ id: 'exam', name: 'Arbeits-Training', desc: `Gemischt aus allen Themen der Arbeit.`, examMix: exam.packs, secs: exam.sections || null, n: 8 });
  }
  // Ohne Lernstand: Einstieg statt leerer Wiederholung
  if (!rounds.some(r => r.id === 'review' || r.id === 'new' || r.id === 'weak' || r.exact)) rounds.unshift({ id: 'mixed', name: 'Gemischtes Training', desc: 'Querbeet durch alles, was du schon kannst.', examMix: examPacks || packs.map(p => p.id), n: 7 });
  return { exam, dLeft, examMode, minutes: examMode ? (dLeft <= 2 ? 45 : 40) : 30, rounds };
}

export function levelKey(si, li) { return si + '-' + li; }
export function packState(S, packId) { return S.packs[packId] || (S.packs[packId] = { lv: {}, boss: { best: null, wins: 0, tries: 0 } }); }

export function nextLevel(S, pack, exam) {
  const ps = S.packs[pack.id] || { lv: {} };
  const secs = exam ? examSections(exam, pack) : null;
  for (let si = 0; si < pack.sections.length; si++) if (!secs || secs.includes(pack.sections[si].id))
    for (let li = 0; li < pack.sections[si].lv.length; li++)
      if (!(ps.lv[levelKey(si, li)] || {}).done) return { si, li, level: pack.sections[si].lv[li] };
  return null;
}
export function nextLevelAll(S, packs, only, exam) {
  for (const p of packs) { if (only && !only.includes(p.id)) continue; const n = nextLevel(S, p, exam); if (n) return Object.assign(n, { pack: p }); }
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

/* ================= Arbeiten und Tests: Lernplan rückwärts vom Termin ================= */

// Arbeiten aus dem Inhaltsverzeichnis (von Claude gepflegt) + selbst eingetragene, ohne Doppelte
export function examId(e) { return e.id || (e.date + ':' + e.title); }
export function allExams(S, contentExams = []) {
  const m = new Map();
  for (const e of contentExams) m.set(e.date + '|' + (e.subject || ''), Object.assign({ kind: 'arbeit', src: 'content' }, e, { id: examId(e) }));
  for (const e of (S.exams || [])) m.set(e.date + '|' + (e.subject || ''), Object.assign({ src: 'eigen' }, e));
  return [...m.values()].sort((a, b) => a.date.localeCompare(b.date));
}
export function upcomingExams(S, contentExams, now = Date.now()) { return allExams(S, contentExams).filter(e => daysUntil(e.date, now) >= 0); }

// Lernphasen nach Restzeit (verteiltes Lernen, Abrufen, gemischtes Üben, Probe unter echten Bedingungen)
export const PHASES = [
  { id: 'tag', max: 0, name: 'Tag der Arbeit', min: 10, tip: 'Nur aufwärmen mit Aufgaben, die sitzen. Kein neuer Stoff mehr. Gut frühstücken, Material einpacken.' },
  { id: 'probe', max: 1, name: 'Generalprobe', min: 30, tip: 'Eine Probe-Arbeit unter echten Bedingungen, danach nur die Fehler nachholen. Früh schlafen: Im Schlaf festigt sich das Gelernte.' },
  { id: 'intensiv', max: 3, name: 'Intensiv', min: 45, tip: 'Bis zu einer Stunde, am besten in zwei Blöcken (z. B. nachmittags und abends kurz). Probe-Arbeit, Schwachstellen, Sorgfalts-Runde.' },
  { id: 'festigen', max: 7, name: 'Festigen', min: 40, tip: 'Alles gemischt üben statt Thema für Thema, so wie es in der Arbeit drankommt. Fünf Tage vorher eine erste Probe-Arbeit als Standortbestimmung.' },
  { id: 'aufbau', max: 14, name: 'Aufbau', min: 30, tip: 'Ein bis zwei Lektionen der Reihe nach, jeweils mit Lösungsbeispiel, dazu kurz wiederholen, was gestern dran war.' },
  { id: 'frueh', max: Infinity, name: 'Früh dran', min: 20, tip: 'Stark, so früh! Drei bis vier Tage pro Woche reichen. Verteilt lernen bringt viel mehr als Pauken am Vorabend.' },
];
export function examPhase(dLeft) { return PHASES.find(p => dLeft <= p.max) || PHASES[PHASES.length - 1]; }

// Welche Themen (Generator:System) gehören zu welchen Abschnitten eines Pakets?
export function sectionEntries(pack, secIds) {
  const out = [];
  pack.sections.forEach(s => { if (!secIds || secIds.includes(s.id)) for (const l of s.lv) for (const e of l.mix) out.push(e); });
  return out;
}
export function sectionOfSkill(pack, gsys) {
  // Erst Abschnitte mit genau diesem Thema; nur wenn keiner passt, die gemischten
  const [g, sys] = gsys.split(':'); const of = test => pack.sections.filter(s => s.lv.some(l => l.mix.some(test))).map(s => s.id);
  const exact = of(e => e[0] === g && e[1] === sys);
  return exact.length ? exact : of(e => e[0] === g && e[1] === 'mix');
}
export function examSections(exam, pack) { const sec = exam.sections && exam.sections[pack.id]; return sec && sec.length ? sec : pack.sections.map(s => s.id); }

// Stärken und Schwächen (von den Eltern): 'stark' | 'schwach' | undefined
export function focusOf(S, packId, secId) { return S.focus?.[packId]?.sec?.[secId]; }
export function focusFactor(S, pack, e) {
  const secs = sectionOfSkill(pack, e[0] + ':' + e[1]).map(id => focusOf(S, pack.id, id));
  if (secs.includes('schwach')) return 2.5;
  if (secs.length && secs.every(f => f === 'stark')) return 0.5;
  return 1;
}
// Von den Eltern als schwach markierte Themen, die noch nicht gemeistert sind
export function focusWeakSkills(S, packs, packIds) {
  const out = [];
  for (const p of packs) {
    if (packIds && !packIds.includes(p.id)) continue;
    const weakSecs = p.sections.filter(s => focusOf(S, p.id, s.id) === 'schwach').map(s => s.id);
    if (!weakSecs.length) continue;
    for (const e of sectionEntries(p, weakSecs)) { if (e[1] === 'mix') continue; const id = p.id + '/' + e[0] + ':' + e[1]; if (!out.includes(id) && !S.skills[id]?.mastered) out.push(id); }
  }
  return out;
}

// Lernpfad zur Arbeit: Lektionen der Reihe nach (Stufe 1 → 2–3 → Knobel), Vertiefung bei Schwächen,
// dann gemischtes Training, Probe-Arbeit, Fehler nachholen.
export function examPath(S, packs, exam) {
  const steps = [];
  for (const pid of exam.packs || []) {
    const p = packs.find(x => x.id === pid); if (!p) continue;
    const secs = examSections(exam, p); const ps = S.packs[pid] || { lv: {} };
    p.sections.forEach((s, si) => {
      if (!secs.includes(s.id)) return;
      const f = focusOf(S, pid, s.id);
      s.lv.forEach((l, li) => {
        const knobel = li === s.lv.length - 1 && s.lv.length > 2;
        steps.push({ type: 'lesson', pack: pid, si, li, name: `${s.name}: ${l.name}`, done: !!(ps.lv[levelKey(si, li)] || {}).done, optional: knobel && f === 'stark', knobel, sec: s.id });
      });
      if (f === 'schwach') steps.push({ type: 'deep', pack: pid, sec: s.id, name: `Vertiefung: ${s.name}`, done: false });
    });
  }
  return steps;
}

// Tagesplan rückwärts vom Termin. Rechnet jeden Tag neu: Verpasste Tage verschieben den Rest.
export function examPlan(S, packs, exam, now = Date.now()) {
  const dLeft = daysUntil(exam.date, now);
  const phase = examPhase(Math.max(0, dLeft));
  const path = examPath(S, packs, exam);
  const hasStuff = path.length > 0;
  let todo = path.filter(s => !s.done && !s.optional && s.type === 'lesson');
  const deep = path.filter(s => s.type === 'deep');
  let slots = [];
  for (let d = dLeft; d >= 4; d--) slots.push(d);
  let crash = false;
  if (!slots.length && todo.length) {
    // Weniger als 4 Tage und noch Lektionen offen: Crashkurs ohne Knobelstufe, Generalprobe bleibt am Vortag
    crash = true;
    if (dLeft >= 2) { todo = todo.filter(s => !s.knobel); slots = [dLeft, dLeft - 1].filter(d => d >= 2); }
    else if (dLeft === 1) { todo = todo.filter(s => s.li === 0); slots = [1]; }   // Vortag: nur die Grundlagen
    else todo = [];                                                               // am Tag selbst nichts Neues
  }
  // Früh dran: nur jeden zweiten Tag eine Lektion
  const useDays = slots.filter((d, i) => i % (dLeft > 14 ? 2 : 1) === 0);
  const per = Math.max(1, Math.ceil(todo.length / Math.max(1, useDays.length)));
  const tight = per > 2;   // mehr als 2 Lektionen pro Tag: zwei Lernblöcke nötig
  const lessonOn = new Map(); let li = 0;
  for (const d of useDays) { const chunk = todo.slice(li, li + per); li += chunk.length; if (chunk.length) lessonOn.set(d, chunk); }
  const lastLesson = lessonOn.size ? Math.min(...lessonOn.keys()) : null;
  const deepDay = !deep.length || dLeft <= 0 ? null : crash ? (dLeft >= 2 ? lastLesson ?? dLeft : null) : Math.min(dLeft, Math.max(3, Math.min(6, (lastLesson ?? 7) - 1)));
  const days = [];
  const horizon = Math.min(dLeft, 21);
  for (let d = dLeft; d >= Math.max(0, dLeft - horizon); d--) {
    const ph = examPhase(d); const items = []; const L = lessonOn.get(d);
    if (hasStuff) {
      if (L) for (const s of L) items.push({ type: 'lesson', pack: s.pack, si: s.si, li: s.li, label: 'Lektion ' + s.name });
      if (d === deepDay) for (const s of deep) items.push({ type: 'deep', pack: s.pack, sec: s.sec, label: s.name + ' (von euch als Schwäche markiert)' });
      if (!(crash && L)) {
        if (d >= 4 && d < dLeft && d <= 14) items.push(L ? { type: 'mix', n: 6, label: 'Kurz wiederholen, was schon dran war (gemischt)' } : { type: 'mix', n: 8, label: 'Gemischtes Training aus allen Themen der Arbeit' });
        if (d === 5 && !(lastLesson != null && lastLesson <= 5)) items.push({ type: 'boss', label: 'Erste Probe-Arbeit: Wo stehe ich?' });
        if (d === 2) items.push({ type: 'boss', label: 'Probe-Arbeit Nr. 2' });
        if (d >= 2 && d <= 3) { items.push({ type: 'weak', label: 'Schwachstellen-Training' }); items.push({ type: 'care', label: 'Sorgfalts-Runde: Fehler finden, Kontroll-Blick' }); }
        if (d === 3) items.push({ type: 'mix', n: 8, label: 'Gemischtes Training' });
      }
      if (d === 1) { items.push({ type: 'boss', label: 'Generalprobe: Probe-Arbeit unter echten Bedingungen' }); items.push({ type: 'weak', label: 'Nur die Fehler aus der Probe nachholen' }); }
      if (d === 0) items.push({ type: 'warm', n: 5, label: 'Aufwärmen mit 5 leichten Aufgaben' });
      if (!items.length) items.push(d > 14 ? { type: 'rest', label: 'Frei oder nur die Tagesquest' } : { type: 'mix', n: 6, label: 'Kurz gemischt wiederholen' });
    } else items.push({ type: 'none', label: 'Für diese Arbeit ist noch kein Stoff in der App.' });
    days.push({ dLeft: d, date: dateAdd(now, dLeft - d), phase: ph.id, minutes: d === 0 ? 10 : ph.min, items });
  }
  const done = path.filter(s => s.done).length;
  return { exam, dLeft, phase, path, days, today: days[0], crash, tight, progress: { done, total: path.filter(s => !s.optional && s.type === 'lesson').length }, hasStuff };
}
function dateAdd(now, add) { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + add); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
