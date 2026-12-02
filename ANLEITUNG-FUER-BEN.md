# Schach-Akademie – was du noch tun musst (ca. 15 Minuten)

Stand: 02.12.2026. Alles andere hat Claude erledigt und getestet.
Diese Schritte brauchen deine Anmeldung. Das darf Claude nicht für dich machen.
**Bitte genau in dieser Reihenfolge.** Alles bleibt kostenlos: Du musst nirgends eine Kreditkarte eintragen.
Will Firebase irgendwo einen „Upgrade“ oder „Blaze-Tarif“: abbrechen und Claude fragen.

## Schritt 1: Anmeldung mit E-Mail einschalten (2 Minuten)

1. Öffne https://console.firebase.google.com und melde dich an.
2. Klicke auf das Projekt **schach-akademie**.
3. Links: **Authentication** (ggf. unter „Build“ / „Erstellen“). Falls ein Knopf „Jetzt starten“ kommt: anklicken.
4. Oben den Reiter **Sign-in method** (Anmeldemethode) wählen.
5. **E-Mail/Passwort** anklicken → den ersten Schalter einschalten → **Speichern**.
   (Den zweiten Schalter „E-Mail-Link“ ausgeschaltet lassen.)

## Schritt 2: Drei Familienkonten anlegen (3 Minuten)

1. Immer noch in **Authentication**, oben den Reiter **Users** (Nutzer) wählen.
2. **Nutzer hinzufügen** → E-Mail-Adresse und ein Passwort (mindestens 6 Zeichen) eintragen → **Nutzer hinzufügen**.
3. Das für alle drei Personen wiederholen. Schreib dir E-Mail und Passwort für jeden auf.
4. In der Liste steht bei jedem Konto eine lange **Nutzer-UID** (z. B. `aB3xY...`).
   Fährst du mit der Maus darüber, erscheint ein Kopier-Symbol. Die brauchst du gleich.

## Schritt 3: Die drei Konten freischalten (3 Minuten)

Nur Konten, die hier eingetragen sind, kommen in die Lobby.

1. Links **Realtime Database** → oben den Reiter **Daten**.
2. Fahre mit der Maus über die oberste Zeile (die Adresse der Datenbank) → auf das **+** klicken.
3. Bei **Schlüssel** eintragen: `allowed` – bei Wert nichts, sondern rechts nochmal auf **+** klicken.
4. In der neuen Unterzeile: Schlüssel = **die erste UID** (einfügen), Wert = `true`
   (klein geschrieben, **ohne** Anführungszeichen).
5. Mit **+** die zweite und dritte UID genauso eintragen → **Hinzufügen**.

So soll es danach aussehen:
```
allowed
   aB3xY...  : true
   Kd92m...  : true
   Pq7Lw...  : true
```

## Schritt 4: Neue Version hochladen (2 Minuten)

1. Öffne den Ordner `schach` auf deinem Desktop.
2. Doppelklick auf **HOCHLADEN.bat**.
3. Öffnet sich ein GitHub-Anmeldefenster: anmelden.
4. Steht da „FERTIG“: eine Taste drücken.
5. Etwa 2 Minuten warten.

## Schritt 5: Datenbank absichern (2 Minuten)

1. In Firebase: **Realtime Database** → oben den Reiter **Regeln**.
2. Im Ordner `schach` die Datei **database.rules.json** mit dem Editor öffnen
   (Rechtsklick → Öffnen mit → Editor), alles markieren (Strg+A), kopieren (Strg+C).
3. Im Firebase-Fenster den alten Text komplett markieren (Strg+A) und den neuen einfügen (Strg+V).
4. Auf **Veröffentlichen** klicken.

Ab jetzt kann niemand ohne eines der drei Konten etwas lesen oder schreiben.

## Schritt 6: Am Handy testen

Siehe **HANDY-ANLEITUNG.md** (die kannst du auch an die Familie weitergeben).
Klappt die Anmeldung nicht: Claude Bescheid geben und die Meldung abschreiben, die die App zeigt.

## Schritt 7 (1 Minute): fremden Schlüssel prüfen

In Firebase: Zahnrad ⚙️ → **Projekteinstellungen** → **Dienstkonten**.
Siehst du dort einen Schlüssel, den du nicht selbst angelegt hast: löschen.
(Er stand in einer alten Datei, die öffentlich auf GitHub lag. Er sah unecht aus, sicher ist sicher.)

## Was Claude erledigt hat

- **Neu: privater Familienzugang.** Statt eines frei wählbaren Spitznamens meldet man sich mit E-Mail und Passwort an.
  Nur die drei freigeschalteten Konten sehen die Lobby. Eine Partie sehen nur die beiden, die sie spielen.
  Ziehen darf nur, wer am Zug ist, und jeder Zug zählt genau einmal.
  Das wurde in einer **Testkopie** der Datenbank auf diesem PC geprüft (52 von 52 Prüfungen bestanden),
  nicht in deiner echten Datenbank.
- Fehler behoben: Das Online-Spiel hat jede Sekunde einen sinnlosen Eintrag in die Datenbank geschrieben.
- Eine Online-Partie lässt sich nach dem Neuladen oder einem Verbindungsabbruch mit „Fortsetzen“ weiterspielen.
- Der Zurück-Knopf zählt nicht mehr als Aufgabe. Aufgeben geht nur noch über 🏳.
- Die Elo wird pro Partie nur einmal gewertet.
- Die App startet nach dem ersten Besuch auch ohne Internet (Lernen und Spiel gegen den Computer).
- „Zum Home-Bildschirm“ auf dem Handy ist vorbereitet.
- Entscheidung: Weitergeführt wird diese GitHub-Fassung (kostenlos). Mikas Fassung mit Cloud Run bräuchte ein Bezahlkonto bei Google.
- Alte Server-Dateien liegen im Ordner `schach-archiv-nicht-benutzen` auf dem Desktop (nicht gelöscht).
- Kosten: GitHub Pages, Firebase-Datenbank und die E-Mail-Anmeldung sind im Gratis-Tarif kostenlos.

## Hinweis

Ein angemeldetes Familienmitglied mit Technikwissen könnte seine eigene Elo verändern oder einen
regelwidrigen Zug senden (die Schachregeln prüft die App, nicht die Datenbank).
Fremde können das nicht. Ganz verhindern ginge nur mit einem eigenen Server, der Geld kostet.
