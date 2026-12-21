// QR del póster: se lee con un lector de verdad en todos los estilos, con y sin logo de la sala.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { open, launch, ok, watch, ready } from './lib.mjs';
const jsQR = createRequire(import.meta.url)('jsqr');
const b = await launch(); const url = process.argv[2];
const p = watch(await (await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })).newPage());
const LINK = 'https://entradas.example.com/senorita-trueno-el-sol?fecha=2027-03-01';

// Lee un QR de una imagen (dataURL) con jsQR.
const scan = async (src) => {
  const { w, h, data } = await p.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let s = ''; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode(...d.subarray(i, i + 32768));
    return { w: c.width, h: c.height, data: btoa(s) };
  }, src);
  return jsQR(new Uint8ClampedArray(Buffer.from(data, 'base64')), w, h)?.data;
};
// Lo que se descarga: es lo que se imprime o se sube.
const read = async () => {
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#download')]);
  await d.saveAs('qr.png');
  return scan(`data:image/png;base64,${fs.readFileSync('qr.png').toString('base64')}`);
};

await open(p, url);
await p.fill('[name=band]', 'Señorita Trueno'); await p.fill('[name=venue]', 'Sala El Sol'); await p.fill('[name=place]', 'Jardines 3');
await p.setInputFiles('#photoInput', ['astro.png', 'astro.png', 'astro.png']); await ready(p);
await p.click('#format >> text="Post"'); await ready(p);
ok('sin enlace no hay QR', !(await read()));
await p.fill('[name=qr]', LINK); await ready(p);
await p.click('#format >> text="Story"'); await ready(p);
const styles = await p.$$eval('#style button', (a) => a.map((x) => x.textContent));
for (const pass of ['solo', 'con logo']) {
  if (pass === 'con logo') { await p.setInputFiles('#logoInput', 'l_color.png'); await ready(p); }
  const bad = [];
  for (const s of styles) {
    await p.click(`#style >> text="${s}"`); await ready(p);
    if ((await read()) !== LINK) bad.push(s);
  }
  ok(`QR ${pass}: se lee en la story de todos los estilos${bad.length ? ` (falla en ${bad})` : ''}`, !bad.length);
}
for (const f of ['Post', 'A3']) {
  await p.click(`#format >> text="${f}"`); await ready(p);
  ok(`QR en ${f}`, (await read()) === LINK);
}
// Un enlace largo de entradas: más módulos y más pequeños. Minimal con logo es el hueco más justo.
const LONG = 'https://www.entradas-ejemplo.com/es/eventos/musica/conciertos/senorita-trueno-gira-2027/madrid-sala-el-sol?utm_source=cartel&utm_medium=qr&sesion=1';
await p.fill('[name=qr]', LONG); await p.click('#style >> text="Minimal"'); await p.click('#format >> text="Story"'); await ready(p);
ok(`enlace largo (${LONG.length}) en la story de Minimal con logo`, (await read()) === LONG);
await p.fill('[name=qr]', 'entradas.example.com/los-perros'); await ready(p);
ok('sin https:// se lo añade, para que el móvil lo abra como web', (await read()) === 'https://entradas.example.com/los-perros');
await p.fill('[name=qr]', '12.50'); await ready(p);
ok('lo que no es una web se queda tal cual', (await read()) === '12.50');
await p.click('#newGig'); await ready(p);
ok('«Nuevo concierto» vacía el enlace', (await p.inputValue('[name=qr]')) === '' && !(await read()));
await p.click('#lang');
ok('en inglés: «Link for the QR code»', (await p.textContent('label:has([name=qr]) span')) === 'Link for the QR code');
await b.close();
