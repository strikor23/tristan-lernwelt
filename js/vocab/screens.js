// Vokabel-Bildschirme: Übersicht, Trainingsrunde (mehrere Eingabearten), Probetest mit Kontroll-Blick, Papier-Probe,
// Einstellungen in der Eltern-Ecke. Die Logik steckt in engine.js; hier nur Ablauf und Darstellung.
import * as V from './engine.js';
import { decryptJSON } from '../core/crypto.js';
import { dayKey } from '../core/srs.js';
import { VOCAB_PACKS, VOCAB_TESTS } from '../content.js';

const KEY_STORE = 'lernwelt_vokabelschluessel';
const CACHE = 'lernwelt_vokabeln_';
let X = null;              // Verbindung zur App (S, save, view, …), siehe init()
const PK = new Map();      // geladene Pakete: id → vorbereitetes Paket
const STATE = {};          // id → 'ok' | 'locked' | 'badkey' | 'offline'
let R = null;              // laufende Runde
let VF = null;             // Formular „Vokabeltest eintragen“

export function init(ctx) { X = ctx; }
const S = () => X.S();
const esc = s => X.esc(s);
const store = () => window.localStorage;

/* ================= Laden und entschlüsseln ================= */
export async function load(passOverride) {
  const pass = (passOverride || store().getItem(KEY_STORE) || '').trim();
  for (const meta of VOCAB_PACKS) {
    let blob = null;
    try { const r = await fetch(meta.file, { cache: 'no-cache' }); if (r.ok) blob = await r.json(); } catch (e) { /* offline */ }
    const cached = store().getItem(CACHE + meta.id);
    if (!blob && !cached) { STATE[meta.id] = 'offline'; continue; }
    if (!pass) { STATE[meta.id] = 'locked'; continue; }
    try {
      let raw;
      if (blob) {
        const stamp = blob.ct.slice(0, 40);
        const c = cached ? JSON.parse(cached) : null;
        if (c && c.stamp === stamp && c.pass === await hashPass(pass)) raw = c.raw;
        else { raw = await V_decrypt(blob, pass); try { store().setItem(CACHE + meta.id, JSON.stringify({ stamp, pass: await hashPass(pass), raw })); } catch (e) { /* voll */ } }
      } else {
        const c = JSON.parse(cached); if (c.pass !== await hashPass(pass)) throw new Error('Schlüssel');
        raw = c.raw;
      }
      PK.set(meta.id, V.prepPack(Object.assign({}, raw, { id: meta.id }))); STATE[meta.id] = 'ok';
      setupState(meta);
    } catch (e) { STATE[meta.id] = 'badkey'; }
  }
  return STATE;
}
const V_decrypt = (blob, pass) => decryptJSON(blob, pass);
async function hashPass(p) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('vok|' + p.trim())); return [...new Uint8Array(b)].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join(''); }
export async function setKey(pass) {
  const st = await load(pass);
  if (Object.values(st).some(x => x === 'ok')) { store().setItem(KEY_STORE, pass.trim()); return true; }
  return false;
}
// Startwerte: Stand („bis Seite …“) aus dem Inhaltsverzeichnis; vorbei gegangene Tests gelten als gelernt
function setupState(meta) {
  const p = PK.get(meta.id), v = V.vstate(S(), meta.id);
  if (!v.upto && meta.upto) v.upto = meta.upto;
  const idx = id => p.sections.findIndex(s => s.id === id);
  for (const t of allTests(meta.id)) if (V.daysUntil(t.date) < 0) for (const sid of t.secs) if (idx(sid) > idx(v.upto)) v.upto = sid;
  X.save();
}
export const ready = () => [...PK.keys()].length > 0;
export const packs = () => [...PK.values()];
const pack = id => PK.get(id);
export function allTests(packId) {
  const v = S().vocab?.[packId] || {};
  const own = (v.tests || []).map(t => Object.assign({ src: 'eigen' }, t));
  const m = new Map();
  for (const t of VOCAB_TESTS.filter(t => t.pack === packId)) m.set(t.date, Object.assign({ src: 'content' }, t));
  for (const t of own) m.set(t.date, t);
  return [...m.values()].sort((a, b) => a.date.localeCompare(b.date));
}
function nextTest(packId) { return allTests(packId).find(t => V.daysUntil(t.date) >= 0) || null; }

/* ================= Sprachausgabe (englisch) ================= */
function enVoice() { try { const vs = speechSynthesis.getVoices(); return vs.find(v => /^en-GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null; } catch (e) { return null; } }
export const hasVoice = () => typeof speechSynthesis !== 'undefined' && !!enVoice();
function sayEN(text) {
  try {
    if (!('speechSynthesis' in window)) return false;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text).replace(/\.\.\.|…/g, ' ')); u.lang = 'en-GB'; u.rate = 0.85;
    const v = enVoice(); if (v) u.voice = v;
    speechSynthesis.speak(u); return true;
  } catch (e) { return false; }
}

/* ================= Startseite und Tagesquest ================= */
// Runden für die Tagesquest
export function questRounds() {
  const out = [];
  for (const p of packs()) {
    const v = V.vstate(S(), p.id), t = nextTest(p.id);
    const due = V.dailyRound(S(), p, { n: 99, firstMax: 0 }).filter(s => s.w).length;
    const unasked = V.activeWords(p, v).filter(w => V.isNew(v.w[w.id])).length, size = dailySize(p);
    const reps = Math.min(due, size.n - Math.min(unasked, size.firstMax));
    if (t && V.daysUntil(t.date) <= 7) {
      const pl = V.testPlan(S(), p, t);
      if (pl.items.length) out.push({ id: 'vok-test-' + p.id, name: 'Vokabeltest-Training', desc: `${t.title}: ${pl.items[0].label}`, vok: { pack: p.id, test: t.id || t.date, k: 0 } });
    }
    if (t && V.daysUntil(t.date) <= 1 && t.known) continue;   // Test morgen: die Testvorbereitung fragt genau diese Wörter ab
    if (V.activeWords(p, v).length) out.push({ id: 'vok-' + p.id, name: 'Vokabeln ' + langName(p) + ' (Dauertraining)', desc: unasked ? `${reps ? reps + ' Wiederholungen und ' : ''}${Math.min(unasked, size.firstMax)} alte Wörter, die die App noch nie abgefragt hat (noch ${unasked} offen).` : due ? `${Math.min(due, size.n)} Wörter sind heute dran, bunt gemischt.` : 'Kurze Runde zum Wachhalten.', vok: { pack: p.id } });
  }
  return out;
}
// Dauertraining: in Testwochen kürzer, damit die Zeit in die Testvorbereitung geht
function dailySize(p) { const t = nextTest(p.id); return t && V.daysUntil(t.date) <= 4 ? { n: 10, firstMax: 5 } : { n: 16, firstMax: 10 }; }
const langName = p => p.lang === 'en' ? 'Englisch' : p.lang === 'la' ? 'Latein' : p.title;
// Sprachabhängige Texte. Latein: keine Sprachausgabe, Längenstriche zählen nicht, Verben mit Lernform.
const LG = p => p && p.lang === 'la'
  ? { adj: 'lateinische', word: 'ein lateinisches Wort', ctrl: ['Jedes Wort nochmal Buchstabe für Buchstabe lesen: Doppelbuchstaben (exspectāre, appropinquāre)? Vertauschte Buchstaben?', 'Verben mit Lernform: Infinitiv und 1. Person (clāmāre, clāmō).', 'Längenstriche musst du nicht schreiben.'] }
  : { adj: 'englischen', word: 'ein englisches Wort', ctrl: ['Jedes Wort nochmal Buchstabe für Buchstabe lesen: Doppelbuchstaben? Vertauschte Buchstaben?', '<b>I</b> und Namen groß? Apostroph richtig (I\'m, can\'t)?', 'Verben mit <b>to</b>? Mehrzahl-Wörter mit <b>s</b> (trousers, jeans)?'] };
