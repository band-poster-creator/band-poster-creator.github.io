import '@fontsource/anton/400.css';
import '@fontsource/permanent-marker/400.css';
import '@fontsource/special-elite/400.css';
import '@fontsource/bowlby-one/400.css';
import '@fontsource/lilita-one/400.css';
import '@fontsource/shrikhand/400.css';
import '@fontsource/russo-one/400.css';
import '@fontsource/pirata-one/400.css';
import '@fontsource/archivo-black/400.css';
import '@fontsource-variable/archivo/wdth.css';
import './style.css';
import { renderPoster, STYLES } from './render.js';
import { FORMATS } from './layout.js';
import { parseDate } from './lib/text.js';
import { load, save } from './store.js';
import { setupInstall, setupWorker, takeShared } from './pwa.js';
import { setupWhen } from './when.js';
import { setupEditor } from './edit.js';
import { posterPdf } from './pdf.js';
import { prepareLogo } from './lib/logo.js';
import { toCanvas, toBlob, removeBg, brokenImport, placeholders } from './images.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const demo = placeholders();
const state = { style: 'grunge', format: 'a3', seeds: [1], pos: 0, fields: {}, members: [], logo: null, bandLogo: null, showName: false, palettes: {}, moves: {} };

let statusTimer;
// keep: el aviso se queda hasta el siguiente (mientras se crea un archivo).
const status = (text = '', { keep = false } = {}) => {
  $('status').textContent = text;
  clearTimeout(statusTimer);
  if (!keep) statusTimer = setTimeout(() => { $('status').textContent = ''; }, 4000);
};

// ---------- Póster ----------
const moveKey = (seed, format = state.format) => `${state.style}|${format}|${seed}`;

function posterInput(seed = state.seeds[state.pos], format = state.format) {
  const f = state.fields;
  const empty = !Object.values(f).some(Boolean);
  const photos = state.members.map((m) => ({
    id: m.id, zoom: m.zoom, cut: m.useCut && !!m.cut,
    src: m.useCut && m.cut ? m.cut : m.photo,
  }));
  const figs = (photos.length ? photos : demo).map((p) => ({ ...p, ratio: p.cut ? p.src.width / p.src.height : 0.8 }));
  const sample = empty ? { band: 'Vuestra banda', venue: 'La sala', place: 'Calle y ciudad', time: '21:30', date: '2027-01-23' } : {};
  const v = { ...f, ...sample };
  return {
    style: state.style, format, seed, figs,
    palette: state.palettes[state.style], moves: state.moves[moveKey(seed, format)],
    data: {
      band: state.bandLogo && !state.showName ? '' : v.band || '', bandLogo: state.bandLogo, time: v.time || '', date: parseDate(v.date), venue: v.venue || '',
      place: v.place || '', extra: v.extra || '', logo: state.logo?.canvas || null,
    },
  };
}

