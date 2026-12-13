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
import * as RAID from './world/raid.js';
import * as NEON from './world/neon.js';
import * as VS from './vocab/screens.js';

// Türsperre (kein Tresor: der Code ist öffentlich). Passwort und Eltern-PIN nur als Prüfsumme.
const GATE_HASH = 'b8f72db6f13aed7cad8ae3342e3230cf91f353ada7e482776e61229c3066588a';
const PIN_HASH = 'b6f6b6715fae0829382e6f3bef5fffcf0e7e87bb2136e511774768204b1d120b';
const GATE_KEY = 'lernwelt_tuer';
const NPL = 7;           // Aufgaben pro Level
const HYPE = ['TREFFER!', 'VOLLTREFFER!', 'STARK!', 'SAUBER!', 'KRITISCHER TREFFER!', 'PERFEKT!', 'GENAU SO!'];
// Lob für das Vorgehen, nicht für „Talent“ (wirkt nachweislich besser auf Ausdauer und Mut zu Schwerem)
const PRAISE = ['Sauber gerechnet.', 'Genau gelesen, genau gelöst.', 'Konzentriert geblieben, das zahlt sich aus.', 'Schritt für Schritt, so wird’s gemacht.', 'Einheit beachtet, Zahl richtig.', 'Ruhig geblieben und getroffen.'];

const store = window.localStorage;
let S = load(store);
let G = null;            // laufendes Spiel
let parentOK = false;
const app = document.getElementById('app');
const save = () => saveRaw(store, S);
const packById = id => PACKS.find(p => p.id === id) || (id === RAID.RAID_PACK.id ? RAID.RAID_PACK : undefined);
const EX = () => P.allExams(S, EXAMS);
const SET = () => SETTINGS[S.profile.setting] || SETTINGS.klingen;
const tpl = s => String(s).replace(/\{mentor\}/g, esc(SET().mentor)).replace(/\{hero\}/g, esc(S.profile.heroName || S.profile.name));
const today = () => dayKey();
const dayRec = () => S.days[today()] || (S.days[today()] = { ms: 0, n: 0, r: 0, quest: [] });

function applyTheme() { const r = document.documentElement; r.style.setProperty('--acc', SET().accent); r.dataset.world = S.profile.setting || ''; }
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
  // Neuer Stoff (Paket oder Termin) seit dem Erstellen der Tagesquest: neu planen, Erledigtes bleibt abgehakt
  const cv = PACKS.map(p => p.id).join() + '|' + EX().map(e => e.id).join();
  if (d.plan && d.plan.cv !== cv) d.plan = null;
  if (!d.plan) { d.plan = P.buildQuest(S, PACKS, EX()); d.plan.cv = cv; d.plan.exam = d.plan.exam && { date: d.plan.exam.date, title: d.plan.exam.title, packs: d.plan.exam.packs }; save(); }
  // Vokabeln kommen zuerst (Tagesroutine: erst Englisch/Latein auffrischen, dann der Rest). Sie laden erst nach dem Entschlüsseln.
  if (VS.ready() && !d.plan.vok) { const vr = VS.questRounds(); d.plan.vok = 1; if (vr.length) { d.plan.rounds = vr.concat(d.plan.rounds); d.plan.minutes = (d.plan.minutes || 0) + vr.length * 7; } save(); }
  return d.plan;
}
function home() {
  G = null; applyTheme();
  const set = SET(), rk = rankOf(S.profile.setting, S.xp, S.profile.rankFloor);
  const pct = rk.to ? Math.max(0, Math.min(100, Math.round((S.xp - rk.from) / (rk.to - rk.from) * 100))) : 100;
  const plan = questPlan(), d = dayRec();
  const done = new Set(d.quest);
  const nDone = plan.rounds.filter(r => done.has(r.id)).length;
  const exam = P.nextExam(EX());
  const dl = exam ? P.daysUntil(exam.date) : null;
  const mastered = Object.values(S.skills).filter(k => k.mastered).length, seen = Object.keys(S.skills).length;
  const blitzOn = Object.values(S.packs).some(p => Object.values(p.lv).filter(x => x.done).length >= 2);
  const gear = GEAR_BY_RANK.slice(0, rk.i + 1).map(g => g[0]);
  const prolog = !S.ach.prolog ? `<section class="pn story">${NEON.art('vex')}<button class="btn skip" data-act="prologok">Überspringen</button><p class="who">Prolog</p><p>${esc(set.prolog)}</p><p class="mut">So läuft’s: Bei einem Fehler bekommst du erst einen Tipp. Klappt es dann noch nicht, siehst du den Lösungsweg, und eine ähnliche Aufgabe kommt ein paar Aufgaben später nochmal. Enter prüft, Antippen reicht überall.</p><div class="row"><button class="btn red" data-act="prologok">Verstanden</button></div></section>` : '';
  const countdown = exam && dl <= 21 ? `<section class="countdown"><span class="big dg">${dl}</span><div style="flex:1"><b>${dl === 0 ? 'Heute' : dl === 1 ? 'Morgen' : 'Tage bis'}: ${esc(exam.title)}</b><br><span>Phase „${esc(P.examPhase(dl).name)}“: ca. ${P.examPhase(dl).min} Minuten am Tag. ${dl <= 7 ? 'Die Tagesquest ist auf die Arbeit ausgerichtet.' : ''}</span></div><button class="btn red" data-act="training">Lernplan</button></section>` : '';
  const nn = NEON.isNeon();
  const menu = `${VS.ready() ? '<button class="btn" data-act="vhub">Vokabeln</button>' : ''}
   <button class="btn" data-act="map">${nn ? 'Stadtplan' : 'Weltkarte'}</button>
   <button class="btn" data-act="training">${nn ? 'Arbeiten' : 'Arbeiten und Tests'}</button>
   ${blitzOn ? `<button class="btn" data-act="blitz">${nn ? 'Elfmeter-Blitz' : 'Minispiel: Elfmeter-Blitz'}</button>` : ''}
   <button class="btn" data-act="achs">${nn ? 'Erfolge' : 'Erfolge und Ausrüstung'}</button>
   <button class="btn" data-act="portal">${nn ? 'Portal' : 'Portal-Halle'}</button>
   <button class="btn" data-act="parents">Eltern-Ecke</button>`;
  if (nn) {
    view(NEON.home({ prolog, countdown: countdown + VS.homePanel(), menu, setName: set.name, title: S.profile.title, name: S.profile.heroName || S.profile.name, rank: rk, pct, xp: S.xp,
      mastery: seen ? `${mastered} von ${seen} Themen gemeistert` : '', rounds: plan.rounds, done, nDone, minutes: plan.minutes,
      nextIdx: plan.rounds.findIndex(x => !done.has(x.id)), allDone: nDone === plan.rounds.length }));
    G = { mode: 'home' }; return;
  }
  view(`<section class="pn hero"><div class="ht"><h1>${esc(S.profile.heroName || S.profile.name)}</h1><p class="sub">${esc(set.name)}${S.profile.title ? ' · ' + esc(S.profile.title) : ''}</p><p class="mut">${esc(rk.name)} · ${S.xp} XP${rk.next ? ` · noch ${Math.max(0, rk.to - S.xp)} XP bis „${esc(rk.next)}“` : ''}${seen ? ` · ${mastered} von ${seen} Themen gemeistert` : ''}</p><div class="bar" role="progressbar" aria-label="Fortschritt zum nächsten Rang" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><div class="titles" aria-label="Ausrüstung">${gear.map(g => `<span class="pill">${esc(g)}</span>`).join('')}</div></div>${heroSVG()}</section>
  ${prolog}
  ${countdown}
  <section class="pn"><div class="row" style="margin:0 0 12px"><h2 style="flex:1">Tagesquest</h2><span class="chip">${nDone}/${plan.rounds.length} Runden · ca. ${plan.minutes} min</span></div>
  <div class="quest">${plan.rounds.map((r, i) => `<div class="qr${done.has(r.id) ? ' done' : ''}"><span class="qn">${done.has(r.id) ? '✓' : i + 1}</span><div><b>${esc(r.name)}</b><span>${esc(r.desc)}</span></div><button class="btn${!done.has(r.id) && i === plan.rounds.findIndex(x => !done.has(x.id)) ? ' red' : ''}" data-act="quest" data-id="${r.id}">${done.has(r.id) ? 'Nochmal' : 'Los'}</button></div>`).join('')}</div>
  ${nDone === plan.rounds.length ? '<p><b>Tagesquest geschafft!</b> Alles Weitere ist Bonus.</p>' : ''}</section>
  ${VS.homePanel()}
  <div class="acts">
   ${menu}</div>`);
  G = { mode: 'home' };
}

