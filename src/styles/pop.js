import { W, groupLayout, gridLayout, figureInCell, turnFigure, titleBoxes } from '../layout.js';
import { hexToRgb, polyPath, smoothPath, at, smoothstep } from '../lib/canvas.js';
import { treat, fullCrop, coverCrop, logoPlate } from '../lib/photo.js';
import { outline } from '../lib/contour.js';
import { choose } from './kit.js';
import { tinted } from '../lib/logo.js';
import { fitBlock, fitSize, wrapFit } from '../lib/text.js';

const BOWLBY = '"Bowlby One"';
const LILITA = '"Lilita One"';

// tones: colores planos para cada integrante. panel: franja de datos.
const PALETTES = [
  { bg: '#ffd60a', bg2: '#ffb700', ink: '#241048', panel: '#f72585', pop: '#b8f2ff', tones: ['#4cc9f0', '#ff7ab8', '#ff8c42', '#8ee06b'] },
  { bg: '#ff5fa2', bg2: '#ff83b8', ink: '#1a1446', panel: '#2b3bea', pop: '#ffe94a', tones: ['#ffe94a', '#5ce1e6', '#ffb3d1', '#ff9a3d'] },
  { bg: '#19b5c9', bg2: '#35c9db', ink: '#10233f', panel: '#ff5436', pop: '#fff3b0', tones: ['#ffcf33', '#ff8fa3', '#f4f1de', '#9be564'] },
  { bg: '#ff6b35', bg2: '#ff8450', ink: '#2a0f3d', panel: '#5a2bd8', pop: '#ffe14d', tones: ['#ffe14d', '#7de2d1', '#ff9ec7', '#ffffff'] },
  { bg: '#7b4dff', bg2: '#8f68ff', ink: '#170b3b', panel: '#00b894', pop: '#fdfd66', tones: ['#fdfd66', '#ff8ad4', '#6fe7ff', '#ffa552'] },
];

