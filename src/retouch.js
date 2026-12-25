// Retocar un recorte a mano: borrar lo que sobra (una batería, un micro) o
// recuperar lo que el recortador se comió (el mástil de una guitarra).
// La máscara va a la resolución de la foto; la vista, a la de la pantalla.
import { makeCanvas } from './lib/canvas.js';
import { trim } from './lib/photo.js';
import { t } from './i18n.js';

const $ = (id) => document.getElementById(id);
// Cada paso guarda solo el trozo que tocó el trazo, no la foto entera: caben muchos sin
// llenar la memoria del móvil.
const UNDO_STEPS = 40;

// Devuelve el recorte nuevo (recortado, con .offset) o null si se cancela.
export function retouch(photo, cut, at) {
  const dialog = $('retouch'), area = dialog.querySelector('.area');
  const W = photo.width, H = photo.height;

  const mask = makeCanvas(W, H);
  const mx = mask.getContext('2d');
  mx.drawImage(cut, at[0], at[1]);

  // Vista: como mucho 1400 px de lado, para que pintar vaya fluido en el móvil.
  const k = Math.min(1, 1400 / Math.max(W, H));
  const view = makeCanvas(W * k, H * k), vx = view.getContext('2d');
  const layer = makeCanvas(view.width, view.height), lx = layer.getContext('2d');
  view.setAttribute('role', 'img');
  view.setAttribute('aria-label', t('retouch.canvas'));
  area.replaceChildren(view);

  let mode = 'erase', size = Number($('retouchSize').value);
  let scale = 1, tx = 0, ty = 0;
  let stroke = null, hover = null, queued = false;
  // Ver solo lo que se queda, y enseñar el pincel al cambiar su tamaño (con el dedo no hay ratón encima).
  let result = false, sizeShow = null;
  const undo = [], redo = [];
  // Copia de la máscara antes del trazo en curso; de ella salen los trozos para deshacer.
  const before = makeCanvas(W, H), bx = before.getContext('2d');
  bx.drawImage(mask, 0, 0);
  let box = null;
  const pointers = new Map();
  let pinch = null, spaceDown = false, panFrom = null;

  const fit = () => {
    const r = area.getBoundingClientRect();
    const s = Math.min(r.width / view.width, r.height / view.height);
    view.style.width = `${view.width * s}px`;
    view.style.height = `${view.height * s}px`;
  };
  const place = () => {
    // Sin perder la foto de vista: como mucho, un borde llega a la mitad de la zona.
    const r = area.getBoundingClientRect(), w = view.offsetWidth * scale, h = view.offsetHeight * scale;
    const lx = Math.max(0, (w - r.width) / 2) + r.width / 4, ly = Math.max(0, (h - r.height) / 2) + r.height / 4;
    tx = Math.max(-lx, Math.min(lx, tx)); ty = Math.max(-ly, Math.min(ly, ty));
    if (scale === 1) tx = ty = 0;
    view.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
  };
  const brushPx = () => {
    // El pincel se mide en píxeles de pantalla: al ampliar, pinta más fino.
    const r = view.getBoundingClientRect();
    return (size / r.width) * W;
  };

  function draw() {
    queued = false;
    const w = view.width, h = view.height;
    vx.clearRect(0, 0, w, h);
    // Lo quitado se ve tenue sobre cuadros; lo que se queda, entero.
    if (!result) {
      vx.globalAlpha = 0.3;
      vx.drawImage(photo, 0, 0, w, h);
      vx.globalAlpha = 1;
    }
    lx.globalCompositeOperation = 'copy';
    lx.drawImage(mask, 0, 0, w, h);
    lx.globalCompositeOperation = 'source-in';
    lx.drawImage(photo, 0, 0, w, h);
    vx.drawImage(layer, 0, 0);
    const ring = hover || sizeShow;
    if (ring) {
      const r = (brushPx() * k) / 2;
      vx.lineWidth = Math.max(1.5, 1.5 / scale);
      vx.strokeStyle = mode === 'erase' ? '#ff6b5a' : '#7be38b';
      vx.beginPath(); vx.arc(ring[0] * k, ring[1] * k, r, 0, 7); vx.stroke();
    }
  }
  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  const toPhoto = (e) => {
    const r = view.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };

  function paint(from, to) {
    const pad = brushPx() / 2 + 2;
    const x0 = Math.min(from[0], to[0]) - pad, y0 = Math.min(from[1], to[1]) - pad;
    const x1 = Math.max(from[0], to[0]) + pad, y1 = Math.max(from[1], to[1]) + pad;
    box = box ? [Math.min(box[0], x0), Math.min(box[1], y0), Math.max(box[2], x1), Math.max(box[3], y1)] : [x0, y0, x1, y1];
    mx.save();
    mx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
    mx.strokeStyle = mx.fillStyle = '#000';
    mx.lineWidth = brushPx();
    mx.lineCap = mx.lineJoin = 'round';
    mx.beginPath(); mx.moveTo(...from); mx.lineTo(...to); mx.stroke();
    mx.restore();
    redraw();
  }

  // Un trozo de un lienzo: [x, y, copia].
  const cutOut = (src, b) => {
    const x = Math.max(0, Math.floor(b[0])), y = Math.max(0, Math.floor(b[1]));
    const w = Math.min(W, Math.ceil(b[2])) - x, h = Math.min(H, Math.ceil(b[3])) - y;
    if (w <= 0 || h <= 0) return null;
    const c = makeCanvas(w, h); c.getContext('2d').drawImage(src, x, y, w, h, 0, 0, w, h);
    return [x, y, c];
  };
  const pasteIn = (ctx, [x, y, c]) => { ctx.clearRect(x, y, c.width, c.height); ctx.drawImage(c, x, y); };
  const box4 = ([x, y, c]) => [x, y, x + c.width, y + c.height];
  const setUndo = () => { $('retouchUndo').disabled = !undo.length; $('retouchRedo').disabled = !redo.length; };
  // Fin del trazo: se guarda lo que había debajo y la copia se pone al día.
  function endStroke() {
    if (!stroke) return;
    stroke = null;
    const piece = box && cutOut(before, box);
    if (piece) {
      undo.push(piece); if (undo.length > UNDO_STEPS) undo.shift();
      redo.length = 0;
      pasteIn(bx, cutOut(mask, box4(piece)));
    }
    box = null; setUndo();
  }
  // Un trazo a medias (al poner el segundo dedo) se quita sin dejar paso.
  function dropStroke() {
    if (box) { const piece = cutOut(before, box); if (piece) pasteIn(mx, piece); }
    stroke = null; box = null; redraw();
  }
  function step(from, to) {
    const piece = from.pop(); if (!piece) return;
    to.push(cutOut(mask, box4(piece)));
    pasteIn(mx, piece); pasteIn(bx, piece);
    setUndo(); redraw();
  }

  function zoomAt(cx, cy, factor) {
    const next = Math.min(8, Math.max(1, scale * factor));
    const r = area.getBoundingClientRect();
    // El punto bajo el dedo o el ratón se queda donde está.
    const ox = cx - r.left - r.width / 2, oy = cy - r.top - r.height / 2;
    tx = ox - ((ox - tx) * next) / scale;
    ty = oy - ((oy - ty) * next) / scale;
    scale = next;
    if (scale === 1) tx = ty = 0;
    place(); redraw();
  }

  const onDown = (e) => {
    area.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {
      // Con dos dedos se amplía y se mueve: el trazo que empezó el primero se deshace.
      if (stroke) dropStroke();
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
      return;
    }
    if (pointers.size > 2) return;
    if (e.button === 1 || spaceDown || (e.pointerType === 'mouse' && e.button !== 0)) { panFrom = [e.clientX, e.clientY]; return; }
    const p = toPhoto(e);
    stroke = p;
    paint(p, p);
  };
  const onMove = (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      tx += c[0] - pinch.c[0]; ty += c[1] - pinch.c[1];
      zoomAt(c[0], c[1], d / pinch.d);
      pinch = { d, c };
      return;
    }
    if (panFrom) { tx += e.clientX - panFrom[0]; ty += e.clientY - panFrom[1]; panFrom = [e.clientX, e.clientY]; place(); return; }
    const p = toPhoto(e);
    hover = e.pointerType === 'mouse' || stroke ? p : null;
    if (stroke) { paint(stroke, p); stroke = p; } else redraw();
  };
  const onUp = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!pointers.size) { endStroke(); panFrom = null; if (e.pointerType !== 'mouse') hover = null; redraw(); }
  };
  const onWheel = (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); };
  const onLeave = () => { hover = null; redraw(); };

  const setMode = (m) => {
    mode = m;
    for (const b of dialog.querySelectorAll('[data-brush]')) b.setAttribute('aria-pressed', b.dataset.brush === m);
    redraw();
  };
  const setResult = (on) => { result = on; $('retouchResult').setAttribute('aria-pressed', on); redraw(); };
  let sizeTimer;
  const onKey = (e) => {
    if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
    if (e.key === ' ') { spaceDown = e.type === 'keydown'; e.preventDefault(); }
    if (e.type !== 'keydown') return;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (key === 'y' || (key === 'z' && e.shiftKey))) { e.preventDefault(); e.stopPropagation(); step(redo, undo); }
    else if ((e.ctrlKey || e.metaKey) && key === 'z') { e.preventDefault(); e.stopPropagation(); step(undo, redo); }
    else if (e.key === 'e' || e.key === 'E') setMode('erase');
    else if (e.key === 'r' || e.key === 'R') setMode('restore');
    else if (e.key === 'v' || e.key === 'V') setResult(!result);
  };

  return new Promise((done) => {
    const finish = (result) => {
      area.removeEventListener('pointerdown', onDown);
      area.removeEventListener('pointermove', onMove);
      area.removeEventListener('pointerup', onUp);
      area.removeEventListener('pointercancel', onUp);
      area.removeEventListener('pointerleave', onLeave);
      area.removeEventListener('wheel', onWheel);
      removeEventListener('keydown', onKey, true);
      removeEventListener('keyup', onKey, true);
      removeEventListener('resize', fit);
      clearTimeout(sizeTimer);
      dialog.onclose = null;
      if (dialog.open) dialog.close();
      area.replaceChildren();
      done(result);
    };
    area.addEventListener('pointerdown', onDown);
    area.addEventListener('pointermove', onMove);
    area.addEventListener('pointerup', onUp);
    area.addEventListener('pointercancel', onUp);
    area.addEventListener('pointerleave', onLeave);
    area.addEventListener('wheel', onWheel, { passive: false });
    addEventListener('keydown', onKey, true); // En window: un botón que se desactiva deja el foco fuera del diálogo.
    addEventListener('keyup', onKey, true);
    addEventListener('resize', fit);

    for (const b of dialog.querySelectorAll('[data-brush]')) b.onclick = () => setMode(b.dataset.brush);
    $('retouchSize').oninput = (e) => {
      size = Number(e.target.value);
      // El círculo, en el centro de lo que se ve, mientras se mueve la barra.
      const r = area.getBoundingClientRect();
      sizeShow = toPhoto({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
      clearTimeout(sizeTimer); sizeTimer = setTimeout(() => { sizeShow = null; redraw(); }, 900);
      redraw();
    };
    $('retouchResult').onclick = () => setResult(!result);
    $('retouchUndo').onclick = () => step(undo, redo);
    $('retouchRedo').onclick = () => step(redo, undo);
    $('retouchCancel').onclick = () => finish(null);
    dialog.onclose = () => finish(null);
    $('retouchDone').onclick = () => {
      endStroke();
      const out = makeCanvas(W, H), ox = out.getContext('2d');
      ox.drawImage(mask, 0, 0);
      ox.globalCompositeOperation = 'source-in';
      ox.drawImage(photo, 0, 0);
      finish(trim(out) || 'empty');
    };

    setMode('erase'); setResult(false); setUndo();
    dialog.showModal();
    fit(); place(); draw();
    $('retouchDone').focus();
  });
}
