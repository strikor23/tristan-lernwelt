// Spielstand im Browser (localStorage). Das Format ist versioniert.
// Regel: Ein Update ändert das Format nur zusammen mit einer Migration in MIGRATIONS und einem Test.
export const KEY = 'lernwelt_v1';
export const VERSION = 1;

export function blank() {
  return {
    v: VERSION,
    created: Date.now(),
    profile: { name: 'Tristan', heroName: '', setting: '', title: '', interview: null, storyOff: false },
    xp: 0, hits: 0, maxCombo: 0, playMs: 0, bestBlitz: 0,
    days: {},        // 'JJJJ-MM-TT': {ms, n, r, quest: [Runden-IDs]}
    packs: {},       // packId: {lv: {'w-l': {done, stars, best}}, boss: {best, wins, tries}}
    skills: {},      // skillId: {r, w, tier, recent: [1,0,…], days: {datum: [r,w]}, card: {FSRS}, lastDay}
    err: [],         // {d, sk, q, a, c, cat, seed}
    reported: [],    // {d, sk, seed, q, c, a, note}
    ach: {},
    gear: {},
    titles: {},
  };
}

// Jede Migration bekommt den Stand der Version n und gibt Version n+1 zurück.
export const MIGRATIONS = {
  // 1: s => { …; s.v = 2; return s; }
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
