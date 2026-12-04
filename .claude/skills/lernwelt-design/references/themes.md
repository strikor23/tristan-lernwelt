# Themes (Ebene 3)

Wenige, sorgfältig gemachte Welten statt pro Kind neu generierter Designs. Ein Theme ist erst fertig, wenn es eigene Farben, Schriften, Bildsprache, Soundwords und Wortwahl hat. Nur die Akzentfarbe zu tauschen ist kein Theme.

## Gemeinsame Grundlage: Manga-Seite
Papier oder Nacht als Grund, Tusche als Kontur, Rasterpunkte als Schatten, harte Versatzschatten, Panels mit schrägen Schnitten, Speedlines und Soundwords für Bewegung.

## Archipel der Klingen (Tusche & Raster)
- Gefühl: aufgeschlagener Shōnen-Band, Schwarz-Weiß mit einer roten Schmuckfarbe.
- Farben: Papier #f3f1ea, Tusche #111, Rot #e3192b, Blitzgelb #ffd21f nur für Combos.
- Schrift: Dela Gothic One (Display), Zen Kaku Gothic New (Text).
- Bild: Silhouetten mit weißer Innenkontur, roter Sonnenkreis, Wellen als Tuschestriche, Rasterverläufe.
- Wörter: Klinge, Insel, Prüfung, ZACK!, SCHNITT!

## Neon-Distrikt 7 (Nachtarena) – gebaut
- Gefühl: Auswahlbildschirm eines Kampfspiels bei Nacht.
- Farben: Nacht #07080f, Panel #0f1428, Cyan #22e1ff, Magenta #ff2e88, Gelb #ffe45c. Bedeutung: Magenta = Fehler, Cyan = richtig, Gelb = Hauptaktion.
- Schrift: Big Shoulders Display (Display), Chakra Petch (Knöpfe, Etiketten), Zen Kaku Gothic New (Text).
- Bild: schräg geschnittene Panels, Scanlines, Leuchtkanten, Stadt im Hintergrund, Glitch nur bei Fehlern.
- Wörter: Kern, Distrikt, Run, SYNC!, HACKED!
- Umsetzung: `css/neon.css` (alles unter `[data-world=neon]`), `js/world/neon.js` (Startseite, Stadtplan, Seitenleiste im Spiel, Bilder), Bilder in `img/neon/`. Stadtplan-Punkte und Nebel stehen in `DISTRICTS` in Prozent des Bildes. Der Browser-Test spielt die Welt einmal durch (Teil L).

## Himmelsfestung Aerion (Farbseite / Abenteuerkarte)
- Gefühl: farbige Titelseite eines Abenteuer-Mangas, Weite und Wind.
- Farben: Himmel #8fd3ff → #fff3d6, Panel #fffaf0, Tinte #1d2340, Orange #f08c00, Smaragd #0f9d7a.
- Schrift: Bangers oder Dela Gothic One (Display), Nunito Sans (Text).
- Bild: schwebende Inseln als flache Farbflächen mit Tuschekontur, Wolkenbänder, Drache als Silhouette, Karte ist ein echter Weg zwischen Inseln.
- Wörter: Leuchtfeuer, Himmelsinsel, Reiter, WUSCH!, FEUER!

## Neues Theme anlegen
1. Gefühl in einem Satz und drei Bildreferenzen (Spiele, Manga-Seiten, Filme; nur als Qualitätsmaßstab, nie kopieren, keine fremden Figuren).
2. Alle Tokens belegen, Kontrast prüfen.
3. Drei Schlüsselbilder: Held, Weltkarte, Boss. Ohne diese drei Bilder geht kein Theme live.
4. Soundwords, Rangnamen, Mentor und Gegner in `js/world/settings.js`.
5. Qualitätscheck für Start, Karte, Aufgabe, Treffer, Fehler, Boss.

## Zuordnung aus dem Elternfragebogen
Der Fragebogen schlägt vor, das Kind entscheidet. Interessen → Vorschlag: Fantasy/Zelda/Drachen → Aerion; Technik/Zocken/Sci-Fi → Neon; Manga/Kampf/Piraten → Klingen. Beim ersten Start sieht das Kind die vorgeschlagene Welt zuerst, kann aber jede wählen und später wechseln.
