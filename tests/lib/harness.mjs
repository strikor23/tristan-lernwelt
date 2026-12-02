// Mini-Testrahmen ohne Abhängigkeiten
export function suite(name) {
  const fails = []; let n = 0;
  return {
    ok(cond, msg) { n++; if (!cond) fails.push(msg); return cond; },
    eq(a, b, msg) { n++; if (a !== b) fails.push(`${msg}: erwartet ${JSON.stringify(b)}, bekommen ${JSON.stringify(a)}`); },
    done() {
      const uniq = [...new Set(fails)];
      // gleichartige Fehler (nur anderer Seed) zusammenfassen
      const groups = new Map();
      for (const f of uniq) { const k = f.replace(/Seed \d+/, 'Seed …').replace(/Stufe \d/, 'Stufe …').replace(/[„(].*$/, ''); if (!groups.has(k)) groups.set(k, [f, 0]); groups.get(k)[1]++; }
      if (uniq.length) { console.log(`✗ ${name}: ${uniq.length} Fehler in ${groups.size} Arten (${n} Prüfungen)`); [...groups.values()].slice(0, 60).forEach(([f, c]) => console.log('   - ' + f + (c > 1 ? `  [${c}×]` : ''))); if (groups.size > 60) console.log(`   … und ${groups.size - 60} weitere Arten`); }
      else console.log(`✓ ${name}: ${n} Prüfungen grün`);
      return uniq.length === 0;
    },
  };
}
