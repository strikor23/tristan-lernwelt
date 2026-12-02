// Inhaltsverzeichnis der App: alle Pakete und anstehende Arbeiten.
// Neuer Stoff = neues Paket hier eintragen. Der Spielmotor bleibt unverändert.
import groessen from './packs/mathe/groessen.js';

export const PACKS = [groessen];

// Anstehende Tests und Arbeiten (steuern den Arbeits-Countdown). Datum JJJJ-MM-TT.
export const EXAMS = [
  { date: '2026-11-27', subject: 'mathe', title: 'Mathe-Arbeit: Größen', packs: ['mathe-groessen'] },
];
