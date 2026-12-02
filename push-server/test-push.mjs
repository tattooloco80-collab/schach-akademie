// Ende-zu-Ende-Test des Push-Servers – nur gegen den lokalen Firebase-Emulator, nie gegen die Live-Datenbank.
// Voraussetzungen: Emulator läuft (Datenbank :9000, Auth :9099, Projekt demo-schach) mit aktueller database.rules.json,
// `npm install` in diesem Ordner (für http_ece), openssl im PATH (für das Test-Zertifikat des Schein-Push-Dienstes).
// Aufruf: node test-push.mjs
// Prüft: Verschlüsselung (unabhängig entschlüsselt mit http_ece), VAPID-Signatur, Berechtigungen, Angriffsversuche.
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import ece from 'http_ece';
import worker from './worker.js';

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; // nur für den Schein-Push-Dienst mit Test-Zertifikat
const DB = 'http://127.0.0.1:9000', NS = 'demo-schach-default-rtdb', AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const PUSH_PORT = 8443, WORKER_PORT = 8787;
let pass = 0, failed = 0;
const check = (label, ok, extra = '') => { ok ? pass++ : failed++; console.log(`${ok ? 'OK  ' : 'FEHL'} ${label}${ok ? '' : '  ' + extra}`); };
const b64u = (buf) => Buffer.from(buf).toString('base64url');

// ---- VAPID-Schlüssel nur für diesen Test ----
const vapid = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const vjwk = vapid.privateKey.export({ format: 'jwk' });
const VAPID_PUBLIC = b64u(Buffer.concat([Buffer.from([4]), Buffer.from(vjwk.x, 'base64url'), Buffer.from(vjwk.y, 'base64url')]));
const env = {
  DB_URL: DB, DB_NS: NS, VAPID_PUBLIC, VAPID_PRIVATE: vjwk.d, VAPID_SUBJECT: 'https://tattooloco80-collab.github.io/schach-akademie/',
  ALLOWED_ORIGINS: 'http://localhost:5173,http://127.0.0.1:5173', TEST_PUSH_HOST: `127.0.0.1:${PUSH_PORT}`,
};

// ---- Worker als lokaler Server (gleiche Schnittstelle wie bei Cloudflare) ----
const workerServer = http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const r = await worker.fetch(new Request(`http://127.0.0.1:${WORKER_PORT}${req.url}`, { method: req.method, headers: req.headers, body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : body }), env);
  res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
});
await new Promise((r) => workerServer.listen(WORKER_PORT, '127.0.0.1', r));

// ---- Schein-Push-Dienst (statt Google/Apple) ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pushtest-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-256', '-nodes', '-keyout', path.join(tmp, 'k.pem'), '-out', path.join(tmp, 'c.pem'), '-days', '1', '-subj', '/CN=127.0.0.1'], { stdio: 'ignore' });
const received = [];
const pushServer = https.createServer({ key: fs.readFileSync(path.join(tmp, 'k.pem')), cert: fs.readFileSync(path.join(tmp, 'c.pem')) }, async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  received.push({ url: req.url, headers: req.headers, body: Buffer.concat(chunks) });
  res.writeHead(201); res.end();
});
await new Promise((r) => pushServer.listen(PUSH_PORT, '127.0.0.1', r));

// ---- Emulator vorbereiten ----
async function signUp(email) {
  const r = await fetch(`${AUTH}/accounts:signUp?key=demo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'test-passwort-123', returnSecureToken: true }) });
  const d = await r.json(); if (!r.ok) throw new Error('signUp ' + JSON.stringify(d));
  return { uid: d.localId, token: d.idToken };
}
async function rtdb(user, method, p, body) {
  const q = new URLSearchParams({ ns: NS }); if (user && user.token) q.set('auth', user.token);
  const headers = user === 'owner' ? { Authorization: 'Bearer owner' } : {};
  const r = await fetch(`${DB}/${p}.json?${q}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); return { ok: r.ok, status: r.status, data: t ? JSON.parse(t) : null };
}
await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-schach/accounts', { method: 'DELETE' });
await rtdb('owner', 'PUT', '', null);
const ben = await signUp('ben@familie.test'), carina = await signUp('carina@familie.test'), fremd = await signUp('fremd@example.test');
await rtdb('owner', 'PUT', 'allowed', { [ben.uid]: true, [carina.uid]: true });
const now = Date.now();
await rtdb(ben, 'PUT', `players/${ben.uid}`, { nickname: 'Ben', elo: 1200, lastSeen: now });
await rtdb(carina, 'PUT', `players/${carina.uid}`, { nickname: 'Carina', elo: 1200, lastSeen: now });

