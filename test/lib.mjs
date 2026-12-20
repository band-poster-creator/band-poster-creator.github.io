// Utilidades comunes de las pruebas. Las imágenes de prueba están en fixtures/;
// run.mjs ejecuta cada prueba desde una carpeta de salida donde las copia.
import { chromium } from 'playwright'; import fs from 'fs';
// El Chromium de Playwright (npx playwright install chromium); si no está, el último en caché.
let exe;
const start = async () => {
  try { return await chromium.launch(exe ? { executablePath: exe } : {}); } catch (e) {
    exe = fs.globSync(process.env.HOME + '/.cache/ms-playwright/chromium-*/*/chrome').sort().at(-1);
    if (!exe) throw e;
    return chromium.launch({ executablePath: exe });
  }
};
// Las pruebas van en español salvo que pidan otro idioma con `locale`.
export const launch = async () => {
  const b = await start();
  const context = b.newContext.bind(b), page = b.newPage.bind(b);
  b.newContext = (o = {}) => context({ locale: 'es-ES', ...o });
  b.newPage = (o = {}) => page({ locale: 'es-ES', ...o });
  return b;
};
export const ok = (n, v) => { console.log(v ? 'ok  ' : 'MAL ', n); if (!v) process.exitCode = 1; };
export const watch = (p) => { p.on('console', m => m.type() === 'error' && console.log('ERR', m.text().slice(0, 300))); p.on('pageerror', e => console.log('PAGEERR', e.message)); return p; };
export const ready = async (p) => { await p.waitForSelector('#stage[aria-busy=false]'); await p.waitForSelector('#strip[aria-busy=false]', { state: 'attached' }); };
export const pix = (p) => p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 40; c.getContext('2d').drawImage(document.querySelector('#poster canvas'), 0, 0, 40, 40); return [...c.getContext('2d').getImageData(0, 0, 40, 40).data]; });
export const diff = (a, c) => a.reduce((s, v, i) => s + Math.abs(v - c[i]), 0) / a.length;
export const session = (p) => p.evaluate(() => new Promise(ok => { const r = indexedDB.open('band-poster-maker'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('session'); q.onsuccess = () => { r.result.close(); ok(JSON.parse(JSON.stringify(q.result || null))); }; }; }));
export const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 60)); } return false; };
// Abre la app; en producción el service worker recarga una vez para aislar la página.
export const open = async (p, url) => {
  await p.goto(url);
  if (url.startsWith('https')) await p.waitForFunction(() => self.crossOriginIsolated, null, { timeout: 30000 });
  await ready(p);
};
// Caja del póster en pantalla. Si justo se está sustituyendo por un redibujo, se reintenta.
export const posterBox = async (p) => {
  for (let i = 0; i < 50; i++) {
    const box = await p.locator('#poster canvas').boundingBox().catch(() => null);
    if (box) return box;
    await p.waitForSelector('#poster canvas', { state: 'visible' });
  }
  throw new Error('No aparece el póster');
};
