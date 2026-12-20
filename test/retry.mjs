// Recorte que falla: avisa, deja reintentar y se recupera.
import { open, launch, ok, watch } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const rowText = (p) => p.$eval('#members li', (l) => l.innerText.replace(/\s+/g, ' '));
const waitCut = (p) => p.waitForSelector('.member .check', { timeout: 180000 }).then(() => true, () => false);

// 1. Sin conexión: no se intenta, y al volver la red se recorta solo.
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = watch(await ctx.newPage());
  await open(p, url);
  await p.tap('[data-go=form]');
  await ctx.setOffline(true);
  await p.setInputFiles('#photoInput', 'astro.png');
  const failed = await p.waitForSelector('.member .retry', { timeout: 60000 }).then(() => true, () => false);
  ok('sin red: avisa y ofrece reintentar', failed && /Sin conexión/.test(await rowText(p)));
  await p.screenshot({ path: 'retry-offline.png' });
  await ctx.setOffline(false);
  const cut = await waitCut(p);
  ok('al volver la red se recorta solo', cut);
  if (!cut) console.log('   estado:', await rowText(p));
  await ctx.close();
}

// 2. Con red pero falla la carga del recortador: «Reintentar» recarga y lo consigue, sin perder la foto.
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' });
  const p = watch(await ctx.newPage());
  // Sin service worker la web publicada no queda aislada: se abre sin esperarlo.
  await p.goto(url); await p.waitForSelector('#poster canvas');
  let block = true;
  await p.route(/\/assets\/dist-[^/]*\.js|@imgly\/background-removal/, (r) => (block ? r.abort() : r.continue()));
  await p.setInputFiles('#photoInput', 'astro.png');
  const failed = await p.waitForSelector('.member .retry', { timeout: 60000 }).then(() => true, () => false);
  ok('falla la carga: ofrece reintentar', failed && /No se ha podido recortar/.test(await rowText(p)));
  block = false;
  await Promise.all([p.waitForEvent('load'), p.click('.member .retry')]);
  await p.waitForSelector('#members li', { timeout: 15000 }).catch(() => {});
  ok('tras recargar sigue la foto', (await p.$$('#members li')).length === 1);
  const t0 = Date.now(), cut = await waitCut(p);
  ok(`y se recorta (${((Date.now() - t0) / 1000).toFixed(0)} s)`, cut);
  if (!cut) console.log('   estado:', await rowText(p).catch(() => 'sin fila'));
  await ctx.close();
}
await b.close();
