// Teclado del formulario: Intro pasa al campo siguiente y avisa cerca del límite de letras.
import { open, launch, ok, watch } from './lib.mjs';
const b = await launch(); const url = process.argv[2];
const p = watch(await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage());
const focused = () => p.evaluate(() => document.activeElement?.name || document.activeElement?.id || '');
await open(p, url); await p.tap('[data-go=form]');

await p.focus('[name=band]'); await p.keyboard.type('Los Perros'); await p.keyboard.press('Enter');
ok('Intro en la banda pasa a la hora', (await focused()) === 'time');
await p.keyboard.type('2130'); await p.keyboard.press('Enter');
ok('Intro en la hora la guarda y pasa a la sala', (await focused()) === 'venue' && (await p.inputValue('#timeInput')) === '21:30');
for (const next of ['place', 'extra', 'qr']) { await p.keyboard.press('Enter'); ok(`Intro pasa a ${next}`, (await focused()) === next); }
await p.keyboard.press('Enter');
ok('Intro en el último campo cierra el teclado', (await p.evaluate(() => document.activeElement === document.body)));
ok('el formulario no se envía', await p.evaluate(() => location.search === ''));
ok('teclas del móvil marcadas', await p.evaluate(() => document.querySelector('[name=band]').enterKeyHint === 'next' && document.querySelector('[name=qr]').enterKeyHint === 'done'));

const count = () => p.evaluate(() => { const c = document.querySelector('[name=venue] + .count'); return c.hidden ? '' : c.textContent + (c.classList.contains('full') ? '!' : ''); });
await p.fill('[name=venue]', 'Sala'); await p.focus('[name=venue]');
ok('lejos del límite no hay contador', (await count()) === '');
await p.fill('[name=venue]', 'x'.repeat(45));
ok('a 5 del límite sale el contador', (await count()) === '45/50');
await p.fill('[name=venue]', 'x'.repeat(50));
ok('en el límite se marca', (await count()) === '50/50!');
await p.focus('[name=place]');
ok('al salir del campo se esconde', (await count()) === '');
await b.close();
