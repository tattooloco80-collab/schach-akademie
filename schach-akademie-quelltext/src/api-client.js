// Multiplayer über Firebase Realtime Database (REST) mit privatem Familienzugang.
// Anmeldung: Firebase Authentication mit E-Mail und Passwort (kostenlos im Spark-Tarif).
// Zugriff: nur Konten, die in der Datenbank unter allowed/<uid> freigegeben sind (siehe database.rules.json).
// Kein eigener Server nötig.

const FIREBASE = {
  apiKey: 'AIzaSyAPdq_sCrYLas-Blr0e6wqCWryNtuoGQmM', // öffentlicher Web-Schlüssel, kein Geheimnis
  db: 'https://schach-akademie-familie-default-rtdb.europe-west1.firebasedatabase.app',
  ns: 'schach-akademie-familie-default-rtdb',
};
const ONLINE_MS = 90000;
const CHALLENGE_MS = 10 * 60000;
const AUTH_KEY = 'sa_mpAuth:' + FIREBASE.ns;
const FAMILY_MAIL_SUFFIX = '@familie.schach-akademie.invalid';

// Nur für lokale Tests: Firebase-Emulator statt Live-Datenbank.
// Aktiv ausschließlich auf localhost/127.0.0.1 und nur, wenn localStorage 'schachEmulator' = 'an' gesetzt ist.
const EMU = (() => {
  try {
    return ['localhost', '127.0.0.1'].includes(location.hostname) && localStorage.getItem('schachEmulator') === 'an';
  } catch (e) { return false; }
})();
// Push-Server (Cloudflare Worker, siehe push-server/). Leer = echte Push-Nachrichten aus.
const PUSH_URL = EMU ? 'http://127.0.0.1:8787' : 'https://schach-push.schach-akademie-push.workers.dev';
const DB = EMU ?'http://127.0.0.1:9000' : FIREBASE.db;
const AUTH_URL = EMU ? 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1' : 'https://identitytoolkit.googleapis.com/v1';
const TOKEN_URL = EMU ? 'http://127.0.0.1:9099/securetoken.googleapis.com/v1' : 'https://securetoken.googleapis.com/v1';

let currentUser = null;
let session = null; // { uid, email, idToken, refreshToken, expires }

const loadSession = () => { try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch (e) { return null; } };
const saveSession = (s) => { session = s; try { s ? localStorage.setItem(AUTH_KEY, JSON.stringify(s)) : localStorage.removeItem(AUTH_KEY); } catch (e) {} };
session = loadSession();

class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }

async function timed(url, opts = {}, ms = 8000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ctl.signal }); } finally { clearTimeout(t); }
}

const AUTH_ERRORS = {
  INVALID_LOGIN_CREDENTIALS: 'Spielername oder Passwort falsch',
  INVALID_PASSWORD: 'Spielername oder Passwort falsch',
  EMAIL_NOT_FOUND: 'Spielername oder Passwort falsch',
  INVALID_EMAIL: 'Bitte prüfe deinen Spielernamen',
  USER_DISABLED: 'Dieses Konto ist gesperrt',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Zu viele Versuche – bitte später noch einmal',
  MISSING_PASSWORD: 'Bitte Passwort eingeben',
};

async function freshToken() {
  if (!session) throw new ApiError('Nicht angemeldet', 401);
  if (Date.now() < session.expires) return session.idToken;
  const res = await timed(`${TOKEN_URL}/token?key=${FIREBASE.apiKey}`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(session.refreshToken),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 400) { saveSession(null); throw new ApiError('Bitte melde dich erneut an', 401); }
    throw new ApiError('Keine Verbindung', 0);
  }
  saveSession({ ...session, idToken: data.id_token, refreshToken: data.refresh_token, expires: Date.now() + (Number(data.expires_in) - 60) * 1000 });
  return session.idToken;
}

