import { open, launch, ok, watch, ready, pix, diff, session, until } from './lib.mjs'; import { posterBox } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const cx = await b.newContext({ viewport: { width: 1280, height: 860 } }); const p = watch(await cx.newPage());
await open(p, url);
const box = async () => p.locator('.frame').boundingBox();
for (const st of ['grunge', 'pop', 'punk', 'psych', 'synth', 'minimal', 'metal']) {
  await p.click(`#style [data-value=${st}]`); await ready(p);
  const c = await posterBox(p);
  // busca a alguien recorriendo el póster
  let at = null;
  for (let y = .2; y < .8 && !at; y += .06) for (let x = .12; x < .9 && !at; x += .1) {
    const q = [c.x + c.width * x, c.y + c.height * y]; await p.mouse.move(...q);
    if (await p.evaluate(() => document.querySelector('#stage').style.cursor === 'grab')) at = q;
  }
  ok(`${st}: hay alguien que coger`, !!at); if (!at) continue;
  const a = await pix(p); await p.mouse.move(...at); await p.mouse.down(); await p.mouse.up();
  const f0 = await box(); ok(`${st}: clic selecciona sin mover`, !!f0 && await p.isVisible('#tools') && diff(a, await pix(p)) === 0);
  await p.mouse.down(); await p.mouse.move(at[0] + 30, at[1] + 10, { steps: 4 }); await p.mouse.move(at[0] + 50, at[1] + 25, { steps: 4 });
  if (st === 'pop') await p.screenshot({ path: 'ed-drag.png' });
  await p.mouse.up(); await ready(p); const f1 = await box();
  ok(`${st}: arrastrar mueve justo lo arrastrado (${(f1.x - f0.x).toFixed(1)}, ${(f1.y - f0.y).toFixed(1)})`, Math.abs(f1.x - f0.x - 50) < 1.5 && Math.abs(f1.y - f0.y - 25) < 1.5 && diff(a, await pix(p)) > .5);
  await p.click('[data-do=bigger]'); await ready(p); const f2 = await box(); ok(`${st}: más grande ×${(f2.height / f1.height).toFixed(2)}`, f2.height > f1.height * 1.05);
  if (st === 'pop') {
    // Rueda encima de la persona elegida: agranda; con Mayús, gira; fuera de ella, la página se desplaza.
    await p.mouse.move(at[0] + 50, at[1] + 25);
    await p.mouse.wheel(0, -240); await p.waitForTimeout(100);
    const g = await box(); ok('pop: la rueda agranda al momento en el marco', g.height > f2.height * 1.1);
    await p.waitForTimeout(400); await ready(p);
    const f3 = await box(); ok(`pop: y queda al parar ×${(f3.height / f2.height).toFixed(2)}`, f3.height > f2.height * 1.1);
    const w0 = await pix(p); await p.keyboard.down('Shift'); await p.mouse.wheel(0, 200); await p.keyboard.up('Shift');
    await p.waitForTimeout(400); await ready(p); ok('pop: con Mayús, la rueda gira', diff(w0, await pix(p)) > .1);
    await p.keyboard.press('Control+z'); await ready(p);
    ok('pop: Ctrl+Z deshace la rueda', (await box()).height < f3.height * 0.95);
  }
  const m = await pix(p); await p.click('[data-do=right]'); await ready(p); ok(`${st}: girar`, diff(m, await pix(p)) > .1);
  await p.keyboard.press('ArrowLeft'); await ready(p);
  await p.click('[data-do=reset]'); await ready(p); ok(`${st}: restablecer vuelve al original`, diff(a, await pix(p)) < .01);
}
await p.click('#colors button >> nth=2'); await ready(p); const col = await pix(p); await p.locator('#strip button').nth(4).click(); await ready(p);
ok('color fijo se guarda', await until(async () => (await session(p))?.palettes?.metal === 1)); ok('color cambia el póster', diff(col, await pix(p)) > 0);
// móvil: un dedo y dos dedos
const m = watch(await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage());
await open(m, url); const cdp = await m.context().newCDPSession(m);
const c = await posterBox(m); const X = c.x + c.width * .62, Y = c.y + c.height * .58;
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
await touch('touchStart', [[X, Y]]); await touch('touchEnd', []); ok('móvil: tocar selecciona', await m.isVisible('.frame')); const g0 = await m.locator('.frame').boundingBox();
await touch('touchStart', [[X, Y]]); await touch('touchStart', [[X, Y], [X + 60, Y]]); for (let i = 1; i <= 5; i++) await touch('touchMove', [[X - i * 3, Y], [X + 60 + i * 3, Y]]); await touch('touchEnd', []); await ready(m);
const g1 = await m.locator('.frame').boundingBox(); ok(`móvil: pellizcar agranda ×${(g1.height / g0.height).toFixed(2)} (esperado 1.50)`, Math.abs(g1.height / g0.height - 1.5) < .06);
const key = (await session(m), await until(async () => Object.keys((await session(m))?.moves || {}).length)); const before = await pix(m); await m.reload(); await ready(m); ok('el retoque sobrevive a recargar', key && diff(before, await pix(m)) < .01);
await m.screenshot({ path: 'ed-movil.png' });
await b.close();