// Carinas „Handy“: eigener Empfängerschlüssel wie bei einem echten Browser
const ua = crypto.createECDH('prime256v1'); ua.generateKeys();
const uaAuth = crypto.randomBytes(16);
const carinaSub = { endpoint: `https://127.0.0.1:${PUSH_PORT}/push/carina-handy`, p256dh: b64u(ua.getPublicKey()), auth: b64u(uaAuth), updatedAt: now };
check('Carina speichert ihre Push-Anmeldung', (await rtdb(carina, 'PUT', `push/${carina.uid}/carinahandy01`, carinaSub)).ok);
const benEcdh = crypto.createECDH('prime256v1'); benEcdh.generateKeys(); const benAuth = crypto.randomBytes(16);
check('Ben speichert seine Push-Anmeldung', (await rtdb(ben, 'PUT', `push/${ben.uid}/benhandy0001`, { endpoint: `https://127.0.0.1:${PUSH_PORT}/push/ben-handy`, p256dh: b64u(benEcdh.getPublicKey()), auth: b64u(benAuth), updatedAt: now })).ok);

const W = `http://127.0.0.1:${WORKER_PORT}`;
const notify = (user, body, token) => fetch(`${W}/notify`, { method: 'POST', headers: { Authorization: 'Bearer ' + (token ?? user.token), 'Content-Type': 'application/json', Origin: 'http://localhost:5173' }, body: JSON.stringify(body) });

