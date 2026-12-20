// Reparte el texto en líneas para que llene al máximo una caja de w × h.
export function fitBlock(ctx, text, family, w, h, { gap = 0.1, maxRatio = 2.2 } = {}) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { lines: [], height: 0 };
  ctx.font = `100px ${family}`;
  const measure = (s) => {
    const m = ctx.measureText(s);
    return {
      text: s,
      w: Math.max(1, m.width) / 100,
      asc: m.actualBoundingBoxAscent / 100,
      desc: Math.max(0, m.actualBoundingBoxDescent) / 100,
    };
  };

  let best = null;
  const cuts = Math.min(words.length - 1, 9);
  for (let mask = 0; mask < 1 << cuts; mask++) {
    const parts = [[words[0]]];
    for (let i = 1; i < words.length; i++) {
      if (i <= cuts && mask & (1 << (i - 1))) parts.push([words[i]]);
      else parts[parts.length - 1].push(words[i]);
    }
    if (parts.length > 4) continue;
    const lines = parts.map((p) => measure(p.join(' ')));
    let sizes = lines.map((l) => w / l.w);
    const min = Math.min(...sizes);
    sizes = sizes.map((s) => Math.min(s, min * maxRatio));
    const heights = lines.map((l, i) => (l.asc + l.desc) * sizes[i]);
    const avg = heights.reduce((a, b) => a + b, 0) / lines.length;
    const total = heights.reduce((a, b) => a + b, 0) + gap * avg * (lines.length - 1);
    const k = Math.min(1, h / total);
    const score = lines.reduce((s, l, i) => s + l.w * sizes[i] * k * heights[i] * k, 0);
    if (!best || score > best.score) {
      let y = 0;
      const placed = lines.map((l, i) => {
        const size = sizes[i] * k;
        const line = { text: l.text, size, w: l.w * size, top: y, base: y + l.asc * size, h: heights[i] * k };
        y += heights[i] * k + gap * avg * k;
        return line;
      });
      best = { score, lines: placed, height: total * k, width: Math.max(...placed.map((l) => l.w)) };
    }
  }
  return best;
}

// Tamaño para que una línea quepa en w sin pasar de max.
export function fitSize(ctx, text, family, w, max) {
  ctx.font = `100px ${family}`;
  const m = ctx.measureText(text).width / 100;
  return m ? Math.min(max, w / m) : max;
}

// Parte un texto largo en varias líneas si así queda más grande que encogiéndolo.
export function wrapFit(ctx, text, family, w, max, maxLines = 2) {
  // El símbolo de euro no se separa de su número.
  const words = text.replace(/\s+€/g, '\u00a0€').split(/ +/).filter(Boolean);
  let best = { lines: [text], size: fitSize(ctx, text, family, w, max) };
  for (let n = 2; n <= Math.min(maxLines, words.length); n++) {
    if (best.size > max * 0.6) break;
    // Ancho mínimo con el que caben en n líneas, por búsqueda binaria.
    ctx.font = `100px ${family}`;
    const width = (t) => ctx.measureText(t).width / 100;
    const pack = (limit) => {
      const lines = [];
      for (const word of words) {
        const last = lines.length - 1;
        if (last >= 0 && width(`${lines[last]} ${word}`) <= limit) lines[last] += ` ${word}`;
        else lines.push(word);
      }
      return lines;
    };
    let lo = Math.max(...words.map(width)), hi = width(text);
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      if (pack(mid).length <= n) hi = mid;
      else lo = mid;
    }
    const lines = pack(hi + 1e-6);
    const size = Math.min(max * 0.78, w / Math.max(...lines.map(width)));
    if (size > best.size * 1.15) best = { lines, size };
  }
  return best;
}

const ES = {
  days: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
  months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
};

// `names` trae los días y meses del idioma del póster.
export function parseDate(iso, { days, months } = ES) {
  const [y, m, d] = (iso || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  return {
    weekday: days[new Date(y, m - 1, d).getDay()].toUpperCase(),
    day: String(d),
    month: months[m - 1].toUpperCase(),
    // Tal cual se escriben en una frase: «miércoles», «septiembre» o «Wednesday», «September».
    weekdayName: days[new Date(y, m - 1, d).getDay()],
    monthName: months[m - 1],
  };
}
