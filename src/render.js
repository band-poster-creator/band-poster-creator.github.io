import { makeCanvas } from './lib/canvas.js';
import { makeRng } from './lib/rng.js';
import { W, FORMATS, zones } from './layout.js';
import { grunge } from './styles/grunge.js';
import { pop } from './styles/pop.js';

// Para añadir un estilo: una función como estas y una entrada aquí.
export const STYLES = {
  grunge: { label: 'Grunge', draw: grunge },
  pop: { label: 'Pop', draw: pop },
};

export async function renderPoster({ style, format, seed, figs, data, width }) {
  const { draw } = STYLES[style];
  const fmt = FORMATS[format];
  // 'Ññ' obliga a cargar también las letras con tilde y la eñe.
  await Promise.all(draw.fonts.map((f) => document.fonts.load(`40px ${f}`, 'AÉÑñ0')));
  const px = width || fmt.px[0];
  const canvas = makeCanvas(px, (px * fmt.px[1]) / fmt.px[0]);
  const ctx = canvas.getContext('2d');
  const scale = px / W;
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = 'high';
  const rng = makeRng(`${style}-${seed}`);
  const z = zones(rng.sub('zones'), fmt, figs);
  canvas.dataset.tint = draw({ ctx, H: z.H, scale, rng, zones: z, figs, data });
  return canvas;
}
