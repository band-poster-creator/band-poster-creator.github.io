// Retocar el recorte a mano: borrar lo que sobra, recuperar lo que falta, deshacer y cancelar.
import { open, launch, ok, watch, ready, pix, diff, session, until } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const p = watch(await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage());
const thumb = () => p.$eval('#members li .thumb', (i) => i.src);
// Cuánto se ve de la persona en la vista del retoque: fracción de píxeles opacos de la capa.
const kept = () => p.evaluate(() => {
  const v = document.querySelector('#retouch canvas'), c = document.createElement('canvas');
  c.width = 60; c.height = Math.round(60 * v.height / v.width);
  const x = c.getContext('2d'); x.drawImage(v, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data; let s = 0;
  for (let i = 0; i < d.length; i += 4) s += ((d[i] + d[i + 1] + d[i + 2]) * d[i + 3]) / 255;
  return s / (d.length / 4) / 765;
});
const scribble = async (rows = 6) => {
  const r = await p.locator('#retouch canvas').boundingBox();
  for (let i = 0; i < rows; i++) {
    const y = r.y + r.height * (0.15 + 0.7 * i / rows);
    await p.mouse.move(r.x + r.width * 0.1, y); await p.mouse.down();
    await p.mouse.move(r.x + r.width * 0.9, y, { steps: 8 }); await p.mouse.up();
  }
};

await open(p, url);
await p.setInputFiles('#photoInput', ['astro.png']);
await p.waitForFunction(() => document.querySelectorAll('#members .check').length === 1, null, { timeout: 150000 }); await ready(p);
ok('la fila ofrece retocar', (await p.getAttribute('#members .touch', 'aria-label')) === 'Retocar el recorte de la persona 1');
const t0 = await thumb(), a = await pix(p);

await p.click('#members .touch');
await p.waitForSelector('#retouch[open] canvas');
ok('se abre el retoque con la foto', await p.isVisible('#retouch canvas'));
await p.mouse.move(2, 2); await p.waitForTimeout(150);
const k0 = await kept();
await p.click('#retouchResult'); await p.waitForTimeout(150);
const kr = await kept();
ok('ver solo el resultado quita lo tenue', kr < k0 - 0.01 && (await p.getAttribute('#retouchResult', 'aria-pressed')) === 'true');
await p.keyboard.press('v'); await p.waitForTimeout(150);
ok('V vuelve a la vista normal', Math.abs((await kept()) - k0) < 0.005 && (await p.getAttribute('#retouchResult', 'aria-pressed')) === 'false');
// Al mover la barra del pincel se ve su tamaño, también sin ratón encima.
await p.locator('#retouchSize').fill('120'); await p.waitForTimeout(150);
const ring = () => p.evaluate(() => {
  const v = document.querySelector('#retouch canvas'), d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 255 && d[i + 1] > 95 && d[i + 1] < 120 && d[i + 2] > 75 && d[i + 2] < 105) n++;
  return n;
});
ok('se ve el tamaño del pincel al moverlo', (await ring()) > 50);
await p.waitForTimeout(1100);
ok('y luego se quita', (await ring()) < 10);
await scribble();
await p.waitForTimeout(200); const k1 = await kept();
ok('borrar quita parte de la persona', k1 < k0 - 0.02);
// Cada pasada del ratón es un trazo: deshacer quita el último.
await p.click('#retouchUndo'); await p.waitForTimeout(100);
const ku = await kept();
ok('deshacer trazo', ku > k1 + 0.005 && ku < k0);
ok('rehacer está listo', !(await p.isDisabled('#retouchRedo')));
await p.click('#retouchRedo'); await p.waitForTimeout(150);
ok('rehacer vuelve a borrar', Math.abs((await kept()) - k1) < 0.002);
await p.keyboard.press('Control+z'); await p.keyboard.press('Control+Shift+z'); await p.keyboard.press('Control+z'); await p.waitForTimeout(150);
ok('con el teclado también', Math.abs((await kept()) - ku) < 0.002);
// Muchos trazos sin llenar la memoria: se pueden deshacer todos, hasta la foto del principio.
for (let i = 0; i < 12; i++) await scribble(1);
await p.waitForTimeout(150);
for (let i = 0; i < 17; i++) await p.keyboard.press('Control+z');
await p.waitForTimeout(150);
ok('se deshacen todos los trazos', Math.abs((await kept()) - k0) < 0.002 && await p.isDisabled('#retouchUndo'));
await p.click('#retouchCancel');
ok('cancelar no cambia nada', !(await p.isVisible('#retouch')) && (await thumb()) === t0);

await p.click('#members .touch'); await p.waitForSelector('#retouch[open] canvas');
await p.locator('#retouchSize').fill('120');
await scribble();
await p.click('#retouchDone');
await p.waitForFunction((src) => document.querySelector('#members li .thumb')?.src !== src, t0, { timeout: 60000 }); await ready(p);
ok('hecho: cambia la foto de la fila y el póster', (await thumb()) !== t0 && diff(a, await pix(p)) > .003);
ok('ofrece deshacer', /retocado/.test(await p.textContent('#undo')));
ok('se guarda', await until(async () => { const s = await session(p); return s?.members?.[0]?.cutAt?.length === 2; }));
const t1 = await thumb();
await p.locator('body').click({ position: { x: 5, y: 5 } }); await p.keyboard.press('Control+z');
await p.waitForFunction((src) => document.querySelector('#members li .thumb')?.src === src, t0, { timeout: 30000 }).catch(() => {}); await ready(p);
ok('deshacer devuelve el recorte automático', (await thumb()) === t0);
await p.keyboard.press('Control+Shift+z');
await p.waitForFunction((src) => document.querySelector('#members li .thumb')?.src === src, t1, { timeout: 30000 }).catch(() => {}); await ready(p);

// Recuperar: con la tecla R, se devuelve lo borrado.
await p.click('#members .touch'); await p.waitForSelector('#retouch[open] canvas');
const k2 = await kept();
await p.keyboard.press('r');
ok('R elige recuperar', (await p.getAttribute('[data-brush=restore]', 'aria-pressed')) === 'true');
await p.locator('#retouchSize').fill('120');
await scribble(10);
ok('recuperar devuelve parte de la foto', (await kept()) > k2 + 0.02);
await p.keyboard.press('Escape');
ok('Escape cancela', !(await p.isVisible('#retouch')) && (await thumb()) === t1);

// Tras recargar, el recorte retocado sigue y se puede volver a retocar.
await p.waitForTimeout(700); await p.reload(); await ready(p);
ok('tras recargar sigue retocado', (await thumb()) === t1);
await p.click('#members .touch'); await p.waitForSelector('#retouch[open] canvas');
ok('y se puede volver a retocar', await p.isVisible('#retouch canvas'));
await p.click('#retouchCancel');
await b.close();
