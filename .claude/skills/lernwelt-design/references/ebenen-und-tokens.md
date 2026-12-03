# Ebenen und Tokens

Ein Bildschirm entsteht aus vier Schichten. Jede höhere Schicht darf nur die Tokens der unteren überschreiben, nie Bauteile oder Abläufe.

| Ebene | Wer bestimmt | Was sie festlegt | Wo |
| --- | --- | --- | --- |
| 1 Kern | wir, fest | Bauteile, Bedienung, Zustände richtig/falsch/gesperrt, Lernlogik, Barrierefreiheit | `css/app.css`, `js/core/` |
| 2 Altersstufe | Alter/Klasse | Schriftgröße, Textmenge, Story-Länge, Animationsdosis, Zahl gleichzeitiger Optionen | `data-age` am `<html>` |
| 3 Theme (Welt) | Kind wählt beim Start | Farben, Schriften, Bildsprache, Soundwords, Namen, Texte | `data-world` am `<html>` + `js/world/settings.js` |
| 4 Persönlich | Spiel | Heldenname, Avatar-Teile, Ausrüstung, Titel, Lieblingsakzent | Spielstand |

## Token-Namen (Ebene 3 setzt sie, Bauteile lesen nur sie)
Farben: `--bg` Seite, `--pa` Panel, `--ink` Text und Kontur, `--mut` Nebentext, `--acc` Akzent/Hauptaktion, `--acc-ink` Text auf Akzent, `--hi` Combo/Highlight, `--ok` richtig, `--bad` falsch, `--tone` Rasterpunkte.
Schrift: `--f-display` Überschriften/Soundwords, `--f-body` Text, `--f-num` Zahlen (immer tabellarische Ziffern).
Form: `--line` Konturstärke (2–4 px), `--r` Radius (Manga: 0–4 px), `--drop` harter Schatten (Versatz), `--cut` Schräge an Panel-Ecken.
Bewegung: `--t-fast` 120 ms, `--t-hit` 350 ms, `--t-reward` 600 ms, `--ease-snap` cubic-bezier(.2,1.4,.4,1).
Bild: `--art-hero`, `--art-map`, `--art-boss` zeigen auf die Illustrationen des Themes.

## Altersstufen (Ebene 2)
| | 6–8 | 9–12 | 13+ |
| --- | --- | --- | --- |
| Grundschrift | 20 px | 17–18 px | 16 px |
| Text pro Panel | 1 Satz | bis 3 Sätze | frei |
| Story zwischen Leveln | Bild + 1 Satz, vorgelesen | 2–4 Sätze, überspringbar | Kapiteltext, überspringbar |
| Optionen gleichzeitig | max. 3 | max. 4–6 | frei |
| Animationsdosis | mittel, weich | hoch, schnell und knackig | sparsam, präzise |
| Ton | freundlich-mutig | locker, Augenhöhe | trocken, cool |
Das Alter ändert nie den Stoff oder die Prüfung, nur Darstellung und Dosis.

## Regeln
- Neue Farbe oder Schrift im Bauteil = Fehler. Erst Token anlegen, dann in jedem Theme belegen.
- Jedes Theme muss alle Tokens belegen und den Qualitätscheck in hell und dunkel bestehen.
- Ebene 4 darf nur `--acc` und Bilder austauschen, nie Kontraste brechen.
