// Verschlüsselt eine Vokabelliste für das öffentliche Repository.
// Aufruf: VOKABEL_SCHLUESSEL=… node tools/vokabeln-verschluesseln.mjs <liste.json> <data/vokabeln/ziel.enc.json>
// Die Klartext-Liste liegt nur im privaten Wissens-Repository (vokabeln/).
import { readFileSync, writeFileSync } from 'node:fs';
import { encryptJSON, decryptJSON } from '../js/core/crypto.js';
import { prepPack, check } from '../js/vocab/engine.js';

const [src, out] = process.argv.slice(2);
const pass = process.env.VOKABEL_SCHLUESSEL;
if (!src || !out || !pass) { console.error('Aufruf: VOKABEL_SCHLUESSEL=… node tools/vokabeln-verschluesseln.mjs <liste.json> <ziel.enc.json>'); process.exit(2); }
const raw = JSON.parse(readFileSync(src, 'utf8'));
// Vorher prüfen: jede eingetragene Schreibweise muss als richtig erkannt werden
const p = prepPack(raw); let bad = 0;
for (const w of p.words) for (const f of [w.en, ...(w.alt || [])]) if (!check(p, w, f).ok) { bad++; console.error('wird nicht erkannt:', w.en, '|', f); }
if (bad) process.exit(1);
const blob = await encryptJSON(raw, pass);
const back = await decryptJSON(blob, pass);
if (JSON.stringify(back) !== JSON.stringify(raw)) { console.error('Rundreise fehlgeschlagen'); process.exit(1); }
writeFileSync(out, JSON.stringify(blob) + '\n');
console.log(`${raw.words.length} Wörter verschlüsselt → ${out}`);