function decrypt(entry, ecdh, auth) {
  return JSON.parse(ece.decrypt(entry.body, { version: 'aes128gcm', privateKey: ecdh, authSecret: b64u(auth) }).toString('utf8'));
}
function vapidValid(entry) {
  const m = /^vapid t=([^,]+), k=(.+)$/.exec(entry.headers.authorization || '');
  if (!m || m[2] !== VAPID_PUBLIC) return false;
  const [h, p, s] = m[1].split('.');
  const claims = JSON.parse(Buffer.from(p, 'base64url'));
  const ok = crypto.verify('sha256', Buffer.from(h + '.' + p), { key: vapid.publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
  return ok && claims.aud === `https://127.0.0.1:${PUSH_PORT}` && claims.exp > Date.now() / 1000;
}

console.log('\n— Grundfunktionen —');
const v = await (await fetch(`${W}/vapid`)).json();
check('öffentlicher Schlüssel abrufbar', v.publicKey === VAPID_PUBLIC);
const pre = await fetch(`${W}/notify`, { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173' } });
check('CORS für die App erlaubt', pre.headers.get('access-control-allow-origin') === 'http://localhost:5173');
const preBad = await fetch(`${W}/notify`, { method: 'OPTIONS', headers: { Origin: 'https://boese.example' } });
check('CORS für fremde Webseite nicht erlaubt', !preBad.headers.get('access-control-allow-origin'));

console.log('\n— Herausforderung: Ben → Carina —');
const ch = await rtdb(ben, 'POST', 'challenges', { from: ben.uid, fromNickname: 'Ben', to: carina.uid, toNickname: 'Carina', status: 'pending', createdAt: Date.now() });
const cid = ch.data.name;
let r = await notify(ben, { type: 'challenge', challengeId: cid });
let d = await r.json();
check('Ben löst Benachrichtigung aus', r.ok && d.results?.[0] === 'gesendet', JSON.stringify(d));
const got = received.pop();
check('Push geht an Carinas Handy', got && got.url === '/push/carina-handy');
check('Kopfzeilen: aes128gcm, TTL, Urgency', got && got.headers['content-encoding'] === 'aes128gcm' && got.headers.ttl === '900' && got.headers.urgency === 'high');
check('VAPID-Signatur gültig', got && vapidValid(got));
let msg = null; try { msg = decrypt(got, ua, uaAuth); } catch (e) { console.log('   Entschlüsselung:', e.message); }
check('Inhalt mit http_ece entschlüsselt', msg && msg.body === 'Ben fordert dich zu einer Partie heraus.' && msg.tag === cid, JSON.stringify(msg));
let wrong = false; try { decrypt(got, benEcdh, benAuth); } catch (e) { wrong = true; }
check('mit falschem Schlüssel nicht lesbar', wrong);

console.log('\n— Angriffsversuche (es darf nichts gesendet werden) —');
received.length = 0;
r = await notify(carina, { type: 'challenge', challengeId: cid }); check('Carina gibt sich als Absenderin aus', r.status === 403);
r = await notify(fremd, { type: 'challenge', challengeId: cid }); check('fremdes Konto', r.status === 403);
r = await notify(null, { type: 'challenge', challengeId: cid }, ''); check('ohne Anmeldung', r.status === 401);
const [th, tp, ts] = ben.token.split('.');
const forged = th + '.' + b64u(JSON.stringify({ ...JSON.parse(Buffer.from(tp, 'base64url')), user_id: carina.uid, sub: carina.uid })) + '.' + ts;
r = await notify(null, { type: 'accepted', challengeId: cid }, forged); check('gefälschtes Token (Carinas uid) – Emulator prüft keine Signatur, Live-Firebase schon', r.status === 403);
r = await notify(ben, { type: 'accepted', challengeId: cid }); check('„angenommen“ für offene Herausforderung', r.status === 403);
r = await notify(ben, { type: 'challenge', challengeId: '../allowed' }); check('ungültige ID (Pfad)', r.status === 400);
r = await notify(ben, { type: 'challenge', challengeId: 'gibtsnicht' }); check('unbekannte Herausforderung', r.status === 404);
const old = await rtdb(ben, 'POST', 'challenges', { from: ben.uid, fromNickname: 'Ben', to: carina.uid, toNickname: 'Carina', status: 'pending', createdAt: Date.now() - 20 * 60000 });
r = await notify(ben, { type: 'challenge', challengeId: old.data.name }); check('alte Herausforderung (20 Min.)', r.status === 409);
check('bei allen Angriffen kein Push gesendet', received.length === 0, `${received.length} gesendet`);

console.log('\n— Annahme: Carina → Ben —');
const g = await rtdb(carina, 'POST', 'games', { white: ben.uid, whiteName: 'Ben', whiteElo: 1200, black: carina.uid, blackName: 'Carina', blackElo: 1200, createdAt: Date.now(), ply: 0, challengeId: cid });
await rtdb(carina, 'PATCH', `challenges/${cid}`, { gameId: g.data.name, status: 'accepted' });
r = await notify(carina, { type: 'accepted', challengeId: cid }); d = await r.json();
const got2 = received.pop();
let msg2 = null; try { msg2 = decrypt(got2, benEcdh, benAuth); } catch (e) {}
check('Ben bekommt „hat angenommen“', r.ok && got2?.url === '/push/ben-handy' && msg2?.body === 'Carina hat deine Herausforderung angenommen.' && msg2?.tag === 's' + cid, JSON.stringify({ d, msg2 }));
r = await notify(ben, { type: 'challenge', challengeId: cid }); check('nach Annahme keine neue Herausforderungs-Meldung', r.status === 403);

console.log('\n— Gerät mit fremder Push-Adresse —');
await rtdb(carina, 'PUT', `push/${carina.uid}/carinahandy01`, { ...carinaSub, endpoint: 'https://boese.example/sammeln' });
const ch3 = await rtdb(ben, 'POST', 'challenges', { from: ben.uid, fromNickname: 'Ben', to: carina.uid, toNickname: 'Carina', status: 'pending', createdAt: Date.now() });
received.length = 0;
r = await notify(ben, { type: 'challenge', challengeId: ch3.data.name }); d = await r.json();
check('unbekannter Push-Dienst wird übersprungen', r.ok && d.results[0] === 'übersprungen' && received.length === 0, JSON.stringify(d));

console.log(`\nErgebnis: ${pass} bestanden, ${failed} fehlgeschlagen`);
workerServer.close(); pushServer.close(); fs.rmSync(tmp, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
