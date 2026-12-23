// Tocar la foto de alguien en la lista lo selecciona en el póster.
import { open, launch, ok, watch, ready, pix, diff } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const files = ['astro.png', 'l_color.png', 'l_negro_jpg.png'];

// Ordenador: se selecciona, se marca su fila y el teclado sigue en la barra.
const p = watch(await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage());
await open(p, url);
await p.setInputFiles('#photoInput', files);
await p.waitForFunction(() => document.querySelectorAll('#members .check, #members .bad').length === 3, null, { timeout: 150000 }); await ready(p);
await p.click('#members li:nth-child(2) .pic');
await p.waitForSelector('.frame', { state: 'visible', timeout: 5000 }).catch(() => {});
ok('ordenador: la persona 2 queda seleccionada en el póster', await p.isVisible('.frame') && await p.isVisible('#tools'));
ok('su fila queda marcada', await p.$eval('#members li:nth-child(2)', (li) => li.classList.contains('on')));
ok('el foco pasa a la barra de retoques', await p.evaluate(() => !!document.activeElement?.closest('#tools')));
const a = await pix(p);
await p.keyboard.press('m'); await ready(p);
ok('y el teclado sirve: M le da la vuelta', diff(a, await pix(p)) > .005);
const f2 = await p.locator('.frame').boundingBox();
await p.click('#members li:nth-child(3) .pic'); await p.waitForTimeout(200);
const f3 = await p.locator('.frame').boundingBox();
ok('otra foto, otra persona', Math.abs(f2.x - f3.x) > 5 && await p.$eval('#members li:nth-child(3)', (li) => li.classList.contains('on')));
ok('el botón dice qué hace', (await p.getAttribute('#members li:nth-child(3) .pic', 'aria-label')) === 'Retocar a la persona 3 en el póster');

// Móvil: desde «Datos» lleva al póster con la persona seleccionada.
const m = watch(await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage());
await open(m, url);
await m.tap('[data-go=form]');
await m.setInputFiles('#photoInput', files);
await m.waitForFunction(() => document.querySelectorAll('#members .check, #members .bad').length === 3, null, { timeout: 150000 });
await m.tap('#members li:nth-child(1) .pic');
await ready(m); await m.waitForTimeout(300);
ok('móvil: pasa a la vista del póster', await m.evaluate(() => document.body.dataset.view === 'poster'));
const fr = await m.locator('.frame').boundingBox(), cv = await m.locator('#stage canvas').first().boundingBox();
ok('móvil: con la persona 1 seleccionada y el recuadro sobre el póster', await m.isVisible('#tools') && fr && fr.width > 20 && fr.x + fr.width > cv.x && fr.x < cv.x + cv.width);
await b.close();
