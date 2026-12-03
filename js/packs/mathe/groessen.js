// Inhaltspaket „Größen-Saga“ (Mathe 5. Klasse: Geld, Längen, Gewichte, Zeit).
// Erstes Kapitel der Mathe-Insel. Die Generatoren stammen aus der ersten App und sind um neue Typen ergänzt.
import { setSeed, newSeed, pick } from '../../core/rng.js';
import { make as makeAlt, ansText as ansAlt, stairs, GEN } from './groessen-gen.js';
import { NEU, NEU_NAMES } from './groessen-neu.js';

const GN = { conv: 'Umrechnen', fill: 'Fehlende Einheit', sense: 'Sinnvolle Einheit', match: 'Schätzen', cmp: 'Vergleichen', three: 'Drei Schreibweisen', calc: 'Rechnen mit Größen', order: 'Ordnen', same: 'Gleiche Kärtchen', odd: 'Wer passt nicht?', err: 'Finde den Fehler', sach: 'Sachaufgaben', round: 'Runden', tf: 'Wahr oder falsch', clock: 'Uhrzeiten und Zeitspannen', months: 'Monatslängen', howmany: 'Wie oft passt …?', lotto: 'Knobelaufgabe', ...NEU_NAMES };
const SN = { len: 'Längen', wt: 'Gewichte', time: 'Zeit', eur: 'Geld', mix: 'gemischt' };

export function make(g, sys, tier, key, seed) {
  if (seed == null) seed = newSeed();
  setSeed(seed);
  let task;
  if (NEU[g]) {
    let s = sys;
    if (s === 'mix' && g !== 'cloze') s = pick(['len', 'wt', 'time', 'eur']);
    task = NEU[g](s, tier, key);
    task.sys = task.sys || s;
    task.g = g; task.skill = g + ':' + task.sys; task.tier = tier;
  } else {
    if (!GEN[g]) throw new Error('Unbekannter Generator ' + g);
    task = makeAlt(g, sys, tier, key);
  }
  task.seed = seed; task.gen = [g, sys, tier, key || null];
  task.uid = 'u' + seed.toString(36) + g;
  return task;
}

export function answerText(task) {
  if (task.ansText) return task.ansText;
  if (task.kind === 'line') return task.ansLabel;
  return ansAlt(task);
}

