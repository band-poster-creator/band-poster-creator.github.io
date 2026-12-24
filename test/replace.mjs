// Cambiar la foto de alguien: se queda en su sitio, con su tamaño y sus retoques, y se puede deshacer.
import { open, launch, ok, watch, ready, pix, diff, session, until } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const p = watch(await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage());
const ids = () => p.$$eval('#members li', (l) => l.map((li) => li.dataset.id).join());
const thumb = (n) => p.$eval(`#members li:nth-child(${n}) .thumb`, (i) => i.src);
const cuts = (n) => p.waitForFunction((n) => document.querySelectorAll('#members .check, #members .bad').length === n, n, { timeout: 150000 });

await open(p, url);
await p.setInputFiles('#photoInput', ['astro.png', 'l_color.png']);
await cuts(2); await ready(p);
// Retoques de la persona 1: moverla y hacerla más grande.
await p.click('#members li:nth-child(1) .pic'); await p.waitForTimeout(200);
for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight');
await p.keyboard.press('+'); await ready(p);
await p.keyboard.press('Escape');
const before = await ids(), oldThumb = await thumb(1);
const s0 = await until(async () => { const s = await session(p); return s && Object.values(s.moves || {}).some((v) => v[before.split(',')[0]]); });
ok('los retoques están guardados', s0);
ok('el botón dice qué hace', (await p.getAttribute('#members li:nth-child(1) .swapPhoto', 'aria-label')) === 'Cambiar la foto de la persona 1');

const a = await pix(p);
const chooser = p.waitForEvent('filechooser');
await p.click('#members li:nth-child(1) .swapPhoto');
await (await chooser).setFiles('l_negro_jpg.png');
// Mientras recorta, la página puede tardar en responder: se espera con margen.
await p.waitForFunction((src) => document.querySelector('#members li:nth-child(1) .thumb')?.src !== src, oldThumb, { timeout: 60000 });
ok('mismo sitio en la lista y mismo id', (await ids()) === before);
ok('foto nueva en la fila', (await thumb(1)) !== oldThumb);
ok('ofrece deshacer', /cambiada/.test(await p.textContent('#undo')));
await cuts(2); await ready(p);
ok('se recorta la foto nueva', await p.isVisible('#members li:nth-child(1) .check'));
ok('el póster cambia', diff(a, await pix(p)) > .005);
const s1 = await until(async () => { const s = await session(p); const id = before.split(',')[0]; return s && Object.values(s.moves || {}).some((v) => v[id] && v[id].dx) && s.members?.[0]?.zoom !== undefined; });
ok('los retoques siguen con la foto nueva', s1);

// Con Ctrl+Z: el aviso dura 8 s y en GitHub el recorte tarda más.
await p.locator('body').click({ position: { x: 5, y: 5 } }); await p.keyboard.press('Control+z'); await ready(p);
ok('deshacer vuelve a la foto de antes', (await thumb(1)) === oldThumb && (await ids()) === before);

// Soltar una imagen sobre la fila también la cambia.
const dt = await p.evaluateHandle(async () => { const b = await (await fetch('/icons/icon-192.png')).blob(); const d = new DataTransfer(); d.items.add(new File([b], 'x.png', { type: 'image/png' })); return d; });
await p.dispatchEvent('#members li:nth-child(2) .body', 'drop', { dataTransfer: dt });
await p.waitForFunction(() => /persona 2/.test(document.querySelector('#undo')?.textContent), null, { timeout: 60000 }).catch(() => {});
ok('soltar sobre la fila cambia su foto, sin añadir otra', (await ids()) === before && /persona 2 cambiada/.test(await p.textContent('#undo')));
await b.close();
