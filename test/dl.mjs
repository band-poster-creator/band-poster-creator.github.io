import { open, launch, ok, watch, ready, until } from './lib.mjs'; import fs from 'fs'; import { execFileSync } from 'child_process';
const b = await launch(); const p = watch(await (await b.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true })).newPage());
await open(p, process.argv[2]); await p.fill('[name=band]', 'Los Ángeles'); await p.click('#style [data-value=punk]'); await ready(p);
await p.focus('#more'); await p.keyboard.press('Enter'); ok('menú abre y enfoca', await p.evaluate(() => document.activeElement.dataset.get === 'pdf'));
await p.screenshot({ path: 'menu.png' }); await p.keyboard.press('ArrowDown'); ok('flechas', await p.evaluate(() => document.activeElement.dataset.get === 'all'));
await p.keyboard.press('Escape'); ok('Escape cierra y devuelve el foco', await p.isHidden('#menu') && await p.evaluate(() => document.activeElement.id === 'more'));
await p.click('#more'); const [pdf] = await Promise.all([p.waitForEvent('download'), p.click('[data-get=pdf]')]); await pdf.saveAs('x.pdf');
ok(`${pdf.suggestedFilename()} ${(fs.statSync('x.pdf').size / 1e6).toFixed(1)} MB`, pdf.suggestedFilename() === 'los-angeles-punk-a3.pdf');
const raw = fs.readFileSync('x.pdf'), txt = raw.toString('latin1'); const xref = Number(txt.match(/startxref\n(\d+)/)[1]); ok('índice del PDF correcto', txt.slice(xref, xref + 4) === 'xref' && [...txt.slice(xref).matchAll(/(\d{10}) 00000 n/g)].every((m, i) => txt.slice(+m[1]).startsWith(`${i + 1} 0 obj`)));
// Ghostscript es opcional: si no está instalado, se avisa y se sigue.
let log = null; try { log = execFileSync('gs', ['-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=png16m', '-r72', '-sOutputFile=x-pdf.png', 'x.pdf']).toString(); } catch (e) { if (e.code !== 'ENOENT') throw e; console.log('--   sin Ghostscript: no se comprueba que el PDF se abra'); }
if (log !== null) { const im = fs.readFileSync('x-pdf.png'); ok(`Ghostscript lo abre sin avisos, ${im.readUInt32BE(16)}x${im.readUInt32BE(20)} pt`, im.readUInt32BE(16) === 859 && im.readUInt32BE(20) === 1208 && /\/TrimBox \[8\.504 8\.504 850\.394 1199\.054\]/.test(txt) && !/error|warning|repaired/i.test(log)); }
const got = []; p.on('download', d => got.push(d)); await p.click('#more'); await p.click('[data-get=all]'); ok('tres descargas', await until(() => got.length === 3, 40000));
for (const d of got) { await d.saveAs('x.png'); const f = fs.readFileSync('x.png'); const s = `${f.readUInt32BE(16)}x${f.readUInt32BE(20)}`; ok(`${d.suggestedFilename()} ${s}`, { a3: '3400x4808', post: '1080x1350', story: '1080x1920' }[d.suggestedFilename().match(/-(\w+)\.png/)?.[1]] === s); }
ok('botones activos al acabar', await until(() => p.isEnabled('#download')));
// En un móvil lento crear el PNG tarda más que lo que dura un aviso normal (4 s):
// el «Creando…» y el círculo del botón tienen que seguir ahí hasta el final.
const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
await p.evaluate(() => { window.__avisos = []; const t0 = performance.now(); new MutationObserver(() => window.__avisos.push([Math.round(performance.now() - t0), document.querySelector('#status').textContent, document.querySelector('#download').classList.contains('busy')])).observe(document.querySelector('#status'), { childList: true, characterData: true, subtree: true }); });
const slow = p.waitForEvent('download', { timeout: 120000 }); await p.click('#download'); await slow;
await until(async () => (await p.evaluate(() => window.__avisos.at(-1)?.[1])) === 'PNG descargado.', 20000);
const avisos = await p.evaluate(() => window.__avisos); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
const fin = avisos.findIndex(([, t]) => t === 'PNG descargado.'), durante = avisos.slice(0, fin);
ok(`aviso fijo mientras se crea (${avisos.at(fin)?.[0]} ms): ${avisos.map(([ms, t]) => `${ms}:${t || '∅'}`).join(' ')}`, fin > 0 && avisos[fin][0] > 4000 && durante.every(([, t, busy]) => t.startsWith('Creando') && busy));
ok('el círculo se va al acabar', await until(async () => !(await p.evaluate(() => document.querySelector('#download').classList.contains('busy')))));
const m = watch(await (await b.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true })).newPage()); await open(m, process.argv[2]); await m.tap('#more'); const r = await m.locator('#menu').boundingBox(); ok('menú cabe en móvil pequeño', r.x >= 0 && r.x + r.width <= 320 && r.y >= 0 && r.y + r.height <= 568); await m.screenshot({ path: 'menu-m.png' });
// iPhone con Compartir: el aviso explica cómo llevarlo a Fotos.
const ip = watch(await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, acceptDownloads: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' })).newPage());
await ip.addInitScript(() => { navigator.canShare = () => true; navigator.share = async () => {}; });
await open(ip, process.argv[2]); await ip.tap('[data-go=poster]');
await Promise.all([ip.waitForEvent('download', { timeout: 120000 }), ip.tap('#download')]);
ok('iPhone: tras descargar, explica cómo pasarlo a Fotos', await until(async () => /Fotos/.test(await ip.textContent('#status')), 20000));
await ip.waitForTimeout(5000);
ok('y el aviso sigue a los 5 s, para que dé tiempo a leerlo', /Fotos/.test(await ip.textContent('#status')));
await b.close();
