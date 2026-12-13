# Lernwelt

Lern-Web-App für Tristan: ein fester Spielmotor plus Inhaltspakete pro Thema. Läuft ohne Server über GitHub Pages.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `js/core/` | Spielmotor: Zufall mit Seed, Antwortprüfung, Wiederholungsplaner (FSRS), Lernlogik, Spielstand, Aufgaben-Ansichten |
| `js/world/` | Tristans Welt: drei Settings, Ränge, Ausrüstung, Erfolge, Portal-Halle, Raid (`raid.js`: Heldenklassen, Boss, Kopfrechnen für Mitspieler) |
| `js/packs/` | Inhaltspakete, z. B. `mathe/groessen.js` (Größen-Saga), `latein/konjugation.js` (Formen-Ruinen: Präsens ā/ē/ī und esse) |
| `js/content.js` | Liste aller Pakete und anstehender Arbeiten |
| `tests/` | Prüfsystem |

## Funktionen

- **Tagesquest** (ca. 30 Min.): Wiederholen (FSRS), neues Level, Schwachstellen, Sorgfalt.
- **Arbeiten und Tests**: Termin und Themen eintragen, Lernplan rückwärts vom Termin mit Phasen nach Restzeit, Lernpfad, Probe-Arbeit aus den Themen der Arbeit.
- **Lösungsbeispiel** vor jedem Thema, das neu ist.
- **Eltern-Ecke** (PIN): Könnensstand, Fehlerliste, Stärken und Schwächen je Abschnitt (steuern die Aufgaben), Noten vergangener Arbeiten, Bericht für Claude, Sicherung.
- **Raid** in der Portal-Halle: 2–4 Helden an einem Gerät, vier Klassen, nur Team-Wertung.
- **Spielstand** im Browser, Version 2 (Migration in `js/core/store.js`).

## Prüfsystem

`npm test` erzeugt jede Aufgabe tausendfach und rechnet sie unabhängig nach, tippt jede richtige Antwort in allen üblichen Schreibweisen ein, lädt alte Spielstände und spielt die App im Browser durch (Antippen und Tastatur). Veröffentlicht wird nur bei grün.

## Neues Paket

1. Datei unter `js/packs/<fach>/<thema>.js` anlegen (Aufbau wie `mathe/groessen.js`).
2. In `js/content.js` eintragen (Termine können Eltern auch direkt in der App eintragen). Jeder Abschnitt braucht `topic` (z. B. „Längen“) für den Namen im Lernplan.
3. `npm test`.
