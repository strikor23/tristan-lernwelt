// Klick-Test im Browser: Die App wird wie von Tristan bedient (Laptop-Größe, Antippen und Tastatur).
// Jeder Aufgabentyp wird über die echte Oberfläche gelöst, Fehler-Ablauf, Endboss, Eltern-Ecke,
// Bericht, Sicherung und ein alter Spielstand werden durchgespielt.
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { suite } from './lib/harness.mjs';
import { serve } from './lib/server.mjs';
import { fieldText } from '../js/core/check.js';

const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(require.resolve('playwright', { paths: [process.env.NODE_PATH || '', '/opt/node22/lib/node_modules'].filter(Boolean) })); }
const root = fileURLToPath(new URL('..', import.meta.url));
const T = suite('Klick-Test im Browser');
const fixture = readFileSync(new URL('./fixtures/spielstand-v1.json', import.meta.url), 'utf8');
const typed = (p, k) => { if (p.acc) return k % 3 === 2 ? p.acc[0].toUpperCase() : p.acc[k % p.acc.length]; const n = fieldText(p).match(/^[−\d   ,]+/)[0].trim(); return k % 3 === 1 ? n.replace(/[   ]/g, '') : k % 3 === 2 && p.suf && /^[a-z€]+$/i.test(p.suf) ? n + ' ' + p.suf : n; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const srv = await serve(root);
const browser = await pw.chromium.launch();
const errors = [];
async function newPage(init) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  return page;
}
const G = page => page.evaluate(() => { const g = window.__LW.G; return g && { mode: g.mode, done: g.done, hero: g.hero, rs: g.rs ? JSON.parse(JSON.stringify(g.rs)) : null, stage: g.st && g.st.stage, ctrl: g.ctrl, stagePending: g.stagePending, cur: g.cur ? JSON.parse(JSON.stringify(g.cur)) : null, queue: g.queue ? g.queue.length : 0 }; });

let counter = 0;
async function solve(page, t, how) {
  const kb = how === 'kb';
  if (t.kind === 'fill') {
    const fs = t.parts.filter(p => p && typeof p === 'object');
    for (let k = 0; k < fs.length; k++) await page.fill(`.inp[data-i="${k}"]`, typed(fs[k], counter + k));
  } else if (t.kind === 'choice') {
    if (kb && t.opts.length <= 9) await page.keyboard.press(String(t.ans + 1)); else await page.click(`.opt[data-i="${t.ans}"]`);
    return;
  } else if (t.kind === 'order') { for (const i of t.ord) await page.click(`#chips .ck[data-i="${i}"]`); }
  else if (t.kind === 'match') { for (let i = 0; i < t.left.length; i++) { if (i % 2) { await page.click(`.mc[data-j="${t.pairs[i]}"]`); await page.click(`.mi[data-i="${i}"]`); } else { await page.click(`.mi[data-i="${i}"]`); await page.click(`.mc[data-j="${t.pairs[i]}"]`); } } }
  else if (t.kind === 'cloze') { for (let g = 0; g < t.gaps.length; g++) { const bi = t.bank.indexOf(t.gaps[g]); if (g % 2) { await page.click(`.gap[data-i="${g}"]`); await page.click(`#bank .ck[data-i="${bi}"]`); } else { await page.click(`#bank .ck[data-i="${bi}"]`); await page.click(`.gap[data-i="${g}"]`); } } }
  else if (t.kind === 'line') {
    if (kb) { await page.focus('#line'); await page.keyboard.press('Home'); for (let i = 0; i < Math.floor(t.ans / t.major); i++) await page.keyboard.press('Shift+ArrowRight'); for (let i = 0; i < t.ans % t.major; i++) await page.keyboard.press('ArrowRight'); }
    else { const b = await page.locator('#line svg').boundingBox(); await page.mouse.click(b.x + (30 + t.ans * 800 / t.ticks) / 860 * b.width, b.y + b.height * 0.5); }
  } else if (t.kind === 'mark') { for (const a of t.ans) await page.click(`.mk[data-i="${a}"]`); }
  else if (t.kind === 'steps') {
    let off = 0;
    for (let s = 0; s < t.stages.length; s++) {
      const fs = t.stages[s].parts.filter(p => p && typeof p === 'object');
      for (let k = 0; k < fs.length; k++) await page.fill(`.inp[data-i="${off + k}"]`, typed(fs[k], counter + k));
      off += fs.length;
      if (s < t.stages.length - 1) { await page.keyboard.press('Enter'); await page.waitForSelector(`.stg.act[data-stage="${s + 1}"]`, { timeout: 3000 }); }
    }
  }
  if (kb) await page.keyboard.press('Enter'); else await page.click('#chk');
}
async function wrongFirst(page, t) {
  // falsche Antwort: Tipp, dann nochmal falsch: Lösungsweg, dann ähnliche Aufgabe später
  if (t.kind === 'fill') { const n = t.parts.filter(p => p && typeof p === 'object').length; for (let k = 0; k < n; k++) await page.fill(`.inp[data-i="${k}"]`, '987654'); await page.keyboard.press('Enter'); }
  else if (t.kind === 'choice') { await page.click(`.opt[data-i="${(t.ans + 1) % t.opts.length}"]`); }
  else return false;
  return true;
}

