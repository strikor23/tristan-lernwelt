// Lernwelt – Bildschirme und Spielablauf.
import { load, save as saveRaw, blank, exportBackup, importBackup, KEY } from './core/store.js';
import { esc, strip, mmss, rpick, rshuf, toast, burst, shake, sha256, download, speak, HEART, heroSVG } from './core/ui.js';
import * as TV from './core/tasks.js';
import { classifyError, fieldText } from './core/check.js';
import { dayKey } from './core/srs.js';
import * as P from './core/planner.js';
import { PACKS, EXAMS } from './content.js';
import { SETTINGS, SUBJECTS, SUBJECT_NAMES, rankOf, ACH, GEAR_BY_RANK } from './world/settings.js';
import { BRUDER } from './world/portal.js';

// Türsperre (kein Tresor: der Code ist öffentlich). Passwort und Eltern-PIN nur als Prüfsumme.
const GATE_HASH = 'b8f72db6f13aed7cad8ae3342e3230cf91f353ada7e482776e61229c3066588a';
const PIN_HASH = 'b6f6b6715fae0829382e6f3bef5fffcf0e7e87bb2136e511774768204b1d120b';
const GATE_KEY = 'lernwelt_tuer';
const NPL = 7;           // Aufgaben pro Level
const HYPE = ['TREFFER!', 'VOLLTREFFER!', 'STARK!', 'SAUBER!', 'KRITISCHER TREFFER!', 'PERFEKT!', 'GENAU SO!'];
const PRAISE = ['Saubere Arbeit.', 'Genau so wird’s gemacht.', 'Du hast es drauf.', 'Kopf klar, Zahl richtig.', 'Das sitzt.'];

const store = window.localStorage;
let S = load(store);
let G = null;            // laufendes Spiel
let parentOK = false;
const app = document.getElementById('app');
const save = () => saveRaw(store, S);
const packById = id => PACKS.find(p => p.id === id);
const SET = () => SETTINGS[S.profile.setting] || SETTINGS.klingen;
const tpl = s => String(s).replace(/\{mentor\}/g, esc(SET().mentor)).replace(/\{hero\}/g, esc(S.profile.heroName || S.profile.name));
const today = () => dayKey();
const dayRec = () => S.days[today()] || (S.days[today()] = { ms: 0, n: 0, r: 0, quest: [] });

function applyTheme() { document.documentElement.style.setProperty('--acc', SET().accent); }
function top(title, back = 'home') { return `<div class="row" style="margin:0 0 18px"><button class="btn" data-act="${back}">← Zurück</button><h2 style="flex:1">${title}</h2></div>`; }
function view(html) { app.innerHTML = html; window.scrollTo(0, 0); }

/* ================= Türsperre und erster Start ================= */
function gateOpen() { try { return Number(store.getItem(GATE_KEY) || 0) > Date.now(); } catch (e) { return false; } }
function gate(msg) {
  G = { mode: 'gate' };
  view(`<section class="pn gate"><h2>Halt! Wer da?</h2><p>Gib das Passwort ein, das du bekommen hast.</p><form id="gf"><input class="field" id="pw" type="password" autocomplete="current-password" aria-label="Passwort"><div class="row"><button class="btn red" type="submit">Öffnen <small>Enter</small></button></div></form>${msg ? `<p class="err">${msg}</p>` : ''}<p class="mut">Das Gerät merkt sich das Passwort 30 Tage.</p></section>`);
  const f = document.getElementById('gf'); document.getElementById('pw').focus();
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const h = await sha256(document.getElementById('pw').value.trim());
    if (h === GATE_HASH) { store.setItem(GATE_KEY, String(Date.now() + 30 * 86400000)); start(); }
    else gate('Falsches Passwort. Versuch es nochmal.');
  });
}

function onboarding(step = 1, pickId) {
  G = { mode: 'onb' };
  if (step === 1) {
    const sel = pickId || S.profile.setting;
    view(`<section class="pn story"><p class="who">Kapitel 0</p><h2>Wähle deine Welt</h2><p>Alle Fächer, ein Abenteuer. Such dir die Kulisse aus, in der du spielen willst. Später kannst du sie in der Eltern-Ecke noch wechseln.</p></section>
    <div class="cards">${Object.entries(SETTINGS).map(([id, s]) => `<button class="card${sel === id ? ' sel' : ''}" data-act="onbpick" data-id="${id}" style="--cc:${s.accent}"><div class="ch"><h3>${esc(s.name)}</h3></div><div class="cb">${esc(s.tag)}<p class="mut">Mentor: ${esc(s.mentor)}</p></div></button>`).join('')}</div>
    <div class="row"><button class="btn red" data-act="onb2" ${sel ? '' : 'disabled'}>Weiter <small>Enter</small></button></div>`);
    G.onbSel = sel; G.enter = sel ? () => ACT.onb2() : null; return;
  }
  if (step === 2) {
    view(`<section class="pn story"><p class="who">${esc(SET().name)}</p><h2>Dein Kämpfername</h2><p>So nennen dich die Figuren in der Geschichte.</p><input class="field" id="hn" maxlength="24" value="${esc(S.profile.heroName || S.profile.name)}" aria-label="Kämpfername"><div class="row"><button class="btn red" data-act="onb3">Weiter <small>Enter</small></button></div></section>`);
    const i = document.getElementById('hn'); i.focus(); i.select(); G.enter = () => ACT.onb3(); return;
  }
  if (step === 3) {
    const favs = ['Mathe', 'Deutsch', 'Englisch', 'Latein', 'Sport', 'etwas anderes'];
    view(`<section class="pn story"><p class="who">Kurzes Interview</p><h2>Drei Fragen an dich</h2><p class="mut">Damit die App besser zu dir passt. Du kannst das auch überspringen.</p>
    <p><b>1. Dein Lieblingsfach?</b></p><div class="titles" id="fav">${favs.map(f => `<button data-act="fav" data-v="${f}">${f}</button>`).join('')}</div>
    <p><b>2. Was nervt dich beim Lernen am meisten?</b></p><input class="field" id="q2" maxlength="140">
    <p><b>3. Was willst du dieses Schuljahr schaffen?</b></p><input class="field" id="q3" maxlength="140">
    <div class="row"><button class="btn red" data-act="onbdone">Fertig</button><button class="btn" data-act="onbskip">Überspringen</button></div></section>`);
    G.fav = null; return;
  }
}

