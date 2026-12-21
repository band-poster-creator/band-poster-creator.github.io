// QR para el póster (por ejemplo, a la web de entradas). Va en el hueco del logo de la sala:
// si hay logo, va encima, sobre su placa, y el QR siempre sobre blanco.
import qrcode from 'qrcode-generator';
import { makeCanvas } from './lib/canvas.js';
import { logoPlate } from './lib/photo.js';

const CELL = 16; // píxeles por módulo: nítido también en el A3
const QUIET = 2; // margen blanco alrededor, en módulos

function code(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const c = makeCanvas((n + QUIET * 2) * CELL, (n + QUIET * 2) * CELL);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) ctx.fillRect((k + QUIET) * CELL, (r + QUIET) * CELL, CELL, CELL);
  return c;
}

// «entradas.com/x» sin https:// se queda en texto y muchos móviles no lo abren como web.
export const asLink = (text) => (/^([\p{L}\d-]+\.)+\p{L}[\p{L}\d-]*(:\d+)?([/?#]\S*)?$/u.test(text) ? `https://${text}` : text);

let last = { logo: null, text: '', mark: null };
// Devuelve lo que los estilos dibujan como logo de la sala.
export function venueMark(logo, text) {
  text = (text || '').trim();
  if (!text) return logo;
  if (last.logo === logo && last.text === text) return last.mark;
  let mark;
  try {
    const q = code(asLink(text));
    if (!logo) mark = q;
    else {
      // El logo encima y el QR debajo: el hueco es bajo y ancho, y así el QR no encoge tanto.
      const s = q.height, gap = s * 0.06;
      const k = Math.min((s * 0.42) / logo.height, s / logo.width);
      const w = logo.width * k, h = logo.height * k;
      mark = makeCanvas(s, Math.round(h + gap + s));
      const ctx = mark.getContext('2d');
      ctx.fillStyle = logoPlate(logo);
      ctx.fillRect(0, 0, s, mark.height);
      ctx.drawImage(logo, (s - w) / 2, 0, w, h);
      ctx.drawImage(q, 0, mark.height - s);
    }
  } catch {
    mark = logo; // demasiado largo para un QR
  }
  last = { logo, text, mark };
  return mark;
}