async function db(method, path, body) {
  const token = await freshToken();
  const q = new URLSearchParams({ auth: token });
  if (EMU) q.set('ns', 'demo-schach-default-rtdb');
  let res;
  try {
    res = await timed(`${DB}/${path}.json?${q}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (e) { throw new ApiError('Keine Verbindung', 0); }
  if (res.status === 401 || res.status === 403) throw new ApiError('Kein Zugriff', 403);
  if (!res.ok) throw new ApiError('HTTP ' + res.status, res.status);
  return res.json();
}

const fail = (e, fallback) => ({ error: e && e.status === 403 ? 'Dieses Konto ist nicht für die Familien-Lobby freigegeben.' : e && e.status === 401 ? e.message : fallback, status: e && e.status });

// Elo-Angaben eines Spielers. placedAt fehlt = noch nicht eingestuft (die alte Start-Elo 1200 zählt dann nicht).
const ratingInfo = (p) => ({ elo: (p && p.elo) || 1200, placedAt: (p && p.placedAt) || 0, games: (p && p.games) || 0 });
export const PROVISIONAL_GAMES = 10;
export const sessionUid = () => (session ? session.uid : null);

// Nur für die App-Logik: Nutzer, der in der Lobby erscheint.
async function loadProfile() {
  const uid = session.uid;
  let p = await db('GET', `players/${uid}`);
  if (!p) {
    const localName = (session.email || 'Spieler').split('@')[0].slice(0, 30) || 'Spieler';
    const nick = session.email?.endsWith(FAMILY_MAIL_SUFFIX) ? localName[0].toUpperCase() + localName.slice(1) : localName;
    p = { nickname: nick, elo: 1200, lastSeen: Date.now() };
    await db('PUT', `players/${uid}`, p);
  }
  currentUser = { uid, nickname: p.nickname, ...ratingInfo(p), email: session.email };
  return currentUser;
}

export const hasSession = () => !!session;
export const usesEmulator = () => EMU;

export async function apiLogin(playerName, password) {
  const identifier = String(playerName || '').trim().toLowerCase();
  const email = identifier.includes('@') ? identifier : identifier + FAMILY_MAIL_SUFFIX;
  try {
    const res = await timed(`${AUTH_URL}/accounts:signInWithPassword?key=${FIREBASE.apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: String(password || ''), returnSecureToken: true }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const code = String(data?.error?.message || '').split(' ')[0];
      return { error: AUTH_ERRORS[code] || 'Anmeldung fehlgeschlagen' };
    }
    saveSession({ uid: data.localId, email: data.email, idToken: data.idToken, refreshToken: data.refreshToken, expires: Date.now() + (Number(data.expiresIn) - 60) * 1000 });
  } catch (e) {
    return { error: 'Keine Verbindung zum Server' };
  }
  return apiResume();
}

// Gespeicherte Anmeldung wiederverwenden (App-Neustart).
export async function apiResume() {
  try {
    const user = await loadProfile();
    return { success: true, user };
  } catch (e) {
    if (e.status === 403) { saveSession(null); currentUser = null; }
    return fail(e, 'Keine Verbindung zum Server');
  }
}

export async function apiLogout() {
  try { if (currentUser) await db('PUT', `players/${currentUser.uid}/lastSeen`, 0); } catch (e) {}
  // Nach dem Abmelden keine Push-Nachrichten mehr an dieses Gerät.
  try {
    const device = localStorage.getItem('sa_pushDevice');
    if (currentUser && device) await db('DELETE', `push/${currentUser.uid}/${device}`);
    localStorage.removeItem('sa_pushSaved');
  } catch (e) {}
  currentUser = null;
  saveSession(null);
}

export async function apiRename(newNick) {
  if (!currentUser) return { error: 'Nicht angemeldet' };
  const nick = String(newNick || '').trim().slice(0, 30);
  if (!nick) return { error: 'Gib einen Namen ein' };
  try {
    await db('PUT', `players/${currentUser.uid}/nickname`, nick);
    currentUser = { ...currentUser, nickname: nick };
    return { success: true, user: currentUser };
  } catch (e) { return fail(e, 'Speichern fehlgeschlagen'); }
}

export async function apiLobbyState() {
  const me = currentUser;
  if (!me) return { error: 'Nicht angemeldet', status: 401 };
  const now = Date.now();
  try {
    const [players, challenges] = await Promise.all([
      db('GET', 'players'),
      db('GET', 'challenges'),
      db('PUT', `players/${me.uid}/lastSeen`, now),
    ]);
    // Mit Push-Server ist die ganze Familie herausforderbar (Offline-Mitglieder bekommen eine Handy-Meldung),
    // ohne Push-Server nur, wer gerade online ist.
    const list = Object.entries(players || {})
      .filter(([uid, p]) => uid !== me.uid && p && (PUSH_URL || now - (p.lastSeen || 0) < ONLINE_MS))
      .map(([uid, p]) => ({ uid, nickname: p.nickname, ...ratingInfo(p), online: now - (p.lastSeen || 0) < ONLINE_MS }))
      .sort((a, b) => (b.online - a.online) || String(a.nickname).localeCompare(String(b.nickname)));
    const incoming = [], outgoing = []; let started = null;
    for (const [id, c] of Object.entries(challenges || {})) {
      if (!c) continue;
      const age = now - (c.createdAt || 0);
      if (c.to === me.uid && c.status === 'pending' && age < CHALLENGE_MS) incoming.push({ id, ...c });
      if (c.from === me.uid && c.status === 'pending' && age < CHALLENGE_MS) outgoing.push({ id, to: c.to });
      if (c.from === me.uid && c.status === 'accepted' && c.gameId && !c.seen && age < 6 * CHALLENGE_MS && !started) started = { id, gameId: c.gameId, opponent: c.toNickname };
      if (age > 3600000 && (c.from === me.uid || c.to === me.uid)) db('DELETE', `challenges/${id}`).catch(() => {});
    }
    if (players && players[me.uid]) currentUser = { ...me, nickname: players[me.uid].nickname, ...ratingInfo(players[me.uid]) };
    return { players: list, challenges: incoming, outgoing, started, user: currentUser };
  } catch (e) { return fail(e, 'Keine Verbindung'); }
}

