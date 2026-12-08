# Schach-Akademie – Installieren und Anmelden

Schritt für Schritt erklärt, für jedes Familienmitglied. Dauert etwa 3 Minuten.
Die App ist kostenlos und braucht keinen App Store.

**Das brauchst du:**
- dein Handy mit Internet
- deinen **Spielernamen** und dein **Passwort**. Beides bekommst du von Ben.

Die Adresse der App:
**https://tattooloco80-collab.github.io/schach-akademie/**

---

## Teil 1: App aufs Handy holen (nur einmal nötig)

### iPhone oder iPad
1. Öffne **Safari**, das ist die App mit dem blauen Kompass. Andere Browser gehen hier nicht.
2. Tippe oben in die Adresszeile, gib die Adresse von oben ein und tippe auf **Öffnen**.
3. Tippe unten auf das **Teilen-Symbol**: ein Quadrat mit einem Pfeil nach oben.
4. Wische im Menü etwas nach oben und tippe auf **Zum Home-Bildschirm**.
5. Tippe oben rechts auf **Hinzufügen**.
6. Auf deinem Home-Bildschirm ist jetzt das Symbol **Schach-Akademie**.
   **Starte die App ab jetzt immer über dieses Symbol**, nicht mehr über Safari.

### Android-Handy
1. Öffne **Chrome**.
2. Tippe oben in die Adresszeile, gib die Adresse von oben ein und tippe auf **Enter**.
3. Tippe oben rechts auf die **drei Punkte ⋮**.
4. Tippe auf **Zum Startbildschirm hinzufügen**. Manchmal heißt es **App installieren**.
5. Tippe auf **Hinzufügen** bzw. **Installieren**.
6. Auf dem Startbildschirm ist jetzt das Symbol **Schach-Akademie**. Starte die App ab jetzt darüber.

Gut zu wissen: Lernen, Training und Spielen gegen den Computer funktionieren danach auch ohne Internet.

---

## Teil 2: Anmelden (nur einmal nötig)

1. Starte die App über das Symbol.
2. Tippe auf **🎮 Multiplayer**.
3. Gib bei **Spielername** deinen Spielernamen ein, zum Beispiel `ben`. Groß- und Kleinschreibung ist egal.
4. Gib bei **Passwort** dein Passwort ein.
5. Tippe auf **Anmelden & spielen**.
6. Du bist jetzt in der **Lobby**. Die App merkt sich die Anmeldung, du musst dich nicht noch einmal anmelden.

Falls eine Meldung erscheint:
- **„Spielername oder Passwort falsch“**: Prüfe, ob du dich vertippt hast. Hilft das nicht, frag Ben.
- **„nicht für die Familien-Lobby freigegeben“**: Ben muss dein Konto noch freischalten.

---

## Teil 3: Benachrichtigungen einschalten (empfohlen)

1. In der Lobby steht ein Kasten **🔔 Benachrichtigungen**. Tippe auf **Erlauben**.
2. Das Handy fragt noch einmal nach. Tippe wieder auf **Erlauben**.

Auf dem iPhone erscheint der Kasten nur, wenn du die App über das Symbol auf dem Home-Bildschirm gestartet hast (ab iOS 16.4).
Hast du früher schon „Erlauben“ getippt, musst du nichts tun: Einmal die Lobby öffnen reicht.

**So erfährst du, dass dich jemand herausfordert:**
- **Die App ist offen (egal welche Seite):**
  - Oben erscheint „… fordert dich heraus!“.
  - Es klingelt kurz und das Handy vibriert.
  - Tippe auf **Annehmen**, **Ablehnen** oder **Später**.
- **Die App liegt im Hintergrund oder ist ganz geschlossen:**
  - Du bekommst eine normale Handy-Benachrichtigung, wie bei WhatsApp.
  - Tippst du darauf, öffnet sich die App. Die Herausforderung steht dann in der Lobby: ✅ zum Annehmen.
  - Voraussetzung: Du hast einmal **Erlauben** getippt und danach einmal die Lobby geöffnet.
  - Ist das Handy aus oder ohne Internet, kommt die Meldung, sobald es wieder online ist (bis zu 15 Minuten lang).

Wer herausfordert, bekommt ebenfalls Bescheid, wenn der andere angenommen hat: „… hat angenommen“ → **Zur Partie**.

---

## Teil 4: Spielen

1. In der Lobby siehst du alle, die gerade die App offen haben.
2. Tippe neben einem Namen auf **Fordern**.
3. Der andere tippt auf **Annehmen**, oder in der Lobby auf das grüne Häkchen ✅.
   Dann geht die Partie bei beiden los. **Wer herausfordert, spielt Weiß.**
4. Ziehen: Tippe zuerst auf deine Figur, dann auf das Feld, wohin sie soll.
5. Ist der andere am Zug, wartest du einfach. Sein Zug erscheint von selbst.

**Wenn etwas dazwischenkommt:**
- **App zu, Anruf, Funkloch?** Öffne die App wieder → **Multiplayer** → in der Lobby auf **Fortsetzen**. Das klappt auf demselben Handy.
- Der **Zurück-Knopf** gibt die Partie **nicht** auf. Aufgeben geht nur mit der Fahne 🏳.

**Deine Familien-Elo (Wertungszahl):**
1. Am Anfang steht bei dir „noch nicht eingestuft“.
2. In der Lobby auf **Einstufungspartie starten** tippen und gegen den Computer spielen.
   Dabei **nicht** „Zurück“ oder „Tipp“ benutzen, sonst zählt die Partie nicht.
3. Nach **5 Partien** bekommst du deine Start-Elo.
4. Ab dann zählt jede Familien-Partie. In den ersten 10 Partien ändert sich die Zahl stärker („vorläufig“), danach ruhiger.

Spielt jemand, der noch nicht eingestuft ist, mit, wird die Partie nicht gewertet.
Die Zahl ist eine Schätzung für die Familie, keine offizielle Wertung wie im Schachverein.

---

## Für Ben: Wo finde ich die Spielernamen?

1. Öffne https://console.firebase.google.com → Projekt **schach-akademie-familie**.
2. Links auf **Authentication**, dann oben auf **Users**.
3. Jedes Konto steht dort als `name@familie.schach-akademie.invalid`. Der Teil vor dem **@** ist der Spielername.

Passwörter kann man dort nicht ablesen. „Passwort zurücksetzen“ funktioniert hier nicht, weil die Konten keine echte E-Mail-Adresse haben.
Hat jemand sein Passwort vergessen, das Konto löschen, mit demselben Namen neu anlegen und neu freischalten. Am besten Claude fragen, das führt dich durch.
