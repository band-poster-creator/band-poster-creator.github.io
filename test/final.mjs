import fs from 'fs';
import { launch, open } from './lib.mjs';
const b = await launch();
const cx = await b.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
const p = await cx.newPage();
p.on('console', m => m.type() === 'error' && console.log('ERR', m.text())); p.on('pageerror', e => console.log('PAGEERR', e.message));
p.on('request', r => r.method() !== 'GET' && !r.url().startsWith('blob') && console.log('ENVIO', r.url()));
const ready = () => p.waitForSelector('#stage[aria-busy=false]').then(() => p.waitForSelector('#strip[aria-busy=false]', { state: 'attached' }));
const ok = (n, v) => console.log(v ? 'ok  ' : 'MAL ', n);
let t = Date.now();
await open(p, process.argv[2]); console.log('carga con miniaturas ms', Date.now() - t);
await p.screenshot({ path: 'f0.png' });
await p.fill('[name=band]', 'Los Perros de la Lluvia'); await p.click('#dateButton'); while (!(await p.locator('[data-day="2027-01-23"]').count())) await p.click('[aria-label="Mes siguiente"]'); await p.click('[data-day="2027-01-23"]'); await p.fill('[name=time]', '21:30'); await p.keyboard.press('Enter'); await p.fill('[name=venue]', 'El Sótano'); await p.fill('[name=place]', 'C/ Maldonado 12, Madrid');
fs.writeFileSync('roto.png', 'x'); await p.setInputFiles('#photoInput', 'roto.png'); await p.waitForFunction(() => document.querySelector('#status').textContent.includes('roto.png')); ok('aviso de fichero roto', true);
await p.setInputFiles('#photoInput', ['astro.png', 'astro.png', 'astro.png']);
await p.waitForFunction(() => document.querySelectorAll('#members .check, #members .bad').length === 3, null, { timeout: 90000 });
ok('recortes', await p.locator('#members .bad').count() === 0);
await p.setInputFiles('#logoInput', 'l_color.png'); await p.setInputFiles('#bandLogoInput', 'l_simbolo.png'); await p.locator('#showName').check();
await p.click('#style button >> text=Pop'); await ready();
const sel = () => p.evaluate(() => [...document.querySelectorAll('#strip button')].findIndex(b => b.ariaPressed === 'true'));
const pix = () => p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 24; c.getContext('2d').drawImage(document.querySelector('#poster canvas'), 0, 0, 24, 24); return [...c.getContext('2d').getImageData(0, 0, 24, 24).data]; });
const thumb = () => p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 24; c.getContext('2d').drawImage(document.querySelector('#strip [aria-pressed=true] canvas'), 0, 0, 24, 24); return [...c.getContext('2d').getImageData(0, 0, 24, 24).data]; });
const diff = (a, c) => a.reduce((s, v, i) => s + Math.abs(v - c[i]), 0) / a.length;
for (const st of ['Pop', 'Grunge']) {
  await p.click(`#style button >> text=${st}`); await p.locator('#strip button').nth(3).click(); await ready();
  const d = diff(await pix(), await thumb()); ok(`miniatura = póster en ${st} (dif ${d.toFixed(1)})`, d < 14);
}
ok('cuarta elegida', await sel() === 3);
const saved = () => p.evaluate(() => new Promise(ok => { const r = indexedDB.open('band-poster-maker'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('session'); q.onsuccess = () => { r.result.close(); ok(q.result ? { pos: q.result.pos, seeds: q.result.seeds.join() } : null); }; }; }));
let page1 = null; for (let i = 0; i < 100 && !(page1 = await saved())?.seeds; i++) await p.waitForTimeout(80);
while ((await saved())?.pos !== 3) await p.waitForTimeout(80);
page1 = (await saved()).seeds;
const a = await pix(); await p.click('#next'); await ready(); ok('página 2', !(await p.isDisabled('#prev'))); await p.screenshot({ path: 'f1.png' });
await p.click('#prev'); await p.locator('#strip button').nth(3).click(); await ready(); ok('volver recupera la variación', diff(a, await pix()) < .01);
await p.waitForFunction(() => new Promise(ok => { const r = indexedDB.open('band-poster-maker'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('session'); q.onsuccess = () => { r.result.close(); ok(q.result?.pos === 3 && q.result?.members.length === 3 && q.result?.showName); }; }; }));
// Esperar a que lo guardado sea justo la variación de la página 1, no un guardado anterior.
for (let i = 0; i < 100; i++) { const v = await saved(); if (v?.pos === 3 && v.seeds === page1) break; await p.waitForTimeout(80); }
await p.reload(); await p.waitForSelector('#members li', { state: 'attached' }); await ready(); ok('recargar recupera todo', diff(a, await pix()) < .5 && await p.locator('#members li').count() === 3);
for (const st of ['Pop', 'Punk', 'Psicodelia', 'Synthwave', 'Minimal', 'Metal', 'Grunge']) {
  await p.click(`#style button >> text=${st}`); await ready(); t = Date.now();
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#download')]); await d.saveAs('a3.png'); const f = fs.readFileSync('a3.png');
  ok(`${d.suggestedFilename()} ${f.readUInt32BE(16)}x${f.readUInt32BE(20)} ${(f.length / 1e6).toFixed(1)}MB ${(Date.now() - t) / 1000}s`, f.readUInt32BE(16) === 3400);
}
await p.locator('#form').evaluate(e => e.scrollTo(0, 420)); await p.screenshot({ path: 'f2.png' });
await p.click('#style button >> text=Pop');
for (const [n, w, h] of [['pc-bajo', 1366, 640], ['tablet', 768, 1024], ['movil', 390, 844], ['mini', 320, 568], ['tumbado', 844, 390]]) {
  await p.setViewportSize({ width: w, height: h }); await ready();
  for (const v of w > 900 ? ['poster'] : ['form', 'poster']) {
    if (w <= 900) await p.click(`[data-go=${v}]`);
    const r = await p.evaluate(() => {
      const out = [...document.querySelectorAll('button,input,canvas,h1,h2')].filter(e => e.checkVisibility() && !e.closest('#strip, #style, #colors')).filter(e => { const q = e.getBoundingClientRect(); return q.left < -1 || q.right > innerWidth + 1; }).map(e => e.id || e.textContent || e.name);
      const c = document.querySelector('#poster canvas')?.getBoundingClientRect();
      return { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, out, poster: c && [Math.round(c.width), Math.round(c.height), (c.height / c.width).toFixed(3)] };
    });
    ok(`${n} ${v} ${JSON.stringify(r)}`, r.sw <= w && r.sh <= h && !r.out.length);
    if (v === 'form' && n === 'movil') { await p.click('#dateButton'); await p.screenshot({ path: 'f-cal.png' }); await p.keyboard.press('Escape'); }
    if (v === 'form') await p.locator('#form').evaluate(e => e.scrollTo(0, 0));
    await p.screenshot({ path: `f-${n}-${v}.png` });
  }
}
await b.close();
