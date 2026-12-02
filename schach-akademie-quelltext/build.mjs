import { build } from 'esbuild';
import fs from 'fs';
import { createHash } from 'node:crypto';
fs.mkdirSync('dist', { recursive: true });
const w = await build({ entryPoints: ['src/engine.worker.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020' });
const workerSrc = w.outputFiles[0].text;
const a = await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', loader: { '.json': 'json', '.svg': 'text', '.webp': 'dataurl' }, define: { __WORKER_SRC__: JSON.stringify(workerSrc) } });
const js = a.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync('src/style.css', 'utf8');
const icon = fs.readFileSync('dist/icon-180.png').toString('base64');
const template = fs.readFileSync('src/index.template.html', 'utf8');
const html = template.replaceAll('/*ICON*/', () => icon).replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.writeFileSync('dist/index.html', html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');

// Webseiten-Fassung für GitHub Pages (site/): Icons als Dateien, Manifest für den Home-Bildschirm,
// Service Worker für den Start ohne Internet (Lernen und Partien gegen den Computer).
const siteHtml = template
  .replace('<link rel="icon" type="image/png" href="data:image/png;base64,/*ICON*/">', '<link rel="icon" type="image/png" href="icon-192.png">')
  .replace('<link rel="apple-touch-icon" href="data:image/png;base64,/*ICON*/">', '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<link rel="manifest" href="manifest.webmanifest">')
  .replace('</body>', "<script>if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});</script>\n</body>")
  .replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
if (siteHtml.includes('/*ICON*/') || !siteHtml.includes('manifest.webmanifest')) throw new Error('site/index.html: Vorlage passt nicht mehr');
fs.writeFileSync('site/index.html', siteHtml);
const version = createHash('sha256').update(siteHtml);
for (const f of ['manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) version.update(fs.readFileSync('site/' + f));
fs.writeFileSync('site/sw.js', fs.readFileSync('src/sw.template.js', 'utf8').replace('__VERSION__', version.digest('hex').slice(0, 16)));
console.log('site/index.html', (siteHtml.length / 1024).toFixed(0) + ' KB + sw.js');
