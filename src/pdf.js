// PDF de una página A3 con el póster a sangre, sin librerías: una imagen JPEG y poco más.
// Lleva 3 mm de sangrado por lado: la imagen se amplía un poco para cubrirlos,
// y TrimBox marca dónde corta la imprenta, así nunca queda un filo blanco.
const A3 = [841.89, 1190.55]; // puntos
const BLEED = (3 / 25.4) * 72;

export async function posterPdf(jpeg, width, height) {
  const image = new Uint8Array(await jpeg.arrayBuffer());
  const enc = new TextEncoder();
  const page = [A3[0] + BLEED * 2, A3[1] + BLEED * 2];
  const k = Math.max(page[0] / width, page[1] / height);
  const [w, h] = [width * k, height * k];
  const n = (v) => v.toFixed(3);
  const draw = `q ${n(w)} 0 0 ${n(h)} ${n((page[0] - w) / 2)} ${n((page[1] - h) / 2)} cm /Im Do Q`;
  const trim = [BLEED, BLEED, BLEED + A3[0], BLEED + A3[1]].map(n).join(' ');
  const parts = [];
  const offsets = [];
  let size = 0;
  const put = (x) => {
    const bytes = typeof x === 'string' ? enc.encode(x) : x;
    parts.push(bytes);
    size += bytes.length;
  };
  const object = (n, ...body) => {
    offsets[n] = size;
    put(`${n} 0 obj\n`);
    body.forEach(put);
    put('\nendobj\n');
  };
  put('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(page[0])} ${n(page[1])}] /BleedBox [0 0 ${n(page[0])} ${n(page[1])}] /TrimBox [${trim}] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>`);
  object(4, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`, image, '\nendstream');
  object(5, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
  const xref = size;
  put(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  put(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