const editor = setupEditor({
  stage: $('stage'), toolbar: $('tools'),
  getMove: (id) => state.moves[moveKey(state.seeds[state.pos])]?.[id],
  setMove(id, move) {
    remember(`move:${id}`);
    const key = moveKey(state.seeds[state.pos]);
    const moves = { ...state.moves[key] };
    if (move) moves[id] = move;
    else delete moves[id];
    state.moves[key] = moves;
    changed();
  },
  canSwap: (id) => state.members.length > 1 && state.members.some((m) => m.id === id),
  swap: (a, b) => swapMembers(a, b),
  onSelect(id) {
    picked = id;
    for (const li of $('members').children) li.classList.toggle('on', li.dataset.id === id);
    $('members').querySelector('.on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  },
});

// Un dibujo cada vez; si llegan cambios mientras tanto, se repite con lo último.
let drawing = false, again = false;
async function draw() {
  if (drawing) { again = true; return; }
  drawing = true;
  try {
    do {
      again = false;
      drawnWidth = previewWidth();
      const shot = await renderPoster({ ...posterInput(), width: drawnWidth });
      shot.canvas.setAttribute('role', 'img');
      shot.canvas.setAttribute('aria-label', 'Vista previa del póster');
      $('poster').replaceChildren(shot.canvas);
      document.documentElement.style.setProperty('--tint', shot.tint);
      editor.update(shot);
      renderSample();
      await new Promise((ok) => setTimeout(ok));
    } while (again);
  } catch (e) {
    console.error(e);
    status('No se ha podido dibujar el póster. Prueba otra variación.');
  } finally {
    drawing = false;
    if (!drawTimer && !stale) {
      $('stage').setAttribute('aria-busy', 'false');
      drawStrip();
    }
  }
}

// Mientras falten datos o fotos, el póster lleva los de ejemplo: se avisa y se lleva a ponerlos.
function renderSample() {
  const noText = !Object.values(state.fields).some(Boolean) && !state.bandLogo;
  const noPeople = !state.members.length;
  $('sample').hidden = !noText && !noPeople;
  $('sample').firstChild.textContent = noText && noPeople ? 'Es un ejemplo' : noText ? 'Los textos son de ejemplo' : 'Las personas son de ejemplo';
}
$('sample').querySelector('button').onclick = () => {
  show('form');
  const target = Object.values(state.fields).some(Boolean) ? $('photoInput') : form.elements.band;
  target.scrollIntoView({ block: 'center' });
  target.focus({ preventScroll: true });
};

// ---------- Tira de variaciones ----------
const PAGE = 6;
const randomSeed = () => Math.floor(Math.random() * 1e9);
const pageStart = () => state.pos - (state.pos % PAGE);

function renderStrip() {
  const start = pageStart();
  while (state.seeds.length < start + PAGE) state.seeds.push(randomSeed());
  const strip = $('strip');
  strip.style.setProperty('--ratio', FORMATS[state.format].px.join(' / '));
  while (strip.children.length < PAGE) {
    const i = strip.children.length;
    const b = Object.assign(document.createElement('button'), { type: 'button' });
    b.onclick = () => { state.pos = pageStart() + i; editor.clear(); renderControls(); changed(); };
    strip.append(b);
  }
  [...strip.children].forEach((b, i) => {
    b.setAttribute('aria-label', `Variación ${start + i + 1}`);
    b.setAttribute('aria-pressed', start + i === state.pos);
  });
  requestAnimationFrame(() => centerPressed(strip));
}

// De una en una y cediendo el paso: escribir en el formulario no se atasca.
let stripRun = 0;
async function drawStrip() {
  const run = ++stripRun;
  $('strip').setAttribute('aria-busy', 'true');
  const start = pageStart();
  for (let i = 0; i < PAGE; i++) {
    await new Promise((ok) => setTimeout(ok, 15));
    if (run !== stripRun) return;
    const { canvas } = await renderPoster({ ...posterInput(state.seeds[start + i]), width: 200 });
    if (run !== stripRun) return;
    $('strip').children[i].replaceChildren(canvas);
  }
  $('strip').setAttribute('aria-busy', 'false');
}

let drawTimer = 0, saveTimer;
let version = 0;
let stale = false; // hay cambios sin dibujar porque el póster no se ve
function changed({ wait = 0 } = {}) {
  version++;
  clearTimeout(drawTimer);
  stripRun++;
  $('stage').setAttribute('aria-busy', 'true');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 400);
  // En el móvil, mientras se rellenan los datos el póster está oculto:
  // se dibuja al volver a él, no con cada letra.
  stale = !$('poster').offsetWidth;
  if (stale) { drawTimer = 0; return; }
  drawTimer = setTimeout(() => { drawTimer = 0; draw(); }, wait);
}

// Resolución de la vista previa: la que ocupa en pantalla, sin pasar de 1000.
let drawnWidth = 0;
function previewWidth() {
  const box = $('poster');
  const [pw, ph] = FORMATS[state.format].px;
  const css = Math.min(box.clientWidth, (box.clientHeight * pw) / ph);
  return Math.max(500, Math.min(1000, Math.ceil((css * devicePixelRatio) / 100) * 100 || 1000));
}
// Al volver a la vista del póster, o si cambia el hueco, se redibuja a la resolución justa.
new ResizeObserver(() => {
  if (!$('poster').offsetWidth) return;
  if (stale || (drawnWidth && previewWidth() !== drawnWidth)) changed(); // solo después del primer dibujo
}).observe($('poster'));

// Si se cierra o se cambia de app justo después de un cambio, se guarda ya.
function flush() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = 0;
  persist();
}
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => document.hidden && flush());

