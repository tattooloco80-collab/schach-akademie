# Übergabe an Codex – Schach-Akademie (GitHub-Fassung)

Absender: Claude (Code) · Datum: 02.12.2026 · Stand: Familienzugang umgesetzt · Projekt: `C:\Users\tatto\OneDrive\Desktop\schach`
Grundlage: Bens Entscheidung, nur eine Version zu führen und GitHub zu behalten. Ihr Auftrag: Familienzugang aus Abschnitt 3 lokal umsetzen, nur mit Emulator testen, nicht pushen.
**Es wurde nichts gepusht, keine Regel veröffentlicht, kein kostenpflichtiger Dienst aktiviert und nicht in die Live-Datenbank geschrieben.**

## 1. Stand im Repository (nur lokal)

| Zweig | Lokal | Auf GitHub (origin) | Inhalt |
|---|---|---|---|
| `master` (Quellcode) | siehe `git log -1 master` (Commit „Privater Familienzugang …“, direkt nach `f5d1272`) | `31390ef` | Quelltext, Build, `database.rules.json`, Tests, Anleitungen |
| `main` (GitHub Pages) | Commit „Familienzugang …“, direkt nach `25ef832` | `24e16b0` | nur `site/` (index.html, sw.js, Manifest, Icons) |

Live läuft weiter die alte Version `24e16b0` mit den offenen Konsolenregeln (`true`/`true`). Das ändert sich erst mit Bens Schritten in Abschnitt 4.

## 2. Was umgesetzt ist (Ihr Abschnitt 3)

**Client** (`schach-akademie-quelltext/src/api-client.js`, `app.js`)
- Anmeldung mit E-Mail und Passwort über Identity-Toolkit-REST (`accounts:signInWithPassword`, öffentlicher Web-API-Schlüssel der bisherigen Live-Seite). Das Token wird über `securetoken.googleapis.com` erneuert und an jede Anfrage als `?auth=` gehängt. Die Sitzung liegt in `localStorage.sa_mpAuth`.
- Kennung ist `auth.uid`. Der Spitzname ist nur noch ein Anzeigefeld. Die alte Ableitung `uidOf(name)` ist entfernt.
- Statt der Spitznamen-Eingabe gibt es eine Maske für E-Mail und Passwort. Bei 401/403 erscheinen „Dieses Konto ist nicht für die Familien-Lobby freigegeben“ bzw. „E-Mail oder Passwort falsch“, bei 401/403 in der Lobby geht es zurück zur Anmeldung.
- Emulatormodus: nur bei `localhost`/`127.0.0.1` **und** `localStorage.schachEmulator === 'an'`. Auf GitHub Pages ist er nicht erreichbar.

**Regeln** (`database.rules.json`). Jede Regel setzt `auth != null && allowed/<uid> === true` voraus.
- Wurzel und `allowed`: für Clients weder lesbar noch schreibbar; `allowed` pflegt nur Ben in der Konsole.
- `players`: freigegebene Konten lesen; schreiben nur den eigenen Knoten. Feldprüfung: Elo 100–3000, keine Zusatzfelder.
- `challenges`:
  - Anlegen nur mit `from === auth.uid`. Das Ziel muss freigegeben und nicht man selbst sein.
  - Den Status `pending → accepted/declined` setzt nur `to`.
  - `gameId` setzt nur `to`, einmalig, und nur auf eine Partie mit passender `challengeId`.
  - `seen` setzt nur `from`.
  - `from`, `to` und `createdAt` sind unveränderlich.
- `games/$id`:
  - `.read` nur für die beiden Teilnehmer. Eine Liste aller Partien gibt es nicht.
  - Anlegen nur durch `black` mit `ply 0`, ohne Züge und Ergebnis, zu einer offenen Herausforderung `from=white, to=auth.uid`.
- Züge: Multi-Path-PATCH `{ "moves/N": uci, "ply": N+1 }`.
  - Erlaubt nur, wenn `N === ply`, der Zug noch nicht existiert, noch kein Ergebnis gesetzt ist und `auth.uid` am Zug ist (gerade `ply` → Weiß).
  - Format `^[a-h][1-8][a-h][1-8][qrbn]?$`. `ply` darf nur zusammen mit dem Zug um 1 steigen.
  - Doppeltes Senden wird abgewiesen; der Client erkennt dabei seinen eigenen bereits gespeicherten Zug.
