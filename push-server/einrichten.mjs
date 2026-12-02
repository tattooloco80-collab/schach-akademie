// Richtet den Push-Server bei Cloudflare ein (wird von PUSH-EINRICHTEN.bat gestartet).
// 1. Anmeldung bei Cloudflare (Browserfenster, Ben bestätigt selbst)
// 2. Worker hochladen
// 3. Neue Push-Schlüssel erzeugen und als geheime Werte bei Cloudflare hinterlegen (nur beim ersten Mal)
// 4. Adresse des Workers in push-url.txt schreiben
// Der geheime Schlüssel wird nirgends auf diesem PC gespeichert.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';

const W = ['--yes', 'wrangler@4'];
const run = (args, opts = {}) => spawnSync('npx', [...W, ...args], { shell: true, encoding: 'utf8', ...opts });
const stop = (text) => { console.log('\n' + text + '\nBitte Claude die Meldungen oben zeigen.'); process.exit(1); };

console.log('Schritt 1 von 3: Anmeldung bei Cloudflare prüfen …');
const who = run(['whoami']);
if (who.status !== 0 || /not authenticated/i.test((who.stdout || '') + (who.stderr || ''))) {
  console.log('Gleich öffnet sich der Browser. Dort bei Cloudflare anmelden und auf „Allow“ klicken.');
  if (run(['login'], { stdio: 'inherit' }).status !== 0) stop('Anmeldung bei Cloudflare hat nicht geklappt.');
}

console.log('\nSchritt 2 von 3: Push-Server hochladen …');
console.log('(Fragt Cloudflare nach einem Namen für deine „workers.dev“-Adresse: einen beliebigen Namen eintippen, z. B. deinen Vornamen + Zahl, dann Enter.)');
const deploy = run(['deploy'], { stdio: ['inherit', 'pipe', 'inherit'] });
process.stdout.write(deploy.stdout || '');
if (deploy.status !== 0) stop('Hochladen zu Cloudflare hat nicht geklappt.');
const url = (deploy.stdout.match(/https:\/\/[a-z0-9.-]+\.workers\.dev/i) || [])[0];

console.log('\nSchritt 3 von 3: Push-Schlüssel …');
const secrets = run(['secret', 'list']).stdout || '';
if (secrets.includes('VAPID_PRIVATE') && secrets.includes('VAPID_PUBLIC')) {
  console.log('Schlüssel sind schon hinterlegt – nichts zu tun.');
} else {
  const jwk = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' });
  const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url');
  for (const [name, value] of [['VAPID_PUBLIC', pub], ['VAPID_PRIVATE', jwk.d]]) {
    const r = run(['secret', 'put', name], { input: value + '\n', stdio: ['pipe', 'inherit', 'inherit'] });
    if (r.status !== 0) stop('Schlüssel ' + name + ' konnte nicht hinterlegt werden.');
  }
  console.log('Schlüssel erzeugt und geheim bei Cloudflare hinterlegt.');
}

if (url) {
  fs.writeFileSync(new URL('./push-url.txt', import.meta.url), url + '\n');
  const check = await fetch(url + '/vapid').then((r) => r.json()).catch(() => null);
  console.log('\nFERTIG. Adresse des Push-Servers: ' + url);
  console.log(check && check.publicKey ? 'Test: Der Server antwortet.' : 'Hinweis: Der Server antwortet noch nicht – das kann 1 Minute dauern.');
  console.log('Sag Claude Bescheid: „Push-Server ist eingerichtet“. Die Adresse steht auch in push-server\\push-url.txt.');
} else {
  console.log('\nFERTIG, aber die Adresse wurde nicht erkannt. Bitte Claude die Meldungen oben zeigen.');
}
