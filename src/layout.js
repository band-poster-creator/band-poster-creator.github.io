export const W = 1000;

export const FORMATS = {
  // Justo por debajo de 16,7 millones de píxeles, el límite de canvas en iPhone.
  a3: { label: 'A3', px: [3400, 4808], top: 45, bottom: 45 },
  post: { label: 'Post', px: [1080, 1350], top: 40, bottom: 40 },
  // En story, Instagram tapa la franja de arriba y la de abajo.
  story: { label: 'Story', px: [1080, 1920], top: 135, bottom: 175 },
};

// Reparto vertical del póster. Todo en unidades de 1000 de ancho.
export function zones(rng, format, figs) {
  const H = (W * format.px[1]) / format.px[0];
  const S = H - format.top - format.bottom;
  const y = (k) => format.top + S * k;
  const titleTop = rng.chance(0.5);
  const uncut = figs.filter((f) => !f.cut).length / Math.max(1, figs.length);
  const grid = figs.length > 1 && rng.chance(0.3 + uncut * 0.4);
  return titleTop
    ? { H, safe: [y(0), y(1)], titleTop, grid, title: [y(0), y(0.23)], figs: [y(grid ? 0.25 : 0.215), y(0.79)], panel: y(0.765), info: [y(0.8), y(1)] }
    : { H, safe: [y(0), y(1)], titleTop, grid, title: [y(0.545), y(0.765)], figs: [y(0), y(0.55)], panel: y(0.52), info: [y(0.8), y(1)] };
}

// Grupo: figuras solapadas en 1, 2 o 3 filas, la de atrás más arriba.
export function groupLayout(rng, figs, [y0, y1]) {
  const zoneH = y1 - y0;
  const usable = W - 50;
  let best = null;
  for (let rows = 1; rows <= Math.min(3, figs.length); rows++) {
    const step = [0, 0, 0.4, 0.29][rows];
    const rowH = zoneH * (1 - step * (rows - 1));
    const list = [];
    let k = 0;
    for (let r = 0; r < rows; r++) {
      // Las filas de atrás llevan más gente: se ven entre las cabezas de delante.
      const count = Math.ceil((figs.length - k) / (rows - r));
      const slot = usable / count;
      for (let c = 0; c < count; c++, k++) {
        const ratio = figs[k].ratio;
        const overlap = figs[k].cut ? 1.6 : 1.12;
        const h = Math.min(rowH, (slot * (count === 1 ? 1 : overlap)) / ratio);
        const shift = rows > 1 && count === 1 ? 0 : rows > 1 ? (r % 2 ? 1 : -1) * slot * 0.1 : 0;
        list.push({ fig: figs[k], row: r, h, w: h * ratio, cx: 25 + slot * (c + 0.5) + shift, bottom: y1 - (rows - 1 - r) * step * zoneH });
      }
    }
    const score = Math.min(...list.map((p) => p.h)) + list.reduce((s, p) => s + p.h, 0) / list.length;
    // Más filas solo si de verdad se gana tamaño.
    if (!best || score > best.score * 1.12) best = { score, list };
  }
  return best.list
    .map((p) => {
      const { dx = 0, dy = 0, turn = 0, grow = 1 } = p.fig;
      const z = p.fig.zoom * grow * rng.f(0.94, 1.04);
      const h = p.h * z, w = p.w * z;
      const half = Math.min(w / 2, W / 2);
      const cx = Math.min(W - half * 0.85, Math.max(half * 0.85, p.cx + rng.f(-12, 12)));
      return { ...p, x: cx - w / 2 + dx, y: p.bottom - h + dy, w, h, rot: rng.f(-0.045, 0.045) + turn, order: p.row * 10 + rng.next() };
    })
    .sort((a, b) => a.order - b.order)
    .map((p, i) => {
      // `box` es lo que usa el editor para saber dónde está cada persona.
      p.fig.box = { x: p.x, y: p.y, w: p.w, h: p.h, rot: p.rot, order: i };
      return p;
    });
}

// Mosaico: una celda por persona, con la figura llenándola.
export function gridLayout(figs, [y0, y1], margin, gap) {
  const n = figs.length;
  const rows = n <= 3 ? 1 : n <= 8 ? 2 : 3;
  const ch = (y1 - y0 - gap * (rows - 1)) / rows;
  const cells = [];
  let k = 0;
  for (let r = 0; r < rows; r++) {
    const count = Math.ceil((n - k) / (rows - r));
    const cw = (W - margin * 2 - gap * (count - 1)) / count;
    for (let c = 0; c < count; c++, k++)
      cells.push({ fig: figs[k], x: margin + c * (cw + gap), y: y0 + r * (ch + gap), w: cw, h: ch });
  }
  return cells;
}

// Colocación de la figura dentro de su celda, en coordenadas de la celda.
// Recortada: cabeza con aire arriba. Foto entera: llena la celda.
export function figureInCell({ fig, x, y, w, h }) {
  const { dx = 0, dy = 0, turn = 0, grow = 1, src } = fig;
  const ratio = fig.cut ? fig.ratio : src.width / src.height;
  const air = fig.cut ? h * 0.07 : 0;
  const base = fig.cut ? Math.max((h - air) * 1.01, (w * 0.85) / ratio) * Math.max(0.6, fig.zoom) : Math.max(h, w / ratio) * Math.max(1, fig.zoom);
  const fh = base * grow, fw = fh * ratio;
  const top = fig.cut ? Math.max(air, h - base) : (h - base) * 0.2;
  const q = { x: (w - fw) / 2 + dx, y: top + base - fh + dy, w: fw, h: fh, rot: turn };
  fig.box = { x: x + q.x, y: y + q.y, w: fw, h: fh, rot: turn, order: 0, clip: [x, y, w, h] };
  return q;
}

// Gira el contexto alrededor de los pies de la figura.
export function turnFigure(ctx, q) {
  if (!q.rot) return;
  ctx.translate(q.x + q.w / 2, q.y + q.h);
  ctx.rotate(q.rot);
  ctx.translate(-q.x - q.w / 2, -q.y - q.h);
}

// Reparte la zona del título entre el logo de la banda y su nombre.
export function titleBoxes([y0, y1], logo, name) {
  const h = y1 - y0;
  const full = { cx: W / 2, w: W - 110, y0, y1 };
  if (!logo) return { text: full, logo: null };
  const ratio = logo.canvas.width / logo.canvas.height;
  const fit = (cx, cy, w, maxH) => {
    const k = Math.min(w / ratio, maxH);
    return { x: cx - (k * ratio) / 2, y: cy - k / 2, w: k * ratio, h: k };
  };
  if (!name) return { text: null, logo: fit(W / 2, y0 + h / 2, W - 130, h * 0.88) };
  if (ratio > 1.8)
    return { logo: fit(W / 2, y0 + h * 0.31, W - 130, h * 0.54), text: { ...full, y0: y0 + h * 0.64 } };
  const lw = Math.min(330, h * 0.86 * ratio);
  return { logo: fit(60 + lw / 2, y0 + h / 2, lw, h * 0.86), text: { cx: (60 + lw + 35 + W - 55) / 2, w: W - 55 - (60 + lw + 35), y0, y1 } };
}
