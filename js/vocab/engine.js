// Vokabel-Logik ohne Bildschirm: Antwortprüfung, Lernstand je Wort, Planung von Runden und Tests.
// Regeln (Christian, 7.12.2026): Ein Wort gilt erst als gekonnt, wenn es ohne Hilfe von Deutsch nach Englisch
// richtig geschrieben wird. Groß/klein ist egal, außer bei Eigennamen und „I“. Im Probetest gilt: falsch ist falsch.
import { review, currentR, dayKey } from '../core/srs.js';
import { lev } from '../core/check.js';

/* ================= Paket vorbereiten ================= */
export function slug(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
}
export const meanings = de => String(de || '').split(/;\s*/).map(x => x.trim()).filter(Boolean);
// Groß/klein zählt hier: „Lesen“ (reading) ist nicht „lesen“ (to read)
const meaningKey = m => m.replace(/[.!?…]+$/g, '').replace(/\s+/g, ' ').trim();

// raw: {id, lang, title, sections:[{id, name, pages}], words:[{id?, en, alt?, de, type, ex?, note?, sec}]}
export function prepPack(raw) {
  const p = Object.assign({}, raw);
  const used = new Set();
  p.sections = raw.sections.map((s, i) => Object.assign({ idx: i }, s));
  const secIdx = new Map(p.sections.map(s => [s.id, s.idx]));
  p.words = raw.words.map((w, i) => {
    let id = w.id || (w.sec + ':' + slug(w.en));
    while (used.has(id)) id += '_';
    used.add(id);
    return Object.assign({}, w, { id, i, si: secIdx.has(w.sec) ? secIdx.get(w.sec) : -1, acc: acceptKeys(w, raw.lang), mk: meanings(w.de).map(meaningKey) });
  });
  p.byId = new Map(p.words.map(w => [w.id, w]));
  // Wörter mit gleicher deutscher Bedeutung (klein → little/small): beide gelten als richtig
  const byMeaning = new Map();
  for (const w of p.words) for (const m of w.mk) { if (!byMeaning.has(m)) byMeaning.set(m, []); byMeaning.get(m).push(w); }
  // nur bei genau gleicher Bedeutung (sonst würde „end“ für „ending“ zählen)
  const same = (a, b) => a.mk.length === b.mk.length && a.mk.every(m => b.mk.includes(m));
  for (const w of p.words) w.syn = [...new Set(w.mk.flatMap(m => byMeaning.get(m)).filter(x => x !== w && same(x, w)))].map(x => x.id);
  // Fremde englische Wörter zum Erkennen von Verwechslungen
  p.byKey = new Map();
  for (const w of p.words) for (const k of w.acc) if (!p.byKey.has(k.key)) p.byKey.set(k.key, w);
  return p;
}

