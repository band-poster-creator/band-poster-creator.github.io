// Psicodelia de los 60: ondas, halos que salen de las figuras y título abombado.
import { W, groupLayout, titleBoxes } from '../layout.js';
import { hexToRgb, smoothPath, at, smoothstep } from '../lib/canvas.js';
import { treat, fullCrop, coverCrop } from '../lib/photo.js';
import { outline } from '../lib/contour.js';
import { fitBlock } from '../lib/text.js';
import { choose, mix, facts, stack, drawBandLogo, drawVenueLogo, layer } from './kit.js';

const FONT = 'Shrikhand';

const PALETTES = [
  { bg: '#e8362b', alt: '#ff8a1f', ink: '#2b0b3f', accent: '#ffd23d', cool: '#1fa39a' },
  { bg: '#5b1fa6', alt: '#e0308c', ink: '#1a0833', accent: '#ffb52e', cool: '#38c6b4' },
  { bg: '#0f7f78', alt: '#f0592a', ink: '#0a2530', accent: '#ffe07a', cool: '#e83f78' },
  { bg: '#f29a1f', alt: '#d8276c', ink: '#32104a', accent: '#fff0b8', cool: '#2f6fd0' },
  { bg: '#2456c9', alt: '#19b59b', ink: '#12143f', accent: '#ffcf3f', cool: '#f2476a' },
];

