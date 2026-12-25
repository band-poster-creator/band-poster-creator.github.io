// Mover, agrandar y girar a cada persona directamente sobre el póster.
import { W } from './layout.js';
import { coverCrop } from './lib/photo.js';
import { makeCanvas } from './lib/canvas.js';

const none = () => ({ dx: 0, dy: 0, turn: 0, grow: 1 });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// getMove(id) y setMove(id, move | null) guardan los retoques de la variación actual.
// swap(a, b) cambia a dos personas de sitio; canSwap(id) dice si se puede.
// En un grupo, que se solapan, se pone a alguien delante o detrás; en un mosaico,
// donde cada cual va en su casilla, lo que se ofrece es cambiar de sitio.
export function setupEditor({ stage, toolbar, getMove, setMove, canSwap = () => false, swap, onSelect = () => {} }) {
  let shot = null; // último póster dibujado: { canvas, people, floor }
  let selected = null;
  let gesture = null;
  let picking = false; // esperando a que toquen a la otra persona del cambio
  const pointers = new Map();
  const frame = Object.assign(document.createElement('div'), { className: 'frame', hidden: true });
  stage.append(frame);

  const person = () => shot?.people.find((p) => p.id === selected);
  const unit = () => shot.canvas.clientWidth / W;
  const toPoster = (e) => {
    const r = shot.canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.width) * W];
  };

  function opaque(p, u, v) {
    if (!p.cut) return true;
    const c = makeCanvas(1, 1);
    const ctx = c.getContext('2d');
    ctx.drawImage(p.src, u * p.src.width, v * p.src.height, 1, 1, 0, 0, 1, 1);
    return ctx.getImageData(0, 0, 1, 1).data[3] > 60;
  }

  function hit([x, y]) {
    if (y > shot.floor + 10) return null;
    return [...shot.people].sort((a, b) => b.box.order - a.box.order).find((p) => {
      const b = p.box;
      if (b.clip && (x < b.clip[0] || y < b.clip[1] || x > b.clip[0] + b.clip[2] || y > b.clip[1] + b.clip[3])) return false;
      // Punto en las coordenadas de la figura, girada sobre sus pies.
      const rx = x - b.x - b.w / 2, ry = y - b.y - b.h;
      const u = (rx * Math.cos(b.rot) + ry * Math.sin(b.rot)) / b.w + 0.5;
      const v = (ry * Math.cos(b.rot) - rx * Math.sin(b.rot)) / b.h + 1;
      return u >= 0 && v >= 0 && u <= 1 && v <= 1 && opaque(p, u, v);
    }) || null;
  }

  function place(d = none()) {
    const p = person();
    if (!p) picking = false;
    frame.hidden = toolbar.hidden = !p;
    toolbar.classList.toggle('picking', picking);
    frame.classList.toggle('picking', picking);
    if (!p) return;
    const k = unit(), b = p.box;
    const w = b.w * d.grow, h = b.h * d.grow;
    Object.assign(frame.style, {
      left: `${shot.canvas.offsetLeft + (b.x + b.w / 2 + d.dx - w / 2) * k}px`,
      top: `${shot.canvas.offsetTop + (b.y + b.h + d.dy - h) * k}px`,
      width: `${w * k}px`, height: `${h * k}px`, transform: `rotate(${b.rot + d.turn}rad)`,
    });
    toolbar.querySelector('[data-do=reset]').disabled = !getMove(selected);
    const grid = !!b.clip, last = shot.people.length - 1;
    toolbar.querySelector('[data-do=swap]').hidden = !grid || !canSwap(selected);
    for (const k of ['front', 'back']) toolbar.querySelector(`[data-do=${k}]`).hidden = grid || !last;
    toolbar.querySelector('[data-do=front]').disabled = b.order === last;
    toolbar.querySelector('[data-do=back]').disabled = b.order === 0;
  }

  function select(id) {
    if (selected !== id) { frame.replaceChildren(); onSelect(id); }
    selected = id;
    picking = false;
    place();
  }

  // Suma un cambio a lo que ya había y redibuja el póster.
  function commit(d) {
    const old = { ...none(), ...getMove(selected) };
    setMove(selected, {
      ...old, dx: old.dx + d.dx, dy: old.dy + d.dy,
      turn: old.turn + d.turn, grow: clamp(old.grow * d.grow, 0.3, 3),
      flip: !!old.flip !== !!d.flip,
    });
  }

  // Copia translúcida que sigue al dedo; el póster se redibuja al soltar.
  function showGhost() {
    if (frame.firstChild) return;
    const p = person();
    const c = makeCanvas(400, (400 * p.box.h) / p.box.w);
    const crop = p.cut ? { x: 0, y: 0, w: p.src.width, h: p.src.height } : coverCrop(p.src, p.box.w / p.box.h);
    c.getContext('2d').drawImage(p.src, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height);
    frame.append(c);
  }

  const span = () => {
    const [a, b] = [...pointers.values()];
    return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, len: Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  };

  function measure() {
    if (pointers.size > 1) {
      const s = span(), o = gesture.pinch;
      let turn = s.ang - o.ang;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      return { dx: gesture.base.dx + s.x - o.x, dy: gesture.base.dy + s.y - o.y, turn: gesture.base.turn + turn, grow: gesture.base.grow * (s.len / o.len) };
    }
    const [x, y] = pointers.values().next().value;
    return { ...gesture.base, dx: gesture.base.dx + x - gesture.from[0], dy: gesture.base.dy + y - gesture.from[1] };
  }

  // Al poner o quitar un dedo, el gesto sigue desde donde estaba.
  function rebase() {
    gesture.base = gesture.now;
    if (pointers.size > 1) gesture.pinch = span();
    else gesture.from = pointers.values().next().value;
  }

  stage.addEventListener('pointerdown', (e) => {
    if (!shot || e.button || toolbar.contains(e.target)) return;
    const point = toPoster(e);
    if (picking) {
      e.preventDefault();
      const p = hit(point);
      picking = false;
      if (p && p.id !== selected) swap(selected, p.id);
      return place();
    }
    if (!gesture) {
      // Pulsar dentro del marco seleccionado sigue con la misma persona.
      const p = hit(point);
      select(p ? p.id : null);
      if (!p) return;
      gesture = { base: none(), now: none(), from: point, moved: false };
    } else if (pointers.size > 1) return;
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, point);
    rebase();
  });

  stage.addEventListener('pointermove', (e) => {
    if (!shot) return;
    if (!gesture) {
      const p = e.pointerType === 'mouse' && hit(toPoster(e));
      stage.style.cursor = !p ? '' : picking ? (p.id === selected ? 'not-allowed' : 'pointer') : 'grab';
      return;
    }
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, toPoster(e));
    const d = measure();
    if (!gesture.moved && pointers.size < 2 && Math.hypot(d.dx, d.dy) < 8) return;
    gesture.moved = true;
    gesture.now = d;
    stage.style.cursor = 'grabbing';
    showGhost();
    place(d);
  });

  function release(e) {
    if (!gesture || !pointers.delete(e.pointerId)) return;
    if (pointers.size) return rebase();
    const { moved, now } = gesture;
    gesture = null;
    stage.style.cursor = '';
    if (moved && e.type === 'pointerup') commit(now);
    else { frame.replaceChildren(); place(); }
  }
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  // En el ordenador, la rueda encima de la persona elegida la agranda o achica; con Mayús, la gira.
  // Se ve en el marco mientras gira la rueda y el póster se redibuja al parar.
  let wheel = null, wheelTimer;
  stage.addEventListener('wheel', (e) => {
    if (!shot || !selected || gesture || picking || toolbar.contains(e.target)) return;
    if (hit(toPoster(e))?.id !== selected) return;
    e.preventDefault();
    const delta = e.deltaY || e.deltaX;
    wheel ||= none();
    if (e.shiftKey) wheel.turn = clamp(wheel.turn + delta * 0.0015, -Math.PI, Math.PI);
    else {
      const old = getMove(selected)?.grow || 1;
      wheel.grow = clamp(old * wheel.grow * Math.exp(-delta * 0.0015), 0.3, 3) / old;
    }
    showGhost();
    place(wheel);
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => { const d = wheel; wheel = null; if (selected) commit(d); }, 250);
  }, { passive: false });

  const actions = {
    smaller: () => commit({ ...none(), grow: 1 / 1.1 }),
    bigger: () => commit({ ...none(), grow: 1.1 }),
    left: () => commit({ ...none(), turn: -0.06 }),
    right: () => commit({ ...none(), turn: 0.06 }),
    flip: () => commit({ ...none(), flip: true }),
    reset: () => setMove(selected, null),
    front: () => setMove(selected, { ...none(), ...getMove(selected), layer: Math.max(...shot.people.map((p) => p.layer || 0)) + 1 }),
    back: () => setMove(selected, { ...none(), ...getMove(selected), layer: Math.min(...shot.people.map((p) => p.layer || 0)) - 1 }),
    swap: () => { picking = true; place(); toolbar.querySelector('[data-do=cancel]').focus(); },
    cancel: () => { picking = false; place(); toolbar.querySelector('[data-do=swap]').focus(); },
  };
  for (const b of toolbar.querySelectorAll('[data-do]')) b.onclick = () => selected && actions[b.dataset.do]();

  addEventListener('keydown', (e) => {
    // Las flechas en el formulario son suyas (orden de la lista, deslizadores).
    if (!selected || gesture || e.defaultPrevented || e.target.closest?.('input, form')) return;
    const step = e.shiftKey ? 40 : 10;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (e.key === 'Escape') return picking ? actions.cancel() : select(null);
    // Atajos de la barra: pulsan su botón, así respetan si está oculto o desactivado.
    const key = { '+': 'bigger', '=': 'bigger', '-': 'smaller', PageUp: 'front', PageDown: 'back', m: 'flip', M: 'flip' }[e.key];
    if (key && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const b = toolbar.querySelector(`[data-do=${key}]`);
      if (b.hidden || b.disabled) return;
      e.preventDefault();
      return b.click();
    }
    if (!move) return;
    e.preventDefault();
    commit({ ...none(), dx: move[0], dy: move[1] });
  });
  new ResizeObserver(() => !gesture && place()).observe(stage);

  return {
    update(next) {
      shot = next;
      if (gesture) return;
      frame.replaceChildren();
      place();
    },
    clear: () => { if (!gesture) select(null); },
    // Desde la lista: la selecciona y lleva el foco a la barra, para seguir con el teclado.
    pick(id) {
      select(id);
      [...toolbar.querySelectorAll('button')].find((b) => b.offsetParent && !b.disabled)?.focus({ preventScroll: true });
    },
  };
}
