import { W, groupLayout, gridLayout, figureInCell, turnFigure, titleBoxes } from '../layout.js';
import { makeCanvas, hexToRgb, polyPath, setShadow, clearShadow, at, smoothstep } from '../lib/canvas.js';
import { treat, fullCrop, coverCrop, logoPlate } from '../lib/photo.js';
import { stains, wear, grain } from '../lib/noise.js';
import { outline } from '../lib/contour.js';
import { choose, smallLines, fitRows } from './kit.js';
import { tinted } from '../lib/logo.js';
import { fitBlock, fitSize } from '../lib/text.js';

const TITLE_FONTS = ['Anton', '"Permanent Marker"', 'Anton'];
const MARKER = '"Permanent Marker"';
const TYPE = '"Special Elite"';

const PALETTES = [
  { bg: '#cfc8b8', ink: '#15130f', paper: '#f1ece0', accent: '#b3201b', over: '#f1ece0' },
  { bg: '#d9a520', ink: '#17130a', paper: '#f3ecd8', accent: '#17130a' },
  { bg: '#5f7a70', ink: '#0f1513', paper: '#ebe6d6', accent: '#d8c63a' },
  { bg: '#1b1a19', ink: '#0f0e0e', paper: '#e6e0d2', accent: '#c8451c', over: '#e6e0d2', dark: true },
  { bg: '#a8301f', ink: '#140c0a', paper: '#efe6d4', accent: '#140c0a', over: '#efe6d4' },
  { bg: '#93a0ab', ink: '#12161a', paper: '#edeae2', accent: '#d6471f' },
];

// Contorno de papel rasgado a mano alrededor de un rectángulo.
function torn(rng, x, y, w, h, rough) {
  const pts = [];
  const side = (x1, y1, x2, y2, nx, ny) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(3, Math.round(len / 9));
    let drift = 0;
    for (let i = 0; i < n; i++) {
      drift = drift * 0.82 + rng.f(-1, 1) * rough * 0.5;
      const j = drift + rng.f(-0.25, 0.25) * rough;
      const t = i / n;
      pts.push([x1 + (x2 - x1) * t + nx * j, y1 + (y2 - y1) * t + ny * j]);
    }
  };
  side(x, y, x + w, y, 0, 1);
  side(x + w, y, x + w, y + h, 1, 0);
  side(x + w, y + h, x, y + h, 0, 1);
  side(x, y + h, x, y, 1, 0);
  return pts;
}

