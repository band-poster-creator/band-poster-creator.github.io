// Idioma: inglés si el navegador está en inglés, botón para cambiar y se recuerda.
import { open, launch, ok, watch, ready, pix, diff, until } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const txt = (p, sel) => p.$eval(sel, (e) => e.textContent.trim());

const p = watch(await (await b.newContext({ viewport: { width: 1280, height: 860 }, locale: 'en-US' })).newPage());
await open(p, url);
ok('navegador en inglés: página en inglés', (await p.evaluate(() => document.documentElement.lang)) === 'en' && (await txt(p, '#s1')) === 'Gig' && (await txt(p, '#download')) === 'Download');
ok('el botón ofrece español', (await txt(p, '#lang')) === 'ES');
// Rótulos del selector de hora y su aviso, también en inglés y al cambiar de idioma.
const clock = () => p.$$eval('#timePanel .clockLabel', (a) => a.map((e) => e.textContent).join());
ok(`selector de hora en inglés (${await clock()})`, (await clock()) === 'Hour,Minutes');
await p.fill('#timeInput', 'mañana'); await p.keyboard.press('Enter');
ok('aviso de hora en inglés', /not a time/.test(await txt(p, '#timeError')));
await p.click('#lang'); await ready(p);
ok('al cambiar a español: Hora, Minutos y el aviso', (await clock()) === 'Hora,Minutos' && /No es una hora/.test(await txt(p, '#timeError')));
await p.fill('#timeInput', ''); await p.keyboard.press('Enter');
await p.click('#lang'); await ready(p);
ok('fecha sin elegir: «Choose»', (await txt(p, '#dateButton')) === 'Choose');
ok('aviso de ejemplo en inglés', (await txt(p, '#sample span')) === 'This is an example');
ok('estilo traducido', (await txt(p, '#style [data-value=psych]')) === 'Psychedelic');
await p.screenshot({ path: 'lang-en.png' });
await p.fill('[name=band]', 'Los Prueba'); await p.click('#dateButton'); await p.click('#datePanel tbody button >> nth=10');
ok('calendario en inglés', /^[A-Z][a-z]+ \d{4}$/.test(await txt(p, '#calTitle').catch(() => 'x')) || /[A-Za-z]{3}/.test(await txt(p, '#dateButton')));
await ready(p);
const en = await pix(p);
await p.click('#lang'); await ready(p);
ok('al pulsar, todo en español', (await p.evaluate(() => document.documentElement.lang)) === 'es' && (await txt(p, '#s1')) === 'Concierto' && (await txt(p, '#download')) === 'Descargar' && (await txt(p, '#lang')) === 'EN');
ok('la fecha del póster cambia de idioma', diff(en, await pix(p)) > .05);
ok('el estilo vuelve a «Psicodelia»', (await txt(p, '#style [data-value=psych]')) === 'Psicodelia');
await p.reload(); await ready(p);
ok('recargar recuerda el español', (await txt(p, '#s1')) === 'Concierto');
await p.click('#lang'); await ready(p);
ok('y se puede volver al inglés', (await txt(p, '#s1')) === 'Gig');
await p.screenshot({ path: 'lang-en-filled.png' });

const m = watch(await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'es-ES' })).newPage());
await open(m, url); await m.tap('[data-go=form]');
ok('móvil en español: el botón dice «EN»', (await txt(m, '#lang')) === 'EN' && await m.isVisible('#lang'));
const lb = await m.locator('#lang').boundingBox(), hb = await m.locator('h1').boundingBox();
ok('el botón cabe junto al título', lb.x + lb.width <= 390 && lb.y < hb.y + hb.height);
await m.screenshot({ path: 'lang-movil.png' });
await b.close();
