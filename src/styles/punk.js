// Fanzine punk: fotocopia quemada, tijeras y una tinta chillona.
import { W, groupLayout, gridLayout, figureInCell, turnFigure, titleBoxes } from '../layout.js';
import { hexToRgb, polyPath, at, smoothstep } from '../lib/canvas.js';
import { treat, fullCrop, coverCrop } from '../lib/photo.js';
import { wear, grain } from '../lib/noise.js';
import { outline } from '../lib/contour.js';
import { fitSize } from '../lib/text.js';
import { choose, mix, facts, midText, smallLines, fitRows, drawBandLogo, drawVenueLogo, layer } from './kit.js';

const TYPE = '"Special Elite"';
const LETTERS = ['Anton', '"Bowlby One"', TYPE, '"Archivo Black"', '"Permanent Marker"'];
const INK = '#0c0b0b', PAPER = '#f5f2e9';

const PALETTES = [
  { bg: '#f5f2e9', accent: '#ff2b86' },
  { bg: '#f6ec25', accent: '#ff3d1f' },
  { bg: '#ff4d9d', accent: '#f6ec25' },
  { bg: '#0c0b0b', accent: '#3fe060' },
  { bg: '#35d66a', accent: '#ff2b86' },
  { bg: '#ff5a1f', accent: '#5ad9ff' },
];

// Reparte letras sueltas en líneas para que salgan lo más grandes posible.
// Letras tal como se ven: un emoji compuesto (👨‍🎤, banderas) es un solo recorte.
const graphemes = new Intl.Segmenter();
const chars = (s) => Array.from(graphemes.segment(s), (g) => g.segment);

function fitLetters(text, w, h, aspect) {
  const words = text.split(/\s+/).filter(Boolean);
  let best = { size: 0, lines: [] };
  const cuts = Math.min(words.length - 1, 9);
  for (let mask = 0; mask < 1 << Math.max(0, cuts); mask++) {
    const lines = [words[0] || ''];
    for (let i = 1; i < words.length; i++) {
      if (i <= cuts && mask & (1 << (i - 1))) lines.push(words[i]);
      else lines[lines.length - 1] += ` ${words[i]}`;
    }
    const size = Math.min(w / (Math.max(...lines.map((l) => chars(l).length)) * aspect), h / (lines.length * 1.1));
    if (size > best.size) best = { size, lines };
  }
  return best;
}