export function grunge({ ctx, H, scale, rng, zones: z, figs, data, palette }) {
  const q = Math.min(1, scale * 1.5);
  const p = choose(rng, PALETTES, palette);
  const titleFont = rng.pick(TITLE_FONTS);
  const wearTex = wear(rng.sub('wear'), W, Math.max(H, W), 0.5, q);

  // Capa aparte a la que se le comen trozos de tinta antes de pegarla.
  const worn = (amount, draw) => {
    const c = makeCanvas(W * scale, H * scale);
    const x = c.getContext('2d');
    x.scale(scale, scale);
    draw(x);
    x.globalCompositeOperation = 'destination-out';
    x.globalAlpha = amount;
    x.drawImage(wearTex, 0, 0, W, Math.max(H, W));
    ctx.drawImage(c, 0, 0, W, H);
    c.width = 0; // libera memoria ya: en A3 cada capa pesa mucho para un móvil
  };

  const sheet = (r, x, y, w, h, color, rough = 9, edge = p.paper) => {
    ctx.save();
    setShadow(ctx, scale, 'rgba(0,0,0,.45)', 14, 3, 6);
    ctx.fillStyle = edge;
    ctx.beginPath();
    polyPath(ctx, torn(r, x - 5, y - 5, w + 10, h + 10, rough));
    ctx.fill();
    clearShadow(ctx);
    ctx.fillStyle = color;
    ctx.beginPath();
    polyPath(ctx, torn(r, x, y, w, h, rough));
    ctx.fill();
    ctx.restore();
  };

  const tape = (r, x, y, len, rot) =>
    at(ctx, x, y, rot, () => {
      const h = 34;
      const pts = [];
      for (let i = 0; i <= 6; i++) pts.push([-len / 2 + (i % 2 ? 4 : 0), -h / 2 + (h * i) / 6]);
      for (let i = 6; i >= 0; i--) pts.push([len / 2 - (i % 2 ? 4 : 0), -h / 2 + (h * i) / 6]);
      setShadow(ctx, scale, 'rgba(0,0,0,.25)', 5, 1, 2);
      ctx.fillStyle = 'rgba(226,210,160,.72)';
      ctx.beginPath();
      polyPath(ctx, pts);
      ctx.fill();
      clearShadow(ctx);
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.fillRect(-len / 2 + 5, -h / 2 + r.f(4, 12), len - 10, r.f(5, 10));
    });

  const splat = (r, x, y, size, color) => {
    ctx.fillStyle = color;
    const n = r.i(14, 22);
    const blob = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, d = size * (r.chance(0.25) ? r.f(1.1, 1.7) : r.f(0.6, 0.85));
      blob.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
    }
    ctx.beginPath();
    blob.forEach((q, i) => {
      const nx = blob[(i + 1) % n];
      const m = [(q[0] + nx[0]) / 2, (q[1] + nx[1]) / 2];
      i ? ctx.quadraticCurveTo(...q, ...m) : ctx.moveTo(...m);
    });
    ctx.fill();
    for (let i = 0; i < 26; i++) {
      const a = r.f(0, Math.PI * 2), d = size * r.f(1.1, 3.4), s = size * r.f(0.02, 0.15);
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, s * r.f(1, 2.2), s, a, 0, 7);
      ctx.fill();
    }
  };

  // Brochazo seco: muchas cerdas paralelas con tinta irregular.
  const brush = (r, x, y, len, thick, rot, color) =>
    at(ctx, x, y, rot, () => {
      ctx.strokeStyle = color;
      for (let i = 0; i < 70; i++) {
        const v = r.f(-0.5, 0.5);
        ctx.globalAlpha = r.f(0.35, 0.95);
        ctx.lineWidth = r.f(0.6, thick / 18);
        ctx.beginPath();
        ctx.moveTo(-len / 2 + r.f(0, len * 0.12), v * thick);
        ctx.quadraticCurveTo(0, v * thick + r.f(-8, 8), len / 2 - r.f(0, len * (0.1 + Math.abs(v) * 0.5)), v * thick + r.f(-5, 5));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });

  const ink = hexToRgb(p.ink), paper = hexToRgb(p.paper);
  const photo = (r, src, crop, w, h) => {
    const g = 2.2 * scale > 2 ? 2 : 1;
    const cols = Math.ceil((w * scale) / g) + 1;
    const noise = new Float32Array(cols * (Math.ceil((h * scale) / g) + 1)).map(() => r.f(-0.17, 0.17));
    return treat(src, crop, w * scale, h * scale, (l, x, y) => {
      const t = smoothstep(0.14, 0.86, l + noise[((y / g) | 0) * cols + ((x / g) | 0)] * (1.15 - l));
      return [ink[0] + (paper[0] - ink[0]) * t, ink[1] + (paper[1] - ink[1]) * t, ink[2] + (paper[2] - ink[2]) * t];
    });
  };

  // ---------- Fondo ----------
  const r = rng.sub('bg');
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  const figH = z.figs[1] - z.figs[0];
  if (!z.grid) {
    const tone = p.dark ? p.accent : r.chance(0.5) ? p.paper : p.accent;
    at(ctx, W / 2 + r.f(-60, 60), (z.figs[0] + z.figs[1]) / 2, r.f(-0.09, 0.09), () =>
      sheet(r, -r.f(390, 440), -figH * 0.4, r.f(780, 880), figH * 0.86, tone, 14));
    brush(r, r.f(250, 750), z.figs[0] + figH * r.f(0.25, 0.6), r.f(800, 1100), r.f(90, 190), r.f(-0.5, 0.5), tone === p.ink || tone === p.accent ? p.paper : p.ink);
  }
  splat(r, r.pick([r.f(40, 200), r.f(800, 960)]), z.figs[0] + figH * r.f(0.1, 0.5), r.f(24, 46), p.dark ? p.paper : p.ink);
  ctx.drawImage(stains(rng.sub('stains'), W, H, p.dark ? [120, 110, 95] : [40, 28, 12], 0.5, q), 0, 0, W, H);

  // ---------- Título ----------
  const drawTitle = () => {
    const t = rng.sub('title');
    const boxes = titleBoxes(z.title, data.bandLogo, data.band);
    const { cx: mid, w: boxW, y0, y1 } = boxes.text || { cx: W / 2, w: W, y0: 0, y1: 0 };
    const block = fitBlock(ctx, boxes.text ? data.band.toUpperCase() : '', titleFont, boxW, (y1 - y0) * 0.92, { gap: titleFont === 'Anton' ? 0.09 : 0.02 });
    const overPanel = !z.titleTop;
    const color = overPanel ? p.over || (p.accent === p.ink ? p.bg : p.accent) : p.dark ? p.paper : p.ink;
    const top = y0 + (y1 - y0 - block.height) / 2;
    const offset = !overPanel && !p.dark && p.accent !== p.ink;
    if (boxes.logo) {
      const { x: lx, y: ly, w, h } = boxes.logo;
      const { canvas, mono } = data.bandLogo;
      const l = rng.sub('bandLogo');
      const rot = l.f(-0.03, 0.03);
      const place = (x, fn) => at(x, lx + w / 2, ly + h / 2, rot, () => { x.translate(-w / 2, -h / 2); fn(); });
      if (mono) {
        worn(0.95, (x) => place(x, () => {
          if (offset) x.drawImage(tinted(canvas, p.accent), 5, 4, w, h);
          x.drawImage(tinted(canvas, color), 0, 0, w, h);
        }));
      } else {
        place(ctx, () => {
          ctx.save();
          setShadow(ctx, scale, 'rgba(0,0,0,.5)', 14, 4, 6);
          ctx.fillStyle = logoPlate(canvas) === '#ffffff' ? p.paper : p.ink;
          ctx.beginPath();
          for (const loop of outline(canvas, w, h, 12, 4, 0)) polyPath(ctx, loop);
          ctx.fill();
          ctx.restore();
        });
        worn(0.6, (x) => place(x, () => x.drawImage(canvas, 0, 0, w, h)));
      }
    }
    if (!block.lines.length) return;
    // La letra pequeña aguanta menos desgaste antes de dejar de leerse.
    const small = Math.min(...block.lines.map((l) => l.size));
    worn(small < 70 ? 0.4 : small < 110 ? 0.7 : 0.92, (x) => {
      x.textAlign = 'left';
      block.lines.forEach((line) => {
        x.font = `${line.size}px ${titleFont}`;
        at(x, mid, top + line.base, t.f(-0.022, 0.022), () => {
          let cx = -line.w / 2;
          for (const ch of line.text) {
            const jitter = line.size * 0.018;
            at(x, cx, t.f(-jitter, jitter), t.f(-0.02, 0.02), () => {
              if (offset) {
                x.fillStyle = p.accent;
                x.fillText(ch, line.size * 0.035, line.size * 0.03);
              }
              x.fillStyle = color;
              x.fillText(ch, 0, 0);
            });
            cx += x.measureText(ch).width;
          }
        });
      });
    });
  };
  if (z.titleTop) drawTitle();

  // ---------- Fotos ----------
  const f = rng.sub('figs');
  if (z.grid) {
    gridLayout(f.shuffle(figs), z.figs, 35, 16).forEach((cell, i) => {
      const { fig, x, y, w, h } = cell;
      const colors = p.dark ? [p.accent, p.paper] : [p.accent, p.paper, p.ink === p.accent ? p.bg : p.ink];
      at(ctx, x + w / 2, y + h / 2, f.f(-0.022, 0.022), () => {
        ctx.translate(-w / 2, -h / 2);
        const c = colors[i % colors.length];
        const edge = torn(f, 0, 0, w, h, 9);
        sheet(f, 0, 0, w, h, c, 9);
        ctx.save();
        ctx.beginPath();
        polyPath(ctx, edge);
        ctx.clip();
        if (fig.cut) brush(f, w / 2, h * 0.35, w * 1.1, h * 0.3, f.f(-0.5, 0.5), c === p.paper ? p.bg : p.paper);
        const q = figureInCell(cell);
        turnFigure(ctx, q);
        ctx.drawImage(photo(f, fig.src, fullCrop(fig.src), q.w, q.h), q.x, q.y, q.w, q.h);
        ctx.restore();
        if (f.chance(0.6)) tape(f, w / 2 + f.f(-w * 0.2, w * 0.2), 2, f.f(100, 140), f.f(-0.15, 0.15));
      });
    });
  } else {
    for (const q of groupLayout(f, f.shuffle(figs), z.figs)) {
      at(ctx, q.x + q.w / 2, q.y + q.h, q.rot, () => {
        ctx.translate(-q.w / 2, -q.h);
        const { src, cut } = q.fig;
        ctx.save();
        setShadow(ctx, scale, 'rgba(0,0,0,.5)', 16, 5, 7);
        ctx.fillStyle = p.paper;
        ctx.beginPath();
        if (cut) for (const loop of outline(src, q.w, q.h, 11, 5)) polyPath(ctx, loop.map(([x, y]) => [x + f.f(-2, 2), y + f.f(-2, 2)]));
        else polyPath(ctx, torn(f, -10, -10, q.w + 20, q.h + 20, 10));
        ctx.fill();
        ctx.restore();
        if (cut) ctx.drawImage(photo(f, src, fullCrop(src), q.w, q.h), 0, 0, q.w, q.h);
        else {
          ctx.save();
          ctx.beginPath();
          polyPath(ctx, torn(f, 0, 0, q.w, q.h, 7));
          ctx.clip();
          ctx.drawImage(photo(f, src, coverCrop(src, q.w / q.h), q.w, q.h), 0, 0, q.w, q.h);
          ctx.restore();
          tape(f, q.w / 2 + f.f(-40, 40), -4, f.f(110, 150), f.f(-0.2, 0.2));
        }
      });
    }
  }

  // ---------- Panel inferior ----------
  const b = rng.sub('panel');
  sheet(b, -30, z.panel, W + 60, H - z.panel + 60, z.titleTop && p.dark ? p.accent : p.ink, 13);
  if (!z.titleTop) drawTitle();

  // ---------- Datos ----------
  const n = rng.sub('info');
  const [i0, i1] = z.info;
  const ih = i1 - i0;
  const left = 50;
  const avail = W - left * 2 - (data.logo ? 265 : 0);
  const strip = (text, font, x, y, maxW, h, bg, fg) => {
    const size = fitSize(ctx, text, font, maxW - 36, h * 0.72);
    ctx.font = `${size}px ${font}`;
    const w = ctx.measureText(text).width + 36;
    at(ctx, x + w / 2, y + h / 2, n.f(-0.016, 0.016), () => {
      sheet(n, -w / 2, -h / 2, w, h, bg, 4, bg);
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      const m = ctx.measureText(text);
      ctx.fillText(text, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    });
    return w;
  };
  const light = p.accent === p.ink ? p.bg : p.accent;
  const date = data.date && `${data.date.weekday} ${data.date.day} ${data.date.month}`;
  const rows = [
    (date || data.time) && [0.36, (y, h) => {
      const timeText = data.time && (data.hour ?? `${data.time} H`);
      const w = date ? strip(date, MARKER, left, y, timeText ? avail * 0.7 : avail, h, p.paper, p.ink) : 0;
      if (timeText) strip(timeText, MARKER, left + (w ? w + 12 : 0), y, avail - w - 12, h, z.titleTop && p.dark ? p.ink : light, z.titleTop && p.dark ? p.paper : p.ink);
    }],
    data.venue && [0.32, (y, h) => strip(data.venue.toUpperCase(), 'Anton', left, y, avail, h, p.paper, p.ink)],
    ...smallLines(ctx, data, TYPE, avail - 36, ih * 0.145, '  ·  ').map((text) => [0.2, (y, h) => strip(text, TYPE, left, y, avail, h, p.paper, p.ink)]),
  ].filter(Boolean);
  for (const row of rows) row[0] *= z.boost;
  const { k: squeeze, total } = fitRows(rows.map(([k]) => k), 0.05);
  let y = i0 + (ih - total * ih) / 2;
  for (const [k, draw] of rows) {
    draw(y, ih * k * squeeze);
    y += ih * (k + 0.05) * squeeze;
  }
  if (data.logo) {
    const k = Math.min(215 / data.logo.width, (ih * 0.78) / data.logo.height);
    const w = data.logo.width * k, h = data.logo.height * k;
    at(ctx, W - left - 122, i0 + ih / 2, n.f(-0.07, 0.07), () => {
      sheet(n, -w / 2 - 14, -h / 2 - 14, w + 28, h + 28, logoPlate(data.logo), 5);
      ctx.drawImage(data.logo, -w / 2, -h / 2, w, h);
      tape(n, 0, -h / 2 - 14, 95, n.f(-0.15, 0.15));
    });
  }

  // ---------- Desgaste general ----------
  const o = rng.sub('wear2');
  ctx.strokeStyle = 'rgba(255,255,255,.3)';
  for (let i = 0; i < 16; i++) {
    const x = o.f(0, W), y2 = o.f(0, H), l = o.f(30, 190), a = o.f(1.2, 1.9);
    ctx.lineWidth = o.f(0.4, 1.3);
    ctx.beginPath();
    ctx.moveTo(x, y2);
    ctx.lineTo(x + Math.cos(a) * l, y2 + Math.sin(a) * l);
    ctx.stroke();
  }
  // Marcas de haber estado doblado.
  for (const [x1, y1, x2, y2] of [[0, H / 2, W, H / 2], [W / 2, 0, W / 2, H]]) {
    const g = x1 === x2 ? ctx.createLinearGradient(x1 - 7, 0, x1 + 7, 0) : ctx.createLinearGradient(0, y1 - 7, 0, y1 + 7);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.45, 'rgba(0,0,0,.16)');
    g.addColorStop(0.55, 'rgba(255,255,255,.2)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    x1 === x2 ? ctx.fillRect(x1 - 7, 0, 14, H) : ctx.fillRect(0, y1 - 7, W, 14);
  }
  ctx.drawImage(grain(rng.sub('grain'), W * q, H * q, 0.22), 0, 0, W, H);
  return p.bg;
}
grunge.palettes = PALETTES;
grunge.fonts = ['Anton', MARKER, TYPE];
