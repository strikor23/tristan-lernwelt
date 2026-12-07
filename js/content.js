// Inhaltsverzeichnis der App: alle Pakete und anstehende Arbeiten.
// Neuer Stoff = neues Paket hier eintragen. Der Spielmotor bleibt unverändert.
import groessen from './packs/mathe/groessen.js';

export const PACKS = [groessen];

// Anstehende Tests und Arbeiten (steuern den Arbeits-Countdown). Datum JJJJ-MM-TT.
export const EXAMS = [
  { date: '2026-11-27', subject: 'mathe', title: 'Mathe-Arbeit: Größen', packs: ['mathe-groessen'] },
];

// Vokabellisten (Dauertraining). Die Wörter stammen aus dem Schulbuch und liegen deshalb nur
// verschlüsselt im Repository; der Schlüssel wird einmal pro Gerät in der Eltern-Ecke eingegeben.
// upto = bis zu diesem Abschnitt gilt die Liste als „schon gelernt“ (in der Eltern-Ecke änderbar).
export const VOCAB_PACKS = [
  { id: 'en-gl1', lang: 'en', title: 'Englisch · Green Line 1', file: 'data/vokabeln/en-gl1.enc.json', upto: 'p194' },
];

// Angekündigte Vokabeltests (weitere trägt die Eltern-Ecke ein). secs = Abschnitte der Liste.
export const VOCAB_TESTS = [
  { id: 'vt-2026-12-11', pack: 'en-gl1', date: '2026-12-11', title: 'Englisch-Vokabeltest S. 195–198', secs: ['p195', 'p196', 'p197', 'p198'] },
];
