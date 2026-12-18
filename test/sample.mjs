// Aviso de póster de ejemplo y su atajo para poner los datos propios.
import { open, launch, ok, watch, ready, until } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const text = (p) => p.evaluate(() => { const s = document.querySelector('#sample'); return s.hidden ? '' : s.firstChild.textContent; });

const p = watch(await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage());
await open(p, url);
ok('primera visita: «Es un ejemplo»', (await text(p)) === 'Es un ejemplo');
const box = await p.locator('#sample').boundingBox(), poster = await p.locator('#poster canvas').boundingBox();
ok('el aviso no tapa el póster', box.y + box.height <= poster.y);
await p.click('#sample button');
ok('lleva al nombre de la banda', await p.evaluate(() => document.activeElement.name === 'band'));
await p.keyboard.type('Los Perros'); await ready(p);
ok('con textos: «Las personas son de ejemplo»', await until(async () => (await text(p)) === 'Las personas son de ejemplo'));
await p.click('#sample button');
ok('luego lleva a añadir fotos', await p.evaluate(() => document.activeElement.id === 'photoInput'));
await p.setInputFiles('#photoInput', 'astro.png'); await ready(p);
ok('con todo puesto, sin aviso', await until(async () => (await text(p)) === ''));
await p.screenshot({ path: 'sample-pc-sin.png' });
await p.fill('[name=band]', ''); await ready(p);
ok('fotos sin textos: «Los textos son de ejemplo»', await until(async () => (await text(p)) === 'Los textos son de ejemplo'));

for (const w of [390, 320]) {
  const m = watch(await (await b.newContext({ viewport: { width: w, height: w === 320 ? 568 : 844 }, hasTouch: true, isMobile: true })).newPage());
  await open(m, url);
  const s = await m.locator('#sample').boundingBox(), st = await m.locator('#stage').boundingBox();
  const pc = await m.locator('#poster canvas').boundingBox();
  ok(`${w}px: el aviso cabe en una línea y no tapa el póster`, s.x >= st.x - 1 && s.x + s.width <= st.x + st.width + 1 && s.height < 50 && s.y + s.height <= pc.y);
  await m.screenshot({ path: `sample-${w}.png` });
  await m.tap('#sample button');
  ok(`${w}px: pasa a Datos con el nombre listo`, await m.evaluate(() => document.body.dataset.view === 'form' && document.activeElement.name === 'band'));
}
await b.close();