/* ================= Startseite ================= */
function questPlan() {
  const d = dayRec();
  if (!d.plan) { d.plan = P.buildQuest(S, PACKS, EXAMS); d.plan.exam = d.plan.exam && { date: d.plan.exam.date, title: d.plan.exam.title, packs: d.plan.exam.packs }; save(); }
  return d.plan;
}
function home() {
  G = null; applyTheme();
  const set = SET(), rk = rankOf(S.profile.setting, S.xp);
  const pct = rk.to ? Math.round((S.xp - rk.from) / (rk.to - rk.from) * 100) : 100;
  const plan = questPlan(), d = dayRec();
  const done = new Set(d.quest);
  const nDone = plan.rounds.filter(r => done.has(r.id)).length;
  const exam = P.nextExam(EXAMS);
  const dl = exam ? P.daysUntil(exam.date) : null;
  const blitzOn = Object.values(S.packs).some(p => Object.values(p.lv).filter(x => x.done).length >= 2);
  const gear = GEAR_BY_RANK.slice(0, rk.i + 1).map(g => g[0]);
  view(`<section class="pn hero"><div class="ht"><h1>${esc(S.profile.heroName || S.profile.name)}</h1><p class="sub">${esc(set.name)}${S.profile.title ? ' · ' + esc(S.profile.title) : ''}</p><p class="mut">${esc(rk.name)} · ${S.xp} XP${rk.next ? ` · noch ${rk.to - S.xp} XP bis „${esc(rk.next)}“` : ''}</p><div class="bar" role="progressbar" aria-label="Fortschritt zum nächsten Rang" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><div class="titles" aria-label="Ausrüstung">${gear.map(g => `<span class="pill">${esc(g)}</span>`).join('')}</div></div>${heroSVG()}</section>
  ${!S.ach.prolog ? `<section class="pn story"><button class="btn skip" data-act="prologok">Überspringen</button><p class="who">Prolog</p><p>${esc(set.prolog)}</p><p class="mut">So läuft’s: Bei einem Fehler bekommst du erst einen Tipp. Klappt es dann noch nicht, siehst du den Lösungsweg, und eine ähnliche Aufgabe kommt ein paar Aufgaben später nochmal. Enter prüft, Antippen reicht überall.</p><div class="row"><button class="btn red" data-act="prologok">Verstanden</button></div></section>` : ''}
  ${exam && dl <= 14 ? `<section class="countdown"><span class="big dg">${dl}</span><div><b>${dl === 0 ? 'Heute' : dl === 1 ? 'Morgen' : 'Tage bis'}: ${esc(exam.title)}</b><br><span>${dl <= 1 ? 'Heute nur Wiederholung und die Probe-Arbeit.' : 'Die Tagesquest ist auf die Arbeit ausgerichtet.'}</span></div></section>` : ''}
  <section class="pn"><div class="row" style="margin:0 0 12px"><h2 style="flex:1">Tagesquest</h2><span class="chip">${nDone}/${plan.rounds.length} Runden · ca. ${plan.minutes} min</span></div>
  <div class="quest">${plan.rounds.map((r, i) => `<div class="qr${done.has(r.id) ? ' done' : ''}"><span class="qn">${done.has(r.id) ? '✓' : i + 1}</span><div><b>${esc(r.name)}</b><span>${esc(r.desc)}</span></div><button class="btn${!done.has(r.id) && i === plan.rounds.findIndex(x => !done.has(x.id)) ? ' red' : ''}" data-act="quest" data-id="${r.id}">${done.has(r.id) ? 'Nochmal' : 'Los'}</button></div>`).join('')}</div>
  ${nDone === plan.rounds.length ? '<p><b>Tagesquest geschafft!</b> Alles Weitere ist Bonus.</p>' : ''}</section>
  <div class="acts">
   <button class="btn" data-act="map">Weltkarte</button>
   ${blitzOn ? '<button class="btn" data-act="blitz">Minispiel: Elfmeter-Blitz</button>' : ''}
   <button class="btn" data-act="achs">Erfolge und Ausrüstung</button>
   <button class="btn" data-act="portal">Portal-Halle</button>
   <button class="btn" data-act="parents">Eltern-Ecke</button></div>`);
  G = { mode: 'home' };
}

/* ================= Weltkarte, Insel, Kapitel ================= */
function map() {
  const set = SET();
  view(top('Weltkarte') + `<div class="isles">${SUBJECTS.map(sub => {
    const packs = PACKS.filter(p => p.subject === sub); const [nm, idea] = set.islands[sub];
    const prog = packs.map(p => P.packProgress(S, p));
    return `<button class="pn isle${packs.length ? '' : ' locked'}" style="--wc:${packs.length ? set.accent : '#555'}" data-act="${packs.length ? 'isle' : 'sealed'}" data-s="${sub}"><div class="wh"><h3>${esc(nm)}</h3><p>${SUBJECT_NAMES[sub]}</p></div><div class="ib">${packs.length ? `${packs.length} Kapitel · ${prog.reduce((a, p) => a + p.done, 0)}/${prog.reduce((a, p) => a + p.levels, 0)} Level` : '<b>Versiegelt.</b> Öffnet sich, sobald Stoff da ist.'}<p class="mut">${esc(idea)}</p></div></button>`;
  }).join('')}</div>`);
  G = { mode: 'map' };
}
function isle(sub) {
  const [nm] = SET().islands[sub];
  view(top(esc(nm), 'map') + PACKS.filter(p => p.subject === sub).map((p, i) => { const pr = P.packProgress(S, p); return `<section class="pn world" style="--wc:${SET().accent}"><div class="wh"><h3>Kapitel ${i + 1}: ${esc(p.title)}</h3><p>${esc(p.sub)}</p></div><div class="lvls"><p>${pr.done}/${pr.levels} Level · ${pr.mastered}/${pr.skills} Themen gemeistert</p><button class="btn red" data-act="pack" data-p="${p.id}">Öffnen</button></div></section>`; }).join(''));
  G = { mode: 'isle', sub };
}
function stars(n) { return `<span class="stars" aria-label="${n} von 3 Sternen">${[1, 2, 3].map(i => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</span>`; }
function packView(pid) {
  const p = packById(pid), ps = P.packState(S, pid), h = P.hearts(S, p);
  const skills = [...P.packSkills(p).keys()];
  view(top(esc(p.title), 'map') +
    (!ps.introSeen ? `<section class="pn story"><button class="btn skip" data-act="packintro" data-p="${pid}">Überspringen</button><p class="who">Prolog</p><p>${tpl(p.prolog)}</p><div class="row"><button class="btn red" data-act="packintro" data-p="${pid}">Los geht’s</button></div></section>` : '') +
    `<div class="map">` + p.sections.map((s, si) => `<section class="pn world" style="--wc:${s.col}"><div class="wh"><h3>${si + 1}. ${esc(s.name)}</h3><p>${esc(s.sub)}</p></div><div class="lvls">${s.lv.map((l, li) => { const x = ps.lv[P.levelKey(si, li)] || {}; return `<button class="lvb" data-act="lvl" data-p="${pid}" data-s="${si}" data-l="${li}"><div><b>${si + 1}.${li + 1}: ${esc(l.name)}</b><span>${li === 0 ? 'Stufe 1: Grundlagen' : li === 1 ? 'Stufe 2–3: schwerer, Sachaufgaben' : 'Knobelstufe'}${x.best ? ` · Bestzeit ${mmss(x.best)}` : ''}</span></div>${stars(x.stars || 0)}</button>`; }).join('')}</div></section>`).join('') +
    `<section class="pn bossp"><div><h3>Endboss: ${esc(p.boss.name)}</h3><p>Probe-Arbeit: ${p.boss.tasks.length} Aufgaben, ${p.boss.minutes} Minuten, jede Aufgabe nur ein Versuch. Herzen: <b>${h}</b>${h < 3 ? ' (mindestens 3 nötig: jedes Level gibt 1, drei Sterne 1 extra)' : ''}${ps.boss.best ? ` · Beste Note: <b>${ps.boss.best}</b>` : ''}</p></div><button class="btn red" data-act="boss" data-p="${pid}" ${h < 3 ? 'disabled' : ''}>Kampf starten</button></section></div>
    <section class="pn"><h3>Fortschrittskarte</h3><p class="mut">Grün = gemeistert (90 % an zwei Tagen).</p>${skills.map(id => { const k = S.skills[id]; const a = k ? P.accuracy(k) : null; return `<span class="pill${k?.mastered ? ' ok' : ''}">${esc(p.skillName(id.split('/')[1]))}${a != null ? ' · ' + Math.round(a * 100) + ' %' : ''}</span>`; }).join('')}</section>
    <div class="row"><button class="btn" data-act="sheet" data-p="${pid}">Wissens-Schriftrolle</button>${P.weakSkills(S, [pid]).length ? `<button class="btn" data-act="weak" data-p="${pid}">Schwachstellen-Training</button>` : ''}</div>`);
  G = { mode: 'pack', pid };
}
function sheet(pid) { const p = packById(pid); view(top('Wissens-Schriftrolle: ' + esc(p.title), 'pack" data-p="' + pid) + `<div class="sheet">${p.sheet()}</div>`); G = { mode: 'sheet' }; }