async function persist() {
  saveTimer = 0;
  const seeds = state.seeds.slice(pageStart(), pageStart() + PAGE);
  const moves = Object.fromEntries(Object.entries(state.moves).filter(([k]) => seeds.includes(Number(k.split('|')[2]))));
  try {
    await save('session', {
      style: state.style, format: state.format, seeds, moves, palettes: state.palettes, pos: state.pos % PAGE, fields: state.fields,
      logo: state.logo?.blob || null, bandLogo: state.bandLogo?.blob || null, showName: state.showName,
      members: state.members.map(({ id, zoom, useCut, photoBlob, cutBlob }) => ({ id, zoom, useCut, photoBlob, cutBlob })),
    });
  } catch (e) {
    console.error(e);
    status('No se ha podido guardar en el navegador. Descarga el póster antes de cerrar.');
  }
}

// ---------- Deshacer ----------
// Guarda personas (con su tamaño y recorte) y retoques antes de cada cambio.
// Los textos del formulario ya tienen el deshacer propio del navegador.
let picked = null; // persona seleccionada en el póster
const history = { back: [], ahead: [], key: '', at: 0 };
const snapshot = () => ({ members: state.members.map((m) => [m, m.zoom, m.useCut]), moves: JSON.stringify(state.moves) });

// `key` agrupa cambios seguidos de lo mismo, como arrastrar el tamaño.
function remember(key = '') {
  const now = Date.now();
  const same = key && key === history.key && now - history.at < 1200;
  history.key = key;
  history.at = now;
  if (same) return;
  history.back.push(snapshot());
  if (history.back.length > 60) history.back.shift();
  history.ahead.length = 0;
}

function restore(snap) {
  state.members = snap.members.map(([m, zoom, useCut]) => Object.assign(m, { zoom, useCut }));
  state.moves = JSON.parse(snap.moves);
  // Si se quitó antes de recortarla, el recorte quedó sin hacer.
  for (const m of state.members) if (!m.cut && !m.error && !m.queued) enqueueCut(m);
  history.key = '';
  renderMembers();
  changed();
}

function undo(redo = false) {
  const [from, to] = redo ? [history.ahead, history.back] : [history.back, history.ahead];
  if (!from.length) return status(redo ? 'No hay nada que rehacer.' : 'No hay nada que deshacer.');
  to.push(snapshot());
  restore(from.pop());
  hideUndo();
  status(redo ? 'Rehecho.' : 'Deshecho.');
}

let undoTimer;
function offerUndo(text) {
  $('status').textContent = '';
  $('undo').firstChild.textContent = text + ' ';
  $('undo').hidden = false;
  clearTimeout(undoTimer);
  undoTimer = setTimeout(hideUndo, 6000);
}
function hideUndo() {
  clearTimeout(undoTimer);
  $('undo').hidden = true;
}
$('undo').querySelector('button').onclick = () => undo();

addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const key = e.key.toLowerCase();
  if (key !== 'z' && key !== 'y') return;
  // Dentro de un campo de texto manda el deshacer del navegador.
  if (e.target.matches?.('input:not([type]), input[type=text], textarea')) return;
  e.preventDefault();
  undo(key === 'y' || e.shiftKey);
});

// ---------- Integrantes ----------
// El orden de la lista es el orden en el póster, de izquierda a derecha.
const GRIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

