// Synthwave: sol a rayas, rejilla hasta el horizonte y título cromado.
import { W, groupLayout, titleBoxes } from '../layout.js';
import { hexToRgb, polyPath, smoothPath, at, setShadow, clearShadow } from '../lib/canvas.js';
import { treat, fullCrop, coverCrop } from '../lib/photo.js';
import { outline } from '../lib/contour.js';
import { fitBlock } from '../lib/text.js';
import { choose, mix, facts, stack, drawBandLogo, drawVenueLogo } from './kit.js';

const FONT = '"Russo One"';

const PALETTES = [
  { bg: '#3b0d63', accent: '#ff3d9a', sky: ['#12042b', '#4d1180', '#f2477f'], sun: ['#ffe45c', '#ff3d81'], glow: '#2de2ff', night: '#0c0320' },
  { bg: '#0b3a63', accent: '#28e0d0', sky: ['#04122b', '#0d4a78', '#1fb6a8'], sun: ['#fff3a0', '#ff7a4d'], glow: '#ff5fb0', night: '#030d1e' },
  { bg: '#6b1430', accent: '#ff7a1f', sky: ['#1c0418', '#7a1238', '#ff7a2f'], sun: ['#fff0a0', '#ff4d2e'], glow: '#ffd23d', night: '#14030f' },
  { bg: '#241a7a', accent: '#8a6bff', sky: ['#060623', '#2a1f96', '#b05cff'], sun: ['#ffd0f0', '#ff4fc0'], glow: '#5cf0ff', night: '#050418' },
];