const canSay = p => !p || p.lang !== 'la';
// Für Tipps und Buchstabenvergleich: ohne Längenstriche (die tippt man nicht)
const pl = s => (R && R.p && R.p.lang === 'la' ? V.plain(s) : s);
export function homePanel() {
  const st = Object.values(STATE);
  if (!VOCAB_PACKS.length) return '';
  if (!ready()) return st.includes('locked') || st.includes('badkey') ? `<section class="pn notice"><p><b>Vokabeln:</b> Die Vokabellisten sind noch gesperrt. Eltern geben den Schlüssel einmal in der Eltern-Ecke ein.</p></section>` : '';
  return packs().map(p => {
    const t = nextTest(p.id); if (!t) return '';
    const d = V.daysUntil(t.date), pr = V.testProgress(S(), p, t);
    return `<section class="countdown vok"><span class="big dg">${d}</span><div style="flex:1"><b>${d === 0 ? 'Heute' : d === 1 ? 'Morgen' : 'Tage bis'}: ${esc(t.title)}</b><br><span>${pr.sicher} von ${pr.total} Wörtern sicher${pr.neu ? ` · ${pr.neu} noch neu` : ''}.</span></div><button class="btn red" data-act="vhub" data-p="${p.id}">Vokabeln</button></section>`;
  }).join('');
}

/* ================= Übersicht ================= */
export function hub(pid) {
  const p = pid ? pack(pid) : packs()[0];
  if (!p) return locked();
  const v = V.vstate(S(), p.id), t = nextTest(p.id);
  const act = V.activeWords(p, v);
  const cnt = { neu: 0, lernt: 0, wackelt: 0, sicher: 0 }; for (const w of act) cnt[V.status(v.w[w.id])]++;
  const daily = V.dailyRound(S(), p, dailySize(p)).filter(s => s.w && s.kind !== 'intro');
  const shaky = act.filter(w => v.w[w.id]?.ok === false);
  let testHtml = '';
  if (t) {
    const pl = V.testPlan(S(), p, t), pr = pl.pr;
    const seg = k => pr.total ? Math.round(pr[k] / pr.total * 100) : 0;
    testHtml = `<section class="pn exam"><div class="row" style="margin:0 0 8px"><h3 style="flex:1">${esc(t.title)}</h3><span class="chip">${pl.d === 0 ? 'heute' : pl.d === 1 ? 'morgen' : 'in ' + pl.d + ' Tagen'}</span></div>
    <div class="vbar" role="img" aria-label="${pr.sicher} sicher, ${pr.lernt} am Lernen, ${pr.wackelt} wackeln, ${pr.neu} neu"><i class="s" style="width:${seg('sicher')}%"></i><i class="l" style="width:${seg('lernt')}%"></i><i class="w" style="width:${seg('wackelt')}%"></i></div>
    <p class="mut"><i class="lg s"></i> sicher ${pr.sicher} · <i class="lg l"></i> am Lernen ${pr.lernt} · <i class="lg w"></i> wackelt ${pr.wackelt} · <i class="lg n"></i> neu ${pr.neu} (von ${pr.total}). „Sicher“ heißt: an zwei Tagen ohne Hilfe richtig geschrieben.</p>
    <h4>Heute dran (ca. ${pl.minutes} Min.)</h4><ol class="todo">${pl.items.map((it, k) => `<li><span>${esc(it.label)}</span>${it.type === 'none' ? '' : `<button class="btn${k === 0 ? ' red' : ''}" data-act="vtest" data-p="${p.id}" data-t="${esc(t.id || t.date)}" data-k="${k}">Los</button>`}</li>`).join('')}</ol>
    <details><summary>So läuft die Vorbereitung</summary><ul class="tips"><li><b>Bis zwei Tage vorher:</b> neue Wörter in Portionen lernen, jedes muss in der Runde einmal ohne Hilfe sitzen.</li><li><b>Jeden Tag:</b> was noch nicht sicher ist, kommt wieder. Was falsch war, öfter.</li><li><b>Zwei Tage vorher:</b> Papier-Probe, weil der echte Test mit der Hand geschrieben wird.</li><li><b>Am Tag davor:</b> Probetest wie in der Schule, danach die Fehlerwörter.</li><li><b>Am Testtag:</b> nur kurz die Wackler aufwärmen.</li></ul></details></section>`;
  }
  X.view(X.top('Vokabeln ' + esc(langName(p))) + testHtml +
    `<section class="pn"><div class="row" style="margin:0 0 10px"><h3 style="flex:1">Tagestraining</h3><span class="chip">${act.length} Wörter gelernt</span></div>
    <p>${daily.length ? `Heute sind <b>${daily.length}</b> Wörter dran: zuerst die, die du bald vergessen würdest, dazu die Wackler${cnt.neu ? ' und alte Vokabeln, die die App noch nie abgefragt hat' : ''}.` : 'Alles im grünen Bereich. Eine kurze Runde hält die Wörter wach.'}</p>
    <div class="vbar small" role="img" aria-label="Alle gelernten Wörter: ${cnt.sicher} sicher"><i class="s" style="width:${act.length ? Math.round(cnt.sicher / act.length * 100) : 0}%"></i><i class="l" style="width:${act.length ? Math.round(cnt.lernt / act.length * 100) : 0}%"></i><i class="w" style="width:${act.length ? Math.round(cnt.wackelt / act.length * 100) : 0}%"></i></div>
    <p class="mut"><i class="lg s"></i> ${cnt.sicher} sicher · <i class="lg l"></i> ${cnt.lernt} am Lernen · <i class="lg w"></i> ${cnt.wackelt} wackeln${cnt.neu ? ' · <i class="lg n"></i> ' + cnt.neu + ' noch nicht abgefragt' : ''}</p>
    <div class="row"><button class="btn${t ? '' : ' red'}" data-act="vdaily" data-p="${p.id}">Training starten</button>${shaky.length ? `<button class="btn" data-act="verr" data-p="${p.id}">Fehlerwörter (${shaky.length})</button>` : ''}</div></section>
    <section class="pn"><h3>Wortliste</h3><p class="mut">Zum Nachschlagen. Gelernt wird aber beim Abrufen, nicht beim Lesen.</p>${p.sections.map(sc => { const ws = p.words.filter(w => w.sec === sc.id); const sure = ws.filter(w => V.isSure(v.w[w.id])).length; return `<details><summary>${esc(sc.name)} · S. ${esc(sc.pages)} <span class="mut">(${sure}/${ws.length} sicher)</span></summary><table class="lst vlist"><tbody>${ws.map(w => `<tr><td>${canSay(p) ? `<button class="linkbtn" data-act="vsay" data-w="${esc(w.id)}" data-p="${p.id}" aria-label="${esc(w.en)} anhören">🔊</button> ` : ''}<b>${esc(w.en)}</b>${w.note ? ` <span class="mut">${esc(w.note)}</span>` : ''}</td><td>${esc(w.de)}</td><td>${mark(v.w[w.id])}</td></tr>`).join('')}</tbody></table></details>`; }).join('')}</section>`);
  X.setG({ mode: 'vhub' });
}
const mark = k => { const s = V.status(k); return s === 'sicher' ? '<span class="tag ok">✓ sicher</span>' : s === 'wackelt' ? '<span class="tag flue">✗ wackelt</span>' : s === 'lernt' ? '<span class="tag">lernt</span>' : '<span class="mut">neu</span>'; };
function locked() {
  const st = Object.values(STATE);
  X.view(X.top('Vokabeln') + `<section class="pn story"><p class="who">Gesperrt</p><p>${st.includes('offline') ? 'Die Vokabellisten konnten nicht geladen werden. Bitte mit dem Internet verbinden und neu laden.' : 'Die Vokabellisten sind verschlüsselt. Ein Elternteil gibt den Vokabel-Schlüssel einmal in der Eltern-Ecke ein, danach ist alles freigeschaltet.'}</p><div class="row"><button class="btn red" data-act="parents">Eltern-Ecke</button></div></section>`);
  X.setG({ mode: 'vhub' });
}