/* ================= Aufgaben bauen ================= */
function mk(pack, g, sys, tier, key) {
  try { const t = pack.make(g, sys, tier, key); t.pack = pack.id; return t; }
  catch (e) { console.error('Generator-Fehler', g, sys, tier, e); const t = pack.make('conv', 'len', 1); t.pack = pack.id; return t; }
}
function buildFromMix(pack, mix, n, boostWeak) {
  const wk = new Set(P.weakSkills(S, [pack.id]));
  const pool = mix.map(m => ({ m, w: m[3] * (boostWeak && wk.has(pack.id + '/' + m[0] + ':' + m[1]) ? 3 : 1) }));
  const out = [];
  for (const p of rshuf(pool)) { if (out.length >= Math.min(n, pool.length)) break; out.push(p.m); }
  while (out.length < n) { const tot = pool.reduce((a, p) => a + p.w, 0); let r = Math.random() * tot; for (const p of pool) { r -= p.w; if (r <= 0) { out.push(p.m); break; } } }
  return out.sort((a, b) => a[2] - b[2]).map(m => mk(pack, m[0], m[1], m[2], m[4]));
}
// Aufgaben zu Themen-IDs, Stufe aus dem Schwierigkeitsregler, bunt gemischt (Interleaving)
function buildFromSkills(ids, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const id = ids[i % ids.length]; const { packId, g, sys } = P.splitSkill(id); const pack = packById(packId);
    if (!pack) continue;
    const k = S.skills[id]; const tier = k ? k.tier : 1;
    out.push(mk(pack, g, sys, tier));
  }
  return rshuf(out);
}
function careTasks(packIds, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const pack = packById(rpick(packIds));
    const sys = rpick(['len', 'wt', 'time', 'eur']);
    const g = rpick(['err', 'markline', 'tf', 'odd', 'err', 'markline']);
    out.push(mk(pack, g, g === 'tf' ? 'mix' : sys, 2));
  }
  return out;
}
function examTasks(packIds, n) {
  const ids = []; for (const pid of packIds) { const p = packById(pid); if (p) ids.push(...P.packSkills(p).keys()); }
  const wk = new Set(P.weakSkills(S, packIds));
  const pool = rshuf(ids).sort((a, b) => (wk.has(b) ? 1 : 0) - (wk.has(a) ? 1 : 0));
  return buildFromSkills(pool.slice(0, Math.max(n, 6)), n);
}

/* ================= Spielablauf ================= */
function storyScreen(who, h, txt, btn, act, data = {}, extra = '') {
  const btns = `<div class="row"><button class="btn red" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${btn} <small>Enter</small></button><button class="btn" data-act="map">Zur Karte</button></div>`;
  view(`<section class="pn story">${txt ? `<button class="btn skip" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>Überspringen</button>` : ''}<p class="who">${who}</p><h2>${h}</h2>${txt ? `<p>${txt}</p>` : ''}${extra}${btns}</section>`);
  G = { mode: 'story', enter: () => ACT[act](data) };
  app.querySelector('.btn.red').focus();
}
function openLevel(pid, si, li, fromQuest) {
  const p = packById(pid), s = p.sections[si], l = s.lv[li];
  storyScreen(`${esc(s.name)} · Level ${si + 1}.${li + 1}`, esc(l.name), (li === 0 ? tpl(esc(s.story)) + '</p><p>' : '') + tpl(esc(l.story)), 'Los geht’s', 'go', { p: pid, s: si, l: li, q: fromQuest || '' }, `<p class="mut">${NPL} Aufgaben · Spezialattacke bei Combo ×5: ${esc(s.attack)}</p>`);
}
function startPlay(mode, tasks, meta) {
  G = Object.assign({ mode, queue: tasks, total: tasks.length, t0: Date.now(), combo: 0, right: 0, firstRight: 0, wrongTasks: 0, xpGain: 0, newAch: [], hearts: 0, bossHP: 100, failed: new Set(), wrongList: [], careChecks: 0 }, meta);
  nextTask();
}
function nextTask() {
  if (G.mode === 'boss' && (G.hearts <= 0 || Date.now() > G.deadline)) return endBoss();
  if (!G.queue.length) return G.mode === 'boss' ? endBoss() : endRound();
  G.cur = G.queue.shift(); G.tries = 0; G.done = false; G.st = TV.newTaskState(G.cur); G.ctrl = false; G.taskT0 = Date.now(); G.firstWrong = null;
  renderTask();
}
function hud() {
  const done = G.total - G.queue.length - 1; const pct = Math.round(Math.max(0, done) / G.total * 100);
  if (G.mode === 'boss') return `<div class="hud" style="background:#111;color:#fff;padding:10px 14px;border:3px solid #111"><span class="lt">${esc(G.title)}</span><div class="bhp" aria-label="Lebensbalken des Bosses"><i style="width:${Math.max(0, G.bossHP)}%"></i></div><span class="hearts">${HEART.repeat(Math.max(0, G.hearts))}</span><span class="chip" style="color:var(--ink)" id="tm">${mmss(G.deadline - Date.now())}</span><span class="chip" style="color:var(--ink)">Aufgabe ${G.total - G.queue.length}/${G.total}</span><button class="chip" style="color:var(--ink)" data-act="quit">Abbrechen</button></div>`;
  return `<div class="hud"><span class="lt">${esc(G.title)}</span><div class="prog"><div class="bar"><i style="width:${pct}%"></i></div></div>${G.combo >= 2 ? `<span class="chip combo">Combo ×${G.combo}</span>` : ''}<span class="chip" id="tm">${mmss(Date.now() - G.t0)}</span><span class="chip">+${G.xpGain} XP</span><button class="chip" data-act="quit">Abbrechen</button></div>`;
}
function renderTask() {
  const t = G.cur, boss = G.mode === 'boss';
  view(hud() + `<article class="pn task${boss ? ' boss' : ''}"><p class="prm">${t.retry ? '<span class="chip combo">Nochmal, mit neuen Zahlen!</span> ' : ''}${t.prompt}</p>${t.text ? `<p class="stxt">${t.text}</p>` : ''}${t.fig || ''}${TV.renderBody(t, G.st, boss)}<div id="ctrl"></div><div id="fb" aria-live="polite"></div>${G.mode !== 'blitz' ? `<div class="taskbar"><button class="linkbtn" data-act="report">⚑ Aufgabe melden</button></div>` : ''}</article>`);
  TV.mount(app, t, G.st);
}
function rerenderBody() { // bei Schritt-Aufgaben nach jeder Stufe
  const t = G.cur; const art = app.querySelector('.task');
  const keep = [...art.querySelectorAll('.inp')].map(i => i.value);
  renderTask(); app.querySelectorAll('.inp').forEach((i, k) => { if (keep[k] != null) i.value = keep[k]; });
  t.stages.forEach((sg, k) => { if (k < G.st.stage) { /* erledigte Stufen grün */ } });
  const { off, fields } = TV.activeFields(t, G.st);
  for (let k = 0; k < off; k++) { const e = app.querySelector(`.inp[data-i="${k}"]`); e.classList.add('good'); e.disabled = true; }
  const f = app.querySelector(`.inp[data-i="${off}"]`); if (f) f.focus(); void fields;
}

function skillId(t) { return t.pack + '/' + t.skill; }
function unlock(id) { if (S.ach[id]) return false; S.ach[id] = Date.now(); const a = ACH.find(x => x[0] === id); if (a) { G && G.newAch && G.newAch.push(a[1]); toast('Erfolg freigeschaltet: ' + a[1]); } return true; }
function tempoLimit(t) { return t.kind === 'choice' ? 15000 : t.kind === 'steps' ? 90000 : /sach/.test(t.skill) ? 60000 : 30000; }

function check(choiceIdx) {
  if (!G || G.done || !G.cur) return;
  const t = G.cur, boss = G.mode === 'boss', fb = document.getElementById('fb');
  if (t.kind === 'choice' && choiceIdx != null) {
    if (boss || G.mode === 'blitz' && false) { G.st.pre = choiceIdx; app.querySelectorAll('.opt').forEach(b => b.classList.toggle('pre', +b.dataset.i === choiceIdx)); G.ctrl = false; document.getElementById('ctrl').innerHTML = ''; return; }
    G.st.pre = choiceIdx;
  }
  const r = TV.evaluate(app, t, G.st);
  if (r.empty || r.msg) { toast(r.msg || 'Erst eine Antwort eintippen.'); shake(app.querySelector('.task')); return; }
  // Kontroll-Blick vor dem Abgeben (Endboss)
  if (boss && !G.ctrl) {
    G.ctrl = true;
    document.getElementById('ctrl').innerHTML = `<div class="ctrl"><h3>Kontroll-Blick</h3><ul><li>Frage nochmal gelesen? Was ist gesucht?</li><li>Einheit und Komma richtig?</li><li>Passt das Ergebnis ungefähr (Überschlag)?</li></ul><div class="row"><button class="btn red" data-act="check">Ja, abgeben <small>Enter</small></button></div></div>`;
    app.querySelector('#ctrl .btn').focus({ preventScroll: true }); return;
  }
  TV.showMarks(app, t, G.st, r);
  // Schritt-Aufgabe: Stufe richtig, aber noch nicht die letzte
  if (t.kind === 'steps' && r.ok && G.st.stage < t.stages.length - 1) {
    G.st.stage++; G.stageTries = 0; rerenderBody();
    document.getElementById('fb').innerHTML = `<div class="fb ok"><p><b>Stimmt!</b> Weiter mit Schritt ${G.st.stage + 1}.</p></div>`; return;
  }
  if (G.mode === 'blitz') return blitzResult(r.ok);
  if (r.ok) return onRight(t, fb);
  onWrong(t, r, fb, choiceIdx);
}