export function synth({ ctx, H, scale, rng, zones: z, figs, data, palette }) {
  const p = choose(rng, PALETTES, palette);
  const info = facts(data);
  const horizon = z.panel;

  const photo = (src, crop, w, h, cool) => {
    const a = hexToRgb(p.night), b = hexToRgb(cool ? p.glow : p.accent), c = [255, 246, 252];
    const step = Math.max(2, Math.round(4 * scale));
    return treat(src, crop, w * scale, h * scale, (l, x, y) => {
      const line = y % step < step / 2 ? 1 : 0.84;
      const v = l * line;
      return v < 0.55 ? mix(a, b, v / 0.55) : mix(b, c, (v - 0.55) / 0.45);
    });
  };

  // ---------- Cielo ----------
  const r = rng.sub('bg');
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  p.sky.forEach((c, i) => sky.addColorStop([0, 0.5, 1][i], c));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 130; i++) {
    const y = r.f(0, 1) ** 1.7 * horizon * 0.8;
    ctx.fillStyle = `rgba(255,255,255,${r.f(0.25, 0.95)})`;
    ctx.beginPath();
    ctx.arc(r.f(0, W), y, r.f(0.7, 2.4), 0, 7);
    ctx.fill();
  }

  const R = Math.min(r.f(370, 440), (z.figs[1] - z.figs[0]) * 0.62);
  const sx = W / 2 + r.pick([-150, 0, 0, 150]), sy = horizon - R * r.f(0.72, 0.95);
  const sun = ctx.createLinearGradient(0, sy - R, 0, sy + R);
  sun.addColorStop(0, p.sun[0]);
  sun.addColorStop(0.75, p.sun[1]);
  ctx.save();
  const halo = ctx.createRadialGradient(sx, sy, R * 0.8, sx, sy, R * 1.7);
  halo.addColorStop(0, `${p.sun[1]}99`);
  halo.addColorStop(1, `${p.sun[1]}00`);
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, horizon);
  ctx.beginPath();
  // El sol son franjas: las rendijas crecen hacia abajo.
  let y = sy - R;
  ctx.rect(0, y, W, R * 0.95);
  y += R * 0.95;
  for (let gap = 5; y < sy + R; gap += 3.5) {
    y += gap;
    const band = Math.max(8, 48 - gap);
    ctx.rect(0, y, W, band);
    y += band;
  }
  ctx.clip();
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(sx, sy, R, 0, 7);
  ctx.fill();
  ctx.restore();

  // Montañas de alambre.
  const peaks = [[0, horizon]];
  for (let x = 0; x <= W; x += W / 10) peaks.push([x, horizon - (40 + Math.abs(x / W - 0.5) * 250) * r.f(0.45, 1.1)]);
  peaks.push([W, horizon]);
  ctx.fillStyle = p.night;
  ctx.strokeStyle = p.glow;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  polyPath(ctx, peaks);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.6;
  for (let i = 1; i < peaks.length - 1; i++) {
    ctx.beginPath();
    ctx.moveTo(...peaks[i]);
    ctx.lineTo(peaks[i][0] + r.f(-60, 60), horizon);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // ---------- Fotos con borde de neón ----------
  const f = rng.sub('figs');
  groupLayout(f, f.shuffle(figs), z.figs).forEach((b, i) => {
    const { src, cut } = b.fig;
    const cool = i % 2 === 1;
    at(ctx, b.x + b.w / 2, b.y + b.h, b.rot, () => {
      ctx.translate(-b.w / 2, -b.h);
      ctx.beginPath();
      if (cut) for (const loop of outline(src, b.w, b.h, 6, 2)) smoothPath(ctx, loop);
      else ctx.roundRect(-6, -6, b.w + 12, b.h + 12, 18);
      const neon = cool ? p.accent : p.glow;
      setShadow(ctx, scale, neon, 34, 0, 0);
      ctx.fillStyle = neon;
      ctx.fill();
      ctx.fill();
      clearShadow(ctx);
      if (!cut) ctx.clip();
      ctx.drawImage(photo(src, cut ? fullCrop(src) : coverCrop(src, b.w / b.h), b.w, b.h, cool), 0, 0, b.w, b.h);
    });
  });

  // ---------- Suelo ----------
  const floor = ctx.createLinearGradient(0, horizon, 0, H);
  floor.addColorStop(0, p.bg);
  floor.addColorStop(0.35, p.night);
  ctx.fillStyle = floor;
  ctx.fillRect(0, horizon, W, H - horizon);
  ctx.strokeStyle = p.accent;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -26; i <= 26; i++) {
    ctx.moveTo(W / 2 + i * 42, horizon);
    ctx.lineTo(W / 2 + i * 190, H);
  }
  for (let i = 1; i < 12; i++) {
    const v = horizon + (H - horizon) * (i / 12) ** 2.1;
    ctx.moveTo(0, v);
    ctx.lineTo(W, v);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  setShadow(ctx, scale, p.glow, 26, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, horizon - 2.5, W, 5);
  ctx.fillRect(0, horizon - 2.5, W, 5);
  clearShadow(ctx);

  // Sombra bajo los textos para que la rejilla no los ensucie.
  const [i0, i1] = z.info;
  const veil = ctx.createLinearGradient(0, i0 - 50, 0, i0 + 20);
  veil.addColorStop(0, `${p.night}00`);
  veil.addColorStop(1, `${p.night}d9`);
  ctx.fillStyle = veil;
  ctx.fillRect(0, i0 - 50, W, H);

  // ---------- Título cromado ----------
  const t = rng.sub('title');
  const boxes = titleBoxes(z.title, data.bandLogo, data.band);
  if (boxes.logo) drawBandLogo(ctx, data.bandLogo, boxes.logo, 0, '#ffffff', p.night);
  if (boxes.text && data.band) {
    const { cx, w, y0, y1 } = boxes.text;
    const skew = t.pick([-0.16, -0.16, 0]);
    const block = fitBlock(ctx, data.band.toUpperCase(), FONT, w - 70, (y1 - y0) * 0.84, { gap: 0.2 });
    ctx.save();
    ctx.translate(cx, (y0 + y1) / 2 - block.height / 2);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const l of block.lines) {
      ctx.save();
      ctx.translate(0, l.base);
      ctx.transform(1, 0, skew, 1, skew * l.h * -0.5, 0);
      ctx.font = `${l.size}px ${FONT}`;
      setShadow(ctx, scale, p.accent, 30, 0, 0);
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = Math.min(16, l.size * 0.1);
      ctx.strokeText(l.text, 0, 0);
      ctx.strokeText(l.text, 0, 0);
      clearShadow(ctx);
      ctx.strokeStyle = p.night;
      ctx.lineWidth = Math.min(9, l.size * 0.06);
      ctx.strokeText(l.text, 0, 0);
      const g = ctx.createLinearGradient(0, -l.h, 0, 0);
      [[0, p.glow], [0.42, '#ffffff'], [0.5, p.bg], [0.56, p.accent], [1, '#fff6d0']].forEach(([k, c]) => g.addColorStop(k, c));
      ctx.fillStyle = g;
      ctx.fillText(l.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- Datos ----------
  const ih = i1 - i0;
  let right = W - 60;
  if (data.logo) right -= drawVenueLogo(ctx, data.logo, {
    right, cy: (i0 + i1) / 2, maxW: 220, maxH: ih * 0.82, pad: 16, radius: 14,
    under: (w, h) => {
      setShadow(ctx, scale, p.glow, 24, 0, 0);
      ctx.fillStyle = p.glow;
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 18);
      ctx.fill();
      clearShadow(ctx);
    },
  }) + 30;
  stack(ctx, [
    { text: [info.when, info.hour].filter(Boolean).join('   '), font: FONT, max: ih * 0.25, color: p.glow, whole: true },
    { text: info.venue.toUpperCase(), font: FONT, max: ih * 0.38, color: '#ffffff' },
    { text: info.place, font: FONT, max: ih * 0.16, color: '#ffffff' },
    { text: info.extra, font: FONT, max: ih * 0.15, color: p.glow },
  ], {
    x: 60, y0: i0, y1: i1, w: right - 60, gap: 0.4, boost: z.boost,
    paint: (l, x, base) => {
      setShadow(ctx, scale, l.color === '#ffffff' ? p.accent : l.color, 16, 0, 0);
      ctx.fillText(l.text, x, base);
      clearShadow(ctx);
    },
  });
  return p.bg;
}
synth.palettes = PALETTES;
synth.fonts = [FONT];
