import { open, launch, ok, watch, ready, pix, diff, session, until } from './lib.mjs'; import { posterBox } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const thumbs = (p) => p.$$eval('#members .thumb', (a) => a.map((i) => i.src.slice(-60)));
const ids = async (p) => (await session(p))?.members?.map((m) => m.id) || [];
const files = ['astro.png', 'l_color.png', 'l_negro_jpg.png', 'logo.png'];

const cx = await b.newContext({ viewport: { width: 1280, height: 860 } }); const p = watch(await cx.newPage());
await open(p, url);
await p.click('#poster canvas', { position: { x: 200, y: 400 } }).catch(() => {});
// sin fotos (ejemplo) no se ofrece cambiar de sitio
const c0 = await posterBox(p);
let demoSel = false;
for (let y = .3; y < .7 && !demoSel; y += .08) for (let x = .2; x < .8 && !demoSel; x += .12) { await p.mouse.click(c0.x + c0.width * x, c0.y + c0.height * y); demoSel = await p.isVisible('#tools'); }
ok('ejemplo: sin botón de cambiar de sitio', demoSel && await p.isHidden('[data-do=swap]'));
await p.keyboard.press('Escape');
await p.setInputFiles('#photoInput', files); await p.waitForSelector('#members li >> nth=3'); await p.waitForFunction(() => document.querySelectorAll('#members .check, #members .bad').length === 4, null, { timeout: 150000 }); await ready(p);
ok('números 1-4', (await p.$$eval('#members .num', (a) => a.map((n) => n.textContent))).join() === '1,2,3,4');
ok('aviso de orden visible', await p.isVisible('#order'));
await until(async () => (await ids(p)).length === 4);
const t0 = await thumbs(p), i0 = await ids(p);
// ratón: la primera fila abajo del todo
const g = await p.locator('#members .grip').first().boundingBox(); const last = await p.locator('#members li').nth(3).boundingBox();
const a = await pix(p);
await p.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await p.mouse.down();
for (let k = 1; k <= 10; k++) await p.mouse.move(g.x + g.width / 2, g.y + g.height / 2 + (last.y + last.height * .7 - g.y - g.height / 2) * k / 10);
ok('mientras arrastra, la fila sigue al ratón', await p.locator('#members li.dragging').count() === 1);
await p.mouse.up(); await ready(p);
let t1 = await thumbs(p);
ok('ratón: 1º pasa a 4º', t1.join() === [t0[1], t0[2], t0[3], t0[0]].join());
ok('el póster cambia', diff(a, await pix(p)) > .3);
ok('el orden se guarda', await until(async () => (await ids(p)).join() === [i0[1], i0[2], i0[3], i0[0]].join()));
ok('sin transformaciones colgando', await p.$$eval('#members li', (a) => a.every((l) => !l.style.transform && !l.classList.contains('dragging'))));
// teclado
await p.locator('#members .grip').nth(3).focus(); await p.keyboard.press('ArrowUp'); await ready(p);
t1 = await thumbs(p); ok('teclado: flecha arriba', t1.join() === [t0[1], t0[2], t0[0], t0[3]].join());
ok('el foco sigue en el asa movida', await p.evaluate(() => document.activeElement === document.querySelectorAll('#members .grip')[2]));
await p.keyboard.press('Home'); await ready(p); t1 = await thumbs(p); ok('teclado: inicio', t1[0] === t0[0]);
// recarga conserva el orden
const before = await thumbs(p); await until(async () => (await ids(p))[0] === i0[0]); await p.reload(); await p.waitForSelector('#members li >> nth=3'); await ready(p);
ok('recargar conserva el orden', (await thumbs(p)).join() === before.join());
// cambiar de sitio en el póster
const c = await posterBox(p);
const people = [];
for (let y = .15; y < .85; y += .04) for (let x = .08; x < .95; x += .05) {
  await p.mouse.move(c.x + c.width * x, c.y + c.height * y);
  if (await p.evaluate(() => document.querySelector('#stage').style.cursor === 'grab')) people.push([c.x + c.width * x, c.y + c.height * y]);
}
await p.mouse.click(...people[0]); const who = await p.evaluate(() => 0);
ok('seleccionado, botón visible', await p.isVisible('[data-do=swap]'));
// toca en otro sitio con alguien distinto: probamos puntos hasta que el orden cambie
const o0 = await thumbs(p); const before2 = await pix(p);
await p.click('[data-do=swap]'); ok('modo cambio: mensaje', await p.isVisible('#tools p.pick') && await p.isHidden('[data-do=bigger]'));
await p.keyboard.press('Escape'); ok('Escape cancela el cambio', await p.isHidden('#tools p.pick') && await p.isVisible('[data-do=bigger]'));
await p.click('[data-do=swap]');
const far = people.sort((u, v) => Math.hypot(v[0] - people[0][0], v[1] - people[0][1]) - Math.hypot(u[0] - people[0][0], u[1] - people[0][1]))[0];
await p.mouse.click(...far); await ready(p);
const o1 = await thumbs(p);
const changedIdx = o0.map((t, i) => t !== o1[i] ? i : -1).filter((i) => i >= 0);
ok(`póster: cambia a dos personas (${changedIdx})`, changedIdx.length === 2 && o0[changedIdx[0]] === o1[changedIdx[1]]);
ok('póster redibujado y sigue seleccionada', diff(before2, await pix(p)) > .3 && await p.isVisible('.frame') && await p.isHidden('#tools p.pick'));
// retoque se queda en el hueco
await p.click('[data-do=bigger]'); await ready(p); await p.keyboard.press('ArrowLeft'); await ready(p);
ok('retoque guardado', await until(async () => Object.values((await session(p))?.moves || {}).some((m) => Object.keys(m).length)));
await b.close().catch(() => {});

