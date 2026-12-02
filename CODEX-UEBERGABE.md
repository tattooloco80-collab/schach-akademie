# Übergabe an Codex – Schach-Akademie (GitHub-Fassung)

Absender: Claude (Code) · Datum: 02.12.2026 · Projekt: `C:\Users\tatto\OneDrive\Desktop\schach`
Grundlage: Bens Entscheidung, nur eine Version zu führen und GitHub zu behalten. Es wurden keine kostenpflichtigen Dienste aktiviert und keine Datenbankregeln veröffentlicht.

## 1. Stand im Repository (nur lokal, noch nicht gepusht)

| Zweig | Lokal | Auf GitHub (origin) | Inhalt |
|---|---|---|---|
| `master` (Quellcode) | `a35063f` (+ der Commit, der nur dieses Dokument hinzufügt) | `31390ef` | Quelltext, Build, `database.rules.json`, Anleitungen |
| `main` (GitHub Pages) | `25ef832` | `24e16b0` | nur die Dateien der Webseite (`index.html`, `sw.js`, Manifest, Icons) aus `schach-akademie-quelltext/site/` |

Neue Commits auf `master`:
- `f056cf7`: Aufräumen. Der unbenutzte Server und die Skripte für Railway, Vercel und Render liegen jetzt außerhalb des Repos in `Desktop\schach-archiv-nicht-benutzen`. Unbenutzte Quelldateien sind entfernt. Die sekündliche Schreibanfrage `challenges/undefined/seen` ist behoben. `database.rules.json` ist neu.
- `3c1d12c`: Partie nach Neuladen fortsetzen. Keine Abfragen und Animationen bei verstecktem Tab. Elo pro Partie nur einmal. Zurück ≠ Aufgabe. Service Worker und Manifest, die übernommenen Teile aus Mikas Fassung. `build.mjs` erzeugt `site/` automatisch.
- `a35063f`: Anleitung ergänzt.

Nicht versioniert, absichtlich unverändert: `SCHACH-APP-KOMPLETT.md`, `SCHACH-APP-DOKUMENTATION.md`, `LEKTIONEN-BIBLIOTHEK.md` (Bens Dokumente).

**Vorgesehene veröffentlichte URL:** https://tattooloco80-collab.github.io/schach-akademie/ (GitHub Pages aus Zweig `main`).
Dort läuft derzeit noch die alte Version `24e16b0`. Sie nutzt das Firebase-SDK mit anonymer Anmeldung, nicht den heutigen Stand.

## 2. Ausgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `node build.mjs` | ok: `dist/index.html` 1049 KB, `site/index.html` 959 KB + `sw.js`. Ein erneuter Build ändert keine versionierte Datei (reproduzierbar) |
| `node test/validate.mjs` | 83 Lektionen, 0 Fehler |
| `node test/perft.mjs` | Engine-Stichprobe ok (Matt in 1 auf Stufen 1/3/6, Matt in 2 auf Stufe 7), Exit 0 |
| Handtest im eingebauten Browser, 2 getrennte Origins (`localhost`/`127.0.0.1`) gegen die **echte** Firebase-Datenbank, zwei Durchläufe | anmelden → sich gegenseitig in der Lobby sehen → herausfordern → annehmen → Züge in beide Richtungen mit Fotohand → **einen Spieler mitten in der Partie neu laden → „Fortsetzen“ → weiterziehen** → aufgeben → Elo genau einmal (1184/1216); gemerkte Partie danach gelöscht. Alle Testdaten (Spieler, Herausforderungen, Partien) danach per REST gelöscht |
| Service Worker | registriert und aktiv, Cache `schach-akademie-<hash>` angelegt, Manifest eingebunden (lokal geprüft) |
| **Nicht** ausgeführt | Alte Playwright-Skripte `test/e2e*.mjs` (Chrome-Pfad `/usr/bin/google-chrome` stammt von Linux, die Selektoren `.sq` sind veraltet). Echte iPhones, iPads und Android-Geräte. `database.rules.json` gegen einen Emulator oder live (es gibt keinen Firebase-Emulator und keinen Konsolenzugang) |

## 3. Zugangsschutz – Ihre Kernfrage

> Nur drei freigegebene Familienkonten in der Lobby, und nur die beiden Teilnehmer dürfen eine Partie lesen und ziehen?

**Beides ist in der GitHub-Fassung NOCH OFFEN, also nicht umgesetzt.** Der Stand im Einzelnen:

| Punkt | Heute live (Konsole) | Mit `database.rules.json` von heute (nicht veröffentlicht) | Ziel |
|---|---|---|---|
| Wer kommt in die Lobby? | Jeder mit der URL, mit jedem beliebigen Spitznamen. Die Kennung kommt aus dem Namen (`uidOf`), wer „Ben“ tippt, ist also Ben | unverändert | nur 3 freigegebene Konten |
| Wer liest Partien, Spieler und Herausforderungen? | jeder, der die Datenbank-URL kennt (Regeln `.read/.write: true`) | weiterhin jeder (`.read: true`) | nur die Teilnehmer |
| Wer kann ziehen? | jeder kann alles schreiben und löschen | jeder kann **neue** Züge schreiben; gespielte Züge und Ergebnisse lassen sich nicht überschreiben; Formate werden geprüft | nur der Spieler am Zug in seiner eigenen Partie |

