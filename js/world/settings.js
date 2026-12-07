// Tristans Welt: drei Settings zur Wahl beim ersten Start. Gleicher Motor, andere Kulisse.
// Alles eigene Figuren und Namen.
export const SUBJECTS = ['mathe', 'deutsch', 'englisch', 'latein', 'neben'];
export const SUBJECT_NAMES = { mathe: 'Mathe', deutsch: 'Deutsch', englisch: 'Englisch', latein: 'Latein', neben: 'Sachfächer' };

export const SETTINGS = {
  klingen: {
    name: 'Archipel der Klingen', tag: 'Eine Inselkette voller Arenen, Ruinen und Häfen. Du bist ein junger Klingenkämpfer.',
    accent: '#e3192b', place: 'Insel', mentor: 'Meisterin Kyra', foe: 'die Nebelflotte',
    prolog: 'Seit die Nebelflotte über dem Archipel kreuzt, verschwindet Wissen: Zahlen geraten durcheinander, Runen verblassen, Wörter verlieren ihre Buchstaben. Meisterin Kyra drückt dir eine schlichte Klinge in die Hand. „Jede Insel hat eine Prüfung. Besteh sie, und deine Klinge wächst mit dir.“',
    islands: {
      mathe: ['Arena von Numeris', 'Turnier-Arc: Jedes Thema ist eine Turnierrunde.'],
      latein: ['Ruinen von Antiquum', 'Expedition in eine versunkene Stadt. Vokabeln sind Runen.'],
      englisch: ['Hafen Westwind', 'Crew-Arc mit internationaler Mannschaft. Funksprüche statt Hörtexte.'],
      deutsch: ['Turm der Schriften', 'Bibliotheks-Arc: Rechtschreibstrategien sind Techniken.'],
      neben: ['Nebeninseln', 'Side-Quests, wenn ein Test ansteht.'],
    },
    ranks: ['Rekrut', 'Klingenträger', 'Inselwächter', 'Wellenbrecher', 'Meister der Wellen', 'Schattenklinge', 'Legende des Archipels'],
  },
  neon: {
    name: 'Neon-Distrikt 7', tag: 'Eine Megacity bei Nacht. Du bist ein Runner, der die gestohlenen Datenkerne zurückholt.',
    accent: '#00b3c7', place: 'Distrikt', mentor: 'Vex', foe: 'das Glitch-Syndikat',
    prolog: 'Das Glitch-Syndikat hat die Datenkerne der Stadt gehackt: Rechnungen stimmen nicht mehr, Wörter flackern falsch über die Anzeigen. Vex, ein alter Runner mit Narbe über dem Auge, wirft dir ein Interface-Armband zu. „Jeder Distrikt hat einen Kern. Hol sie zurück, Distrikt für Distrikt.“',
    islands: {
      mathe: ['Rechenkern', 'Turnier im Server-Dom: Jedes Thema ist ein Level im Ranking.'],
      latein: ['Archiv Antiqua', 'Uralte Datenbanken voller verschlüsselter Runen.'],
      englisch: ['Skyport Westwind', 'Funkverkehr mit Crews aus aller Welt.'],
      deutsch: ['Daten-Bibliothek', 'Jede Rechtschreibregel ist ein Hack.'],
      neben: ['Außenbezirke', 'Side-Quests, wenn ein Test ansteht.'],
    },
    ranks: ['Rookie', 'Runner', 'Netzläufer', 'Code-Klinge', 'Systembrecher', 'Elite-Runner', 'Legende von D7'],
  },
  himmel: {
    name: 'Himmelsfestung Aerion', tag: 'Schwebende Inseln über einem Wolkenmeer. Du reitest einen jungen Sturmdrachen.',
    accent: '#f08c00', place: 'Himmelsinsel', mentor: 'Drachenmeister Orun', foe: 'der Sturmfürst',
    prolog: 'Der Sturmfürst hat die Leuchtfeuer der Himmelsinseln gelöscht. Ohne sie verlieren die Inseln ihren Halt. Drachenmeister Orun führt dich zu einem jungen Sturmdrachen. „Er wächst mit jeder Prüfung, die du bestehst. Zündet die Feuer wieder an, ihr beide.“',
    islands: {
      mathe: ['Zahlenfels', 'Turnier der Reiter: Jedes Thema ist eine Runde.'],
      latein: ['Runenfeste', 'Eine Festung voller Inschriften. Formen bestimmen öffnet Tore.'],
      englisch: ['Windhafen', 'Hier landen Reiter aus fernen Ländern.'],
      deutsch: ['Schriftenturm', 'Grammatik sind Bauteile von Zauberformeln.'],
      neben: ['Wolkeninseln', 'Side-Quests, wenn ein Test ansteht.'],
    },
    ranks: ['Knappe', 'Flügelträger', 'Wolkenreiter', 'Sturmreiter', 'Drachenklinge', 'Himmelsmeister', 'Legende von Aerion'],
  },
};
// Ränge: Ein 30-Minuten-Tag bringt grob 500–900 XP. Legende nach einigen Wochen, nicht nach Tagen.
export const RANK_XP = [0, 600, 2000, 5000, 10000, 18000, 30000];

