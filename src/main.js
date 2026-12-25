import { venueMark, asLink } from './qr.js';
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
import { load, save, pack, unpack } from './store.js';
import { setupInstall, setupWorker, takeShared } from './pwa.js';
import { setupWhen } from './when.js';
import { setupEditor } from './edit.js';
import { posterPdf } from './pdf.js';
import { retouch } from './retouch.js';
import { prepareLogo } from './lib/logo.js';
import { toCanvas, toBlob, removeBg, brokenImport, placeholders } from './images.js';
import { t, lang, translate, setLang, dateNames } from './i18n.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const demo = placeholders();
const state = { style: 'grunge', format: 'a3', seeds: [1], pos: 0, fields: {}, members: [], logo: null, bandLogo: null, showName: false, palettes: {}, moves: {} };

let statusTimer;
// keep: el aviso se queda hasta el siguiente (mientras se crea un archivo).
const status = (text = '', { keep = false } = {}) => {
  $('status').textContent = text;
  clearTimeout(statusTimer);
  // Unos 4 s, o más si el texto es largo: da tiempo a leerlo.
  if (!keep) statusTimer = setTimeout(() => { $('status').textContent = ''; }, Math.max(4000, text.length * 70));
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
  const sample = empty ? { band: t('poster.band'), venue: t('poster.venue'), place: t('poster.place'), time: '21:30', date: '2027-01-23' } : {};
  const v = { ...f, ...sample };
  return {
    style: state.style, format, seed, figs,
    palette: state.palettes[state.style], moves: state.moves[moveKey(seed, format)],
    data: {
      band: state.bandLogo && !state.showName ? '' : v.band || '', bandLogo: state.bandLogo, time: v.time || '', hour: v.time ? t('poster.hour', { time: v.time }) : '', live: t('poster.live'), date: parseDate(v.date, dateNames()), venue: v.venue || '',
      place: v.place || '', extra: v.extra || '', logo: venueMark(state.logo?.canvas || null, f.qr),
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
      shot.canvas.setAttribute('aria-label', t('studio.preview'));
      $('poster').replaceChildren(shot.canvas);
      document.documentElement.style.setProperty('--tint', shot.tint);
      editor.update(shot);
      renderSample();
      await new Promise((ok) => setTimeout(ok));
    } while (again);
  } catch (e) {
    console.error(e);
    status(t('status.drawFailed'));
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
  $('sample').firstChild.textContent = t(noText && noPeople ? 'sample.all' : noText ? 'sample.text' : 'sample.people');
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
    b.setAttribute('aria-label', t('studio.variation', { n: start + i + 1 }));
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
  $('newGig').hidden = !GIG.some((k) => state.fields[k]) && !state.logo;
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
      logo: await pack(state.logo?.blob), bandLogo: await pack(state.bandLogo?.blob), showName: state.showName,
      members: await Promise.all(state.members.map(async ({ id, zoom, useCut, photoBlob, cutBlob, cutAt }) => ({ id, zoom, useCut, cutAt, photoBlob: await pack(photoBlob), cutBlob: await pack(cutBlob) }))),
    });
  } catch (e) {
    console.error(e);
    status(t('status.saveFailed'));
  }
}

// ---------- Deshacer ----------
// Guarda personas (con su tamaño y recorte) y retoques antes de cada cambio.
// Los textos del formulario ya tienen el deshacer propio del navegador.
let picked = null; // persona seleccionada en el póster
const history = { back: [], ahead: [], key: '', at: 0 };
// Los datos del concierto solo se guardan al vaciarlos: si no, deshacer otra cosa
// borraría lo escrito después.
const snapshot = (gig = false) => ({
  members: state.members.map((m) => [m, m.zoom, m.useCut]), moves: JSON.stringify(state.moves),
  ...(gig && { fields: { ...state.fields }, logo: state.logo }),
});

// `key` agrupa cambios seguidos de lo mismo, como arrastrar el tamaño.
function remember(key = '', gig = false) {
  const now = Date.now();
  const same = key && key === history.key && now - history.at < 1200;
  history.key = key;
  history.at = now;
  if (same) return;
  history.back.push(snapshot(gig));
  if (history.back.length > 60) history.back.shift();
  history.ahead.length = 0;
}

function restore(snap) {
  state.members = snap.members.map(([m, zoom, useCut]) => Object.assign(m, { zoom, useCut }));
  state.moves = JSON.parse(snap.moves);
  if (snap.fields) setGig(snap.fields, snap.logo);
  // Si se quitó antes de recortarla, el recorte quedó sin hacer.
  for (const m of state.members) if (!m.cut && !m.error && !m.queued) enqueueCut(m);
  history.key = '';
  renderMembers();
  changed();
}