function onRight(t, fb) {
  const boss = G.mode === 'boss';
  G.done = true; G.right++;
  const first = G.tries === 0;
  let xp = first ? 10 : 5, head = rpick(HYPE), sub = '', extra = [];
  if (first) {
    G.combo++; G.firstRight++; S.maxCombo = Math.max(S.maxCombo, G.combo);
    xp += Math.min(G.combo, 10) * 2;
    record(t, true);
    const ms = Date.now() - G.taskT0;
    if (!boss && ms < tempoLimit(t)) { xp += 5; extra.push('Tempo-Bonus +5'); }
    if (t.retry) { xp += 5; unlock('comeback'); extra.push('Comeback +5'); }
    if (boss && G.ctrl) { G.careChecks++; S.careChecks = (S.careChecks || 0) + 1; if (S.careChecks >= 10) unlock('careful'); }
  } else finalizeError(true);
  S.hits++; dayRec().r++; unlock('first'); if (S.hits >= 100) unlock('hits100'); if (S.hits >= 500) unlock('hits500');
  if (G.combo >= 5) unlock('c5'); if (G.combo >= 10) unlock('c10'); if (G.combo >= 20) unlock('c20');
  if (!boss && first && G.combo > 0 && G.combo % 5 === 0) { xp += 25; head = (G.attack || 'Spezialattacke').toUpperCase() + '!'; sub = `Sorgfalts-Serie ×${G.combo} · +25 XP`; }
  if (boss) { G.bossHP -= 100 / G.total; sub = `${esc(G.title)} wankt!`; }
  G.xpGain += xp; S.xp += xp; save(); burst(head, sub);
  fb.innerHTML = `<div class="fb ok"><h3>${esc(head)}</h3><p>${!first ? 'Mit dem Tipp geknackt. Genau so lernt man!' : t.retry ? 'Comeback! Diesmal sitzt es.' : rpick(PRAISE)} <b>+${xp} XP</b>${extra.length ? ' · ' + extra.join(' · ') : ''}</p><button class="btn blk" data-act="next">Weiter <small>Enter</small></button></div>`;
  TV.lock(app); app.querySelector('[data-act="next"]').focus({ preventScroll: true });
  if (!boss) app.querySelector('.hud').outerHTML = hud();
}

function onWrong(t, r, fb, choiceIdx) {
  const boss = G.mode === 'boss';
  const sh = TV.smartHint(t, r);
  if (G.tries === 0) {
    record(t, false);
    G.firstWrong = { r, sh };
    logErr(t, r.given);
    if (!G.failed.has(t.uid)) { G.failed.add(t.uid); G.wrongTasks++; }
  }
  G.combo = 0; G.tries++;
  if (t.kind === 'choice' && choiceIdx != null) app.querySelector(`.opt[data-i="${choiceIdx}"]`)?.classList.add('no');
  if (boss) { G.hearts--; G.wrongList.push(t.skill); finalizeError(false); showSol(fb, true); save(); return; }
  if (G.tries === 1) {
    fb.innerHTML = `<div class="fb tip"><h3>Fast! Hier ein Tipp</h3>${sh ? `<p><b>${sh.msg}</b></p>` : ''}<p>${t.kind === 'steps' ? t.stages[G.st.stage].hint : t.hint || 'Lies die Aufgabe nochmal genau.'}</p><p class="mut">Versuch es nochmal. Du schaffst das.</p></div>`;
    save();
    if (t.kind === 'choice' && t.opts.length === 2) { G.tries = 2; finalizeError(false); showSol(fb, false); }
    return;
  }
  finalizeError(false); showSol(fb, false); save();
}

// Fehler-Kategorie festlegen, sobald klar ist, ob der Tipp gereicht hat
function finalizeError(fixedWithTip) {
  const fw = G.firstWrong; if (!fw) return;
  const k = S.skills[skillId(G.cur)] || { r: 0, w: 0 };
  const n = k.r + k.w - 1, acc = n > 0 ? (k.r) / n : 0;
  const cat = classifyError({ methodSignal: fw.sh?.method, nearMiss: fw.r.nearMiss, partlyRight: fw.r.partlyRight, skillAcc: acc, skillN: n, fixedWithTip });
  const e = S.err[S.err.length - 1]; if (e && e.uid === G.cur.uid) e.cat = cat;
  G.firstWrong = null;
}

function showSol(fb, boss) {
  const t = G.cur; G.done = true;
  // ähnliche Aufgabe (neue Zahlen) 3 bis 5 Aufgaben später
  if (!boss && G.mode !== 'blitz') {
    const pack = packById(t.pack); const [g, sys, tier, key] = t.gen;
    const sim = mk(pack, g, sys, tier, key); sim.retry = true;
    const pos = Math.min(2 + Math.floor(Math.random() * 3), G.queue.length);
    G.queue.splice(pos, 0, sim); G.total++;
  }
  TV.revealSolution(app, t, G.st);
  const pack = packById(t.pack);
  let ans, steps;
  if (t.kind === 'steps') {
    const sg = t.stages[G.st.stage];
    ans = TV.answerOfStage(sg); steps = sg.steps;
    // richtige Werte eintragen, damit es weitergehen kann
    const { fields, off } = TV.activeFields(t, G.st);
    fields.forEach((p, k) => { const e = app.querySelector(`.inp[data-i="${k + off}"]`); e.value = fieldText(p).replace(/ [^ ]+$/, '').replace(/:$/, ''); });
    if (G.st.stage < t.stages.length - 1) {
      fb.innerHTML = `<div class="fb sol"><h3>So geht dieser Schritt</h3><p>Richtig: <span class="ansl">${ans}</span></p><ol class="steps">${steps.map(s => `<li>${s}</li>`).join('')}</ol><button class="btn blk" data-act="nextstage">Weiter mit Schritt ${G.st.stage + 2} <small>Enter</small></button></div>`;
      G.done = false; G.stagePending = true; G.tries = 1; app.querySelector('[data-act="nextstage"]').focus({ preventScroll: true }); return;
    }
    steps = t.stages.flatMap((s, k) => [`<b>Schritt ${k + 1}:</b> ` + s.steps.join(' ')]);
    ans = t.stages.map(TV.answerOfStage).join(' · ');
  } else { ans = pack.answerText(t); steps = t.steps || []; }
  fb.innerHTML = `<div class="fb sol"><h3>${boss ? 'Daneben, ein Herz weg. So geht’s:' : 'Kein Problem, so geht’s Schritt für Schritt'}</h3><p>Richtige Lösung: <span class="ansl">${ans}</span></p><ol class="steps">${steps.filter(Boolean).map(s => `<li>${s}</li>`).join('')}</ol>${t.vis ? `<div class="vis">${t.vis}</div>` : ''}<p class="mut">${boss ? (G.hearts > 0 ? `Noch ${G.hearts} Herz${G.hearts === 1 ? '' : 'en'}. Weiter kämpfen!` : 'Keine Herzen mehr …') : 'Lies dir das in Ruhe durch. Gleich kommt eine ähnliche Aufgabe, dann holst du dir die Punkte!'}</p><button class="btn blk" data-act="next">Verstanden, weiter <small>Enter</small></button></div>`;
  TV.lock(app); app.querySelector('[data-act="next"]').focus({ preventScroll: true });
  if (boss) app.querySelector('.hud').outerHTML = hud();
}