// móvil: arrastrar con el dedo y barra a 320 px
const b2 = await launch();
for (const w of [390, 320]) {
  const m = watch(await (await b2.newContext({ viewport: { width: w, height: w === 320 ? 568 : 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage());
  await open(m, url); await m.tap('[data-go=form]');
  await m.setInputFiles('#photoInput', files); await m.waitForFunction(() => document.querySelectorAll('#members .check, #members .bad').length === 4, null, { timeout: 150000 });
  await m.locator('#members').scrollIntoViewIfNeeded();
  const s0 = await thumbs(m); const cdp = await m.context().newCDPSession(m);
  const gg = await m.locator('#members .grip').nth(0).boundingBox(); const tgt = await m.locator('#members li').nth(2).boundingBox();
  const X = gg.x + gg.width / 2, Y = gg.y + gg.height / 2, Y2 = tgt.y + tgt.height * .7;
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  await touch('touchStart', [[X, Y]]); for (let k = 1; k <= 8; k++) await touch('touchMove', [[X, Y + (Y2 - Y) * k / 8]]); await touch('touchEnd', []);
  await m.waitForTimeout(300);
  const s1 = await thumbs(m); ok(`${w}px dedo: 1º pasa a 3º`, s1.join() === [s0[1], s0[2], s0[0], s0[3]].join());
  const over = await m.evaluate(() => [...document.querySelectorAll('#form *')].filter((e) => e.checkVisibility() && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className || e.tagName));
  ok(`${w}px: nada se sale del formulario ${over}`, over.length === 0);
  await m.screenshot({ path: `o-list-${w}.png` });
  // Tras el arrastre sintético Chrome se traga el clic de un toque inmediato: se reintenta.
  ok(`${w}px: vuelve al póster`, await until(async () => { await m.tap('[data-go=poster]'); return m.evaluate(() => document.body.dataset.view === 'poster'); }, 6000)); await ready(m);
  const cc = await posterBox(m);
  let sel = false;
  for (let y = .35; y < .75 && !sel; y += .06) for (let x = .2; x < .85 && !sel; x += .1) { await touch('touchStart', [[cc.x + cc.width * x, cc.y + cc.height * y]]); await touch('touchEnd', []); sel = await m.isVisible('#tools'); }
  const tb = await m.locator('#tools').boundingBox(); const st = await m.locator('#stage').boundingBox();
  ok(`${w}px: barra dentro del póster y en una línea`, sel && tb.height < 60 && tb.x >= st.x - 1 && tb.x + tb.width <= st.x + st.width + 1);
  await m.screenshot({ path: `o-tools-${w}.png` });
  await m.tap('[data-do=swap]'); await m.screenshot({ path: `o-pick-${w}.png` });
  { const pb = await m.locator('#tools').boundingBox(); ok(`${w}px: modo cambio cabe en una fila`, pb.width <= st.width + 1 && pb.height < 70); };
}
await b2.close();
