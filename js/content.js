// Inhaltsverzeichnis der App: alle Pakete und anstehende Arbeiten.
// Neuer Stoff = neues Paket hier eintragen. Der Spielmotor bleibt unverändert.
import groessen from './packs/mathe/groessen.js';
import latKonj from './packs/latein/konjugation.js';

export const PACKS = [groessen, latKonj];

// Anstehende Tests und Arbeiten (steuern den Arbeits-Countdown). Datum JJJJ-MM-TT.
export const EXAMS = [
  { date: '2026-11-27', subject: 'mathe', title: 'Mathe-Arbeit: Größen', packs: ['mathe-groessen'] },
  { date: '2026-12-14', subject: 'latein', kind: 'test', title: 'Latein-Test: Konjugation und Vokabeln', packs: ['latein-konjugation'] },
];

// Vokabellisten (Dauertraining). Die Wörter stammen aus dem Schulbuch und liegen deshalb nur
// verschlüsselt im Repository; der Schlüssel wird einmal pro Gerät in der Eltern-Ecke eingegeben.
// upto = bis zu diesem Abschnitt gilt die Liste als „schon gelernt“ (in der Eltern-Ecke änderbar).
export const VOCAB_PACKS = [
  { id: 'en-gl1', lang: 'en', title: 'Englisch · Green Line 1', file: 'data/vokabeln/en-gl1.enc.json', upto: 'p194' },
  { id: 'la-cursus', lang: 'la', title: 'Latein · Cursus', file: 'data/vokabeln/la-cursus.enc.json', upto: 'l2' },
];

// Angekündigte Vokabeltests (weitere trägt die Eltern-Ecke ein). secs = Abschnitte der Liste.
export const VOCAB_TESTS = [
  { id: 'vt-2026-12-11', pack: 'en-gl1', date: '2026-12-11', title: 'Englisch-Vokabeltest S. 195–198', secs: ['p195', 'p196', 'p197', 'p198'] },
  // known: Die Wörter sind in der Schule schon gelernt, also direkt abfragen statt neu einführen
  { id: 'vt-2026-12-14', pack: 'la-cursus', date: '2026-12-14', title: 'Latein-Test Lektion 1–2', secs: ['l1', 'l2'], known: true },
];