/* ================= Runde ================= */
function startRound(p, steps, meta) {
  if (!steps.length) { X.toast('Gerade nichts zu üben. Stark!'); return hub(p.id); }
  R = Object.assign({ p, queue: steps.slice(), total: steps.filter(s => s.w && s.kind !== 'intro').length, t0: Date.now(), combo: 0, maxCombo: 0, firstRight: 0, asked: 0, xp: 0, wrong: new Map(), retries: new Map(), sureBefore: new Set(p.words.filter(w => V.isSure(V.vstate(S(), p.id).w[w.id])).map(w => w.id)), voice: canSay(p) && hasVoice() }, meta);
  next();
}
function next() {
  if (!R.queue.length) return endRound();
  R.cur = R.queue.shift(); R.tries = 0; R.help = 0; R.done = false; R.t1 = Date.now(); R.copy = false;
  const s = R.cur;
  if (s.kind === 'intro') return showIntro(s.w);
  if (s.kind === 'match') return showMatch(s.ws);
  if (s.kind === 'spot') return showSpot(s.w);
  if (s.kind === 'mean') return showMean(s.w);
  showType(s.w, s.kind);
}
function hud() {
  const left = R.queue.filter(s => s.w && s.kind !== 'intro').length;
  const pct = R.total ? Math.round((1 - left / Math.max(R.total, left + 1)) * 100) : 0;
  return `<div class="hud"><span class="lt">${esc(R.title)}</span><div class="prog"><div class="bar"><i style="width:${pct}%"></i></div></div>${R.combo >= 2 ? `<span class="chip combo">Combo ×${R.combo}</span>` : ''}<span class="chip">+${R.xp} XP</span><button class="chip" data-act="vquit">Abbrechen</button></div>`;
}
const deLine = w => esc(w.de).replace(/; /g, ' · ');
function typeBadge(w) { return w.type === 'verb' ? 'Verb' : w.type === 'phrase' ? 'Satz / Wendung' : w.type === 'noun' ? 'Nomen' : w.type === 'adj' ? 'Adjektiv' : ''; }

function showIntro(w) {
  V.introduce(S(), R.p.id, w.id); X.save();
  const ex = w.ex && (w.ex.match(/___/g) || []).length === 1 ? esc(w.ex).replace('___', `<b>${esc(gapText(w))}</b>`) : '';
  X.view(hud() + `<article class="pn task vintro"><p class="who">Neues Wort</p><p class="ven">${esc(w.en)}${R.voice ? ' <button class="btn" data-act="vsaycur" aria-label="Anhören">🔊</button>' : ''}</p><p class="vde">${deLine(w)}</p>${ex ? `<p class="stxt">${ex}</p>` : ''}${w.note ? `<p class="mut">! ${esc(w.note)}</p>` : ''}<p class="mut">Präg dir die Schreibweise ein. Gleich schreibst du es selbst.</p><div class="row"><button class="btn blk" data-act="vnext">Gemerkt <small>Enter</small></button></div></article>`);
  if (R.voice) sayEN(w.en);
  X.setG({ mode: 'vok', enter: () => next() });
  document.querySelector('[data-act="vnext"]').focus({ preventScroll: true });
}
function gapText(w) { return w.exAns || (w.type === 'verb' ? w.en.replace(/^to /i, '') : w.en).replace(/\s*\(([^)]*)\)/g, '').replace(/\.\.\.|…|[.!?]$/g, '').trim(); }

/* --- Zuordnen (Antippen: englisch, dann deutsch) --- */
function showMatch(ws) {
  const right = shuffle(ws.map((w, i) => i));
  R.m = { ws, right, pick: null, pairs: {} };
  drawMatch();
  X.setG({ mode: 'vok', enter: null });
}
function drawMatch(bad) {
  const { ws, right, pick, pairs } = R.m;
  X.view(hud() + `<article class="pn task"><p class="prm">Zuordnen: Tippe ${LG(R.p).word} an, dann die deutsche Bedeutung.</p><div class="match"><div>${ws.map((w, i) => `<button class="mi${pick === i ? ' sel' : ''}${pairs[i] != null ? ' done' : ''}" data-act="vml" data-i="${i}" ${pairs[i] != null ? 'disabled' : ''}><span>${esc(w.en)}</span>${pairs[i] != null ? ' ✓' : ''}</button>`).join('')}</div><div>${right.map(j => { const used = Object.values(pairs).includes(j); return `<button class="mc${used ? ' done' : ''}${bad === j ? ' no' : ''}" data-act="vmr" data-j="${j}" ${used ? 'disabled' : ''}>${deLine(ws[j])}${used ? ' ✓' : ''}</button>`; }).join('')}</div></div><div id="fb" aria-live="polite"></div></article>`);
}
function matchPick(side, i) {
  const m = R.m;
  if (side === 'l') { m.pick = i; return drawMatch(); }
  if (m.pick == null) { X.toast('Erst ' + LG(R.p).word + ' antippen.'); return; }
  if (m.pick === i || m.ws[i].de === m.ws[m.pick].de) { m.pairs[m.pick] = i; m.pick = null; if (Object.keys(m.pairs).length === m.ws.length) { addXP(5); X.burst('ZUGEORDNET!'); R.done = true; return next(); } return drawMatch(); }
  m.pick = null; drawMatch(i); X.shake(document.querySelector('.task'));
}

/* --- Fehlerjagd: richtige Schreibweise finden --- */
function showSpot(w) {
  // keine Falschschreibung, die in Wahrheit auch gilt (z. B. eine zweite erlaubte Schreibweise)
  const bad = V.misspellings(w.en).filter(m => !V.check(R.p, w, m).ok);
  if (bad.length < 2) { R.cur.kind = 'type'; return showType(w, 'type'); }
  const opts = shuffle([w.en, ...bad].slice(0, 4));
  R.spot = { opts, ans: opts.indexOf(w.en) };
  X.view(hud() + `<article class="pn task"><p class="prm">Fehlerjagd: Welche Schreibweise stimmt?</p><p class="vde">${deLine(w)}</p><div class="opts">${opts.map((o, i) => `<button class="opt" data-act="vspot" data-i="${i}"><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`).join('')}</div><div id="fb" aria-live="polite"></div></article>`);
  X.setG({ mode: 'vok', enter: null, keys: k => { if (/^[1-4]$/.test(k) && !R.done) spotPick(+k - 1); } });
}
function spotPick(i) {
  if (R.done) return; R.done = true;
  const w = R.cur.w, ok = i === R.spot.ans;
  document.querySelectorAll('.opt').forEach((b, k) => { b.disabled = true; if (k === R.spot.ans) b.classList.add('ok'); else if (k === i) b.classList.add('no'); });
  if (ok) { R.combo++; R.maxCombo = Math.max(R.maxCombo, R.combo); addXP(4); X.burst('ADLERAUGE!'); }
  else R.combo = 0;
  fb(`<div class="fb ${ok ? 'ok' : 'sol'}"><h3>${ok ? '✓ Richtig erkannt' : '✗ Knapp vorbei'}</h3><p>Richtig: <span class="ansl">${esc(w.en)}</span></p><button class="btn blk" data-act="vnext">Weiter <small>Enter</small></button></div>`);
  X.setG({ mode: 'vok', enter: () => next() });
}

