// Minimal: dos tintas, una retícula limpia y letra grande.
import { W, gridLayout, figureInCell, turnFigure, titleBoxes } from '../layout.js';
import { hexToRgb } from '../lib/canvas.js';
import { treat, fullCrop } from '../lib/photo.js';
import { fitBlock, wrapFit } from '../lib/text.js';
import { choose, mix, facts, drawBandLogo, drawVenueLogo } from './kit.js';

const BOLD = '"Archivo Black"', TEXT = '"Archivo Variable"';
const M = 56;

const PALETTES = [
  { bg: '#f1eee6', ink: '#141414', accent: '#e63322' },
  { bg: '#e63322', ink: '#141414', accent: '#f1eee6' },
  { bg: '#1d3fd1', ink: '#f1eee6', accent: '#ffd21f' },
  { bg: '#f5c518', ink: '#141414', accent: '#2b50e0' },
  { bg: '#0f5a46', ink: '#f1eee6', accent: '#ff9a78' },
  { bg: '#171717', ink: '#f1eee6', accent: '#ff5a36' },
];

export function minimal({ ctx, H, scale, rng, zones: z, figs, data, palette }) {
  const p = choose(rng, PALETTES, palette);
  const info = facts(data);
  const [s0, s1] = [z.safe[0] + 14, z.safe[1] - 14];
  const y = (k) => s0 + (s1 - s0) * k;
  const i = z.share * 0.85; // parte del alto para los datos; 0 si no hay
  const g = i ? 0.04 : 0;
  const area = z.titleTop
    ? { title: [y(0), y(0.22)], cells: [y(0.255), y(1 - i - g)], info: [y(1 - i), y(1)] }
    : { info: [y(0), y(i)], cells: [y(i + g * 0.9), y(0.735)], title: [y(0.77), y(1)] };

  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);

  // ---------- Fotos ----------
  const f = rng.sub('figs');
  const n = figs.length;
  const shape = f.pick(n <= 6 ? ['rect', 'rect', 'arch', 'round'] : ['rect']);
  const dark = hexToRgb('#141414');
  const fills = p.ink === '#141414' ? [p.accent, p.ink] : [p.accent, p.ink];
  const single = f.chance(0.5);
  gridLayout(f.shuffle(figs), area.cells, M, 14).forEach((cell, i) => {
    const { fig, x, y: cy, w, h } = cell;
    const fill = single ? fills[0] : fills[i % 2];
    ctx.save();
    ctx.beginPath();
    const R = Math.min(w, h) / 2;
    ctx.roundRect(x, cy, w, h, shape === 'arch' ? [R, R, 0, 0] : shape === 'round' ? R : 0);
    ctx.clip();
    ctx.fillStyle = fill;
    ctx.fillRect(x, cy, w, h);
    ctx.translate(x, cy);
    const q = figureInCell(cell);
    turnFigure(ctx, q);
    // Recortadas, en blanco y negro; enteras, a una tinta con el color de la celda.
    const light = fig.cut || fill === '#141414' ? [250, 248, 243] : mix(hexToRgb(fill), [255, 255, 255], 0.25);
    ctx.drawImage(treat(fig.src, fullCrop(fig.src), q.w * scale, q.h * scale, (l) => mix(dark, light, l)), q.x, q.y, q.w, q.h);
    ctx.restore();
  });

  // ---------- Título ----------
  const boxes = titleBoxes(area.title, data.bandLogo, data.band);
  if (boxes.logo) {
    const stacked = data.bandLogo.canvas.width > data.bandLogo.canvas.height * 1.8;
    if (!boxes.text || stacked) boxes.logo.x = M;
    drawBandLogo(ctx, data.bandLogo, boxes.logo, 0, p.ink);
  }
  if (boxes.text && data.band) {
    const { cx, w, y0, y1 } = boxes.text;
    // Todas las líneas al mismo cuerpo y con interlineado fijo.
    const block = fitBlock(ctx, data.band, BOLD, w, y1 - y0, { gap: 0.14, maxRatio: 1 });
    const n = block.lines.length, lead = 0.98;
    const size = Math.min(block.lines[0].size, (y1 - y0) / (0.8 + lead * (n - 1) + 0.16));
    const height = size * (0.8 + lead * (n - 1) + 0.16);
    const top = z.titleTop && !data.bandLogo ? y0 : y1 - height;
    const left = data.bandLogo && boxes.logo.x + boxes.logo.w < cx - w / 2 ? cx - w / 2 : M - size * 0.04;
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    ctx.font = `${size}px ${BOLD}`;
    block.lines.forEach((l, k) => ctx.fillText(l.text, left, top + size * (0.8 + lead * k)));
  }

  // ---------- Datos en columnas ----------
  if (!z.share) return p.bg;
  const [i0, i1] = area.info;
  const ih = i1 - i0;
  ctx.fillStyle = p.ink;
  ctx.fillRect(M, i0, W - M * 2, 5);
  let right = W - M;
  if (data.logo) right -= drawVenueLogo(ctx, data.logo, { right, cy: i0 + 5 + (ih - 5) / 2 + 8, maxW: 190, maxH: ih * 0.8, pad: 12 }) + 30;
  // El día, en grande y en el color de acento, abre la fila de datos.
  const gap = 34;
  let x = M;
  if (data.date) {
    const day = String(data.date.day);
    ctx.font = `100px ${BOLD}`;
    const m = ctx.measureText(day);
    const asc = m.actualBoundingBoxAscent / 100;
    const size = Math.min((ih - 22) / asc, ((right - M) * 0.26) / (m.width / 100));
    ctx.fillStyle = p.accent;
    ctx.textAlign = 'left';
    ctx.font = `${size}px ${BOLD}`;
    ctx.fillText(day, M - size * 0.02, i0 + 16 + asc * size);
    x = M + (m.width / 100) * size + gap * 0.8;
  }
  const cols = [
    [data.date && `${data.date.weekdayName[0].toUpperCase()}${data.date.weekdayName.slice(1)}`, data.date && data.date.monthName[0].toUpperCase() + data.date.monthName.slice(1), info.hour && info.hour.toLowerCase()],
    [info.venue, info.place, info.extra],
  ].map((c) => c.filter(Boolean)).filter((c) => c.length);
  const room = right - x - (cols.length - 1) * gap;
  const colW = cols.length === 2 ? [room * 0.36, room * 0.64] : [room];
  // Cuerpos pensados para tres líneas: con menos datos la zona es más baja, no la letra.
  const unit = ih * Math.min(1.6, 0.17 / i);
  cols.forEach((texts, c) => {
    const dates = cols.length > 1 ? c === 0 : !!(data.date || data.time);
    const rows = texts.flatMap((text, k) => {
      const bold = k === 0 || dates;
      const font = bold ? BOLD : TEXT;
      const { lines, size } = wrapFit(ctx, text, font, colW[c], unit * (bold ? 0.27 : 0.21) * z.boost); // un dato suelto, más grande
      return lines.map((t, n) => ({ t, font, size, step: size * (n ? 1.08 : 1.28) }));
    });
    // Las fechas comparten cuerpo: el de la línea más larga.
    if (dates) {
      const size = Math.min(...rows.map((r) => r.size));
      for (const r of rows) Object.assign(r, { size, step: size * 1.2 });
    }
    const k = Math.min(1, (ih - 12) / rows.reduce((s, r) => s + r.step, 0));
    let yy = i0 + 10;
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    for (const r of rows) {
      yy += r.step * k;
      ctx.font = `${r.size * k}px ${r.font}`;
      ctx.fillText(r.t, x, yy - r.size * k * 0.12);
    }
    x += colW[c] + gap;
  });
  return p.bg;
}
minimal.palettes = PALETTES;
minimal.fonts = [BOLD, TEXT];