export function psych({ ctx, H, scale, rng, zones: z, figs, data, palette }) {
  const p = choose(rng, PALETTES, palette);
  const info = facts(data);
  const mid = z.figs[0] + (z.figs[1] - z.figs[0]) * 0.55;

  // Cuatro tintas planas según la luz.
  const photo = (src, crop, w, h, tone) => {
    const [a, b, c, d] = [p.ink, tone, p.accent, '#fff8e4'].map(hexToRgb);
    return treat(src, crop, w * scale, h * scale, (l, x, y) => {
      const v = l + Math.sin((y / scale) * 0.9) * 0.018;
      return mix(mix(mix(a, b, smoothstep(0.25, 0.3, v)), c, smoothstep(0.47, 0.52, v)), d, smoothstep(0.7, 0.75, v));
    });
  };

  // ---------- Fondo: anillos que ondulan ----------
  const r = rng.sub('bg');
  const petals = r.pick([4, 5, 6, 8]), swirl = r.f(-0.3, 0.3), depth = r.f(0.05, 0.11), ph = r.f(0, 6);
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  for (let i = 34; i > 0; i--) {
    const R = i * 46;
    ctx.fillStyle = i % 2 ? p.alt : p.bg;
    ctx.beginPath();
    for (let a = 0; a <= 180; a++) {
      const t = (a / 180) * Math.PI * 2;
      const d = R * (1 + depth * Math.sin(petals * t + ph + i * swirl));
      ctx.lineTo(W / 2 + Math.cos(t) * d, mid + Math.sin(t) * d);
    }
    ctx.fill();
  }

  // ---------- Fotos ----------
  const f = rng.sub('figs');
  const placed = groupLayout(f, f.shuffle(figs), z.figs);
  const tones = f.shuffle([p.cool, p.alt, p.cool, p.bg]);
  const ring = (n = 44) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2);
  // Todos los halos de un nivel antes que el siguiente: así se funden entre personas.
  const halos = [[74, p.ink], [61, p.accent], [47, p.cool], [34, p.ink], [21, p.accent], [8, p.ink]];
  for (const [m, color] of halos) {
    ctx.fillStyle = color;
    for (const b of placed) {
      at(ctx, b.x + b.w / 2, b.y + b.h, b.rot, () => {
        ctx.translate(-b.w / 2, -b.h);
        ctx.beginPath();
        if (b.fig.cut) for (const loop of outline(b.fig.src, b.w, b.h, m, 3)) smoothPath(ctx, loop);
        else ctx.ellipse(b.w / 2, b.h / 2, b.w / 2 + m, b.h / 2 + m, 0, 0, 7);
        ctx.fill();
      });
    }
  }
  placed.forEach((b, i) => {
    const { src, cut } = b.fig;
    at(ctx, b.x + b.w / 2, b.y + b.h, b.rot, () => {
      ctx.translate(-b.w / 2, -b.h);
      ctx.beginPath();
      if (cut) for (const loop of outline(src, b.w, b.h, 8, 3)) smoothPath(ctx, loop);
      else ctx.ellipse(b.w / 2, b.h / 2, b.w / 2, b.h / 2, 0, 0, 7);
      ctx.fillStyle = p.ink;
      ctx.fill();
      if (!cut) ctx.clip();
      ctx.drawImage(photo(src, cut ? fullCrop(src) : coverCrop(src, b.w / b.h), b.w, b.h, tones[i % tones.length]), 0, 0, b.w, b.h);
    });
  });

  // ---------- Panel de olas ----------
  const b = rng.sub('panel');
  const waves = b.pick([1.5, 2, 2.5, 3]), wp = b.f(0, 6);
  for (const [dy, color] of [[-44, p.accent], [-30, p.alt], [-15, p.cool], [0, p.ink]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, z.panel + dy + Math.sin((x / W) * Math.PI * 2 * waves + wp) * 18);
    ctx.lineTo(W, H);
    ctx.fill();
  }

  // ---------- Título abombado ----------
  const t = rng.sub('title');
  const boxes = titleBoxes(z.title, data.bandLogo, data.band);
  if (boxes.logo) drawBandLogo(ctx, data.bandLogo, boxes.logo, 0, p.accent, '#fff8e4');
  if (boxes.text && data.band) {
    const { cx, w, y0, y1 } = boxes.text;
    const h = y1 - y0;
    const block = fitBlock(ctx, data.band.toUpperCase(), FONT, w, h * 0.8, { gap: 0.12 });
    const bw = Math.min(w, block.width * 1.25);
    const [c, x] = layer(bw + 60, h, scale);
    x.lineJoin = 'round';
    x.textAlign = 'center';
    const ky = (h * 0.8) / block.height;
    const k = Math.min(1.3, ky);
    for (const pass of ['stroke', 'fill'])
      for (const l of block.lines) {
        x.save();
        x.translate(bw / 2 + 30, h / 2 + (l.base - block.height / 2) * k);
        x.scale(Math.min(1.35, bw / l.w), k);
        x.font = `${l.size}px ${FONT}`;
        if (pass === 'stroke') { x.strokeStyle = p.ink; x.lineWidth = 24; x.strokeText(l.text, 0, 0); }
        else { x.fillStyle = z.titleTop ? '#fff8e4' : p.accent; x.fillText(l.text, 0, 0); }
        x.restore();
      }
    // Cada columna se estira según su posición: alta en el centro, baja en los bordes, o al revés.
    const bulge = t.pick([1, 1, -1]);
    const left = cx - bw / 2 - 30;
    for (let px = 0; px < c.width; px += 2) {
      const u = px / c.width;
      const s = bulge > 0 ? 0.68 + 0.36 * Math.sin(u * Math.PI) : 1.04 - 0.34 * Math.sin(u * Math.PI);
      ctx.drawImage(c, px, 0, 2, c.height, left + px / scale, (y0 + y1) / 2 - (h * s) / 2, 2 / scale + 0.4 / scale, h * s);
    }
    c.width = 0;
  }

  // ---------- Datos ----------
  const [i0, i1] = z.info;
  const ih = i1 - i0;
  let right = W - 55;
  if (data.logo) right -= drawVenueLogo(ctx, data.logo, { right, cy: (i0 + i1) / 2, maxW: 220, maxH: ih * 0.85, pad: 18, radius: 40 }) + 24;
  const cx = (55 + right) / 2;
  stack(ctx, [
    { text: [info.when, info.hour].filter(Boolean).join('  ·  '), font: FONT, max: ih * 0.27, color: p.accent, whole: true },
    { text: info.venue, font: FONT, max: ih * 0.4, color: '#fff8e4' },
    { text: info.place, font: '"Lilita One"', max: ih * 0.18, color: p.accent },
    { text: info.extra, font: '"Lilita One"', max: ih * 0.16, color: '#fff8e4' },
  ], { x: cx, y0: i0, y1: i1, w: right - 55, align: 'center', gap: 0.34, boost: z.boost });
  return p.bg;
}
psych.palettes = PALETTES;
psych.fonts = [FONT, '"Lilita One"'];