function undo(redo = false) {
  const [from, to] = redo ? [history.ahead, history.back] : [history.back, history.ahead];
  if (!from.length) return status(t(redo ? 'status.nothingRedo' : 'status.nothingUndo'));
  to.push(snapshot(!!from.at(-1).fields));
  restore(from.pop());
  hideUndo();
  status(t(redo ? 'status.redone' : 'status.undone'));
}

let undoTimer;
function offerUndo(text) {
  $('status').textContent = '';
  $('undo').firstChild.textContent = text + ' ';
  $('undo').hidden = false;
  waitUndo();
}
// Se va solo a los 8 s, pero no mientras el ratón o el foco están encima.
const UNDO_MS = 8000;
const holdingUndo = () => $('undo').matches(':hover, :focus-within');
function waitUndo() {
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => (holdingUndo() ? null : hideUndo()), UNDO_MS);
}
function hideUndo() {
  clearTimeout(undoTimer);
  $('undo').hidden = true;
}
$('undo').querySelector('button').onclick = () => undo();
$('undo').addEventListener('pointerleave', () => !$('undo').hidden && waitUndo());
$('undo').addEventListener('focusout', (e) => !$('undo').hidden && !$('undo').contains(e.relatedTarget) && waitUndo());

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
const SWAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11a7 7 0 0 1 12.2-4.7M19 13a7 7 0 0 1-12.2 4.7"/><path d="M18 2.5v4h-4M6 21.5v-4h4"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

function memberRow(m, i) {
  const li = document.createElement('li');
  li.className = picked === m.id ? 'member on' : 'member';
  li.dataset.id = m.id;
  const n = i + 1;

  // Tocar la foto la selecciona en el póster: así se llega también a quien quedó tapado.
  const pic = document.createElement('button');
  pic.type = 'button';
  pic.className = 'pic';
  pic.setAttribute('aria-label', t('member.pick', { n }));
  pic.title = t('member.pick', { n });
  pic.onclick = () => { show('poster'); requestAnimationFrame(() => editor.pick(m.id)); };
  const thumb = document.createElement('img');
  thumb.className = 'thumb';
  thumb.alt = t('member.photo', { n });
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
    first.append(box, t('member.cutout'));
  } else {
    first.className = m.error ? 'state bad' : 'state';
    first.textContent = m.error ? t(m.error) : m.progress || t('member.queued');
    m.stateEl = first;
    if (m.error) {
      const again = Object.assign(document.createElement('button'), { type: 'button', className: 'retry', textContent: t('member.retry') });
      again.setAttribute('aria-label', t('member.retryLabel', { n }));
      again.onclick = () => retryCut(m);
      first.append(' ', again);
    }
  }
  const size = document.createElement('label');
  size.className = 'size';
  size.textContent = t('member.size');
  const range = Object.assign(document.createElement('input'), { type: 'range', min: 0.6, max: 1.6, step: 0.05 });
  range.value = m.zoom;
  range.oninput = () => { remember(`zoom:${m.id}`); m.zoom = Number(range.value); changed({ wait: 120 }); };
  size.append(range);
  let line = first;
  if (m.cut) {
    // Retocar a mano lo que el recortador no acierta: la batería entera, el mástil de una guitarra.
    line = Object.assign(document.createElement('div'), { className: 'first' });
    const touch = Object.assign(document.createElement('button'), { type: 'button', className: 'touch', textContent: t('retouch.open') });
    touch.setAttribute('aria-label', t('retouch.openLabel', { n }));
    touch.onclick = () => touchUp(m.id);
    line.append(first, touch);
  }
  body.append(line, size);

  const remove = Object.assign(document.createElement('button'), { type: 'button', className: 'remove', innerHTML: CROSS });
  remove.setAttribute('aria-label', t('member.remove', { n }));
  remove.onclick = () => {
    remember();
    state.members = state.members.filter((o) => o !== m);
    renderMembers();
    changed();
    offerUndo(t('member.removed', { n }));
    // El foco pasa a la fila siguiente, o al botón de añadir.
    ($('members').children[Math.min(i, state.members.length - 1)]?.querySelector('.remove') || $('photoInput')).focus();
  };

  // Cambiar la foto deja a la persona en su sitio, con su tamaño y sus retoques.
  const swap = Object.assign(document.createElement('button'), { type: 'button', className: 'swapPhoto', innerHTML: SWAP });
  swap.setAttribute('aria-label', t('member.replace', { n }));
  swap.title = t('member.replace', { n });
  swap.onclick = () => { replacing = m.id; $('replaceInput').click(); };
  const actions = Object.assign(document.createElement('div'), { className: 'actions' });
  actions.append(remove, swap);

  li.append(pic, body, actions);
  return li;
}

