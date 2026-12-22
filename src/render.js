import { makeCanvas } from './lib/canvas.js';
import { makeRng } from './lib/rng.js';
import { W, FORMATS, zones } from './layout.js';
import { grunge } from './styles/grunge.js';
import { pop } from './styles/pop.js';
import { punk } from './styles/punk.js';
import { psych } from './styles/psych.js';
import { synth } from './styles/synth.js';
import { minimal } from './styles/minimal.js';
import { metal } from './styles/metal.js';

// Para añadir un estilo: una función como estas y una entrada aquí.
export const STYLES = {
  grunge: { label: 'Grunge', draw: grunge },
  pop: { label: 'Pop', draw: pop },
  punk: { label: 'Punk', draw: punk },
  psych: { label: 'Psicodelia', draw: psych },
  synth: { label: 'Synthwave', draw: synth },
  minimal: { label: 'Minimal', draw: minimal },
  metal: { label: 'Metal', draw: metal },
};

// moves: retoques a mano por persona, { [id]: { dx, dy, turn, grow, flip } }.
// La copia en espejo se guarda para no rehacerla en cada dibujo.
const mirrors = new WeakMap();
function mirrored(src) {
  if (!mirrors.has(src)) {
    const c = makeCanvas(src.width, src.height);
    const x = c.getContext('2d');
    x.translate(src.width, 0);
    x.scale(-1, 1);
    x.drawImage(src, 0, 0);
    mirrors.set(src, c);
  }
  return mirrors.get(src);
}
// palette: índice de paleta; sin él, la elige la variación.
export async function renderPoster({ style, format, seed, figs, data, width, moves = {}, palette }) {
  const { draw } = STYLES[style];
  const fmt = FORMATS[format];
  // 'ÉÑñ' obliga a cargar también las letras con tilde y la eñe.
  await Promise.all(draw.fonts.map((f) => document.fonts.load(`40px ${f}`, 'AÉÑñ0')));
  const px = width || fmt.px[0];
  const canvas = makeCanvas(px, (px * fmt.px[1]) / fmt.px[0]);
  const ctx = canvas.getContext('2d');
  const scale = px / W;
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = 'high';
  const rng = makeRng(`${style}-${seed}`);
  const people = figs.map((f) => ({ ...f, ...moves[f.id], ...(moves[f.id]?.flip && { src: mirrored(f.src) }) }));
  // Sin sala, lo siguiente que haya ocupa su sitio, en grande.
  const lines = [data.venue, data.place, data.extra].filter(Boolean);
  const [venue = '', place = '', extra = ''] = data.venue ? [data.venue, data.place, data.extra] : lines;
  const info = { ...data, venue, place, extra };
  const rows = data.logo ? 3 : (data.date || data.time ? 1 : 0) + lines.length;
  const z = zones(rng.sub('zones'), fmt, people, rows);
  const tint = draw({ ctx, H: z.H, scale, rng, zones: z, figs: people, data: info, palette });
  return { canvas, tint, people: people.filter((f) => f.box), floor: style === 'minimal' ? Infinity : z.panel };
}
