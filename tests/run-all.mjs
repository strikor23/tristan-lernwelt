// Prüfsystem: Alle Tests nacheinander. Veröffentlicht wird nur bei grün.
// Aufruf: npm test   (oder: node tests/run-all.mjs --ohne-browser)
import { spawnSync } from 'node:child_process';
const files = ['generators', 'latein', 'inputs', 'save', 'vocab'];
if (!process.argv.includes('--ohne-browser')) files.push('browser');
let ok = true;
for (const f of files) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [new URL(`./${f}.test.mjs`, import.meta.url).pathname], { stdio: 'inherit', env: process.env });
  console.log(`  (${f}: ${Math.round((Date.now() - t0) / 1000)} s)`);
  if (r.status !== 0) ok = false;
}
console.log(ok ? '\nALLES GRÜN – darf veröffentlicht werden.' : '\nROT – nicht veröffentlichen.');
process.exit(ok ? 0 : 1);