/* ================= Antwortprüfung ================= */
const CONTRACTIONS = [
  [/\bi'm\b/g, 'i am'], [/\byou're\b/g, 'you are'], [/\bwe're\b/g, 'we are'], [/\bthey're\b/g, 'they are'],
  [/\bhe's\b/g, 'he is'], [/\bshe's\b/g, 'she is'], [/\bit's\b/g, 'it is'], [/\bthat's\b/g, 'that is'],
  [/\bwhat's\b/g, 'what is'], [/\bwhere's\b/g, 'where is'], [/\bwho's\b/g, 'who is'], [/\bhere's\b/g, 'here is'],
  [/\bthere's\b/g, 'there is'], [/\bname's\b/g, 'name is'], [/\bdog's\b/g, 'dog is'],
  [/\bisn't\b/g, 'is not'], [/\baren't\b/g, 'are not'], [/\bdon't\b/g, 'do not'], [/\bdoesn't\b/g, 'does not'],
  [/\bcan't\b/g, 'cannot'], [/\bcan not\b/g, 'cannot'], [/\bhaven't\b/g, 'have not'], [/\bhasn't\b/g, 'has not'],
  [/\bwasn't\b/g, 'was not'], [/\bi've\b/g, 'i have'], [/\byou've\b/g, 'you have'], [/\bwe've\b/g, 'we have'], [/\bthey've\b/g, 'they have'],
  [/\bi'll\b/g, 'i will'], [/\bit'll\b/g, 'it will'], [/\bi'd\b/g, 'i would'],
];
// Grundform für den Vergleich: Satzzeichen, Platzhalter „...“ und Abkürzungen sind egal
export function basic(s) {
  return String(s ?? '').normalize('NFC')
    .replace(/[’`´‘]/g, "'").replace(/[‐‑–—]/g, '-')
    .replace(/\.\.\.|…/g, ' ')
    .replace(/[.,!?;:"“”„()]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
// Längenstriche (Latein: clāmāre) zählen beim Prüfen nicht, im Test schreibt man sie nicht
export const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0304\u0306]/g, '').normalize('NFC');
export function key(s) {
  let k = plain(basic(s)).toLowerCase();
  for (const [re, to] of CONTRACTIONS) k = k.replace(re, to);
  return k.replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim();
}
// Wörter, deren Großschreibung zählt: „I“ und Eigennamen (großgeschrieben, nicht am Satzanfang),
// bei Einzelwörtern auch Wörter wie „English“, „Mr“, „Mrs“ (Abkürzungen wie TV, OK nicht).
export function capsOf(en, type) {
  const toks = basic(en).split(' ').filter(Boolean);
  const out = [];
  toks.forEach((t, i) => {
    const w = t.replace(/'.*$/, '');
    if (w === 'I') { out.push('I'); return; }
    if (!/^[A-Z]/.test(w)) return;
    if (/^[A-Z]{2,}$/.test(w)) return;                 // TV, OK
    if (i === 0 && toks.length > 1) return;              // Satzanfang
    if (i === 0 && type === 'phrase') return;            // „Hello.“
    out.push(w);
  });
  return [...new Set(out)];
}
// Varianten aus Klammern: „to listen (to)“ → „to listen“, „to listen to“
function paren(s) {
  const m = s.match(/^(.*?)\(([^)]*)\)(.*)$/);
  if (!m) return [s];
  return [...new Set([...paren(m[1] + m[3]), ...paren(m[1] + m[2] + m[3])])].map(x => x.replace(/\s+/g, ' ').trim());
}
export function acceptKeys(w, lang) {
  const forms = [w.en, ...(w.alt || [])];
  const out = new Map();
  for (const f of forms) for (const v of paren(f)) {
    const k = key(v); if (!k) continue;
    out.set(k, { key: k, form: v, caps: lang === 'la' ? [] : capsOf(v, w.type) });
    // Latein: Lernform „clāmāre, clāmō“; der Infinitiv allein gilt auch (mit Hinweis auf die Lernform)
    if (lang === 'la' && w.type === 'verb' && /,/.test(v)) { const inf = v.split(',')[0].trim(); const k2 = key(inf); if (k2 && !out.has(k2)) out.set(k2, { key: k2, form: inf, caps: [], short: true }); }
    // Verben ohne „to“ gelten auch (mit Hinweis)
    if (w.type === 'verb' && /^to /.test(k)) { const k2 = k.slice(3); if (!out.has(k2)) out.set(k2, { key: k2, form: v.replace(/^to /i, ''), caps: capsOf(v, w.type), noTo: true }); }
  }
  return [...out.values()];
}
function capsOk(raw, caps) {
  const toks = basic(raw).split(' ');
  return caps.every(c => toks.some(t => t.replace(/'.*$/, '') === c));
}

// Prüft eine Antwort. Ergebnis: {ok, empty, caseErr, noTo, syn (Wort), confused (Wort), dist, best (Zielform)}
export function check(pack, word, raw) {
  const g = key(raw);
  if (!g) return { empty: true, ok: false };
  const hit = word.acc.find(a => a.key === g);
  if (hit) {
    if (!capsOk(raw, hit.caps)) return { ok: false, caseErr: true, caps: hit.caps, best: hit.form, dist: 0 };
    return { ok: true, noTo: !!hit.noTo, short: !!hit.short, best: hit.form, exact: plain(basic(raw)) === plain(basic(hit.form)) };
  }
  // Gleiche deutsche Bedeutung (Synonym im Buch): zählt als richtig
  for (const sid of word.syn || []) {
    const s = pack.byId.get(sid); const h = s && s.acc.find(a => a.key === g);
    if (h && capsOk(raw, h.caps)) return { ok: true, syn: s, best: word.en };
  }
  const dists = word.acc.map(a => [lev(a.key, g), a]);
  dists.sort((a, b) => a[0] - b[0]);
  const [dist, near] = dists[0];
  // Verwechslung mit einem anderen Wort aus dem Paket
  const other = pack.byKey.get(g);
  return { ok: false, dist, best: near.form, confused: other && other !== word ? other : null, nearMiss: dist > 0 && dist <= Math.max(1, Math.floor(near.key.length / 6)) };
}

// Buchstabenvergleich für die Anzeige: [{c, s}] mit s = 'ok' | 'bad' (falsch/zu viel) | 'miss' (fehlt hier)
export function diff(given, target) {
  const a = String(given), b = String(target);
  const m = a.length, n = b.length;
  const D = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));
  const eq = (x, y) => x.toLowerCase() === y.toLowerCase();
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (eq(a[i - 1], b[j - 1]) ? 0 : 1));
  const out = []; let i = m, j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (eq(a[i - 1], b[j - 1]) ? 0 : 1)) { out.push({ c: a[i - 1], s: eq(a[i - 1], b[j - 1]) ? 'ok' : 'bad' }); i--; j--; }
    else if (i > 0 && D[i][j] === D[i - 1][j] + 1) { out.push({ c: a[i - 1], s: 'bad' }); i--; }
    else { out.push({ c: b[j - 1], s: 'miss' }); j--; }
  }
  return out.reverse();
}
// Tipp: Anfangsbuchstabe und Länge, z. B. „b _ _ _ _ _ _“
export function pattern(en, reveal = 1) {
  let shown = 0;
  return [...String(en)].map(ch => /[a-z]/i.test(ch) ? (shown++ < reveal ? ch : '_') : ch === ' ' ? ' ' : ch).join(' ');
}
// Fehlerjagd: plausible Falschschreibungen eines Wortes
export function misspellings(en, rnd = Math.random) {
  const w = String(en); const out = new Set();
  const letters = [...w].map((c, i) => [c, i]).filter(([c]) => /[a-z]/i.test(c));
  const tries = [
    () => { const d = letters.find(([c], k) => k > 0 && letters[k - 1][0] === c); return d ? w.slice(0, d[1]) + w.slice(d[1] + 1) : null; }, // Doppelbuchstabe weg
    () => { const [c, i] = letters[1 + Math.floor(rnd() * Math.max(1, letters.length - 1))] || []; return c ? w.slice(0, i) + c + w.slice(i) : null; }, // Buchstabe doppelt
    () => { if (letters.length < 4) return null; const k = 1 + Math.floor(rnd() * (letters.length - 2)); const [a, i] = letters[k], [b, j] = letters[k + 1]; if (j !== i + 1 || a === b) return null; return w.slice(0, i) + b + a + w.slice(j + 1); }, // Dreher
    () => { const pairs = [['ie', 'ei'], ['ou', 'uo'], ['ea', 'ee'], ['oo', 'u'], ['th', 't'], ['ck', 'k'], ['ph', 'f'], ['y', 'i'], ['c', 'k'], ['w', 'v'], ['sh', 'sch'], ['ee', 'i']]; for (const [x, y] of pairs.sort(() => rnd() - 0.5)) if (w.includes(x)) return w.replace(x, y); return null; },
    () => { if (letters.length < 4) return null; const k = 1 + Math.floor(rnd() * (letters.length - 2)); const i = letters[k][1]; return w.slice(0, i) + w.slice(i + 1); }, // Buchstabe fehlt
  ];
  for (let n = 0; n < 40 && out.size < 3; n++) { const f = tries[n % tries.length](); if (f && f.toLowerCase() !== w.toLowerCase() && /[a-z]/i.test(f)) out.add(f); }
  return [...out];
}

/* ================= Lernstand je Wort ================= */
// S.vocab[packId] = {w: {wortId: {c (FSRS-Karte), r, x (falsch), d (letzter Tag mit Wertung), ok (letzte Antwort richtig),
//   od: [Tage mit richtiger Antwort ohne Hilfe], h (Hilfen), seen}}, upto (aktueller Stand: Abschnitt-ID), tests: [], conf: {}, probes: []}
export function vstate(S, packId) {
  S.vocab = S.vocab || {};
  const v = S.vocab[packId] || (S.vocab[packId] = {});
  v.w = v.w || {}; v.tests = v.tests || []; v.conf = v.conf || {}; v.probes = v.probes || [];
  return v;
}
export const wrec = (v, id) => v.w[id] || (v.w[id] = { c: null, r: 0, x: 0, d: null, ok: null, od: [], h: 0, seen: 0 });

// Ein Versuch „Deutsch → Englisch“. helped: mit Tipp/Hilfe gelöst (zählt nicht als gekonnt).
// Die FSRS-Karte wird nur mit dem ersten Versuch eines Tages fortgeschrieben (wie in der Schule: einmal abgefragt).
export function record(S, packId, wordId, { ok, helped = false, fast = false, now = Date.now() }) {
  const v = vstate(S, packId), k = wrec(v, wordId), today = dayKey(now);
  if (!k.seen) k.seen = now;
  const clean = ok && !helped;
  if (clean) k.r++; else k.x++;
  if (helped) k.h++;
  if (k.d !== today) { k.c = review(k.c, clean ? (fast && k.c && k.c.reps >= 1 ? 4 : 3) : 1, now); k.d = today; }
  else if (!clean && k.ok !== false && k.c) { k.c = Object.assign({}, k.c, { due: Math.min(k.c.due, new Date(now).setHours(0, 0, 0, 0) + 86400000) }); }
  k.ok = clean;
  if (clean && !k.od.includes(today)) { k.od.push(today); if (k.od.length > 6) k.od.shift(); }
  return k;
}
export function introduce(S, packId, wordId, now = Date.now()) { const k = wrec(vstate(S, packId), wordId); if (!k.seen) k.seen = now; return k; }
export function noteConfusion(S, packId, a, b) { const v = vstate(S, packId); const k = [a, b].sort().join('|'); v.conf[k] = (v.conf[k] || 0) + 1; }

// „Sicher“: an mindestens zwei Tagen ohne Hilfe richtig und die letzte Antwort war richtig
export const isSure = k => !!k && k.ok === true && (k.od || []).length >= 2;
export const isNew = k => !k || !k.seen;
export function status(k) { return isNew(k) ? 'neu' : isSure(k) ? 'sicher' : k.ok === false ? 'wackelt' : 'lernt'; }

/* ================= Welche Wörter gelten als gelernt? ================= */
export function activeWords(pack, v) {
  const lim = v.upto ? pack.sections.findIndex(s => s.id === v.upto) : -1;
  return pack.words.filter(w => lim >= 0 && w.si <= lim);
}
export function testWords(pack, test) { const s = new Set(test.secs || []); return pack.words.filter(w => s.has(w.sec)); }

/* ================= Runden planen ================= */
// Ergebnis: Liste von Schritten {w, kind}. kind: 'intro' (neues Wort zeigen), 'match' (Zuordnen, mehrere Wörter),
// 'type' (Deutsch → Englisch), 'cloze' (Lückensatz), 'listen' (Hördiktat), 'spot' (Fehlerjagd)
export function pickKind(w, k, rnd = Math.random, opts = {}) {
  // Latein: Deutsch → Latein schreiben, dazu Latein → Deutsch erkennen ('mean'); kein Hördiktat, keine Lückensätze
  if (opts.lang === 'la') return (!k || !k.c || k.ok === false) ? (rnd() < 0.25 ? 'mean' : 'type') : (rnd() < 0.35 ? 'mean' : 'type');
  if (!k || !k.c || k.c.reps < 2 || k.ok === false) return rnd() < 0.3 && w.ex ? 'cloze' : 'type';
  const r = rnd();
  if (r < 0.55) return 'type';
  if (r < 0.8 && w.ex) return 'cloze';
  if (r < 0.9 && opts.voice) return 'listen';
  if (/^[a-z][a-z' -]{3,}$/i.test(w.en) && w.type !== 'phrase') return 'spot';
  return 'type';
}
const shuffle = (a, rnd) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Tagestraining über alle gelernten Wörter: fällige zuerst (geringste Erinnerung), dann Wackler, dann neue
export function dailyRound(S, pack, { now = Date.now(), n = 16, firstMax = 10, rnd = Math.random, voice = false, extra = [] } = {}) {
  const v = vstate(S, pack.id); const today = dayKey(now);
  const act = activeWords(pack, v).concat(extra.filter(w => !activeWords(pack, v).includes(w)));
  const due = [], shaky = [], fresh = [], rest = [];
  for (const w of act) {
    const k = v.w[w.id];
    if (isNew(k)) fresh.push(w);
    else if (k.ok === false && k.d !== today) shaky.push(w);
    else if (k.c && k.c.due <= now && k.d !== today) due.push(w);
    else if (k.d !== today) rest.push(w);
  }
  due.sort((a, b) => currentR(v.w[a.id].c, now) - currentR(v.w[b.id].c, now));
  rest.sort((a, b) => currentR(v.w[a.id].c, now) - currentR(v.w[b.id].c, now));
  // Wörter aus dem Dauertrainer sind in der Schule schon gelernt: noch nie abgefragte werden direkt abgefragt
  // (Erstabfrage, ohne Einführung), in Buch-Reihenfolge. Wer es kann, spart Zeit; was nicht sitzt, kommt öfter.
  const firsts = fresh.slice(0, Math.max(0, Math.min(firstMax, n - Math.min(due.length + shaky.length, n - 4))));
  const reviews = [...shaky, ...due];
  const fill = reviews.length + firsts.length < n ? rest.slice(0, n - reviews.length - firsts.length) : [];
  const old = shuffle([...reviews.slice(0, n - firsts.length), ...firsts, ...fill].slice(0, n), rnd);
  return buildSteps(S, pack, [], old, { rnd, voice });
}
// Vokabeltest-Training: nur die Wörter des Tests. Neue in Portionen, dann alles, was noch nicht sicher ist.
export function testRound(S, pack, test, { now = Date.now(), n = 16, newMax = 10, rnd = Math.random, voice = false } = {}) {
  const v = vstate(S, pack.id); const today = dayKey(now);
  const ws = testWords(pack, test);
  const fresh = ws.filter(w => isNew(v.w[w.id]));
  const notSure = ws.filter(w => !isNew(v.w[w.id]) && !isSure(v.w[w.id]));
  notSure.sort((a, b) => (v.w[a.id].ok === false ? 0 : 1) - (v.w[b.id].ok === false ? 0 : 1) || (v.w[a.id].d === today) - (v.w[b.id].d === today));
  const sure = ws.filter(w => isSure(v.w[w.id])).sort((a, b) => currentR(v.w[a.id].c, now) - currentR(v.w[b.id].c, now));
  // Runde mit neuen Wörtern: bis zu 10 neue, dazwischen bis zu 8 Wiederholungen (Interleaving); sonst nur festigen
  // Schon in der Schule gelernt (known): nichts neu einführen, sondern direkt abfragen. Wer es kann, ist schnell durch.
  if (test.known) {
    const firsts = fresh.slice(0, newMax ? Math.min(newMax, 16) : 0);
    const old = [...notSure, ...(newMax ? [] : sure)].slice(0, Math.max(0, n - firsts.length));
    return buildSteps(S, pack, [], shuffle([...firsts, ...old], rnd), { rnd, voice, firstType: true });
  }
  const newOnes = fresh.slice(0, Math.min(newMax, 10));
  const old = newOnes.length ? notSure.slice(0, 8) : [...notSure, ...sure].slice(0, n);
  return buildSteps(S, pack, newOnes, shuffle(old, rnd), { rnd, voice });
}
// Fehlerwörter: was zuletzt falsch war
export function errorRound(S, pack, words, { rnd = Math.random } = {}) {
  return buildSteps(S, pack, [], shuffle(words, rnd), { rnd, forceType: true });
}
function buildSteps(S, pack, newOnes, old, { rnd, voice, forceType, firstType }) {
  const v = vstate(S, pack.id);
  const steps = [];
  // Neue Wörter: zeigen (mit Beispiel und Aussprache), zuordnen, dann selbst schreiben, gemischt mit Wiederholungen
  for (let i = 0; i < newOnes.length; i += 5) {
    const grp = newOnes.slice(i, i + 5);
    for (const w of grp) steps.push({ w, kind: 'intro' });
    if (grp.length >= 3) steps.push({ kind: 'match', ws: grp });
  }
  const tail = [];
  const newType = newOnes.map(w => ({ w, kind: 'type' }));
  const olds = old.map(w => ({ w, kind: forceType || (firstType && isNew(v.w[w.id])) ? 'type' : pickKind(w, v.w[w.id], rnd, { voice, lang: pack.lang }) }));
  // neue Wörter nicht direkt hintereinander abfragen, sondern zwischen die Wiederholungen streuen
  let a = 0, b = 0;
  while (a < newType.length || b < olds.length) {
    if (b < olds.length) tail.push(olds[b++]);
    if (a < newType.length) tail.push(newType[a++]);
    if (b < olds.length && rnd() < 0.5) tail.push(olds[b++]);
  }
  return steps.concat(tail);
}

/* ================= Vokabeltest: Plan bis zum Termin ================= */
export function daysUntil(date, now = Date.now()) {
  const [y, m, d] = date.split('-').map(Number);
  const n = new Date(now); n.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d).getTime() - n.getTime()) / 86400000);
}
export function testProgress(S, pack, test) {
  const v = vstate(S, pack.id); const ws = testWords(pack, test);
  const c = { total: ws.length, neu: 0, lernt: 0, wackelt: 0, sicher: 0 };
  for (const w of ws) c[status(v.w[w.id])]++;
  return c;
}
// Was heute dran ist. Rückwärts vom Termin: neue Wörter auf die ersten Tage verteilen,
// zwei Tage vorher alles wiederholen und auf Papier proben, am Tag davor der Probetest.
export function testPlan(S, pack, test, now = Date.now()) {
  const d = daysUntil(test.date, now); const pr = testProgress(S, pack, test);
  const v = vstate(S, pack.id); const today = dayKey(now);
  const probeToday = v.probes.some(p => p.test === test.id && dayKey(p.d) === today);
  // Neue Wörter bis zwei Tage vorher; bei vielen Wörtern (mehr als 50) auf einen Tag mehr verteilen
  const many = pr.neu + testWords(pack, test).filter(w => v.w[w.id] && v.w[w.id].seen && dayKey(v.w[w.id].seen) === today).length > 50;
  const introDays = Math.max(1, d - (many && d >= 3 ? 1 : 2));
  // Tagesportion neuer Wörter: was heute schon eingeführt wurde, zählt mit (sonst wächst die Portion bei jeder Runde nach)
  const ws = testWords(pack, test);
  const todayNew = ws.filter(w => v.w[w.id] && v.w[w.id].seen && dayKey(v.w[w.id].seen) === today).length;
  const portion = Math.ceil((pr.neu + todayNew) / introDays);
  const perDay = Math.max(0, Math.min(pr.neu, portion - todayNew));
  const items = [];
  if (!pr.total) return { d, pr, items: [{ type: 'none', label: 'Für diese Seiten sind noch keine Vokabeln in der App.' }], minutes: 0 };
  if (d < 0) return { d, pr, items: [], minutes: 0 };
  if (d === 0) {
    items.push({ type: 'errors', label: 'Kurz aufwärmen: nur die Wörter, die zuletzt gewackelt haben (5 Min.)' });
    return { d, pr, items, minutes: 5 };
  }
  if (pr.neu && perDay) items.push({ type: 'round', label: test.known ? `Alle Wörter einmal abfragen: heute noch ${perDay} von ${pr.total} (was sitzt, ist schnell durch)` : `Neue Wörter lernen: heute noch ${perDay} (${pr.neu} von ${pr.total} sind neu)`, newMax: Math.min(perDay, 16), left: perDay });
  if (pr.lernt + pr.wackelt) items.push({ type: 'round', label: `Festigen: ${pr.lernt + pr.wackelt} Wörter sind noch nicht sicher`, newMax: 0 });
  if (d <= 2 && !pr.neu) items.push({ type: 'paper', label: 'Papier-Probe: auf ein Blatt schreiben, dann selbst kontrollieren' });
  if (d === 1 || (d === 2 && !pr.neu && pr.sicher >= pr.total * 0.6)) items.push({ type: 'probe', label: probeToday ? 'Probetest nochmal (nur wenn du magst)' : 'Probetest: wie in der Schule, ohne Hilfe' });
  if (!items.length || pr.sicher === pr.total) items.push({ type: 'round', label: 'Alles sicher: eine kurze Runde zum Wachhalten', newMax: 0 });
  return { d, pr, items, minutes: d <= 2 ? 15 : Math.min(30, 8 + Math.round(perDay * 0.6)) };
}
// Notenschätzung aus dem Probetest (Anteil richtig)
export function gradeFromPct(p) { return p >= 0.92 ? 1 : p >= 0.81 ? 2 : p >= 0.67 ? 3 : p >= 0.5 ? 4 : p >= 0.3 ? 5 : 6; }
