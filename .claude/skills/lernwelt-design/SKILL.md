---
name: lernwelt-design
description: Gestaltungsregeln der Lernwelt. Vor jeder Änderung an Aussehen, Layout, Bildern, Animation, neuen Bildschirmen oder neuen Aufgabentypen laden; auch beim Anlegen eines neuen Themes oder einer Altersstufe.
---

# Lernwelt-Design

Die Lernwelt soll sich anfühlen wie ein gut gemachtes Spiel mit Manga-Seele, nicht wie Schulsoftware und nicht wie ein KI-Dashboard. Diese Datei sagt, **wie** gestaltet wird. Was gelernt wird, steht in den Paketen; die Lernlogik wird hier nie verändert.

## Vorgehen bei jeder Designaufgabe
1. **Erst ansehen.** App lokal starten (`python3 -m http.server`, Tür über `localStorage` öffnen wie in `tests/browser.test.mjs`) und die betroffenen Bildschirme bei 1280×800 und 390×844 fotografieren. Nie nach Gefühl aus dem Code gestalten.
2. **Ebene bestimmen.** Gehört die Änderung in den Kern, eine Altersstufe, ein Theme oder die persönliche Ebene? (siehe `references/ebenen-und-tokens.md`). Farben, Schriften, Radien, Schatten nur über Tokens, nie fest im Bauteil.
3. **Richtung in einem Satz.** Vor dem Code: „Dieser Bildschirm soll sich anfühlen wie …“. Wenn der Satz auch auf eine Banking-App passt, ist er falsch.
4. **Bauen**, ohne Spielstand-Format, Prüflogik oder Abläufe zu ändern.
5. **Qualitätscheck** aus `references/qualitaetscheck.md` mit Vorher/Nachher-Screenshots, dann `npm test`. Nur bei grün veröffentlichen.

## Die Haltung
- **Augenhöhe.** Cool und episch, nie niedlich. Keine Babysprache, keine Knuddelfiguren, keine Pastell-Bonbonwelt, kein Claymorphism. Altersstufe bestimmt Dosis, nicht Ernsthaftigkeit.
- **Eine Seite ist ein Panel-Layout, keine Kartensammlung.** Panels haben unterschiedliche Größen und Gewichte. Pro Bildschirm genau ein Held-Panel, das klar dominiert; alles andere ordnet sich unter.
- **Die Aufgabe ist der Star.** Im Spiel tritt alles Dekorative zurück. Effekte gehören zu Übergängen und Belohnungen, nie neben das Eingabefeld.
- **Bilder schlagen Kästen.** Lieber ein starkes Bild (Figur, Insel, Boss) als drei weitere Rahmen. Keine Strichmännchen: Figuren sind Silhouetten mit Kontur, Bewegung und Licht oder echte Illustrationen.
- **Weniger Text auf Kacheln.** Untertitel nur, wenn sie eine Entscheidung erleichtern. Listen mit über 12 Einträgen werden zu Grafiken (Fortschritt als Karte, nicht als Tag-Wolke).
- **Belohnung ist ein Moment.** Treffer, Combo, Stern, Rangaufstieg bekommen jeweils eine eigene kurze Inszenierung (Speedlines, Soundword, Zahl fliegt hoch), höchstens 600 ms, abbrechbar mit Enter.

## Verboten (typischer KI-Look)
- Gleich große abgerundete Karten im Raster mit Icon oben links, grauem Untertitel und Schatten `0 4px 12px rgba(0,0,0,.1)`.
- Lila-blaue Verläufe, Glasmorphism, Emoji als Icons, Inter/Roboto/Arial als Gestaltungsschrift.
- „Dashboard“-Kennzahlen-Kacheln für Kinder. Fortschritt wird als Weg, Karte, Ausrüstung oder Rang gezeigt.
- Zufällige Dekoration ohne Bezug zur Welt (Blobs, Konfetti überall, schwebende Kreise).
- Jede Fläche mit derselben Rahmenstärke und demselben Schatten.

## Bedienung (fest, gilt in jedem Theme)
- Trefferflächen mindestens 48 px, Hauptaktion mindestens 56 px hoch.
- Alles Ziehbare auch per Antippen (Karte antippen, dann Ziel). Enter prüft, Zahlentasten wählen Optionen, sichtbarer Fokus.
- Richtig/falsch nie nur über Farbe: immer zusätzlich Symbol, Text oder Form.
- Kontrast Text mindestens 4.5:1, große Schrift 3:1. `prefers-reduced-motion` schaltet Bewegung auf Überblendung.

## Dateien
- `references/ebenen-und-tokens.md`: die vier Ebenen, alle Token-Namen, Altersstufen.
- `references/themes.md`: die Themes mit Farben, Schriften, Bildsprache und Wortwahl; Regeln für neue Themes.
- `references/qualitaetscheck.md`: Prüfliste vor jedem Push.