async function playUntilEnd(page, opts = {}) {
  let n = 0, wrongDone = 0, reported = 0, seen = new Set(), examples = 0;
  for (let guard = 0; guard < 600; guard++) {
    const g = await G(page);
    if (!g || g.mode === 'end' || !g.cur) break;
    const t = g.cur;
    if (t.example) { examples++; T.ok(await page.$('.task.example .steps li'), `Lösungsbeispiel ${t.skill} zeigt den Lösungsweg`); await page.keyboard.press('Enter'); continue; }
    seen.add(t.g + ':' + t.kind);
    const where = `${t.skill} Stufe ${t.tier} Seed ${t.seed}`;
    counter++;
    if (opts.report && reported === 0 && counter % 7 === 3 && g.mode !== 'boss') {
      await page.click('[data-act="report"]'); await page.click('[data-act="report2"]'); reported++; await sleep(30); continue;
    }
    if (opts.wrong && counter % 9 === 4 && await wrongFirst(page, t)) {
      wrongDone++;
      const tip = await page.waitForSelector('.fb.tip, .fb.sol', { timeout: 3000 }).catch(() => null);
      T.ok(tip, `${where}: nach Fehler kein Tipp`);
      if (await page.$('.fb.tip') && !(await page.$('.fb.sol'))) {
        if (t.kind === 'fill') { await page.keyboard.press('Enter'); }
        else { const other = [...t.opts.keys()].find(i => i !== t.ans && i !== (t.ans + 1) % t.opts.length); if (other != null) await page.click(`.opt[data-i="${other}"]`); }
        const sol = await page.waitForSelector('.fb.sol', { timeout: 3000 }).catch(() => null);
        T.ok(sol, `${where}: nach zweitem Fehler kein Lösungsweg`);
      }
      const q2 = await G(page); T.ok(q2.queue >= g.queue + 1 || g.mode === 'boss', `${where}: ähnliche Aufgabe wurde nicht eingeplant`);
      await page.keyboard.press('Enter'); n++; continue;
    }
    await solve(page, t, counter % 2 ? 'kb' : 'click');
    if (g.mode === 'boss') {
      if (t.kind === 'choice') await page.click('#chk');
      const c = await page.waitForSelector('.ctrl', { timeout: 3000 }).catch(() => null); T.ok(c, `${where}: Kontroll-Blick fehlt im Endboss`);
      await page.keyboard.press('Enter');
    }
    const ok = await page.waitForSelector('.fb.ok, .fb.tip, .fb.sol', { timeout: 4000 }).catch(() => null);
    const good = ok && await page.$('.fb.ok') && !(await page.$('.fb.tip, .fb.sol'));
    T.ok(good, `${where} (${t.kind}): richtige Antwort über die Oberfläche nicht als richtig erkannt`);
    if (!good) { const s = await page.$('[data-act="next"]'); if (!s) { const fbt = await page.textContent('#fb'); console.log('   Zustand:', where, fbt.slice(0, 200)); } }
    await page.keyboard.press('Enter'); n++;
    if (process.env.VERBOSE && n % 20 === 0) console.log(`   … ${n} Aufgaben`);
    if (opts.max && n >= opts.max) break;
  }
  return { n, wrongDone, reported, seen, examples };
}

