# Hinweis für Claude

Dieses Repository ist **öffentlich** und enthält nur die App. Die Arbeitsanweisungen, das Lernerprofil und alles Persönliche liegen im privaten Repository `strikor23/tristan-lernwelt-wissen` – lies dort zuerst `CLAUDE.md`.

Hier niemals Persönliches ablegen: keine Nachnamen, Noten, Profile, Testbefunde oder Fotos von Buchseiten.

Technik in Kürze: reine ES-Module ohne Build-Schritt (`index.html` → `js/app.js`). Neuer Stoff = neues Paket in `js/packs/`, eingetragen in `js/content.js`. Vor jedem Push `npm test` (Generatoren, Eingaben, Spielstand, Klick-Test im Browser); nur bei grün veröffentlichen. Spielstand-Format (`js/core/store.js`) nur mit Migration und Test ändern.
