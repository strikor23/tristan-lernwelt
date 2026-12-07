// Spielstand im Browser (localStorage). Das Format ist versioniert.
// Regel: Ein Update ändert das Format nur zusammen mit einer Migration in MIGRATIONS und einem Test.
export const KEY = 'lernwelt_v1';
export const VERSION = 3;

export function blank() {
  return {
    v: VERSION,
    created: Date.now(),
    profile: { name: 'Tristan', heroName: '', setting: '', title: '', interview: null, storyOff: false, rankFloor: 0 },
    xp: 0, hits: 0, maxCombo: 0, playMs: 0, bestBlitz: 0,
    days: {},        // 'JJJJ-MM-TT': {ms, n, r, quest: [Runden-IDs]}
    packs: {},       // packId: {lv: {'w-l': {done, stars, best}}, boss: {best, wins, tries}}
    skills: {},      // skillId: {r, w, tier, recent: [1,0,…], days: {datum: [r,w]}, card: {FSRS}, lastDay}
    err: [],         // {d, sk, q, a, c, cat, seed}
    reported: [],    // {d, sk, seed, q, c, a, note}
    ach: {},
    gear: {},
    titles: {},
    exams: [],       // selbst eingetragene Arbeiten/Tests: {id, kind, subject, date, title, packs, sections, note}
    focus: {},       // Stärken/Schwächen der Eltern je Paket: {packId: {sec: {sectionId: 'stark'|'schwach'}, note}}
    raid: { wins: 0, tries: 0, party: [] },
    grades: {},      // Noten vergangener Arbeiten (nur auf diesem Gerät): {examId: '2'}
    vocab: {},       // Vokabeltraining je Liste: {packId: {w: {wortId: {c, r, x, d, ok, od, h, seen}}, upto, tests, conf, probes}}
  };
}

// Rangstufen bis Version 1 (für die Migration: niemand verliert einen Rang)
const RANK_XP_V1 = [0, 200, 600, 1200, 2000, 3200, 5000];
const RANK_XP_V2 = [0, 600, 2000, 5000, 10000, 18000, 30000];
const rankIdx = (tab, xp) => { let i = 0; tab.forEach((t, k) => { if (xp >= t) i = k; }); return i; };

// Jede Migration bekommt den Stand der Version n und gibt Version n+1 zurück.
export const MIGRATIONS = {
  // 1 → 2: Arbeiten selbst eintragen, Stärken/Schwächen, Raid; Ränge brauchen mehr XP, erreichte Ränge bleiben
  1: s => {
    s.exams = Array.isArray(s.exams) ? s.exams : [];
    s.focus = s.focus && typeof s.focus === 'object' ? s.focus : {};
    s.raid = s.raid && typeof s.raid === 'object' ? s.raid : { wins: 0, tries: 0, party: [] };
    s.grades = s.grades && typeof s.grades === 'object' ? s.grades : {};
    s.profile = s.profile || {};
    const xp = Number(s.xp) || 0;
    const old = rankIdx(RANK_XP_V1, xp), neu = rankIdx(RANK_XP_V2, xp);
    s.profile.rankFloor = Math.max(Number(s.profile.rankFloor) || 0, old > neu ? old : 0);
    s.v = 2; return s;
  },
  // 2 → 3: Vokabeltraining (Englisch, später Latein) bekommt einen eigenen Bereich; sonst bleibt alles gleich
  2: s => {
    s.vocab = s.vocab && typeof s.vocab === 'object' && !Array.isArray(s.vocab) ? s.vocab : {};
    s.v = 3; return s;
  },
};

function deepFill(target, def) {
  for (const k of Object.keys(def)) {
    if (target[k] === undefined || target[k] === null && def[k] !== null) target[k] = def[k];
    else if (def[k] && typeof def[k] === 'object' && !Array.isArray(def[k]) && typeof target[k] === 'object' && !Array.isArray(target[k])) {
      if (Object.keys(def[k]).length) deepFill(target[k], def[k]);
    }
  }
  return target;
}

export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return blank();
  let s = JSON.parse(JSON.stringify(raw));
  let v = Number.isInteger(s.v) ? s.v : 1;
  if (v > VERSION) throw new Error('Spielstand stammt aus einer neueren Version (' + v + ').');
  while (v < VERSION) {
    const m = MIGRATIONS[v];
    if (!m) throw new Error('Keine Migration von Version ' + v);
    s = m(s); v = s.v;
  }
  s.v = VERSION;
  return deepFill(s, blank());
}

export function load(storage) {
  try {
    const txt = storage.getItem(KEY);
    if (!txt) return blank();
    return migrate(JSON.parse(txt));
  } catch (e) {
    // Kaputter Stand: nicht überschreiben, sondern sichern und neu anfangen
    try { storage.setItem(KEY + '_defekt_' + Date.now(), storage.getItem(KEY)); } catch (_) {}
    return blank();
  }
}

export function save(storage, s) {
  try { storage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; }
}

export function exportBackup(s) {
  return JSON.stringify({ app: 'lernwelt', kind: 'spielstand', exported: new Date().toISOString(), state: s });
}
export function importBackup(text) {
  const o = JSON.parse(text);
  if (!o || o.app !== 'lernwelt' || o.kind !== 'spielstand' || !o.state) throw new Error('Das ist keine Spielstand-Datei der Lernwelt.');
  return migrate(o.state);
}