/* ================= Arbeiten und Tests ================= */
const fmtDate = d => { const [y, m, t] = d.split('-').map(Number); return new Date(y, m - 1, t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }); };
function examCard(e) {
  const pl = P.examPlan(S, PACKS, e), dl = pl.dLeft, ph = pl.phase;
  const ask = G && G.delAsk === e.id;
  const prog = pl.progress;
  return `<section class="pn exam" data-exam="${esc(e.id)}"><div class="row" style="margin:0 0 8px"><h3 style="flex:1">${esc(e.title)}</h3><span class="chip">${dl === 0 ? 'heute' : dl === 1 ? 'morgen' : 'in ' + dl + ' Tagen'} · ${fmtDate(e.date)}</span></div>
  <p><span class="tag">${esc(ph.name)}</span> <b>ca. ${ph.min} Minuten am Tag.</b> ${esc(ph.tip)}</p>
  ${pl.crash ? '<p class="warn">Knapp! Es ist nicht mehr genug Zeit für alle Lektionen. Der Plan nimmt nur die Grundlagen und lässt die Knobelstufe weg. Lieber zwei kurze Blöcke am Tag als einen langen.</p>' : pl.tight ? '<p class="warn">Viel Stoff für die Zeit bis dahin: Plant zwei Lernblöcke am Tag ein (z. B. nachmittags und abends je 20 Minuten).</p>' : ''}
  ${!pl.hasStuff ? '<p class="warn">Für dieses Thema ist noch kein Stoff in der App. Schickt Claude Fotos vom Material (mit Termin und Schwerpunkten), dann kommt ein passendes Kapitel dazu. Der Countdown läuft trotzdem.</p>' : ''}
  <h4>Heute dran (${pl.today.minutes} Min.)</h4><ol class="todo">${pl.today.items.map((it, k) => `<li><span>${esc(it.label)}</span>${['none', 'rest'].includes(it.type) ? '' : `<button class="btn${k === 0 ? ' red' : ''}" data-act="examgo" data-e="${esc(e.id)}" data-k="${k}">Los</button>`}</li>`).join('')}</ol>
  ${pl.hasStuff ? `<details><summary>Lernpfad: ${prog.done} von ${prog.total} Lektionen</summary><ol class="path">${pl.path.map(x => `<li class="${x.done ? 'ok' : ''}">${x.done ? '✓ ' : ''}${esc(x.name)}${x.optional ? ' <span class="mut">(freiwillig, ist eine Stärke)</span>' : ''}</li>`).join('')}<li>Gemischtes Training (wie in der Arbeit)</li><li>Probe-Arbeit mit Kontroll-Blick</li><li>Fehler aus der Probe nachholen</li></ol></details>` : ''}
  <details><summary>Plan bis zur Arbeit</summary><table class="lst plan"><tbody>${pl.days.map(d => `<tr><td><b>${d.dLeft === 0 ? 'Arbeit' : fmtDate(d.date)}</b><br><span class="mut">${d.minutes} Min.</span></td><td>${d.items.map(i => esc(i.label)).join('<br>')}</td></tr>`).join('')}</tbody></table>${dl > 21 ? '<p class="mut">Weiter als drei Wochen im Voraus zeigt der Plan nur die nächsten 21 Tage. Er rechnet sich jeden Tag neu.</p>' : '<p class="mut">Der Plan rechnet sich jeden Tag neu. Wenn ein Tag ausfällt, verteilt er den Rest.</p>'}</details>
  ${e.src === 'eigen' ? (ask ? `<div class="row"><b>Wirklich löschen?</b><button class="btn red" data-act="examdel2" data-e="${esc(e.id)}">Ja, löschen</button><button class="btn" data-act="training">Nein</button></div>` : `<div class="row"><button class="linkbtn" data-act="examdel" data-e="${esc(e.id)}">Termin löschen</button></div>`) : ''}</section>`;
}
function training() {
  const ups = P.upcomingExams(S, EXAMS);
  const past = EX().filter(e => P.daysUntil(e.date) < 0 && P.daysUntil(e.date) >= -30);
  view(top('Arbeiten und Tests') + (ups.length ? ups.map(examCard).join('') : `<section class="pn story"><p class="who">Kein Termin eingetragen</p><p>Steht eine Arbeit oder ein Test an? Trag den Termin ein, dann plant die App rückwärts bis dahin: was an welchem Tag dran ist und wie lange.</p></section>`) +
    `<div class="row"><button class="btn${ups.length ? '' : ' red'}" data-act="examnew">Arbeit oder Test eintragen</button><button class="btn" data-act="freetrain">Freies Training: alles gemischt</button></div>
    <section class="pn"><h3>So bereitest du dich am besten vor</h3><ul class="tips"><li><b>Verteilt statt gepaukt:</b> Fünf Tage mit je 30 Minuten bringen viel mehr als ein Abend mit drei Stunden.</li><li><b>Abrufen statt Lesen:</b> Aufgaben lösen trainiert genau das, was in der Arbeit verlangt wird. Nochmal durchlesen fühlt sich gut an, bringt aber wenig.</li><li><b>Gemischt üben:</b> In der Arbeit kommen die Themen durcheinander. Deshalb ab einer Woche vorher gemischt trainieren.</li><li><b>Probe-Arbeit:</b> Mit Zeitlimit und Kontroll-Blick, so wie echt. Danach die Fehler gezielt nachholen.</li><li><b>Schlaf:</b> Am Vorabend nichts Neues mehr. Im Schlaf festigt sich, was du geübt hast.</li></ul></section>` +
    (past.length ? `<section class="pn"><h3>Vorbei</h3><ul>${past.map(e => `<li>${esc(e.title)} <span class="mut">(${fmtDate(e.date)})</span>${S.grades?.[e.id] ? ' · Note ' + esc(S.grades[e.id]) : ''}</li>`).join('')}</ul><p class="mut">Die Note können Eltern in der Eltern-Ecke eintragen. Sie hilft, die Noten-Prognose genauer zu machen.</p></section>` : ''));
  G = { mode: 'training' };
}
let EF = null;   // Formular „Arbeit eintragen“
function examForm() {
  if (!EF) EF = { kind: 'arbeit', subject: 'mathe', date: '', title: '', secs: {} };
  const packs = PACKS.filter(p => p.subject === EF.subject);
  for (const p of packs) if (!EF.secs[p.id]) EF.secs[p.id] = p.sections.map(s => s.id);
  const btn = (k, v, lab) => `<button class="${EF[k] === v ? 'on' : ''}" data-act="ef" data-k="${k}" data-v="${v}">${lab}</button>`;
  view(top('Arbeit oder Test eintragen', 'training') + `<section class="pn form">
  <p><b>Was steht an?</b></p><div class="titles">${btn('kind', 'arbeit', 'Klassenarbeit')}${btn('kind', 'test', 'Test')}</div>
  <p><b>Fach</b></p><div class="titles">${SUBJECTS.map(sub => btn('subject', sub, SUBJECT_NAMES[sub])).join('')}</div>
  <p><b>Wann?</b></p><input class="field" type="date" id="efdate" min="${today()}" value="${esc(EF.date)}" aria-label="Datum">
  <p><b>Welche Themen kommen dran?</b></p>${packs.length ? packs.map(p => `<p class="mut">${esc(p.title)}</p><div class="titles">${p.sections.map(sc => `<button class="${EF.secs[p.id].includes(sc.id) ? 'on' : ''}" data-act="efsec" data-p="${p.id}" data-s="${sc.id}">${esc(sc.name)} <small>${esc(sc.sub)}</small></button>`).join('')}</div>`).join('') : '<p class="warn">Für dieses Fach gibt es noch keinen Stoff in der App. Trag den Termin trotzdem ein: Der Countdown läuft, und Claude baut das passende Kapitel, sobald ihr Fotos vom Material schickt.</p>'}
  <p><b>Name (freiwillig)</b></p><input class="field" id="eftitle" maxlength="60" placeholder="${esc(examDefaultTitle())}" value="${esc(EF.title)}" aria-label="Name der Arbeit">
  <p class="mut">Eltern können in der Eltern-Ecke zu jedem Thema Stärken und Schwächen eintragen. Dann übt die App gezielter.</p>
  <div class="row"><button class="btn red" data-act="efsave">Speichern und Plan zeigen</button><button class="btn" data-act="training">Abbrechen</button></div></section>`);
  G = { mode: 'examform' };
}
function efRead() { const d = document.getElementById('efdate'), t = document.getElementById('eftitle'); if (d) EF.date = d.value; if (t) EF.title = t.value.trim(); }
function examDefaultTitle() {
  const packs = PACKS.filter(p => p.subject === EF.subject);
  const parts = packs.map(p => { const sel = EF.secs[p.id] || []; if (!sel.length) return null; return sel.length === p.sections.length ? p.short : p.sections.filter(sc => sel.includes(sc.id) && sc.id !== 'mix').map(sc => sc.topic || sc.name).join(', ') || p.short; }).filter(Boolean);
  return `${SUBJECT_NAMES[EF.subject]}-${EF.kind === 'test' ? 'Test' : 'Arbeit'}${parts.length ? ': ' + parts.join(' · ') : ''}`;
}
function examSave() {
  efRead();
  if (!/^\d{4}-\d\d-\d\d$/.test(EF.date)) { toast('Bitte ein Datum auswählen.'); return; }
  if (P.daysUntil(EF.date) < 0) { toast('Das Datum liegt in der Vergangenheit.'); return; }
  const packs = PACKS.filter(p => p.subject === EF.subject && (EF.secs[p.id] || []).length);
  const e = { id: 'e' + Date.now().toString(36), kind: EF.kind, subject: EF.subject, date: EF.date, title: EF.title || examDefaultTitle(), packs: packs.map(p => p.id), sections: Object.fromEntries(packs.map(p => [p.id, EF.secs[p.id].slice()])), added: today() };
  S.exams = (S.exams || []).filter(x => !(x.date === e.date && x.subject === e.subject)).concat([e]);
  dayRec().plan = null; unlock('plan'); save(); EF = null;
  toast('Eingetragen. Hier ist dein Plan bis dahin.'); training();
}
function examGo(id, k) {
  const e = EX().find(x => x.id === id); if (!e) return training();
  const it = P.examPlan(S, PACKS, e).today.items[k]; if (!it) return training();
  const meta = { quest: 'exam', attack: 'Spezialattacke' };
  if (it.type === 'lesson') return openLevel(it.pack, it.si, it.li, 'exam');
  if (it.type === 'boss') return openExamBoss(e);
  if (it.type === 'mix') return startPlay('train', examTasks(e.packs, it.n || 8, e.sections), Object.assign({ title: 'Arbeits-Training' }, meta));
  if (it.type === 'deep') return startPlay('train', examTasks([it.pack], 8, { [it.pack]: [it.sec] }), Object.assign({ title: it.label.split(' (')[0] }, meta));
  if (it.type === 'care') return startPlay('quest', careTasks(e.packs, 6), Object.assign({ title: 'Sorgfalts-Runde' }, meta));
  if (it.type === 'weak') {
    const ids = [...new Set(P.weakSkills(S, e.packs).concat(P.focusWeakSkills(S, PACKS, e.packs)))].slice(0, 4);
    if (!ids.length) return startPlay('train', examTasks(e.packs, 8, e.sections), Object.assign({ title: 'Gemischtes Training' }, meta));
    return startPlay('weak', buildFromSkills(ids, 8), Object.assign({ title: 'Schwachstellen-Training' }, meta));
  }
  if (it.type === 'warm') {
    const ids = Object.entries(S.skills).filter(([id, k]) => e.packs.includes(id.split('/')[0]) && P.accuracy(k) >= 0.8).map(([id]) => id).filter(id => !/steps/.test(id));
    const tasks = ids.length ? rshuf(ids).slice(0, 5).map(id => { const { packId, g, sys } = P.splitSkill(id); return mk(packById(packId), g, sys, 1); }) : examTasks(e.packs, 5, e.sections);
    return startPlay('quest', tasks, Object.assign({ title: 'Aufwärmen' }, meta));
  }
  training();
}
function openExamBoss(e, q) {
  const p = packById(e.packs[0]); const h = Math.max(4, P.hearts(S, p));
  storyScreen('Probe-Arbeit', esc(e.title), 'So wie in der echten Arbeit: gemischte Aufgaben, Zeitlimit, jede Aufgabe nur ein Versuch, vor dem Abgeben der Kontroll-Blick.', `Start mit ${h} Herzen`, 'goexam', { e: e.id, q: q || '' }, `<p class="mut">Danach siehst du eine Noten-Prognose und was du noch üben solltest.</p>`, NEON.art('boss'));
}

