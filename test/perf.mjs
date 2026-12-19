import { open, launch, watch, ready } from './lib.mjs';
const b = await launch(); const url = process.argv[2]; const slow = Number(process.argv[3] || 4);
const p = watch(await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, acceptDownloads: true })).newPage());
const cdp = await p.context().newCDPSession(p);
await open(p, url);
await p.tap('[data-go=form]');
await p.setInputFiles('#photoInput', ['astro.png', 'l_color.png', 'logo.png', 'astro.png']);
await p.waitForFunction(() => document.querySelectorAll('#members .check, #members .bad').length === 4, null, { timeout: 200000 });
await p.tap('[data-go=poster]'); await ready(p);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
const time = async (name, act) => { const t = Date.now(); await act(); console.log(name.padEnd(34), Date.now() - t, 'ms'); };
const posterOnly = () => p.waitForSelector('#stage[aria-busy=false]');
for (const st of ['grunge', 'pop', 'punk', 'psych', 'synth', 'minimal', 'metal']) {
  await time(`estilo ${st}: póster`, async () => { await p.click(`#style [data-value=${st}]`); await posterOnly(); });
  await time(`estilo ${st}: + miniaturas`, () => ready(p));
}
// escribir con el póster en otra vista: el redibujo no debe trabar el teclado
await p.tap('[data-go=form]');
const lag = await p.evaluate(async () => {
  const input = document.querySelector('[name=band]'); input.focus();
  let worst = 0, last = performance.now();
  const tick = () => { const n = performance.now(); worst = Math.max(worst, n - last); last = n; if (!done) requestAnimationFrame(tick); };
  let done = false; requestAnimationFrame(tick);
  for (const ch of 'Los Perros de la Lluvia') { input.value += ch; input.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 120)); }
  await new Promise((r) => setTimeout(r, 2500)); done = true; return Math.round(worst);
});
console.log('peor parón al escribir'.padEnd(34), lag, 'ms');
await p.tap('[data-go=poster]'); await ready(p);
await time('descargar PNG A3', async () => { const d = p.waitForEvent('download', { timeout: 120000 }); await p.tap('#download'); await d; });
await time('descargar PDF', async () => { const d = p.waitForEvent('download', { timeout: 120000 }); await p.tap('#more'); await p.tap('[data-get=pdf]'); await d; });
await b.close();
