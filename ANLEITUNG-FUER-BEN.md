# Schach-Akademie – was du noch tun musst (ca. 5 Minuten)

Stand: 02.12.2026. Alles andere hat Claude erledigt.
Zwei Schritte brauchen deine Anmeldung, das darf Claude nicht für dich machen.

## Schritt 1: Neue Version hochladen

1. Öffne den Ordner `schach` auf deinem Desktop.
2. Doppelklick auf **HOCHLADEN.bat**.
3. Öffnet sich ein GitHub-Anmeldefenster: anmelden.
4. Steht da „FERTIG“: eine Taste drücken. Fertig.
5. Etwa 2 Minuten warten.

## Schritt 2: Datenbank absichern (erst NACH Schritt 1!)

1. Öffne https://console.firebase.google.com und melde dich an.
2. Klicke auf das Projekt **schach-akademie**.
3. Links: **Realtime Database** (ggf. unter „Build“ / „Erstellen“), oben den Reiter **Regeln** wählen.
4. Im Ordner `schach` die Datei **database.rules.json** mit dem Editor öffnen
   (Rechtsklick → Öffnen mit → Editor), alles markieren (Strg+A), kopieren (Strg+C).
5. Im Firebase-Fenster den alten Text komplett markieren (Strg+A) und den neuen einfügen (Strg+V).
6. Auf **Veröffentlichen** klicken.

Danach am Handy kurz testen: Multiplayer öffnen, anmelden.
Klappt etwas nicht: in Firebase wieder den alten Text einfügen
(`{ "rules": { ".read": true, ".write": true } }`) und Claude Bescheid geben.

## Schritt 3 (1 Minute): fremden Schlüssel prüfen

In Firebase: Zahnrad ⚙️ → **Projekteinstellungen** → **Dienstkonten**.
Siehst du dort einen Schlüssel, den du nicht selbst angelegt hast: löschen.
(Er stand in einer alten Datei, die öffentlich auf GitHub lag. Er sah unecht aus, sicher ist sicher.)

## Was Claude erledigt hat

- Fehler behoben: Das Online-Spiel hat jede Sekunde einen sinnlosen Eintrag in die Datenbank geschrieben.
- Die bisher online stehende Seite war eine **alte** Version. Die neue ist gebaut und getestet
  (zwei Test-Spieler: anmelden, herausfordern, annehmen, Züge hin und her, aufgeben, Elo – alles ok;
  Testdaten danach gelöscht).
- „Zum Home-Bildschirm“ auf dem iPhone ist jetzt vorbereitet (Manifest eingebunden).
- Neu (zweite Runde, Ideen aus Mikas Fassung übernommen):
  - Eine Online-Partie lässt sich nach dem Neuladen oder einem Verbindungsabbruch in der Lobby mit „Fortsetzen“ weiterspielen.
  - Der Zurück-Knopf zählt nicht mehr als Aufgabe. Aufgeben geht nur noch über 🏳.
  - Die Elo wird pro Partie nur einmal gewertet.
  - Die App startet nach dem ersten Besuch auch ohne Internet (Lernen und Spiel gegen den Computer).
  - Es gibt keine Abfragen mehr, solange die App im Hintergrund ist (spart Datenvolumen).
  - Getestet mit zwei Test-Spielern, Testdaten danach gelöscht.
- Entscheidung: Weitergeführt wird diese GitHub-Fassung (kostenlos). Mikas Fassung mit Cloud Run bräuchte ein Bezahlkonto bei Google.
- Server-Ordner und alle Startdateien für Railway/Vercel/Render, die Geld kosten könnten,
  liegen jetzt im Ordner `schach-archiv-nicht-benutzen` auf dem Desktop (nicht gelöscht).
- Kosten: Mit GitHub Pages und Firebase im Gratis-Tarif (ohne Kreditkarte) bleibt alles kostenlos.

## Hinweis

Die Elo kann ein technisch geschickter Spieler weiterhin selbst verändern (geht nur mit einer echten
Anmeldung zu verhindern). Für Spiele unter Freunden ist das unwichtig.
