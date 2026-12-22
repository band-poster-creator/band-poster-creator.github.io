// Quién va delante en un grupo y cambiar de sitio en un mosaico.
import { open, launch, ok, watch, ready, pix, diff, session, until, posterBox } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const thumbs = (p) => p.$$eval('#members .thumb', (a) => a.map((i) => i.src.slice(-60)));
const files = ['astro.png', 'l_color.png', 'l_negro_jpg.png', 'logo.png'];
const shown = (p, k) => p.$eval(`[data-do=${k}]`, (x) => !x.hidden && !!x.offsetParent);
const off = (p, k) => p.$eval(`[data-do=${k}]`, (x) => x.disabled);
const layers = async (p) => Object.values((await session(p))?.moves || {}).flatMap((m) => Object.values(m)).map((m) => m.layer).filter((l) => l !== undefined);

// Puntos del póster donde hay alguien (el cursor cambia a «grab»).
async function people(p) {
  const c = await posterBox(p), found = [];
  for (let y = .12; y < .85; y += .04) for (let x = .06; x < .96; x += .05) {
    await p.mouse.move(c.x + c.width * x, c.y + c.height * y);
    if (await p.evaluate(() => document.querySelector('#stage').style.cursor === 'grab')) found.push([c.x + c.width * x, c.y + c.height * y]);
  }
  return found;
}

const p = watch(await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage());
await open(p, url);
await p.click('#style >> text=Metal'); await ready(p);
await p.setInputFiles('#photoInput', files); await p.waitForSelector('#members li >> nth=3');
await p.waitForFunction(() => document.querySelectorAll('#members .check, #members .bad').length === 4, null, { timeout: 150000 }); await ready(p);
ok('números 1-4 y sin asa de arrastrar', (await p.$$eval('#members .num', (a) => a.map((n) => n.textContent))).join() === '1,2,3,4' && (await p.$$('#members .grip')).length === 0);

// Grupo: delante y detrás.
let spots = await people(p);
ok(`grupo: hay a quien seleccionar (${spots.length} puntos)`, spots.length > 3);
await p.mouse.click(...spots[Math.floor(spots.length / 2)]);
ok('grupo: «Delante» y «Detrás» visibles, sin «Cambiar de sitio»', await shown(p, 'front') && await shown(p, 'back') && !(await shown(p, 'swap')));
const a = await pix(p);
if (await off(p, 'back')) { await p.click('[data-do=front]'); await ready(p); }
const b0 = await pix(p);
await p.click('[data-do=back]'); await ready(p);
ok('«Detrás»: cambia el póster y ya no se puede más atrás', diff(b0, await pix(p)) > .05 && await off(p, 'back') && !(await off(p, 'front')));
ok('«Detrás» se guarda', await until(async () => (await layers(p)).some((l) => l < 0)));
await p.click('[data-do=front]'); await ready(p);
ok('«Delante»: ya no se puede más delante', await off(p, 'front') && !(await off(p, 'back')));
const f1 = await pix(p);
ok('sigue seleccionada tras redibujar', await p.isVisible('.frame'));
await p.keyboard.press('Control+z'); await ready(p);
ok('Ctrl+Z deshace «Delante»', diff(f1, await pix(p)) > .05 && await off(p, 'back'));
await p.keyboard.press('Control+Shift+z'); await ready(p);
ok('Ctrl+Mayús+Z lo rehace', diff(f1, await pix(p)) < .01);
// Atajos de teclado: Av Pág / Re Pág y + / −.
const fh = async () => (await p.locator('.frame').boundingBox()).height;
await p.keyboard.press('PageDown'); await ready(p);
ok('Av Pág la pone detrás', await off(p, 'back') && !(await off(p, 'front')));
await p.keyboard.press('PageUp'); await ready(p);
ok('Re Pág la vuelve a poner delante', await off(p, 'front') && diff(f1, await pix(p)) < .01);
const h0 = await fh(); await p.keyboard.press('+'); await ready(p); const h1 = await fh();
await p.keyboard.press('-'); await ready(p);
ok(`+ agranda (×${(h1 / h0).toFixed(2)}) y − lo deja como estaba`, h1 > h0 * 1.03 && Math.abs(await fh() - h0) < 1.5);
// Espejo: botón y tecla M; dos veces lo deja igual; Ctrl+Z lo deshace; se guarda.
const m0 = await pix(p);
await p.click('[data-do=flip]'); await ready(p);
const m1 = await pix(p);
ok('«Dar la vuelta» cambia el póster', diff(m0, m1) > .01);
ok('el espejo se guarda', await until(async () => Object.values((await session(p))?.moves || {}).flatMap((m) => Object.values(m)).some((m) => m.flip)));
// Los retoques seguidos (menos de 1,2 s) de la misma persona son un solo paso de deshacer.
await p.waitForTimeout(1300);
await p.keyboard.press('m'); await ready(p);
ok('M otra vez lo deja como estaba', diff(m0, await pix(p)) < .01);
await p.keyboard.press('Control+z'); await ready(p);
ok('Ctrl+Z vuelve al espejo', diff(m1, await pix(p)) < .01);
await p.keyboard.press('Control+z'); await ready(p);
ok('otro Ctrl+Z lo quita', diff(m0, await pix(p)) < .01);
// Mover a alguien no le quita su capa.
await p.keyboard.press('ArrowLeft'); await ready(p);
ok('mover no cambia quién va delante', await off(p, 'front'));
await until(async () => (await layers(p)).some((l) => l > 0));
// Lo último se guarda a los 400 ms; recargar antes lo perdería (el navegador corta el guardado).
await p.waitForTimeout(700);
const keep = await pix(p);
await p.reload(); await ready(p);
ok('recargar conserva quién va delante', diff(keep, await pix(p)) < .01);
await p.click('[data-do=reset]').catch(() => {});

