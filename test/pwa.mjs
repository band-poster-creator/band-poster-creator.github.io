import http from 'http'; import fs from 'fs'; import path from 'path';
import { launch, ok, watch, ready, until } from './lib.mjs';
const dir = process.argv[2]; let v2 = false;
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html';
  const file = path.join(dir, path.normalize(f)); if (q.method !== 'GET' || !fs.existsSync(file)) { r.writeHead(404); return r.end(); }
  let body = fs.readFileSync(file); if (v2 && f === '/sw.js') body = String(body).replace(/VERSION = '\w+'/, "VERSION = 'nueva'"); if (v2 && f === '/index.html') body = String(body).replace('<body', '<body data-v2="1"');
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(body); });
await new Promise(k => server.listen(5197, '127.0.0.1', k)); const url = 'http://localhost:5197/';
const b = await launch(); const cx = await b.newContext({ viewport: { width: 1280, height: 860 } }); const p = watch(await cx.newPage());
const q = watch(await (await b.newContext()).newPage()); await q.addInitScript(() => addEventListener('load', () => dispatchEvent(new KeyboardEvent('keydown', { key: 'a' })))); let loads = 0; q.on('load', () => loads++);
await q.goto(url); await q.waitForFunction(() => navigator.serviceWorker.controller); await ready(q); ok('si ya la estás usando, no se recarga', loads === 1 && await q.evaluate(() => !crossOriginIsolated)); await q.context().close();
await p.goto(url); ok('primera visita: varios hilos sin recargar a mano', await p.waitForFunction(() => crossOriginIsolated, null, { timeout: 15000 }).then(() => true, () => false)); await ready(p);
ok('service worker toma el control', await until(() => p.evaluate(() => !!navigator.serviceWorker.controller)));
const cdp = await cx.newCDPSession(p); const { installabilityErrors: er } = await cdp.send('Page.getInstallabilityErrors'); console.log('     instalable:', JSON.stringify(er)); ok('sin errores de instalación', !er.filter(e => e.errorId !== 'in-incognito').length);
const man = await cdp.send('Page.getAppManifest'); ok('manifiesto válido', man.errors.length === 0);
const m = JSON.parse(man.data); for (const i of [...m.icons, ...m.screenshots]) { const s = await p.evaluate(async ([u]) => { const x = new Image(); x.src = u; await x.decode(); return `${x.naturalWidth}x${x.naturalHeight}`; }, [i.src]); if (i.sizes !== 'any') ok(`${i.src} ${s}`, s === i.sizes); }
await p.reload(); await ready(p); ok('con cabeceras de varios hilos tras la segunda visita', await p.evaluate(() => crossOriginIsolated));
// compartir desde otra app
const img = fs.readFileSync('astro.png').toString('base64');
await Promise.all([p.waitForNavigation(), p.evaluate(async (b64) => { const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const f = Object.assign(document.createElement('form'), { method: 'POST', action: './compartir', enctype: 'multipart/form-data' }); const i = Object.assign(document.createElement('input'), { type: 'file', name: 'fotos', multiple: true }); const d = new DataTransfer(); d.items.add(new File([bytes], 'año nuevo.png', { type: 'image/png' })); i.files = d.files; f.append(i); document.body.append(f); f.submit(); }, img)]);
ok('foto compartida llega y se recorta', await p.waitForSelector('#members .check', { timeout: 90000 }).then(() => true, () => false)); ok('vuelve a la página principal', p.url() === url);
await until(() => p.evaluate(() => new Promise(k => { const r = indexedDB.open('band-poster-maker'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('session'); q.onsuccess = () => { r.result.close(); k(!!q.result?.members?.[0]?.cutBlob); }; }; })));
// versión nueva
v2 = true; await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
ok('avisa de versión nueva', await p.waitForSelector('#update:not([hidden])', { timeout: 10000 }).then(() => true, () => false)); ok('sin cambiar nada hasta aceptar', await p.evaluate(() => !document.body.dataset.v2));
await p.screenshot({ path: 'pwa-update.png' });
await p.click('#update button'); await p.waitForSelector('body[data-v2]', { timeout: 10000 }); await ready(p); ok('actualiza y conserva las fotos', await p.locator('#members li').count() === 1 && await p.isHidden('#update'));
ok('borra la versión vieja', (await p.evaluate(() => caches.keys())).filter(k => k.startsWith('app-')).join() === 'app-nueva');
// el motor de recorte local quedó en la caché vieja: se usa una vez en la nueva
await p.setInputFiles('#photoInput', 'astro.png'); await p.waitForFunction(() => document.querySelectorAll('#members .check').length === 2, null, { timeout: 90000 });
// sin conexión
server.closeAllConnections(); await new Promise(k => server.close(k)); await cx.setOffline(true);
await p.reload(); await ready(p); ok('abre sin conexión con las fotos', await p.locator('#members li').count() === 2);
for (const st of ['Pop', 'Punk', 'Psicodelia', 'Synthwave', 'Minimal', 'Metal', 'Grunge']) { await p.click(`#style >> text=${st}`); await ready(p); }
const fonts = await p.evaluate(() => [...document.fonts].filter(f => f.status === 'error').length); ok('fuentes sin conexión', fonts === 0);
await p.setInputFiles('#photoInput', 'astro.png'); ok('recorta sin conexión', await p.waitForFunction(() => document.querySelectorAll('#members .check').length === 3, null, { timeout: 60000 }).then(() => true, () => false));
const [d] = await Promise.all([p.waitForEvent('download'), p.click('#download')]); ok('descarga sin conexión', !!(await d.path()));
await b.close();
