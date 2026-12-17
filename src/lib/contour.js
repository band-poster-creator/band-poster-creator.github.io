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

// Contorno exterior de un recorte, separado `margin` de la figura.
// Devuelve polígonos en las mismas unidades que w × h: quedan nítidos a cualquier tamaño.
export function outline(src, w, h, margin, tolerance, minArea = 0.02) {
  const cell = h / GRID;
  const r = Math.max(1, margin / cell);
  const pad = Math.ceil(r) + 2;
  const gw = Math.max(1, Math.round(w / cell)), gh = GRID;
  const c = makeCanvas(gw, gh);
  const cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(src, 0, 0, gw, gh);
  const a = cx.getImageData(0, 0, gw, gh).data;
  const W = gw + pad * 2, H = gh + pad * 2;
  const m = new Uint8Array(W * H);

  const disc = [];
  for (let y = -pad; y <= pad; y++) for (let x = -pad; x <= pad; x++) if (x * x + y * y <= r * r) disc.push(y * W + x);
  const on = (x, y) => x >= 0 && y >= 0 && x < gw && y < gh && a[(y * gw + x) * 4 + 3] > 110;
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      if (!on(x, y)) continue;
      const i = (y + pad) * W + x + pad;
      if (on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1)) m[i] = 1;
      else for (const o of disc) m[i + o] = 1;
    }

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
