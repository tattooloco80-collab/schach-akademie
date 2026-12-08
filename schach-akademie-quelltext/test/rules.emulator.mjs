// Prüft database.rules.json gegen den lokalen Firebase-Emulator (Datenbank :9000, Auth :9099).
// Start des Emulators: firebase emulators:start --only database,auth --project demo-schach
// Aufruf: node test/rules.emulator.mjs   (schreibt NIE in die Live-Datenbank)
const DB = 'http://127.0.0.1:9000', NS = 'demo-schach-default-rtdb', AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
let pass = 0, failed = 0;

async function signUp(email) {
  const r = await fetch(`${AUTH}/accounts:signUp?key=demo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'test-passwort-123', returnSecureToken: true }) });
  const d = await r.json(); if (!r.ok) throw new Error('signUp ' + JSON.stringify(d));
  return { uid: d.localId, token: d.idToken };
}
async function req(user, method, path, body) {
  const q = new URLSearchParams({ ns: NS }); if (user && user.token) q.set('auth', user.token);
  const headers = user === 'owner' ? { Authorization: 'Bearer owner' } : {};
  const r = await fetch(`${DB}/${path}.json?${q}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  return { ok: r.ok, status: r.status, data: text ? JSON.parse(text) : null };
}
async function expect(label, should, user, method, path, body) {
  const r = await req(user, method, path, body);
  const good = should === 'erlaubt' ? r.ok : !r.ok;
  if (good) pass++; else failed++;
  console.log(`${good ? 'OK  ' : 'FEHL'} ${should.padEnd(8)} ${label}${good ? '' : `  (HTTP ${r.status} ${JSON.stringify(r.data)})`}`);
  return r;
}

// Emulator leeren, Konten anlegen
await fetch(`http://127.0.0.1:9099/emulator/v1/projects/demo-schach/accounts`, { method: 'DELETE' });
await req('owner', 'PUT', '', null);
const ben = await signUp('ben@familie.test'), carina = await signUp('carina@familie.test'), oma = await signUp('oma@familie.test'), fremd = await signUp('fremd@example.test');
await req('owner', 'PUT', 'allowed', { [ben.uid]: true, [carina.uid]: true, [oma.uid]: true });
const now = Date.now();

console.log('\n— Ohne Anmeldung —');
await expect('Wurzel lesen', 'verboten', null, 'GET', '');
await expect('Spielerliste lesen', 'verboten', null, 'GET', 'players');
await expect('Herausforderungen lesen', 'verboten', null, 'GET', 'challenges');
await expect('Spieler anlegen', 'verboten', null, 'PUT', 'players/x', { nickname: 'x', elo: 1200, lastSeen: now });
await expect('Freigabeliste lesen', 'verboten', null, 'GET', 'allowed');

console.log('\n— Angemeldet, aber NICHT freigegeben —');
await expect('Spielerliste lesen', 'verboten', fremd, 'GET', 'players');
await expect('eigenen Spieler anlegen', 'verboten', fremd, 'PUT', `players/${fremd.uid}`, { nickname: 'Fremd', elo: 1200, lastSeen: now });
await expect('Herausforderungen lesen', 'verboten', fremd, 'GET', 'challenges');
await expect('Herausforderung senden', 'verboten', fremd, 'POST', 'challenges', { from: fremd.uid, to: ben.uid, status: 'pending', createdAt: now });
await expect('sich selbst freigeben', 'verboten', fremd, 'PUT', `allowed/${fremd.uid}`, true);

console.log('\n— Freigegebene Familienkonten: Lobby —');
await expect('Ben legt eigenen Spieler an', 'erlaubt', ben, 'PUT', `players/${ben.uid}`, { nickname: 'Ben', elo: 1200, lastSeen: now });
await expect('Carina legt eigenen Spieler an', 'erlaubt', carina, 'PUT', `players/${carina.uid}`, { nickname: 'Carina', elo: 1200, lastSeen: now });
await expect('Oma legt eigenen Spieler an', 'erlaubt', oma, 'PUT', `players/${oma.uid}`, { nickname: 'Oma', elo: 1200, lastSeen: now });
await expect('Ben ändert Carinas Daten', 'verboten', ben, 'PUT', `players/${carina.uid}/elo`, 3000);
await expect('Ben liest Spielerliste', 'erlaubt', ben, 'GET', 'players');
await expect('Freigabeliste lesen (Ben)', 'verboten', ben, 'GET', 'allowed');
await expect('Ben fordert fremdes Konto heraus', 'verboten', ben, 'POST', 'challenges', { from: ben.uid, to: fremd.uid, status: 'pending', createdAt: now });
await expect('Ben fälscht Absender (Carina)', 'verboten', ben, 'POST', 'challenges', { from: carina.uid, to: oma.uid, status: 'pending', createdAt: now });
const ch = await expect('Ben fordert Carina heraus', 'erlaubt', ben, 'POST', 'challenges', { from: ben.uid, fromNickname: 'Ben', to: carina.uid, toNickname: 'Carina', status: 'pending', createdAt: now });
const cid = ch.data.name;
await expect('Ben nimmt eigene Herausforderung an', 'verboten', ben, 'PUT', `challenges/${cid}/status`, 'accepted');

console.log('\n— Partie anlegen —');
const game = { white: ben.uid, whiteName: 'Ben', whiteElo: 1200, black: carina.uid, blackName: 'Carina', blackElo: 1200, createdAt: now, ply: 0, challengeId: cid };
await expect('Oma legt Partie zu fremder Herausforderung an', 'verboten', oma, 'POST', 'games', { ...game, black: oma.uid });
await expect('Partie mit vorbelegten Zügen', 'verboten', carina, 'POST', 'games', { ...game, moves: { 0: 'e2e4' } });
const g = await expect('Carina legt Partie an (nimmt an)', 'erlaubt', carina, 'POST', 'games', game);
const gid = g.data.name;
await expect('Carina setzt Herausforderung auf angenommen', 'erlaubt', carina, 'PATCH', `challenges/${cid}`, { gameId: gid, status: 'accepted' });
await expect('Ben markiert Herausforderung als gesehen', 'erlaubt', ben, 'PUT', `challenges/${cid}/seen`, true);

console.log('\n— Nur Teilnehmer lesen die Partie —');
await expect('Ben liest Partie', 'erlaubt', ben, 'GET', `games/${gid}`);
await expect('Carina liest Partie', 'erlaubt', carina, 'GET', `games/${gid}`);
await expect('Oma (freigegeben, nicht beteiligt) liest Partie', 'verboten', oma, 'GET', `games/${gid}`);
await expect('Fremdes Konto liest Partie', 'verboten', fremd, 'GET', `games/${gid}`);
await expect('Ohne Anmeldung Partie lesen', 'verboten', null, 'GET', `games/${gid}`);
await expect('Ben listet alle Partien', 'verboten', ben, 'GET', 'games');

console.log('\n— Nur der Spieler am Zug fügt den nächsten Zug einmal an —');
const mv = (i, uci) => ({ ['moves/' + i]: uci, ply: i + 1 });
await expect('Carina (Schwarz) zieht zuerst', 'verboten', carina, 'PATCH', `games/${gid}`, mv(0, 'e7e5'));
await expect('Oma zieht in fremder Partie', 'verboten', oma, 'PATCH', `games/${gid}`, mv(0, 'e2e4'));
await expect('Ben: Zug ohne ply', 'verboten', ben, 'PUT', `games/${gid}/moves/0`, 'e2e4');
await expect('Ben: nur ply erhöhen', 'verboten', ben, 'PUT', `games/${gid}/ply`, 1);
await expect('Ben: ungültiges Zugformat', 'verboten', ben, 'PATCH', `games/${gid}`, mv(0, 'Ke2'));
await expect('Ben: Zug an falscher Stelle (5)', 'verboten', ben, 'PATCH', `games/${gid}`, { 'moves/5': 'e2e4', ply: 1 });
await expect('Ben zieht 1. e4', 'erlaubt', ben, 'PATCH', `games/${gid}`, mv(0, 'e2e4'));
await expect('Ben zieht noch einmal', 'verboten', ben, 'PATCH', `games/${gid}`, mv(1, 'd2d4'));
await expect('Ben überschreibt Zug 0', 'verboten', ben, 'PATCH', `games/${gid}`, { 'moves/0': 'd2d4', ply: 1 });
await expect('Carina zieht 1… e5', 'erlaubt', carina, 'PATCH', `games/${gid}`, mv(1, 'e7e5'));
await expect('Carina überschreibt ihren Zug', 'verboten', carina, 'PATCH', `games/${gid}`, { 'moves/1': 'c7c5' });
await expect('Carina löscht Zug 0', 'verboten', carina, 'DELETE', `games/${gid}/moves/0`);
await expect('Carina löscht die Partie', 'verboten', carina, 'DELETE', `games/${gid}`);
await expect('Ben zieht 2. Sf3', 'erlaubt', ben, 'PATCH', `games/${gid}`, mv(2, 'g1f3'));

console.log('\n— Ergebnis —');
await expect('Carina erklärt sich zur Siegerin, obwohl sie am Zug ist', 'verboten', carina, 'PUT', `games/${gid}/result`, { winner: 'b', reason: 'game' });
await expect('Oma setzt Ergebnis', 'verboten', oma, 'PUT', `games/${gid}/result`, { winner: 'w', reason: 'resign' });
await expect('Ben (hat zuletzt gezogen) meldet Sieg, z. B. Matt', 'erlaubt', ben, 'PUT', `games/${gid}/result`, { winner: 'w', reason: 'game' });
await expect('Ergebnis ein zweites Mal setzen', 'verboten', ben, 'PUT', `games/${gid}/result`, { winner: 'draw', reason: 'x' });
await expect('Zug nach Partieende', 'verboten', carina, 'PATCH', `games/${gid}`, mv(3, 'b8c6'));

console.log('\n— Elo —');
await expect('Ben schreibt eigene Elo', 'erlaubt', ben, 'PUT', `players/${ben.uid}/elo`, 1216);
await expect('Ben schreibt Elo außerhalb 100–3000', 'verboten', ben, 'PUT', `players/${ben.uid}/elo`, 5000);

console.log('\n— Einstufung und Partienzähler —');
await expect('Ben speichert Einstufung (Server-Zeit)', 'erlaubt', ben, 'PATCH', `players/${ben.uid}`, { elo: 950, games: 0, placedAt: { '.sv': 'timestamp' } });
await expect('Ben: Elo + Zähler nach Partie', 'erlaubt', ben, 'PATCH', `players/${ben.uid}`, { elo: 970, games: 1 });
await expect('Ben: Einstufungszeit in der Zukunft', 'verboten', ben, 'PUT', `players/${ben.uid}/placedAt`, Date.now() + 86400000);
await expect('Ben: Einstufungszeit als Text', 'verboten', ben, 'PUT', `players/${ben.uid}/placedAt`, 'gestern');
await expect('Ben: negativer Zähler', 'verboten', ben, 'PUT', `players/${ben.uid}/games`, -1);
await expect('Ben: Zähler mit Komma', 'verboten', ben, 'PUT', `players/${ben.uid}/games`, 1.5);
await expect('Ben ändert Carinas Einstufung', 'verboten', ben, 'PATCH', `players/${carina.uid}`, { placedAt: { '.sv': 'timestamp' } });
await expect('Ben ändert Carinas Zähler', 'verboten', ben, 'PUT', `players/${carina.uid}/games`, 99);
await expect('fremdes Konto speichert Einstufung', 'verboten', fremd, 'PATCH', `players/${fremd.uid}`, { nickname: 'F', elo: 900, lastSeen: now, games: 0, placedAt: now });
await expect('Ben: weiteres unbekanntes Feld', 'verboten', ben, 'PUT', `players/${ben.uid}/titel`, 'GM');

console.log('\n— Push-Anmeldungen —');
const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: 'BPk', auth: 'xyz', updatedAt: now };
await expect('Ben speichert eigenes Gerät', 'erlaubt', ben, 'PUT', `push/${ben.uid}/geraet0001`, sub);
await expect('Ben schreibt Gerät bei Carina', 'verboten', ben, 'PUT', `push/${carina.uid}/geraet0001`, sub);
await expect('Ben: Adresse ohne https', 'verboten', ben, 'PUT', `push/${ben.uid}/geraet0002`, { ...sub, endpoint: 'http://evil.test/x' });
await expect('Ben: Zusatzfeld', 'verboten', ben, 'PUT', `push/${ben.uid}/geraet0002`, { ...sub, extra: 1 });
await expect('Ben: ungültiger Geräteschlüssel', 'verboten', ben, 'PUT', `push/${ben.uid}/x`, sub);
await expect('Carina liest Bens Geräte (für Push-Server)', 'erlaubt', carina, 'GET', `push/${ben.uid}`);
await expect('fremdes Konto liest Bens Geräte', 'verboten', fremd, 'GET', `push/${ben.uid}`);
await expect('ohne Anmeldung lesen', 'verboten', null, 'GET', `push/${ben.uid}`);
await expect('fremdes Konto speichert eigenes Gerät', 'verboten', fremd, 'PUT', `push/${fremd.uid}/geraet0001`, sub);
await expect('Ben löscht eigenes Gerät', 'erlaubt', ben, 'DELETE', `push/${ben.uid}/geraet0001`);

console.log('\n— Herausforderung zurückziehen —');
const wc = await expect('Ben fordert Carina heraus', 'erlaubt', ben, 'POST', 'challenges', { from: ben.uid, fromNickname: 'Ben', to: carina.uid, toNickname: 'Carina', status: 'pending', createdAt: Date.now() });
await expect('Oma löscht Bens Herausforderung', 'verboten', oma, 'DELETE', `challenges/${wc.data.name}`);
await expect('fremdes Konto löscht sie', 'verboten', fremd, 'DELETE', `challenges/${wc.data.name}`);
await expect('Ben zieht seine Herausforderung zurück', 'erlaubt', ben, 'DELETE', `challenges/${wc.data.name}`);
await expect('Carina nimmt Zurückgezogene an (Status)', 'verboten', carina, 'PATCH', `challenges/${wc.data.name}`, { status: 'accepted' });

console.log(`\nErgebnis: ${pass} bestanden, ${failed} fehlgeschlagen`);
process.exit(failed ? 1 : 0);
