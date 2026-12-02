# Push-Nachrichten einschalten – Anleitung für Ben

Ziel: Wenn jemand herausfordert, bekommt das Handy des anderen eine Meldung, **auch wenn die App geschlossen ist**.
Kosten: 0 €. Dauer: etwa 15 Minuten. Du machst nur die Anmeldungen, den Rest erledigt ein Skript.

Reihenfolge: Schritt 1 → 2 → 3 → 4. Wenn etwas anders aussieht als hier beschrieben: aufhören und Claude ein Bildschirmfoto zeigen.

---

## Schritt 1: Neue Datenbankregel veröffentlichen (Firebase)

Die Regel erlaubt jedem Familienkonto, die Push-Anmeldung seines Handys zu speichern.

1. Öffne https://console.firebase.google.com und wähle das Projekt **schach-akademie-familie**.
2. Klicke links auf **Realtime Database** und dann oben auf den Reiter **Regeln**.
3. Öffne auf dem PC die Datei `Desktop\schach\database.rules.json` mit dem Editor (Rechtsklick → Öffnen mit → Editor).
4. Markiere dort alles (**Strg + A**) und kopiere es (**Strg + C**).
5. Zurück in Firebase: Klicke in das Regelfeld, markiere alles (**Strg + A**) und füge ein (**Strg + V**).
6. Klicke auf **Veröffentlichen**.

---

## Schritt 2: Kostenloses Cloudflare-Konto anlegen

1. Öffne https://dash.cloudflare.com/sign-up
2. Gib deine E-Mail-Adresse und ein neues Passwort ein und klicke auf **Sign up**.
3. Bestätige die E-Mail, die Cloudflare dir schickt (Link in der Mail anklicken).
4. Falls Cloudflare dir danach Angebote oder Tarife zeigt: nichts kaufen, einfach schließen. Der Gratis-Tarif ist automatisch aktiv.
   **Fragt Cloudflare nach einer Kreditkarte: abbrechen und Claude fragen.**

---

## Schritt 3: Push-Server einrichten (Doppelklick)

1. Öffne den Ordner `Desktop\schach\push-server`.
2. Doppelklicke auf **PUSH-EINRICHTEN.bat**. Ein schwarzes Fenster öffnet sich.
3. Der Browser öffnet eine Cloudflare-Seite. Dort anmelden (falls nötig) und auf **Allow** klicken. Dann zurück zum schwarzen Fenster.
4. Falls im schwarzen Fenster nach einem Namen für deine **workers.dev**-Adresse gefragt wird:
   Einen beliebigen Namen eintippen, zum Beispiel `ben-schach` (nur Kleinbuchstaben, Zahlen, Bindestrich), dann **Enter**.
   Bei einer Ja/Nein-Frage: **y** und **Enter**.
5. Am Ende steht **FERTIG** und eine Adresse, die auf `.workers.dev` endet. Fenster mit einer Taste schließen.

Der geheime Push-Schlüssel wird dabei automatisch erzeugt und nur bei Cloudflare gespeichert, nicht auf dem PC und nicht bei GitHub.

---

## Schritt 4: Claude Bescheid geben

Schreib Claude: **„Push-Server ist eingerichtet“**.
Claude trägt dann die Adresse in die App ein, testet und lädt die neue Version mit deiner Zustimmung hoch.

Danach muss jedes Familienmitglied **einmal** die App öffnen und auf **Multiplayer** tippen:
- Erscheint der Kasten **🔔 Benachrichtigungen**: auf **Erlauben** tippen und am Handy bestätigen.
- Wer schon früher „Erlauben“ getippt hat, muss nichts tun. Einmal die Lobby öffnen reicht.
- iPhone: Das klappt nur, wenn die App über das Symbol auf dem Home-Bildschirm gestartet wird (iOS 16.4 oder neuer).

---

## Gut zu wissen

- **Kosten:** Der Gratis-Tarif von Cloudflare erlaubt 100.000 Aufrufe pro Tag. Pro Herausforderung braucht die Familie 1 bis 2 Aufrufe.
- **Wer kann Nachrichten auslösen?** Nur angemeldete, freigeschaltete Familienkonten, und nur für eigene, frische Herausforderungen (höchstens 15 Minuten alt).
- **Was steht in der Nachricht?** Nur „Ben fordert dich zu einer Partie heraus.“ oder „Carina hat deine Herausforderung angenommen.“.
- **Abmelden** in der App beendet die Push-Nachrichten für dieses Handy.
