import { makeCanvas } from './canvas.js';

const GRID = 220;

function area(p) {
  let a = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1];
  return a / 2;
}

function simplifyOpen(p, tol) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
  let far = 0, idx = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / len;
    if (d > far) { far = d; idx = i; }
  }
  if (far <= tol) return [a, b];
  return [...simplifyOpen(p.slice(0, idx + 1), tol).slice(0, -1), ...simplifyOpen(p.slice(idx), tol)];
}

function simplifyLoop(p, tol) {
  let far = 0, idx = 0;
  p.forEach((q, i) => {
    const d = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]);
    if (d > far) { far = d; idx = i; }
  });
  return [...simplifyOpen(p.slice(0, idx + 1), tol).slice(0, -1), ...simplifyOpen([...p.slice(idx), p[0]], tol).slice(0, -1)];
}

// Distancia al cuadrado de cada punto al píxel opaco más cercano, exacta
// (Felzenszwalb y Huttenlocher): una pasada por columnas y otra por filas.
function distances(m, W, H) {
  const BIG = 1e10;
  const d = new Float64Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = m[i] ? 0 : BIG;
  const n = Math.max(W, H);
  const f = new Float64Array(n), out = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const pass = (len) => {
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < len; q++) {
      let s;
      while ((s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])) <= z[k]) k--;
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1] < q) k++;
      out[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
  };
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) f[y] = d[y * W + x];
    pass(H);
    for (let y = 0; y < H; y++) d[y * W + x] = out[y];
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) f[x] = d[y * W + x];
    pass(W);
    for (let x = 0; x < W; x++) d[y * W + x] = out[x];
  }
  return d;
}

// Los contornos ya calculados, por foto: al redibujar (escribir, cambiar de
// variación) casi siempre se piden los mismos.
const done = new WeakMap();

// Contorno exterior de un recorte, separado `margin` de la figura.
// Devuelve polígonos en las mismas unidades que w × h: quedan nítidos a cualquier tamaño.
export function outline(src, w, h, margin, tolerance, minArea = 0.02) {
  const key = `${Math.round(w * 10)}|${Math.round(h * 10)}|${margin}|${tolerance}|${minArea}`;
  if (!done.has(src)) done.set(src, new Map());
  const mine = done.get(src);
  if (mine.has(key)) return mine.get(key);
  if (mine.size > 60) mine.clear();
  const loops = trace(src, w, h, margin, tolerance, minArea);
  mine.set(key, loops);
  return loops;
}

// Campo de distancias de una figura a un tamaño. Con margen de sobra (80 unidades)
// para que todos los halos de la figura compartan el mismo.
const fields = new WeakMap();
function field(src, gw, gh, pad) {
  if (!fields.has(src)) fields.set(src, new Map());
  const mine = fields.get(src);
  const key = `${gw}|${gh}|${pad}`;
  if (mine.has(key)) return mine.get(key);
  const c = makeCanvas(gw, gh);
  const cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(src, 0, 0, gw, gh);
  const a = cx.getImageData(0, 0, gw, gh).data;
  const W = gw + pad * 2, H = gh + pad * 2;
  const m = new Uint8Array(W * H);
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) if (a[(y * gw + x) * 4 + 3] > 110) m[(y + pad) * W + x + pad] = 1;
  if (mine.size > 12) mine.clear();
  const out = { W, H, dist: distances(m, W, H) };
  mine.set(key, out);
  return out;
}

function trace(src, w, h, margin, tolerance, minArea) {
  const cell = h / GRID;
  const r = Math.max(1, margin / cell);
  const pad = Math.ceil(Math.max(r, 80 / cell)) + 2;
  const gw = Math.max(1, Math.round(w / cell)), gh = GRID;
  const { W, H, dist } = field(src, gw, gh, pad);
  // Engordar la figura `r` celdas: todo lo que queda a esa distancia o menos.
  const m = new Uint8Array(W * H);
  for (let i = 0; i < m.length; i++) m[i] = dist[i] <= r * r ? 1 : 0;

  // Aristas entre dentro y fuera, encadenadas en bucles.
  const edges = new Map();
  const V = W + 1;
  const add = (x1, y1, x2, y2) => {
    const k = y1 * V + x1;
    if (!edges.has(k)) edges.set(k, []);
    edges.get(k).push(y2 * V + x2);
  };
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      if (!m[y * W + x]) continue;
      if (!m[(y - 1) * W + x]) add(x, y, x + 1, y);
      if (!m[y * W + x + 1]) add(x + 1, y, x + 1, y + 1);
      if (!m[(y + 1) * W + x]) add(x + 1, y + 1, x, y + 1);
      if (!m[y * W + x - 1]) add(x, y + 1, x, y);
    }
  const loops = [];
  for (const start of edges.keys()) {
    while (edges.get(start).length) {
      const loop = [];
      let k = start;
      do {
        loop.push([k % V, Math.floor(k / V)]);
        k = edges.get(k).pop();
      } while (k !== start && k !== undefined);
      loops.push(loop);
    }
  }
  const outer = loops.map((l) => [area(l), l]).filter(([s]) => s > 0);
  const biggest = Math.max(0, ...outer.map(([s]) => s));
  return outer
    .filter(([s]) => s > biggest * minArea)
    .map(([, l]) => simplifyLoop(l, Math.max(0.7, tolerance / cell)).map(([x, y]) => [(x - pad) * cell, (y - pad) * cell]))
    .filter((l) => l.length > 2);
}