/* --- Bedeutung erkennen: Latein → Deutsch (antippen) --- */
function showMean(w) {
  const v = V.vstate(S(), R.p.id);
  const other = shuffle(R.p.words.filter(x => x !== w && x.de !== w.de && !x.mk.some(m => w.mk.includes(m))));
  const same = other.filter(x => x.type === w.type), pickd = [...same, ...other.filter(x => x.type !== w.type)];
  const ds = []; for (const x of pickd) { if (ds.length >= 3) break; if (!ds.some(y => y.de === x.de)) ds.push(x); }
  if (ds.length < 2) { R.cur.kind = 'type'; return showType(w, 'type'); }
  const opts = shuffle([w, ...ds]);
  R.mean = { opts, ans: opts.indexOf(w) }; void v;
  X.view(hud() + `<article class="pn task"><p class="prm">Was heißt das auf Deutsch?</p><p class="ven">${esc(w.en)}</p>${w.note ? `<p class="mut">${esc(w.note)}</p>` : ''}<div class="opts">${opts.map((o, i) => `<button class="opt" data-act="vmean" data-i="${i}"><kbd>${i + 1}</kbd><span>${deLine(o)}</span></button>`).join('')}</div><div id="fb" aria-live="polite"></div></article>`);
  X.setG({ mode: 'vok', enter: null, keys: k => { if (/^[1-4]$/.test(k) && !R.done) meanPick(+k - 1); } });
}
function meanPick(i) {
  if (R.done || !R.mean || i >= R.mean.opts.length) return; R.done = true;
  const w = R.cur.w, ok = i === R.mean.ans;
  document.querySelectorAll('.opt').forEach((b, k) => { b.disabled = true; if (k === R.mean.ans) b.classList.add('ok'); else if (k === i) b.classList.add('no'); });
  R.asked++;
  if (ok) { R.combo++; R.firstRight++; R.maxCombo = Math.max(R.maxCombo, R.combo); addXP(5); X.burst('ERKANNT!'); }
  else { R.combo = 0; R.wrong.set(w.id, (R.wrong.get(w.id) || 0) + 1); if (!R.cur.recorded) { V.record(S(), R.p.id, w.id, { ok: false }); R.cur.recorded = true; logErr(w, '(Bedeutung) ' + R.mean.opts[i].de); } requeue(w); X.save(); }
  fb(`<div class="fb ${ok ? 'ok' : 'sol'}"><h3>${ok ? '✓ Richtig' : '✗ Nicht ganz'}</h3><p><b>${esc(w.en)}</b> = ${deLine(w)}</p>${ok ? '' : '<p class="mut">Das Wort kommt gleich nochmal, dann schreibst du es selbst.</p>'}<button class="btn blk" data-act="vnext">Weiter <small>Enter</small></button></div>`);
  X.setG({ mode: 'vok', enter: () => next() });
  document.querySelector('[data-act="vnext"]').focus({ preventScroll: true });
}

/* --- Schreiben: Deutsch → Englisch, Lückensatz, Hördiktat --- */
function showType(w, kind) {
  if (kind === 'cloze' && !(w.ex && (w.ex.match(/___/g) || []).length === 1)) kind = 'type';
  if (kind === 'listen' && !R.voice) kind = 'type';
  R.kind = kind;
  const inp = `<input class="field inp vin" id="vin" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Antwort auf ${langName(R.p)}">`;
  let body;
  if (kind === 'cloze') body = `<p class="prm">Setz das passende Wort ein.</p><p class="vcloze">${esc(w.ex).replace('___', inp)}</p><p class="mut">= ${deLine(w)}</p>`;
  else if (kind === 'listen') body = `<p class="prm">Hördiktat: Hör genau hin und schreib das englische Wort.</p><div class="row" style="margin-top:0"><button class="btn" data-act="vsaycur">🔊 Nochmal hören</button></div>${inp}`;
  else body = `<p class="prm">Auf ${langName(R.p)}:${typeBadge(w) ? ` <span class="tag">${typeBadge(w)}</span>` : ''}</p><p class="vde">${deLine(w)}</p>${inp}`;
  const first = !R.cur.retry && V.isNew(V.vstate(S(), R.p.id).w[w.id]);
  X.view(hud() + `<article class="pn task">${R.cur.retry ? '<span class="chip combo">Nochmal, jetzt sitzt es!</span>' : first ? '<span class="chip">Erstabfrage: Kennst du es noch?</span>' : ''}${body}<div id="vhint"></div><div class="row"><button class="btn red" id="chk" data-act="vcheck">Prüfen <small>Enter</small></button><button class="btn" data-act="vhelp">Tipp</button></div><div id="fb" aria-live="polite"></div><div class="taskbar"><button class="linkbtn" data-act="vreport">⚑ Wort melden</button></div></article>`);
  if (kind === 'listen') setTimeout(() => sayEN(w.en), 150);
  const i = document.getElementById('vin'); i.focus();
  X.setG({ mode: 'vok', enter: () => (R.done ? next() : R.copy ? copyCheck() : check()) });
}
function fb(html) { const e = document.getElementById('fb'); if (e) e.innerHTML = html; }
function diffHTML(given, target) { return V.diff(given, target).map(x => `<span class="d-${x.s}">${x.s === 'miss' ? '<u>' + esc(x.c) + '</u>' : esc(x.c)}</span>`).join(''); }