/* ================= Weltkarte, Insel, Kapitel ================= */
function map() {
  const set = SET();
  if (NEON.isNeon()) return mapNeon(set);
  view(top('Weltkarte') + `<div class="isles">${SUBJECTS.map(sub => {
    const packs = PACKS.filter(p => p.subject === sub); const [nm, idea] = set.islands[sub];
    const prog = packs.map(p => P.packProgress(S, p));
    return `<button class="pn isle${packs.length ? '' : ' locked'}" style="--wc:${packs.length ? set.accent : '#555'}" data-act="${packs.length ? 'isle' : 'sealed'}" data-s="${sub}"><div class="wh"><h3>${esc(nm)}</h3><p>${SUBJECT_NAMES[sub]}</p></div><div class="ib">${packs.length ? `${packs.length} Kapitel · ${prog.reduce((a, p) => a + p.done, 0)}/${prog.reduce((a, p) => a + p.levels, 0)} Level` : '<b>Versiegelt.</b> Öffnet sich, sobald Stoff da ist.'}<p class="mut">${esc(idea)}</p></div></button>`;
  }).join('')}</div>`);
  G = { mode: 'map' };
}
function mapNeon(set) {
  const subjects = SUBJECTS.map(sub => ({ id: sub, name: set.islands[sub][0], subject: SUBJECT_NAMES[sub], open: PACKS.some(p => p.subject === sub) }));
  const open = subjects.filter(s => s.open);
  const cur = open[0];
  const exam = P.nextExam(EX()); const ex = exam ? { title: exam.title, dl: P.daysUntil(exam.date) } : null;
  let panel = '';
  if (cur) {
    const packs = PACKS.filter(p => p.subject === cur.id);
    const nx = P.nextLevelAll(S, packs);
    panel = `<p class="n-dtag">Distrikt · ${esc(cur.subject)}</p><h2>${esc(cur.name)}</h2><p>${esc(set.islands[cur.id][1])}</p>
    ${nx ? `<button class="n-dr go" data-act="lvl" data-p="${nx.pack.id}" data-s="${nx.si}" data-l="${nx.li}"><span class="n-k">${nx.si + 1}.${nx.li + 1}</span><span><b>${esc(nx.level.name)}</b><small>Nächster Run · ${esc(nx.pack.short || nx.pack.title)}</small></span><span class="n-go">LOS ▸</span></button>` : ''}
    ${packs.map(p => { const pr = P.packProgress(S, p); return `<button class="n-dr" data-act="pack" data-p="${p.id}"><span class="n-k">${pr.done}/${pr.levels}</span><span><b>${esc(p.title)}</b><small>${pr.mastered} von ${pr.skills} Themen gemeistert</small></span><span class="n-go">▸</span></button>`; }).join('')}`;
  }
  view(top('Stadtplan') + NEON.map({ subjects, current: cur && cur.id, exam: ex, panel, openCount: open.length }));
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
  catch (e) { console.error('Generator-Fehler', g, sys, tier, e); const e0 = pack.sections[0].lv[0].mix[0]; const t = pack.make(e0[0], e0[1], 1); t.pack = pack.id; return t; }
}
function buildFromMix(pack, mix, n, boostWeak) {
  const wk = new Set(P.weakSkills(S, [pack.id]));
  const pool = mix.map(m => ({ m, w: m[3] * P.focusFactor(S, pack, m) * (boostWeak && wk.has(pack.id + '/' + m[0] + ':' + m[1]) ? 3 : 1) }));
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
    if (pack.care) { const [g, sys, tier] = pack.care(); out.push(mk(pack, g, sys, tier)); continue; }
    const sys = rpick(['len', 'wt', 'time', 'eur']);
    const g = rpick(['err', 'markline', 'tf', 'odd', 'err', 'markline']);
    out.push(mk(pack, g, g === 'tf' ? 'mix' : sys, 2));
  }
  return out;
}
// Gemischtes Arbeits-Training: nur Abschnitte der Arbeit, Schwächen (Daten oder Eltern) öfter, Stärken seltener
function examTasks(packIds, n, secs) {
  const wk = new Set(P.weakSkills(S, packIds));
  const pool = new Map();
  for (const pid of packIds) {
    const p = packById(pid); if (!p) continue;
    const sel = secs && secs[pid] && secs[pid].length ? secs[pid] : null;
    for (const e of P.sectionEntries(p, sel)) {
      const key = pid + '/' + e[0] + ':' + e[1] + ':' + (e[4] || '');
      const id = pid + '/' + e[0] + ':' + e[1];
      const w = P.focusFactor(S, p, e) * (wk.has(id) ? 2 : 1) * (S.skills[id]?.mastered ? 0.6 : 1);
      const x = pool.get(key); if (!x || x.w < w) pool.set(key, { p, e, id, w });
    }
  }
  const all = [...pool.values()]; if (!all.length) return [];
  const out = []; const used = new Set();
  while (out.length < n) {
    const cand = all.filter(x => !used.has(x.id) || used.size >= all.length);
    const tot = cand.reduce((a, x) => a + x.w, 0); let r = Math.random() * tot; let ch = cand[0];
    for (const x of cand) { r -= x.w; if (r <= 0) { ch = x; break; } }
    used.add(ch.id);
    const k = S.skills[ch.id]; const tier = Math.min(3, k ? k.tier : Math.max(1, Math.min(2, ch.e[2])));
    out.push(mk(ch.p, ch.e[0], ch.e[1], tier, ch.e[4]));
  }
  return rshuf(out);
}
// Probe-Arbeit zu einer Arbeit: Boss-Aufgaben der Abschnitte der Arbeit, aufgefüllt mit gemischten Aufgaben
function examBossTasks(exam) {
  const out = [];
  for (const pid of exam.packs || []) {
    const p = packById(pid); if (!p) continue;
    const secs = P.examSections(exam, p);
    const ok = new Set(P.sectionEntries(p, secs).map(e => e[0] + ':' + e[1]));
    for (const b of p.boss.tasks) if (ok.has(b[0] + ':' + b[1])) out.push(mk(p, b[0], b[1], b[2], b[3]));
  }
  if (out.length < 10) out.push(...examTasks(exam.packs || [], 10 - out.length, exam.sections));
  return out.slice(0, 14);
}
// Lösungsbeispiel vor neuen Themen (wer etwas zum ersten Mal sieht, lernt am besten an einem vorgerechneten Beispiel)
function withExamples(tasks) {
  const seen = new Set(); const out = [];
  for (const t of tasks) {
    const id = skillId(t);
    if (!seen.has(id) && !S.skills[id]) {
      seen.add(id);
      const pack = packById(t.pack); const [g, sys, tier, key] = t.gen;
      const ex = mk(pack, g, sys, Math.min(tier, 2), key); ex.example = true; out.push(ex);
    }
    seen.add(id); out.push(t);
  }
  return out;
}
function solutionOf(t) {
  if (t.kind === 'steps') return { ans: t.stages.map(TV.answerOfStage).join(' · '), steps: t.stages.flatMap((s, k) => [`<b>Schritt ${k + 1}:</b> ${s.q} ` + s.steps.join(' ')]) };
  return { ans: packById(t.pack).answerText(t), steps: t.steps || [] };
}

