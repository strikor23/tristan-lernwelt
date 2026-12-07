// Verschlüsselte Inhalte (z. B. Vokabellisten der Verlage): Im öffentlichen Repository liegt nur der verschlüsselte Text.
// Der Schlüssel wird einmal pro Gerät in der Eltern-Ecke eingegeben. AES-GCM, Schlüssel aus PBKDF2-SHA-256.
const te = new TextEncoder(), td = new TextDecoder();
const toB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
const subtle = () => globalThis.crypto.subtle;

async function deriveKey(pass, salt, iter) {
  const base = await subtle().importKey('raw', te.encode(String(pass).trim()), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptJSON(obj, pass, iter = 150000) {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16)), iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pass, salt, iter);
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj))));
  return { v: 1, alg: 'AES-GCM', kdf: 'PBKDF2-SHA256', iter, salt: toB64(salt), iv: toB64(iv), ct: toB64(ct) };
}
// Wirft einen Fehler, wenn der Schlüssel falsch ist (GCM prüft die Echtheit).
export async function decryptJSON(blob, pass) {
  if (!blob || blob.v !== 1 || blob.alg !== 'AES-GCM') throw new Error('Unbekanntes Format');
  const key = await deriveKey(pass, fromB64(blob.salt), blob.iter);
  const pt = await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(blob.iv) }, key, fromB64(blob.ct));
  return JSON.parse(td.decode(pt));
}
