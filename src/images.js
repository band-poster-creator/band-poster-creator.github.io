import { t } from './i18n.js';
import { makeCanvas } from './lib/canvas.js';
import { trim } from './lib/photo.js';

const MAX = 2200;

export async function toCanvas(blob) {
  let img;
  try {
    img = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    // createImageBitmap no admite SVG: se carga como imagen normal.
    const url = URL.createObjectURL(blob);
    try {
      img = new Image();
      img.src = url;
      await img.decode();
      if (!img.width || !img.height) img.width = img.height = 800;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const vector = blob.type === 'image/svg+xml';
  const k = vector ? 1200 / Math.max(img.width, img.height) : Math.min(1, MAX / Math.max(img.width, img.height));
  const c = makeCanvas(img.width * k, img.height * k);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export const toBlob = (canvas, type = 'image/png', q) =>
  new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('No se pudo crear la imagen'))), type, q));

// El modelo se descarga una vez y corre aquí: las fotos no salen del navegador.
// Si falla la carga del código del recortador, el navegador recuerda el fallo
// y no lo vuelve a pedir hasta recargar la página.
export const brokenImport = (e) => /dynamically imported module|Importing a module script failed/i.test(String(e?.message));

export async function removeBg(canvas, onProgress) {
  const { removeBackground } = await import('@imgly/background-removal');
  const got = new Map();
  const result = await removeBackground(await toBlob(canvas), {
    progress: (key, now, total) => {
      if (!key.startsWith('fetch')) return onProgress(t('cut.cutting'));
      got.set(key, [now, total]);
      const sum = [...got.values()].reduce((a, [n, t]) => [a[0] + n, a[1] + t], [0, 0]);
      onProgress(t('cut.downloading', { n: Math.round((sum[0] / sum[1]) * 100) }));
    },
  });
  const cut = trim(await toCanvas(result));
  if (!cut || cut.width * cut.height < canvas.width * canvas.height * 0.01) throw new Error('No se ha encontrado a nadie en la foto');
  return cut;
}

// Siluetas de relleno para ver el póster antes de subir fotos.
export function placeholders() {
  const hair = [
    (c) => { c.ellipse(300, 235, 150, 165, 0, 0, 7); c.rect(152, 235, 296, 270); },
    (c) => { c.ellipse(300, 190, 118, 95, 0, 0, 7); },
    (c) => { for (let i = 0; i < 13; i++) { const a = Math.PI * (0.92 + i * 0.097); c.moveTo(300, 250); c.arc(300 + Math.cos(a) * 112, 235 + Math.sin(a) * 120, 58, 0, 7); } },
    (c) => { for (let i = -3; i <= 3; i++) { c.moveTo(300 + i * 34 - 32, 225); c.lineTo(300 + i * 44, 75 + Math.abs(i) * 24); c.lineTo(300 + i * 34 + 32, 225); } },
  ];
  return hair.map((drawHair, i) => {
    const c = makeCanvas(600, 760);
    const x = c.getContext('2d');
    const fill = (from, to, path, x0 = 170, x1 = 430) => {
      const g = x.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, from);
      g.addColorStop(1, to);
      x.fillStyle = g;
      x.beginPath();
      path(x);
      x.fill();
    };
    if (i !== 1) fill('#3a3a3a', '#0c0c0c', drawHair);
    fill('#8d8d8d', '#1c1c1c', (p) => { p.moveTo(30, 760); p.bezierCurveTo(40, 560, 110, 515, 240, 490); p.lineTo(360, 490); p.bezierCurveTo(490, 515, 560, 560, 570, 760); }, 30, 570);
    fill('#b5b5b5', '#4b4b4b', (p) => { p.moveTo(245, 380); p.lineTo(238, 500); p.quadraticCurveTo(300, 570, 362, 500); p.lineTo(355, 380); });
    fill('#f5f5f5', '#757575', (p) => { p.ellipse(300, 285, 104, 138, 0, 0, 7); });
    if (i === 1) fill('#3a3a3a', '#0c0c0c', (p) => { p.ellipse(300, 205, 112, 78, 0, Math.PI, 0); p.rect(186, 196, 235, 20); });
    else if (i !== 2) fill('#3a3a3a', '#0c0c0c', (p) => { p.ellipse(300, 195, 104, 58, 0, Math.PI, 0); });
    fill('#161616', '#050505', (p) => { p.roundRect(212, 258, 78, 46, 16); p.roundRect(310, 258, 78, 46, 16); p.rect(285, 268, 30, 8); });
    fill('#555555', '#333333', (p) => { p.ellipse(300, 368, 34, 7, 0, 0, 7); });
    return { id: `demo${i}`, src: trim(c), cut: true, zoom: 1 };
  });
}