/* ================= Spielablauf ================= */
function storyScreen(who, h, txt, btn, act, data = {}, extra = '', art = '') {
  const btns = `<div class="row"><button class="btn red" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${btn} <small>Enter</small></button><button class="btn" data-act="map">Zur Karte</button></div>`;
  view(`<section class="pn story">${art}${txt ? `<button class="btn skip" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>Überspringen</button>` : ''}<p class="who">${who}</p><h2>${h}</h2>${txt ? `<p>${txt}</p>` : ''}${extra}${btns}</section>`);
  G = { mode: 'story', enter: () => ACT[act](data) };
  app.querySelector('.btn.red').focus();
}
function openLevel(pid, si, li, fromQuest) {
  const p = packById(pid), s = p.sections[si], l = s.lv[li];
  storyScreen(`${esc(s.name)} · Level ${si + 1}.${li + 1}`, esc(l.name), (li === 0 ? tpl(esc(s.story)) + '</p><p>' : '') + tpl(esc(l.story)), 'Los geht’s', 'go', { p: pid, s: si, l: li, q: fromQuest || '' }, `<p class="mut">${NPL} Aufgaben · Spezialattacke bei Combo ×5: ${esc(s.attack)}</p>`, NEON.art('vex'));
}
function startPlay(mode, tasks, meta) {
  if (mode === 'level' || mode === 'train') tasks = withExamples(tasks);
  G = Object.assign({ mode, queue: tasks, total: tasks.length, exN: tasks.filter(t => t.example).length, comebacks: 0, masteredNow: [], tierUp: [], t0: Date.now(), combo: 0, right: 0, firstRight: 0, wrongTasks: 0, xpGain: 0, newAch: [], hearts: 0, bossHP: 100, failed: new Set(), wrongList: [], careChecks: 0 }, meta);
  nextTask();
}
function nextTask() {
  if (G.mode === 'boss' && (G.hearts <= 0 || Date.now() > G.deadline)) return endBoss();
  if (!G.queue.length) return G.mode === 'boss' ? endBoss() : endRound();
  G.cur = G.queue.shift(); G.tries = 0; G.done = false; G.st = TV.newTaskState(G.cur); G.ctrl = false; G.taskT0 = Date.now(); G.firstWrong = null;
  if (G.cur.example) return renderExample();
  renderTask();
}
function hud() {
  const done = G.total - G.queue.length - 1; const pct = Math.round(Math.max(0, done) / G.total * 100);
  if (G.mode === 'raid') { const r = G.rs, h = G.party[G.hero]; return `<div class="hud raidhud"><span class="lt">${esc(RAID.RAID_BOSS.name)}</span><div class="bhp" aria-label="Lebensbalken des Kolosses"><i style="width:${Math.round(r.hp / r.maxHp * 100)}%"></i></div><span class="hearts" aria-label="Team-Herzen">${HEART.repeat(r.hearts)}</span>${r.shield ? `<span class="chip">⛨ ×${r.shield}</span>` : ''}<span class="chip">${RAID.CLASSES[h.cls].icon} ${esc(h.name)}</span><button class="chip" data-act="quit">Abbrechen</button></div>`; }
  if (G.mode === 'boss') return `<div class="hud" style="background:#111;color:#fff;padding:10px 14px;border:3px solid #111"><span class="lt">${esc(G.title)}</span><div class="bhp" aria-label="Lebensbalken des Bosses"><i style="width:${Math.max(0, G.bossHP)}%"></i></div><span class="hearts">${HEART.repeat(Math.max(0, G.hearts))}</span><span class="chip" style="color:var(--ink)" id="tm">${mmss(G.deadline - Date.now())}</span><span class="chip" style="color:var(--ink)">Aufgabe ${G.total - G.queue.length}/${G.total}</span><button class="chip" style="color:var(--ink)" data-act="quit">Abbrechen</button></div>`;
  return `<div class="hud"><span class="lt">${esc(G.title)}</span><div class="prog"><div class="bar"><i style="width:${pct}%"></i></div></div>${G.combo >= 2 ? `<span class="chip combo">Combo ×${G.combo}</span>` : ''}<span class="chip" id="tm">${mmss(Date.now() - G.t0)}</span><span class="chip">+${G.xpGain} XP</span><button class="chip" data-act="quit">Abbrechen</button></div>`;
}
function renderTask() {
  const t = G.cur, boss = G.mode === 'boss';
  const side = NEON.side(boss ? 'boss' : 'fokus');
  view(hud() + `${side ? '<div class="n-field">' : ''}<article class="pn task${boss ? ' boss' : ''}"><p class="prm">${t.retry ? '<span class="chip combo">Nochmal, mit neuen Zahlen!</span> ' : ''}${t.prompt}</p>${t.text ? `<p class="stxt">${t.text}</p>` : ''}${t.fig || ''}${TV.renderBody(t, G.st, boss)}<div id="ctrl"></div><div id="fb" aria-live="polite"></div>${G.mode !== 'blitz' && G.mode !== 'raid' ? `<div class="taskbar"><button class="linkbtn" data-act="report">⚑ Aufgabe melden</button></div>` : ''}</article>${side ? side + '</div>' : ''}`);
  TV.mount(app, t, G.st);
}
function renderExample() {
  const t = G.cur, { ans, steps } = solutionOf(t); G.done = true;
  const side = NEON.side('vex');
  view(hud() + `${side ? '<div class="n-field">' : ''}<article class="pn task example"><p class="who">Lösungsbeispiel · Neues Thema</p><p class="prm">${t.prompt}</p>${t.text ? `<p class="stxt">${t.text}</p>` : ''}${t.fig || ''}
  <div class="fb sol"><h3>So geht’s</h3><ol class="steps">${steps.filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ol><p>Lösung: <span class="ansl">${ans}</span></p>${t.vis ? `<div class="vis">${t.vis}</div>` : ''}<p class="mut">Schau dir das in Ruhe an. Gleich kommt so eine Aufgabe für dich.</p><button class="btn blk" data-act="next">Verstanden, jetzt ich <small>Enter</small></button></div></article>${side ? side + '</div>' : ''}`);
  app.querySelector('[data-act="next"]').focus({ preventScroll: true });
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
    document.getElementById('ctrl').innerHTML = `<div class="ctrl"><h3>Kontroll-Blick</h3><ul>${(packById(t.pack)?.ctrl || ['Frage nochmal gelesen? Was ist gesucht?', 'Einheit und Komma richtig?', 'Passt das Ergebnis ungefähr (Überschlag)?']).map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="row"><button class="btn red" data-act="check">Ja, abgeben <small>Enter</small></button></div></div>`;
    app.querySelector('#ctrl .btn').focus({ preventScroll: true }); return;
  }
  TV.showMarks(app, t, G.st, r);
  // Schritt-Aufgabe: Stufe richtig, aber noch nicht die letzte
  if (t.kind === 'steps' && r.ok && G.st.stage < t.stages.length - 1) {
    G.st.stage++; G.stageTries = 0; rerenderBody();
    document.getElementById('fb').innerHTML = `<div class="fb ok"><p><b>Stimmt!</b> Weiter mit Schritt ${G.st.stage + 1}.</p></div>`; return;
  }
  if (G.mode === 'blitz') return blitzResult(r.ok);
  if (G.mode === 'raid') return raidResult(r);
  if (r.ok) return onRight(t, fb);
  onWrong(t, r, fb, choiceIdx);
}