function record(t, ok) {
  if (G.mode === 'blitz') return;
  const id = skillId(t); const before = S.skills[id]?.mastered;
  const k = P.recordResult(S, id, ok, Date.now(), t.tier);
  if (k.mastered && !before) unlock('mastered');
  dayRec().n++;
}
function logErr(t, given) {
  const pack = packById(t.pack);
  const q = strip((t.prompt || '') + ' ' + (t.text || '') + ' ' + (t.fig && !/svg/.test(t.fig) ? t.fig : '') + ' ' + (t.kind === 'fill' ? t.parts.map(p => typeof p === 'string' ? p : '__').join(' ') : t.kind === 'choice' ? '[' + t.opts.join(' | ') + ']' : t.kind === 'order' ? t.items.join(', ') : t.kind === 'match' ? t.left.join(', ') : t.kind === 'mark' ? t.tokens.join(' / ') : t.kind === 'steps' ? t.stages[G.st.stage].q : ''));
  S.err.push({ d: Date.now(), uid: t.uid, sk: skillId(t), q: q.slice(0, 400), a: strip(given || '').slice(0, 200), c: strip(t.kind === 'steps' ? TV.answerOfStage(t.stages[G.st.stage]) : pack.answerText(t)).slice(0, 300), cat: '', seed: t.seed, gen: t.gen });
  if (S.err.length > 200) S.err.splice(0, S.err.length - 200);
}

function endRound() {
  const ms = Date.now() - G.t0; S.playMs += ms; dayRec().ms += ms;
  const st = G.wrongTasks === 0 ? 3 : G.wrongTasks <= 2 ? 2 : 1;
  let gearNew = '', best = false;
  if (G.mode === 'level') {
    const ps = P.packState(S, G.pid); const id = P.levelKey(G.si, G.li); const x = ps.lv[id] || {};
    best = !x.best || ms < x.best; const firstClear = !x.done;
    ps.lv[id] = { done: 1, stars: Math.max(x.stars || 0, st), best: best ? ms : x.best };
    if (st === 3) unlock('perfect'); if (ms < 180000) unlock('speed');
    const sec = packById(G.pid).sections[G.si];
    if (firstClear && G.li === 1) { S.gear[sec.gear] = Date.now(); gearNew = sec.gear; }
  }
  if (G.mode === 'weak') unlock('weak');
  const bonus = st === 3 ? 30 : st === 2 ? 15 : 5; S.xp += bonus; G.xpGain += bonus;
  P.closeDay(S);
  let questMsg = '';
  if (G.quest) {
    const d = dayRec(); if (!d.quest.includes(G.quest)) d.quest.push(G.quest);
    const plan = questPlan();
    if (plan.rounds.every(r => d.quest.includes(r.id)) && !d.questDone) {
      d.questDone = 1; S.xp += 50; G.xpGain += 50; S.questCount = (S.questCount || 0) + 1;
      unlock('quest1'); if (S.questCount >= 5) unlock('quest5'); if (d.ms < 25 * 60000) unlock('back');
      questMsg = `<p><b>Tagesquest geschafft! +50 XP.</b>${d.ms < 25 * 60000 ? ' Und Zeit zurückgewonnen: Der Rest des Tages gehört dir.' : ''}</p>`;
    }
  }
  save();
  const ach = G.newAch; const wasLevel = G.mode === 'level'; const back = G;
  const nx = wasLevel ? P.nextLevel(S, packById(back.pid)) : null;
  view(`<section class="pn story"><p class="who">${wasLevel ? 'Level geschafft' : 'Runde beendet'}</p><h2>${esc(back.title)}</h2>${stars(st)}
  <div class="res"><div>Richtig beim ersten Versuch<b>${back.firstRight}/${back.total}</b></div><div>Zeit<b>${mmss(ms)}</b>${best && wasLevel ? '<span class="chip combo">neue Bestzeit</span>' : ''}</div><div>XP<b>+${back.xpGain}</b></div>${wasLevel ? `<div>Herzen für den Boss<b>${P.hearts(S, packById(back.pid))}</b></div>` : ''}</div>
  ${gearNew ? `<p><b>Ausrüstung erhalten: ${esc(gearNew)}!</b> Ein Splitter leuchtet wieder.</p>` : ''}${ach.length ? `<p>Neue Erfolge: <b>${ach.map(esc).join(', ')}</b></p>` : ''}${questMsg}
  <p>${st === 3 ? 'Makellos. Keine einzige Unsauberkeit.' : st === 2 ? 'Starke Runde! Die Fehler hast du direkt nachgeholt.' : 'Geschafft! Was gewackelt hat, kommt in den nächsten Tagen gezielt wieder.'}</p>
  <div class="row">${back.quest ? `<button class="btn red" data-act="home">Zur Tagesquest <small>Enter</small></button>` : nx ? `<button class="btn red" data-act="lvl" data-p="${back.pid}" data-s="${nx.si}" data-l="${nx.li}">Weiter: ${esc(nx.level.name)} <small>Enter</small></button>` : `<button class="btn red" data-act="home">Start <small>Enter</small></button>`}${wasLevel ? `<button class="btn" data-act="lvl" data-p="${back.pid}" data-s="${back.si}" data-l="${back.li}">Nochmal</button><button class="btn" data-act="pack" data-p="${back.pid}">Kapitel</button>` : ''}</div></section>`);
  G = { mode: 'end' }; app.querySelector('.btn.red').focus();
}

/* ================= Endboss ================= */
function openBoss(pid, quest) {
  const p = packById(pid), h = P.hearts(S, p);
  if (h < 3) { toast('Du brauchst mindestens 3 Herzen. Schaffe zuerst ein paar Level!'); return packView(pid); }
  storyScreen('Endboss', esc(p.boss.name), tpl(esc(p.boss.intro)), `Kämpfen mit ${h} Herzen`, 'gob', { p: pid, q: quest || '' }, `<p class="mut">Die Probe-Arbeit: ${p.boss.tasks.length} Aufgaben, ${p.boss.minutes} Minuten. Jede Aufgabe nur <b>ein</b> Versuch. Vor dem Abgeben kommt der Kontroll-Blick. Ein Fehler kostet ein Herz.</p>`);
}
function endBoss() {
  const ms = Date.now() - G.t0; S.playMs += ms; dayRec().ms += ms;
  const answered = G.total - G.queue.length - (G.done ? 0 : 1);
  const pct = G.right / G.total; const note = P.gradeFromPct(pct); const win = G.hearts > 0 && G.right / G.total >= 0.5;
  const ps = P.packState(S, G.pid); ps.boss.tries++;
  if (win) { ps.boss.wins++; unlock('boss'); S.xp += 100; if (note === 1) unlock('boss1'); }
  if (!ps.boss.best || note < ps.boss.best) ps.boss.best = note;
  ps.boss.hist = (ps.boss.hist || []).concat([{ d: Date.now(), note, right: G.right, total: G.total }]).slice(-20);
  if (G.quest) { const d = dayRec(); if (!d.quest.includes(G.quest)) d.quest.push(G.quest); }
  P.closeDay(S); save();
  const pack = packById(G.pid); const wrongSk = [...new Set(G.wrongList)];
  const timeUp = Date.now() > G.deadline;
  view(`<section class="pn story" style="border-left-color:${win ? 'var(--grn)' : 'var(--red)'}"><p class="who">Endboss</p><h2>${win ? esc(pack.boss.name) + ' ist besiegt!' : esc(pack.boss.name) + ' hat diesmal gewonnen'}</h2>
  <div class="res"><div>Noten-Prognose<b class="big">${note}</b></div><div>Richtig<b>${G.right}/${G.total}</b></div><div>Zeit<b>${mmss(ms)}</b></div><div>Herzen übrig<b>${Math.max(0, G.hearts)}</b></div></div>
  <p>${timeUp ? 'Die Zeit ist abgelaufen. ' : ''}${win ? (note <= 2 ? 'Mit dieser Form gehst du entspannt in die Arbeit.' : 'Geschafft! Unten steht, was noch wackelt.') : `Kein Drama: Genau dafür ist die Probe da. ${answered < G.total ? `(Du bist bis Aufgabe ${answered} gekommen.)` : ''}`}</p>
  ${wrongSk.length ? `<p><b>Noch üben:</b> ${wrongSk.map(k => esc(pack.skillName(k))).join(', ')}</p>` : ''}
  <div class="row">${P.weakSkills(S, [G.pid]).length ? `<button class="btn red" data-act="weak" data-p="${G.pid}">Schwachstellen-Training</button>` : ''}<button class="btn" data-act="home">Start</button><button class="btn" data-act="pack" data-p="${G.pid}">Kapitel</button></div></section>`);
  G = { mode: 'end' };
}