function check() {
  if (R.done) return;
  const w = R.cur.w, raw = document.getElementById('vin').value;
  let r = V.check(R.p, w, raw);
  if (R.kind === 'cloze' && !r.ok) { const g = V.key(raw); if (g && g === V.key(gapText(w))) r = { ok: true, best: gapText(w) }; }
  if (r.empty) { X.toast('Erst eine Antwort eintippen.'); X.shake(document.querySelector('.task')); return; }
  if (r.ok) return right(w, r);
  wrongAnswer(w, r, raw);
}
function right(w, r) {
  R.done = true;
  const helped = R.help > 0 || R.tries > 0;
  const fast = Date.now() - R.t1 < 6000;
  const counts = R.kind !== 'listen';
  if (counts && !R.cur.recorded) { V.record(S(), R.p.id, w.id, { ok: true, helped, fast }); R.cur.recorded = true; }
  R.asked++;
  let xp, head;
  if (!helped) { R.combo++; R.firstRight++; R.maxCombo = Math.max(R.maxCombo, R.combo); xp = 8 + Math.min(R.combo, 5) * 2; head = R.combo > 0 && R.combo % 5 === 0 ? 'WORTSCHWALL ×' + R.combo + '!' : rpickHype(); }
  else { xp = 2; head = 'GESCHAFFT!'; }
  if (R.cur.retry && !helped) { xp += 6; X.unlock('comeback'); }
  addXP(xp); X.burst(head, '+' + xp + ' XP');
  const notes = [];
  if (r.syn) notes.push(`Auch richtig! Im Buch steht hier: <b>${esc(w.en)}</b>`);
  if (r.noTo) notes.push(`Im Test lieber mit „to“: <b>${esc(w.en)}</b>`);
  if (r.short) notes.push(`Richtig! Im Test mit Lernform: <b>${esc(w.en)}</b>`);
  if (!r.syn && !r.noTo && !r.short && r.exact === false && R.kind !== 'cloze') notes.push(`So steht es im Buch: <b>${esc(w.en)}</b>`);
  if (w.note) notes.push('! ' + esc(w.note));
  document.getElementById('vin').classList.add('good'); document.getElementById('vin').disabled = true;
  fb(`<div class="fb ok"><h3>✓ ${esc(R.kind === 'cloze' ? gapText(w) : w.en)}</h3>${notes.map(n => `<p>${n}</p>`).join('')}<p class="mut">${deLine(w)}</p><button class="btn blk" data-act="vnext">Weiter <small>Enter</small></button></div>`);
  if (R.voice && R.kind !== 'listen') sayEN(w.en);
  X.save();
  document.querySelector('[data-act="vnext"]').focus({ preventScroll: true });
}
function wrongAnswer(w, r, raw) {
  R.tries++; R.combo = 0;
  const counts = R.kind !== 'listen';
  if (counts && !R.cur.recorded) { V.record(S(), R.p.id, w.id, { ok: false }); R.cur.recorded = true; logErr(w, raw); }
  if (r.confused) V.noteConfusion(S(), R.p.id, w.id, r.confused.id);
  R.wrong.set(w.id, (R.wrong.get(w.id) || 0) + 1);
  X.save();
  const inp = document.getElementById('vin'); inp.classList.add('bad');
  X.shake(document.querySelector('.task'));
  let msg = '';
  if (r.caseErr) msg = `Fast! Achte auf die Großschreibung: <b>${r.caps.map(esc).join(', ')}</b> schreibt man immer groß.`;
  else if (r.confused) msg = `<b>${esc(raw.trim())}</b> heißt „${deLine(r.confused)}“. Gesucht ist ein anderes Wort.`;
  else if (r.nearMiss) msg = 'Ganz knapp! Ein Buchstabe stimmt nicht. Schau genau hin:';
  if (R.tries === 1) {
    const target = pl(R.kind === 'cloze' ? gapText(w) : r.best);
    fb(`<div class="fb tip"><h3>Noch nicht. Hier ein Tipp</h3>${msg ? `<p>${msg}</p>` : ''}${r.nearMiss || r.caseErr ? `<p class="vdiff" aria-label="Deine Antwort mit markierten Fehlern">${diffHTML(raw.trim(), target)}</p><p class="mut">Rot = falscher Buchstabe, unterstrichen = fehlt.</p>` : `<p class="vpat">${esc(V.pattern(target, 1))}</p>`}<p class="mut">Versuch es nochmal.</p></div>`);
    inp.select(); return;
  }
  solution(w, raw);
}
// Lösung zeigen, einmal abschreiben lassen, Wort kommt 3–5 Schritte später wieder
function solution(w, raw) {
  const target = R.kind === 'cloze' ? gapText(w) : w.en;
  R.copy = true;
  const inp = document.getElementById('vin'); inp.value = ''; inp.classList.remove('bad'); inp.focus();
  fb(`<div class="fb sol"><h3>So schreibt man es</h3><p class="vsol">${esc(target)}</p>${raw ? `<p class="vdiff">Du: ${diffHTML(raw.trim(), pl(target))}</p>` : ''}${w.note ? `<p class="mut">! ${esc(w.note)}</p>` : ''}<p><b>Schreib es einmal ab</b> und drück Enter. Das Wort kommt gleich nochmal.</p></div>`);
  if (R.voice) sayEN(w.en);
  requeue(w);
}
function requeue(w) {
  const n = R.retries.get(w.id) || 0; if (n >= 2) return;
  R.retries.set(w.id, n + 1);
  const pos = Math.min(3 + Math.floor(Math.random() * 3), R.queue.length);
  R.queue.splice(pos, 0, { w, kind: 'type', retry: true });
}
function copyCheck() {
  const w = R.cur.w, raw = document.getElementById('vin').value;
  const target = R.kind === 'cloze' ? gapText(w) : w.en;
  if (V.key(raw) === V.key(target) || V.check(R.p, w, raw).ok) { R.done = true; R.copy = false; addXP(1); document.getElementById('vin').classList.add('good'); fb(`<div class="fb ok"><p>Gut abgeschrieben. Gleich kommt es nochmal, dann ohne Hilfe.</p><button class="btn blk" data-act="vnext">Weiter <small>Enter</small></button></div>`); document.querySelector('[data-act="vnext"]').focus({ preventScroll: true }); return; }
  X.toast('Noch nicht genau abgeschrieben. Schau Buchstabe für Buchstabe.'); X.shake(document.querySelector('.task'));
}
// Tipp-Leiter: 1. Anfangsbuchstabe und Länge, 2. Buchstaben zum Antippen, 3. Lösung
function help() {
  if (R.done || R.copy) return;
  const w = R.cur.w, target = pl(R.kind === 'cloze' ? gapText(w) : w.en);
  R.help++;
  if (!R.cur.recorded && R.kind !== 'listen') { V.record(S(), R.p.id, w.id, { ok: false, helped: true }); R.cur.recorded = true; X.save(); }
  const h = document.getElementById('vhint');
  if (R.help === 1) { h.innerHTML = `<p class="vpat">${esc(V.pattern(target, 1))}</p>`; document.getElementById('vin').focus(); return; }
  if (R.help === 2) {
    const letters = shuffle([...target].filter(c => c !== ' '));
    h.innerHTML = `<p class="mut">Tippe die Buchstaben in der richtigen Reihenfolge an (Leerzeichen kommen von selbst).</p><div class="chips" id="vlet">${letters.map((c, i) => `<button class="ck" data-act="vlet" data-i="${i}" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
    R.letters = { target, pos: 0 };
    document.getElementById('vin').value = ''; return;
  }
  solution(w, '');
}
function letterPick(btn) {
  const L = R.letters; if (!L || R.done) return;
  const inp = document.getElementById('vin');
  let t = L.target, typed = inp.value;
  while (typed.length < t.length && t[typed.length] === ' ') typed += ' ';
  if (btn.dataset.c === t[typed.length]) { typed += btn.dataset.c; while (typed.length < t.length && t[typed.length] === ' ') typed += ' '; inp.value = typed; btn.disabled = true; btn.classList.add('done'); if (typed.length >= t.length) check(); }
  else { X.shake(btn); }
}

