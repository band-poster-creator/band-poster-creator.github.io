// «Ver en grande»: el póster a pantalla completa.
import { open, launch, ok, watch, ready, until } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
for (const [w, h] of [[390, 844], [1280, 860]]) {
  const p = watch(await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600 })).newPage());
  await open(p, url); await ready(p);
  if (w < 600) await p.tap('[data-go=poster]');
  const zb = await p.locator('#zoom').boundingBox(), pb = await p.locator('#poster canvas').boundingBox();
  const over = zb.x < pb.x + pb.width && zb.x + zb.width > pb.x && zb.y < pb.y + pb.height && zb.y + zb.height > pb.y;
  ok(`${w}: el botón se ve y no tapa el póster`, await p.isVisible('#zoom') && !over);
  await p.click('#zoom');
  ok(`${w}: abre el póster en grande`, await until(async () => (await p.locator('#big canvas').count()) === 1));
  const c = await p.locator('#big canvas').boundingBox();
  ok(`${w}: ocupa casi toda la pantalla (${Math.round(c.width)}×${Math.round(c.height)})`, c.height > h * 0.8 || c.width > w * 0.9);
  const sharp = await p.evaluate(() => { const c = document.querySelector('#big canvas'); return c.width / c.getBoundingClientRect().width; });
  ok(`${w}: con resolución de sobra (×${sharp.toFixed(1)})`, sharp >= 1.4);
  await p.click('#big canvas'); ok(`${w}: tocar amplía`, await p.evaluate(() => document.querySelector('#big').classList.contains('full')));
  await p.waitForTimeout(300); await p.keyboard.press('Escape');
  ok(`${w}: Escape cierra y no queda nada abierto`, await until(async () => !(await p.evaluate(() => document.querySelector('#big').open))) && (await p.locator('#big canvas').count()) === 0);
  await p.click('#zoom'); await until(async () => (await p.locator('#big canvas').count()) === 1); await p.click('#bigClose');
  ok(`${w}: el botón de cerrar cierra`, await until(async () => !(await p.evaluate(() => document.querySelector('#big').open))));
}
await b.close();
