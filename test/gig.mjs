// «Nuevo concierto»: vacía lo del sitio y la fecha, deja banda y fotos, y se puede deshacer.
import { open, launch, ok, watch, ready, until, session } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const p = watch(await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage());
const shown = () => p.evaluate(() => !document.querySelector('#newGig').hidden);
const vals = () => p.evaluate(() => ['band', 'time', 'venue', 'place', 'extra'].map((k) => document.forms[0].elements[k].value).join('|'));

await open(p, url);
ok('sin datos del concierto no aparece', !(await shown()));
await p.fill('[name=band]', 'Los Perros');
await p.fill('[name=venue]', 'Sala Sol');
await p.fill('[name=place]', 'Calle Mayor 1');
await p.fill('[name=extra]', '10 €');
await p.fill('#timeInput', '2130'); await p.press('#timeInput', 'Tab');
await p.click('#dateButton'); await p.keyboard.press('Enter');
await p.setInputFiles('#photoInput', 'astro.png');
await p.setInputFiles('#logoInput', 'astro.png'); await ready(p);
ok('con datos aparece', await until(shown));
const before = await vals(), date = await p.textContent('#dateButton');

await p.click('#newGig'); await ready(p);
ok('vacía hora, sala, localización y algo más; la banda se queda', (await vals()) === 'Los Perros||||');
ok('vacía la fecha', await p.evaluate(() => document.querySelector('#dateButton').classList.contains('empty')));
ok('quita el logo de la sala', await p.evaluate(() => !document.querySelector('#logo img')));
ok('las fotos se quedan', await p.evaluate(() => document.querySelectorAll('#members li').length === 1));
ok('el botón se esconde', !(await shown()));
ok('se guarda vacío', await until(async () => { const s = await session(p); return s && !s.fields.venue && !s.fields.date && !s.logo && s.fields.band === 'Los Perros'; }));

await p.click('#undo button'); await ready(p);
ok('deshacer lo devuelve todo', (await vals()) === before && (await p.textContent('#dateButton')) === date);
ok('y el logo de la sala', await p.evaluate(() => !!document.querySelector('#logo img')));
await p.keyboard.press('Control+Shift+Z'); await ready(p);
ok('rehacer lo vacía otra vez', (await vals()) === 'Los Perros||||');
await p.keyboard.press('Control+Z'); await ready(p);

// Deshacer otra cosa no toca lo escrito después.
await p.click('#members .remove');
await p.fill('[name=venue]', 'Otra sala');
// Con Ctrl+Z fuera de los campos: el aviso dura 8 s y en GitHub puede irse antes.
await p.click('#s2'); await p.keyboard.press('Control+Z'); await ready(p);
ok('deshacer quitar una foto no borra lo escrito después', (await vals()).includes('Otra sala') && await p.evaluate(() => document.querySelectorAll('#members li').length === 1));

await p.click('#lang'); await ready(p);
ok('en inglés: «New gig»', (await p.textContent('#newGig')) === 'New gig');
await p.screenshot({ path: 'gig-pc.png' });

const m = watch(await (await b.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })).newPage());
await open(m, url);
await m.tap('[data-go=form]');
await m.fill('[name=venue]', 'Sala con un nombre bastante largo');
const h = await m.locator('#s1').boundingBox(), g = await m.locator('#newGig').boundingBox();
ok('320px: título y botón en la misma línea', g && Math.abs((h.y + h.height) - (g.y + g.height)) < 12 && g.x + g.width <= 320);
await m.screenshot({ path: 'gig-320.png' });
await b.close();
