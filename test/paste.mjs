// En el ordenador: pegar una imagen la añade como foto y soltarla en un logo la pone de logo.
import { open, launch, ok, watch, ready, until } from './lib.mjs';
import fs from 'fs';
const b = await launch(); const url = process.argv[2];
const p = watch(await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage());
await open(p, url);
const png = fs.readFileSync('astro.png').toString('base64'), logo = fs.readFileSync('l_color.png').toString('base64');
ok('se ve la pista de arrastrar y pegar', await p.isVisible('.desk'));
// Un texto pegado en un campo sigue siendo texto.
await p.click('[name=band]');
await p.evaluate(() => { const d = new DataTransfer(); d.setData('text/plain', 'Los Pegados'); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
ok('pegar texto no añade fotos', (await p.$$('#members li')).length === 0);
const file = (b64, name) => `(() => { const bin = atob('${b64}'), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); const d = new DataTransfer(); d.items.add(new File([a], '${name}', { type: 'image/png' })); return d; })()`;
await p.evaluate(`document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: ${file(png, 'copiada.png')}, bubbles: true, cancelable: true }))`);
ok('pegar una imagen la añade como foto', await until(async () => (await p.$$('#members li')).length === 1));
await p.evaluate(`document.querySelector('#logo').dispatchEvent(new DragEvent('drop', { dataTransfer: ${file(logo, 'sala.png')}, bubbles: true, cancelable: true }))`);
ok('soltar en «De la sala» pone el logo', await until(async () => !(await p.isHidden('#logoRemove'))) && (await p.$$('#members li')).length === 1);
await ready(p);
// Una foto HEIC que el navegador no abre: aviso que explica qué hacer.
const n0 = (await p.$$('#members li')).length;
await p.setInputFiles('#photoInput', { name: 'IMG_0042.HEIC', mimeType: 'image/heic', buffer: Buffer.from('no es una imagen') });
ok('HEIC: aviso con qué hacer y sin añadir a nadie', await until(async () => /HEIC.*IMG_0042\.HEIC/.test(await p.textContent('#status'))) && (await p.$$('#members li')).length === n0);
const m = watch(await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage());
await open(m, url); await m.tap('[data-go=form]');
ok('en el móvil no sale la pista', !(await m.isVisible('.desk')));
await b.close();
