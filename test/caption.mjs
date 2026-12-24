// «Copiar texto para redes»: el texto de la publicación, solo con los datos puestos.
import { open, launch, ok, watch, until } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, permissions: ['clipboard-read', 'clipboard-write'] });
const p = watch(await ctx.newPage());
const copy = async () => { await p.click('#more'); await p.click('[data-get=text]'); await p.waitForTimeout(300); return p.evaluate(() => navigator.clipboard.readText()); };
const said = () => p.textContent('#status');
await open(p, url);
await p.evaluate(() => navigator.clipboard.writeText('nada'));

await copy();
ok('sin datos avisa y no copia', /datos del concierto/.test(await said()) && (await p.evaluate(() => navigator.clipboard.readText())) === 'nada');

await p.fill('[name=band]', 'Los Perros');
await p.fill('[name=venue]', 'Sala El Sol');
await p.fill('[name=place]', 'Calle Mayor 1, Madrid');
await p.fill('[name=extra]', '10 €');
await p.fill('[name=qr]', 'entradas.example.com/perros');
await p.fill('#timeInput', '2130'); await p.press('#timeInput', 'Tab');
await p.click('#dateButton'); await p.keyboard.press('Enter');
const day = await p.evaluate(() => { const d = new Date(); return new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' }).format(d); });
const text = await copy();
console.log(text.replace(/\n/g, ' | '));
ok('copia el texto completo', text === `🎸 Los Perros en directo\n📅 ${day[0].toUpperCase() + day.slice(1)} · 21:30\n📍 Sala El Sol · Calle Mayor 1, Madrid\n🎟️ 10 €\nhttps://entradas.example.com/perros`);
ok('lo dice', /copiado/.test(await said()));

await p.fill('[name=place]', ''); await p.fill('[name=extra]', ''); await p.fill('[name=qr]', '');
ok('sin localización, extra ni enlace, solo tres líneas', (await copy()).split('\n').length === 3);

await p.click('#lang'); await p.waitForTimeout(200);
ok('en inglés', /^🎸 Los Perros live\n📅 \w+day, /.test(await copy()));
await b.close();
