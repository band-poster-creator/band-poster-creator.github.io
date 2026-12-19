// Metal: negro y niebla, fotos en blanco y negro muy duras, título gótico y rojo sangre.
import { W, groupLayout, titleBoxes } from '../layout.js';
import { hexToRgb, smoothPath, at, setShadow, clearShadow } from '../lib/canvas.js';
import { treat, fullCrop, coverCrop } from '../lib/photo.js';
import { outline } from '../lib/contour.js';
import { fitBlock } from '../lib/text.js';
import { grain } from '../lib/noise.js';
import { choose, mix, facts, stack, drawBandLogo, drawVenueLogo } from './kit.js';

const TITLE = '"Pirata One"';
const FONT = 'Anton';

const PALETTES = [
  { bg: '#070606', accent: '#c4121a', fog: '#3a0a0c', tone: '#8a7f78', light: '#f4efe8' },
  { bg: '#05070a', accent: '#5fa8ff', fog: '#0e2238', tone: '#7d8794', light: '#eef4ff' },
  { bg: '#080705', accent: '#d4a23a', fog: '#2e2410', tone: '#8f8266', light: '#fbf1dc' },
  { bg: '#060806', accent: '#8bd13a', fog: '#16290c', tone: '#7b8673', light: '#f0f6e8' },
];

