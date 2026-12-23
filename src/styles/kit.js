// Piezas comunes a varios estilos.
import { at, makeCanvas, polyPath } from '../lib/canvas.js';
import { logoPlate } from '../lib/photo.js';
import { outline } from '../lib/contour.js';
import { tinted } from '../lib/logo.js';
import { fitSize, wrapFit } from '../lib/text.js';

// Siempre gasta un número del azar: fijar el color no cambia la composición.
export function choose(rng, list, fixed) {
  const random = rng.pick(list);
  return list[fixed] ?? random;
}

export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function facts(d) {
  return {
    when: d.date ? `${d.date.weekday} ${d.date.day} ${d.date.month}` : '',
    hour: d.hour ?? (d.time ? `${d.time} H` : ''),
    venue: d.venue, place: d.place, extra: d.extra,
  };
}

// Texto centrado en vertical por la altura de las mayúsculas.
export function midText(ctx, str, x, cy) {
  ctx.fillText(str, x, cy + ctx.measureText('H').actualBoundingBoxAscent / 2);
}

// Líneas apiladas que se ajustan a una caja; las largas se parten.
// lines: { text, font, max, color, whole }; `whole` no se parte nunca.
export function stack(ctx, lines, { x, y0, y1, w, align = 'left', gap = 0.3, boost = 1, paint }) {
  const list = lines.filter((l) => l.text).flatMap((l) => {
    const { lines: parts, size } = wrapFit(ctx, l.text, l.font, w, l.max * boost, l.whole ? 1 : 2);
    return parts.map((text, i) => ({ ...l, text, size, gap: i ? 0.26 : gap }));
  });
  if (!list.length) return;
  const height = () => list.reduce((s, l, i) => s + l.size * (0.76 + (i ? l.gap : 0)), 0);
  const k = Math.min(1, (y1 - y0) / height());
  for (const l of list) l.size *= k;
  let y = y0 + (y1 - y0 - height()) / 2;
  ctx.textAlign = align;
  list.forEach((l, i) => {
    y += l.size * (i ? l.gap : 0);
    ctx.font = `${l.size}px ${l.font}`;
    ctx.fillStyle = l.color;
    const base = y + l.size * 0.74;
    if (paint) paint(l, x, base);
    else ctx.fillText(l.text, x, base);
    y += l.size * 0.76;
  });
}

// Dirección y extras: juntos en una línea si caben bien; si no, por separado y partidos.
export function smallLines(ctx, info, font, w, max, joint) {
  const parts = [info.place, info.extra].filter(Boolean);
  const all = parts.join(joint);
  if (!all) return [];
  // Juntos solo si caben casi a su tamaño; si no, cada uno en su línea y más grande.
  if (fitSize(ctx, all, font, w, max) > max * 0.85) return [all];
  return parts.flatMap((t) => wrapFit(ctx, t, font, w, max).lines);
}

// Reparte filas de alturas relativas para que nunca se salgan del alto disponible.
export function fitRows(heights, gap) {
  const total = heights.reduce((a, b) => a + b, 0) + gap * (heights.length - 1);
  const k = Math.min(1, 1 / total);
  return { k, total: total * k };
}

// Logo de la banda: entintado si es de un tono; con borde si tiene colores.
export function drawBandLogo(ctx, logo, box, rot, color, plate) {
  at(ctx, box.x + box.w / 2, box.y + box.h / 2, rot, () => {
    ctx.translate(-box.w / 2, -box.h / 2);
    if (!logo.mono) {
      ctx.fillStyle = plate || logoPlate(logo.canvas);
      ctx.beginPath();
      for (const loop of outline(logo.canvas, box.w, box.h, 11, 2, 0)) polyPath(ctx, loop);
      ctx.fill();
    }
    ctx.drawImage(logo.mono ? tinted(logo.canvas, color) : logo.canvas, 0, 0, box.w, box.h);
  });
}

// Logo de la sala sobre su placa. Devuelve el ancho ocupado.
export function drawVenueLogo(ctx, logo, { right, cy, maxW, maxH, rot = 0, pad = 14, radius = 0, under }) {
  const k = Math.min((maxW - pad * 2) / logo.width, (maxH - pad * 2) / logo.height);
  const w = logo.width * k, h = logo.height * k;
  at(ctx, right - w / 2 - pad, cy, rot, () => {
    if (under) under(w + pad * 2, h + pad * 2);
    ctx.fillStyle = logoPlate(logo);
    ctx.beginPath();
    ctx.roundRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 2, radius);
    ctx.fill();
    ctx.drawImage(logo, -w / 2, -h / 2, w, h);
  });
  return w + pad * 2;
}

export function layer(W, H, scale) {
  const c = makeCanvas(W * scale, H * scale);
  const x = c.getContext('2d');
  x.scale(scale, scale);
  return [c, x];
}
