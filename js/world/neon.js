// Theme „Neon-Distrikt 7“ (Nachtarena): Bilder und Bildschirm-Aufbau, die es nur in dieser Welt gibt.
// Nur Darstellung. Abläufe, Prüfung und Spielstand bleiben im Kern (app.js, core/).
import { esc } from '../core/ui.js';

const IMG = 'img/neon/';
export const isNeon = () => document.documentElement.dataset.world === 'neon';

// Distrikte auf dem Stadtplan: Punkt (x/y in % des Bildes) und Nebel-Fläche, solange der Distrikt versiegelt ist
const DISTRICTS = {
  mathe: { code: 'MA', x: 46, y: 38, bh: 24 },
  englisch: { code: 'EN', x: 21, y: 23, bh: 30, fog: [2, 6, 37, 40] },
  latein: { code: 'LA', x: 63, y: 21, bh: 36, fog: [51, 6, 31, 36] },
  neben: { code: 'SF', x: 27, y: 62, bh: 30, fog: [1, 42, 44, 52] },
  deutsch: { code: 'DE', x: 56.5, y: 66, bh: 30, fog: [45, 50, 36, 46] },
};
const BOSS_AT = { x: 87.5, y: 45, bh: 30 };

const FACES = {
  fokus: ['gesicht-fokus.webp', 'konzentriert'],
  treffer: ['gesicht-treffer.webp', 'grinst'],
  fehler: ['gesicht-fehler.webp', 'ist geschockt'],
  boss: ['boss-kopf.webp', 'Der Boss'],
  vex: ['vex-kopf.webp', 'Vex'],
};
const LINES = {
  fokus: ['Konzentration. Erst lesen, dann rechnen.', 'Nächste Aufgabe. Ruhig bleiben.', 'Einheit checken, dann los.', 'Was ist gesucht? Erst das klären.'],
  treffer: ['Genau so!', 'Sauber. Weiter.', 'Sync! Das sitzt.', 'Kern stabil.'],
  combo: ['Combo läuft. Nicht nachlassen.', 'Keiner hält dich gerade auf.'],
  fehler: ['Uff. Nochmal genau hinsehen.', 'Kurz durchatmen. Vex hat einen Tipp.', 'Daneben. Lies die Frage nochmal.'],
  boss: ['Du willst mich besiegen? Viel Glück.', 'Ein Fehler, und dein Herz ist weg.', 'Ich verdrehe jedes Komma.', 'Lies genau. Oder auch nicht.'],
  bosshit: ['ERR… ERROR!', 'Grrr. Treffer.', 'Mein Code bröckelt!'],
  bosswin: ['HA! Ein Herz weniger.', 'Zu schnell abgeschickt?'],
  example: ['Schau genau hin. Gleich bist du dran.'],
};
const pick = a => a[Math.floor(Math.random() * a.length)];

// Einzelbilder für Story-Panels und Ergebnisse. Außerhalb dieser Welt: nichts.
export function art(kind, opt = '') {
  if (!isNeon()) return '';
  if (kind === 'vex') return `<img class="n-vex" src="${IMG}vex.webp" alt="Vex, dein Mentor, mit Funk-Headset" width="600" height="656">`;
  if (kind === 'boss') return `<img class="n-boss" src="${IMG}boss.webp" alt="Glitch-Wirrwarr, ein Wesen aus Kabeln und zerbrochenem Code" width="640" height="799">`;
  if (kind === 'face') { const f = FACES[opt] || FACES.fokus; return `<img class="n-face${opt === 'down' ? ' down' : ''}" src="${IMG}${opt === 'down' ? FACES.boss[0] : f[0]}" alt="" width="360" height="360">`; }
  return '';
}

