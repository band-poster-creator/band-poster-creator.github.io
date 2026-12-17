import { makeCanvas, luminance, smoothstep } from './canvas.js';
import { trim } from './photo.js';

// Prepara el logo de la banda para ponerlo sobre cualquier fondo.
// `mono`: es de un solo tono gris, blanco o negro y se puede entintar con el color del póster.
export function prepareLogo(src) {
  const k = Math.min(1, 1600 / Math.max(src.width, src.height));
  const c = makeCanvas(src.width * k, src.height * k);
  const { width: w, height: h } = c;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const dist = (i, q) => Math.max(Math.abs(d[i] - q[0]), Math.abs(d[i + 1] - q[1]), Math.abs(d[i + 2] - q[2])) / 255;

  const corners = [0, w - 1, (h - 1) * w, h * w - 1].map((p) => [...d.subarray(p * 4, p * 4 + 4)]);
  const bg = corners[0];
  const flat = corners.every((q) => q[3] > 240 && Math.max(...[0, 1, 2].map((n) => Math.abs(q[n] - bg[n]))) < 28);

  // ¿Toda la tinta es del mismo color?
  let far = 0;
  if (flat) for (let i = 0; i < d.length; i += 4) far = Math.max(far, dist(i, bg));
  const isInk = (i) => (flat ? dist(i, bg) > far * 0.6 : d[i + 3] > 200);
  const sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (isInk(i)) { for (let j = 0; j < 3; j++) sum[j] += d[i + j]; n++; }
  const ink = sum.map((v) => v / Math.max(1, n));
  // Los bordes suavizados son mezcla de fondo y tinta; lo que no encaje ahí es otro color.
  const base = flat ? bg : ink;
  const dir = [0, 1, 2].map((j) => ink[j] - base[j]);
  const len2 = dir.reduce((s, v) => s + v * v, 0) || 1;
  let off = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (!isInk(i)) continue;
    const t = Math.min(1, dir.reduce((s, v, j) => s + (d[i + j] - base[j]) * v, 0) / len2);
    if (dist(i, base.slice(0, 3).map((v, j) => v + dir[j] * t)) > 0.18) off++;
  }
  const single = n > 0 && off / n < 0.01;
  const l = luminance(...ink);
  const mono = single && Math.max(...ink) - Math.min(...ink) < 30 && (l < 0.4 || l > 0.75 || flat);

  if (flat && single) {
    // Una tinta sobre fondo liso: el fondo se va también dentro de las letras.
    for (let i = 0; i < d.length; i += 4) {
      d[i + 3] = 255 * smoothstep(0.1, 0.8, dist(i, bg) / Math.max(far, 0.01));
      for (let j = 0; j < 3; j++) d[i + j] = ink[j];
    }
  } else if (flat) {
    // Varios colores: solo se quita el fondo que toca los bordes.
    const seen = new Uint8Array(w * h);
    const stack = [];
    const visit = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const p = y * w + x;
      if (seen[p]) return;
      seen[p] = 1;
      if (dist(p * 4, bg) < 0.12) { d[p * 4 + 3] = 0; stack.push(p); }
    };
    for (let x = 0; x < w; x++) { visit(x, 0); visit(x, h - 1); }
    for (let y = 0; y < h; y++) { visit(0, y); visit(w - 1, y); }
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p / w) | 0;
      visit(x - 1, y); visit(x + 1, y); visit(x, y - 1); visit(x, y + 1);
    }
  }
  ctx.putImageData(img, 0, 0);
  return { canvas: trim(c) || src, mono: !!mono };
}

export function tinted(canvas, color) {
  const c = makeCanvas(canvas.width, canvas.height);
  const ctx = c.getContext('2d');
  ctx.drawImage(canvas, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}
