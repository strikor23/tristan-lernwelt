// Zufall mit Startwert (Seed): Jede Aufgabe ist über ihren Seed exakt wiederholbar.
// Das braucht das Prüfsystem und „Aufgabe melden“.
let state = 1;
let seeded = false;
export function setSeed(n) { state = (n >>> 0) || 1; seeded = true; }
export function newSeed() { return (Math.floor(Math.random() * 0x7fffffff) + 1) >>> 0; }
export function rnd() {
  if (!seeded) return Math.random();
  // mulberry32
  state = (state + 0x6D2B79F5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const R = (a, b) => a + Math.floor(rnd() * (b - a + 1));
export const pick = a => a[Math.floor(rnd() * a.length)];
export const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
