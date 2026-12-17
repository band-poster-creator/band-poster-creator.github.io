// Minimal: dos tintas, una retícula limpia y letra grande.
import { W, gridLayout, figureInCell, turnFigure, titleBoxes } from '../layout.js';
import { hexToRgb } from '../lib/canvas.js';
import { treat, fullCrop } from '../lib/photo.js';
import { fitBlock, fitSize } from '../lib/text.js';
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
  const area = z.titleTop
    ? { title: [y(0), y(0.22)], cells: [y(0.255), y(0.79)], info: [y(0.83), y(1)] }
    : { info: [y(0), y(0.17)], cells: [y(0.205), y(0.735)], title: [y(0.77), y(1)] };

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
    if (!boxes.text) boxes.logo.x = M;
    drawBandLogo(ctx, data.bandLogo, boxes.logo, 0, p.ink);
  }
  if (boxes.text && data.band) {
    const { cx, w, y0, y1 } = boxes.text;
    const block = fitBlock(ctx, data.band, BOLD, w, y1 - y0, { gap: 0.14, maxRatio: 1 });
    const top = z.titleTop ? y0 : y1 - block.height;
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    for (const l of block.lines) {
      ctx.font = `${l.size}px ${BOLD}`;
      ctx.fillText(l.text, data.bandLogo ? cx - w / 2 : M - l.size * 0.04, top + l.base);
    }
  }

  // ---------- Datos en columnas ----------
  const [i0, i1] = area.info;
  const ih = i1 - i0;
  ctx.fillStyle = p.ink;
  ctx.fillRect(M, i0, W - M * 2, 5);
  let right = W - M;
  if (data.logo) right -= drawVenueLogo(ctx, data.logo, { right, cy: i0 + 5 + (ih - 5) / 2 + 8, maxW: 190, maxH: ih * 0.8, pad: 12 }) + 30;
  const cols = [
    [data.date && `${data.date.weekday[0]}${data.date.weekday.slice(1).toLowerCase()}`, data.date && `${data.date.day} ${data.date.month.toLowerCase()}`, info.hour && info.hour.toLowerCase()],
    [info.venue, info.place, info.extra],
  ].map((c) => c.filter(Boolean)).filter((c) => c.length);
  const gap = 34;
  const colW = cols.length === 2 ? [(right - M - gap) * 0.4, (right - M - gap) * 0.6] : [right - M];
  let x = M;
  cols.forEach((lines, c) => {
    let yy = i0 + 5 + ih * 0.1;
    lines.forEach((text, i) => {
      const bold = i === 0 || (c === 0 && cols.length > 1);
      const font = bold ? BOLD : TEXT;
      const size = fitSize(ctx, text, font, colW[c], ih * (bold ? 0.24 : 0.17));
      ctx.font = `${size}px ${font}`;
      ctx.fillStyle = p.ink;
      ctx.textAlign = 'left';
      ctx.fillText(text, x, yy + ih * (bold ? 0.2 : 0.17));
      yy += ih * 0.295;
    });
    x += colW[c] + gap;
  });
  return p.bg;
}
minimal.palettes = PALETTES;
minimal.fonts = [BOLD, TEXT];
