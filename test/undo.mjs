import { open, launch, ok, watch, ready, pix, diff, until } from './lib.mjs'; import { posterBox } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const thumbs = (p) => p.$$eval('#members .thumb', (a) => a.map((i) => i.src.slice(-60)));
const p = watch(await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage());
await open(p, url);
await p.setInputFiles('#photoInput', ['astro.png', 'l_color.png', 'logo.png']); await p.waitForSelector('#members li >> nth=2');
// quitar la 3ª mientras aún espera su recorte, y deshacer
await p.locator('#members .remove').nth(2).click(); await ready(p);
ok('quitar: quedan 2 y sale el aviso', await p.locator('#members li').count() === 2 && await p.isVisible('#undo'));
ok('el foco no se pierde', await p.evaluate(() => document.activeElement !== document.body));
await p.click('#undo button'); await ready(p);
ok('deshacer: vuelve la 3ª', await p.locator('#members li').count() === 3 && await p.isHidden('#undo'));
ok('y se recorta igualmente', await p.waitForFunction(() => document.querySelectorAll('#members .check, #members .bad').length === 3, null, { timeout: 150000 }).then(() => true, () => false));
await ready(p);
// arrastrar en el póster, Ctrl+Z y Ctrl+Mayús+Z
const c = await posterBox(p); let at = null;
for (let y = .25; y < .8 && !at; y += .05) for (let x = .1; x < .9 && !at; x += .08) { await p.mouse.move(c.x + c.width * x, c.y + c.height * y); if (await p.evaluate(() => document.querySelector('#stage').style.cursor === 'grab')) at = [c.x + c.width * x, c.y + c.height * y]; }
const a = await pix(p);
await p.mouse.move(...at); await p.mouse.down(); await p.mouse.move(at[0] + 60, at[1] + 30, { steps: 6 }); await p.mouse.up(); await ready(p);
ok('fila resaltada al seleccionar', await p.locator('#members li.on').count() === 1);
const moved = await pix(p); ok('movido', diff(a, moved) > .3);
await p.keyboard.press('Control+z'); await ready(p); ok('Ctrl+Z deshace el movimiento', diff(a, await pix(p)) < .01);
await p.keyboard.press('Control+Shift+z'); await ready(p); ok('Ctrl+Mayús+Z lo rehace', diff(moved, await pix(p)) < .01);
await p.keyboard.press('Control+z'); await ready(p);
// tamaño: varios pasos, un solo deshacer
const s0 = await pix(p);
const r = p.locator('#members input[type=range]').first(); await r.focus();
for (let k = 0; k < 5; k++) await r.press('ArrowRight'); await ready(p);
ok('tamaño cambia', diff(s0, await pix(p)) > .1);
await p.keyboard.press('Control+z'); await ready(p); ok('un Ctrl+Z deshace todo el arrastre del tamaño', diff(s0, await pix(p)) < .01);
// quitar a la segunda y deshacer con el botón
const t0 = await thumbs(p);
await p.locator('#members .remove').nth(1).click(); await ready(p);
ok('aviso tras quitar', (await p.textContent('#undo')).includes('persona 2'));
await p.click('#undo button'); await ready(p); ok('deshacer quitar', (await thumbs(p)).join() === t0.join());
// Ctrl+Z dentro de un campo de texto es del navegador
await p.fill('[name=band]', 'Hola'); await p.locator('[name=band]').press('Control+z');
ok('Ctrl+Z en un campo no toca a las personas', (await thumbs(p)).join() === t0.join() && await p.locator('#members li').count() === 3);
await b.close();
// móvil: el aviso cabe y queda por encima de la barra
const b2 = await launch();
for (const w of [390, 320]) {
  const m = watch(await (await b2.newContext({ viewport: { width: w, height: w === 320 ? 568 : 844 }, hasTouch: true, isMobile: true })).newPage());
  await open(m, url); await m.tap('[data-go=form]');
  await m.setInputFiles('#photoInput', ['astro.png', 'logo.png']); await m.waitForSelector('#members li >> nth=1');
  await m.locator('#members .remove').nth(1).tap();
  const u = await m.locator('#undo').boundingBox(), d = await m.locator('.dock').boundingBox();
  ok(`${w}px: aviso de deshacer cabe y no tapa la barra`, u.x >= 0 && u.x + u.width <= w && u.y + u.height <= d.y);
  await m.screenshot({ path: `u-${w}.png` });
  await m.tap('#undo button'); ok(`${w}px: deshacer con el dedo`, await m.locator('#members li').count() === 2);
}
await b2.close();

// El aviso se va a los 8 s, pero no mientras el ratón está encima.
const b3 = await launch();
const t = watch(await (await b3.newContext({ viewport: { width: 1280, height: 860 } })).newPage());
await t.clock.install(); await open(t, url);
await t.setInputFiles('#photoInput', ['astro.png', 'astro.png']); await ready(t);
await t.click('#members .remove');
const seen = () => t.isVisible('#undo');
await t.clock.runFor(5000); ok('aviso de deshacer: sigue a los 5 s', await seen());
await t.hover('#undo button'); await t.clock.runFor(10000); ok('con el ratón encima no se va', await seen());
await t.mouse.move(5, 5); await t.clock.runFor(9000); ok('al apartar el ratón se va en 8 s', !(await seen()));
await b3.close();