function memberRow(m, i) {
  const li = document.createElement('li');
  li.className = picked === m.id ? 'member on' : 'member';
  li.dataset.id = m.id;
  const name = `persona ${i + 1}`;

  const grip = Object.assign(document.createElement('button'), { type: 'button', className: 'grip', innerHTML: GRIP });
  grip.setAttribute('aria-label', `Cambiar el orden de la ${name}. Usa las flechas arriba y abajo.`);
  grip.onpointerdown = (e) => dragMember(e, li, i);
  grip.onkeydown = (e) => {
    const to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: state.members.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (moveMember(i, to)) $('members').children[to].querySelector('.grip').focus();
  };

  const pic = document.createElement('div');
  pic.className = 'pic';
  const thumb = document.createElement('img');
  thumb.className = 'thumb';
  thumb.alt = `Foto de la ${name}`;
  const shown = m.useCut && m.cut ? m.cut : m.photo;
  const mini = document.createElement('canvas');
  const k = 160 / Math.max(shown.width, shown.height);
  mini.width = shown.width * k;
  mini.height = shown.height * k;
  mini.getContext('2d').drawImage(shown, 0, 0, mini.width, mini.height);
  thumb.src = mini.toDataURL();
  const num = Object.assign(document.createElement('span'), { className: 'num', textContent: i + 1 });
  num.setAttribute('aria-hidden', 'true');
  pic.append(thumb, num);

  const body = document.createElement('div');
  body.className = 'body';
  const first = document.createElement(m.cut ? 'label' : 'div');
  if (m.cut) {
    first.className = 'check';
    const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: m.useCut });
    box.onchange = () => { remember(); m.useCut = box.checked; renderMembers(); changed(); };
    first.append(box, 'Quitar fondo');
  } else {
    first.className = m.error ? 'state bad' : 'state';
    first.textContent = m.error || m.progress || 'En cola para recortar';
    m.stateEl = first;
    if (m.error) {
      const again = Object.assign(document.createElement('button'), { type: 'button', className: 'retry', textContent: 'Reintentar' });
      again.setAttribute('aria-label', `Reintentar el recorte de la ${name}`);
      again.onclick = () => { retryCut(m); $('members').children[state.members.indexOf(m)]?.querySelector('.grip')?.focus(); };
      first.append(' ', again);
    }
  }
  const size = document.createElement('label');
  size.className = 'size';
  size.textContent = 'Tamaño';
  const range = Object.assign(document.createElement('input'), { type: 'range', min: 0.6, max: 1.6, step: 0.05 });
  range.value = m.zoom;
  range.oninput = () => { remember(`zoom:${m.id}`); m.zoom = Number(range.value); changed({ wait: 120 }); };
  size.append(range);
  body.append(first, size);

  const remove = Object.assign(document.createElement('button'), { type: 'button', className: 'remove', innerHTML: CROSS });
  remove.setAttribute('aria-label', `Quitar a la ${name}`);
  remove.onclick = () => {
    remember();
    state.members = state.members.filter((o) => o !== m);
    renderMembers();
    changed();
    offerUndo(`Has quitado a la ${name}.`);
    // El foco pasa a la fila siguiente, o al botón de añadir.
    ($('members').children[Math.min(i, state.members.length - 1)]?.querySelector('.remove') || $('photoInput')).focus();
  };

  li.append(grip, pic, body, remove);
  return li;
}

function renderMembers() {
  $('members').replaceChildren(...state.members.map(memberRow));
  $('order').hidden = state.members.length < 2;
}

function moveMember(from, to) {
  if (to < 0 || to >= state.members.length || to === from) return false;
  remember();
  const [m] = state.members.splice(from, 1);
  state.members.splice(to, 0, m);
  renderMembers();
  changed();
  offerUndo(`Ahora es la persona ${to + 1}.`);
  return true;
}

// Cambia a dos personas de sitio en el póster. Los retoques de posición
// se quedan en el hueco; el tamaño va con cada persona.
function swapMembers(a, b) {
  const i = state.members.findIndex((m) => m.id === a), j = state.members.findIndex((m) => m.id === b);
  if (i < 0 || j < 0) return false;
  remember();
  [state.members[i], state.members[j]] = [state.members[j], state.members[i]];
  const mix = (own, spot) => {
    const r = { dx: spot?.dx || 0, dy: spot?.dy || 0, turn: spot?.turn || 0, grow: own?.grow ?? 1 };
    return r.dx || r.dy || r.turn || r.grow !== 1 ? r : null;
  };
  for (const [key, old] of Object.entries(state.moves)) {
    if (!old[a] && !old[b]) continue;
    const moves = { ...old, [a]: mix(old[a], old[b]), [b]: mix(old[b], old[a]) };
    for (const id of [a, b]) if (!moves[id]) delete moves[id];
    state.moves[key] = moves;
  }
  renderMembers();
  changed();
  offerUndo(`Cambiadas de sitio la persona ${i + 1} y la ${j + 1}.`);
  return true;
}