function renderMembers() {
  $('members').replaceChildren(...state.members.map(memberRow));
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
  offerUndo(t('member.swapped', { a: i + 1, b: j + 1 }));
  return true;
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
      m.error = 'cut.offline';
      renderMembers();
      changed();
      return;
    }
    try {
      tell(t('cut.preparing'));
      const cut = await removeBg(m.photo, tell);
      cutterReady = true;
      m.cutBlob = await toBlob(cut);
      m.cut = cut;
      m.cutAt = cut.offset;
    } catch (e) {
      console.error(e);
      if (brokenImport(e)) needsReload = true;
      m.error = navigator.onLine ? 'cut.failed' : 'cut.offline';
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

// Retoque a mano del recorte. Los recortes de antes no guardaban dónde iban en la foto: se rehacen.
async function touchUp(id) {
  let m = state.members.find((o) => o.id === id);
  if (!m?.cut) return;
  let { cut, cutAt } = m;
  if (!cutAt) {
    status(t('retouch.preparing'), { keep: true });
    try { cut = await removeBg(m.photo, () => {}); cutAt = cut.offset; } catch (e) { console.error(e); return status(t('cut.failed')); }
    status();
  }
  const out = await retouch(m.photo, cut, cutAt);
  m = state.members.find((o) => o.id === id);
  if (!out || !m) return;
  const n = state.members.indexOf(m) + 1;
  if (out === 'empty') return status(t('retouch.empty'));
  remember();
  // Otra persona con el mismo id, como al cambiar la foto: así deshacer recupera el recorte de antes.
  const next = { ...m, cut: out, cutBlob: await toBlob(out), cutAt: out.offset, useCut: true, stateEl: null };
  state.members[n - 1] = next;
  renderMembers();
  changed();
  offerUndo(t('retouch.applied', { n }));
}

let replacing = null;
$('replaceInput').onchange = (e) => { replacePhoto(replacing, e.target.files[0]); e.target.value = ''; };
async function replacePhoto(id, file) {
  const i = state.members.findIndex((o) => o.id === id);
  if (i < 0 || !file) return;
  try {
    const photo = await toCanvas(file);
    const photoBlob = await toBlob(photo, 'image/webp', 0.92);
    remember();
    // Una persona nueva con el mismo id: los retoques del póster van por id, y deshacer recupera la anterior.
    const old = state.members[i];
    const m = { id, photo, photoBlob, cut: null, cutBlob: null, useCut: true, zoom: old.zoom };
    state.members[i] = m;
    enqueueCut(m);
    renderMembers();
    changed();
    status();
    offerUndo(t('member.replaced', { n: i + 1 }));
  } catch (e) {
    console.error(e);
    status(t(/\.hei[cf]$/i.test(file.name) || /hei[cf]/.test(file.type) ? 'status.heic' : 'status.badPhoto', { name: file.name }));
  }
}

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
      status(t(/\.hei[cf]$/i.test(file.name) || /hei[cf]/.test(file.type) ? 'status.heic' : 'status.badPhoto', { name: file.name }));
    }
  }
  renderMembers();
  changed();
}

// ---------- Logos ----------
const LOGOS = {
  bandLogo: { empty: 'logo.band', read: (c) => ({ raw: c, ...prepareLogo(c) }) },
  logo: { empty: 'logo.venue', read: (c) => ({ raw: c, canvas: c }) },
};

async function readLogo(key, blob) {
  return { blob, ...LOGOS[key].read(await toCanvas(blob)) };
}

function renderLogo(key) {
  if (key === 'bandLogo') {
    $('nameToo').hidden = !state.bandLogo;
    $('showName').checked = state.showName;
  }
  const has = !!state[key];
  const alt = t(key === 'bandLogo' ? 'logo.bandLabel' : 'logo.venueLabel');
  $(key).replaceChildren(has ? Object.assign(new Image(), { alt, src: state[key].raw.toDataURL() }) : t(LOGOS[key].empty));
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
    status(t('status.badLogo', { name: file.name }));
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
  $('colors').replaceChildren(pick(undefined, t('studio.auto')), ...palettes.map((p, i) => pick(i, t('studio.palette', { n: i + 1 }), p)));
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
    if (key === 'style' && value === 'psych') b.dataset.i18n = 'style.psych';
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
  // Un nombre solo con emojis u otras letras se queda vacío: entonces «poster».
  const clean = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const slug = [clean(state.fields.band || '') || 'poster', state.fields.date, state.style, format].filter(Boolean).join('-');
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

const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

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
    status(t('status.exportFailed'));
  } finally {
    for (const b of exportButtons) b.disabled = false;
    $('download').classList.remove('busy');
  }
}

