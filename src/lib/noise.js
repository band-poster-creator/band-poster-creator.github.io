import { makeCanvas, smoothstep } from './canvas.js';
import { makeRng } from './rng.js';

// Las texturas de la vista previa se guardan: al escribir, el póster se redibuja
// entero y la textura de esa variación es siempre la misma. Las grandes (descargas) no.
const saved = new Map();
const LIMIT = 24e6; // píxeles guardados como mucho, ~96 MB
let used = 0;
function remembered(rng, kind, args, make) {
  const key = `${rng.key}|${kind}|${args.join(',')}`;
  if (saved.has(key)) {
    const c = saved.get(key);
    saved.delete(key);
    saved.set(key, c); // la más reciente, al final
    return c;
  }
  // Azar propio, derivado solo de la semilla: el mismo dibujo a cualquier tamaño
  // (miniatura, vista previa y descarga) y sin gastar el del estilo.
  const c = make(makeRng(`${rng.key}|${kind}`));
  const px = c.width * c.height;
  if (px > 4e6) return c;
  saved.set(key, c);
  used += px;
  for (const [k, old] of saved) {
    if (used <= LIMIT) break;
    saved.delete(k);
    used -= old.width * old.height;
  }
  return c;
}

function valueNoise(rng) {
  const N = 256;
  const grid = new Float32Array(N * N).map(() => rng.next());
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const g = (a, b) => grid[(b & 255) * N + (a & 255)];
    const top = g(xi, yi) + (g(xi + 1, yi) - g(xi, yi)) * fx;
    const bot = g(xi, yi + 1) + (g(xi + 1, yi + 1) - g(xi, yi + 1)) * fx;
    return top + (bot - top) * fy;
  };
}

function texture(w, h, rgb, alphaAt) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(c.width, c.height);
  const d = img.data;
  for (let y = 0, i = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++, i += 4) {
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2];
      d[i + 3] = 255 * alphaAt(x, y);
    }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Manchas grandes y suaves, para ensuciar el papel.
export function stains(rng, w, h, rgb, strength, q = 1) {
  return remembered(rng, 'stains', [w, h, rgb, strength, q], (r) => {
    const n = valueNoise(r);
    return texture((w / 3) * q, (h / 3) * q, rgb, (px, py) => {
      const x = px / q, y = py / q;
      const v = n(x / 70, y / 70) * 0.55 + n(x / 25, y / 25) * 0.3 + n(x / 6, y / 6) * 0.15;
      return smoothstep(0.42, 0.85, v) * strength;
    });
  });
}

// Desconchones de tinta: se usa para borrar trozos de letras y bloques.
// q < 1 calcula menos puntos: para las miniaturas.
export function wear(rng, w, h, amount, q = 1) {
  return remembered(rng, 'wear', [w, h, amount, q], (r) => {
    const n = valueNoise(r);
    return texture(w * 1.5 * q, h * 1.5 * q, [0, 0, 0], (px, py) => {
      const x = px / q, y = py / q;
      const patch = n(x / 110, y / 110);
      const fine = n(x / 3.2, y / 3.2) * 0.6 + n(x / 9, y / 9) * 0.4;
      const cut = 0.9 - amount * (0.25 + patch * 0.75);
      return smoothstep(cut - 0.04, cut + 0.04, fine);
    });
  });
}

export function grain(rng, w, h, strength) {
  return remembered(rng, 'grain', [w, h, strength], (r) => texture(w, h, [0, 0, 0], () => {
    const v = r.next();
    return v * v * strength;
  }));
}
