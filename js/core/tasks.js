// Aufgaben-Ansichten: Darstellung, Bedienung (alles per Antippen und Tastatur) und Auswertung.
// Aufgabentypen: fill (Eintippen, auch als Tabelle und Diktat), choice, order, match, cloze, line, mark, steps.
import { esc } from './ui.js';
import { checkField, fieldText, parseNum, nearMissNum } from './check.js';

export const isField = p => p && typeof p === 'object';

export function newTaskState(t) {
  return { sel: [], pairs: {}, selL: null, selR: null, bank: null, gaps: [], gapTarget: null, line: null, marks: [], stage: 0, pre: null };
}

function fieldInput(p, i, disabled) {
  const w = p.acc ? Math.max(8, Math.max(...p.acc.map(a => a.length)) + 2) : Math.max(5, (p.w || 2) + 2);
  return `<span class="fw"><input class="inp" data-i="${i}" ${p.acc ? 'inputmode="text" autocapitalize="off"' : 'inputmode="decimal"'} autocomplete="off" spellcheck="false" style="width:${w}ch" aria-label="Antwortfeld ${i + 1}${p.suf ? ' in ' + esc(p.suf) : ''}"${disabled ? ' disabled' : ''}>${p.suf ? `<span class="suf">${p.suf}</span>` : ''}</span>`;
}
function partsHTML(parts, offset = 0, disabled = false) {
  let fi = offset;
  return `<div class="eq">` + parts.map(p => isField(p) ? fieldInput(p, fi++, disabled) : `<span>${p}</span>`).join('') + `</div>`;
}

export function lineSVG(t, pos, mark) {
  const W = 860, X0 = 30, X1 = 830, n = t.ticks, dx = (X1 - X0) / n;
  let s = `<line class="tk" x1="${X0}" y1="70" x2="${X1}" y2="70" stroke-width="3"/>`;
  for (let i = 0; i <= n; i++) {
    const x = X0 + i * dx, big = i % t.major === 0, mid = t.mid && i % t.mid === 0;
    s += `<line class="tk" x1="${x}" y1="${big ? 44 : mid ? 54 : 60}" x2="${x}" y2="70" stroke-width="${big ? 3 : mid ? 2.2 : 1.5}"/>`;
    if (t.labels[i] != null) s += `<text class="lab" x="${x}" y="96" text-anchor="middle">${esc(t.labels[i])}</text>`;
  }
  if (pos != null) { const x = X0 + pos * dx; s += `<path class="cur" d="M${x} 66 l-11 -24 h22 Z"/><line x1="${x}" y1="20" x2="${x}" y2="70" stroke="var(--acc)" stroke-width="3"/>`; }
  if (mark != null) { const x = X0 + mark * dx; s += `<path class="ok" d="M${x} 74 l-11 24 h22 Z"/>`; }
  s += `<rect class="hit" x="0" y="0" width="${W}" height="110"/>`;
  return `<svg viewBox="0 0 ${W} 110" aria-hidden="true">${s}</svg>`;
}