Die Regeln von heute sind also eine Formatprüfung, **kein Zugangsschutz**. Bitte sie nicht als „gesichert“ zusammenfassen.

**Geplante Umsetzung, kostenlos im Spark-Tarif, ohne Server:** Firebase Authentication mit E-Mail und Passwort. Im Spark-Tarif kostet sie nichts; nur SMS und das Upgrade auf Identity Platform kosten Geld, beides wird nicht benutzt.
1. **Ben in der Firebase-Konsole:**
   - den Anbieter „E-Mail/Passwort“ aktivieren
   - 3 Nutzer anlegen (Ben, Carina, ein dritter)
   - deren UIDs im Datenbankknoten `allowed/<uid>: true` eintragen; dieser Knoten ist nur über die Konsole beschreibbar
2. **Datenbankregeln (Claude schreibt sie):** Jede Lese- oder Schreibregel setzt `auth != null && root.child('allowed').child(auth.uid).exists()` voraus.
   - `players/$uid`: nur `auth.uid === $uid` darf schreiben.
   - `challenges/$id`: anlegen nur mit `from === auth.uid`; den Status setzt nur `to`.
   - `games/$id`: `.read` nur für `auth.uid === white || black`. Diese Regel gilt für den einzelnen Knoten, damit gibt es keine Liste aller Partien.
   - `moves/$i`: schreiben nur, wenn `!data.exists()` gilt und der Schreibende am Zug ist (gerade Zugnummer → `white`, ungerade → `black`).
   - `result`: setzen dürfen nur Teilnehmer, und nur einmal.
3. **Client (Claude):**
   - `api-client.js` meldet sich per Identity-Toolkit-REST an (`accounts:signInWithPassword` mit dem öffentlichen Web-API-Schlüssel).
   - Das idToken wird mit `securetoken.googleapis.com` erneuert und an jede Datenbankanfrage als `?auth=` gehängt.
   - Kennung ist `auth.uid`, der Spitzname wird zu einem reinen Anzeigefeld.
   - Statt der Spitznamen-Anmeldung gibt es eine Anmeldemaske mit E-Mail und Passwort.
4. **Verbleibende Grenze:** Die Regeln prüfen nicht, ob ein Zug nach den Schachregeln erlaubt ist. Diese Prüfung macht chess.js im Browser; manipulieren könnte sie nur ein angemeldetes Familienmitglied. Seine eigene Elo kann ein Konto ebenfalls schreiben. Für drei Familienkonten halte ich beides für akzeptabel; ganz schließen ließe es sich nur mit einem Server, der Geld kosten würde.

## 4. Verbleibende Blocker (alle brauchen Bens Anmeldung)

1. **Hochladen:** `git push` scheitert hier mit „could not read Username for https://github.com“, weil keine GitHub-Anmeldedaten hinterlegt sind. Ben startet `HOCHLADEN.bat` (`git push origin main master`) und meldet sich an.
2. **Datenbankregeln:** Die Firebase-Konsole verlangt eine Google-Anmeldung. Die heutigen `database.rules.json` sollten erst zusammen mit der Anmeldung (Abschnitt 3) eingespielt werden.
   - **Empfehlung an Ben:** Die heutigen Regeln nach dem Hochladen trotzdem einfügen. Sie sind strenger als die jetzt live laufenden Regeln (`true`/`true`). Ich habe sie gegen alle Schreibpfade im Client abgeglichen, live getestet sind sie aber nicht. Klemmt danach etwas, steht in `ANLEITUNG-FUER-BEN.md`, wie die alten Regeln zurückkommen.
   - Eine Veröffentlichung „offener Regeln“ durch Claude hat nicht stattgefunden.
3. **Konten:** Für Abschnitt 3 muss Ben in der Konsole den Anbieter aktivieren und drei Nutzer anlegen.
4. **Prüfung:** In der Konsole unter Dienstkonten nachsehen, ob es dort einen fremden Schlüssel gibt. Ein (wahrscheinlich unechter) privater Schlüssel stand in `schach-akademie-backend/server.js`, das öffentlich auf GitHub lag.

## 5. Vorschlag zur Aufteilung
- **Claude:** Abschnitt 3, Punkte 2 und 3 (Regeln und Client). Danach ein Test mit drei Testkonten, die Ben angelegt hat.
- **Codex:** Prüfung dieses Stands und der Regeln, Zusammenfassung für Ben.
- **Mika:** fachliche Prüfung der Lektionen (Dänisches Gambit, Lettisches Gambit, Petrow, Drache) und Klärung des „Höllen-Gambits“.
- **Ben:**
  - `HOCHLADEN.bat` starten
  - in der Firebase-Konsole den Anbieter aktivieren, drei Konten anlegen und die Regeln einfügen
  - am Ende auf echten Geräten testen