function endRound() {
  const p = R.p, v = V.vstate(S(), p.id), ms = Date.now() - R.t0;
  const nowSure = p.words.filter(w => V.isSure(v.w[w.id]) && !R.sureBefore.has(w.id));
  const asked = new Set(); // Wörter dieser Runde
  const shaky = [...R.wrong.keys()].map(id => p.byId.get(id));
  const st = R.wrong.size === 0 ? 3 : R.wrong.size <= 2 ? 2 : 1;
  const bonus = st === 3 ? 30 : st === 2 ? 15 : 5; addXP(bonus);
  X.addTime(ms);
  const questMsg = R.quest ? X.questDone(R.quest) : '';
  const sureAll = Object.values(v.w).filter(V.isSure).length;
  if (sureAll >= 50) X.unlock('vok50'); if (sureAll >= 200) X.unlock('vok200');
  X.save(); void asked;
  // Testvorbereitung: Gibt es heute noch eine Portion neuer Wörter?
  let more = null;
  if (R.test) { const t = findTest(p, R.test); const it = t && V.testPlan(S(), p, t).items[0]; if (it && it.type === 'round' && it.newMax > 0) more = { n: it.left }; }
  X.view(`<section class="pn story"><p class="who">Runde beendet</p><h2>${esc(R.title)}</h2>${X.stars(st)}
  <div class="res"><div>Ohne Hilfe richtig<b>${R.firstRight}/${R.asked}</b></div><div>Beste Combo<b>${R.maxCombo}</b></div><div>Zeit<b>${X.mmss(ms)}</b></div><div>XP<b>+${R.xp}</b></div></div>
  ${nowSure.length ? `<p><b>Jetzt sicher:</b> ${nowSure.slice(0, 12).map(w => esc(w.en)).join(', ')}${nowSure.length > 12 ? ' …' : ''}</p>` : ''}
  ${shaky.length ? `<p><b>Kommen bald wieder:</b> ${shaky.slice(0, 12).map(w => esc(w.en)).join(', ')}</p>` : '<p>Keine einzige Unsauberkeit. So schreibt man einen Test.</p>'}${questMsg}
  ${more ? `<p><b>Für heute sind noch ${more.n} neue Wörter dran.</b> Kurz durchatmen, dann die nächste Portion.</p>` : ''}
  <div class="row">${more ? `<button class="btn red" data-act="vtest" data-p="${p.id}" data-t="${esc(R.test)}" data-k="0">Nächste Portion <small>Enter</small></button>` : ''}${R.quest ? `<button class="btn${more ? '' : ' red'}" data-act="home">Zur Tagesquest${more ? '' : ' <small>Enter</small>'}</button>` : `<button class="btn${more ? '' : ' red'}" data-act="vhub" data-p="${p.id}">Zur Übersicht${more ? '' : ' <small>Enter</small>'}</button>`}${shaky.length ? `<button class="btn" data-act="verr" data-p="${p.id}">Fehlerwörter üben</button>` : ''}</div></section>`);
  X.setG({ mode: 'end' }); document.querySelector('.btn.red').focus();
  R = null;
}
function addXP(n) { R.xp += n; S().xp += n; S().hits = (S().hits || 0) + (n >= 8 ? 1 : 0); }
const HYPE = ['TREFFER!', 'SAUBER GESCHRIEBEN!', 'VOLLTREFFER!', 'SITZT!', 'PERFEKT!', 'GENAU SO!'];
const rpickHype = () => HYPE[Math.floor(Math.random() * HYPE.length)];
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function logErr(w, raw) {
  const s = S(); s.err.push({ d: Date.now(), uid: 'v' + Date.now(), sk: 'vok/' + R.p.id + '/' + w.id, q: 'Vokabel: ' + w.de, a: String(raw).slice(0, 100), c: w.en, cat: (V.check(R.p, w, raw).nearMiss || V.check(R.p, w, raw).caseErr) ? 'Flüchtigkeit' : 'Methode' });
  if (s.err.length > 200) s.err.splice(0, s.err.length - 200);
}

/* ================= Probetest: wie in der Schule ================= */
function probe(p, t, quest) {
  const v = V.vstate(S(), p.id);
  let ws = V.testWords(p, t);
  if (ws.length > 25) { const weak = shuffle(ws.filter(w => !V.isSure(v.w[w.id]))), sure = shuffle(ws.filter(w => V.isSure(v.w[w.id]))); ws = shuffle([...weak.slice(0, 15), ...sure].slice(0, 25).concat(weak.slice(15)).slice(0, 25)); }
  else ws = shuffle(ws);
  R = { p, t, ws, t0: Date.now(), ctrl: false, title: 'Probetest', quest: quest || null };
  X.view(X.top('Probetest: ' + esc(t.title), 'vhub" data-p="' + p.id) + `<section class="pn story"><p>So wie in der Schule: ${ws.length} Wörter von Deutsch nach ${langName(p)}, keine Tipps, jedes Wort zählt so, wie du es abgibst. Mit Tab oder Enter springst du zum nächsten Feld. Vor dem Abgeben kommt der Kontroll-Blick.</p></section>
  <section class="pn"><table class="lst vprobe"><tbody>${ws.map((w, i) => `<tr><td class="mut">${i + 1}.</td><td>${deLine(w)}</td><td><input class="field inp" data-i="${i}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${i + 1}. ${esc(w.de)} auf ${langName(p)}"></td></tr>`).join('')}</tbody></table>
  <div id="ctrl"></div><div class="row"><button class="btn red" data-act="vprobectl">Kontroll-Blick</button></div></section>`);
  document.querySelector('.vprobe .inp').focus();
  X.setG({ mode: 'vprobe', enter: () => { const a = document.activeElement; if (a && a.classList.contains('inp')) { const nx = document.querySelector(`.vprobe .inp[data-i="${+a.dataset.i + 1}"]`); if (nx) nx.focus(); else probeCtl(); } } });
}
function probeCtl() {
  const empty = [...document.querySelectorAll('.vprobe .inp')].filter(i => !i.value.trim());
  document.querySelectorAll('.vprobe .inp').forEach(i => i.classList.toggle('bad', !i.value.trim()));
  R.ctrl = true;
  document.getElementById('ctrl').innerHTML = `<div class="ctrl"><h3>Kontroll-Blick</h3><ul>${LG(R.p).ctrl.map(x => `<li>${x}</li>`).join('')}${empty.length ? `<li><b>${empty.length} Feld${empty.length > 1 ? 'er sind' : ' ist'} noch leer</b> (rot markiert). Lieber etwas hinschreiben als nichts.</li>` : ''}</ul><div class="row"><button class="btn red" data-act="vprobedone">Abgeben</button></div></div>`;
  document.querySelector('[data-act="vprobedone"]').focus({ preventScroll: true });
  X.setG({ mode: 'vprobe', enter: null });
}
function probeDone() {
  const { p, t, ws } = R; const res = [];
  document.querySelectorAll('.vprobe .inp').forEach(inp => { const w = ws[+inp.dataset.i]; const raw = inp.value; const r = V.check(p, w, raw); res.push({ w, raw, r }); V.record(S(), p.id, w.id, { ok: r.ok }); if (!r.ok && raw.trim() && r.confused) V.noteConfusion(S(), p.id, w.id, r.confused.id); });
  const right = res.filter(x => x.r.ok).length, pct = right / res.length, note = V.gradeFromPct(pct);
  const v = V.vstate(S(), p.id);
  v.probes.push({ test: t.id || t.date, d: Date.now(), n: res.length, right, note, wrong: res.filter(x => !x.r.ok).map(x => x.w.id) });
  if (v.probes.length > 30) v.probes.splice(0, v.probes.length - 30);
  const xp = right * 4 + (note === 1 ? 40 : note === 2 ? 20 : 0); S().xp += xp;
  if (note === 1) X.unlock('vokprobe');
  X.addTime(Date.now() - R.t0);
  const questMsg = R.quest ? X.questDone(R.quest) : '';
  X.save();
  const wrong = res.filter(x => !x.r.ok);
  X.view(`<section class="pn story" style="border-left-color:${note <= 2 ? 'var(--grn)' : 'var(--red)'}"><p class="who">Probetest</p><h2>${note <= 2 ? 'Testreif!' : 'Da geht noch was'}</h2>
  <div class="res"><div>Noten-Prognose<b class="big">${note}</b></div><div>Richtig<b>${right}/${res.length}</b></div><div>Zeit<b>${X.mmss(Date.now() - R.t0)}</b></div><div>XP<b>+${xp}</b></div></div>
  <p class="mut">Die Prognose ist eine Schätzung; wie streng eure Lehrkraft bewertet, kann abweichen.</p>${questMsg}</section>
  ${wrong.length ? `<section class="pn"><h3>Das war noch nicht richtig</h3><table class="lst stack"><thead><tr><th>Deutsch</th><th>Du</th><th>Richtig</th></tr></thead><tbody>${wrong.map(x => `<tr><td>${deLine(x.w)}</td><td>${x.raw.trim() ? diffHTML(x.raw.trim(), p.lang === 'la' ? V.plain(x.r.best || x.w.en) : (x.r.best || x.w.en)) : '<span class="mut">leer</span>'}${x.r.caseErr ? ' <span class="tag flue">groß!</span>' : ''}</td><td><b>${esc(x.w.en)}</b></td></tr>`).join('')}</tbody></table></section>` : ''}
  <div class="row">${wrong.length ? `<button class="btn red" data-act="vprobeerr">Diese ${wrong.length} Wörter jetzt üben</button>` : ''}<button class="btn${wrong.length ? '' : ' red'}" data-act="vhub" data-p="${p.id}">Zur Übersicht</button></div>`);
  R.probeWrong = wrong.map(x => x.w);
  X.setG({ mode: 'end' });
}