const L = (name, story, mix) => ({ name, story, mix });
export const PACK = {
  id: 'mathe-groessen',
  subject: 'mathe',
  title: 'Die Größen-Saga',
  short: 'Größen',
  sub: 'Geld · Längen · Gewichte · Zeit',
  villain: 'Wirrwarr',
  prolog: 'Der Kristall der Maße hielt alles im Gleichgewicht: Jeder Meter war ein Meter, jede Sekunde eine Sekunde. Dann kam <b>Wirrwarr, der Einheiten-Dieb</b>, und zerschlug ihn in fünf Splitter. Seitdem stürzen Brücken ein, weil jemand 2 t mit 2 kg verwechselt, und Züge fahren um 11:75 Uhr ab. {mentor}: „{hero}, hol die Splitter zurück. Dann stell dich Wirrwarr.“',
  make, answerText,
  skillName: k => { const [g, s] = k.split(':'); return `${GN[g] || g} (${SN[s] || s})`; },
  sections: [
    { id: 'eur', topic: 'Geld', name: 'Münzhafen', sub: 'Geld: Euro und Cent', col: '#c27c0e', attack: 'Münzwirbel', gear: 'Münz-Amulett',
      story: 'Im Münzhafen tauschen Wirrwarrs Piraten 1205 ct gegen 12,5 € und lachen sich ins Fäustchen. Zeig ihnen, wie Geld wirklich zählt.',
      lv: [
        L('Die Wechselstube', '„Drei Schreibweisen, ein Betrag“, grinst der Wechsler. „Mal sehen, ob du das draufhast.“', [['conv', 'eur', 1, 3], ['three', 'eur', 1, 2], ['calc', 'eur', 1, 2], ['cmp', 'eur', 1, 1], ['round', 'eur', 1, 1], ['conv', 'eur', 2, 2], ['line', 'eur', 1, 1], ['table', 'eur', 1, 1], ['listen', 'eur', 1, 1]]),
        L('Der Piratenkönig', 'Auf dem Flaggschiff wartet der Piratenkönig mit gefälschten Rechnungen. Finde jeden Fehler.', [['calc', 'eur', 2, 2], ['calc', 'eur', 3, 1], ['sach', 'eur', 2, 2], ['sach', 'eur', 3, 1], ['err', 'eur', 2, 2], ['same', 'eur', 2, 1], ['three', 'eur', 2, 1], ['steps', 'eur', 2, 1], ['markline', 'eur', 2, 1]]),
        L('Knobel: Die Schatzkammer', 'Hinter dem Thron eine Tür mit Zahlenschloss. Nur wer knobelt, kommt an den Schatz.', [['calc', 'eur', 3, 2], ['sach', 'eur', 3, 2], ['line', 'eur', 3, 1], ['table', 'eur', 3, 1], ['err', 'eur', 3, 1], ['round', 'eur', 3, 1], ['steps', 'eur', 3, 1]]),
      ] },
    { id: 'len', topic: 'Längen', name: 'Längental', sub: 'km, m, dm, cm, mm', col: '#1d4ed8', attack: 'Maßband-Peitsche', gear: 'Maßband-Klinge',
      story: 'Im Längental hängen Brücken über tiefen Schluchten. Wirrwarrs Schatten-Bogenschütze verschiebt Kommas, und plötzlich ist eine Brücke 10-mal zu kurz.',
      lv: [
        L('Die Einheiten-Treppe', '{mentor} zeigt auf eine Treppe aus Stein: km, m, dm, cm, mm. „Runter heißt mal, hoch heißt geteilt.“', [['conv', 'len', 1, 3], ['conv', 'len', 2, 2], ['fill', 'len', 1, 1], ['sense', 'len', 1, 1], ['match', 'len', 1, 1], ['cmp', 'len', 1, 1], ['line', 'len', 1, 1], ['table', 'len', 1, 1], ['cloze', 'len', 1, 1]]),
        L('Komma-Sturm', 'Der Bogenschütze lässt Kommas regnen. Halte dagegen: rechnen, ordnen, umwandeln.', [['conv', 'len', 3, 2], ['calc', 'len', 2, 2], ['calc', 'len', 3, 1], ['order', 'len', 2, 1], ['same', 'len', 2, 1], ['err', 'len', 2, 1], ['sach', 'len', 2, 1], ['sach', 'len', 3, 1], ['odd', 'len', 2, 1], ['markline', 'len', 2, 1], ['listen', 'len', 2, 1], ['steps', 'len', 2, 1]]),
        L('Knobel: Die Hängebrücke', 'Eine Brücke aus tausend Brettern, jedes mit einer Zahl. Ein falscher Schritt, und du hängst im Seil.', [['conv', 'len', 4, 2], ['sach', 'len', 3, 2], ['line', 'len', 3, 1], ['table', 'len', 3, 1], ['calc', 'len', 3, 1], ['markline', 'len', 3, 1]]),
      ] },
    { id: 'wt', topic: 'Gewichte', name: 'Gewichtsgipfel', sub: 't, kg, g, mg', col: '#0f766e', attack: 'Tonnen-Hammer', gear: 'Titan-Handschuhe',
      story: 'Am Gipfel steht die 2-t-Brücke. Wer Tonnen, Kilogramm, Gramm und Milligramm verwechselt, stürzt ab. Wirrwarrs Golem wartet schon.',
      lv: [
        L('Die Waage der Wächter', 'Zwei steinerne Wächter halten eine Waage. „Bei uns heißt es immer 1000. Vergiss das nie.“', [['conv', 'wt', 1, 3], ['conv', 'wt', 2, 2], ['fill', 'wt', 1, 1], ['sense', 'wt', 1, 1], ['match', 'wt', 1, 1], ['cmp', 'wt', 1, 1], ['line', 'wt', 1, 1], ['table', 'wt', 1, 1]]),
        L('Der Golem', 'Der Golem brüllt und wirft Felsbrocken voller Zahlen. Jeder Treffer bringt ihn ins Wanken.', [['conv', 'wt', 3, 2], ['calc', 'wt', 2, 2], ['calc', 'wt', 3, 1], ['howmany', 'wt', 2, 1], ['order', 'wt', 2, 1], ['err', 'wt', 2, 1], ['sach', 'wt', 2, 1], ['sach', 'wt', 3, 1], ['steps', 'wt', 2, 1], ['cloze', 'wt', 2, 1], ['listen', 'wt', 2, 1]]),
        L('Knobel: Die Lawine', 'Über dir löst sich Schnee. Tonnen davon. Rechne schneller, als er fällt.', [['conv', 'wt', 4, 2], ['sach', 'wt', 3, 2], ['line', 'wt', 3, 1], ['table', 'wt', 3, 1], ['howmany', 'wt', 3, 1], ['calc', 'wt', 3, 1], ['markline', 'wt', 3, 1]]),
      ] },
    { id: 'time', topic: 'Zeit', name: 'Zeitturm', sub: 'd, h, min, s und Uhrzeiten', col: '#7c3aed', attack: 'Zeitsprung', gear: 'Chrono-Stiefel',
      story: 'Im Zeitturm ticken die Uhren in 60er-Schritten, nicht in 100ern. Wirrwarr hofft, dass du genau das vergisst.',
      lv: [
        L('Das Uhrwerk', 'Zahnräder drehen sich über dir. 60 Sekunden, 60 Minuten, 24 Stunden. Merk dir den Rhythmus.', [['conv', 'time', 1, 3], ['conv', 'time', 2, 1], ['months', 'time', 1, 1], ['sense', 'time', 1, 1], ['clock', 'time', 1, 2], ['calc', 'time', 1, 1], ['line', 'time', 1, 1], ['table', 'time', 1, 1], ['cloze', 'time', 1, 1]]),
        L('Mitternacht im Turm', 'Die Glocke schlägt zwölf. Jetzt wird es ernst: Zeitspannen, Fahrpläne, Fallen.', [['conv', 'time', 3, 2], ['calc', 'time', 2, 1], ['calc', 'time', 3, 1], ['clock', 'time', 2, 1], ['clock', 'time', 3, 1], ['sach', 'time', 2, 1], ['sach', 'time', 3, 1], ['err', 'time', 3, 1], ['order', 'time', 2, 1], ['markline', 'time', 2, 1], ['steps', 'time', 2, 1], ['listen', 'time', 2, 1]]),
        L('Knobel: Das Zeitrad', 'Ganz oben dreht sich ein riesiges Rad aus Zifferblättern. Wer es anhält, beherrscht die Zeit.', [['conv', 'time', 3, 1], ['calc', 'time', 3, 2], ['line', 'time', 3, 1], ['table', 'time', 3, 1], ['sach', 'time', 3, 2], ['clock', 'time', 3, 1]]),
      ] },
    { id: 'mix', topic: 'gemischt', name: 'Arena der Größen', sub: 'alles gemischt', col: '#b91c1c', attack: 'Arena-Sturm', gear: 'Champion-Umhang',
      story: 'Die Arena. Alle Größen auf einmal: Geld, Längen, Gewichte, Zeit. Hier zeigt sich, wer bereit ist für Wirrwarr.',
      lv: [
        L('Vergleichskampf', 'Dein Gegner wechselt ständig die Einheit. Lass dich nicht täuschen.', [['cmp', 'mix', 2, 2], ['odd', 'mix', 2, 2], ['tf', 'mix', 1, 2], ['order', 'mix', 3, 1], ['round', 'mix', 2, 1], ['same', 'mix', 2, 1], ['cloze', 'mix', 1, 1]]),
        L('Champion-Runde', 'Das Publikum tobt. Ein letzter Härtetest vor dem Endboss.', [['conv', 'mix', 3, 2], ['calc', 'mix', 3, 2], ['sach', 'mix', 3, 2], ['err', 'mix', 3, 1], ['round', 'mix', 2, 1], ['tf', 'mix', 2, 1], ['markline', 'mix', 2, 1]]),
        L('Knobel: Die Lotterie', 'Ein Losverkäufer mit goldenem Zylinder. „Münzen nach Gewicht oder nach Höhe? Wähle klug.“', [['lotto', 'mix', 3, 1], ['sach', 'mix', 3, 2], ['err', 'mix', 3, 1], ['odd', 'mix', 3, 1], ['order', 'mix', 3, 1], ['tf', 'mix', 2, 1], ['steps', 'mix', 3, 1]]),
      ] },
  ],
  boss: { name: 'Wirrwarr', minutes: 30,
    intro: 'Der Himmel wird schwarz. Wirrwarr steigt aus einem Wirbel aus falschen Einheiten. „Du hast meine Splitter, {hero}? Dann beweise, dass du würdig bist!“',
    tasks: [['conv', 'len', 4], ['conv', 'wt', 4], ['conv', 'time', 2], ['order', 'wt', 3], ['calc', 'len', 3], ['sach', 'time', 3, 'hoer'], ['round', 'mix', 2], ['table', 'len', 2], ['order', 'len', 3], ['calc', 'eur', 3], ['err', 'mix', 3], ['calc', 'time', 3], ['markline', 'wt', 2], ['lotto', 'mix', 3]] },
  sheet: () => {
    const rule = (t, b) => `<section class="pn"><h3>${t}</h3>${b}</section>`;
    return [
      rule('Längen', stairs('len', 'km', 'km') + '<p>1 km = 1000 m · 1 m = 10 dm · 1 dm = 10 cm · 1 cm = 10 mm. Treppe runter: mal. Treppe hoch: geteilt.</p><p>3,6 km = 3 km 600 m = 3600 m</p>'),
      rule('Gewichte', stairs('wt', 't', 't') + '<p>Immer 1000: 1 t = 1000 kg · 1 kg = 1000 g · 1 g = 1000 mg.</p><p>2,6 kg = 2 kg 600 g = 2600 g</p>'),
      rule('Geld', stairs('eur', '€', '€') + '<p>1 € = 100 ct. Nach dem Komma immer zwei Stellen: 12,05 € = 12 € 5 ct = 1205 ct.</p>'),
      rule('Zeit', stairs('time', 'd', 'd') + '<p>1 d = 24 h · 1 h = 60 min · 1 min = 60 s. Keine Kommazahlen-Logik: 2,5 h = 2 h 30 min!</p><p>Uhrzeiten: mit dem Zeitstrahl in Sprüngen bis zur vollen Stunde rechnen.</p>'),
      rule('Rechnen mit Größen', '<p>Erst alles in <b>dieselbe Einheit</b> (am besten die kleinere), dann rechnen, dann zurückwandeln.</p><p>3 m + 120 cm = 300 cm + 120 cm = 420 cm = 4 m 20 cm</p><p>Größe : Größe = Anzahl (90 kg : 15 kg = 6).</p>'),
      rule('Sachaufgaben in 3 Schritten', '<ol class="steps"><li><b>Verstehen:</b> Was ist gesucht? Was ist gegeben?</li><li><b>Rechenweg:</b> Schritt für Schritt, gleiche Einheiten.</li><li><b>Rückschau und Antwort:</b> Probe machen, Antwortsatz schreiben.</li></ol>'),
      rule('Runden', '<p>Schau auf die Ziffer rechts von der Rundungsstelle: 0–4 abrunden, 5–9 aufrunden.</p><p>12 540 g auf Hunderter: 12 500 g = 12,5 kg</p>'),
      rule('Schätzen', '<p>1 mm Münzdicke · 1 cm Fingerbreite · 10 cm Handbreite · 1 m großer Schritt · 10 m Haus</p><p>1 g Büroklammer · 100 g Schokolade · 1 kg Milchtüte · 1 t Auto</p>'),
    ].join('');
  },
};
export default PACK;
