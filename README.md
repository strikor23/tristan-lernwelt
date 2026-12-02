# Lernwelt

Lern-Web-App für Tristan: ein fester Spielmotor plus Inhaltspakete pro Thema. Läuft ohne Server über GitHub Pages.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `js/core/` | Spielmotor: Zufall mit Seed, Antwortprüfung, Wiederholungsplaner (FSRS), Lernlogik, Spielstand, Aufgaben-Ansichten |
| `js/world/` | Tristans Welt: drei Settings, Ränge, Ausrüstung, Erfolge, Portal-Halle |
| `js/packs/` | Inhaltspakete, z. B. `mathe/groessen.js` (Größen-Saga) |
| `js/content.js` | Liste aller Pakete und anstehender Arbeiten |
| `tests/` | Prüfsystem |

## Prüfsystem

`npm test` erzeugt jede Aufgabe tausendfach und rechnet sie unabhängig nach, tippt jede richtige Antwort in allen üblichen Schreibweisen ein, lädt alte Spielstände und spielt die App im Browser durch (Antippen und Tastatur). Veröffentlicht wird nur bei grün.

## Neues Paket

1. Datei unter `js/packs/<fach>/<thema>.js` anlegen (Aufbau wie `mathe/groessen.js`).
2. In `js/content.js` eintragen, Termin der Arbeit in `EXAMS`.
3. `npm test`.
