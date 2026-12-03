// Raid in der Portal-Halle: Mehrere Helden an einem Gerät besiegen gemeinsam einen großen Boss.
// Jeder rechnet auf seinem eigenen Niveau. Kein Punktevergleich: Es zählt nur, was das Team schafft.
import { setSeed, newSeed, R, pick } from '../core/rng.js';
import { fmtDE } from '../core/check.js';

export const CLASSES = {
  klinge: { name: 'Klingentänzer', icon: '⚔', power: 'Serie: Jeder Treffer in Folge schlägt härter zu.', special: 'Wirbelklinge' },
  rune: { name: 'Runenweber', icon: '✦', power: 'Tempo: Schnell und richtig zählt doppelt.', special: 'Runensturm' },
  schild: { name: 'Bollwerk', icon: '⛨', power: 'Schild: Jeder Treffer lädt einen Schild, der einen Gegenschlag fürs Team abfängt.', special: 'Festungswall' },
  licht: { name: 'Lichtrufer', icon: '✚', power: 'Heilung: Jeder Treffer heilt ein Herz fürs Team.', special: 'Morgenlicht' },
};

// Aufgaben-Niveau je Held. „self“ = eigene Themen aus der Lernwelt (zählt fürs eigene Lernen).
export const LEVELS = { self: 'Meine Themen', k2: 'Klasse 2', k3: 'Klasse 3', k4: 'Klasse 4', groessen: 'Klasse 5: Größen', profi: 'Erwachsene' };

export const RAID_BOSS = {
  name: 'Der Vergessens-Koloss',
  intro: 'Aus dem Portal steigt ein Riese aus grauem Stein. Er frisst alles, was man gelernt und nie wiederholt hat. Allein hat keiner eine Chance. Zusammen schon.',
  phases: ['Der Koloss knirscht und hebt die Faust.', 'Risse ziehen sich durch seinen Panzer!', 'Er wankt! Noch ein paar Treffer!'],
};

export function raidStart(n) {
  const players = Math.max(1, Math.min(4, n));
  const perHero = players <= 2 ? 5 : 4;
  const turns = perHero * players;
  const hp = Math.round(turns * 10 * 0.75 / 5) * 5;
  const hearts = Math.min(6, 2 + players);
  return { hp, maxHp: hp, hearts, maxHearts: hearts, shield: 0, turn: 0, turns, perHero, streak: Array(players).fill(0), hits: 0, specials: 0 };
}

// Ein Zug: Ergebnis eines Helden. Gibt zurück, was passiert ist (für die Anzeige).
export function raidHit(st, hero, cls, ok, fast) {
  const out = { dmg: 0, special: null, healed: 0, blocked: false, heartLost: false };
  st.turn++;
  if (ok) {
    st.hits++; st.streak[hero]++;
    const s = st.streak[hero];
    let dmg = 10;
    if (cls === 'klinge') dmg += 3 * Math.min(s - 1, 3);
    if (cls === 'rune' && fast) dmg *= 2;
    if (cls === 'schild') { dmg = 8; if (st.shield < 2) st.shield++; }
    if (cls === 'licht') { if (st.hearts < st.maxHearts) { st.hearts++; out.healed = 1; dmg = 8; } }
    if (s % 3 === 0) {
      out.special = CLASSES[cls].special; st.specials++; dmg += 15;
      if (cls === 'schild') st.shield = 2;
      if (cls === 'licht') { out.healed += st.maxHearts - st.hearts; st.hearts = st.maxHearts; }
    }
    out.dmg = dmg; st.hp = Math.max(0, st.hp - dmg);
  } else {
    st.streak[hero] = 0;
    if (st.shield > 0) { st.shield--; out.blocked = true; } else { st.hearts = Math.max(0, st.hearts - 1); out.heartLost = true; }
  }
  return out;
}
export function raidOver(st) { return st.hp <= 0 ? 'win' : st.hearts <= 0 ? 'lose' : st.turn >= st.turns ? 'flee' : null; }
export function raidPhase(st) { const p = st.hp / st.maxHp; return p > 0.66 ? 0 : p > 0.33 ? 1 : 2; }

/* ---------- Rechenaufgaben für Mitspieler ohne eigene Lernwelt (Kopfrechnen nach Klassenstufe) ---------- */
const N = x => fmtDE(x);
const field = ans => ({ ans, suf: '', w: Math.max(2, N(ans).length) });