/* ================= Elfmeter-Blitz ================= */
function blitzStart() {
  const ids = Object.entries(S.skills).filter(([, k]) => k.r + k.w >= 3 && P.accuracy(k) >= 0.8).map(([id]) => id).filter(id => /\/(conv|cmp|fill|three|round|months)/.test(id));
  const pool = ids.length >= 2 ? ids : ['mathe-groessen/conv:len', 'mathe-groessen/cmp:wt', 'mathe-groessen/conv:eur', 'mathe-groessen/conv:time'];
  const tasks = []; for (let i = 0; i < 40; i++) { const { packId, g, sys } = P.splitSkill(rpick(pool)); tasks.push(mk(packById(packId), g, sys, 1)); }
  view(`<section class="pn story"><p class="who">Minispiel</p><h2>Elfmeter-Blitz</h2><p>60 Sekunden. Jede richtige Antwort ist ein Tor. Nur Themen, die du schon sicher kannst. Tore zählen nur, wenn die Antwort stimmt.</p><p>Rekord: <b>${S.bestBlitz || 0} Tore</b></p><div class="row"><button class="btn red" data-act="blitzgo">Anstoß <small>Enter</small></button><button class="btn" data-act="home">Zurück</button></div></section>`);
  G = { mode: 'story', enter: () => ACT.blitzgo(), blitzTasks: tasks };
}
function blitzResult(ok) {
  if (ok) { G.goals++; burst('TOR!', `${G.goals}`); nextTask(); return; }
  G.done = true; G.paused = Date.now();
  const pack = packById(G.cur.pack);
  document.getElementById('fb').innerHTML = `<div class="fb tip"><h3>Gehalten!</h3><p>Richtig wäre: <span class="ansl">${pack.answerText(G.cur)}</span></p><button class="btn blk" data-act="blitznext">Weiter <small>Enter</small></button></div>`;
  TV.lock(app); app.querySelector('[data-act="blitznext"]').focus();
}
function blitzEnd() {
  const goals = G.goals; const rec = goals > (S.bestBlitz || 0); if (rec) S.bestBlitz = goals; if (goals >= 10) unlock('blitz10'); S.xp += goals * 3; save();
  view(`<section class="pn story"><p class="who">Abpfiff</p><h2>${goals} Tor${goals === 1 ? '' : 'e'}!</h2><p>${rec ? '<b>Neuer Rekord!</b> ' : ''}+${goals * 3} XP</p><div class="row"><button class="btn red" data-act="blitz">Nochmal <small>Enter</small></button><button class="btn" data-act="home">Start</button></div></section>`);
  G = { mode: 'end' };
}

/* ================= Erfolge, Portal ================= */
function achs() {
  const rk = rankOf(S.profile.setting, S.xp);
  const titles = [...new Set(Object.keys(S.ach).filter(a => ['boss', 'boss1', 'quest5', 'careful', 'blitz10', 'mastered', 'c20'].includes(a)).map(a => ACH.find(x => x[0] === a)?.[1]).filter(Boolean))];
  view(top('Erfolge und Ausrüstung') + `<section class="pn"><h3>Titel</h3><p class="mut">Tippe einen Titel an, er erscheint dann auf der Startseite.</p><div class="titles">${titles.length ? titles.map(t => `<button class="${S.profile.title === t ? 'on' : ''}" data-act="title" data-t="${esc(t)}">${esc(t)}</button>`).join('') : '<span class="mut">Titel gibt es für besondere Erfolge (z. B. Bossbezwinger, Adlerauge, Torjäger).</span>'}</div></section>
  <section class="pn"><h3>Ausrüstung</h3><div class="titles">${GEAR_BY_RANK.map((g, i) => `<span class="pill${i <= rk.i ? ' ok' : ''}">${esc(g[0])}${i > rk.i ? ' · ' + esc(g[1]) : ''}</span>`).join('')}${Object.keys(S.gear).map(g => `<span class="pill ok">${esc(g)}</span>`).join('')}</div></section>
  <div class="achs">${ACH.map(a => `<div class="ach${S.ach[a[0]] ? '' : ' off'}"><b>${a[1]}</b>${a[2]}</div>`).join('')}</div>
  <section class="pn" style="margin-top:22px"><h3>Rekorde</h3><div class="res"><div>Längste Combo<b>${S.maxCombo}</b></div><div>Treffer gesamt<b>${S.hits}</b></div><div>Elfmeter-Rekord<b>${S.bestBlitz || 0}</b></div><div>XP<b>${S.xp}</b></div></div></section>`);
  G = { mode: 'achs' };
}
function portal() {
  const b = BRUDER;
  view(top('Portal-Halle') + `<section class="pn story"><p class="who">Das Portal flackert</p><p>Durch das Portal siehst du in eine andere Welt: ${esc(b.welt)}. Dort kämpft dein Bruder ${esc(b.name)}.</p></section>
  <section class="pn"><h3>${esc(b.name)}${b.held && b.held !== 'noch unterwegs' ? ' · ' + esc(b.held) : ''}</h3>${b.rang ? `<p>Rang: <b>${esc(b.rang)}</b></p>` : ''}${b.titel.length ? `<div class="titles">${b.titel.map(t => `<span class="pill">${esc(t)}</span>`).join('')}</div>` : ''}${b.ausruestung.length ? `<p>Ausrüstung: ${b.ausruestung.map(esc).join(', ')}</p>` : ''}<p class="mut">${esc(b.nachricht)}${b.stand ? ' · Stand ' + esc(b.stand) : ''}</p></section>
  <section class="pn"><h3>Bruder-Mission</h3><p class="mut">Bald: einmal pro Woche ein gemeinsames Ziel. Jeder auf seinem eigenen Niveau, ohne Punktevergleich.</p></section>`);
  G = { mode: 'portal' };
}