/* ================= Papier-Probe ================= */
function paper(p, t, quest) {
  const v = V.vstate(S(), p.id);
  const ws = shuffle(V.testWords(p, t)).sort((a, b) => (V.isSure(v.w[a.id]) ? 1 : 0) - (V.isSure(v.w[b.id]) ? 1 : 0)).slice(0, 20);
  R = { p, t, ws, t0: Date.now(), title: 'Papier-Probe', quest: quest || null };
  X.view(X.top('Papier-Probe', 'vhub" data-p="' + p.id) + `<section class="pn story"><p>Nimm ein Blatt und einen Stift. Schreib die ${LG(p).adj} Wörter mit Nummer auf, so wie im echten Test. Erst wenn du fertig bist, auf „Auflösen“ tippen.</p></section>
  <section class="pn"><ol class="vpaper">${ws.map(w => `<li>${deLine(w)}</li>`).join('')}</ol><div class="row"><button class="btn red" data-act="vpaperrev">Auflösen</button></div></section>`);
  X.setG({ mode: 'vpaper', enter: null });
}
function paperReveal() {
  const { ws } = R;
  X.view(X.top('Papier-Probe: kontrollieren', 'vhub" data-p="' + R.p.id) + `<section class="pn"><p>Vergleiche Buchstabe für Buchstabe. Tippe bei jedem Wort an, ob du es <b>genau so</b> geschrieben hast.</p><table class="lst vprobe"><tbody>${ws.map((w, i) => `<tr><td class="mut">${i + 1}.</td><td>${deLine(w)}</td><td><b>${esc(w.en)}</b></td><td><div class="titles"><button data-act="vpapermark" data-i="${i}" data-v="1">✓ richtig</button><button data-act="vpapermark" data-i="${i}" data-v="0">✗ falsch</button></div></td></tr>`).join('')}</tbody></table><div class="row"><button class="btn red" data-act="vpaperdone">Fertig</button></div></section>`);
  R.marks = {};
}
function paperDone() {
  const { p, ws, marks } = R;
  if (Object.keys(marks).length < ws.length) { X.toast('Bitte bei jedem Wort ✓ oder ✗ antippen.'); return; }
  const wrong = [];
  ws.forEach((w, i) => { V.record(S(), p.id, w.id, { ok: marks[i] === '1' }); if (marks[i] !== '1') wrong.push(w); });
  const right = ws.length - wrong.length; S().xp += right * 3; X.addTime(Date.now() - R.t0);
  const questMsg = R.quest ? X.questDone(R.quest) : ''; X.save();
  R.probeWrong = wrong;
  X.view(`<section class="pn story"><p class="who">Papier-Probe</p><h2>${right} von ${ws.length} richtig</h2><p>${wrong.length ? 'Die falschen kommen jetzt gleich dran und in den nächsten Tagen öfter.' : 'Alles richtig auf Papier. Stark!'}</p>${questMsg}<div class="row">${wrong.length ? `<button class="btn red" data-act="vprobeerr">Fehlerwörter üben</button>` : ''}<button class="btn${wrong.length ? '' : ' red'}" data-act="vhub" data-p="${p.id}">Zur Übersicht</button></div></section>`);
  X.setG({ mode: 'end' });
}

/* ================= Eltern-Ecke ================= */
export function parentsPanel() {
  if (!VOCAB_PACKS.length) return '';
  const st = Object.values(STATE);
  const keyForm = `<form id="vkf" class="row"><input class="field" id="vkey" type="password" autocomplete="off" placeholder="Vokabel-Schlüssel" aria-label="Vokabel-Schlüssel" style="max-width:320px"><button class="btn" type="submit">Freischalten</button></form>`;
  if (!ready()) return `<section class="pn"><h3>Vokabeln</h3><p>${st.includes('badkey') ? '<b>Der gespeicherte Schlüssel passt nicht.</b> ' : ''}${st.includes('offline') ? 'Die Vokabellisten konnten nicht geladen werden (offline?).' : 'Die Vokabellisten der Lehrbücher liegen verschlüsselt im Netz, weil die App öffentlich ist. Einmal pro Gerät den Vokabel-Schlüssel eingeben (steht im Claude-Projekt).'}</p>${keyForm}</section>`;
  return packs().map(p => {
    const v = V.vstate(S(), p.id);
    const act = V.activeWords(p, v); const cnt = { neu: 0, lernt: 0, wackelt: 0, sicher: 0 }; for (const w of act) cnt[V.status(v.w[w.id])]++;
    const hard = p.words.filter(w => v.w[w.id] && v.w[w.id].x).sort((a, b) => v.w[b.id].x - v.w[a.id].x).slice(0, 12);
    const conf = Object.entries(v.conf).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => k.split('|').map(id => p.byId.get(id)?.en || id).join(' ↔ ') + ` (${n}×)`);
    const tests = allTests(p.id).filter(t => V.daysUntil(t.date) >= -30);
    if (!VF || VF.pack !== p.id) VF = { pack: p.id, date: '', secs: [] };
    return `<section class="pn"><h3>Vokabeln ${esc(langName(p))} · ${esc(p.title)}</h3>
    <p><b>Gelernt bis:</b> Alles bis zu diesem Abschnitt gilt als gelernt und läuft im täglichen Training.</p>
    <div class="titles">${p.sections.map(sc => `<button class="${v.upto === sc.id ? 'on' : ''}" data-act="vupto" data-p="${p.id}" data-s="${sc.id}">${esc(sc.name)} S. ${esc(sc.pages)}</button>`).join('')}</div>
    <div class="res"><div>Sicher<b>${cnt.sicher}</b></div><div>Am Lernen<b>${cnt.lernt}</b></div><div>Wackeln<b>${cnt.wackelt}</b></div><div>Noch neu<b>${cnt.neu}</b></div></div>
    ${hard.length ? `<p><b>Schwierigste Wörter:</b> ${hard.map(w => `${esc(w.en)} (${v.w[w.id].x}×)`).join(', ')}</p>` : ''}
    ${conf.length ? `<p><b>Verwechselt:</b> ${conf.map(esc).join(', ')}</p>` : ''}
    ${v.probes.length ? `<p><b>Probetests:</b> ${v.probes.slice(-6).map(x => `${new Date(x.d).toLocaleDateString('de-DE')}: ${x.right}/${x.n} (Note ${x.note})`).join(' · ')}</p>` : ''}
    <h4>Vokabeltests</h4>${tests.length ? `<ul>${tests.map(t => `<li>${esc(t.title)} <span class="mut">(${new Date(t.date).toLocaleDateString('de-DE')})</span>${t.src === 'eigen' ? ` <button class="linkbtn" data-act="vtestdel" data-p="${p.id}" data-d="${t.date}">löschen</button>` : ''}</li>`).join('')}</ul>` : '<p class="mut">Keiner eingetragen.</p>'}
    <p><b>Neuen Vokabeltest eintragen</b></p><input class="field" type="date" id="vtdate" min="${dayKey()}" value="${esc(VF.date)}" aria-label="Datum des Vokabeltests" style="max-width:220px">
    <div class="titles" style="margin-top:8px">${p.sections.map(sc => `<button class="${VF.secs.includes(sc.id) ? 'on' : ''}" data-act="vtsec" data-p="${p.id}" data-s="${sc.id}">S. ${esc(sc.pages)}</button>`).join('')}</div>
    <div class="row"><button class="btn" data-act="vtsave" data-p="${p.id}">Test speichern</button></div>
    <p class="mut">Neue Seiten kommen dazu, wenn ihr Claude Fotos der Vokabelseiten schickt. Den Schlüssel braucht es pro Gerät nur einmal.</p></section>`;
  }).join('');
}
export function bindParents(rerender) {
  const f = document.getElementById('vkf');
  if (f) f.addEventListener('submit', async e => { e.preventDefault(); const k = document.getElementById('vkey').value; if (!k.trim()) return; X.toast('Prüfe den Schlüssel …'); if (await setKey(k)) { X.toast('Vokabeln freigeschaltet.'); rerender(); } else { X.toast('Der Schlüssel passt nicht.'); } });
  const d = document.getElementById('vtdate'); if (d) d.addEventListener('change', () => { if (VF) VF.date = d.value; });
}
export function report(state) {
  const out = {};
  for (const p of packs()) {
    const v = state.vocab?.[p.id]; if (!v) continue;
    const ws = Object.entries(v.w || {});
    out[p.id] = {
      bis: v.upto, sicher: ws.filter(([, k]) => V.isSure(k)).length, gesehen: ws.filter(([, k]) => k.seen).length,
      schwer: ws.filter(([, k]) => k.x).sort((a, b) => b[1].x - a[1].x).slice(0, 25).map(([id, k]) => ({ wort: p.byId.get(id)?.en || id, falsch: k.x, richtig: k.r, zuletzt: k.ok })),
      verwechselt: v.conf, probetests: v.probes, tests: v.tests,
    };
  }
  return out;
}