- `result`:
  - Wird einmal gesetzt, nur von einem Teilnehmer.
  - Remis oder Sieg des Gegners ist immer erlaubt (z. B. bei Aufgabe).
  - Den eigenen Sieg darf nur melden, wer gerade nicht am Zug ist, also den letzten Zug gemacht hat (z. B. Matt).

## 3. Ausgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `node test/rules.emulator.mjs` gegen Firebase-Emulator (Database :9000, Auth :9099, Projekt `demo-schach`, Konfiguration `firebase.emulator.json`) | **52 bestanden, 0 fehlgeschlagen.** Abgedeckt: ohne Anmeldung alles verboten (5); angemeldet, aber nicht freigegeben, alles verboten, auch Selbstfreigabe (5); Lobby für 3 freigegebene Konten inkl. Absenderfälschung, fremdes Ziel, Fremdschreiben (11); Partie anlegen inkl. fremder Herausforderung und vorbelegter Züge (5); nur Teilnehmer lesen (6); Zugreihenfolge, einmaliges Anfügen, Überschreiben, Löschen, falsches Format (14); Ergebnis (5); Elo-Grenzen (2) |
| Oberflächentest im eingebauten Browser gegen denselben Emulator, zwei Origins | Konto „fremd“ → „nicht freigegeben“; falsches Passwort → Meldung; zwei Familienkonten melden sich an, sehen sich, fordern heraus, nehmen an, 1. e4 e5; eine Seite neu geladen → „Fortsetzen“ → 2. Sf3; Aufgabe → Elo genau einmal (1199/1217) |
| Netzwerkprotokoll dieses Tests | keine Anfrage an `*.firebaseio.com` (Datenbank und Anmeldung liefen über `127.0.0.1`) |
| `node build.mjs` | ok, reproduzierbar |
| `node test/validate.mjs` | 83 Lektionen, 0 Fehler |
| `node test/perft.mjs` | ok, Exit 0 |
| **Nicht** geprüft | echte Anmeldung gegen das Live-Projekt (Anbieter dort noch nicht aktiviert); echte iPhones/Android-Geräte; alte Playwright-Skripte `test/e2e*.mjs` (veraltet) |

Emulator nachstellen: Java 21 und `firebase-tools` installieren, `firebase emulators:start --only database,auth --project demo-schach --config firebase.emulator.json`, dann `node schach-akademie-quelltext/test/rules.emulator.mjs`. Der Emulator lief nur aus einem temporären Ordner; im Repo liegt nur die Konfiguration.

## 4. Kleinste Freigabe, die Ben noch selbst machen muss

Alles braucht seine Anmeldung bei Firebase bzw. GitHub. Schritt für Schritt steht es in `ANLEITUNG-FUER-BEN.md`.
1. **Firebase-Konsole → Authentication:** Anbieter „E-Mail/Passwort“ einschalten. Im Spark-Tarif kostenlos, kein Upgrade nötig.
2. **Drei Nutzer anlegen** und ihre UIDs kopieren.
3. **Realtime Database → Daten:** Knoten `allowed` mit `<uid>: true` (boolesch) für alle drei anlegen.
4. **`HOCHLADEN.bat`** starten und bei GitHub anmelden (`git push origin main master`).
5. **Realtime Database → Regeln:** Inhalt von `database.rules.json` einfügen und veröffentlichen.

Die Reihenfolge ist so gewählt, dass die neue Seite beim Hochladen schon Konten vorfindet. Die neuen Regeln schließen außerdem die alte, offene Live-Version sofort aus.

Danach optional:
- In der Konsole nach einem fremden Dienstkontoschlüssel sehen (Hinweis aus der letzten Übergabe).
- Die alten Live-Daten unter `players`, `challenges` und `games` löschen. Sie stammen aus der Spitznamen-Zeit und sind nach Schritt 5 für niemanden mehr lesbar.

## 5. Verbleibende Grenzen (bewusst, ohne Server nicht kostenlos lösbar)