/* ================= Eltern-Ecke ================= */
function parentsGate(msg) {
  view(top('Eltern-Ecke') + `<section class="pn gate" style="margin-top:0"><p>Bitte die Eltern-PIN eingeben.</p><form id="pf"><input class="field" id="pin" type="password" inputmode="numeric" autocomplete="off" aria-label="Eltern-PIN"><div class="row"><button class="btn red" type="submit">Öffnen</button></div></form>${msg ? `<p class="err">${msg}</p>` : ''}</section>`);
  document.getElementById('pin').focus();
  document.getElementById('pf').addEventListener('submit', async e => { e.preventDefault(); if (await sha256(document.getElementById('pin').value.trim()) === PIN_HASH) { parentOK = true; parents(); } else parentsGate('Falsche PIN.'); });
  G = { mode: 'pgate' };
}
function parents(confirm) {
  if (!parentOK) return parentsGate();
  const rows = Object.entries(S.skills).map(([id, k]) => ({ id, k, p: P.accuracy(k) })).filter(x => x.p != null).sort((a, b) => a.p - b.p);
  const name = id => { const pk = packById(id.split('/')[0]); return pk ? pk.skillName(id.split('/')[1]) : id; };
  const errs = S.err.slice().reverse().slice(0, 50);
  const cats = S.err.reduce((a, e) => { if (e.cat) a[e.cat] = (a[e.cat] || 0) + 1; return a; }, {});
  const week = Object.entries(S.days).filter(([d]) => P.daysUntil(d) >= -6).reduce((a, [, v]) => a + v.ms, 0);
  const bosses = PACKS.map(p => [p, S.packs[p.id]?.boss]).filter(([, b]) => b && b.tries);
  const accAll = rows.reduce((a, r) => [a[0] + r.k.r, a[1] + r.k.r + r.k.w], [0, 0]);
  view(top('Eltern-Ecke') + `<section class="pn"><div class="res"><div>Übungszeit gesamt<b>${Math.round(S.playMs / 60000)} min</b></div><div>Letzte 7 Tage<b>${Math.round(week / 60000)} min</b></div><div>Trefferquote<b>${accAll[1] ? Math.round(accAll[0] / accAll[1] * 100) + ' %' : '–'}</b></div><div>Noten-Prognose<b>${bosses.length ? Math.min(...bosses.map(([, b]) => b.best)) : accAll[1] >= 20 ? P.gradeFromPct(accAll[0] / accAll[1]) + '*' : '–'}</b></div></div>
   <p class="mut">Prognose aus der besten Probe-Arbeit${bosses.length ? '' : ' (mit * geschätzt aus der Trefferquote, solange es noch keine Probe-Arbeit gab)'}. Fehlerarten: Methode ${cats['Methode'] || 0}, Flüchtigkeit ${cats['Flüchtigkeit'] || 0}.</p></section>
  <section class="pn"><h3>Bericht für Claude</h3><p>Einmal pro Woche und vor jeder Arbeit: Datei erzeugen und im Claude-Projekt in den Chat ziehen.</p><div class="row"><button class="btn red" data-act="report_dl">Bericht für Claude erzeugen</button></div></section>
  <section class="pn"><h3>Könnensstand (schwächste zuerst)</h3>${rows.length ? `<div class="scroll"><table class="lst stack"><thead><tr><th>Thema</th><th>Richtig</th><th>Falsch</th><th>Quote</th><th>Stufe</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(name(r.id))}${r.k.mastered ? ' <span class="tag">gemeistert</span>' : r.p < 0.75 && r.k.w ? ' <b style="color:var(--red)">· üben</b>' : ''}</td><td>${r.k.r}</td><td>${r.k.w}</td><td><div class="mbar"><i style="width:${Math.round(r.p * 100)}%"></i></div>${Math.round(r.p * 100)} %</td><td>${r.k.tier}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Noch keine Daten.</p>'}</section>
  <section class="pn"><h3>Fehlerliste (neueste zuerst)</h3>${errs.length ? `<div class="scroll"><table class="lst stack"><thead><tr><th>Wann</th><th>Aufgabe</th><th>Antwort</th><th>Richtig</th><th>Art</th></tr></thead><tbody>${errs.map(e => `<tr><td>${new Date(e.d).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td>${esc(e.q)}</td><td>${esc(e.a)}</td><td><b>${esc(e.c)}</b></td><td>${e.cat ? `<span class="tag ${e.cat === 'Methode' ? 'meth' : 'flue'}">${esc(e.cat)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Noch keine Fehler notiert.</p>'}</section>
  ${S.reported.length ? `<section class="pn"><h3>Gemeldete Aufgaben</h3><p class="mut">Diese Aufgaben hat ${esc(S.profile.name)} als fehlerhaft gemeldet. Sie stehen im Bericht für Claude und werden repariert.</p><ul>${S.reported.slice(-15).reverse().map(r => `<li>${esc(r.q)} <span class="mut">(${new Date(r.d).toLocaleDateString('de-DE')})</span></li>`).join('')}</ul></section>` : ''}
  <section class="pn"><h3>Welt</h3><p>Aktuell: <b>${esc(SET().name)}</b>, Kämpfername <b>${esc(S.profile.heroName || S.profile.name)}</b>.</p><div class="row"><button class="btn" data-act="rewelt">Welt oder Namen ändern</button></div></section>
  <section class="pn"><h3>Spielstand</h3><p class="mut">Der Spielstand liegt nur in diesem Browser. Zur Sicherheit ab und zu sichern (z. B. vor einem Browser-Update oder Laptop-Wechsel).</p>
   <div class="row"><button class="btn" data-act="backup">Spielstand sichern</button><label class="btn" for="restore">Wiederherstellen</label><input type="file" id="restore" accept=".json,application/json" class="sr"></div>
   ${confirm ? `<p><b>Wirklich alles löschen? XP, Sterne, Erfolge und Fehlerliste sind dann weg.</b></p><div class="row"><button class="btn red" data-act="reset2">Ja, alles löschen</button><button class="btn" data-act="parents">Abbrechen</button></div>` : `<div class="row"><button class="btn" data-act="reset">Spielstand zurücksetzen</button></div>`}</section>`);
  document.getElementById('restore').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const s = importBackup(await f.text()); S = s; save(); toast('Spielstand wiederhergestellt.'); home(); } catch (err) { toast(err.message || 'Datei nicht lesbar.'); }
  });
  G = { mode: 'parents' };
}
export function buildReport(state = S) {
  const name = id => { const pk = packById(id.split('/')[0]); return pk ? pk.skillName(id.split('/')[1]) : id; };
  const since = Date.now() - 21 * 86400000;
  return {
    app: 'lernwelt', kind: 'bericht', version: 1, erstellt: new Date().toISOString(),
    kind_name: state.profile.name, welt: state.profile.setting, held: state.profile.heroName, interview: state.profile.interview,
    gesamt: { xp: state.xp, treffer: state.hits, minuten: Math.round(state.playMs / 60000), maxCombo: state.maxCombo, tagesquests: state.questCount || 0 },
    tage: Object.fromEntries(Object.entries(state.days).filter(([d]) => P.daysUntil(d) >= -21).map(([d, v]) => [d, { minuten: Math.round(v.ms / 60000), aufgaben: v.n, richtig: v.r, runden: v.quest }])),
    themen: Object.entries(state.skills).map(([id, k]) => ({ id, name: name(id), richtig: k.r, falsch: k.w, quote: P.accuracy(k), stufe: k.tier, gemeistert: k.mastered, faellig: k.card ? new Date(k.card.due).toISOString().slice(0, 10) : null })),
    fehler: state.err.filter(e => e.d >= since).map(e => ({ wann: new Date(e.d).toISOString(), thema: e.sk, aufgabe: e.q, antwort: e.a, richtig: e.c, art: e.cat, seed: e.seed, gen: e.gen })),
    gemeldet: state.reported,
    pakete: Object.fromEntries(Object.entries(state.packs).map(([id, p]) => [id, { level: p.lv, boss: p.boss }])),
    erfolge: Object.keys(state.ach),
  };
}

/* ================= Aufgabe melden ================= */
function reportTask(confirmed) {
  if (!G || !G.cur) return;
  if (!confirmed) {
    document.getElementById('fb').innerHTML = `<div class="fb tip"><h3>Stimmt mit der Aufgabe etwas nicht?</h3><p>Dann melde sie. Sie zählt nicht als Fehler, wird aussortiert und repariert.</p><div class="row"><button class="btn red" data-act="report2">Ja, melden</button><button class="btn" data-act="reportno">Doch nicht</button></div></div>`; return;
  }
  const t = G.cur, pack = packById(t.pack);
  S.reported.push({ d: Date.now(), sk: skillId(t), seed: t.seed, gen: t.gen, q: strip((t.prompt || '') + ' ' + (t.text || '') + ' ' + (t.fig || '')).slice(0, 300), c: strip(t.kind === 'steps' ? t.stages.map(TV.answerOfStage).join(' · ') : pack.answerText(t)).slice(0, 200) });
  // falls schon als Fehler gezählt: zurücknehmen
  const k = S.skills[skillId(t)]; if (G.firstWrong || (G.tries > 0 && k)) { if (k && k.w > 0) k.w--; const i = S.err.findIndex(e => e.uid === t.uid); if (i >= 0) S.err.splice(i, 1); }
  unlock('report'); save(); toast('Danke! Die Aufgabe ist gemeldet und zählt nicht.');
  G.total--; nextTask();
}