export function metal({ ctx, H, scale, rng, zones: z, figs, data, palette }) {
  const q = Math.min(1, scale * 1.5);
  const p = choose(rng, PALETTES, palette);
  const info = facts(data);

  // Blanco y negro con mucho contraste; los medios tiran un poco al tono de la paleta.
  const photo = (src, crop, w, h) => {
    const dark = hexToRgb(p.bg), mid = hexToRgb(p.tone), light = hexToRgb(p.light);
    return treat(src, crop, w * scale, h * scale, (l) => {
      const v = Math.min(1, Math.max(0, (l - 0.5) * 1.9 + 0.5));
      return v < 0.5 ? mix(dark, mid, v * 2) : mix(mid, light, (v - 0.5) * 2);
    });
  };

  // ---------- Fondo: negro con niebla ----------
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  const r = rng.sub('bg');
  const [f0, f1] = z.figs;
  for (let i = 0; i < 7; i++) {
    const x = r.f(-100, W + 100), y = r.f(f0 - 100, f1 + 80), rad = r.f(260, 560);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `${p.fog}${i < 2 ? 'cc' : '77'}`);
    g.addColorStop(1, `${p.fog}00`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  // Rayos de luz desde arriba, como focos en el escenario.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const x = W * (0.2 + i * 0.3) + r.f(-60, 60), spread = r.f(140, 240);
    const g = ctx.createLinearGradient(0, f0 - 120, 0, f1);
    g.addColorStop(0, 'rgba(255,255,255,0.07)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 14, f0 - 120);
    ctx.lineTo(x + 14, f0 - 120);
    ctx.lineTo(x + spread, f1);
    ctx.lineTo(x - spread, f1);
    ctx.fill();
  }
  ctx.restore();

  // ---------- Personas ----------
  const f = rng.sub('figs');
  groupLayout(f, f.shuffle(figs), z.figs).forEach((b) => {
    const { src, cut } = b.fig;
    at(ctx, b.x + b.w / 2, b.y + b.h, b.rot, () => {
      ctx.translate(-b.w / 2, -b.h);
      ctx.beginPath();
      if (cut) for (const loop of outline(src, b.w, b.h, 4, 2)) smoothPath(ctx, loop);
      else ctx.rect(-5, -5, b.w + 10, b.h + 10);
      setShadow(ctx, scale, p.accent, 40, 0, 0);
      ctx.fillStyle = cut ? `${p.accent}aa` : p.light;
      ctx.fill();
      clearShadow(ctx);
      if (!cut) ctx.clip();
      ctx.drawImage(photo(src, cut ? fullCrop(src) : coverCrop(src, b.w / b.h), b.w, b.h), 0, 0, b.w, b.h);
    });
  });
  // Los pies se pierden en la niebla.
  const feet = ctx.createLinearGradient(0, f1 - 170, 0, f1 + 10);
  feet.addColorStop(0, `${p.bg}00`);
  feet.addColorStop(1, p.bg);
  ctx.fillStyle = feet;
  ctx.fillRect(0, f1 - 170, W, H - f1 + 170);

  // ---------- Marco fino ----------
  ctx.strokeStyle = p.light;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.lineWidth = 1;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.accent;
  for (const [x, y] of [[29, 29], [W - 29, 29], [29, H - 29], [W - 29, H - 29]]) {
    ctx.beginPath();
    ctx.moveTo(x, y - 9); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 9, y);
    ctx.fill();
  }

  // ---------- Título gótico ----------
  const boxes = titleBoxes(z.title, data.bandLogo, data.band);
  if (boxes.logo) drawBandLogo(ctx, data.bandLogo, boxes.logo, 0, p.light, p.bg);
  if (boxes.text && data.band) {
    const { cx, w, y0, y1 } = boxes.text;
    const block = fitBlock(ctx, data.band, TITLE, w - 60, (y1 - y0) * 0.86, { gap: 0.05 });
    ctx.save();
    ctx.translate(cx, (y0 + y1) / 2 - block.height / 2);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const l of block.lines) {
      ctx.font = `${l.size}px ${TITLE}`;
      setShadow(ctx, scale, p.accent, 36, 0, 0);
      ctx.fillStyle = p.accent;
      ctx.fillText(l.text, 0, l.base);
      clearShadow(ctx);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = Math.min(10, l.size * 0.06);
      ctx.strokeText(l.text, 0, l.base);
      const g = ctx.createLinearGradient(0, l.base - l.h, 0, l.base);
      [[0, '#ffffff'], [0.45, p.light], [0.55, p.tone], [1, '#ffffff']].forEach(([k, c]) => g.addColorStop(k, c));
      ctx.fillStyle = g;
      ctx.fillText(l.text, 0, l.base);
    }
    ctx.restore();
  }

  // ---------- Datos ----------
  const [i0, i1] = z.info;
  const ih = i1 - i0;
  // Raya roja con un rombo, para separar.
  const any = [info.when, info.hour, info.venue, info.place, info.extra].some(Boolean) || data.logo;
  const ry = any ? i0 - 6 : -99;
  const rule = ctx.createLinearGradient(80, 0, W - 80, 0);
  rule.addColorStop(0, `${p.accent}00`);
  rule.addColorStop(0.5, p.accent);
  rule.addColorStop(1, `${p.accent}00`);
  ctx.fillStyle = rule;
  ctx.fillRect(80, ry - 1.5, W - 160, 3);
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.moveTo(W / 2, ry - 10); ctx.lineTo(W / 2 + 10, ry); ctx.lineTo(W / 2, ry + 10); ctx.lineTo(W / 2 - 10, ry);
  ctx.fill();

  let left = 70, right = W - 70;
  if (data.logo) {
    const used = drawVenueLogo(ctx, data.logo, { right, cy: (i0 + i1) / 2 + 8, maxW: 210, maxH: ih * 0.78, pad: 14, radius: 4 });
    left += used + 20;
    right -= used + 20;
  }
  stack(ctx, [
    { text: [info.when, info.hour].filter(Boolean).join('  ·  ').toUpperCase(), font: FONT, max: ih * 0.24, color: p.accent, whole: true },
    { text: (info.venue || '').toUpperCase(), font: FONT, max: ih * 0.36, color: p.light },
    { text: info.place, font: FONT, max: ih * 0.15, color: p.tone },
    { text: info.extra, font: FONT, max: ih * 0.14, color: p.accent },
  ], { x: W / 2, y0: i0 + 14, y1: i1, w: right - left, align: 'center', gap: 0.42, boost: z.boost });

  ctx.drawImage(grain(rng.sub('grain'), W * q, H * q, 0.2), 0, 0, W, H);
  return p.bg;
}
metal.palettes = PALETTES;
metal.fonts = [TITLE, FONT];