export function punk({ ctx, H, scale, rng, zones: z, figs, data, palette }) {
  const p = choose(rng, PALETTES, palette);
  const q = Math.min(1, scale * 1.5);
  const dark = p.bg === INK;
  const info = facts(data);

  // Recorte a tijera: cuatro lados rectos que no llegan a ser un rectángulo.
  const cut = (r, w, h, k = 0.05) => {
    const j = () => r.f(-k, k) * Math.min(w, h);
    return [[-w / 2 + j(), -h / 2 + j()], [w / 2 + j(), -h / 2 + j()], [w / 2 + j(), h / 2 + j()], [-w / 2 + j(), h / 2 + j()]];
  };
  const scrap = (r, w, h, color, k) => {
    const pts = cut(r, w, h, k);
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath();
    polyPath(ctx, pts.map(([x, y]) => [x + 4, y + 5]));
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    polyPath(ctx, pts);
    ctx.fill();
    return pts;
  };

  const ink = hexToRgb(INK);
  const photo = (r, src, crop, w, h, paper) => {
    const light = hexToRgb(paper);
    const cols = Math.ceil(w * scale) + 1;
    const noise = new Float32Array(4096).map(() => r.f(-0.13, 0.13));
    const k = (Math.PI * 2) / (4.6 * Math.max(scale, 0.65));
    return treat(src, crop, w * scale, h * scale, (l, x, y) => {
      const line = Math.sin((x * 0.35 + y) * k) * 0.13;
      return mix(ink, light, smoothstep(0.4, 0.5, l + line + noise[(y * cols * 7 + x * 31) & 4095]));
    });
  };

  // ---------- Fondo: hoja llena de texto repetido ----------
  const r = rng.sub('bg');
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  const words = [data.band, info.venue, info.when, info.hour].filter(Boolean).join('  /  ') || data.live || 'EN DIRECTO';
  at(ctx, W / 2, H / 2, r.f(-0.35, 0.35), () => {
    ctx.fillStyle = dark ? PAPER : INK;
    ctx.globalAlpha = 0.16;
    ctx.font = `21px ${TYPE}`;
    ctx.textAlign = 'left';
    const line = `${words}  /  `.toUpperCase().repeat(Math.ceil(120 / words.length) + 1);
    for (let y = -H; y < H; y += 27) ctx.fillText(line, -W * 1.1 - r.f(0, 260), y);
    ctx.globalAlpha = 1;
  });
  // Las personas se colocan antes que los papeles de detrás, para que estos no asomen
  // vacíos por encima de un grupo bajito (fotos apaisadas). Se mide sin lo arrastrado
  // a mano, para que los papeles no salten al mover a alguien.
  const f = rng.sub('figs');
  const papers = f.shuffle([PAPER, p.accent, PAPER, p.bg === PAPER || dark ? p.accent : p.bg]);
  const group = z.grid ? [] : groupLayout(f, f.shuffle(figs), z.figs);
  let groupTop = z.figs[0];
  if (!z.grid) {
    const top = Math.max(z.figs[0], Math.min(z.figs[1], ...group.map((b) => b.y - (b.fig.dy || 0))) - 30);
    groupTop = top;
    const fh = z.figs[1] - top, mid = (top + z.figs[1]) / 2;
    at(ctx, W / 2 + r.f(-90, 90), mid + fh * 0.08, r.f(-0.16, 0.16), () => scrap(r, r.f(820, 960), fh * 0.8, dark ? PAPER : INK, 0.08));
    at(ctx, W / 2 + r.f(-160, 160), mid + fh * 0.02, r.f(-0.22, 0.22), () => scrap(r, r.f(560, 760), fh * 0.82, p.accent, 0.1));
  }

  // ---------- Título: nota de rescate ----------
  const drawTitle = () => {
    const t = rng.sub('title');
    // Con el título arriba y un grupo bajito, el título baja y crece hasta el grupo: sin hueco vacío.
    const [t0, t1] = z.title;
    const room = z.titleTop && !z.grid ? [t0, Math.min(t0 + (t1 - t0) * 1.7, Math.max(t1, groupTop - 20))] : z.title;
    const boxes = titleBoxes(room, data.bandLogo, data.band);
    if (boxes.logo) drawBandLogo(ctx, data.bandLogo, boxes.logo, t.f(-0.05, 0.05), z.titleTop && !dark ? INK : PAPER, PAPER);
    if (!boxes.text || !data.band) return;
    const { cx, w, y0, y1 } = boxes.text;
    const aspect = 0.76;
    const { size, lines } = fitLetters(data.band.toUpperCase(), w, (y1 - y0) * 0.94, aspect);
    const looks = [[PAPER, INK], [INK, PAPER], [p.accent, INK], ['#fff', INK], [INK, p.accent]];
    let last = -1;
    lines.forEach((line, i) => {
      const y = (y0 + y1) / 2 + (i - (lines.length - 1) / 2) * size * 1.1;
      const letters = chars(line);
      letters.forEach((ch, c) => {
        if (ch === ' ') return;
        let look = t.i(0, looks.length - 1);
        if (look === last) look = (look + 1) % looks.length;
        last = look;
        const [back, front] = looks[look];
        const s = size * t.f(0.88, 1.06);
        at(ctx, cx + (c - (letters.length - 1) / 2) * size * aspect, y + t.f(-0.05, 0.05) * size, t.f(-0.13, 0.13), () => {
          scrap(t, s * 0.8, s * 1.02, back, 0.07);
          const font = t.pick(LETTERS);
          ctx.font = `${fitSize(ctx, ch, font, s * 0.64, s * 0.86)}px ${font}`;
          ctx.fillStyle = front;
          ctx.textAlign = 'center';
          const m = ctx.measureText(ch);
          ctx.fillText(ch, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
        });
      });
    });
  };
  if (z.titleTop && z.grid) drawTitle();

  // ---------- Fotos ----------
  if (z.grid) {
    gridLayout(f.shuffle(figs), z.figs, 30, 4).forEach((cell, i) => {
      const { x, y, w, h, fig } = cell;
      const c = papers[i % papers.length];
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(f.f(-0.05, 0.05));
      const pts = scrap(f, w, h, c, 0.04);
      ctx.beginPath();
      polyPath(ctx, pts);
      ctx.clip();
      ctx.translate(-w / 2, -h / 2);
      const b = figureInCell(cell);
      turnFigure(ctx, b);
      ctx.drawImage(photo(f, fig.src, fullCrop(fig.src), b.w, b.h, c === PAPER ? PAPER : '#ffffff'), b.x, b.y, b.w, b.h);
      ctx.restore();
    });
  } else {
    group.forEach((b, i) => {
      const { src, cut: isCut } = b.fig;
      at(ctx, b.x + b.w / 2, b.y + b.h, b.rot * 1.0, () => {
        ctx.translate(-b.w / 2, -b.h);
        const loops = isCut ? outline(src, b.w, b.h, 13, 9) : [cut(f, b.w + 26, b.h + 26, 0.04).map(([x, y]) => [x + b.w / 2, y + b.h / 2])];
        for (const [d, color] of [[7, dark ? p.accent : INK], [0, PAPER]]) {
          ctx.fillStyle = color;
          ctx.beginPath();
          for (const l of loops) polyPath(ctx, l.map(([x, y]) => [x + d, y + d]));
          ctx.fill();
        }
        const crop = isCut ? fullCrop(src) : coverCrop(src, b.w / b.h);
        ctx.drawImage(photo(f, src, crop, b.w, b.h, i % 3 === 1 ? p.accent : PAPER), 0, 0, b.w, b.h);
      });
    });
  }

  // ---------- Banda negra y datos ----------
  const n = rng.sub('info');
  const [s1, s2] = n.chance(0.5) ? [-26, 22] : [22, -26];
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  polyPath(ctx, [[0, z.panel + s1 - 16], [W, z.panel + s2 - 10], [W, H], [0, H]]);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  polyPath(ctx, [[0, z.panel + s1], [W, z.panel + s2], [W, H], [0, H]]);
  ctx.fill();
  if (!(z.titleTop && z.grid)) drawTitle();

  // ---------- Fotocopiadora sucia ----------
  const o = rng.sub('dirt');
  const [c, x] = layer(W, H, scale);
  x.fillStyle = PAPER;
  x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(wear(o, W, Math.max(H, W), 0.36, q), 0, 0, W, Math.max(H, W));
  ctx.globalAlpha = 0.55;
  ctx.drawImage(c, 0, 0, W, H);
  ctx.globalAlpha = 1;
  c.width = 0;
  ctx.fillStyle = 'rgba(0,0,0,.5)';
  for (let i = 0; i < 70; i++) ctx.fillRect(o.f(0, W), o.f(0, H), o.f(1, 4), o.f(1, 4));
  ctx.drawImage(grain(o, W * q, H * q, 0.16), 0, 0, W, H);

  // ---------- Datos, encima de la suciedad ----------
  const [i0, i1] = z.info;
  const ih = i1 - i0, cy = (i0 + i1) / 2;
  let left = 48, right = W - 48;
  if (data.logo) right -= drawVenueLogo(ctx, data.logo, { right, cy, maxW: 225, maxH: ih * 0.85, rot: n.f(-0.08, 0.08) }) + 26;
  if (data.date) {
    const s = Math.min(ih * 0.94, 235);
    at(ctx, left + s / 2, cy, n.f(-0.07, 0.07), () => {
      scrap(n, s, s, p.accent, 0.03);
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.font = `${fitSize(ctx, data.date.weekday, TYPE, s * 0.84, s * 0.17)}px ${TYPE}`;
      midText(ctx, data.date.weekday, 0, -s * 0.36);
      ctx.font = `${s * 0.56}px Anton`;
      midText(ctx, data.date.day, 0, -s * 0.01);
      ctx.font = `${fitSize(ctx, data.date.month, TYPE, s * 0.84, s * 0.17)}px ${TYPE}`;
      midText(ctx, data.date.month, 0, s * 0.37);
    });
    left += s + 28;
  }
  // Con sala, la hora va a su lado: una fila menos y más sitio para lo demás.
  const beside = !!(info.hour && info.venue) && (() => {
    // Solo si la sala cabe casi a su tamaño con la hora al lado.
    const vs = ih * 0.36 * 0.74 * 0.8;
    ctx.font = `${vs}px Anton`;
    const vw = ctx.measureText(info.venue.toUpperCase()).width + 30;
    ctx.font = `${vs * 0.74}px "Archivo Black"`;
    return vw + ctx.measureText(info.hour).width + 26 + 18 <= right - left - 30;
  })();
  const rows = [
    info.hour && !beside && [info.hour, '"Archivo Black"', 0.26, PAPER, INK],
    info.venue && [info.venue.toUpperCase(), 'Anton', 0.36, '#ffffff', INK, beside && info.hour],
    ...smallLines(ctx, info, TYPE, right - left - 30, ih * 0.14, '  /  ').map((text) => [text, TYPE, 0.19, p.accent, INK]),
  ].filter(Boolean);
  for (const row of rows) row[2] *= z.boost;
  const { k: squeeze, total } = fitRows(rows.map((row) => row[2]), 0.04);
  let y = cy - (total * ih) / 2;
  for (const [text, font, k, back, front, hour] of rows) {
    const h = ih * k * squeeze;
    let room = right - left - 30;
    if (hour) {
      // La hora, más baja que la sala y a su derecha; la sala se ajusta a lo que queda.
      const hh = h * 0.74;
      const hs = fitSize(ctx, hour, '"Archivo Black"', room * 0.42, hh * 0.74);
      ctx.font = `${hs}px "Archivo Black"`;
      const hw = ctx.measureText(hour).width + 26;
      room -= hw + 18;
      ctx.font = `100px ${font}`;
      const vs = fitSize(ctx, text, font, room, h * 0.74);
      ctx.font = `${vs}px ${font}`;
      const vw = ctx.measureText(text).width + 30;
      at(ctx, left + vw + 18 + hw / 2, y + h / 2, n.f(-0.04, 0.04), () => {
        scrap(n, hw, hh, PAPER, 0.05);
        ctx.font = `${hs}px "Archivo Black"`;
        ctx.fillStyle = INK;
        ctx.textAlign = 'center';
        midText(ctx, hour, 0, 0);
      });
    }
    ctx.font = `100px ${font}`;
    const size = fitSize(ctx, text, font, room, h * 0.74);
    ctx.font = `${size}px ${font}`;
    const w = ctx.measureText(text).width + 30;
    at(ctx, left + w / 2, y + h / 2, n.f(-0.022, 0.022), () => {
      scrap(n, w, h, back, 0.05);
      ctx.font = `${size}px ${font}`;
      ctx.fillStyle = front;
      ctx.textAlign = 'center';
      midText(ctx, text, 0, 0);
    });
    y += h + ih * 0.04 * squeeze;
  }

  return p.bg === INK || p.bg === PAPER ? p.accent : p.bg;
}
punk.palettes = PALETTES;
punk.fonts = LETTERS;