// floor: Rang, der schon erreicht war (Ränge gehen nie verloren, auch wenn die Stufen umgestellt wurden)
export function rankOf(setting, xp, floor = 0) {
  const S = SETTINGS[setting] || SETTINGS.klingen;
  let i = 0; for (let k = 0; k < RANK_XP.length; k++) if (xp >= RANK_XP[k]) i = k;
  i = Math.min(RANK_XP.length - 1, Math.max(i, floor || 0));
  return { i, name: S.ranks[i], next: S.ranks[i + 1] || null, from: RANK_XP[i], to: RANK_XP[i + 1] || null };
}

// Ausrüstung: über Ränge und Kapitel freigeschaltet
export const GEAR_BY_RANK = [
  ['Schlichte Klinge', 'Startausrüstung'], ['Leder-Armschienen', 'Rang 2'], ['Wächter-Mantel', 'Rang 3'], ['Sturm-Abzeichen', 'Rang 4'],
  ['Meister-Klinge', 'Rang 5'], ['Schatten-Umhang', 'Rang 6'], ['Legenden-Krone', 'Rang 7'],
];

export const ACH = [
  ['first', 'Erster Treffer', 'Die erste Aufgabe gelöst.'], ['c5', 'Combo ×5', 'Fünf Treffer am Stück.'], ['c10', 'Combo ×10', 'Zehn Treffer am Stück.'], ['c20', 'Unaufhaltsam', 'Zwanzig Treffer am Stück.'],
  ['perfect', 'Makellos', 'Ein Level ganz ohne Fehler.'], ['speed', 'Blitzschnell', 'Ein Level in unter 3 Minuten.'], ['comeback', 'Comeback', 'Eine ähnliche Aufgabe nach einem Fehler geknackt.'],
  ['quest1', 'Tagwerk', 'Die erste Tagesquest geschafft.'], ['quest5', 'Fünf Tage stark', 'Fünf Tagesquests geschafft.'], ['back', 'Zeit zurückgewonnen', 'Eine Tagesquest in unter 25 Minuten.'],
  ['weak', 'Schwachstellen-Jäger', 'Ein Schwachstellen-Training beendet.'], ['hits100', '100 Treffer', 'Hundert Aufgaben richtig.'], ['hits500', '500 Treffer', 'Fünfhundert Aufgaben richtig.'],
  ['boss', 'Bossbezwinger', 'Einen Endboss geschlagen.'], ['boss1', 'Note 1 gegen den Boss', 'Eine Probe-Arbeit mit Note 1.'], ['careful', 'Adlerauge', '10 Kontroll-Blicke im Endboss ohne Fehler.'],
  ['blitz10', 'Torjäger', 'Zehn Tore im Elfmeter-Blitz.'], ['report', 'Gemeldet', 'Eine kaputte Aufgabe gemeldet. Danke!'], ['mastered', 'Gemeistert', 'Ein Thema an zwei Tagen mit 90 % gelöst.'],
  ['master5', 'Fünffach gemeistert', 'Fünf Themen gemeistert.'], ['master15', 'Themen-Meister', 'Fünfzehn Themen gemeistert.'],
  ['plan', 'Mit Plan', 'Eine Arbeit oder einen Test eingetragen und den Lernplan gestartet.'], ['examready', 'Bereit', 'Den ganzen Lernpfad bis zur Arbeit geschafft.'],
  ['raid', 'Gemeinsam stark', 'Einen Raid-Boss im Team besiegt.'], ['raid3', 'Eingespieltes Team', 'Drei Raids gewonnen.'],
  ['vok50', 'Wortschmied', '50 Vokabeln sicher.'], ['vok200', 'Sprachklinge', '200 Vokabeln sicher.'], ['vokprobe', 'Testreif', 'Einen Vokabel-Probetest mit Note 1.'],
];