/* ================= Aktionen ================= */
function findTest(p, id) { return allTests(p.id).find(t => (t.id || t.date) === id); }
export const acts = {
  vhub: d => (ready() ? hub(d.p) : locked()),
  vdaily: d => { const p = pack(d.p); startRound(p, V.dailyRound(S(), p, Object.assign({ voice: hasVoice() }, dailySize(p))), { title: 'Vokabel-Training', quest: d.q || null }); },
  verr: d => { const p = pack(d.p), v = V.vstate(S(), p.id); const ws = p.words.filter(w => v.w[w.id]?.ok === false); startRound(p, V.errorRound(S(), p, ws.slice(0, 16)), { title: 'Fehlerwörter' }); },
  vprobeerr: () => { const { p } = R; const ws = R.probeWrong || []; startRound(p, V.errorRound(S(), p, ws), { title: 'Fehlerwörter' }); },
  vtest: d => {
    const p = pack(d.p), t = findTest(p, d.t); if (!t) return hub(d.p);
    const it = V.testPlan(S(), p, t).items[+d.k]; if (!it) return hub(d.p);
    if (it.type === 'probe') return probe(p, t, d.q);
    if (it.type === 'paper') return paper(p, t, d.q);
    if (it.type === 'errors') { const v = V.vstate(S(), p.id); const ws = V.testWords(p, t).filter(w => v.w[w.id]?.ok === false || !V.isSure(v.w[w.id])); return startRound(p, V.errorRound(S(), p, ws.slice(0, 12)), { title: 'Aufwärmen', quest: d.q || null }); }
    startRound(p, V.testRound(S(), p, t, { newMax: it.newMax ?? 10, voice: hasVoice() }), { title: 'Vokabeltest-Training', quest: d.q || null, test: t.id || t.date });
  },
  vquest: r => {
    const p = pack(r.vok.pack); if (!p) return locked();
    if (r.vok.test) { const t = findTest(p, r.vok.test); if (t) return acts.vtest({ p: p.id, t: r.vok.test, k: 0, q: r.id }); }
    acts.vdaily({ p: p.id, q: r.id });
  },
  vnext: () => next(),
  vcheck: () => (R && R.copy ? copyCheck() : check()),
  vhelp: () => help(),
  vlet: (d, btn) => letterPick(btn),
  vml: d => matchPick('l', +d.i), vmr: d => matchPick('r', +d.j),
  vspot: d => spotPick(+d.i),
  vmean: d => meanPick(+d.i),
  vsaycur: () => { if (R && R.cur && R.voice) { if (!sayEN(R.cur.w.en)) X.toast('Dieser Browser kann nicht vorlesen.'); } },
  vsay: d => { const w = pack(d.p)?.byId.get(d.w); if (w && !sayEN(w.en)) X.toast('Dieser Browser kann nicht vorlesen.'); },
  vquit: () => { if (R) X.addTime(Date.now() - R.t0); X.save(); const pid = R?.p?.id; R = null; hub(pid); },
  vreport: () => { if (!R || !R.cur?.w) return; S().reported.push({ d: Date.now(), sk: 'vok/' + R.p.id + '/' + R.cur.w.id, q: 'Vokabel: ' + R.cur.w.de + ' = ' + R.cur.w.en, c: R.cur.w.en }); const k = V.vstate(S(), R.p.id).w[R.cur.w.id]; if (k && R.cur.recorded && k.ok === false) { k.x = Math.max(0, k.x - 1); k.ok = null; } X.save(); X.toast('Danke! Das Wort ist gemeldet und zählt nicht.'); R.done = true; next(); },
  vprobectl: () => probeCtl(),
  vprobedone: () => probeDone(),
  vpaperrev: () => paperReveal(),
  vpapermark: (d, btn) => { R.marks[d.i] = d.v; btn.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn)); },
  vpaperdone: () => paperDone(),
  vupto: d => { V.vstate(S(), d.p).upto = d.s; X.save(); X.rerenderParents(); },
  vtsec: d => { const dd = document.getElementById('vtdate'); if (dd) VF.date = dd.value; VF.secs = VF.secs.includes(d.s) ? VF.secs.filter(x => x !== d.s) : VF.secs.concat([d.s]); X.rerenderParents(); },
  vtsave: d => {
    const dd = document.getElementById('vtdate'); if (dd) VF.date = dd.value;
    if (!/^\d{4}-\d\d-\d\d$/.test(VF.date) || V.daysUntil(VF.date) < 0) return X.toast('Bitte ein Datum ab heute wählen.');
    if (!VF.secs.length) return X.toast('Bitte mindestens eine Seite antippen.');
    const p = pack(d.p), secs = p.sections.filter(s => VF.secs.includes(s.id));
    const pages = secs.map(s => s.pages).join(', ');
    const v = V.vstate(S(), p.id);
    v.tests = v.tests.filter(t => t.date !== VF.date).concat([{ id: 'vt' + Date.now().toString(36), pack: p.id, date: VF.date, title: `${langName(p)}-Vokabeltest S. ${pages}`, secs: secs.map(s => s.id) }]);
    VF = null; X.save(); X.toast('Vokabeltest gespeichert.'); X.rerenderParents();
  },
  vtestdel: d => { const v = V.vstate(S(), d.p); v.tests = v.tests.filter(t => t.date !== d.d); X.save(); X.rerenderParents(); },
};
// für das Prüfsystem
export const _test = { get R() { return R; }, PK, STATE, answer: () => (R && R.cur && R.cur.w ? (R.kind === 'cloze' ? gapText(R.cur.w) : R.cur.w.en) : null), mean: () => (R && R.mean ? R.mean.ans : null) };