$('download').onclick = () => exporting(t('status.makingPng'), async () => {
  const { blob, name } = await makePng();
  saveFile(blob, name);
  // En el iPhone lo descargado va a Archivos; a Fotos se llega compartiendo.
  status(t(iOS && !$('share').hidden ? 'status.pngFiles' : 'status.pngDone'));
});

// Texto para acompañar el póster al publicarlo: solo las líneas con datos.
function caption(f, language = lang) {
  const day = f.date && new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${f.date}T12:00`));
  const when = [day && day[0].toUpperCase() + day.slice(1), f.time].filter(Boolean).join(' · ');
  const where = [f.venue, f.place].filter(Boolean).join(' · ');
  return [
    f.band && `🎸 ${t('caption.live', { band: f.band })}`,
    when && `📅 ${when}`,
    where && `📍 ${where}`,
    f.extra && `🎟️ ${f.extra}`,
    f.qr && asLink(f.qr),
  ].filter(Boolean).join('\n');
}

const exports = {
  text: async () => {
    const f = state.fields;
    if (!GIG.some((k) => f[k])) return status(t('status.nothingToCopy'));
    try { await navigator.clipboard.writeText(caption(f)); status(t('status.copied')); }
    catch { status(t('status.noCopy')); }
  },
  pdf: () => exporting(t('status.makingPdf'), async () => {
    const { blob, width, height } = await makeImage('a3', 'image/jpeg');
    saveFile(await posterPdf(blob, width, height), fileName('a3', 'pdf'));
    status(t('status.pdfDone'));
  }),
  all: () => exporting(t('status.makingAll'), async () => {
    const all = Object.entries(FORMATS);
    for (const [i, [format, { label }]] of all.entries()) {
      status(t('status.makingOne', { i: i + 1, n: all.length, label }), { keep: true });
      saveFile((await makeImage(format)).blob, fileName(format, 'png'));
    }
    status(t('status.allDone'));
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
$('share').onclick = () => exporting(t('status.makingPng'), async () => {
  const { blob, name } = await makePng();
  try {
    await navigator.share({ files: [new File([blob], name, { type: 'image/png' })] });
    status();
  } catch (e) {
    if (e.name === 'AbortError') return status();
    // El navegador solo deja compartir justo después de un toque, y crear el PNG puede tardar más.
    if (e.name === 'NotAllowedError') return status(t('status.tapShare'));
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

// Para el siguiente concierto: se vacía lo del sitio y la fecha; banda y fotos se quedan.
const GIG = ['date', 'time', 'venue', 'place', 'extra', 'qr'];
function setGig(fields, logo) {
  state.fields = { ...fields };
  for (const k of GIG) if (form.elements[k]) form.elements[k].value = fields[k] || '';
  when.setDate(fields.date || '');
  when.setTime(fields.time || '');
  state.logo = logo;
  renderLogo('logo');
}
$('newGig').onclick = () => {
  rememberVenue();
  remember('', true);
  setGig({ ...state.fields, ...Object.fromEntries(GIG.map((k) => [k, ''])) }, null);
  offerUndo(t('gig.cleared'));
  changed();
  $('dateButton').focus();
};

form.onsubmit = (e) => e.preventDefault();
// Intro (o «Siguiente» en el teclado del móvil) pasa al campo de texto siguiente; en el último, cierra el teclado.
const textFields = () => [...form.querySelectorAll('input:not([type=file]):not([type=hidden]):not([type=checkbox]):not([type=radio])')].filter((i) => i.offsetParent);
form.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing || e.target.tagName !== 'INPUT') return;
  const list = textFields(), i = list.indexOf(e.target);
  if (i < 0) return;
  e.preventDefault();
  const next = list[i + 1];
  if (next) next.focus(); else e.target.blur();
});
// Cerca del límite de letras, un contador lo avisa en vez de cortar sin decir nada.
for (const input of form.querySelectorAll('input[maxlength]')) {
  if (input.name === 'time') continue;
  const count = document.createElement('span');
  count.className = 'count'; count.hidden = true; count.setAttribute('aria-live', 'polite');
  input.after(count);
  const update = () => {
    const left = input.maxLength - input.value.length;
    count.hidden = left > 10;
    count.textContent = `${input.value.length}/${input.maxLength}`;
    count.classList.toggle('full', left <= 0);
  };
  input.addEventListener('input', update);
  input.addEventListener('blur', () => { count.hidden = true; });
  input.addEventListener('focus', update);
}
form.addEventListener('input', (e) => {
  if (e.target.name && e.target.name !== 'time') setField(e.target.name, e.target.value.trim());
  if (e.target.name === 'venue') fillPlace();
});

// Salas ya usadas: se sugieren al escribir y, al elegir una, se pone su dirección.
const VENUES = 'bpc-venues';
const venues = () => { try { return JSON.parse(localStorage.getItem(VENUES)) || []; } catch { return []; } };
const same = (a, b) => a.toLocaleLowerCase() === b.toLocaleLowerCase();
function showVenues() {
  $('venueList').replaceChildren(...venues().map((v) => Object.assign(document.createElement('option'), { value: v.venue, label: v.place })));
  // Sin salas guardadas, sin la flecha de sugerencias que pone Chrome.
  form.elements.venue.toggleAttribute('list', false);
  if (venues().length) form.elements.venue.setAttribute('list', 'venueList');
}
function rememberVenue() {
  const venue = state.fields.venue?.trim(), place = state.fields.place?.trim();
  if (!venue || !place) return;
  const list = [{ venue, place }, ...venues().filter((v) => !same(v.venue, venue))].slice(0, 15);
  try { localStorage.setItem(VENUES, JSON.stringify(list)); } catch { return; }
  showVenues();
}
function fillPlace() {
  const venue = form.elements.venue.value.trim(), place = form.elements.place;
  if (place.value.trim()) return; // lo escrito no se pisa
  const known = venue && venues().find((v) => same(v.venue, venue));
  if (!known) return;
  place.value = known.place;
  setField('place', known.place);
}
form.elements.venue.addEventListener('change', rememberVenue);
form.elements.place.addEventListener('change', rememberVenue);
showVenues();
for (const key of Object.keys(LOGOS)) $(`${key}Input`).onchange = (e) => { setLogo(key, e.target.files[0]); e.target.value = ''; };
for (const key of Object.keys(LOGOS)) {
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
  const key = logoUnder(e.target), row = e.target.closest?.('#members li');
  if (key && files.length) setLogo(key, files[0]);
  else if (row && files.length) replacePhoto(row.dataset.id, files[0]);
  else addPhotos(files);
});
if (/Mac|iPhone|iPad/.test(navigator.platform)) document.querySelector('.desk').dataset.i18n = 'hint.deskMac';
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
    for (const key of Object.keys(LOGOS)) if (s[key]) state[key] = await readLogo(key, unpack(s[key]));
    for (const saved of s.members) {
      const m = { ...saved, photoBlob: unpack(saved.photoBlob), cutBlob: unpack(saved.cutBlob) };
      const full = { ...m, photo: await toCanvas(m.photoBlob), cut: m.cutBlob ? await toCanvas(m.cutBlob) : null };
      state.members.push(full);
      if (!full.cut) enqueueCut(full);
    }
  }
} catch (e) {
  console.error(e);
}
translate();
renderControls();
renderMembers();
for (const key of Object.keys(LOGOS)) renderLogo(key);
draw();

// Cambiar de idioma: textos de la página, lo que se pinta desde aquí y el póster.
$('lang').onclick = () => {
  setLang(lang === 'es' ? 'en' : 'es');
  status();
  renderControls();
  renderMembers();
  for (const key of Object.keys(LOGOS)) renderLogo(key);
  when.relabel();
  png = { version: -1 };
  changed();
};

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

// ---------- Ver en grande ----------
// El póster a pantalla completa, a doble resolución de la pantalla: se puede ampliar con los dedos.
$('zoom').addEventListener('pointerdown', (e) => e.stopPropagation());
$('zoom').onclick = async () => {
  const big = $('big'), view = big.querySelector('.view');
  const px = Math.min(FORMATS[state.format].px[0], Math.round(Math.max(innerWidth, innerHeight * 0.7) * (devicePixelRatio || 1) * 1.5));
  big.classList.remove('full');
  view.replaceChildren();
  big.showModal();
  const { canvas } = await renderPoster({ ...posterInput(), width: px });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', t('zoom.label'));
  canvas.onclick = () => big.classList.toggle('full');
  if (big.open) view.replaceChildren(canvas);
};
$('bigClose').onclick = () => $('big').close();
$('big').addEventListener('close', () => $('big').querySelector('.view').replaceChildren());
