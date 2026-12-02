// Wiederholungsplaner nach FSRS (Free Spaced Repetition Scheduler, Standardgewichte).
// Note: 1 = vergessen, 2 = schwer, 3 = gut, 4 = leicht. Gilt für Aufgabentypen und (später) Vokabeln.
const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const DECAY = -0.5, FACTOR = 19 / 81, RETENTION = 0.9, DAY = 86400000;
const clampD = d => Math.min(10, Math.max(1, d));
const initD = g => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1);
export const retrievability = (days, s) => Math.pow(1 + FACTOR * days / s, DECAY);
export const interval = s => Math.max(1, Math.round(s / FACTOR * (Math.pow(RETENTION, 1 / DECAY) - 1)));

export function dayKey(t = Date.now()) {
  const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

// card: {s, d, due (Zeitstempel), last (Zeitstempel), reps, lapses}
export function review(card, g, now = Date.now()) {
  g = Math.min(4, Math.max(1, Math.round(g)));
  const c = Object.assign({ s: 0, d: 0, due: 0, last: 0, reps: 0, lapses: 0 }, card || {});
  if (!c.reps) {
    c.s = W[g - 1]; c.d = initD(g);
  } else {
    const elapsed = Math.max(0, (dayStart(now) - dayStart(c.last)) / DAY);
    if (elapsed < 1) {
      c.s = c.s * Math.exp(W[17] * (g - 3 + W[18]));
    } else {
      const r = retrievability(elapsed, c.s);
      if (g === 1) {
        c.s = Math.min(c.s, W[11] * Math.pow(c.d, -W[12]) * (Math.pow(c.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
        c.lapses++;
      } else {
        const hard = g === 2 ? W[15] : 1, easy = g === 4 ? W[16] : 1;
        c.s = c.s * (Math.exp(W[8]) * (11 - c.d) * Math.pow(c.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy + 1);
      }
    }
    const dd = -W[6] * (g - 3);
    const d1 = c.d + dd * (10 - c.d) / 9;
    c.d = clampD(W[7] * initD(4) + (1 - W[7]) * d1);
  }
  c.s = Math.max(0.1, c.s);
  c.reps++; c.last = now;
  const days = g === 1 ? 0 : interval(c.s);   // vergessen: heute/morgen nochmal
  c.due = dayStart(now) + Math.max(g === 1 ? 1 : days, 1) * DAY;
  return c;
}

export const isDue = (card, now = Date.now()) => !!card && card.reps > 0 && card.due <= now;
export function currentR(card, now = Date.now()) {
  if (!card || !card.reps) return 0;
  return retrievability(Math.max(0, (now - card.last) / DAY), card.s);
}
// Tagesnote aus den Ersttreffern eines Tages
export function gradeFromDay(r, w) {
  const n = r + w; if (!n) return null;
  const acc = r / n;
  if (acc < 0.6) return 1;
  if (acc < 0.85) return 2;
  if (acc === 1 && n >= 3) return 4;
  return 3;
}
