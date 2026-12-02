// Push-Server der Schach-Akademie (Cloudflare Worker, Gratis-Tarif).
//
// Aufgabe: Wenn jemand herausfordert oder eine Herausforderung annimmt, bekommt das Handy
// des anderen eine echte Benachrichtigung (Web Push) – auch wenn die App geschlossen ist.
//
// Sicherheit:
// - Der Worker speichert nichts und hat keinen eigenen Datenbankzugang.
// - Er liest die Datenbank nur mit dem Anmelde-Token des Absenders. Firebase prüft dabei Token
//   und Familien-Freigabe (allowed/<uid>); ein gefälschtes Token wird abgewiesen.
// - Der Worker prüft zusätzlich, ob die Herausforderung zum Absender passt und frisch ist.
// - Benachrichtigungen gehen nur an bekannte Push-Dienste (Google, Apple, Mozilla, Microsoft).
//
// Einstellungen (Cloudflare → Worker → Settings → Variables):
//   DB_URL          Adresse der Realtime Database
//   VAPID_PUBLIC    öffentlicher Push-Schlüssel (base64url)
//   VAPID_PRIVATE   geheimer Push-Schlüssel (base64url) – nur als „Secret“ hinterlegen
//   VAPID_SUBJECT   Kontaktadresse für die Push-Dienste (hier die Adresse der App)
//   ALLOWED_ORIGINS erlaubte Webseiten, durch Komma getrennt
// Nur für lokale Tests: DB_NS (Emulator-Namensraum), TEST_PUSH_HOST (z. B. 127.0.0.1:8443).

const PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'push.services.mozilla.com', 'web.push.apple.com', 'notify.windows.com'];
const MAX_AGE_MS = 15 * 60000;
const enc = new TextEncoder();

const b64u = {
  encode(buf) {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  decode(str) {
    const s = atob(String(str).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(str).length + 3) % 4));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  },
};

const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

// ---------- Datenbank (immer mit dem Token des Absenders) ----------

async function dbGet(env, path, token) {
  const q = new URLSearchParams({ auth: token });
  if (env.DB_NS) q.set('ns', env.DB_NS);
  const res = await fetch(`${env.DB_URL}/${path}.json?${q}`);
  if (res.status === 401 || res.status === 403) throw new HttpError(403, 'Kein Zugriff');
  if (!res.ok) throw new HttpError(502, 'Datenbank nicht erreichbar');
  return res.json();
}

function uidFromToken(token) {
  try {
    const payload = JSON.parse(new TextDecoder().decode(b64u.decode(token.split('.')[1])));
    const uid = payload.user_id || payload.sub;
    if (typeof uid === 'string' && uid.length > 0 && uid.length <= 128) return uid;
  } catch (e) {}
  throw new HttpError(401, 'Ungültige Anmeldung');
}

// ---------- Web Push: Verschlüsselung (RFC 8291) und VAPID (RFC 8292) ----------

async function hkdf(salt, ikm, info, bytes) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}

export async function encryptPayload(text, p256dh, authSecret) {
  const uaPublic = b64u.decode(p256dh);
  const auth = b64u.decode(authSecret);
  if (uaPublic.length !== 65 || auth.length !== 16) throw new HttpError(400, 'Ungültige Push-Anmeldung');
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(auth, shared, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const plain = concat(enc.encode(text), new Uint8Array([2]));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, plain));
  const header = new Uint8Array(21 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, cipher);
}

async function vapidHeader(env, endpoint) {
  const pub = b64u.decode(env.VAPID_PUBLIC);
  const jwk = { kty: 'EC', crv: 'P-256', d: env.VAPID_PRIVATE, x: b64u.encode(pub.slice(1, 33)), y: b64u.encode(pub.slice(33, 65)), ext: true };
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u.encode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u.encode(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u.encode(sig)}, k=${env.VAPID_PUBLIC}`;
}

function pushHostAllowed(env, endpoint) {
  let u;
  try { u = new URL(endpoint); } catch (e) { return false; }
  if (env.TEST_PUSH_HOST && u.protocol === 'https:' && u.host === env.TEST_PUSH_HOST) return true;
  return u.protocol === 'https:' && PUSH_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith('.' + h));
}

async function sendPush(env, sub, message) {
  if (!sub || typeof sub.endpoint !== 'string' || !pushHostAllowed(env, sub.endpoint)) return 'übersprungen';
  const body = await encryptPayload(JSON.stringify(message), sub.p256dh, sub.auth);
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidHeader(env, sub.endpoint),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '900',
      Urgency: 'high',
    },
    body,
  });
  return res.ok ? 'gesendet' : 'Push-Dienst ' + res.status;
}

// ---------- Anfrage „Benachrichtige den anderen“ ----------

async function notify(env, token, input) {
  const uid = uidFromToken(token);
  const id = String(input.challengeId || '');
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw new HttpError(400, 'Ungültige Herausforderung');
  const c = await dbGet(env, `challenges/${id}`, token); // prüft zugleich Token und Familien-Freigabe
  if (!c) throw new HttpError(404, 'Herausforderung nicht gefunden');
  if (!(Date.now() - (c.createdAt || 0) < MAX_AGE_MS)) throw new HttpError(409, 'Herausforderung zu alt');

  let target, message;
  if (input.type === 'challenge' && c.from === uid && c.status === 'pending') {
    target = c.to;
    message = { title: '♟ Herausforderung', body: `${c.fromNickname || 'Jemand'} fordert dich zu einer Partie heraus.`, tag: id };
  } else if (input.type === 'accepted' && c.to === uid && c.status === 'accepted') {
    target = c.from;
    message = { title: '♟ Partie startet', body: `${c.toNickname || 'Dein Gegner'} hat deine Herausforderung angenommen.`, tag: 's' + id };
  } else {
    throw new HttpError(403, 'Nicht erlaubt');
  }

  const devices = await dbGet(env, `push/${target}`, token);
  const results = [];
  for (const sub of Object.values(devices || {}).slice(0, 5)) {
    try { results.push(await sendPush(env, sub, message)); } catch (e) { results.push('Fehler'); }
  }
  return { ok: true, devices: results.length, results };
}

// ---------- HTTP ----------

function cors(env, request) {
  const origin = request.headers.get('Origin') || '';
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const h = { 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
  if (allowed.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

const json = (data, status, headers) => new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });

export default {
  async fetch(request, env) {
    const headers = cors(env, request);
    const path = new URL(request.url).pathname;
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try {
      if (request.method === 'GET' && path === '/vapid') return json({ publicKey: env.VAPID_PUBLIC }, 200, headers);
      if (request.method === 'GET' && path === '/') return json({ ok: true, dienst: 'Schach-Akademie Push' }, 200, headers);
      if (request.method === 'POST' && path === '/notify') {
        const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
        if (!token) throw new HttpError(401, 'Nicht angemeldet');
        const input = await request.json().catch(() => ({}));
        return json(await notify(env, token, input), 200, headers);
      }
      return json({ error: 'Nicht gefunden' }, 404, headers);
    } catch (e) {
      return json({ error: e.message || 'Fehler' }, e.status || 500, headers);
    }
  },
};