function plus(a, b) {
  const ans = a + b, big = b >= 100 ? 100 : 10, b0 = Math.floor(b / big) * big, b1 = b - b0;
  const steps = b0 && b1 ? [`Zerlege ${N(b)} in ${N(b0)} und ${N(b1)}.`, `${N(a)} + ${N(b0)} = ${N(a + b0)}`, `${N(a + b0)} + ${N(b1)} = ${N(ans)}`] : [`${N(a)} + ${N(b)} = ${N(ans)}`];
  return { op: '+', a, b, ans, steps, hint: 'Erst die großen Stellen addieren, dann den Rest.' };
}
function minus(a, b) {
  const ans = a - b, big = b >= 100 ? 100 : 10, b0 = Math.floor(b / big) * big, b1 = b - b0;
  const steps = b0 && b1 ? [`Zerlege ${N(b)} in ${N(b0)} und ${N(b1)}.`, `${N(a)} − ${N(b0)} = ${N(a - b0)}`, `${N(a - b0)} − ${N(b1)} = ${N(ans)}`] : [`${N(a)} − ${N(b)} = ${N(ans)}`];
  return { op: '−', a, b, ans, steps, hint: 'Zieh erst die großen Stellen ab, dann den Rest. Probe: Ergebnis plus die zweite Zahl.' };
}
function mal(a, b) {
  const ans = a * b;
  if (a < 10 && b < 10) return { op: '·', a, b, ans, steps: [`${a} · ${b} = ${N(ans)}`, `Probe: ${N(ans)} : ${b} = ${a}`], hint: `Denk an die Kernaufgaben: ${a} · ${Math.min(b, 5)} und dann weiter.` };
  const big = b >= 10 ? b : a, small = b >= 10 ? a : b;
  const t = Math.floor(big / 10) * 10, o = big - t;
  const steps = o ? [`Zerlege ${N(big)} in ${N(t)} und ${o}.`, `${N(t)} · ${N(small)} = ${N(t * small)}`, `${o} · ${N(small)} = ${N(o * small)}`, `${N(t * small)} + ${N(o * small)} = ${N(ans)}`] : [`${N(t / 10)} · ${N(small)} = ${N(t / 10 * small)}, also ${N(big)} · ${N(small)} = ${N(ans)}`];
  return { op: '·', a, b, ans, steps, hint: 'Zerlege die größere Zahl in Zehner und Einer und rechne beide Teile einzeln.' };
}
function geteilt(q, b) {
  const a = q * b;
  return { op: ':', a, b, ans: q, steps: [`Welche Zahl mal ${N(b)} ergibt ${N(a)}?`, `${N(q)} · ${N(b)} = ${N(a)}, also ${N(a)} : ${N(b)} = ${N(q)}`], hint: `Denk rückwärts: ? · ${N(b)} = ${N(a)}.` };
}

const GEN = {
  k2: t => pick([
    () => { const a = R(10, 70), b = R(3, Math.min(29, 100 - a)); return plus(a, b); },
    () => { const a = R(20, 99), b = R(3, Math.min(a - 1, t > 1 ? 39 : 19)); return minus(a, b); },
    () => mal(R(1, 10), pick([2, 5, 10])),
    () => geteilt(R(1, 10), pick([2, 5, 10])),
  ])(),
  k3: t => pick([
    () => mal(R(2, 10), R(2, 10)),
    () => geteilt(R(2, 10), R(2, 10)),
    () => { const a = R(100, 700), b = R(11, Math.min(299, 1000 - a)); return plus(a, b); },
    () => { const a = R(200, 999), b = R(11, Math.min(a - 1, 299)); return minus(a, b); },
  ])(),
  k4: t => pick([
    () => mal(R(12, t > 1 ? 99 : 49), R(3, 9)),
    () => geteilt(R(12, 99), R(3, 9)),
    () => { const a = R(1000, 7000), b = R(110, 2900); return plus(a, b); },
    () => { const a = R(2000, 9999), b = R(110, 1900); return minus(a, b); },
  ])(),
  profi: t => pick([
    () => mal(R(13, 49), R(12, 29)),
    () => geteilt(R(12, 40), R(12, 25)),
    () => { const a = R(1200, 8900), b = R(1100, 9800); return plus(a, b); },
    () => { const a = R(5000, 9999), b = R(1100, 4900); return minus(a, b); },
  ])(),
};

export function make(g, sys, tier = 1, key, seed) {
  if (seed == null) seed = newSeed();
  setSeed(seed);
  if (!GEN[sys]) throw new Error('Unbekanntes Raid-Niveau ' + sys);
  const x = GEN[sys](tier);
  return {
    kind: 'fill', g: 'rechnen', sys, skill: 'rechnen:' + sys, tier,
    prompt: 'Rechne im Kopf.', parts: [`${N(x.a)} ${x.op} ${N(x.b)} =`, field(x.ans)],
    hint: x.hint, steps: x.steps, ansText: N(x.ans),
    seed, gen: ['rechnen', sys, tier, key || null], uid: 'r' + seed.toString(36) + sys,
  };
}
export const RAID_PACK = {
  id: 'raid-rechnen', title: 'Raid-Rechnen', make, answerText: t => t.ansText,
  skillName: k => 'Kopfrechnen (' + (LEVELS[k.split(':')[1]] || k) + ')', levels: Object.keys(GEN),
};
