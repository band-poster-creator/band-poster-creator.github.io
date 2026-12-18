// Fecha con calendario propio (semana de lunes a domingo) y hora siempre en 24 h.
const long = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const short = new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const monthName = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' });

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (s) => {
  const [y, m, d] = (s || '').split('-').map(Number);
  return y ? new Date(y, m - 1, d) : null;
};
const shift = (d, days) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);

// Cambia de mes sin saltarse ninguno: del 31 de enero se pasa al 28 de febrero.
function shiftMonth(d, n) {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
}

// Acepta 21:30, 21.30, 2130, 930, 21h o 9. Devuelve HH:MM, o '' si no es una hora.
export function parseTime(text) {
  const t = text.trim().toLowerCase().replace(/\s*h(oras?)?\.?$/, '').replace(/\s/g, '');
  const m = t.match(/^(\d{1,2})[:.,h](\d{2})$/) || t.match(/^(\d{1,2})(\d{2})$/) || t.match(/^(\d{1,2})[:.,h]?$/);
  if (!m) return '';
  const h = Number(m[1]), min = Number(m[2] || 0);
  return h < 24 && min < 60 ? `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` : '';
}

const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

export function setupWhen({ dateButton, datePanel, timeInput, timePanel, onDate, onTime }) {
  let value = '';
  let focus = new Date();

  // ---------- Fecha ----------
  const title = el('p', { className: 'month', id: 'calTitle' });
  title.setAttribute('aria-live', 'polite');
  const arrow = (n, label, d) => {
    const b = el('button', { type: 'button', className: 'round', innerHTML: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>` });
    b.setAttribute('aria-label', label);
    b.onclick = () => { focus = shiftMonth(focus, n); paint(); };
    return b;
  };
  const grid = el('table');
  grid.setAttribute('role', 'grid');
  grid.setAttribute('aria-labelledby', 'calTitle');
  const days = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const head = el('tr', {}, ...days.map((d) => {
    const th = el('th', { textContent: d === 'miércoles' ? 'X' : d[0].toUpperCase(), scope: 'col' });
    th.abbr = d;
    return th;
  }));
  const body = el('tbody');
  grid.append(el('thead', {}, head), body);
  const clear = el('button', { type: 'button', className: 'x', textContent: 'Sin fecha' });
  clear.onclick = () => pick('');
  datePanel.append(el('div', { className: 'calHead' }, arrow(-1, 'Mes anterior', 'M15 5l-7 7 7 7'), title, arrow(1, 'Mes siguiente', 'M9 5l7 7-7 7')), grid, clear);

  function paint(moveFocus = false) {
    const name = monthName.format(focus);
    title.textContent = name[0].toUpperCase() + name.slice(1);
    clear.hidden = !value;
    const first = new Date(focus.getFullYear(), focus.getMonth(), 1);
    let d = shift(first, -((first.getDay() + 6) % 7));
    const today = iso(new Date());
    const rows = [];
    do {
      const tr = el('tr');
      for (let i = 0; i < 7; i++, d = shift(d, 1)) {
        const day = d, key = iso(d);
        const td = el('td');
        td.setAttribute('role', 'gridcell');
        if (day.getMonth() === focus.getMonth()) {
          const b = el('button', { type: 'button', textContent: day.getDate(), tabIndex: key === iso(focus) ? 0 : -1 });
          b.setAttribute('aria-label', long.format(day));
          b.dataset.day = key;
          if (key === value) td.setAttribute('aria-selected', 'true');
          if (key === today) b.setAttribute('aria-current', 'date');
          if (key < today) b.className = 'past';
          b.onclick = () => pick(key);
          td.append(b);
        }
        tr.append(td);
      }
      rows.push(tr);
    } while (d.getMonth() === focus.getMonth());
    body.replaceChildren(...rows);
    if (moveFocus) body.querySelector('[tabindex="0"]').focus();
  }

  grid.addEventListener('keydown', (e) => {
    const move = {
      ArrowLeft: () => shift(focus, -1), ArrowRight: () => shift(focus, 1), ArrowUp: () => shift(focus, -7), ArrowDown: () => shift(focus, 7),
      PageUp: () => shiftMonth(focus, -1), PageDown: () => shiftMonth(focus, 1),
      Home: () => shift(focus, -((focus.getDay() + 6) % 7)), End: () => shift(focus, 6 - ((focus.getDay() + 6) % 7)),
    }[e.key];
    if (!move) return;
    e.preventDefault();
    e.stopPropagation();
    focus = move();
    paint(true);
  });

  function open(yes) {
    datePanel.hidden = !yes;
    dateButton.setAttribute('aria-expanded', yes);
    if (!yes) return;
    timePanel.hidden = true;
    focus = fromIso(value) || new Date();
    paint(true);
    datePanel.scrollIntoView({ block: 'nearest' });
  }

  function setDate(v) {
    value = fromIso(v) ? v : '';
    dateButton.textContent = value ? short.format(fromIso(value)).replace(/\./g, '') : 'Elegir';
    dateButton.classList.toggle('empty', !value);
  }

  function pick(v) {
    setDate(v);
    open(false);
    dateButton.focus();
    onDate(value);
  }
  dateButton.onclick = () => open(datePanel.hidden);
  datePanel.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    open(false);
    dateButton.focus();
  });

  // ---------- Hora ----------
  // Atajos con las horas típicas de concierto, y cualquier hora: primero la hora, luego los minutos.
  const pad = (n) => String(n).padStart(2, '0');
  const keypad = (label, values, choose) => {
    const box = el('div', { className: 'clock', role: 'group' });
    box.setAttribute('aria-label', label);
    const buttons = values.map((v) => {
      const b = el('button', { type: 'button', textContent: v });
      b.onclick = () => choose(v);
      return b;
    });
    // Flechas: izquierda y derecha de uno en uno, arriba y abajo de fila en fila.
    box.addEventListener('keydown', (e) => {
      const i = buttons.indexOf(document.activeElement);
      const cols = getComputedStyle(box).gridTemplateColumns.split(' ').length;
      const to = { ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - cols, ArrowDown: i + cols }[e.key];
      if (i < 0 || to === undefined || !buttons[to]) return;
      e.preventDefault();
      buttons[to].focus();
    });
    box.append(...buttons);
    return { box, buttons };
  };
  const now = () => (parseTime(timeInput.value) || '').split(':');
  const chooseTime = (t, close) => {
    setTime(t);
    onTime(t);
    if (close) closeTime();
  };
  const quick = keypad('Horas habituales', ['20:00', '20:30', '21:00', '21:30', '22:00', '22:30'], (t) => chooseTime(t, true));
  const hours = keypad('Hora', Array.from({ length: 24 }, (_, h) => pad(h)), (h) => {
    chooseTime(`${h}:${now()[1] || '00'}`, false);
    // Sigue abierto para los minutos.
    (minutes.buttons.find((b) => b.getAttribute('aria-pressed') === 'true') || minutes.buttons[0]).focus();
  });
  const minutes = keypad('Minutos', Array.from({ length: 12 }, (_, i) => pad(i * 5)), (m) => chooseTime(`${now()[0] || '21'}:${m}`, true));
  quick.box.classList.add('quick');
  hours.box.classList.add('hours');
  minutes.box.classList.add('minutes');
  timePanel.append(
    quick.box,
    el('p', { className: 'clockLabel', textContent: 'Hora' }), hours.box,
    el('p', { className: 'clockLabel', textContent: 'Minutos' }), minutes.box,
  );

  function paintTime() {
    const t = parseTime(timeInput.value);
    const [h, m] = (t || '').split(':');
    for (const b of quick.buttons) b.setAttribute('aria-pressed', b.textContent === t);
    for (const b of hours.buttons) b.setAttribute('aria-pressed', b.textContent === h);
    for (const b of minutes.buttons) b.setAttribute('aria-pressed', b.textContent === m);
  }

  function setTime(t) {
    timeInput.value = t;
    timeInput.removeAttribute('aria-invalid');
    paintTime();
  }
  // Cerrar devuelve el foco al campo sin volver a abrir el panel.
  let returning = false;
  function closeTime() {
    timePanel.hidden = true;
    returning = true;
    timeInput.focus();
    returning = false;
  }
  // Al abrir, el panel entero a la vista (en el móvil los minutos quedaban debajo).
  function openTime() {
    if (!datePanel.hidden) open(false);
    if (!timePanel.hidden) return;
    timePanel.hidden = false;
    requestAnimationFrame(() => timePanel.scrollIntoView({ block: 'nearest' }));
  }
  timeInput.addEventListener('focus', () => { if (!returning) openTime(); });
  // Tocar el campo con el panel cerrado lo vuelve a abrir.
  timeInput.addEventListener('click', openTime);
  timeInput.addEventListener('input', () => {
    paintTime();
    onTime(parseTime(timeInput.value));
  });
  timeInput.addEventListener('change', () => {
    const raw = timeInput.value.trim(), t = parseTime(raw);
    if (t || !raw) setTime(t);
    else timeInput.setAttribute('aria-invalid', 'true');
  });
  timeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'Enter') { timePanel.hidden = true; timeInput.blur(); }
    // Flecha abajo: abrir el panel si hace falta y entrar, en la hora marcada o en el primer atajo.
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      openTime();
      (hours.buttons.find((b) => b.getAttribute('aria-pressed') === 'true') || quick.buttons[0]).focus();
    }
  });
  timePanel.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    closeTime();
  });
  // Se cierran al seguir con otra cosa.
  document.addEventListener('pointerdown', (e) => {
    if (!timePanel.hidden && e.target !== timeInput && !timePanel.contains(e.target)) timePanel.hidden = true;
    if (!datePanel.hidden && e.target !== dateButton && !datePanel.contains(e.target)) open(false);
  });
  document.addEventListener('focusin', (e) => {
    if (!timePanel.hidden && e.target !== timeInput && !timePanel.contains(e.target)) timePanel.hidden = true;
  });

  setDate('');
  return { setDate, setTime };
}
