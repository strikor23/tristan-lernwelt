// Antwortprüfung. Hier entscheidet sich, ob eine richtige Antwort auch als richtig erkannt wird.
// Zahlen: Komma oder Punkt, Leerzeichen als Tausendertrenner, Einheit dahinter, führende Nullen.
// Wörter: exakte Schreibweise (Groß/klein, Umlaute), nur Leerzeichen und Apostroph-Varianten sind egal.

export function parseNum(s) {
  const orig = String(s ?? '').trim();
  s = orig
    .replace(/[\s   ']/g, '')
    .replace(/[−–]/g, '-')
    .replace(/[€a-zA-ZäöüÄÖÜß]+\.?$/g, '')   // Einheit am Ende („2,5 kg“, „3 €“, „5 Std.“)
    .replace(/^[€]/, '');
  if (s === '' || s === '-') return orig === '' ? null : NaN;
  if (s.includes(',')) {
    if (/\.\d{3}(,|$)/.test(s)) s = s.replace(/\./g, '');   // 1.234,5
    s = s.replace(',', '.');
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');                               // 1.234.000 (Tausenderpunkte)
  }
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
  const v = Number(s);
  return Number.isFinite(v) ? v : NaN;
}

// Lösungen haben höchstens 3 Nachkommastellen: absolute Toleranz nur gegen Rundungsrauschen
export const near = (a, b) => Math.abs(a - b) < 1e-7 + 1e-12 * Math.abs(b);

export function checkNumField(field, raw) {
  const v = parseNum(raw);
  if (v === null) return { empty: true };
  if (Number.isNaN(v)) return { invalid: true };
  const test = x => field.mod ? Number.isInteger(x) && ((x % field.mod) + field.mod) % field.mod === ((field.ans % field.mod) + field.mod) % field.mod : near(x, field.ans);
  if (test(v)) return { ok: true, v };
  // „7.854“ kann 7854 (Tausenderpunkt) oder 7,854 (Punkt als Komma, z. B. Ziffernblock) heißen: beide Lesarten gelten
  const t = String(raw).trim().replace(/\s*[€a-zA-ZäöüÄÖÜß]+\.?$/, '');
  if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) { const alt = Number(t.replace(/\.(?=\d{3}$)/, '#').replace(/\./g, '').replace('#', '.')); if (/^-?\d{1,3}\.\d{3}$/.test(t) && test(alt)) return { ok: true, v: alt }; }
  return { ok: false, v };
}

export function normText(s) {
  return String(s ?? '')
    .normalize('NFC')
    .replace(/[   ]/g, ' ')
    .replace(/[’`´‘]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/\s*([,;])\s*/g, '$1 ')
    .trim();
}

// field.acc: Liste aller richtigen Schreibweisen. field.ci: Groß/klein egal (nur wenn ausdrücklich so gewollt).
export function checkTextField(field, raw) {
  const g = normText(raw);
  if (!g) return { empty: true };
  const acc = field.acc.map(normText);
  const cmp = field.ci ? (a, b) => a.toLowerCase() === b.toLowerCase() : (a, b) => a === b;
  if (acc.some(a => cmp(a, g))) return { ok: true, v: g };
  // Knapp daneben? (für Tipp und Fehler-Kategorie)
  const caseOnly = acc.some(a => a.toLowerCase() === g.toLowerCase());
  const d = Math.min(...acc.map(a => lev(a, g)));
  return { ok: false, v: g, caseOnly, dist: d };
}

export function lev(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

export function checkField(field, raw) {
  return field.acc ? checkTextField(field, raw) : checkNumField(field, raw);
}

// Zahl „knapp daneben“: Zahlendreher, eine Ziffer falsch, um 1 daneben.
export function nearMissNum(g, a) {
  if (!Number.isFinite(g) || !Number.isFinite(a) || g === a) return false;
  const sg = String(g).replace('.', ','), sa = String(a).replace('.', ',');
  if (sg.length === sa.length) {
    let diff = []; for (let i = 0; i < sa.length; i++) if (sg[i] !== sa[i]) diff.push(i);
    if (diff.length === 1) return true;
    if (diff.length === 2 && diff[1] === diff[0] + 1 && sg[diff[0]] === sa[diff[1]] && sg[diff[1]] === sa[diff[0]]) return true;
  }
  return Math.abs(g - a) === 1 && Math.abs(a) >= 10;
}

// Fehler-Kategorie: „Methode“ (Verfahren nicht verstanden) oder „Flüchtigkeit“ (eigentlich gekonnt).
export function classifyError({ methodSignal, nearMiss, partlyRight, skillAcc, skillN, fixedWithTip }) {
  if (methodSignal) return 'Methode';
  if (nearMiss || partlyRight) return 'Flüchtigkeit';
  if (fixedWithTip && skillN >= 3 && skillAcc >= 0.7) return 'Flüchtigkeit';
  if (skillN >= 5 && skillAcc >= 0.85) return 'Flüchtigkeit';
  return 'Methode';
}

// Zahlen deutsch schreiben (wie in den Aufgaben): 12 500 · 3,25
export function fmtDE(x, money) {
  x = Math.round(x * 1e6) / 1e6;
  const neg = x < 0; x = Math.abs(x);
  let [i, d] = (money && !Number.isInteger(x) ? x.toFixed(2) : String(x)).split('.');
  if (i.length >= 5) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (neg ? '−' : '') + i + (d ? ',' + d : '');
}
// So steht die richtige Antwort eines Feldes in der Lösung
export function fieldText(p) {
  if (p.acc) return p.acc[0];
  const two = p.mod || (p.suf === 'Uhr' && p.w === 2);
  const n = two ? String(p.ans).padStart(2, '0') : fmtDE(p.ans, /^€/.test(p.suf || ''));
  return n + (p.suf ? (p.suf === ':' ? ':' : ' ' + p.suf) : '');
}