export function renderBody(t, st, boss) {
  let inner = '';
  if (t.say) inner += `<div class="row" style="margin-top:4px"><button class="btn say" data-act="say" aria-label="Vorlesen">🔊</button><button class="linkbtn" data-act="sayshow">Kein Ton? Text zeigen</button><span id="saytxt" class="mut"></span></div>`;
  if (t.kind === 'fill') {
    if (t.table) {
      inner += `<div class="scroll"><table class="tbl"><thead><tr>${t.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.table.rows.map(r => `<tr>${r.map(c => c.f != null ? `<td>${fieldInput(Object.assign({}, t.parts[c.f], { suf: '' }), c.f)}</td>` : `<td>${c.txt}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    } else inner += partsHTML(t.parts);
  } else if (t.kind === 'choice') {
    inner += `<div class="opts${t.sym ? ' sym' : ''}">` + t.opts.map((o, i) => `<button class="opt" data-act="opt" data-i="${i}"><kbd>${i + 1}</kbd><span>${o}</span></button>`).join('') + `</div>`;
  } else if (t.kind === 'order') {
    inner += `<div class="slots" id="slots"></div><div class="chips" id="chips"></div>`;
  } else if (t.kind === 'match') {
    inner += `<div class="match"><div>${t.left.map((l, i) => `<button class="mi" data-act="ml" data-i="${i}"><span>${esc(l)}</span><span class="mv" id="mv${i}"></span></button>`).join('')}</div><div>${t.right.map((r, j) => `<button class="mc" data-act="mr" data-j="${j}">${r}</button>`).join('')}</div></div>`;
  } else if (t.kind === 'cloze') {
    inner += `<div class="cloze" id="cloze"></div><div class="bank" id="bank"></div>`;
  } else if (t.kind === 'line') {
    inner += `<div class="lineW" id="line" tabindex="0" role="slider" aria-label="Stelle wählen" aria-valuemin="0" aria-valuemax="${t.ticks}"></div><p class="linehelp">Antippen oder mit den Pfeiltasten ← → verschieben (mit Umschalt große Schritte). Enter prüft.</p>`;
  } else if (t.kind === 'mark') {
    inner += `<div class="marks${t.lines ? '' : ' inline'}">` + t.tokens.map((w, i) => `<button class="mk" data-act="mk" data-i="${i}">${w}</button>`).join('') + `</div>`;
  } else if (t.kind === 'steps') {
    let off = 0;
    inner += t.stages.map((sg, k) => { const h = `<div class="stg ${k < st.stage ? 'done' : k === st.stage ? 'act' : 'wait'}" data-stage="${k}"><p>${k + 1}. ${sg.q}</p>${partsHTML(sg.parts, off, k !== st.stage)}</div>`; off += sg.parts.filter(isField).length; return h; }).join('');
  }
  const needsCheck = t.kind !== 'choice' || boss;
  return inner + (needsCheck ? `<div class="row"><button class="btn red" data-act="check" id="chk">${boss ? 'Abgeben' : 'Prüfen'} <small>Enter</small></button></div>` : '');
}

export function mount(root, t, st) {
  if (t.kind === 'order') drawOrder(root, t, st);
  if (t.kind === 'match') drawMatch(root, t, st);
  if (t.kind === 'cloze') drawCloze(root, t, st);
  if (t.kind === 'line') drawLine(root, t, st);
  if (t.kind === 'mark') drawMarks(root, t, st);
  const f = root.querySelector('.inp:not([disabled])'); if (f) f.focus({ preventScroll: true });
  else if (t.kind === 'line') root.querySelector('#line').focus({ preventScroll: true });
}

export function drawOrder(root, t, st) {
  root.querySelector('#slots').innerHTML = st.sel.length ? st.sel.map((i, k) => `${k ? `<span class="sep">${t.asc ? '<' : '>'}</span>` : ''}<button class="ck" data-act="unord" data-k="${k}"><sup>${k + 1}.</sup>${t.items[i]}</button>`).join('') : `<span class="ph">Tippe unten die ${t.asc ? 'kleinste' : 'größte'} Angabe zuerst an.</span>`;
  root.querySelector('#chips').innerHTML = t.items.map((it, i) => st.sel.includes(i) ? '' : `<button class="ck" data-act="ord" data-i="${i}">${it}</button>`).join('');
}
export function drawMatch(root, t, st) {
  t.left.forEach((l, i) => { root.querySelector('#mv' + i).innerHTML = st.pairs[i] != null ? t.right[st.pairs[i]] : ''; root.querySelector(`.mi[data-i="${i}"]`).classList.toggle('sel', st.selL === i); });
  const used = new Set(Object.values(st.pairs));
  root.querySelectorAll('.mc').forEach(b => { const j = +b.dataset.j; b.classList.toggle('used', used.has(j)); b.classList.toggle('sel', st.selR === j); });
}
export function drawCloze(root, t, st) {
  root.querySelector('#cloze').innerHTML = t.seg.map(s => typeof s === 'string' ? s : `<button class="gap${st.gaps[s.gap] != null ? ' fill' : ''}${st.gapTarget === s.gap ? ' target' : ''}" data-act="gap" data-i="${s.gap}" aria-label="Lücke ${s.gap + 1}">${st.gaps[s.gap] != null ? esc(t.bank[st.gaps[s.gap]]) : '&nbsp;'}</button>`).join('');
  root.querySelector('#bank').innerHTML = t.bank.map((w, i) => `<button class="ck${st.bank === i ? ' sel' : ''}" data-act="bank" data-i="${i}">${esc(w)}</button>`).join('');
}
export function drawLine(root, t, st, mark) {
  const el = root.querySelector('#line'); el.innerHTML = lineSVG(t, st.line, mark);
  el.setAttribute('aria-valuenow', st.line ?? 0);
}
export function drawMarks(root, t, st) {
  root.querySelectorAll('.mk').forEach(b => b.classList.toggle('on', st.marks.includes(+b.dataset.i)));
}

// Antippen-Logik der Typen. Gibt true zurück, wenn etwas geändert wurde.
export function interact(root, t, st, act, d) {
  if (act === 'ord') { st.sel.push(+d.i); drawOrder(root, t, st); }
  else if (act === 'unord') { st.sel.splice(+d.k, 1); drawOrder(root, t, st); }
  else if (act === 'ml') { const i = +d.i; if (st.selR != null) { for (const k in st.pairs) if (st.pairs[k] === st.selR) delete st.pairs[k]; st.pairs[i] = st.selR; st.selR = null; } else if (st.pairs[i] != null && st.selL !== i) { delete st.pairs[i]; st.selL = i; } else st.selL = st.selL === i ? null : i; drawMatch(root, t, st); }
  else if (act === 'mr') { const j = +d.j; if (st.selL != null) { for (const k in st.pairs) if (st.pairs[k] === j) delete st.pairs[k]; st.pairs[st.selL] = j; st.selL = null; } else st.selR = st.selR === j ? null : j; drawMatch(root, t, st); }
  else if (act === 'bank') { const i = +d.i; if (st.gapTarget != null) { st.gaps[st.gapTarget] = i; st.gapTarget = null; st.bank = null; } else st.bank = st.bank === i ? null : i; drawCloze(root, t, st); }
  else if (act === 'gap') { const g = +d.i; if (st.bank != null) { st.gaps[g] = st.bank; st.bank = null; st.gapTarget = null; } else if (st.gaps[g] != null) { st.gaps[g] = null; st.gapTarget = g; } else st.gapTarget = st.gapTarget === g ? null : g; drawCloze(root, t, st); }
  else if (act === 'mk') { const i = +d.i; if (t.ans.length === 1) st.marks = st.marks[0] === i ? [] : [i]; else st.marks = st.marks.includes(i) ? st.marks.filter(x => x !== i) : [...st.marks, i]; drawMarks(root, t, st); }
  else return false;
  return true;
}
function nextEmptyGap(t, st) { for (let g = 0; g < t.gaps.length; g++) if (st.gaps[g] == null) return g; return null; }

export function linePick(root, t, st, clientX) {
  const svg = root.querySelector('#line svg'); const r = svg.getBoundingClientRect();
  const x = (clientX - r.left) / r.width * 860;
  st.line = Math.max(0, Math.min(t.ticks, Math.round((x - 30) / (800 / t.ticks))));
  drawLine(root, t, st);
}
export function lineKey(root, t, st, key, shift) {
  const step = shift ? t.major : 1;
  if (st.line == null) st.line = 0;
  if (key === 'ArrowRight' || key === 'ArrowUp') st.line = Math.min(t.ticks, st.line + step);
  else if (key === 'ArrowLeft' || key === 'ArrowDown') st.line = Math.max(0, st.line - step);
  else if (key === 'Home') st.line = 0; else if (key === 'End') st.line = t.ticks;
  else return false;
  drawLine(root, t, st); return true;
}

// Felder, die gerade gelten (bei Schritt-Aufgaben nur die aktuelle Stufe)
export function activeFields(t, st) {
  if (t.kind === 'steps') { let off = 0; for (let k = 0; k < st.stage; k++) off += t.stages[k].parts.filter(isField).length; return { fields: t.stages[st.stage].parts.filter(isField), off }; }
  return { fields: (t.parts || []).filter(isField), off: 0 };
}

export function evaluate(root, t, st) {
  if (t.kind === 'fill' || t.kind === 'steps') {
    const { fields, off } = activeFields(t, st);
    const raws = fields.map((_, k) => root.querySelector(`.inp[data-i="${k + off}"]`).value);
    const res = fields.map((p, k) => checkField(p, raws[k]));
    if (res.every(r => r.empty)) return { empty: 1 };
    if (res.some(r => r.invalid)) return { msg: 'Bitte nur Zahlen eintippen (Komma ist erlaubt).' };
    const okEach = res.map(r => !!r.ok);
    const given = fields.map((p, k) => (raws[k].trim() || '–') + (p.suf && !p.acc ? (p.suf === ':' ? ':' : ' ' + p.suf) : '')).join(' ').replace(/ :/g, ':');
    const vals = res.map(r => r.v);
    const nearMiss = fields.length === 1 && !okEach[0] && (fields[0].acc ? res[0].dist === 1 || res[0].caseOnly : nearMissNum(vals[0], fields[0].ans));
    return { ok: okEach.every(Boolean), okEach, given, vals, fields, off, nearMiss, partlyRight: okEach.some(Boolean) && !okEach.every(Boolean) };
  }
  if (t.kind === 'choice') { if (st.pre == null) return { msg: 'Erst eine Antwort antippen.' }; return { ok: st.pre === t.ans, given: t.opts[st.pre] }; }
  if (t.kind === 'order') { if (st.sel.length < t.items.length) return { msg: 'Erst alle Kärtchen in eine Reihenfolge bringen.' }; const ok = st.sel.every((x, k) => x === t.ord[k]); const right = st.sel.filter((x, k) => x === t.ord[k]).length; return { ok, given: st.sel.map(i => t.items[i]).join(t.asc ? ' < ' : ' > '), nearMiss: !ok && right >= t.items.length - 2 }; }
  if (t.kind === 'match') { if (Object.keys(st.pairs).length < t.left.length) return { msg: 'Ordne erst jedem Gegenstand eine Angabe zu.' }; const ok = t.left.every((l, i) => st.pairs[i] === t.pairs[i]); return { ok, given: t.left.map((l, i) => l + ' – ' + t.right[st.pairs[i]]).join('; ') }; }
  if (t.kind === 'cloze') {
    if (t.gaps.some((_, g) => st.gaps[g] == null)) return { msg: 'Füll erst alle Lücken.' };
    const okEach = t.gaps.map((w, g) => t.bank[st.gaps[g]] === w);
    return { ok: okEach.every(Boolean), okEach, given: t.gaps.map((_, g) => t.bank[st.gaps[g]]).join(' | '), partlyRight: okEach.some(Boolean) };
  }
  if (t.kind === 'line') { if (st.line == null) return { msg: 'Tippe erst eine Stelle an.' }; const d = Math.abs(st.line - t.ans); return { ok: d === 0, given: 'Strich ' + st.line, nearMiss: d === 1, lineOff: st.line - t.ans }; }
  if (t.kind === 'mark') {
    if (!st.marks.length) return { msg: 'Tippe erst an, was du markieren willst.' };
    const a = [...t.ans].sort().join(), g = [...st.marks].sort().join();
    return { ok: a === g, given: st.marks.map(i => t.tokens[i]).join(' | ') };
  }
  return {};
}

export function showMarks(root, t, st, r) {
  if (r.okEach && (t.kind === 'fill' || t.kind === 'steps')) r.okEach.forEach((ok, k) => { const e = root.querySelector(`.inp[data-i="${k + r.off}"]`); e.classList.toggle('bad', !ok); e.classList.toggle('good', ok); });
  if (r.okEach && t.kind === 'cloze') root.querySelectorAll('.gap').forEach(b => { const g = +b.dataset.i; b.classList.toggle('bad', !r.okEach[g]); b.classList.toggle('good', r.okEach[g]); });
}

export function revealSolution(root, t, st) {
  if (t.kind === 'choice') root.querySelector(`.opt[data-i="${t.ans}"]`)?.classList.add('yes');
  if (t.kind === 'line') drawLine(root, t, st, t.ans);
  if (t.kind === 'mark') root.querySelectorAll('.mk').forEach(b => { const i = +b.dataset.i; if (t.ans.includes(i)) b.classList.add('yes'); else if (st.marks.includes(i)) b.classList.add('no'); });
}

export function lock(root) {
  root.querySelectorAll('.inp').forEach(e => (e.disabled = true));
  root.querySelectorAll('#chk,.opt,.ck,.mi,.mc,.gap,.mk').forEach(e => (e.disabled = true));
  const l = root.querySelector('#line'); if (l) l.dataset.locked = '1';
}

// Gezielter Tipp nach dem ersten Fehler (zusätzlich zum allgemeinen Tipp der Aufgabe)
export function smartHint(t, r) {
  if (t.kind === 'line' && r.lineOff) return { msg: `Du liegst ${Math.abs(r.lineOff)} kleine${Math.abs(r.lineOff) > 1 ? '' : 'n'} Strich${Math.abs(r.lineOff) > 1 ? 'e' : ''} zu weit ${r.lineOff > 0 ? 'rechts' : 'links'}. Zähl nochmal genau.` };
  if (!r.vals || !r.fields) return null;
  const fs = r.fields;
  if (fs.some(p => p.acc)) { const k = fs.findIndex((p, i) => p.acc && !r.okEach[i]); if (k >= 0 && r.nearMiss) return { msg: 'Ganz knapp! Schau dir die Schreibweise Buchstabe für Buchstabe an (Groß/klein, Umlaute).' }; return null; }
  if (t.sys === 'time' && fs.length > 1 && fs.some((p, k) => !p.mod && r.vals[k] >= 60 && /^(min|s)$/.test(p.suf))) return { msg: 'Bei dir stehen 60 oder mehr Minuten bzw. Sekunden. Daraus wird eine volle Stunde bzw. Minute!', method: true };
  if (fs.length === 1) {
    const g = r.vals[0], a = fs[0].ans;
    if (g && a && g !== a) {
      const L = Math.log10(Math.abs(a / g));
      if (Math.abs(L - Math.round(L)) < 1e-9 && Math.round(L) !== 0) { const k = Math.abs(Math.round(L)); return { msg: `Deine Ziffern stimmen schon! Aber deine Zahl ist ${10 ** k}-mal zu ${g > a ? 'groß' : 'klein'}. Zähl die Stufen auf der Einheiten-Treppe nochmal.`, method: true }; }
      if (t.sys === 'time' && Math.abs(g - a) % 40 === 0 && g > a) return { msg: 'Achtung: Hast du mit 100 statt mit 60 gerechnet? 1 h = 60 min!', method: true };
      if (nearMissNum(g, a)) return { msg: 'Ganz knapp daneben. Schau dir jede Ziffer nochmal an.' };
    }
  }
  return null;
}

export function answerOfStage(sg) { return sg.parts.filter(isField).map(fieldText).join(' ').replace(/: /g, ':'); }
export { parseNum, fieldText };