// Seitenleiste im Spiel: Gesicht und eine Zeile. Rein dekorativ, Rückmeldung steht im Aufgaben-Panel.
export function side(kind) {
  if (!isNeon()) return '';
  const k = FACES[kind] ? kind : 'fokus';
  return `<aside class="n-side" aria-hidden="true"><div class="n-facebox${k === 'boss' ? ' boss' : ''}" id="nfacebox"><img id="nface" src="${IMG}${FACES[k][0]}" alt="" width="360" height="360"></div><p class="n-say" id="nsay">${esc(pick(LINES[kind] || LINES.fokus))}</p></aside>`;
}
export function mood(kind) {
  const img = document.getElementById('nface'); if (!img) return;
  const face = kind === 'bosshit' || kind === 'bosswin' ? 'boss' : kind === 'combo' ? 'treffer' : kind;
  img.src = IMG + (FACES[face] || FACES.fokus)[0];
  const say = document.getElementById('nsay'); if (say) say.textContent = pick(LINES[kind] || LINES.fokus);
  const box = document.getElementById('nfacebox');
  if (box && (kind === 'bosshit' || kind === 'fehler')) { box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit'); }
}

function splitName(n) {
  const s = String(n || '');
  if (s.length < 8 || /\s/.test(s)) return `<span>${esc(s)}</span>`;
  const h = Math.ceil(s.length / 2);
  return `<span>${esc(s.slice(0, h))}</span><span class="o">${esc(s.slice(h))}</span>`;
}

// Startseite: Name und Rang links, Tagesquest als Hologramm, Menü; rechts der Held
export function home(c) {
  const roundsHTML = c.rounds.map((r, i) => {
    const done = c.done.has(r.id), next = !done && i === c.nextIdx;
    return `<button class="qr${done ? ' done' : ''}${next ? ' next' : ''}" data-act="quest" data-id="${esc(r.id)}"><span class="qn">${done ? '✓' : i + 1}</span><span class="qt"><b>${esc(r.name)}</b><span>${esc(r.desc)}</span></span><span class="go">${done ? 'NOCHMAL' : next ? 'START ▸' : '▸'}</span></button>`;
  }).join('');
  return `${c.prolog}<section class="pn hero n-home">
  <header class="n-top"><span class="n-brand"><i aria-hidden="true"></i>${esc(c.setName)}</span><nav class="acts n-menu" aria-label="Hauptmenü">${c.menu}</nav></header>
  <div class="n-left">
    <p class="n-tag">Runner-Profil${c.title ? ' · ' + esc(c.title) : ''}</p>
    <h1 class="n-name">${splitName(c.name)}</h1>
    <div class="n-rank"><span class="n-lv">${esc(c.rank.name)}</span><span class="n-xp" role="progressbar" aria-label="Fortschritt zum nächsten Rang" aria-valuenow="${c.pct}" aria-valuemin="0" aria-valuemax="100"><b style="width:${c.pct}%"></b></span><span class="n-xpn">${c.xp} XP${c.rank.next ? ` · noch ${Math.max(0, c.rank.to - c.xp)} bis „${esc(c.rank.next)}“` : ''}${c.mastery ? ' · ' + esc(c.mastery) : ''}</span></div>
    ${c.countdown}
    <div class="n-holo"><div class="n-qhead"><b>Tagesquest</b><span>${c.nDone}/${c.rounds.length} Runden · ca. ${c.minutes} min</span></div><div class="quest">${roundsHTML}</div>${c.allDone ? '<p class="n-done">Tagesquest geschafft. Alles Weitere ist Bonus.</p>' : ''}</div>
  </div>
  <div class="n-art" aria-hidden="true"><img src="${IMG}held.webp" alt="" width="1024" height="1536"></div>
  </section>`;
}

// Stadtplan: jeder Distrikt ist ein Fach. Versiegelte Distrikte liegen im Dunkeln.
export function map(c) {
  const pins = [], fogs = [];
  c.subjects.forEach((s, i) => {
    const d = DISTRICTS[s.id]; if (!d) return;
    if (!s.open && d.fog) fogs.push(`<div class="n-fog" style="left:${d.fog[0]}%;top:${d.fog[1]}%;width:${d.fog[2]}%;height:${d.fog[3]}%"></div>`);
    pins.push(`<button class="n-pin${s.open ? (s.id === c.current ? ' now' : '') : ' lock'}" data-act="${s.open ? 'isle' : 'sealed'}" data-s="${s.id}" style="--x:${d.x}%;--y:${d.y}%;--bh:${d.bh}px;--d:${.3 + i * .07}s" aria-label="${esc(s.name)}, ${esc(s.subject)}${s.open ? '' : ', versiegelt'}"><span class="plate"><em>${d.code}</em><b>${esc(s.name)}</b><small>${s.open ? esc(s.subject) : '🔒 versiegelt'}</small></span><i class="beam"></i><i class="dot"></i></button>`);
  });
  const ex = c.exam;
  pins.push(`<button class="n-pin boss right" data-act="training" style="--x:${BOSS_AT.x}%;--y:${BOSS_AT.y}%;--bh:${BOSS_AT.bh}px;--d:.7s" aria-label="Glitch-Festung: Arbeiten und Tests${ex ? ', ' + esc(ex.title) + ' in ' + ex.dl + ' Tagen' : ''}"><span class="plate"><em>${ex ? 'T-' + ex.dl : '!!'}</em><b>Glitch-Festung</b><small>Arbeiten und Tests</small></span><i class="beam"></i><i class="dot"></i></button>`);
  return `<div class="n-map">
  <div class="n-mapbox"><div class="n-mapfloat"><img src="${IMG}stadtplan.webp" alt="Stadtplan von Neon-Distrikt 7: leuchtende Distrikte um einen zentralen Turm, verbunden durch Lichtbahnen" width="1520" height="957">${fogs.join('')}${pins.join('')}</div></div>
  <aside class="pn n-panel">${c.panel}<p class="n-foot">${c.openCount} von ${c.subjects.length} Distrikten offen${ex ? ` · ${esc(ex.title)} in ${ex.dl} Tagen` : ''}</p></aside>
  </div>`;
}
