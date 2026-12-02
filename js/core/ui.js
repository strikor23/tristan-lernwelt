// Kleine Bildschirm-Helfer
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const strip = h => String(h ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
export const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const rpick = a => a[Math.floor(Math.random() * a.length)];
export const rshuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function toast(t) {
  const e = document.getElementById('toast'); if (!e) return;
  e.textContent = t; e.style.display = 'block';
  clearTimeout(toast.t); toast.t = setTimeout(() => (e.style.display = 'none'), 2600);
}
export function burst(t, sub) {
  const b = document.getElementById('burst'); if (!b) return;
  b.querySelector('b').innerHTML = esc(t) + (sub ? `<small>${esc(sub)}</small>` : '');
  b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
}
export function shake(el) { if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export function speak(text) {
  try {
    if (!('speechSynthesis' in window)) return false;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 0.9;
    const v = speechSynthesis.getVoices().find(x => /^de/i.test(x.lang)); if (v) u.voice = v;
    speechSynthesis.speak(u); return true;
  } catch (e) { return false; }
}

export const HEART = '<svg width="22" height="20" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21 2.5 11.5A5.6 5.6 0 0 1 12 3.6a5.6 5.6 0 0 1 9.5 7.9Z" fill="var(--red)" stroke="currentColor" stroke-width="2"/></svg>';

export function heroSVG(label) {
  let rays = ''; for (let i = 0; i < 40; i++) { const a1 = i * 9 * Math.PI / 180, a2 = (i * 9 + 4) * Math.PI / 180; rays += `<path d="M380 165L${380 + 700 * Math.cos(a1)} ${165 + 700 * Math.sin(a1)}L${380 + 700 * Math.cos(a2)} ${165 + 700 * Math.sin(a2)}Z"/>`; }
  return `<svg viewBox="0 0 600 340" role="img" aria-label="${esc(label || 'Ein Kämpfer springt vor einer Sonne nach vorn')}">
 <rect width="600" height="340" fill="var(--pa)"/><g fill="var(--ink)" opacity=".1">${rays}</g>
 <circle cx="390" cy="160" r="105" fill="var(--acc)"/>
 <g stroke="#fff" stroke-width="3" stroke-linejoin="round">
 <path d="M320 140C280 128 250 150 205 118 230 150 200 158 180 170 230 168 262 160 300 160Z" fill="var(--acc)"/>
 <path d="M298 214 252 258 205 314 228 322 270 266 318 228Z" fill="#111"/>
 <path d="M326 212 388 252 392 320 420 322 410 244 342 200Z" fill="#111"/>
 <path d="M292 220 348 214 356 150 302 138Z" fill="#111"/>
 <path d="M346 152 412 112 420 126 356 172Z" fill="#111"/>
 <path d="M306 160 262 196 272 206 318 176Z" fill="#111"/>
 <circle cx="330" cy="116" r="25" fill="#111"/>
 <path d="M302 112 284 84 312 96 314 66 332 92 350 64 352 94 378 82 360 112Z" fill="#111"/>
 <g transform="translate(412 118) rotate(-38)"><rect x="0" y="-10" width="200" height="20" fill="#ffd21f" stroke="#111"/></g>
 </g>
 <text x="40" y="300" font-family="Dela Gothic One" font-size="44" fill="var(--ink)" transform="rotate(-8 40 300)">ZACK!</text>
 </svg>`;
}
