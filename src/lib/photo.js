import { makeCanvas, luminance } from './canvas.js';

// Recorta los márgenes transparentes.
export function trim(canvas) {
  const { width: w, height: h } = canvas;
  const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3] > 40) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return null;
  const out = makeCanvas(x1 - x0 + 1, y1 - y0 + 1);
  out.getContext('2d').drawImage(canvas, -x0, -y0);
  out.offset = [x0, y0]; // dónde estaba en la imagen de partida
  return out;
}

// Negro y blanco reales de la foto, para igualar fotos hechas con luces distintas.
const levelsCache = new WeakMap();
function levels(src) {
  if (levelsCache.has(src)) return levelsCache.get(src);
  const c = makeCanvas(120, 120);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, 120, 120);
  const d = ctx.getImageData(0, 0, 120, 120).data;
  const ls = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) ls.push(luminance(d[i], d[i + 1], d[i + 2]));
  ls.sort((a, b) => a - b);
  const q = (p) => ls[Math.floor((ls.length - 1) * p)] ?? p;
  const lo = q(0.03), hi = Math.max(q(0.97), lo + 0.15);
  const mid = Math.min(0.75, Math.max(0.25, (q(0.5) - lo) / (hi - lo)));
  // Gamma que lleva el tono medio cerca de 0.5 sin pasarse.
  const gamma = 1 + (Math.log(0.5) / Math.log(mid) - 1) * 0.6;
  const out = { lo, hi, gamma };
  levelsCache.set(src, out);
  return out;
}

// Redibuja `src` (o su zona `crop`) a wpx × hpx y pasa cada píxel por `shade`.
// shade(l, x, y, rgb) recibe la luminosidad igualada 0..1 y devuelve [r, g, b].
export function treat(src, crop, wpx, hpx, shade) {
  const c = makeCanvas(wpx, hpx);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const { lo, hi, gamma } = levels(src);
  const rgb = [0, 0, 0];
  for (let y = 0, i = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++, i += 4) {
      if (!d[i + 3]) continue;
      rgb[0] = d[i]; rgb[1] = d[i + 1]; rgb[2] = d[i + 2];
      const raw = (luminance(rgb[0], rgb[1], rgb[2]) - lo) / (hi - lo);
      const out = shade(Math.pow(raw < 0 ? 0 : raw > 1 ? 1 : raw, gamma), x, y, rgb);
      d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2];
    }
  ctx.putImageData(img, 0, 0);
  return c;
}

export const fullCrop = (src) => ({ x: 0, y: 0, w: src.width, h: src.height });

// Encuadre que llena una proporción, tirando hacia arriba, que es donde está la cara.
export function coverCrop(src, ratio) {
  const sr = src.width / src.height;
  if (sr > ratio) {
    const w = src.height * ratio;
    return { x: (src.width - w) / 2, y: 0, w, h: src.height };
  }
  const h = src.width / ratio;
  return { x: 0, y: (src.height - h) * 0.2, w: src.width, h };
}

// Qué placa necesita un logo para verse: la de su propio fondo si es opaco,
// o clara u oscura según el tono del dibujo si es transparente.
export function logoPlate(logo) {
  const c = makeCanvas(40, 40);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(logo, 0, 0, 40, 40);
  const d = ctx.getImageData(0, 0, 40, 40).data;
  const corners = [0, 39, 39 * 40, 1599].map((p) => d.subarray(p * 4, p * 4 + 4));
  if (corners.every((p) => p[3] > 240)) {
    const avg = [0, 1, 2].map((k) => Math.round(corners.reduce((s, p) => s + p[k], 0) / 4));
    return `rgb(${avg})`;
  }
  let sum = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { sum += luminance(d[i], d[i + 1], d[i + 2]); n++; }
  return n && sum / n > 0.62 ? '#161616' : '#ffffff';
}
