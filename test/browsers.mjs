// Los otros navegadores: Safari (WebKit, el motor de todos los del iPhone) y Firefox, en el ordenador.
// Necesitan «npx playwright install --with-deps webkit firefox»: por eso no van en «npm test» y se pasan en GitHub.
import { webkit, firefox, devices } from 'playwright';
import { ok, ready, until, pix, diff } from './lib.mjs';
import fs from 'fs';

const url = process.argv[2];
const errors = [];
const watchAll = (p, who) => {
  p.on('pageerror', (e) => errors.push(`${who}: ${e.name}: ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
  // WebKit da «null» como texto de algunos errores: se saca el detalle del propio objeto.
  p.on('console', async (m) => {
    if (m.type() !== 'error' || /staticimgly/.test(m.text())) return;
    const detail = await Promise.all(m.args().map((a) => a.evaluate((v) => (v && (v.name || v.message) ? `${v.name}: ${v.message}` : String(v))).catch(() => '?')));
    errors.push(`${who}: ${detail.join(' ') || m.text()} @ ${m.location().url?.split('/').pop()}:${m.location().lineNumber}`.slice(0, 300));
  });
  return p;
};

// Rellenar, subir una foto, recortarla, cambiar de estilo, ver en grande, descargar y recargar.
async function flow(who, p, touch) {
  const act = (sel) => (touch ? p.tap(sel) : p.click(sel));
  await p.goto(url); await ready(p);
  ok(`${who}: el póster de ejemplo se dibuja`, (await pix(p)).some((v) => v > 0));
  if (touch) await act('[data-go=form]');
  await p.fill('[name=band]', 'Señorita Trueno'); await p.fill('[name=venue]', 'El Sol');
  await act('#dateButton');
  ok(`${who}: el calendario se abre`, await until(() => p.isVisible('#datePanel')));
  await act('#datePanel [data-day]:not([disabled]) >> nth=-1');
  ok(`${who}: elegir un día rellena la fecha`, /\d/.test(await p.textContent('#dateButton')));
  await p.setInputFiles('#photoInput', 'astro.png');
  ok(`${who}: la foto se añade`, await until(async () => (await p.$$('#members li')).length === 1));
  const cut = await p.waitForSelector('.member .check', { timeout: 180000 }).then(() => true, () => false);
  ok(`${who}: la foto se recorta`, cut);
  if (!cut) console.log('   estado:', await p.$eval('#members li', (l) => l.innerText.replace(/\s+/g, ' ')));
  if (touch) { await act('[data-go=poster]'); await ready(p); }
  const before = await pix(p);
  await act('#style button >> nth=3'); await ready(p);
  ok(`${who}: cambiar de estilo redibuja`, diff(before, await pix(p)) > 1);
  await act('#zoom');
  ok(`${who}: «Ver en grande» se abre`, await until(async () => (await p.locator('#big canvas').count()) === 1, 15000));
  await act('#bigClose');
  ok(`${who}: y se cierra`, await until(async () => !(await p.evaluate(() => document.querySelector('#big').open))));
  const [png] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), act('#download')]);
  const file = await png.path(); const head = fs.readFileSync(file).subarray(0, 8).toString('hex');
  ok(`${who}: descarga un PNG (${png.suggestedFilename()})`, head === '89504e470d0a1a0a' && fs.statSync(file).size > 100000);
  await act('#more');
  const [pdf] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), act('[data-get=pdf]')]);
  ok(`${who}: descarga el PDF`, fs.readFileSync(await pdf.path()).subarray(0, 5).toString() === '%PDF-');
  const status = await p.textContent('#status');
  if (status) console.log(`   ${who}, aviso antes de recargar:`, status);
  await p.reload(); await ready(p);
  ok(`${who}: al recargar sigue todo`, await until(async () => (await p.$$('#members li')).length === 1) && (await p.inputValue('[name=band]')) === 'Señorita Trueno');
}

const safari = await webkit.launch();
await flow('iPhone', watchAll(await (await safari.newContext({ ...devices['iPhone 13'], locale: 'es-ES', acceptDownloads: true })).newPage(), 'iPhone'), true);
// iPad en horizontal: formulario y póster a la vez.
const t = watchAll(await (await safari.newContext({ ...devices['iPad (gen 7) landscape'], locale: 'en-US' })).newPage(), 'iPad');
await t.goto(url); await ready(t);
ok('iPad: en inglés y con el formulario a la vista', (await t.textContent('h1')) && await t.isVisible('[name=band]') && /Band/.test(await t.textContent('form')));
await safari.close();

const fx = await firefox.launch();
const f = watchAll(await (await fx.newContext({ viewport: { width: 1280, height: 860 }, locale: 'es-ES', acceptDownloads: true })).newPage(), 'Firefox');
await flow('Firefox', f, false);
// Arrastrar a alguien en el póster también va con el ratón de Firefox.
const c = await f.locator('#poster canvas').boundingBox();
let at = null;
for (const [x, y] of [[.5, .55], [.5, .5], [.4, .6], [.6, .6], [.5, .65]]) {
  const q = [c.x + c.width * x, c.y + c.height * y]; await f.mouse.move(...q);
  if (await f.evaluate(() => document.querySelector('#stage').style.cursor === 'grab')) { at = q; break; }
}
ok('Firefox: hay alguien que coger', !!at);
if (at) {
  const a = await pix(f);
  await f.mouse.down(); await f.mouse.move(at[0] + 40, at[1] + 20, { steps: 6 }); await f.mouse.up(); await ready(f);
  ok('Firefox: arrastrar lo mueve', diff(a, await pix(f)) > .5 && await f.isVisible('#tools'));
}
await fx.close();

ok(`sin errores en la consola${errors.length ? ': ' + errors.join(' | ') : ''}`, !errors.length);
