// Unabhängiger Nachrechner für Größenangaben. Bewusst getrennt vom App-Code,
// damit ein Fehler im Generator nicht vom selben Fehler im Test „bestätigt“ wird.
export const UNITS = {
  mm: ['len', 1], cm: ['len', 10], dm: ['len', 100], m: ['len', 1000], km: ['len', 1e6],
  mg: ['wt', 1], g: ['wt', 1e3], kg: ['wt', 1e6], t: ['wt', 1e9],
  ct: ['eur', 1], '€': ['eur', 100],
  s: ['time', 1], min: ['time', 60], h: ['time', 3600], d: ['time', 86400],
};
export const strip = h => String(h).replace(/<[^>]+>/g, '').replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
export const num = s => Number(String(s).replace(/[   ]/g, '').replace(/−/g, '-').replace(',', '.'));
const round9 = x => Math.round(x * 1e6) / 1e6;

// „4 km 300 m“, „3,5 kg“, „12,05 €“, „1 h 5 min 3 s“ → {sys, base}
export function qty(text) {
  const s = strip(text);
  const re = /(\d[\d\s]*(?:,\d+)?)\s*(mm|cm|dm|km|mg|kg|ct|min|m|g|t|€|s|h|d)(?![a-zA-Zäöü])/g;
  let m, sys = null, base = 0, n = 0, rest = s;
  while ((m = re.exec(s))) {
    const [u, f] = [m[2], UNITS[m[2]][1]];
    const sy = UNITS[u][0];
    if (sys && sys !== sy) throw new Error('gemischte Systeme in ' + s);
    sys = sy; base += num(m[1]) * f; n++;
    rest = rest.replace(m[0], '');
  }
  if (!n || rest.trim()) throw new Error('nicht lesbar: „' + s + '“');
  return { sys, base: round9(base) };
}

const WORDNUM = { ein: 1, eine: 1, zwei: 2, drei: 3, vier: 4, 'fünf': 5, sechs: 6 };
// „dreieinhalb Stunden“, „eine Dreiviertelstunde“
export function wordTime(text) {
  const s = strip(text);
  if (s === 'eine Dreiviertelstunde') return { sys: 'time', base: 45 * 60 };
  const m = s.match(/^(ein|zwei|drei|vier|fünf|sechs)(einhalb|einviertel) (Stunden|Minuten|Tage)$/);
  if (!m) throw new Error('Zeitwort nicht lesbar: ' + s);
  const f = { Stunden: 3600, Minuten: 60, Tage: 86400 }[m[3]];
  return { sys: 'time', base: (WORDNUM[m[1]] + (m[2] === 'einhalb' ? 0.5 : 0.25)) * f };
}

// Rechenausdruck „A · 3“, „A : 4“, „A + B“, „A − B“ (A, B Größen)
export function evalExpr(text) {
  const s = strip(text);
  let m;
  if ((m = s.match(/^(.+) · (\d+)$/))) { const a = qty(m[1]); return { sys: a.sys, base: round9(a.base * num(m[2])) }; }
  if ((m = s.match(/^(\d+) · (.+)$/))) { const a = qty(m[2]); return { sys: a.sys, base: round9(a.base * num(m[1])) }; }
  if ((m = s.match(/^(.+) : (\d+)$/))) { const a = qty(m[1]); return { sys: a.sys, base: round9(a.base / num(m[2])) }; }
  if ((m = s.match(/^(.+) ([+−]) (.+)$/))) { const a = qty(m[1]), b = qty(m[3]); return { sys: a.sys, base: round9(m[2] === '+' ? a.base + b.base : a.base - b.base) }; }
  return qty(s);
}