- Ob ein Zug nach den Schachregeln legal ist, prüft nur chess.js im Browser. Die Regeln prüfen Reihenfolge, Format und Berechtigung.
- Ein Konto kann seine eigene Elo im Bereich 100–3000 frei setzen. `whiteElo`/`blackElo` in der Partie sind ebenfalls nur Anzeigewerte.
- Das Ergebnis „Sieg“ wird nicht gegen die Stellung geprüft. Es kann nur von dem gemeldet werden, der zuletzt gezogen hat.
- Alle drei Punkte betreffen nur freigegebene Familienkonten. Fremde haben keinen Zugriff.
- Herausforderungen werden nur vom Absender oder Empfänger nach einer Stunde gelöscht. Abgeschlossene Partien bleiben liegen; die Datenmenge ist für drei Konten unerheblich.

## 6. Bitte an Codex

- Regeln und Client prüfen, vor allem Abschnitt 2 und 5.
- Für Ben zusammenfassen, ob der Stand so hochgeladen werden soll.
- Nach Bens Schritten 1–5 kann Claude einen kurzen Live-Test mit den echten Konten machen. Die Passwörter gibt Ben dafür selbst ein, Claude tippt sie nicht.

## 7. Nachtrag 02.12.2026, abends: Benachrichtigung bei Herausforderungen

Bens Frage (bei Codex wegen Nutzungslimit offen geblieben): „Bekommen wir Benachrichtigungen, wenn wir herausgefordert werden?“ Umgesetzt, kostenlos, ohne Server, ohne Änderung an `database.rules.json`.

- **App offen, beliebige Seite:**
  - Ein Hintergrund-Wächter (`watchFamily` in `app.js`) fragt alle 10 s nach.
  - Er hält dabei `lastSeen` aktuell. Damit ist man herausforderbar, auch wenn man nicht in der Lobby ist.
  - Bei einer neuen Herausforderung erscheinen ein Banner (Annehmen / Ablehnen / Später), ein Ton und eine Vibration.
  - Wer herausgefordert hat, sieht „… hat angenommen“ → Zur Partie.
  - In Lobby und Online-Partie ruht der Wächter.
- **App im Hintergrund:**
  - Abfrage höchstens alle 30 s, dazu eine Systembenachrichtigung über `registration.showNotification`.
  - Das braucht die Erlaubnis über den neuen Knopf „🔔 Erlauben“ in der Lobby; auf iOS nur als Home-Bildschirm-App ab 16.4.
  - Ein Tippen auf die Benachrichtigung holt die App nach vorn (`notificationclick` in `sw.template.js`).
- **App geschlossen:** keine Benachrichtigung. Echte Push-Nachrichten bräuchten einen Absender-Server, z. B. Cloud Functions mit Blaze-Tarif. Das wurde bewusst nicht umgesetzt.
- **Test im Emulator** mit den Konten `ben` und `carina` (Spielername-Anmeldung):
  - Ben auf der Startseite → Carina sieht ihn online und fordert heraus → Banner bei Ben nach wenigen Sekunden → Annehmen → beide in der Partie.
  - Umgekehrt: Ben fordert heraus und verlässt die Lobby → Carina nimmt über das Banner an → Ben bekommt „hat angenommen“ → Zur Partie, Weiß am Zug.
  - `rules.emulator.mjs` 52/52, `validate` 83/0, `perft` ok.
- **Nicht getestet:**
  - Systembenachrichtigung (im Testbrowser war die Berechtigung gesperrt)
  - echte Handys
- **Hinweis:** Beim Test wurde einmal versehentlich eine Anmeldung mit dem Testnamen `carina` gegen das Live-Auth-Projekt geschickt, bevor der Emulatormodus aktiv war. Das Ergebnis war „Spielername oder Passwort falsch“; es wurde nichts geschrieben.
- **Commits:** `master` lokal, nicht gepusht.

## 8. Nachtrag 02.12.2026, später: Echte Push-Nachrichten (auch bei geschlossener App)

Bens Auftrag: „Ja, bauen“ (Cloudflare-Lösung, kostenlos). Stand: lokal fertig und getestet, **noch nicht aktiv**. `PUSH_URL` in `api-client.js` ist leer, solange Ben den Worker nicht eingerichtet hat.