// Mosaico: cambiar de sitio.
await p.keyboard.press('Escape');
await p.click('#style >> text=Minimal'); await ready(p);
spots = await people(p);
await p.mouse.click(...spots[0]);
ok('mosaico: «Cambiar de sitio» visible, sin «Delante» ni «Detrás»', await shown(p, 'swap') && !(await shown(p, 'front')) && !(await shown(p, 'back')));
const o0 = await thumbs(p), before = await pix(p);
await p.click('[data-do=swap]'); ok('modo cambio: mensaje', await p.isVisible('#tools p.pick') && await p.isHidden('[data-do=bigger]'));
await p.keyboard.press('Escape'); ok('Escape cancela el cambio', await p.isHidden('#tools p.pick') && await p.isVisible('[data-do=bigger]'));
await p.click('[data-do=swap]');
const far = [...spots].sort((u, v) => Math.hypot(v[0] - spots[0][0], v[1] - spots[0][1]) - Math.hypot(u[0] - spots[0][0], u[1] - spots[0][1]))[0];
await p.mouse.click(...far); await ready(p);
const o1 = await thumbs(p);
const moved = o0.map((t, i) => (t !== o1[i] ? i : -1)).filter((i) => i >= 0);
ok(`mosaico: cambia a dos personas (${moved})`, moved.length === 2 && o0[moved[0]] === o1[moved[1]]);
ok('póster redibujado y sigue seleccionada', diff(before, await pix(p)) > .3 && await p.isVisible('.frame') && await p.isHidden('#tools p.pick'));
await b.close().catch(() => {});

// Móvil: la barra cabe en una línea en grupo y en mosaico.
const b2 = await launch();
for (const w of [390, 320]) {
  const m = watch(await (await b2.newContext({ viewport: { width: w, height: w === 320 ? 568 : 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage());
  await open(m, url); await m.tap('[data-go=form]');
  await m.setInputFiles('#photoInput', files); await m.waitForFunction(() => document.querySelectorAll('#members .check, #members .bad').length === 4, null, { timeout: 150000 });
  const over = await m.evaluate(() => [...document.querySelectorAll('#form *')].filter((e) => e.checkVisibility() && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className || e.tagName));
  ok(`${w}px: nada se sale del formulario ${over}`, over.length === 0);
  await m.screenshot({ path: `o-list-${w}.png` });
  await m.tap('[data-go=poster]'); await ready(m);
  const cdp = await m.context().newCDPSession(m);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  for (const st of ['Metal', 'Minimal']) {
    await m.tap(`#style >> text=${st}`); await ready(m);
    const cc = await posterBox(m), st0 = await m.locator('#stage').boundingBox();
    let sel = false;
    for (let y = .3; y < .75 && !sel; y += .06) for (let x = .2; x < .85 && !sel; x += .1) { await touch('touchStart', [[cc.x + cc.width * x, cc.y + cc.height * y]]); await touch('touchEnd', []); sel = await m.isVisible('#tools'); }
    const tb = await m.locator('#tools').boundingBox();
    ok(`${w}px ${st}: barra dentro del póster y en una línea`, sel && tb.height < 60 && tb.x >= st0.x - 1 && tb.x + tb.width <= st0.x + st0.width + 1);
    await m.screenshot({ path: `o-tools-${w}-${st}.png` });
    if (st === 'Minimal') {
      await m.tap('[data-do=swap]');
      const pb = await m.locator('#tools').boundingBox();
      ok(`${w}px: modo cambio cabe en una fila`, pb.width <= st0.width + 1 && pb.height < 70);
      await m.tap('[data-do=cancel]');
    }
  }
}
await b2.close();