try {
  // A) Türsperre
  let page = await newPage();
  await page.goto(srv.url);
  await page.waitForSelector('#pw');
  await page.fill('#pw', 'falsch'); await page.keyboard.press('Enter');
  T.ok(await page.waitForSelector('.err', { timeout: 3000 }).catch(() => null), 'falsches Passwort wird abgewiesen');
  await page.evaluate(() => { localStorage.setItem('lernwelt_tuer', String(Date.now() + 86400000)); localStorage.setItem('lernwelt_test', '1'); });
  await page.reload();
  // B) Erster Start: Welt, Name, Interview
  await page.waitForSelector('.card');
  await page.click('.card[data-id="klingen"]'); await page.click('[data-act="onb2"]');
  await page.fill('#hn', 'Sturmfaust'); await page.keyboard.press('Enter');
  await page.click('[data-act="fav"][data-v="Mathe"]'); await page.fill('#q2', 'kaputte Aufgaben'); await page.fill('#q3', 'eine 1');
  await page.click('[data-act="onbdone"]');
  await page.waitForSelector('.hero h1');
  T.eq(await page.textContent('.hero h1'), 'Sturmfaust', 'Heldenname auf der Startseite');
  await page.click('[data-act="prologok"]');
  T.ok(await page.$('.quest .qr'), 'Tagesquest wird angezeigt');

  // C) Prüflauf: jede Aufgabenvorlage auf Stufe 1 und 3 über die Oberfläche lösen
  const specs = await page.evaluate(() => { const out = new Map(); for (const p of window.__LW.PACKS) { for (const s of p.sections) for (const l of s.lv) for (const e of l.mix) for (const t of [1, 3]) out.set(e[0] + e[1] + t, [p.id, e[0], e[1], t, e[4] || null]); for (const b of p.boss.tasks) out.set(b.join(), [p.id, b[0], b[1], b[2], b[3] || null]); } return [...out.values()]; });
  await page.evaluate(s => window.__LW.testPlay(s), specs);
  const run = await playUntilEnd(page, { wrong: true, report: true });
  T.ok(await page.waitForSelector('text=Runde beendet', { timeout: 3000 }).catch(() => null), 'Prüflauf endet mit Ergebnis-Bildschirm');
  const kinds = new Set([...run.seen].map(x => x.split(':')[1]));
  for (const k of ['fill', 'choice', 'order', 'match', 'cloze', 'line', 'mark', 'steps']) T.ok(kinds.has(k), `Aufgabentyp ${k} wurde im Browser gespielt`);
  T.ok(run.wrongDone >= 5, 'Fehler-Ablauf mehrfach durchgespielt');
  console.log(`  Prüflauf: ${specs.length} Vorlagen, ${run.n} Aufgaben gelöst, ${run.wrongDone} Fehler-Abläufe, ${run.reported} gemeldet`);
  const st1 = await page.evaluate(() => window.__LW.S);
  T.ok(st1.reported.length === 1, 'gemeldete Aufgabe ist gespeichert');
  T.ok(st1.err.length >= 5 && st1.err.every(e => e.cat === 'Methode' || e.cat === 'Flüchtigkeit'), 'Fehler sind als Methode/Flüchtigkeit eingeordnet');

  // D) Ein echtes Level über Karte und Kapitel
  await page.click('[data-act="home"]');
  await page.click('[data-act="map"]'); await page.click('[data-act="isle"][data-s="mathe"]'); await page.click('[data-act="pack"]');
  await page.click('[data-act="packintro"] >> nth=-1');
  await page.click('[data-act="lvl"][data-s="1"][data-l="0"]');
  await page.keyboard.press('Enter');
  await playUntilEnd(page, {});
  T.ok(await page.waitForSelector('text=Level geschafft', { timeout: 3000 }).catch(() => null), 'Level endet mit „Level geschafft“');
  const lv = await page.evaluate(() => window.__LW.S.packs['mathe-groessen'].lv['1-0']);
  T.ok(lv && lv.done && lv.stars === 3, 'Level ist mit 3 Sternen gespeichert');

  // E) Neu laden: Spielstand bleibt
  const xp = await page.evaluate(() => window.__LW.S.xp);
  await page.reload(); await page.waitForSelector('.hero h1');
  T.eq(await page.evaluate(() => window.__LW.S.xp), xp, 'XP nach Neuladen erhalten');

  // F) Endboss mit Kontroll-Blick
  await page.evaluate(() => { const ps = window.__LW.S.packs['mathe-groessen']; ps.lv['0-0'] = { done: 1, stars: 3 }; ps.lv['0-1'] = { done: 1, stars: 2 }; window.__LW.save(); });
  await page.click('[data-act="map"]'); await page.click('[data-act="isle"][data-s="mathe"]'); await page.click('[data-act="pack"]');
  await page.click('.bossp [data-act="boss"]'); await page.keyboard.press('Enter');
  await playUntilEnd(page, {});
  T.ok(await page.waitForSelector('text=Noten-Prognose', { timeout: 3000 }).catch(() => null), 'Endboss zeigt Noten-Prognose');
  const boss = await page.evaluate(() => window.__LW.S.packs['mathe-groessen'].boss);
  T.ok(boss.tries === 1 && boss.best === 1, `Endboss fehlerfrei = Note 1 (bekommen ${boss.best})`);

  // G) Eltern-Ecke: Bericht für Claude, Sicherung, Zurücksetzen, Wiederherstellen
  await page.click('[data-act="home"]');
  await page.evaluate(() => window.__LW.unlockParents());
  await page.click('[data-act="parents"]');
  let dl = page.waitForEvent('download'); await page.click('[data-act="report_dl"]'); let d = await dl;
  const rep = JSON.parse(readFileSync(await d.path(), 'utf8'));
  T.ok(rep.kind === 'bericht' && rep.themen.length > 10 && rep.fehler.length >= 5 && rep.gemeldet.length === 1 && rep.interview.lieblingsfach === 'Mathe', 'Bericht für Claude enthält Themen, Fehler, Meldungen, Interview');
  T.ok(/^bericht-\d{4}-\d\d-\d\d\.json$/.test(d.suggestedFilename()), 'Bericht-Dateiname');
  dl = page.waitForEvent('download'); await page.click('[data-act="backup"]'); d = await dl;
  const backupPath = await d.path();
  await page.click('[data-act="reset"]'); await page.click('[data-act="reset2"]');
  T.eq(await page.evaluate(() => window.__LW.S.xp), 0, 'Zurücksetzen löscht XP');
  await page.evaluate(() => window.__LW.unlockParents()); await page.click('[data-act="parents"]');
  await page.setInputFiles('#restore', backupPath);
  await page.waitForSelector('.hero h1');
  T.ok(await page.evaluate(() => window.__LW.S.xp) > 0, 'Wiederherstellen bringt den Spielstand zurück');
  await page.context().close();

  // H) Alter Spielstand + Elfmeter-Blitz
  page = await newPage(`localStorage.setItem('lernwelt_v1', ${JSON.stringify(fixture)}); localStorage.setItem('lernwelt_tuer', String(Date.now()+86400000)); localStorage.setItem('lernwelt_test','1');`);
  await page.goto(srv.url); await page.waitForSelector('.hero h1');
  T.eq(await page.textContent('.hero h1'), 'Sturmfaust', 'alter Spielstand lädt (Heldenname)');
  T.ok(await page.evaluate(() => document.documentElement.dataset.world === 'klingen' && !document.querySelector('.n-home')), 'Klingen-Welt behält ihr Aussehen');
  T.ok(await page.$('[data-act="blitz"]'), 'Elfmeter-Blitz ist freigeschaltet');
  await page.click('[data-act="blitz"]'); await page.keyboard.press('Enter');
  for (let i = 0; i < 4; i++) { const g = await G(page); counter++; await solve(page, g.cur, 'kb'); await sleep(50); }
  await page.evaluate(() => { window.__LW.G.end = Date.now() - 1; });
  T.ok(await page.waitForSelector('text=Abpfiff', { timeout: 4000 }).catch(() => null), 'Elfmeter-Blitz endet');
  T.ok(await page.evaluate(() => window.__LW.S.bestBlitz) >= 4, 'Tore werden gezählt');
  // Weitere Bildschirme öffnen sich ohne Fehler
  await page.click('[data-act="home"]');
  for (const act of ['achs', 'portal']) { await page.click(`[data-act="${act}"]`); await page.waitForSelector('h2'); await page.click('[data-act="home"]'); }
  await page.click('[data-act="map"]'); await page.click('[data-act="isle"][data-s="mathe"]'); await page.click('[data-act="pack"]'); await page.click('[data-act="sheet"]');
  T.ok(await page.$('.sheet .pn'), 'Wissens-Schriftrolle öffnet sich');
  // Quest-Runde aus der Tagesquest
  await page.evaluate(() => window.__LW.home()); await page.click('[data-act="quest"] >> nth=0'); 
  const gq = await G(page); if (gq.mode === 'story') await page.keyboard.press('Enter');
  await playUntilEnd(page, {});
  T.ok(await page.waitForSelector('text=/Runde beendet|Level geschafft/', { timeout: 3000 }).catch(() => null), 'Tagesquest-Runde läuft durch');

  // I) Arbeit selbst eintragen → Lernplan → Lektion mit Lösungsbeispiel
  await page.evaluate(() => window.__LW.home());
  await page.click('.acts [data-act="training"]'); await page.waitForSelector('[data-act="examnew"]');
  await page.click('[data-act="examnew"]');
  await page.click('[data-act="ef"][data-k="kind"][data-v="test"]');
  const inSix = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 6); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
  await page.fill('#efdate', inSix);
  await page.click('[data-act="efsec"][data-s="eur"]'); await page.click('[data-act="efsec"][data-s="mix"]');
  T.eq(await page.inputValue('#efdate'), inSix, 'Datum bleibt beim Antippen der Themen stehen');
  await page.click('[data-act="efsave"]'); await page.waitForSelector('.exam');
  const ex = await page.evaluate(() => window.__LW.S.exams);
  T.ok(ex.length === 1 && ex[0].kind === 'test' && ex[0].date === inSix && ex[0].sections['mathe-groessen'].join() === 'len,wt,time', 'Test ist mit Datum und Themen gespeichert');
  T.ok(/Mathe-Test/.test(ex[0].title), 'Name wird vorgeschlagen: ' + ex[0].title);
  T.ok(await page.$('.exam .todo li [data-act="examgo"]'), 'Lernplan zeigt, was heute dran ist');
  T.ok(/Festigen/.test(await page.locator('.exam', { hasText: 'Mathe-Test' }).first().textContent()), 'Phase passt zur Restzeit (6 Tage: Festigen)');
  await page.evaluate(() => window.__LW.home());
  T.ok(await page.$('.countdown [data-act="training"]'), 'Startseite zeigt Countdown mit Lernplan');
  await page.click('.countdown [data-act="training"]');
  const doneBefore = +(await page.textContent('.exam details summary')).match(/(\d+) von/)[1];
  await page.click('.exam [data-act="examgo"] >> nth=0');
  const g0 = await G(page); if (g0.mode === 'story') await page.keyboard.press('Enter');
  const lvRun = await playUntilEnd(page, {});
  T.ok(lvRun.examples >= 1, `neue Themen beginnen mit einem Lösungsbeispiel (${lvRun.examples})`);
  T.ok(await page.waitForSelector('[data-act="training"].red', { timeout: 3000 }).catch(() => null), 'nach der Lektion geht es zurück zum Lernplan');
  await page.click('[data-act="training"].red'); await page.waitForSelector('.exam');
  T.eq(+(await page.textContent('.exam details summary')).match(/(\d+) von/)[1], doneBefore + 1, 'Lernpfad zählt die geschaffte Lektion');
  // Gemischtes Arbeits-Training aus dem Plan
  const items = await page.$$eval('.exam [data-act="examgo"]', b => b.length);
  T.ok(items >= 1, 'Plan hat weitere Punkte');
  await page.click('[data-act="freetrain"]'); await playUntilEnd(page, { max: 4 });
  await page.click('[data-act="quit"]');

  // J) Eltern-Ecke: Stärken/Schwächen, Notiz, Note, Bericht
  await page.evaluate(() => window.__LW.unlockParents()); await page.click('[data-act="parents"]');
  await page.click('[data-act="focus"][data-s="wt"][data-v="schwach"]'); await page.click('[data-act="focus"][data-s="len"][data-v="stark"]');
  await page.fill('#fnote-mathe-groessen', 'verwechselt 60 und 100'); await page.click('[data-act="focusnote"]');
  const fo = await page.evaluate(() => window.__LW.S.focus['mathe-groessen']);
  T.ok(fo.sec.wt === 'schwach' && fo.sec.len === 'stark' && fo.note === 'verwechselt 60 und 100', 'Stärken, Schwächen und Notiz gespeichert');
  await page.click('[data-act="focus"][data-s="len"][data-v=""]');
  T.ok(!(await page.evaluate(() => window.__LW.S.focus['mathe-groessen'].sec.len)), 'Markierung lässt sich zurücknehmen');
  const sel = await page.$('select.gr'); T.ok(sel, 'vergangene Arbeit: Note eintragbar');
  if (sel) { await sel.selectOption('2'); T.ok(Object.values(await page.evaluate(() => window.__LW.S.grades)).includes('2'), 'Note gespeichert'); }
  const dl2 = page.waitForEvent('download'); await page.click('[data-act="report_dl"]');
  const rep2 = JSON.parse(readFileSync(await (await dl2).path(), 'utf8'));
  T.ok(rep2.version === 2 && rep2.arbeiten.some(a => a.art === 'test') && rep2.fokus['mathe-groessen'].sec.wt === 'schwach' && rep2.arbeiten.some(a => a.note === '2'), 'Bericht enthält Arbeiten, Noten und Stärken/Schwächen');

  // K) Raid in der Portal-Halle: zwei Helden, ein Fehler, dann Sieg
  await page.evaluate(() => window.__LW.home()); await page.click('[data-act="portal"]'); await page.click('[data-act="raid"]');
  await page.click('[data-act="raidcls"][data-h="0"][data-v="schild"]');
  await page.fill('.rname[data-h="1"]', 'Gast'); await page.click('[data-act="raidlvl"][data-h="1"][data-v="k3"]');
  await page.click('[data-act="raidcls"][data-h="1"][data-v="rune"]');
  T.eq(await page.inputValue('.rname[data-h="1"]'), 'Gast', 'Name bleibt beim Antippen der Klasse stehen');
  await page.click('[data-act="raidgo"]');
  let raidTurns = 0, raidWrong = false, sawSelf = false, sawGuest = false;
  for (let guard = 0; guard < 40; guard++) {
    const g = await G(page); if (!g || g.mode !== 'raid') break;
    if (!g.cur) { await page.keyboard.press('Enter'); await page.waitForSelector('.task', { timeout: 3000 }); continue; }
    const t = g.cur; counter++; raidTurns++;
    if (t.pack === 'raid-rechnen') sawGuest = true; else sawSelf = true;
    if (!raidWrong && g.hero === 1) {
      raidWrong = true; const h0 = g.rs.hearts, sh = g.rs.shield;
      await page.fill('.inp[data-i="0"]', '987654'); await page.keyboard.press('Enter');
      T.ok(await page.waitForSelector('.fb.sol', { timeout: 3000 }).catch(() => null), 'Raid: nach Fehler kommt der Lösungsweg');
      const g2 = await G(page); T.ok(sh > 0 ? g2.rs.shield === sh - 1 && g2.rs.hearts === h0 : g2.rs.hearts === h0 - 1, 'Raid: Fehler kostet Herz oder Schild');
      await page.keyboard.press('Enter'); continue;
    }
    await solve(page, t, counter % 2 ? 'kb' : 'click');
    const ok = await page.waitForSelector('.fb.ok, .fb.sol', { timeout: 4000 }).catch(() => null);
    T.ok(ok && await page.$('.fb.ok'), `Raid ${t.skill}: richtige Antwort nicht erkannt`);
    await page.keyboard.press('Enter');
  }
  T.ok(await page.waitForSelector('text=Sieg fürs Team', { timeout: 3000 }).catch(() => null), `Raid endet mit Team-Sieg (${raidTurns} Züge)`);
  T.ok(sawSelf && sawGuest, 'Raid: eigene Themen und Gast-Aufgaben kamen dran');
  T.eq(await page.evaluate(() => window.__LW.S.raid.wins), 1, 'Raid-Sieg gespeichert');
  T.ok(await page.evaluate(() => window.__LW.S.ach.raid), 'Erfolg „Gemeinsam stark“');
  T.ok(!(await page.textContent('.story')).match(/Gast.*XP/), 'kein Punktevergleich: Gast bekommt keine eigene Wertung');

  // Breite eines Handys: keine horizontale Scrollleiste
  await page.setViewportSize({ width: 390, height: 800 }); await page.evaluate(() => window.__LW.home());
  T.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'kein seitliches Scrollen auf schmalem Bildschirm');
  await page.evaluate(() => window.__LW.training()); T.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Lernplan: kein seitliches Scrollen auf schmalem Bildschirm');
  await page.click('[data-act="home"]'); await page.click('[data-act="portal"]'); await page.click('[data-act="raid"]'); T.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Raid-Aufstellung: kein seitliches Scrollen auf schmalem Bildschirm');
  await page.evaluate(() => window.__LW.unlockParents()); await page.evaluate(() => window.__LW.home()); await page.click('[data-act="parents"]'); T.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Eltern-Ecke: kein seitliches Scrollen auf schmalem Bildschirm');
  // L) Welt „Neon-Distrikt 7“: gleiche Abläufe, eigenes Aussehen
  const neonFix = JSON.parse(fixture); neonFix.profile.setting = 'neon';
  page = await newPage(`localStorage.setItem('lernwelt_v1', ${JSON.stringify(JSON.stringify(neonFix))}); localStorage.setItem('lernwelt_tuer', String(Date.now()+86400000)); localStorage.setItem('lernwelt_test','1');`);
  const bad = [];
  page.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  page.on('requestfailed', r => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) bad.push('abgebrochen ' + r.url()); });
  const imgOk = sel => page.waitForFunction(q => { const l = [...document.querySelectorAll(q)]; return l.length > 0 && l.every(i => i.complete && i.naturalWidth > 0); }, sel, { timeout: 4000 }).then(() => true, () => false);
  const noSideScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  // jedes Bild, das das Theme nennt, liegt auch im Repository
  const neonSrc = readFileSync(new URL('../css/neon.css', import.meta.url), 'utf8') + readFileSync(new URL('../js/world/neon.js', import.meta.url), 'utf8');
  const neonImgs = [...new Set(neonSrc.match(/[\w-]+\.webp/g))];
  const missing = neonImgs.filter(f => !existsSync(new URL('../img/neon/' + f, import.meta.url)));
  T.ok(neonImgs.length >= 8 && missing.length === 0, 'Neon: alle Bilder vorhanden ' + missing.join(', '));
  await page.goto(srv.url); await page.waitForSelector('.hero h1');
  T.eq(await page.evaluate(() => document.documentElement.dataset.world), 'neon', 'Neon: Welt ist aktiv');
  T.eq(await page.textContent('.hero h1'), 'Sturmfaust', 'Neon: Heldenname auf der Startseite');
  T.ok(await page.$('.n-home .quest .qr[data-act="quest"]') && await page.$('.acts [data-act="training"]') && await page.$('.acts [data-act="map"]'), 'Neon: Tagesquest und Menü sind da');
  T.ok(await imgOk('.n-art img'), 'Neon: Held-Bild lädt');
  // Stadtplan: offene Distrikte führen zu den Kapiteln, versiegelte liegen im Nebel
  await page.click('[data-act="map"]'); await page.waitForSelector('.n-map');
  T.ok(await imgOk('.n-mapbox img'), 'Neon: Stadtplan lädt');
  T.eq(await page.$$eval('.n-fog', l => l.length), await page.$$eval('.n-pin.lock', l => l.length), 'Neon: jeder versiegelte Distrikt liegt im Nebel');
  T.ok(await page.$('.n-pin.boss[data-act="training"]'), 'Neon: Glitch-Festung führt zu Arbeiten und Tests');
  const pinBox = await page.$eval('.n-pin.boss .plate', e => { const r = e.getBoundingClientRect(), m = e.closest('.n-mapbox').getBoundingClientRect(); return r.right <= m.right + 1 && r.left >= m.left - 1; });
  T.ok(pinBox, 'Neon: Schild der Glitch-Festung bleibt im Bild');
  // nächster Run direkt aus dem Distrikt-Panel, mit Vex im Intro und Gesicht neben der Aufgabe
  await page.click('.n-panel [data-act="lvl"]'); await page.waitForSelector('.story');
  T.ok(await imgOk('.story .n-vex'), 'Neon: Vex im Level-Intro');
  await page.keyboard.press('Enter'); await page.waitForSelector('.task');
  T.ok(await page.$('.n-field .task') && await imgOk('#nface'), 'Neon: Aufgabe mit Seitenleiste');
  const lvN = await playUntilEnd(page, {});
  T.ok(lvN.n >= 3 && await page.waitForSelector('text=/Level geschafft|Runde beendet/', { timeout: 3000 }).catch(() => null), `Neon: Level läuft durch (${lvN.n} Aufgaben)`);
  T.ok(await imgOk('.story .n-face'), 'Neon: Ergebnis zeigt das Gesicht');
  // Distrikt öffnen, Kapitel, Endboss
  await page.evaluate(() => { const ps = window.__LW.S.packs['mathe-groessen']; ps.lv['0-0'] = { done: 1, stars: 3 }; ps.lv['0-1'] = { done: 1, stars: 2 }; window.__LW.save(); window.__LW.home(); });
  await page.click('[data-act="map"]'); await page.click('[data-act="isle"][data-s="mathe"]'); await page.click('[data-act="pack"]');
  await page.click('.bossp [data-act="boss"]'); await page.waitForSelector('.story');
  T.ok(await imgOk('.story .n-boss'), 'Neon: Boss im Intro');
  await page.keyboard.press('Enter'); await page.waitForSelector('.task');
  T.ok(await page.$('.n-facebox.boss'), 'Neon: Boss neben der Aufgabe');
  await playUntilEnd(page, {});
  T.ok(await page.waitForSelector('text=Noten-Prognose', { timeout: 3000 }).catch(() => null), 'Neon: Endboss zeigt Noten-Prognose');
  T.ok(await imgOk('.story .n-face'), 'Neon: Boss-Ende zeigt das Gesicht');
  // Treffer-Effekt hat sein Bild
  T.ok(await page.evaluate(() => { const b = document.querySelector('#burst .bg'); return !!b && /treffer\.webp/.test(getComputedStyle(b).backgroundImage); }), 'Neon: Treffer-Effekt nutzt das Bild');
  // Handy-Breite
  await page.setViewportSize({ width: 390, height: 800 }); await page.evaluate(() => window.__LW.home());
  T.ok(await noSideScroll(), 'Neon-Startseite: kein seitliches Scrollen auf schmalem Bildschirm');
  await page.click('[data-act="map"]'); await page.waitForSelector('.n-map');
  T.ok(await noSideScroll(), 'Neon-Stadtplan: kein seitliches Scrollen auf schmalem Bildschirm');
  T.ok(bad.length === 0, 'Neon: alle Dateien laden ' + bad.slice(0, 5).join(' || '));
  await page.context().close();

  // V) Vokabeltraining: verschlüsselte Liste, Schlüssel in der Eltern-Ecke, Runde mit allen Eingabearten,
  //    Fehler-Ablauf, Papier-Probe, Probetest mit Kontroll-Blick, Bericht, Neuladen. Uhr fest: 3 Tage vor dem Test.
  {
    const { encryptJSON } = await import('../js/core/crypto.js');
    const vraw = JSON.parse(readFileSync(new URL('./fixtures/vokabeln-browser.json', import.meta.url), 'utf8'));
    const vblob = JSON.stringify(await encryptJSON(vraw, 'Demo-Schluessel-42', 5000));
    const vp = await newPage(`localStorage.setItem('lernwelt_tuer', String(Date.now() + 400 * 86400000)); localStorage.setItem('lernwelt_test', '1'); if (!localStorage.getItem('lernwelt_v1')) localStorage.setItem('lernwelt_v1', ${JSON.stringify(fixture)});`);
    await vp.route(/data\/vokabeln\/en-gl1\.enc\.json/, r => r.fulfill({ contentType: 'application/json', body: vblob }));
    await vp.clock.setFixedTime(new Date('2026-12-08T15:00:00'));
    await vp.goto(srv.url); await vp.waitForSelector('.hero h1'); await vp.evaluate(() => window.__LW.vocabLoaded);
    T.ok(await vp.$('text=noch gesperrt'), 'Vokabeln: ohne Schlüssel gesperrt');
    await vp.evaluate(() => window.__LW.unlockParents()); await vp.click('[data-act="parents"]');
    await vp.fill('#vkey', 'falsch'); await vp.press('#vkey', 'Enter');
    T.ok(await vp.waitForSelector('#toast >> text=passt nicht', { timeout: 10000 }).catch(() => null), 'Vokabeln: falscher Schlüssel wird abgelehnt');
    await vp.fill('#vkey', 'Demo-Schluessel-42'); await vp.press('#vkey', 'Enter');
    T.ok(await vp.waitForSelector('text=Gelernt bis', { timeout: 10000 }).catch(() => null), 'Vokabeln: richtiger Schlüssel schaltet frei');
    await vp.click('[data-act="home"]');
    T.ok(await vp.waitForSelector('.countdown.vok', { timeout: 3000 }).catch(() => null), 'Vokabeltest-Countdown auf der Startseite');
    const qtxt = await vp.textContent('.quest');
    T.ok(/Vokabeltest-Training/.test(qtxt) && /Vokabeln Englisch/.test(qtxt), 'Tagesquest enthält die Vokabelrunden');
    await vp.click('.qr:has-text("Vokabeltest-Training") [data-act="quest"]');
    const VR = () => vp.evaluate(() => { const r = window.__LW.VS._test.R; return r && r.cur ? { kind: r.cur.kind, rk: r.kind, ans: window.__LW.VS._test.answer(), n: r.m ? r.m.ws.length : 0, spot: r.spot ? r.spot.ans : null, q: r.queue.length } : null; });
    const kinds = new Set(); let wrongDone = false, solved = 0;
    for (let g = 0; g < 120; g++) {
      if (await vp.$('text=Runde beendet')) break;
      const r = await VR(); if (!r) break;
      kinds.add(r.kind);
      if (r.kind === 'intro') { await vp.keyboard.press('Enter'); continue; }
      if (r.kind === 'match') { for (let i = 0; i < r.n; i++) { await vp.click(`.mi[data-i="${i}"]`); await vp.click(`.mc[data-j="${i}"]`); } continue; }
      if (r.kind === 'spot') { await vp.keyboard.press(String(r.spot + 1)); T.ok(await vp.waitForSelector('.fb.ok', { timeout: 3000 }).catch(() => null), 'Fehlerjagd: richtige Schreibweise erkannt'); await vp.keyboard.press('Enter'); continue; }
      if (!wrongDone) {
        await vp.fill('#vin', 'xqzw'); await vp.keyboard.press('Enter');
        T.ok(await vp.waitForSelector('.fb.tip', { timeout: 3000 }).catch(() => null), 'Vokabel falsch: erst ein Tipp');
        await vp.fill('#vin', 'xqzw'); await vp.keyboard.press('Enter');
        T.ok(await vp.waitForSelector('.fb.sol', { timeout: 3000 }).catch(() => null), 'Vokabel zweimal falsch: Lösung wird gezeigt');
        T.ok((await VR()).q === r.q + 1, 'Vokabel kommt ein paar Wörter später nochmal');
        await vp.fill('#vin', r.ans); await vp.keyboard.press('Enter');
        T.ok(await vp.waitForSelector('.fb.ok >> text=abgeschrieben', { timeout: 3000 }).catch(() => null), 'Lösung abschreiben wird geprüft');
        await vp.keyboard.press('Enter'); wrongDone = true; continue;
      }
      await vp.fill('#vin', r.ans);
      if (solved % 2) await vp.keyboard.press('Enter'); else await vp.click('#chk');
      const good = await vp.waitForSelector('.fb.ok', { timeout: 3000 }).catch(() => null);
      T.ok(good, `Vokabel „${r.ans}“ (${r.rk}) über die Oberfläche nicht als richtig erkannt`);
      solved++; await vp.keyboard.press('Enter');
    }
    T.ok(await vp.waitForSelector('text=Runde beendet', { timeout: 3000 }).catch(() => null), 'Vokabelrunde endet mit Ergebnis');
    T.ok(kinds.has('intro') && kinds.has('match') && wrongDone && solved >= 4, `Vokabelrunde: neue Wörter, Zuordnen, Schreiben, Fehler-Ablauf (${[...kinds].join(', ')})`);
    let vs = await vp.evaluate(() => ({ v: window.__LW.S.vocab['en-gl1'], quest: Object.values(window.__LW.S.days).some(d => d.quest.includes('vok-test-en-gl1')) }));
    T.ok(vs.quest, 'Vokabelrunde wird in der Tagesquest abgehakt');
    T.ok(Object.values(vs.v.w).filter(k => k.r > 0).length >= 4 && Object.values(vs.v.w).some(k => k.x > 0), 'Lernstand je Wort gespeichert (richtig und falsch)');
    T.eq(vs.v.upto, 'p194', 'Stand „gelernt bis“ aus dem Inhaltsverzeichnis');
    // Dauertraining: schon gelernte Wörter (bis S. 194) werden direkt abgefragt, ohne Einführung
    await vp.click('[data-act="home"]');
    const testBefore = await vp.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(window.__LW.S.vocab['en-gl1'].w).filter(([k]) => k.startsWith('p195')))));
    await vp.click('.qr:has-text("Dauertraining") [data-act="quest"]');
    let dsteps = 0, dfirst = 0, dintro = 0;
    for (let g = 0; g < 60; g++) {
      if (await vp.$('text=Runde beendet')) break;
      const r = await VR(); if (!r) break;
      if (r.kind === 'intro' || r.kind === 'match') { dintro++; await vp.keyboard.press('Enter'); continue; }
      if (await vp.$('text=Erstabfrage')) dfirst++;
      await vp.fill('#vin', r.ans); await vp.keyboard.press('Enter');
      T.ok(await vp.waitForSelector('.fb.ok', { timeout: 3000 }).catch(() => null), `Dauertraining: „${r.ans}“ richtig erkannt`);
      dsteps++; await vp.keyboard.press('Enter');
    }
    T.ok(await vp.waitForSelector('text=Runde beendet', { timeout: 3000 }).catch(() => null) && dintro === 0 && dsteps >= 5 && dfirst === dsteps, `Dauertraining: ${dsteps} Erstabfragen ohne Einführung`);
    T.ok(await vp.evaluate(before => { const w = window.__LW.S.vocab['en-gl1'].w; return ['p184:dog', 'p184:cat', 'p184:to-play', 'p184:i', 'p194:monday'].every(id => w[id] && w[id].r === 1) && JSON.stringify(Object.fromEntries(Object.entries(w).filter(([k]) => k.startsWith('p195')))) === before; }, testBefore), 'Dauertraining fragt nur Wörter bis S. 194 ab (Buch-Reihenfolge), Testwörter bleiben im Testtraining');

    // Tag vor dem Test: Papier-Probe und Probetest
    await vp.clock.setFixedTime(new Date('2026-12-10T15:00:00'));
    await vp.evaluate(() => window.__LW.home());
    await vp.click('.countdown.vok [data-act="vhub"]');
    await vp.click('li:has-text("Papier-Probe") [data-act="vtest"]');
    const nPaper = await vp.locator('.vpaper li').count(); T.ok(nPaper === 6, `Papier-Probe mit allen Testwörtern (${nPaper})`);
    await vp.click('[data-act="vpaperrev"]');
    for (let i = 0; i < nPaper; i++) await vp.click(`[data-act="vpapermark"][data-i="${i}"][data-v="${i === 0 ? 0 : 1}"]`);
    await vp.click('[data-act="vpaperdone"]');
    T.ok(await vp.waitForSelector(`text=${nPaper - 1} von ${nPaper} richtig`, { timeout: 3000 }).catch(() => null), 'Papier-Probe: Selbstkontrolle wird gezählt');
    await vp.click('[data-act="vhub"]');
    await vp.click('li:has-text("Probetest") [data-act="vtest"]');
    const pw2 = await vp.evaluate(() => window.__LW.VS._test.R.ws.map(w => w.en));
    for (let i = 0; i < pw2.length; i++) await vp.fill(`.vprobe .inp[data-i="${i}"]`, i === 1 ? pw2[i].toUpperCase() + 'x' : pw2[i]);
    await vp.click('[data-act="vprobectl"]');
    T.ok(await vp.waitForSelector('.ctrl', { timeout: 3000 }).catch(() => null), 'Probetest: Kontroll-Blick vor dem Abgeben');
    await vp.click('[data-act="vprobedone"]');
    T.ok(await vp.waitForSelector('text=Noten-Prognose', { timeout: 3000 }).catch(() => null), 'Probetest zeigt Noten-Prognose');
    vs = await vp.evaluate(() => window.__LW.S.vocab['en-gl1']);
    T.ok(vs.probes.length === 1 && vs.probes[0].right === pw2.length - 1 && vs.probes[0].wrong.length === 1, 'Probetest: falsch ist falsch, Ergebnis gespeichert');
    T.ok(await vp.$('[data-act="vprobeerr"]'), 'Probetest: Fehlerwörter direkt üben');
    const vrep = await vp.evaluate(() => window.__LW.buildReport());
    T.ok(vrep.vokabeln && vrep.vokabeln['en-gl1'] && vrep.vokabeln['en-gl1'].probetests.length === 1 && vrep.vokabeln['en-gl1'].schwer.length >= 1, 'Bericht für Claude enthält den Vokabel-Lernstand');
    // Neu laden: Schlüssel und Lernstand bleiben
    await vp.reload(); await vp.waitForSelector('.hero h1'); await vp.evaluate(() => window.__LW.vocabLoaded);
    T.ok(await vp.evaluate(() => window.__LW.VS.ready()) && await vp.$('.countdown.vok'), 'Vokabeln nach Neuladen weiter freigeschaltet');
    T.eq(await vp.evaluate(() => window.__LW.S.vocab['en-gl1'].probes.length), 1, 'Vokabel-Lernstand nach Neuladen erhalten');
    // Eltern: eigenen Vokabeltest eintragen
    await vp.evaluate(() => window.__LW.unlockParents()); await vp.click('[data-act="parents"]');
    await vp.fill('#vtdate', '2026-12-18'); await vp.click('[data-act="vtsec"][data-s="p194"]'); await vp.click('[data-act="vtsave"]');
    T.ok(await vp.evaluate(() => window.__LW.S.vocab['en-gl1'].tests.some(t => t.date === '2026-12-18' && t.secs[0] === 'p194')), 'Eltern-Ecke: Vokabeltest eintragen');
    await vp.setViewportSize({ width: 390, height: 800 });
    T.ok(await vp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Eltern-Ecke mit Vokabeln: kein seitliches Scrollen');
    await vp.evaluate(() => window.__LW.home()); await vp.click('.countdown.vok [data-act="vhub"]');
    T.ok(await vp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Vokabel-Übersicht: kein seitliches Scrollen auf schmalem Bildschirm');
    await vp.context().close();
  }

  // W) Latein am Tag vor dem Test: Turbo-Tagesquest, Vokabeln ohne Längenstriche, Lernform, Bedeutung erkennen, Turbo-Lektion
  {
    const { encryptJSON } = await import('../js/core/crypto.js');
    const { plain } = await import('../js/vocab/engine.js');
    const enb = JSON.stringify(await encryptJSON(JSON.parse(readFileSync(new URL('./fixtures/vokabeln-browser.json', import.meta.url), 'utf8')), 'Demo-Schluessel-42', 5000));
    const lab = JSON.stringify(await encryptJSON(JSON.parse(readFileSync(new URL('./fixtures/vokabeln-latein-demo.json', import.meta.url), 'utf8')), 'Demo-Schluessel-42', 5000));
    const lp = await newPage(`localStorage.setItem('lernwelt_tuer', String(Date.now() + 400 * 86400000)); localStorage.setItem('lernwelt_test', '1'); if (!localStorage.getItem('lernwelt_v1')) localStorage.setItem('lernwelt_v1', ${JSON.stringify(fixture)});`);
    await lp.route(/data\/vokabeln\/en-gl1\.enc\.json/, r => r.fulfill({ contentType: 'application/json', body: enb }));
    await lp.route(/data\/vokabeln\/la-cursus\.enc\.json/, r => r.fulfill({ contentType: 'application/json', body: lab }));
    await lp.clock.setFixedTime(new Date('2026-12-13T10:00:00'));
    await lp.goto(srv.url); await lp.waitForSelector('.hero h1'); await lp.evaluate(() => window.__LW.vocabLoaded);
    await lp.evaluate(() => window.__LW.unlockParents()); await lp.click('[data-act="parents"]');
    await lp.fill('#vkey', 'Demo-Schluessel-42'); await lp.press('#vkey', 'Enter');
    await lp.waitForSelector('text=Gelernt bis', { timeout: 10000 });
    await lp.click('[data-act="home"]');
    const q = await lp.textContent('.quest');
    T.ok(/Latein-Test Lektion 1–2/.test(q) && /Turbo-Lektion 1 von 6/.test(q) && /Probe-Arbeit/.test(q) && !/Vokabeln Latein \(Dauertraining\)/.test(q), 'Latein morgen: Tagesquest mit Vokabeltest-Training, 6 Turbo-Lektionen und Generalprobe');
    T.ok(/Morgen/.test(await lp.textContent('.countdown')), 'Countdown zeigt den Latein-Test morgen');
    await lp.click('.qr:has-text("Latein-Test Lektion") [data-act="quest"]');
    const VR = () => lp.evaluate(() => { const r = window.__LW.VS._test.R; return r && r.cur ? { kind: r.cur.kind, ans: window.__LW.VS._test.answer(), mean: window.__LW.VS._test.mean() } : null; });
    let n = 0, short = false;
    for (let g = 0; g < 40; g++) {
      if (await lp.$('text=Runde beendet')) break;
      const r = await VR(); if (!r) break;
      T.eq(r.kind, 'type', 'Latein-Test morgen: Wörter werden direkt abgefragt');
      let a = plain(r.ans); if (!short && /, /.test(a)) { a = a.split(', ')[0]; short = true; }
      await lp.fill('#vin', a); await lp.keyboard.press('Enter');
      T.ok(await lp.waitForSelector('.fb.ok', { timeout: 3000 }).catch(() => null), `Latein „${a}“ ohne Längenstriche richtig`);
      if (a !== plain(r.ans)) T.ok(await lp.$('.fb.ok >> text=Lernform'), 'nur Infinitiv: Hinweis auf die Lernform');
      n++; await lp.keyboard.press('Enter');
    }
    T.ok(n === 9 && short, `Latein-Test: alle ${n} Wörter abgefragt`);
    // Turbo-Lektion aus der Tagesquest
    await lp.click('[data-act="home"]'); await lp.click('.qr:has-text("Turbo-Lektion 1 von 6") [data-act="quest"]');
    T.ok(/Tor der Rufer/.test(await lp.textContent('.story')), 'Turbo-Lektion 1 öffnet das erste Latein-Level');
    await lp.keyboard.press('Enter');
    const tl = await playUntilEnd(lp, {});
    T.ok(tl.n >= 7 && tl.examples >= 1, `Turbo-Lektion gespielt (${tl.n} Aufgaben, ${tl.examples} Lösungsbeispiele)`);
    T.ok(await lp.evaluate(() => Object.values(window.__LW.S.days).some(d => d.quest.includes('turbo0')) && window.__LW.S.packs['latein-konjugation'].lv['0-0'].done), 'Turbo-Lektion abgehakt und Level geschafft');
    // Am nächsten Tag: Dauertraining mischt Schreiben und Bedeutung erkennen
    await lp.clock.setFixedTime(new Date('2026-12-15T15:00:00')); await lp.evaluate(() => window.__LW.home());
    await lp.click('.acts [data-act="vhub"]'); await lp.evaluate(() => window.__LW.VS.acts.vhub({ p: 'la-cursus' })); await lp.click('[data-act="vdaily"]');
    let means = 0;
    for (let g = 0; g < 40; g++) {
      if (await lp.$('text=Runde beendet')) break;
      const r = await VR(); if (!r) break;
      if (r.kind === 'mean') { await lp.keyboard.press(String(r.mean + 1)); T.ok(await lp.waitForSelector('.fb.ok', { timeout: 3000 }).catch(() => null), 'Bedeutung erkennen: richtig'); means++; await lp.keyboard.press('Enter'); continue; }
      await lp.fill('#vin', plain(r.ans)); await lp.keyboard.press('Enter'); await lp.waitForSelector('.fb.ok', { timeout: 3000 }); await lp.keyboard.press('Enter');
    }
    T.ok(await lp.$('text=Runde beendet'), 'Latein-Dauertraining endet');
    T.ok(!(await lp.evaluate(() => document.body.innerHTML.includes('vsaycur'))), 'Latein: kein Vorlese-Knopf');
    T.ok(means >= 1, `Latein: Bedeutung erkennen kam vor (${means}×)`);
    await lp.context().close();
  }
} catch (e) { T.ok(false, 'Abbruch: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
T.ok(errors.length === 0, 'keine Fehler in der Browser-Konsole: ' + errors.slice(0, 5).join(' || '));
await browser.close(); srv.close();
process.exitCode = T.done() ? 0 : 1;