// Arrastrar por el asa: la fila sigue al dedo y las demás le hacen hueco.
function dragMember(e, li, from) {
  if (e.button || state.members.length < 2) return;
  e.preventDefault();
  const grip = e.currentTarget;
  grip.setPointerCapture(e.pointerId);
  const items = [...$('members').children];
  const rects = items.map((x) => x.getBoundingClientRect());
  const step = rects[from].height + parseFloat(getComputedStyle($('members')).rowGap || 0);
  const y0 = e.clientY, scroll0 = form.scrollTop;
  let to = from, lastY = y0, roll = 0;
  li.classList.add('dragging');

  const follow = () => {
    const dy = lastY - y0 + form.scrollTop - scroll0;
    li.style.transform = `translateY(${dy}px)`;
    const mid = rects[from].top + rects[from].height / 2 + dy;
    to = rects.filter((r, k) => k !== from && r.top + r.height / 2 < mid).length;
    items.forEach((x, k) => {
      if (k === from) return;
      const shift = from < k && k <= to ? -step : to <= k && k < from ? step : 0;
      x.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  };
  // Cerca de los bordes, la lista se desplaza sola.
  const edge = () => {
    const box = form.getBoundingClientRect();
    const v = lastY < box.top + 60 ? -8 : lastY > box.bottom - 60 ? 8 : 0;
    if (v) { form.scrollTop += v; follow(); }
    roll = requestAnimationFrame(edge);
  };
  roll = requestAnimationFrame(edge);

  const end = (ev) => {
    cancelAnimationFrame(roll);
    grip.onpointermove = grip.onpointerup = grip.onpointercancel = null;
    items.forEach((x) => { x.style.transform = ''; });
    li.classList.remove('dragging');
    if (ev.type === 'pointerup' && !moveMember(from, to)) grip.focus();
    else if (ev.type === 'pointerup') $('members').children[to].querySelector('.grip').focus({ preventScroll: true });
  };
  grip.onpointermove = (ev) => { lastY = ev.clientY; follow(); };
  grip.onpointerup = grip.onpointercancel = end;
}

let queue = Promise.resolve();
let cutterReady = false, needsReload = false;
function enqueueCut(m) {
  const tell = (text) => {
    m.progress = text;
    if (m.stateEl) m.stateEl.textContent = text;
  };
  m.queued = true;
  queue = queue.then(async () => {
    m.queued = false;
    if (!state.members.includes(m)) return;
    // Sin red ni se intenta: así el recortador no queda bloqueado y se reintenta al volver.
    if (!navigator.onLine && !cutterReady) {
      m.error = 'Sin conexión: se usa la foto entera hasta que vuelva.';
      renderMembers();
      changed();
      return;
    }
    try {
      tell('Preparando el recorte…');
      const cut = await removeBg(m.photo, tell);
      cutterReady = true;
      m.cutBlob = await toBlob(cut);
      m.cut = cut;
    } catch (e) {
      console.error(e);
      if (brokenImport(e)) needsReload = true;
      m.error = navigator.onLine
        ? 'No se ha podido recortar. Se usa la foto entera.'
        : 'Sin conexión: se usa la foto entera hasta que vuelva.';
    }
    renderMembers();
    changed();
  });
}

async function retryCut(m) {
  if (needsReload) {
    // Se guarda todo y se recarga: al abrir, las fotos sin recortar vuelven a la cola.
    clearTimeout(saveTimer);
    await persist();
    return location.reload();
  }
  m.error = null;
  m.progress = null;
  enqueueCut(m);
  renderMembers();
}
// Si falló por falta de conexión, se reintenta solo al recuperarla.
addEventListener('online', () => { if (!needsReload) for (const m of state.members) if (m.error && !m.queued) retryCut(m); });

async function addPhotos(files) {
  // Pide al navegador que no borre las fotos guardadas si le falta espacio.
  navigator.storage?.persist?.().catch(() => {});
  for (const file of files) {
    try {
      const photo = await toCanvas(file);
      const photoBlob = await toBlob(photo, 'image/webp', 0.92);
      const m = { id: crypto.randomUUID(), photo, photoBlob, cut: null, cutBlob: null, useCut: true, zoom: 1 };
      state.members.push(m);
      enqueueCut(m);
      status();
    } catch (e) {
      console.error(e);
      status(`No se puede abrir ${file.name}. Prueba con JPG, PNG o WebP.`);
    }
  }
  renderMembers();
  changed();
}

// ---------- Logos ----------
const LOGOS = {
  bandLogo: { name: 'logo de la banda', empty: 'De la banda', read: (c) => ({ raw: c, ...prepareLogo(c) }) },
  logo: { name: 'logo de la sala', empty: 'De la sala', read: (c) => ({ raw: c, canvas: c }) },
};

async function readLogo(key, blob) {
  return { blob, ...LOGOS[key].read(await toCanvas(blob)) };
}

function renderLogo(key) {
  if (key === 'bandLogo') {
    $('nameToo').hidden = !state.bandLogo;
    $('showName').checked = state.showName;
  }
  const { name, empty } = LOGOS[key];
  const has = !!state[key];
  $(key).replaceChildren(has ? Object.assign(new Image(), { alt: name, src: state[key].raw.toDataURL() }) : empty);
  $(key).parentElement.classList.toggle('filled', has);
  $(`${key}Remove`).hidden = !has;
}

async function setLogo(key, file) {
  if (!file) return;
  try {
    state[key] = await readLogo(key, file);
    status();
    renderLogo(key);
    changed();
  } catch (e) {
    console.error(e);
    status(`No se puede abrir ${file.name}. Prueba con PNG, JPG o SVG.`);
  }
}

// ---------- Controles ----------
function renderControls() {
  for (const key of ['style', 'format'])
    for (const b of $(key).querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.value === state[key]);
  $('prev').disabled = state.pos < PAGE;
  renderColors();
  renderStrip();
}

function renderColors() {
  const { palettes } = STYLES[state.style].draw;
  const current = state.palettes[state.style];
  const pick = (i, name, p) => {
    const b = Object.assign(document.createElement('button'), { type: 'button' });
    if (p) {
      b.style.setProperty('--a', p.bg);
      b.style.setProperty('--b', p.accent || p.panel);
      b.setAttribute('aria-label', name);
    } else Object.assign(b, { className: 'auto', textContent: name });
    b.setAttribute('aria-pressed', current === i);
    b.onclick = () => {
      state.palettes[state.style] = i;
      for (const o of $('colors').children) o.setAttribute('aria-pressed', o === b);
      changed();
    };
    return b;
  };
  $('colors').replaceChildren(pick(undefined, 'Auto'), ...palettes.map((p, i) => pick(i, `Colores ${i + 1}`, p)));
  requestAnimationFrame(() => centerPressed($('colors')));
}

// En el móvil no caben todos: se centra el elegido y un degradado avisa de que hay más.
function centerPressed(el) {
  const on = el.querySelector('[aria-pressed=true]');
  if (on) {
    const a = el.getBoundingClientRect(), b = on.getBoundingClientRect();
    el.scrollLeft += b.left - a.left - (a.width - b.width) / 2;
  }
  edgeFade(el);
}

// Filas que se desplazan de lado: el borde se difumina por donde queda más.
function edgeFade(el) {
  el.classList.toggle('more', el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
  el.classList.toggle('less', el.scrollLeft > 4);
}
// Al desplazar el formulario, la cabecera lleva sombra para no confundirse con lo que pasa por debajo.
$('form').addEventListener('scroll', () => document.querySelector('header').classList.toggle('under', $('form').scrollTop > 4), { passive: true });

for (const id of ['colors', 'strip']) {
  $(id).addEventListener('scroll', () => edgeFade($(id)), { passive: true });
  addEventListener('resize', () => edgeFade($(id)));
}

for (const [key, options] of [['style', STYLES], ['format', FORMATS]])
  for (const [value, { label }] of Object.entries(options)) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
    b.dataset.value = value;
    b.onclick = () => {
      state[key] = value;
      editor.clear();
      renderControls();
      b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      changed();
    };
    $(key).append(b);
  }

$('next').onclick = () => { state.pos = pageStart() + PAGE; editor.clear(); renderControls(); changed(); };
$('prev').onclick = () => { state.pos = pageStart() - PAGE; editor.clear(); renderControls(); changed(); };

function show(view) {
  document.body.dataset.view = view;
  for (const b of document.querySelectorAll('[data-go]')) b.setAttribute('aria-pressed', b.dataset.go === view);
}
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => show(b.dataset.go);
show('poster');

function fileName(format, ext) {
  const slug = [state.fields.band || 'poster', state.fields.date, state.style, format].filter(Boolean).join('-')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `${slug}.${ext}`;
}

async function makeImage(format, type = 'image/png') {
  const { canvas } = await renderPoster(posterInput(undefined, format));
  const { width, height } = canvas;
  const blob = await toBlob(canvas, type, 0.95);
  canvas.width = 0; // en un móvil, un A3 abierto pesa demasiado para dejarlo ahí
  return { blob, width, height };
}

// El último PNG se guarda: compartir a la segunda es inmediato.
let png = { version: -1 };
async function makePng() {
  if (png.version === version) return png;
  const started = version;
  const { blob } = await makeImage(state.format);
  png = { version: started, blob, name: fileName(state.format, 'png') };
  return png;
}

function saveFile(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// Mientras se crea un archivo no se puede pedir otro.
const exportButtons = [$('download'), $('more'), $('share')];
async function exporting(text, work) {
  for (const b of exportButtons) b.disabled = true;
  $('download').classList.add('busy');
  status(text, { keep: true });
  await new Promise((ok) => setTimeout(ok, 30));
  try {
    await work();
  } catch (e) {
    console.error(e);
    status('No se ha podido crear el archivo. Cierra otras pestañas y vuelve a intentarlo.');
  } finally {
    for (const b of exportButtons) b.disabled = false;
    $('download').classList.remove('busy');
  }
}

$('download').onclick = () => exporting('Creando el PNG…', async () => {
  const { blob, name } = await makePng();
  saveFile(blob, name);
  status('PNG descargado.');
});

const exports = {
  pdf: () => exporting('Creando el PDF…', async () => {
    const { blob, width, height } = await makeImage('a3', 'image/jpeg');
    saveFile(await posterPdf(blob, width, height), fileName('a3', 'pdf'));
    status('PDF descargado.');
  }),
  all: () => exporting('Creando los tres formatos…', async () => {
    const all = Object.entries(FORMATS);
    for (const [i, [format, { label }]] of all.entries()) {
      status(`Creando ${i + 1} de ${all.length}: ${label}…`, { keep: true });
      saveFile((await makeImage(format)).blob, fileName(format, 'png'));
    }
    status('Descargados A3, post y story.');
  }),
};

function menu(open, focus = true) {
  $('menu').hidden = !open;
  $('more').setAttribute('aria-expanded', open);
  if (focus) (open ? $('menu').firstElementChild : $('more')).focus();
}
$('more').onclick = () => menu($('menu').hidden);
for (const b of $('menu').children) b.onclick = () => { menu(false); exports[b.dataset.get](); };
$('menu').onkeydown = (e) => {
  const items = [...$('menu').children], i = items.indexOf(document.activeElement);
  const next = { ArrowDown: i + 1, ArrowUp: i - 1 + items.length }[e.key];
  if (e.key === 'Escape') menu(false);
  if (next === undefined) return;
  e.preventDefault();
  e.stopPropagation();
  items[next % items.length].focus();
};
addEventListener('pointerdown', (e) => {
  if (!$('menu').hidden && !e.target.closest('.split')) menu(false, false);
});

$('share').hidden = !navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] });
$('share').onclick = () => exporting('Creando el PNG…', async () => {
  const { blob, name } = await makePng();
  try {
    await navigator.share({ files: [new File([blob], name, { type: 'image/png' })] });
    status();
  } catch (e) {
    if (e.name === 'AbortError') return status();
    // El navegador solo deja compartir justo después de un toque, y crear el PNG puede tardar más.
    if (e.name === 'NotAllowedError') return status('Ya está listo. Toca otra vez para compartir.');
    throw e;
  }
});