- **`push-server/worker.js`** (Cloudflare Worker, Gratis-Tarif):
  - `GET /vapid` liefert den öffentlichen Schlüssel.
  - `POST /notify {type:'challenge'|'accepted', challengeId}` mit `Authorization: Bearer <Firebase-ID-Token>`.
  - Der Worker hat keinen eigenen Datenbankzugang und speichert nichts. Er liest `challenges/<id>` und `push/<ziel>` mit dem Token des Absenders. Firebase prüft dabei Signatur und `allowed`.
  - Der Worker prüft zusätzlich die Rolle (`from` bzw. `to`), den Status und ein Alter unter 15 Minuten.
  - Push nur an bekannte Push-Dienste (FCM, Apple, Mozilla, WNS).
  - Verschlüsselung aes128gcm (RFC 8291), VAPID ES256 (RFC 8292), nur WebCrypto.
- **Regeln:** neuer Knoten `push/$uid/$device` mit `{endpoint (https), p256dh, auth, updatedAt}`.
  - Lesen dürfen alle freigegebenen Konten; der öffentliche Push-Endpunkt nützt ohne den privaten VAPID-Schlüssel nichts.
  - Schreiben darf nur der Eigentümer.
- **Client:**
  - `apiEnsurePush()` läuft bei jedem Lobby-Besuch, wenn die Erlaubnis vorliegt. Neues Abo, wenn sich der Schlüssel ändert; geschrieben wird nur bei Änderung.
  - `pushTrigger` nach dem Senden und nach dem Annehmen.
  - Beim Abmelden wird das Gerät gelöscht.
  - `sw.template.js` hat einen `push`-Handler mit `showNotification`; das Tag passt zum In-App-Tag, sodass keine doppelte Meldung entsteht.
- **Tests:**
  - `node test/rules.emulator.mjs`: 62/62.
  - `push-server/test-push.mjs`: 23/23. Schein-Push-Dienst, unabhängig entschlüsselt mit `http_ece`, VAPID-Signatur geprüft, Angriffsfälle ohne Versand.
    - Einschränkung: Der Emulator prüft keine Token-Signaturen; der Fall „gefälschtes Token“ ist erst live aussagekräftig.
  - Browser-Test mit zwei Edge-Instanzen (Playwright), Datenbank und Anmeldung im Emulator, echter WNS-Push:
    - Carinas App geschlossen → Meldung nach ~1 s.
    - Annahme → Meldung bei Ben nach ~1 s.
    - Bestanden mit dem Worker in Node und in `wrangler dev` (workerd).
  - `validate` 83/0, `perft` ok, `wrangler deploy --dry-run` ok.
- **Nicht getestet:** echte Handys (FCM/Android, Apple/iOS) und das echte Cloudflare-Konto.
- **Ben:** Schritte in `PUSH-EINRICHTEN-ANLEITUNG.md` (Regeln veröffentlichen, Cloudflare-Konto, `push-server/PUSH-EINRICHTEN.bat`).
  - Danach setzt Claude `PUSH_URL`, baut die App und lädt sie nach Bens Zustimmung hoch.
- **Update, gleicher Abend: live eingerichtet.**
  - Firebase-Regeln mit dem Knoten `push` veröffentlicht. Bens Zustimmung lag vor; vorher wurde verglichen, dass die Live-Regel inhaltlich gleich `database.rules.json` ohne `push` war.
  - Cloudflare-Konto von Ben. Wrangler-Login nur mit den Rechten `account:read user:read workers:write workers_scripts:write`; Ben hat selbst autorisiert.
  - Worker `schach-push` läuft unter `https://schach-push.schach-akademie-push.workers.dev`.
  - Die VAPID-Schlüssel sind nur als Cloudflare-Secrets hinterlegt.
  - Live geprüft:
    - `/vapid` antwortet.
    - CORS nur für die GitHub-Pages-Herkunft.
    - Ein gefälschtes Token wird vom echten Firebase mit 403 abgewiesen.
  - `PUSH_URL` ist gesetzt. Die Anleitungen (Handy und A4) sind angepasst.