export async function apiMarkSeen(challengeId) {
  if (!challengeId) return;
  try { await db('PUT', `challenges/${challengeId}/seen`, true); } catch (e) {}
}

export async function apiSendChallenge(opponentUid, opponentNickname) {
  const me = currentUser;
  if (!me) return { error: 'Nicht angemeldet' };
  try {
    const r = await db('POST', 'challenges', {
      from: me.uid, fromNickname: me.nickname, to: opponentUid, toNickname: opponentNickname,
      status: 'pending', createdAt: Date.now(),
    });
    pushTrigger('challenge', r.name);
    return { success: true, challengeId: r.name };
  } catch (e) { return fail(e, 'Senden fehlgeschlagen'); }
}

export async function apiAcceptChallenge(challengeId) {
  const me = currentUser;
  if (!me) return { error: 'Nicht angemeldet' };
  try {
    const c = await db('GET', `challenges/${challengeId}`);
    if (!c) return { error: 'Die Herausforderung wurde zurückgezogen' };
    if (c.status !== 'pending') return { error: 'Herausforderung nicht mehr verfügbar' };
    const [opp, mine] = await Promise.all([db('GET', `players/${c.from}`), db('GET', `players/${me.uid}`)]);
    const oppElo = (opp && opp.elo) || 1200;
    const g = await db('POST', 'games', {
      white: c.from, whiteName: c.fromNickname, whiteElo: oppElo,
      black: me.uid, blackName: me.nickname, blackElo: (mine && mine.elo) || me.elo,
      createdAt: Date.now(), ply: 0, challengeId,
    });
    await db('PATCH', `challenges/${challengeId}`, { gameId: g.name, status: 'accepted' });
    pushTrigger('accepted', challengeId);
    return { success: true, gameId: g.name, opponent: c.fromNickname, oppElo };
  } catch (e) { return fail(e, 'Annehmen fehlgeschlagen'); }
}

// Eigene, noch nicht angenommene Herausforderung zurückziehen (löschen; Regeln erlauben das Absender und Empfänger).
export async function apiWithdrawChallenge(challengeId) {
  try {
    const c = await db('GET', `challenges/${challengeId}`);
    if (!c) return { success: true };
    if (c.status !== 'pending') return { error: 'Schon angenommen – die Partie läuft' };
    await db('DELETE', `challenges/${challengeId}`);
    return { success: true };
  } catch (e) { return fail(e, 'Zurückziehen fehlgeschlagen'); }
}

export async function apiDeclineChallenge(challengeId) {
  try { await db('PUT', `challenges/${challengeId}/status`, 'declined'); return { success: true }; } catch (e) { return fail(e, 'Fehler'); }
}

export async function apiGetGameState(gameId) {
  try {
    const g = await db('GET', `games/${gameId}`);
    if (!g) return { error: 'Partie nicht gefunden' };
    const m = g.moves || {};
    g.moves = Array.isArray(m) ? m.filter((x) => x != null) : Object.keys(m).sort((a, b) => a - b).map((k) => m[k]);
    return { game: g };
  } catch (e) {
    if (e.status === 403) return { error: 'Partie nicht gefunden', status: 403 };
    return fail(e, 'Keine Verbindung');
  }
}