function onRight(t, fb) {
  const boss = G.mode === 'boss';
  G.done = true; G.right++;
  const first = G.tries === 0;
  // XP belohnt Qualität: schwerere Stufe = mehr, Serie ohne Fehler = Bonus, zu leichte Aufgaben (Thema schon gemeistert) = weniger
  const tier = Math.max(1, Math.min(4, t.tier || 1));
  const kBefore = S.skills[skillId(t)];
  let xp = first ? 6 + 4 * tier : 5, head = rpick(HYPE), sub = '', extra = [];
  if (first) {
    G.combo++; G.firstRight++; S.maxCombo = Math.max(S.maxCombo, G.combo);
    xp += Math.min(G.combo, 5) * 2;
    if (kBefore && kBefore.mastered && tier < kBefore.tier) xp = Math.ceil(xp / 2);
    const tierWas = kBefore ? kBefore.tier : null;
    const mb = record(t, true);
    if (mb) { xp += 100; extra.push('Meisterschaft +100'); }
    if (tierWas && S.skills[skillId(t)].tier > tierWas) G.tierUp.push(skillId(t));
    const ms = Date.now() - G.taskT0;
    if (!boss && ms < tempoLimit(t)) { xp += 5; extra.push('Tempo-Bonus +5'); }
    if (t.retry) { xp += 10; G.comebacks++; unlock('comeback'); extra.push('Comeback +10'); }
    if (boss && G.ctrl) { G.careChecks++; S.careChecks = (S.careChecks || 0) + 1; if (S.careChecks >= 10) unlock('careful'); }
  } else finalizeError(true);
  S.hits++; dayRec().r++; unlock('first'); if (S.hits >= 100) unlock('hits100'); if (S.hits >= 500) unlock('hits500');
  if (G.combo >= 5) unlock('c5'); if (G.combo >= 10) unlock('c10'); if (G.combo >= 20) unlock('c20');
  if (!boss && first && G.combo > 0 && G.combo % 5 === 0) { xp += 20; head = (G.attack || 'Spezialattacke').toUpperCase() + '!'; sub = `Sorgfalts-Serie ×${G.combo} · +20 XP`; }
  if (boss) { G.bossHP -= 100 / G.total; sub = `${esc(G.title)} wankt!`; }
  G.xpGain += xp; S.xp += xp; save(); burst(head, sub); NEON.mood(boss ? 'bosshit' : G.combo >= 3 ? 'combo' : 'treffer');
  fb.innerHTML = `<div class="fb ok"><h3>${esc(head)}</h3><p>${!first ? 'Mit dem Tipp geknackt. Genau so lernt man!' : t.retry ? 'Comeback! Aus dem Fehler gelernt, diesmal sitzt es.' : rpick(PRAISE)} <b>+${xp} XP</b>${extra.length ? ' · ' + extra.join(' · ') : ''}</p><button class="btn blk" data-act="next">Weiter <small>Enter</small></button></div>`;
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
  G.combo = 0; G.tries++; NEON.mood(boss ? 'bosswin' : 'fehler');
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

// Gibt true zurück, wenn das Thema gerade gemeistert wurde
function record(t, ok) {
  if (G.mode === 'blitz' || t.pack === RAID.RAID_PACK.id) return false;
  const id = skillId(t); const before = S.skills[id]?.mastered;
  // Von den Eltern als Stärke markiert: gleich auf Stufe 2 einsteigen
  const pack = packById(t.pack); const strong = pack && pack.sections && P.sectionOfSkill(pack, t.skill).some(sid => P.focusOf(S, pack.id, sid) === 'stark');
  const k = P.recordResult(S, id, ok, Date.now(), strong ? Math.max(2, t.tier || 1) : t.tier);
  dayRec().n++;
  if (k.mastered && !before) {
    unlock('mastered'); G.masteredNow && G.masteredNow.push(id);
    const m = Object.values(S.skills).filter(x => x.mastered).length; if (m >= 5) unlock('master5'); if (m >= 15) unlock('master15');
    return true;
  }
  return false;
}
// Rückmeldung des Mentors am Rundenende: benennt, was besser geworden ist (Information statt Lob fürs Dasein)
function mentorNote(back) {
  const name = id => { const pk = packById(id.split('/')[0]); return pk && pk.skillName ? pk.skillName(id.split('/')[1]) : id; };
  const notes = [];
  if (back.masteredNow?.length) notes.push(`Gemeistert: <b>${back.masteredNow.map(name).map(esc).join(', ')}</b>. Zweimal an verschiedenen Tagen über 90 %, das sitzt jetzt richtig.`);
  if (back.tierUp?.length) notes.push(`Eine Stufe schwerer bei ${back.tierUp.map(name).map(esc).join(', ')}: Du warst zu sicher für die leichten Aufgaben.`);
  if (back.comebacks) notes.push(`${back.comebacks === 1 ? 'Einen Fehler' : back.comebacks + ' Fehler'} beim zweiten Anlauf geknackt. Genau so wächst Können: Fehler ansehen, verstehen, nochmal.`);
  if (!notes.length && back.wrongTasks === 0 && back.total - (back.exN || 0) >= 5) notes.push('Keine einzige Unsauberkeit. Deine Konzentration hat die ganze Runde gehalten.');
  return notes.length ? `<div class="mentor"><b>${esc(SET().mentor)}:</b> ${notes.join(' ')}</div>` : '';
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
  if (G.quest && G.quest !== 'exam') { const q = markQuest(G.quest); G.xpGain += q.xp; questMsg = q.msg; }
  if (G.quest === 'exam') for (const e of P.upcomingExams(S, EXAMS)) { const pr = P.examPlan(S, PACKS, e).progress; if (pr.total && pr.done === pr.total) unlock('examready'); }
  save();
  const ach = G.newAch; const wasLevel = G.mode === 'level'; const back = G;
  const nx = wasLevel ? P.nextLevel(S, packById(back.pid)) : null;
  view(`<section class="pn story">${NEON.art('face', st === 3 ? 'treffer' : 'fokus')}<p class="who">${wasLevel ? 'Level geschafft' : 'Runde beendet'}</p><h2>${esc(back.title)}</h2>${stars(st)}
  <div class="res"><div>Richtig beim ersten Versuch<b>${back.firstRight}/${back.total - (back.exN || 0)}</b></div><div>Zeit<b>${mmss(ms)}</b>${best && wasLevel ? '<span class="chip combo">neue Bestzeit</span>' : ''}</div><div>XP<b>+${back.xpGain}</b></div>${wasLevel ? `<div>Herzen für den Boss<b>${P.hearts(S, packById(back.pid))}</b></div>` : ''}</div>
  ${mentorNote(back)}${gearNew ? `<p><b>Ausrüstung erhalten: ${esc(gearNew)}!</b> Ein Splitter leuchtet wieder.</p>` : ''}${ach.length ? `<p>Neue Erfolge: <b>${ach.map(esc).join(', ')}</b></p>` : ''}${questMsg}
  <p>${st === 3 ? 'Makellos. Keine einzige Unsauberkeit.' : st === 2 ? 'Starke Runde! Die Fehler hast du direkt nachgeholt.' : 'Geschafft! Was gewackelt hat, kommt in den nächsten Tagen gezielt wieder.'}</p>
  <div class="row">${back.quest === 'exam' ? `<button class="btn red" data-act="training">Zum Lernplan <small>Enter</small></button>` : back.quest ? `<button class="btn red" data-act="home">Zur Tagesquest <small>Enter</small></button>` : nx ? `<button class="btn red" data-act="lvl" data-p="${back.pid}" data-s="${nx.si}" data-l="${nx.li}">Weiter: ${esc(nx.level.name)} <small>Enter</small></button>` : `<button class="btn red" data-act="home">Start <small>Enter</small></button>`}${wasLevel ? `<button class="btn" data-act="lvl" data-p="${back.pid}" data-s="${back.si}" data-l="${back.li}">Nochmal</button><button class="btn" data-act="pack" data-p="${back.pid}">Kapitel</button>` : ''}</div></section>`);
  G = { mode: 'end' }; app.querySelector('.btn.red').focus();
}
// Runde der Tagesquest abhaken; ist alles geschafft, gibt es den Tagesbonus
function markQuest(id) {
  const d = dayRec(); if (!d.quest.includes(id)) d.quest.push(id);
  const plan = questPlan();
  if (plan.rounds.every(r => d.quest.includes(r.id)) && !d.questDone) {
    d.questDone = 1; S.xp += 50; S.questCount = (S.questCount || 0) + 1;
    unlock('quest1'); if (S.questCount >= 5) unlock('quest5'); if (d.ms < 25 * 60000) unlock('back');
    return { xp: 50, msg: `<p><b>Tagesquest geschafft! +50 XP.</b>${d.ms < 25 * 60000 ? ' Und Zeit zurückgewonnen: Der Rest des Tages gehört dir.' : ''}</p>` };
  }
  return { xp: 0, msg: '' };
}

/* ================= Endboss ================= */
function openBoss(pid, quest) {
  const p = packById(pid), h = P.hearts(S, p);
  if (h < 3) { toast('Du brauchst mindestens 3 Herzen. Schaffe zuerst ein paar Level!'); return packView(pid); }
  storyScreen('Endboss', esc(p.boss.name), tpl(esc(p.boss.intro)), `Kämpfen mit ${h} Herzen`, 'gob', { p: pid, q: quest || '' }, `<p class="mut">Die Probe-Arbeit: ${p.boss.tasks.length} Aufgaben, ${p.boss.minutes} Minuten. Jede Aufgabe nur <b>ein</b> Versuch. Vor dem Abgeben kommt der Kontroll-Blick. Ein Fehler kostet ein Herz.</p>`, NEON.art('boss'));
}
function endBoss() {
  const ms = Date.now() - G.t0; S.playMs += ms; dayRec().ms += ms;
  const answered = G.total - G.queue.length - (G.done ? 0 : 1);
  const pct = G.right / G.total; const note = P.gradeFromPct(pct); const win = G.hearts > 0 && G.right / G.total >= 0.5;
  const ps = P.packState(S, G.pid); ps.boss.tries++;
  if (win) { ps.boss.wins++; unlock('boss'); S.xp += 100; if (note === 1) unlock('boss1'); }
  if (!ps.boss.best || note < ps.boss.best) ps.boss.best = note;
  ps.boss.hist = (ps.boss.hist || []).concat([{ d: Date.now(), note, right: G.right, total: G.total }]).slice(-20);
  if (G.quest && G.quest !== 'exam') { const d = dayRec(); if (!d.quest.includes(G.quest)) d.quest.push(G.quest); }
  P.closeDay(S); save();
  const pack = packById(G.pid); const wrongSk = [...new Set(G.wrongList)];
  const bossName = G.bossName || pack.boss.name, examRun = !!G.examRun;
  const timeUp = Date.now() > G.deadline;
  view(`<section class="pn story" style="border-left-color:${win ? 'var(--grn)' : 'var(--red)'}">${NEON.art('face', win ? 'down' : 'boss')}<p class="who">Endboss</p><h2>${examRun ? (win ? 'Probe-Arbeit geschafft!' : 'Probe-Arbeit: Da geht noch was') : win ? esc(bossName) + ' ist besiegt!' : esc(bossName) + ' hat diesmal gewonnen'}</h2>
  <div class="res"><div>Noten-Prognose<b class="big">${note}</b></div><div>Richtig<b>${G.right}/${G.total}</b></div><div>Zeit<b>${mmss(ms)}</b></div><div>Herzen übrig<b>${Math.max(0, G.hearts)}</b></div></div>
  <p>${timeUp ? 'Die Zeit ist abgelaufen. ' : ''}${win ? (note <= 2 ? 'Mit dieser Form gehst du entspannt in die Arbeit.' : 'Geschafft! Unten steht, was noch wackelt.') : `Kein Drama: Genau dafür ist die Probe da. ${answered < G.total ? `(Du bist bis Aufgabe ${answered} gekommen.)` : ''}`}</p>
  ${wrongSk.length ? `<p><b>Noch üben:</b> ${wrongSk.map(k => esc(pack.skillName(k))).join(', ')}</p>` : ''}
  <div class="row">${P.weakSkills(S, [G.pid]).length ? `<button class="btn red" data-act="weak" data-p="${G.pid}">Schwachstellen-Training</button>` : ''}${examRun ? '<button class="btn" data-act="training">Zum Lernplan</button>' : ''}<button class="btn" data-act="home">Start</button><button class="btn" data-act="pack" data-p="${G.pid}">Kapitel</button></div></section>`);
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
  const rk = rankOf(S.profile.setting, S.xp, S.profile.rankFloor);
  const titles = [...new Set(Object.keys(S.ach).filter(a => ['boss', 'boss1', 'quest5', 'careful', 'blitz10', 'mastered', 'c20', 'master5', 'master15', 'raid', 'raid3', 'examready'].includes(a)).map(a => ACH.find(x => x[0] === a)?.[1]).filter(Boolean))];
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
  <section class="pn bossp"><div><h3>Raid: ${esc(RAID.RAID_BOSS.name)}</h3><p>Zwei bis vier Helden an einem Gerät, abwechselnd am Zug. Jeder rechnet auf seinem eigenen Niveau, jede Heldenklasse hat eine eigene Stärke. Gewonnen wird nur zusammen.${S.raid.wins ? ` <b>Bisher ${S.raid.wins} Sieg${S.raid.wins === 1 ? '' : 'e'}.</b>` : ''}</p></div><button class="btn red" data-act="raid">Raid vorbereiten</button></section>`);
  G = { mode: 'portal' };
}

/* ================= Raid (Portal-Halle) ================= */
function raidParty() {
  const p = (S.raid.party || []).filter(h => h && RAID.CLASSES[h.cls]).map(h => Object.assign({}, h));
  if (!p.length || !p[0].me) p.unshift({ me: true, name: S.profile.heroName || S.profile.name, cls: 'klinge', lvl: 'self' });
  p[0].name = S.profile.heroName || S.profile.name; p[0].lvl = 'self';
  if (p.length < 2) p.push({ name: '', cls: 'licht', lvl: 'k3' });
  return p.slice(0, 4);
}
let RP = null;   // Raid-Aufstellung, solange der Bildschirm offen ist
function raidRead() { if (!RP) return; app.querySelectorAll('.rname').forEach(i => { RP[+i.dataset.h].name = i.value.trim(); }); }
function raidSetup() {
  if (!RP) RP = raidParty();
  const L = Object.entries(RAID.LEVELS).filter(([k]) => k !== 'self');
  view(top('Raid vorbereiten', 'portal') + `<section class="pn story"><p class="who">Portal-Halle</p><p>${esc(RAID.RAID_BOSS.intro)}</p><p class="mut">Ihr spielt abwechselnd an diesem Gerät. Jeder bekommt Aufgaben auf seinem Niveau. Bei einem Fehler schlägt der Koloss zurück und das Team verliert ein Herz, danach seht ihr kurz, wie es richtig geht.</p></section>
  <div class="party">${RP.map((h, i) => `<section class="pn hero-slot"><div class="row" style="margin:0 0 8px"><h3 style="flex:1">${i === 0 ? esc(h.name) + ' <span class="mut">(du)</span>' : `Held ${i + 1}`}</h3>${i > 0 && RP.length > 2 ? `<button class="linkbtn" data-act="raiddel" data-h="${i}">entfernen</button>` : ''}</div>
    ${i > 0 ? `<input class="field rname" data-h="${i}" maxlength="20" placeholder="Name" value="${esc(h.name)}" aria-label="Name von Held ${i + 1}">` : ''}
    <p><b>Klasse</b></p><div class="titles">${Object.entries(RAID.CLASSES).map(([id, c]) => `<button class="${h.cls === id ? 'on' : ''}" data-act="raidcls" data-h="${i}" data-v="${id}">${c.icon} ${esc(c.name)}</button>`).join('')}</div><p class="mut">${esc(RAID.CLASSES[h.cls].power)}</p>
    ${i > 0 ? `<p><b>Aufgaben</b></p><div class="titles">${L.map(([id, lab]) => `<button class="${h.lvl === id ? 'on' : ''}" data-act="raidlvl" data-h="${i}" data-v="${id}">${esc(lab)}</button>`).join('')}</div>` : '<p class="mut">Aufgaben: deine Themen aus der Lernwelt. Sie zählen auch fürs Wiederholen.</p>'}</section>`).join('')}</div>
  <div class="row">${RP.length < 4 ? '<button class="btn" data-act="raidadd">Held hinzufügen</button>' : ''}<button class="btn red" data-act="raidgo">Raid starten</button></div>`);
  G = { mode: 'raidsetup' };
}
function raidTask(i) {
  const h = G.party[i];
  if (h.lvl === 'self' || h.lvl === 'groessen') {
    let ids = h.lvl === 'self' ? Object.keys(S.skills).filter(id => packById(id.split('/')[0]) && PACKS.some(p => p.id === id.split('/')[0]) && !/^[^/]+\/steps:/.test(id)) : [];
    const due = new Set(P.dueSkills(S));
    if (ids.length) { const pool = ids.flatMap(id => due.has(id) ? [id, id, id] : [id]); const id = rpick(pool); const { packId, g, sys } = P.splitSkill(id); return mk(packById(packId), g, sys, Math.min(3, S.skills[id].tier || 1)); }
    const p = PACKS[0]; const es = p.sections.flatMap(sc => sc.lv.slice(0, 2).flatMap(l => l.mix)).filter(e => e[0] !== 'steps');
    const e = rpick(es); return mk(p, e[0], e[1], Math.min(2, e[2]), e[4]);
  }
  const t = RAID.RAID_PACK.make('rechnen', h.lvl, 1); t.pack = RAID.RAID_PACK.id; return t;
}
function raidStart() {
  raidRead();
  for (let i = 1; i < RP.length; i++) if (!RP[i].name) { toast(`Held ${i + 1} braucht noch einen Namen.`); return; }
  S.raid.party = RP.map(h => ({ me: !!h.me, name: h.me ? '' : h.name, cls: h.cls, lvl: h.lvl })); save();
  const party = RP.map(h => Object.assign({}, h)); RP = null;
  G = { mode: 'raid', party, rs: RAID.raidStart(party.length), t0: Date.now(), xpGain: 0, newAch: [], masteredNow: [], tierUp: [], failed: new Set(), combo: 0, total: 0, queue: [] };
  G.total = G.rs.turns;
  raidHandoff();
}
function raidHandoff() {
  const over = RAID.raidOver(G.rs); if (over) return raidEnd(over);
  const i = G.rs.turn % G.party.length, h = G.party[i], c = RAID.CLASSES[h.cls];
  G.hero = i; G.cur = null; G.done = false;
  view(hud() + `<section class="pn story turn"><p class="who">Zug ${G.rs.turn + 1} von ${G.rs.turns}${G.rs.turn ? ' · ' + esc(RAID.RAID_BOSS.phases[RAID.raidPhase(G.rs)]) : ''}</p><h2><span class="cls">${c.icon}</span> ${esc(h.name)} ist dran</h2><p>${esc(c.name)}: ${esc(c.power)}${G.rs.streak[i] >= 2 ? ` <b>Serie ×${G.rs.streak[i]}!</b>` : ''}</p><div class="row"><button class="btn red" data-act="raidtask">Bereit <small>Enter</small></button></div></section>`);
  G.enter = () => ACT.raidtask(); app.querySelector('[data-act="raidtask"]').focus();
}
function raidPlay() {
  G.enter = null; G.cur = raidTask(G.hero); G.tries = 0; G.done = false; G.st = TV.newTaskState(G.cur); G.ctrl = false; G.taskT0 = Date.now(); G.firstWrong = null;
  renderTask();
}
function raidResult(r) {
  const t = G.cur, h = G.party[G.hero], me = !!h.me, fb = document.getElementById('fb');
  G.done = true;
  const fast = Date.now() - G.taskT0 < tempoLimit(t);
  const out = RAID.raidHit(G.rs, G.hero, h.cls, r.ok, fast);
  if (me) { record(t, r.ok); if (r.ok) { S.xp += 10; G.xpGain += 10; S.hits++; dayRec().r++; } else logErr(t, r.given); }
  let html;
  if (r.ok) {
    burst(out.special ? out.special.toUpperCase() + '!' : rpick(HYPE), `−${out.dmg} HP`);
    html = `<div class="fb ok"><h3>${esc(h.name)} trifft! −${out.dmg}</h3><p>${out.special ? `Spezialattacke <b>${esc(out.special)}</b>! ` : ''}${h.cls === 'rune' && fast ? 'Schnell und richtig: doppelter Schaden. ' : ''}${out.healed ? `Das Team bekommt ${out.healed} Herz${out.healed > 1 ? 'en' : ''} zurück. ` : ''}${h.cls === 'schild' ? `Schild geladen (${G.rs.shield}/2). ` : ''}</p><button class="btn blk" data-act="raidnext">Weiter <small>Enter</small></button></div>`;
  } else {
    TV.revealSolution(app, t, G.st);
    const { ans, steps } = solutionOf(t);
    html = `<div class="fb sol"><h3>${out.blocked ? 'Der Koloss schlägt zurück, aber der Schild hält!' : 'Der Koloss schlägt zurück: ein Herz weg.'}</h3><p>Richtig wäre: <span class="ansl">${ans}</span></p><ol class="steps">${steps.filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ol><button class="btn blk" data-act="raidnext">Weiter <small>Enter</small></button></div>`;
  }
  fb.innerHTML = html; TV.lock(app); save();
  app.querySelector('.hud').outerHTML = hud();
  app.querySelector('[data-act="raidnext"]').focus({ preventScroll: true });
}
function raidEnd(res) {
  const ms = Date.now() - G.t0; S.playMs += ms; dayRec().ms += ms;
  S.raid.tries = (S.raid.tries || 0) + 1;
  const win = res === 'win';
  if (win) { S.raid.wins = (S.raid.wins || 0) + 1; S.xp += 60; G.xpGain += 60; unlock('raid'); if (S.raid.wins >= 3) unlock('raid3'); }
  S.raid.last = { d: Date.now(), res, n: G.party.length };
  P.closeDay(S); save();
  const st = G.rs;
  view(`<section class="pn story" style="border-left-color:${win ? 'var(--grn)' : 'var(--red)'}"><p class="who">Raid</p><h2>${win ? 'Der Koloss fällt! Sieg fürs Team!' : res === 'flee' ? 'Der Koloss zieht sich zurück. Fast!' : 'Das Team muss sich zurückziehen'}</h2>
  <div class="res"><div>Team-Treffer<b>${st.hits}/${st.turn}</b></div><div>Spezialattacken<b>${st.specials}</b></div><div>Herzen übrig<b>${st.hearts}</b></div><div>Zeit<b>${mmss(ms)}</b></div></div>
  <p>${win ? 'Das habt ihr nur zusammen geschafft. Jede Klasse hat ihren Teil beigetragen.' : 'Beim nächsten Mal: Ruhig lesen, genau rechnen, und die Klassen-Stärken nutzen. Der Bollwerk-Schild fängt Fehler ab, der Lichtrufer heilt.'}${G.xpGain ? ` <b>${esc(G.party[0].name)}: +${G.xpGain} XP.</b>` : ''}</p>
  <div class="row"><button class="btn red" data-act="raid">Nochmal <small>Enter</small></button><button class="btn" data-act="portal">Portal-Halle</button><button class="btn" data-act="home">Start</button></div></section>`);
  G = { mode: 'end' }; app.querySelector('.btn.red').focus();
}

/* ================= Eltern-Ecke ================= */
// Stärken und Schwächen je Thema: steuern Gewichtung, Einstiegsstufe, Lernplan und den Bericht für Claude
function focusEditor() {
  return `<section class="pn"><h3>Stärken und Schwächen</h3><p class="mut">Was kann ${esc(S.profile.name)} schon gut, wo hakt es laut Schule oder Hausaufgaben? Schwächen kommen öfter dran, mit Lösungsbeispiel und eigener Vertiefung im Lernplan. Stärken steigen gleich auf Stufe 2 ein. Die Notiz liest Claude im Bericht und baut daraus gezielte Aufgaben.</p>
  ${PACKS.map(p => { const f = S.focus[p.id] || {}; return `<h4>${esc(p.title)}</h4><div class="focus">${p.sections.map(sc => { const v = f.sec?.[sc.id] || ''; const b = (val, lab) => `<button class="${v === val ? 'on' : ''}" data-act="focus" data-p="${p.id}" data-s="${sc.id}" data-v="${val}">${lab}</button>`; return `<div class="fr"><span>${esc(sc.name)} <small class="mut">${esc(sc.sub)}</small></span><div class="titles">${b('stark', 'Stärke')}${b('', 'normal')}${b('schwach', 'Schwäche')}</div></div>`; }).join('')}</div>
    <textarea class="field" id="fnote-${p.id}" rows="2" maxlength="400" placeholder="Notiz für Claude, z. B. „verwechselt bei der Zeit 60 und 100“" aria-label="Notiz zu ${esc(p.title)}">${esc(f.note || '')}</textarea><div class="row"><button class="btn" data-act="focusnote" data-p="${p.id}">Notiz speichern</button></div>`; }).join('')}</section>`;
}
function examsParents() {
  const all = EX().filter(e => P.daysUntil(e.date) >= -60);
  return `<section class="pn"><h3>Arbeiten und Tests</h3>${all.length ? `<table class="lst"><tbody>${all.map(e => { const dl = P.daysUntil(e.date); return `<tr><td>${esc(e.title)}<br><span class="mut">${fmtDate(e.date)}${dl >= 0 ? ' · in ' + dl + ' Tagen' : ''}</span></td><td>${dl < 0 ? `<label class="mut" for="gr-${esc(e.id)}">Note</label> <select id="gr-${esc(e.id)}" class="field gr" data-e="${esc(e.id)}" style="width:auto"><option value="">–</option>${['1', '2', '3', '4', '5', '6'].map(n => `<option${S.grades[e.id] === n ? ' selected' : ''}>${n}</option>`).join('')}</select>` : ''}</td></tr>`; }).join('')}</tbody></table>` : '<p class="mut">Noch keine Termine.</p>'}<div class="row"><button class="btn" data-act="examnew">Arbeit oder Test eintragen</button></div></section>`;
}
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
  ${focusEditor()}
  ${examsParents()}
  ${VS.parentsPanel()}
  <section class="pn"><h3>Bericht für Claude</h3><p>Einmal pro Woche und vor jeder Arbeit: Datei erzeugen und im Claude-Projekt in den Chat ziehen.</p><div class="row"><button class="btn red" data-act="report_dl">Bericht für Claude erzeugen</button></div></section>
  <section class="pn"><h3>Könnensstand (schwächste zuerst)</h3>${rows.length ? `<div class="scroll"><table class="lst stack"><thead><tr><th>Thema</th><th>Richtig</th><th>Falsch</th><th>Quote</th><th>Stufe</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(name(r.id))}${r.k.mastered ? ' <span class="tag">gemeistert</span>' : r.p < 0.75 && r.k.w ? ' <b style="color:var(--red)">· üben</b>' : ''}</td><td>${r.k.r}</td><td>${r.k.w}</td><td><div class="mbar"><i style="width:${Math.round(r.p * 100)}%"></i></div>${Math.round(r.p * 100)} %</td><td>${r.k.tier}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Noch keine Daten.</p>'}</section>
  <section class="pn"><h3>Fehlerliste (neueste zuerst)</h3>${errs.length ? `<div class="scroll"><table class="lst stack"><thead><tr><th>Wann</th><th>Aufgabe</th><th>Antwort</th><th>Richtig</th><th>Art</th></tr></thead><tbody>${errs.map(e => `<tr><td>${new Date(e.d).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td>${esc(e.q)}</td><td>${esc(e.a)}</td><td><b>${esc(e.c)}</b></td><td>${e.cat ? `<span class="tag ${e.cat === 'Methode' ? 'meth' : 'flue'}">${esc(e.cat)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Noch keine Fehler notiert.</p>'}</section>
  ${S.reported.length ? `<section class="pn"><h3>Gemeldete Aufgaben</h3><p class="mut">Diese Aufgaben hat ${esc(S.profile.name)} als fehlerhaft gemeldet. Sie stehen im Bericht für Claude und werden repariert.</p><ul>${S.reported.slice(-15).reverse().map(r => `<li>${esc(r.q)} <span class="mut">(${new Date(r.d).toLocaleDateString('de-DE')})</span></li>`).join('')}</ul></section>` : ''}
  <section class="pn"><h3>Zum Belohnungssystem</h3><p class="mut">XP, Ränge und Erfolge in der App sind als Rückmeldung gedacht: Es gibt mehr für schwerere Aufgaben, fehlerfreie Serien, Comebacks nach Fehlern und gemeisterte Themen, weniger für Aufgaben, die längst sitzen. Bitte keine Belohnungen von außen (Geld, Bildschirmzeit) für App-Minuten oder XP versprechen: Erwartete Belohnungen fürs Mitmachen können die eigene Lust am Lernen nachweislich senken. Was hilft: nach Fortschritten fragen, Anstrengung und Vorgehen loben („Du hast die Einheit kontrolliert“), Erfolge spontan zusammen feiern.</p></section>
  <section class="pn"><h3>Welt</h3><p>Aktuell: <b>${esc(SET().name)}</b>, Kämpfername <b>${esc(S.profile.heroName || S.profile.name)}</b>.</p><div class="row"><button class="btn" data-act="rewelt">Welt oder Namen ändern</button></div></section>
  <section class="pn"><h3>Spielstand</h3><p class="mut">Der Spielstand liegt nur in diesem Browser. Zur Sicherheit ab und zu sichern (z. B. vor einem Browser-Update oder Laptop-Wechsel).</p>
   <div class="row"><button class="btn" data-act="backup">Spielstand sichern</button><label class="btn" for="restore">Wiederherstellen</label><input type="file" id="restore" accept=".json,application/json" class="sr"></div>
   ${confirm ? `<p><b>Wirklich alles löschen? XP, Sterne, Erfolge und Fehlerliste sind dann weg.</b></p><div class="row"><button class="btn red" data-act="reset2">Ja, alles löschen</button><button class="btn" data-act="parents">Abbrechen</button></div>` : `<div class="row"><button class="btn" data-act="reset">Spielstand zurücksetzen</button></div>`}</section>`);
  app.querySelectorAll('select.gr').forEach(sel => sel.addEventListener('change', () => { if (sel.value) S.grades[sel.dataset.e] = sel.value; else delete S.grades[sel.dataset.e]; save(); toast('Note gespeichert.'); }));
  document.getElementById('restore').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const s = importBackup(await f.text()); S = s; save(); toast('Spielstand wiederhergestellt.'); home(); } catch (err) { toast(err.message || 'Datei nicht lesbar.'); }
  });
  VS.bindParents(rerenderParents);
  G = { mode: 'parents' };
}
function rerenderParents() { const y = window.scrollY; parents(); window.scrollTo(0, y); }
export function buildReport(state = S) {
  const name = id => { const pk = packById(id.split('/')[0]); return pk ? pk.skillName(id.split('/')[1]) : id; };
  const since = Date.now() - 21 * 86400000;
  return {
    app: 'lernwelt', kind: 'bericht', version: 2, erstellt: new Date().toISOString(),
    kind_name: state.profile.name, welt: state.profile.setting, held: state.profile.heroName, interview: state.profile.interview,
    gesamt: { xp: state.xp, treffer: state.hits, minuten: Math.round(state.playMs / 60000), maxCombo: state.maxCombo, tagesquests: state.questCount || 0 },
    tage: Object.fromEntries(Object.entries(state.days).filter(([d]) => P.daysUntil(d) >= -21).map(([d, v]) => [d, { minuten: Math.round(v.ms / 60000), aufgaben: v.n, richtig: v.r, runden: v.quest }])),
    themen: Object.entries(state.skills).map(([id, k]) => ({ id, name: name(id), richtig: k.r, falsch: k.w, quote: P.accuracy(k), stufe: k.tier, gemeistert: k.mastered, faellig: k.card ? new Date(k.card.due).toISOString().slice(0, 10) : null })),
    fehler: state.err.filter(e => e.d >= since).map(e => ({ wann: new Date(e.d).toISOString(), thema: e.sk, aufgabe: e.q, antwort: e.a, richtig: e.c, art: e.cat, seed: e.seed, gen: e.gen })),
    gemeldet: state.reported,
    pakete: Object.fromEntries(Object.entries(state.packs).map(([id, p]) => [id, { level: p.lv, boss: p.boss }])),
    erfolge: Object.keys(state.ach),
    arbeiten: P.allExams(state, EXAMS).filter(e => P.daysUntil(e.date) >= -60).map(e => ({ id: e.id, art: e.kind, fach: e.subject, datum: e.date, titel: e.title, pakete: e.packs, abschnitte: e.sections || null, note: state.grades?.[e.id] || null, quelle: e.src })),
    fokus: state.focus,
    raid: { siege: state.raid?.wins || 0, versuche: state.raid?.tries || 0, klassen: (state.raid?.party || []).map(h => h.cls) },
    vokabeln: VS.report(state),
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
  isle: d => isle(d.s), sealed: () => toast(NEON.isNeon() ? 'Dieser Distrikt ist noch versiegelt. Er öffnet sich, sobald es Stoff dafür gibt.' : 'Diese Insel ist noch versiegelt. Sie öffnet sich, sobald es Stoff dafür gibt.'),
  pack: d => packView(d.p), packintro: d => { P.packState(S, d.p).introSeen = 1; save(); packView(d.p); },
  sheet: d => sheet(d.p),
  lvl: d => openLevel(d.p, +d.s, +d.l),
  go: d => { const p = packById(d.p), si = +d.s, li = +d.l, s = p.sections[si]; startPlay('level', buildFromMix(p, s.lv[li].mix, NPL, true), { pid: d.p, si, li, title: `${si + 1}.${li + 1} ${s.lv[li].name}`, attack: s.attack, quest: d.q || null }); },
  boss: d => openBoss(d.p),
  gob: d => { const p = packById(d.p); const tasks = p.boss.tasks.map(b => mk(p, b[0], b[1], b[2], b[3])); startPlay('boss', tasks, { pid: d.p, title: p.boss.name, hearts: P.hearts(S, p), deadline: Date.now() + p.boss.minutes * 60000, quest: d.q || null }); },
  weak: d => { const ids = P.weakSkills(S, d.p ? [d.p] : null).slice(0, 4); if (!ids.length) return toast('Gerade keine Schwachstellen. Stark!'); startPlay('weak', buildFromSkills(ids, 8), { title: 'Schwachstellen-Training', attack: 'Konter' }); },
  quest: d => {
    const plan = questPlan(); const r = plan.rounds.find(x => x.id === d.id); if (!r) return home();
    if (r.vok) return VS.acts.vquest(r);
    const attack = 'Spezialattacke';
    if (r.level && r.exact) { const [pid, si, li] = r.level; if (packById(pid)) return openLevel(pid, si, li, r.id); }
    if (r.level) { const [pid, si, li] = r.level; const nx = P.nextLevel(S, packById(pid)); return nx ? openLevel(pid, nx.si, nx.li, r.id) : openLevel(pid, si, li, r.id); }
    if (r.examBoss) { const e = EX().find(x => x.id === r.examBoss); if (e && e.packs?.length) return openExamBoss(e, r.id); }
    if (r.boss) return openBoss(r.boss, r.id);
    let tasks;
    if (r.skills) { const live = r.id === 'weak' ? P.weakSkills(S) : r.skills; tasks = buildFromSkills(live.length ? live : r.skills, r.n); }
    else if (r.care) tasks = careTasks((r.packs || PACKS.map(p => p.id)).filter(packById), r.n);
    else tasks = examTasks(r.examMix, r.n, r.secs);
    startPlay(r.id === 'weak' ? 'weak' : 'quest', tasks, { title: r.name, attack, quest: r.id });
  },
  training: () => { EF = null; training(); },
  examnew: () => { EF = null; examForm(); },
  ef: d => { efRead(); EF[d.k] = d.v; examForm(); },
  efsec: d => { efRead(); const a = EF.secs[d.p] || []; EF.secs[d.p] = a.includes(d.s) ? a.filter(x => x !== d.s) : a.concat([d.s]); examForm(); },
  efsave: examSave,
  examgo: d => examGo(d.e, +d.k),
  examdel: d => { G = { mode: 'training', delAsk: d.e }; training(); },
  examdel2: d => { S.exams = (S.exams || []).filter(x => x.id !== d.e); dayRec().plan = null; save(); toast('Termin gelöscht.'); training(); },
  freetrain: () => startPlay('train', examTasks(PACKS.map(p => p.id), 8), { title: 'Freies Training', attack: 'Spezialattacke', quest: 'exam' }),
  goexam: d => { const e = EX().find(x => x.id === d.e); if (!e) return training(); const tasks = examBossTasks(e); const p = packById(e.packs[0]); startPlay('boss', tasks, { pid: p.id, title: 'Probe-Arbeit', bossName: 'die Probe-Arbeit', hearts: Math.max(4, P.hearts(S, p)), deadline: Date.now() + Math.max(15, tasks.length * 2) * 60000, quest: d.q || 'exam', examRun: true }); },
  raid: () => { RP = null; raidSetup(); },
  raidadd: () => { raidRead(); if (RP.length < 4) RP.push({ name: '', cls: Object.keys(RAID.CLASSES)[RP.length % 4], lvl: 'k4' }); raidSetup(); },
  raiddel: d => { raidRead(); RP.splice(+d.h, 1); raidSetup(); },
  raidcls: d => { raidRead(); RP[+d.h].cls = d.v; raidSetup(); },
  raidlvl: d => { raidRead(); RP[+d.h].lvl = d.v; raidSetup(); },
  raidgo: raidStart,
  raidtask: raidPlay,
  raidnext: raidHandoff,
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
  focus: d => { const f = S.focus[d.p] || (S.focus[d.p] = { sec: {}, note: '' }); f.sec = f.sec || {}; if (d.v) f.sec[d.s] = d.v; else delete f.sec[d.s]; dayRec().plan = null; save(); const y = window.scrollY; parents(); window.scrollTo(0, y); },
  focusnote: d => { const f = S.focus[d.p] || (S.focus[d.p] = { sec: {}, note: '' }); f.note = document.getElementById('fnote-' + d.p).value.trim(); save(); toast('Notiz gespeichert. Sie steht im nächsten Bericht für Claude.'); },
  title: d => { S.profile.title = S.profile.title === d.t ? '' : d.t; save(); achs(); },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) {
    const act = b.dataset.act;
    if (G && G.cur && !G.done && TV.interact(app, G.cur, G.st, act, b.dataset)) { resetCtrl(); return; }
    const f = ACT[act]; if (f) { e.preventDefault(); f(b.dataset, b); }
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
      if (G.done) { if (G.mode === 'blitz') return ACT.blitznext(); if (G.mode === 'raid') return ACT.raidnext(); return ACT.next(); }
      if (G.cur.kind === 'choice' && G.mode !== 'boss') return;
      check();
    }
    return;
  }
  if (G.keys && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') { G.keys(e.key); return; }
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
  training, RAID, VS,
};

// Vokabeltraining: bekommt Zugriff auf Spielstand und Bausteine der App
VS.init({
  S: () => S, save, view, top, toast, burst, shake, esc, stars, mmss, unlock,
  setG: o => { G = o; },
  addTime: ms => { S.playMs += ms; dayRec().ms += ms; },
  questDone: id => { const q = markQuest(id); return q.msg; },
  rerenderParents,
});
Object.assign(ACT, VS.acts);
// Die Vokabellisten werden im Hintergrund entschlüsselt; danach die Startseite auffrischen
const vocabLoaded = VS.load().catch(() => null).then(() => { if (G && G.mode === 'home') home(); });
if (store.getItem('lernwelt_test') === '1') window.__LW.vocabLoaded = vocabLoaded;

function start() {
  if (!gateOpen()) return gate();
  applyTheme();
  if (!S.profile.setting) return onboarding(1);
  if (!S.profile.interview) return onboarding(3);
  home();
}
start();