const setField = (name, value) => {
  if ((state.fields[name] || '') === value) return;
  state.fields[name] = value;
  changed({ wait: 200 });
};
const when = setupWhen({
  dateButton: $('dateButton'), datePanel: $('datePanel'), timeInput: $('timeInput'), timePanel: $('timePanel'),
  onDate: (v) => setField('date', v), onTime: (v) => setField('time', v),
});

form.onsubmit = (e) => e.preventDefault();
form.addEventListener('input', (e) => {
  if (e.target.name && e.target.name !== 'time') setField(e.target.name, e.target.value.trim());
});
for (const key of Object.keys(LOGOS)) $(`${key}Input`).onchange = (e) => { setLogo(key, e.target.files[0]); e.target.value = ''; };
for (const key of Object.keys(LOGOS)) {
  $(`${key}Remove`).setAttribute('aria-label', `Quitar ${LOGOS[key].name}`);
  $(`${key}Remove`).onclick = () => { state[key] = null; renderLogo(key); changed(); };
}
$('showName').onchange = (e) => { state.showName = e.target.checked; changed(); };
$('photoInput').onchange = (e) => { addPhotos([...e.target.files]); e.target.value = ''; };
addEventListener('dragover', (e) => { e.preventDefault(); $('drop').classList.add('over'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').classList.remove('over'); });
// Soltar sobre la casilla de un logo lo pone de logo; en cualquier otro sitio, son fotos.
const logoUnder = (el) => Object.keys(LOGOS).find((key) => el?.closest?.('label')?.contains($(`${key}Input`)));
addEventListener('drop', (e) => {
  e.preventDefault();
  $('drop').classList.remove('over');
  const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'));
  const key = logoUnder(e.target);
  if (key && files.length) setLogo(key, files[0]);
  else addPhotos(files);
});
if (/Mac|iPhone|iPad/.test(navigator.platform)) document.querySelector('.desk').textContent = ' También puedes arrastrarlas aquí o pegarlas con ⌘V.';
// Pegar una imagen copiada (Ctrl+V) la añade como foto; el texto se pega como siempre.
addEventListener('paste', (e) => {
  const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
  if (!files.length) return;
  e.preventDefault();
  addPhotos(files);
});

// ---------- Arranque ----------
try {
  const s = await load('session');
  if (s) {
    if (STYLES[s.style]) state.style = s.style;
    if (FORMATS[s.format]) state.format = s.format;
    state.palettes = s.palettes || {};
    state.moves = s.moves || {};
    if (s.seeds) { state.seeds = s.seeds; state.pos = s.pos; } else state.seeds = [s.seed];
    state.fields = s.fields;
    for (const [k, v] of Object.entries(s.fields)) if (form.elements[k]) form.elements[k].value = v;
    when.setDate(s.fields.date || '');
    when.setTime(s.fields.time || '');
    state.showName = !!s.showName;
    for (const key of Object.keys(LOGOS)) if (s[key]) state[key] = await readLogo(key, s[key]);
    for (const m of s.members) {
      const full = { ...m, photo: await toCanvas(m.photoBlob), cut: m.cutBlob ? await toCanvas(m.cutBlob) : null };
      state.members.push(full);
      if (!full.cut) enqueueCut(full);
    }
  }
} catch (e) {
  console.error(e);
}
renderControls();
renderMembers();
for (const key of Object.keys(LOGOS)) renderLogo(key);
draw();

setupInstall({ button: $('install'), hint: $('installHint') });
setupWorker({
  onUpdate(apply) {
    $('update').hidden = false;
    $('update').querySelector('button').onclick = apply;
  },
});
takeShared().then((files) => {
  if (!files.length) return;
  show('form');
  addPhotos(files);
}).catch(console.error);