// Zug als nächsten Halbzug anfügen: moves/<index> und ply werden gemeinsam geschrieben.
export async function apiSendMove(gameId, index, uci) {
  for (let i = 0; i < 3; i++) {
    try {
      await db('PATCH', `games/${gameId}`, { ['moves/' + index]: uci, ply: index + 1 });
      return { success: true };
    } catch (e) {
      // Bestätigung verloren? Dann steht der Zug schon in der Partie.
      try { const g = await apiGetGameState(gameId); if (g.game && g.game.moves[index] === uci) return { success: true }; } catch (e2) {}
      if (e.status === 403) return { error: 'Zug nicht erlaubt' };
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  return { error: 'Zug nicht übertragen' };
}

export async function apiEndGame(gameId, result) {
  try {
    const cur = await db('GET', `games/${gameId}/result`);
    if (!cur) await db('PUT', `games/${gameId}/result`, result);
    return { success: true };
  } catch (e) { return fail(e, 'Fehler'); }
}

// Familien-Partie werten. Nur wenn beide Spieler schon vor Partiebeginn eingestuft waren.
// Vorläufige Phase (erste PROVISIONAL_GAMES Partien): K = 40, danach K = 20 (wie bei der FIDE).
export async function apiRateGame(gameId, score) {
  const me = currentUser;
  if (!me) return null;
  try {
    const g = await db('GET', `games/${gameId}`);
    if (!g) return null;
    const meWhite = g.white === me.uid, oppUid = meWhite ? g.black : g.white;
    const [mine, opp] = await Promise.all([db('GET', `players/${me.uid}`), db('GET', `players/${oppUid}`)]);
    const m = ratingInfo(mine), o = ratingInfo(opp);
    if (!m.placedAt || m.placedAt > g.createdAt) return { rated: false, why: 'self' };
    if (!o.placedAt || o.placedAt > g.createdAt) return { rated: false, why: 'opp' };
    const oppElo = (meWhite ? g.blackElo : g.whiteElo) || o.elo;
    const K = m.games < PROVISIONAL_GAMES ? 40 : 20;
    const exp = 1 / (1 + Math.pow(10, (oppElo - m.elo) / 400));
    const nw = Math.min(3000, Math.max(100, Math.round(m.elo + K * (score - exp))));
    await db('PATCH', `players/${me.uid}`, { elo: nw, games: m.games + 1 });
    currentUser = { ...currentUser, elo: nw, games: m.games + 1, placedAt: m.placedAt };
    return { rated: true, elo: nw, diff: nw - m.elo, games: m.games + 1 };
  } catch (e) { return null; }
}

// Einstufung abschließen: Start-Elo setzen, Partienzähler auf 0. Nur einmal (wer schon eingestuft ist, bleibt).
export async function apiPlace(elo) {
  if (!currentUser) { const r = await apiResume(); if (!r.user) return { error: r.error || 'Nicht angemeldet' }; }
  try {
    const path = `players/${currentUser.uid}`;
    const p = await db('GET', path);
    if (p && p.placedAt) { currentUser = { ...currentUser, ...ratingInfo(p) }; return { already: true, user: currentUser }; }
    const val = Math.min(3000, Math.max(100, Math.round(elo)));
    await db('PATCH', path, { elo: val, games: 0, placedAt: { '.sv': 'timestamp' } });
    currentUser = { ...currentUser, ...ratingInfo(await db('GET', path)) };
    return { success: true, user: currentUser };
  } catch (e) { return fail(e, 'Speichern fehlgeschlagen'); }
}

export const getCurrentUser = () => currentUser;

// ---------- Echte Push-Nachrichten (auch bei geschlossener App) ----------

export const pushAvailable = () => !!PUSH_URL;

// Bittet den Push-Server, dem anderen Handy Bescheid zu geben. Fehler stören das Spiel nicht.
function pushTrigger(type, challengeId) {
  if (!PUSH_URL) return;
  freshToken().then((token) => timed(`${PUSH_URL}/notify`, {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, challengeId }),
  })).catch(() => {});
}

const b64uToBytes = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
};
const bytesToB64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Meldet dieses Gerät beim Push-Dienst an und speichert die Anmeldung unter push/<uid>/<gerät>.
// Läuft bei jedem Lobby-Besuch; schreibt nur, wenn sich etwas geändert hat.
export async function apiEnsurePush() {
  const me = currentUser;
  if (!PUSH_URL || !me || !('serviceWorker' in navigator) || !('PushManager' in window)) return { skipped: true };
  if (!('Notification' in window) || Notification.permission !== 'granted') return { skipped: true };
  try {
    const reg = await navigator.serviceWorker.ready;
    const { publicKey } = await (await timed(`${PUSH_URL}/vapid`)).json();
    let sub = await reg.pushManager.getSubscription();
    const currentKey = sub && sub.options && sub.options.applicationServerKey ? bytesToB64u(sub.options.applicationServerKey) : null;
    if (sub && currentKey && currentKey !== publicKey) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(publicKey) });
    const k = sub.toJSON().keys || {};
    let device = localStorage.getItem('sa_pushDevice');
    if (!device) { device = bytesToB64u(crypto.getRandomValues(new Uint8Array(12))); localStorage.setItem('sa_pushDevice', device); }
    const mark = me.uid + '|' + sub.endpoint;
    if (localStorage.getItem('sa_pushSaved') !== mark) {
      await db('PUT', `push/${me.uid}/${device}`, { endpoint: sub.endpoint, p256dh: k.p256dh, auth: k.auth, updatedAt: Date.now() });
      localStorage.setItem('sa_pushSaved', mark);
    }
    return { success: true };
  } catch (e) { return { error: String(e && e.message || e) }; }
}
