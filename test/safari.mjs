// En WebKit, el motor de Safari y de todos los navegadores del iPhone.
// Necesita «npx playwright install --with-deps webkit»: por eso no va en «npm test» y se pasa en GitHub.
import { webkit, devices } from 'playwright';
import { ok, ready, until, pix, diff } from './lib.mjs';
import fs from 'fs';

const url = process.argv[2];
const b = await webkit.launch();
const errors = [];
const watchAll = (p) => {
  p.on('pageerror', (e) => errors.push(`${e.name}: ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
  // WebKit da «null» como texto de algunos errores: se saca el detalle del propio objeto.
  p.on('console', async (m) => {
    if (m.type() !== 'error' || /staticimgly/.test(m.text())) return;
    const detail = await Promise.all(m.args().map((a) => a.evaluate((v) => (v && (v.name || v.message) ? `${v.name}: ${v.message}` : String(v))).catch(() => '?')));
    errors.push(`${detail.join(' ') || m.text()} @ ${m.location().url?.split('/').pop()}:${m.location().lineNumber}`.slice(0, 300));
  });
  return p;
};

// iPhone: rellenar, subir una foto, recortarla, cambiar de estilo, ver en grande y descargar.
const p = watchAll(await (await b.newContext({ ...devices['iPhone 13'], locale: 'es-ES', acceptDownloads: true })).newPage());
await p.goto(url); await ready(p);
ok('iPhone: el póster de ejemplo se dibuja', (await pix(p)).some((v) => v > 0));
await p.tap('[data-go=form]');
await p.fill('[name=band]', 'Señorita Trueno'); await p.fill('[name=venue]', 'El Sol');
await p.tap('#dateButton');
ok('iPhone: el calendario se abre', await until(() => p.isVisible('#datePanel')));
await p.locator('#datePanel [data-day]:not([disabled])').last().tap();
ok('iPhone: elegir un día rellena la fecha', /\d/.test(await p.textContent('#dateButton')));
await p.setInputFiles('#photoInput', 'astro.png');
ok('iPhone: la foto se añade', await until(async () => (await p.$$('#members li')).length === 1));
const cut = await p.waitForSelector('.member .check', { timeout: 180000 }).then(() => true, () => false);
ok('iPhone: la foto se recorta', cut);
if (!cut) console.log('   estado:', await p.$eval('#members li', (l) => l.innerText.replace(/\s+/g, ' ')));
await p.tap('[data-go=poster]'); await ready(p);
const before = await pix(p);
await p.tap('#style button >> nth=3'); await ready(p);
ok('iPhone: cambiar de estilo redibuja', diff(before, await pix(p)) > 1);
await p.tap('#zoom');
ok('iPhone: «Ver en grande» se abre', await until(async () => (await p.locator('#big canvas').count()) === 1, 15000));
await p.tap('#bigClose');
ok('iPhone: y se cierra', await until(async () => !(await p.evaluate(() => document.querySelector('#big').open))));
const [png] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.tap('#download')]);
const file = await png.path(); const head = fs.readFileSync(file).subarray(0, 8).toString('hex');
ok(`iPhone: descarga un PNG (${png.suggestedFilename()})`, head === '89504e470d0a1a0a' && fs.statSync(file).size > 100000);
await p.tap('#more');
const [pdf] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.tap('[data-get=pdf]')]);
ok('iPhone: descarga el PDF', fs.readFileSync(await pdf.path()).subarray(0, 5).toString() === '%PDF-');
const status = await p.textContent('#status');
if (status) console.log('   aviso antes de recargar:', status);
await p.reload(); await ready(p);
ok('iPhone: al recargar sigue todo', await until(async () => (await p.$$('#members li')).length === 1) && (await p.inputValue('[name=band]')) === 'Señorita Trueno');

// iPad en horizontal: formulario y póster a la vez.
const t = watchAll(await (await b.newContext({ ...devices['iPad (gen 7) landscape'], locale: 'en-US' })).newPage());
await t.goto(url); await ready(t);
ok('iPad: en inglés y con el formulario a la vista', (await t.textContent('h1')) && await t.isVisible('[name=band]') && /Band/.test(await t.textContent('form')));

ok(`sin errores en la consola${errors.length ? ': ' + errors.join(' | ') : ''}`, !errors.length);
await b.close();