export function pop({ ctx, H, scale, rng, zones: z, figs, data, palette }) {
  const p = choose(rng, PALETTES, palette);
  const titleFont = rng.pick([BOWLBY, LILITA]);
  const ink = hexToRgb(p.ink);
  const figMid = (z.figs[0] + z.figs[1]) / 2;

  const star = (x, y, r1, r2, n, rot) => {
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const a = rot + (i * Math.PI) / n, r = i % 2 ? r2 : r1;
      pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    }
    return pts;
  };

  // Foto a una tinta de trama sobre un color plano, con las luces en blanco.
  const photo = (src, crop, w, h, tone) => {
    const c = hexToRgb(tone);
    let pitch = Math.max(3.4, Math.min(5.5, w / 85)) * scale;
    if (pitch < 3) pitch = 3;
    const k = (Math.PI * 2) / pitch;
    const cos = Math.cos(0.5) * k, sin = Math.sin(0.5) * k;
    const soft = Math.min(0.4, 1.6 / pitch);
    return treat(src, crop, w * scale, h * scale, (l, x, y) => {
      const t = 0.42 + 0.21 * (Math.cos(x * cos + y * sin) + Math.cos(y * cos - x * sin));
      const dot = 1 - smoothstep(-soft / 2, soft / 2, l * 1.08 - t);
      const hi = smoothstep(0.62, 0.8, l);
      const out = [0, 0, 0];
      for (let i = 0; i < 3; i++) {
        const base = c[i] + (255 - c[i]) * hi;
        out[i] = base + (ink[i] - base) * dot;
      }
      return out;
    });
  };

  // ---------- Fondo ----------
  const r = rng.sub('bg');
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = p.bg2;
  const motif = r.pick(['rays', 'rings', 'waves']);
  if (motif === 'rays') {
    const n = r.i(12, 18), off = r.f(0, 1);
    for (let i = 0; i < n; i++) {
      const a = ((i + off) / n) * Math.PI * 2, d = Math.PI / n / 2;
      ctx.beginPath();
      polyPath(ctx, [[W / 2, figMid], [W / 2 + Math.cos(a - d) * 2200, figMid + Math.sin(a - d) * 2200], [W / 2 + Math.cos(a + d) * 2200, figMid + Math.sin(a + d) * 2200]]);
      ctx.fill();
    }
  } else if (motif === 'rings') {
    for (let i = 14; i > 0; i--) {
      ctx.fillStyle = i % 2 ? p.bg2 : p.bg;
      ctx.beginPath();
      ctx.arc(W / 2, figMid, i * 95, 0, 7);
      ctx.fill();
    }
  } else {
    for (let y = -40; y < H + 60; y += 110) {
      ctx.beginPath();
      ctx.moveTo(-10, y);
      for (let x = -10; x <= W + 10; x += 10) ctx.lineTo(x, y + Math.sin(x / 80) * 22);
      for (let x = W + 10; x >= -10; x -= 10) ctx.lineTo(x, y + 55 + Math.sin(x / 80) * 22);
      ctx.fill();
    }
  }
  // Degradado de puntos desde una esquina.
  ctx.fillStyle = p.panel;
  const corner = r.chance(0.5) ? 0 : W;
  for (let i = 0; i < 22; i++)
    for (let j = 0; j < 22; j++) {
      const x = i * 26 + (j % 2) * 13, y = j * 22;
      const s = 12 * (1 - Math.hypot(x, y) / 480);
      if (s < 0.8) continue;
      ctx.beginPath();
      ctx.arc(Math.abs(corner - x), y, s, 0, 7);
      ctx.fill();
    }
  if (!z.grid) {
    ctx.fillStyle = p.pop;
    const R = Math.min(440, (z.figs[1] - z.figs[0]) * 0.56);
    ctx.beginPath();
    if (r.chance(0.5)) ctx.arc(W / 2, figMid, R, 0, 7);
    else polyPath(ctx, star(W / 2, figMid, R * 1.12, R * 0.9, 18, r.f(0, 1)));
    ctx.fill();
  }

  // ---------- Título ----------
  const drawTitle = () => {
    const t = rng.sub('title');
    const boxes = titleBoxes(z.title, data.bandLogo, data.band);
    const { cx: mid, w: boxW, y0, y1 } = boxes.text || { cx: W / 2, w: W, y0: 0, y1: 0 };
    const block = fitBlock(ctx, boxes.text ? data.band.toUpperCase() : '', titleFont, boxW - 10, (y1 - y0) * 0.86, { gap: 0.13 });
    const top = y0 + (y1 - y0 - block.height) / 2;
    const tilt = t.f(-0.035, 0.035);
    const fill = z.titleTop ? '#ffffff' : p.pop;
    if (boxes.logo) {
      const { x, y, w, h } = boxes.logo;
      const { canvas, mono } = data.bandLogo;
      at(ctx, x + w / 2, y + h / 2, tilt, () => {
        ctx.translate(-w / 2, -h / 2);
        const shape = (margin, color, depth) => {
          const loops = outline(canvas, w, h, margin, 1.5, 0);
          ctx.fillStyle = color;
          for (let d = 0; d <= depth; d += 1.5) {
            ctx.beginPath();
            for (const loop of loops) smoothPath(ctx, loop.map(([a, b]) => [a + d * 0.7, b + d]));
            ctx.fill();
          }
        };
        if (mono) shape(10, p.ink, 12);
        else {
          shape(17, p.ink, 10);
          shape(11, logoPlate(canvas), 0);
        }
        ctx.drawImage(mono ? tinted(canvas, fill) : canvas, 0, 0, w, h);
      });
    }
    if (!block.lines.length) return;
    at(ctx, mid, top + block.height / 2, tilt, () => {
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      const each = (fn) => block.lines.forEach((l) => {
        ctx.font = `${l.size}px ${titleFont}`;
        fn(l, l.base - block.height / 2);
      });
      const depth = Math.min(18, block.lines[0] ? block.lines[0].size * 0.09 : 0);
      ctx.strokeStyle = ctx.fillStyle = p.ink;
      each((l, y) => {
        ctx.lineWidth = Math.min(26, l.size * 0.16);
        for (let d = 0; d <= depth; d += 1.5) ctx.strokeText(l.text, d * 0.7, y + d);
      });
      each((l, y) => {
        ctx.fillStyle = fill;
        ctx.fillText(l.text, 0, y);
      });
    });
  };
  if (z.titleTop && z.grid) drawTitle();

  // ---------- Fotos ----------
  const f = rng.sub('figs');
  const order = f.shuffle(figs);
  const tones = f.shuffle(p.tones);
  if (z.grid) {
    gridLayout(order, z.figs, 40, 18).forEach((cell, i) => {
      const { fig, x, y, w, h } = cell;
      const tone = tones[i % tones.length];
      ctx.fillStyle = p.ink;
      ctx.beginPath();
      ctx.roundRect(x - 6, y - 6, w + 22, h + 22, 26);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 20);
      ctx.clip();
      ctx.fillStyle = tone;
      ctx.fillRect(x, y, w, h);
      ctx.translate(x, y);
      const q = figureInCell(cell);
      if (fig.cut) {
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        ctx.beginPath();
        polyPath(ctx, star(w / 2, h * 0.45, Math.max(w, h), Math.min(w, h) * 0.12, 12, f.f(0, 1)));
        ctx.fill();
        turnFigure(ctx, q);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        for (const loop of outline(fig.src, q.w, q.h, 9, 2.5)) smoothPath(ctx, loop.map(([a, b]) => [a + q.x, b + q.y]));
        ctx.fill();
        ctx.drawImage(photo(fig.src, fullCrop(fig.src), q.w, q.h, tones[(i + 1) % tones.length]), q.x, q.y, q.w, q.h);
      } else {
        turnFigure(ctx, q);
        ctx.drawImage(photo(fig.src, fullCrop(fig.src), q.w, q.h, tone), q.x, q.y, q.w, q.h);
      }
      ctx.restore();
    });
  } else {
    groupLayout(f, order, z.figs).forEach((q, i) => {
      const tone = tones[i % tones.length];
      const { src, cut } = q.fig;
      at(ctx, q.x + q.w / 2, q.y + q.h, q.rot, () => {
        ctx.translate(-q.w / 2, -q.h);
        const shape = (dx, dy, color) => {
          ctx.fillStyle = color;
          ctx.beginPath();
          if (cut) for (const loop of loops) smoothPath(ctx, loop.map(([x, y]) => [x + dx, y + dy]));
          else ctx.roundRect(dx - 12, dy - 12, q.w + 24, q.h + 24, 40);
          ctx.fill();
        };
        const loops = cut ? outline(src, q.w, q.h, 12, 2.5) : null;
        shape(11, 11, p.ink);
        shape(0, 0, '#ffffff');
        ctx.save();
        if (!cut) {
          ctx.beginPath();
          ctx.roundRect(0, 0, q.w, q.h, 30);
          ctx.clip();
        }
        ctx.drawImage(photo(src, cut ? fullCrop(src) : coverCrop(src, q.w / q.h), q.w, q.h, tone), 0, 0, q.w, q.h);
        ctx.restore();
      });
    });
  }

  // ---------- Panel inferior ----------
  const b = rng.sub('panel');
  const edge = b.pick(['wave', 'zigzag', 'scallop']);
  const panel = (dy, color) => {
    const y = z.panel + dy;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, y);
    if (edge === 'wave') for (let x = 0; x <= W; x += 8) ctx.lineTo(x, y + Math.sin((x / W) * Math.PI * 4) * 16);
    if (edge === 'zigzag') for (let i = 0; i <= 20; i++) ctx.lineTo(i * 50, y + (i % 2 ? -14 : 14));
    if (edge === 'scallop') for (let i = 0; i < 10; i++) ctx.arc(i * 100 + 50, y + 8, 50, Math.PI, 0);
    ctx.lineTo(W, H);
    ctx.fill();
  };
  panel(-14, p.ink);
  panel(0, p.panel);
  if (!(z.titleTop && z.grid)) drawTitle();

  // ---------- Datos ----------
  const n = rng.sub('info');
  const [i0, i1] = z.info;
  const ih = i1 - i0, cy = i0 + ih / 2;
  let left = 50, right = W - 50;
  ctx.textAlign = 'center';
  const centered = (text, y) => {
    const m = ctx.measureText(text);
    ctx.fillText(text, 0, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  };
  if (data.date) {
    const R = Math.min(ih * 0.52, 140);
    at(ctx, left + R, cy, n.f(-0.12, 0.12), () => {
      ctx.fillStyle = p.ink;
      ctx.beginPath();
      polyPath(ctx, star(6, 8, R, R * 0.86, 16, 0));
      ctx.fill();
      ctx.fillStyle = p.pop;
      ctx.beginPath();
      polyPath(ctx, star(0, 0, R, R * 0.86, 16, 0));
      ctx.fill();
      ctx.fillStyle = p.ink;
      ctx.font = `${fitSize(ctx, data.date.weekday, LILITA, R * 1.15, R * 0.3)}px ${LILITA}`;
      centered(data.date.weekday, -R * 0.5);
      ctx.font = `${R * 0.72}px ${BOWLBY}`;
      centered(data.date.day, 0);
      ctx.font = `${fitSize(ctx, data.date.month, LILITA, R * 1.15, R * 0.3)}px ${LILITA}`;
      centered(data.date.month, R * 0.5);
    });
    left += R * 2 + 28;
  }
  if (data.logo) {
    const k = Math.min(200 / data.logo.width, (ih * 0.72) / data.logo.height);
    const w = data.logo.width * k, h = data.logo.height * k;
    at(ctx, right - w / 2 - 16, cy, n.f(-0.06, 0.06), () => {
      for (const [d, color] of [[8, p.ink], [0, '#ffffff']]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(-w / 2 - 20 + d, -h / 2 - 20 + d, w + 40, h + 40, 24);
        ctx.fill();
      }
      ctx.fillStyle = logoPlate(data.logo);
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 12, -h / 2 - 12, w + 24, h + 24, 16);
      ctx.fill();
      ctx.drawImage(data.logo, -w / 2, -h / 2, w, h);
    });
    right -= w + 62;
  }
  const avail = right - left;
  const line = (text, font, max, color) => {
    const { lines: parts, size } = wrapFit(ctx, text, font, avail, max * z.boost);
    return parts.map((t) => ({ text: t, font, color, size }));
  };
  const lines = [
    data.time && line(data.hour ?? `${data.time} H`, BOWLBY, ih * 0.2, p.ink).map((l) => ({ ...l, pill: true })),
    data.venue && line(data.venue.toUpperCase(), BOWLBY, ih * 0.3, '#ffffff'),
    data.place && line(data.place, LILITA, ih * 0.17, '#ffffff'),
    data.extra && line(data.extra, LILITA, ih * 0.15, p.pop),
  ].filter(Boolean).flat();
  let gap = ih * (lines.length > 4 ? 0.03 : 0.05);
  const lh = (l) => l.size * (l.pill ? 1.25 : 0.95);
  const squeeze = Math.min(1, (ih * 1.04) / (lines.reduce((s, l) => s + lh(l), 0) + gap * (lines.length - 1)));
  for (const l of lines) l.size *= squeeze;
  gap *= squeeze;
  let y = cy - (lines.reduce((s, l) => s + lh(l), 0) + gap * (lines.length - 1)) / 2;
  ctx.textAlign = 'left';
  for (const l of lines) {
    ctx.font = `${l.size}px ${l.font}`;
    const m = ctx.measureText(l.text);
    const base = y + lh(l) / 2 + ctx.measureText('H').actualBoundingBoxAscent / 2;
    if (l.pill) {
      ctx.fillStyle = p.pop;
      ctx.beginPath();
      ctx.roundRect(left, y, m.width + l.size * 0.9, lh(l), lh(l) / 2);
      ctx.fill();
    }
    ctx.fillStyle = l.color;
    ctx.fillText(l.text, left + (l.pill ? l.size * 0.45 : 0), base);
    y += lh(l) + gap;
  }

  // ---------- Chispas ----------
  const s = rng.sub('sparks');
  for (let i = 0; i < 7; i++) {
    const x = (i % 2 ? W - 1 : 0) + (i % 2 ? -1 : 1) * s.f(25, 90);
    const yy = z.figs[0] + (z.panel - z.figs[0]) * s.f(0.05, 0.85);
    const size = s.f(16, 34);
    const pts = star(x, yy, size, size * 0.34, 4, s.f(-0.2, 0.2));
    ctx.lineJoin = 'round';
    ctx.lineWidth = 9;
    ctx.strokeStyle = p.ink;
    ctx.fillStyle = s.pick(['#ffffff', p.pop, ...p.tones]);
    ctx.beginPath();
    polyPath(ctx, pts);
    ctx.stroke();
    ctx.fill();
  }
  return p.bg;
}
pop.palettes = PALETTES;
pop.fonts = [BOWLBY, LILITA];
