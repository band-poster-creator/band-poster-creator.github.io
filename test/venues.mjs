// Salas ya usadas: se sugieren al escribir y su dirección se pone sola.
import { open, launch, ok, watch, ready, until, session } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const p = watch(await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage());
await open(p, url);
const venue = p.locator('[name=venue]'), place = p.locator('[name=place]');
await venue.fill('Sala El Sol'); await place.fill('Calle Jardines 3, Madrid'); await place.press('Tab');
await venue.fill('Gruta 77'); await place.fill('Cuclillo 6, Madrid'); await place.press('Tab');
const options = () => p.$$eval('#venueList option', (o) => o.map((x) => `${x.value}|${x.label}`));
ok('se sugieren las salas usadas, la última primero', JSON.stringify(await options()) === JSON.stringify(['Gruta 77|Cuclillo 6, Madrid', 'Sala El Sol|Calle Jardines 3, Madrid']));

await p.click('#newGig'); await ready(p);
ok('nuevo concierto vacía la sala', (await venue.inputValue()) === '' && (await place.inputValue()) === '');
await venue.fill('sala el sol');
ok('al elegir una sala, se pone su dirección', (await place.inputValue()) === 'Calle Jardines 3, Madrid');
ok('y llega al póster', await until(async () => (await session(p))?.fields?.place === 'Calle Jardines 3, Madrid'));

await place.fill('Otra calle 1'); await venue.fill('Gruta 77');
ok('lo escrito en la dirección no se pisa', (await place.inputValue()) === 'Otra calle 1');
await venue.fill('Bar Nuevo'); await place.fill(''); await venue.fill('Bar Nuevo2');
ok('una sala nueva no rellena nada', (await place.inputValue()) === '');

await p.reload(); await ready(p);
ok('se recuerdan al recargar', (await options()).includes('Gruta 77|Cuclillo 6, Madrid'));
await b.close();