/* ================= Aktionen ================= */
const ACT = {
  home, map, achs, portal,
  parents: () => parents(false), reset: () => parents(true),
  reset2: () => { const keep = S.profile; S = blank(); S.profile = keep; S.ach.prolog = 1; save(); toast('Spielstand gelöscht.'); home(); },
  backup: () => { download(`spielstand-${today()}.json`, exportBackup(S)); },
  report_dl: () => { download(`bericht-${today()}.json`, JSON.stringify(buildReport(), null, 1)); toast('Bericht erzeugt. Jetzt im Claude-Projekt in den Chat ziehen.'); },
  rewelt: () => onboarding(1),
  onbpick: d => onboarding(1, d.id),
  onb2: () => { if (!G.onbSel) return; S.profile.setting = G.onbSel; applyTheme(); save(); onboarding(2); },
  onb3: () => { const v = document.getElementById('hn').value.trim(); S.profile.heroName = v || S.profile.name; save(); if (S.profile.interview) home(); else onboarding(3); },
  fav: d => { G.fav = d.v; app.querySelectorAll('#fav button').forEach(b => b.classList.toggle('on', b.dataset.v === d.v)); },
  onbdone: () => { S.profile.interview = { lieblingsfach: G.fav, nervt: document.getElementById('q2').value.trim(), ziel: document.getElementById('q3').value.trim(), am: today() }; save(); home(); },
  onbskip: () => { S.profile.interview = { uebersprungen: true, am: today() }; save(); home(); },
  prologok: () => { S.ach.prolog = Date.now(); save(); home(); },
  isle: d => isle(d.s), sealed: () => toast('Diese Insel ist noch versiegelt. Sie öffnet sich, sobald es Stoff dafür gibt.'),
  pack: d => packView(d.p), packintro: d => { P.packState(S, d.p).introSeen = 1; save(); packView(d.p); },
  sheet: d => sheet(d.p),
  lvl: d => openLevel(d.p, +d.s, +d.l),
  go: d => { const p = packById(d.p), si = +d.s, li = +d.l, s = p.sections[si]; startPlay('level', buildFromMix(p, s.lv[li].mix, NPL, true), { pid: d.p, si, li, title: `${si + 1}.${li + 1} ${s.lv[li].name}`, attack: s.attack, quest: d.q || null }); },
  boss: d => openBoss(d.p),
  gob: d => { const p = packById(d.p); const tasks = p.boss.tasks.map(b => mk(p, b[0], b[1], b[2], b[3])); startPlay('boss', tasks, { pid: d.p, title: p.boss.name, hearts: P.hearts(S, p), deadline: Date.now() + p.boss.minutes * 60000, quest: d.q || null }); },
  weak: d => { const ids = P.weakSkills(S, d.p ? [d.p] : null).slice(0, 4); if (!ids.length) return toast('Gerade keine Schwachstellen. Stark!'); startPlay('weak', buildFromSkills(ids, 8), { title: 'Schwachstellen-Training', attack: 'Konter' }); },
  quest: d => {
    const plan = questPlan(); const r = plan.rounds.find(x => x.id === d.id); if (!r) return home();
    const attack = 'Spezialattacke';
    if (r.level) { const [pid, si, li] = r.level; const nx = P.nextLevel(S, packById(pid)); return nx ? openLevel(pid, nx.si, nx.li, r.id) : openLevel(pid, si, li, r.id); }
    if (r.boss) return openBoss(r.boss, r.id);
    let tasks;
    if (r.skills) { const live = r.id === 'weak' ? P.weakSkills(S) : r.skills; tasks = buildFromSkills(live.length ? live : r.skills, r.n); }
    else if (r.care) tasks = careTasks(PACKS.map(p => p.id), r.n);
    else tasks = examTasks(r.examMix, r.n);
    startPlay(r.id === 'weak' ? 'weak' : 'quest', tasks, { title: r.name, attack, quest: r.id });
  },
  blitz: blitzStart,
  blitzgo: () => { const tasks = G.blitzTasks; startPlay('blitz', tasks, { title: 'Elfmeter-Blitz', goals: 0, end: Date.now() + 60000 }); },
  blitznext: () => { G.end += Date.now() - G.paused; nextTask(); },
  next: () => { nextTask(); },
  nextstage: () => { G.stagePending = false; G.done = false; G.st.stage++; G.tries = 0; rerenderBody(); },
  check: () => check(),
  quit: () => { if (G && G.t0) { const ms = Date.now() - G.t0; S.playMs += ms; dayRec().ms += ms; } P.closeDay(S); save(); home(); },
  opt: d => check(+d.i),
  say: () => { if (!speak(G.cur.say)) ACT.sayshow(); },
  sayshow: () => { document.getElementById('saytxt').textContent = '„' + G.cur.say + '“'; },
  report: () => reportTask(false), report2: () => reportTask(true), reportno: () => { document.getElementById('fb').innerHTML = ''; },
  title: d => { S.profile.title = S.profile.title === d.t ? '' : d.t; save(); achs(); },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) {
    const act = b.dataset.act;
    if (G && G.cur && !G.done && TV.interact(app, G.cur, G.st, act, b.dataset)) { resetCtrl(); return; }
    const f = ACT[act]; if (f) { e.preventDefault(); f(b.dataset); }
    return;
  }
  const ln = e.target.closest('#line');
  if (ln && G && G.cur && !G.done && !ln.dataset.locked) { TV.linePick(app, G.cur, G.st, e.clientX); resetCtrl(); }
});
document.addEventListener('input', e => { if (e.target.classList.contains('inp')) { e.target.classList.remove('bad', 'good'); resetCtrl(); } });
function resetCtrl() { if (G && G.ctrl) { G.ctrl = false; const c = document.getElementById('ctrl'); if (c) c.innerHTML = ''; } }
document.addEventListener('keydown', e => {
  if (!G) return;
  if (G.cur && !G.done && G.cur.kind === 'line' && document.activeElement?.id === 'line' && TV.lineKey(app, G.cur, G.st, e.key, e.shiftKey)) { e.preventDefault(); resetCtrl(); return; }
  if (e.key === 'Enter') {
    if (e.target.tagName === 'BUTTON' && !e.target.closest('.task')) return; // Fokus auf Knopf: Browser klickt selbst
    if (G.mode === 'gate' || G.mode === 'pgate') return;
    if (G.enter) { e.preventDefault(); G.enter(); return; }
    if (G.mode === 'end') { const b = app.querySelector('.btn.red'); if (b) { e.preventDefault(); b.click(); } return; }
    if (G.cur) {
      e.preventDefault();
      if (G.stagePending) return ACT.nextstage();
      if (G.done) { if (G.mode === 'blitz') return ACT.blitznext(); return ACT.next(); }
      if (G.cur.kind === 'choice' && G.mode !== 'boss') return;
      check();
    }
    return;
  }
  if (G.cur && !G.done && G.cur.kind === 'choice' && /^[1-9]$/.test(e.key) && e.target.tagName !== 'INPUT') {
    const i = +e.key - 1; if (i < G.cur.opts.length) { const b = app.querySelector(`.opt[data-i="${i}"]`); if (b && !b.classList.contains('no')) check(i); }
  }
});
setInterval(() => {
  const t = document.getElementById('tm');
  if (G && G.mode === 'blitz' && G.cur && !G.done && Date.now() > G.end) return blitzEnd();
  if (G && G.mode === 'blitz' && t) { t.textContent = mmss(G.end - Date.now()); return; }
  if (G && G.mode === 'boss' && t) { t.textContent = mmss(G.deadline - Date.now()); if (Date.now() > G.deadline && !G.over) { G.over = 1; toast('Die Zeit ist um!'); endBoss(); } return; }
  if (t && G && G.t0) t.textContent = mmss(Date.now() - G.t0);
}, 1000);

// Testzugang für das Prüfsystem (nur wenn im Browser ausdrücklich eingeschaltet)
if (store.getItem('lernwelt_test') === '1') window.__LW = {
  get S() { return S; }, get G() { return G; }, PACKS, buildReport, save, home,
  answerText: t => packById(t.pack).answerText(t),
  testPlay: specs => startPlay('quest', specs.map(([pid, g, sys, tier, key]) => mk(packById(pid), g, sys, tier, key)), { title: 'Prüflauf' }),
  unlockParents: () => { parentOK = true; },
};

function start() {
  if (!gateOpen()) return gate();
  applyTheme();
  if (!S.profile.setting) return onboarding(1);
  if (!S.profile.interview) return onboarding(3);
  home();
}
start();
