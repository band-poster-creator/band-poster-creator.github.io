// Textos de la app en español e inglés. En el HTML, data-i18n pone el texto de un
// elemento y data-i18n-aria, -placeholder o -title el de ese atributo.
const ES = {
  'meta.description': 'Crea el póster del próximo concierto de tu banda con vuestras fotos, sin subirlas a ningún sitio.',
  'lang.switch': 'EN', 'lang.switchLabel': 'EN: view the page in English',
  'form.label': 'Datos del concierto',
  'form.gig': 'Concierto', 'form.band': 'Banda', 'form.bandPh': 'Nombre de la banda',
  'form.date': 'Fecha', 'form.time': 'Hora', 'form.timePanel': 'Elegir la hora',
  'form.venue': 'Sala', 'form.venuePh': 'Nombre del sitio',
  'form.place': 'Localización', 'form.placePh': 'Calle y ciudad',
  'form.extra': 'Algo más', 'form.extraPh': 'Opcional: precio, teloneros',
  'form.members': 'Integrantes', 'form.addPhotos': 'Añadir fotos',
  'hint.photos': 'Una foto por persona. No salen de tu navegador.',
  'hint.desk': ' También puedes arrastrarlas aquí o pegarlas con Ctrl+V.',
  'hint.deskMac': ' También puedes arrastrarlas aquí o pegarlas con ⌘V.',
  'hint.poster': 'En el póster, toca a alguien para moverlo, girarlo o ponerlo delante o detrás de los demás.',
  'form.logos': 'Logos', 'logo.band': 'De la banda', 'logo.venue': 'De la sala',
  'logo.bandLabel': 'Logo de la banda', 'logo.venueLabel': 'Logo de la sala',
  'logo.removeBand': 'Quitar el logo de la banda', 'logo.removeVenue': 'Quitar el logo de la sala',
  'logo.remove': 'Quitar', 'logo.nameToo': 'Poner también el nombre de la banda',
  'install.button': 'Instalar la app', 'install.ios': 'Para instalarla en iPhone o iPad: Compartir y «Añadir a pantalla de inicio».',
  'credits.by': 'Hecho por ',
  'studio.style': 'Estilo', 'studio.format': 'Formato', 'studio.colors': 'Colores', 'studio.auto': 'Auto',
  'studio.palette': 'Colores {n}', 'studio.variation': 'Variación {n}',
  'studio.prev': 'Variaciones anteriores', 'studio.next': 'Más variaciones', 'studio.strip': 'Variaciones',
  'studio.preview': 'Vista previa del póster',
  'retouch.title': 'Retocar recorte', 'retouch.cancel': 'Cancelar', 'retouch.done': 'Hecho', 'retouch.brush': 'Pincel', 'retouch.erase': 'Borrar', 'retouch.restore': 'Recuperar', 'retouch.eraseTip': 'Borrar lo que sobra (E)', 'retouch.restoreTip': 'Recuperar lo que falta (R)', 'retouch.size': 'Pincel', 'retouch.undo': 'Deshacer trazo', 'retouch.undoTip': 'Deshacer trazo (Ctrl+Z)', 'retouch.redo': 'Rehacer trazo', 'retouch.redoTip': 'Rehacer trazo (Ctrl+Mayús+Z)', 'retouch.result': 'Ver solo el resultado', 'retouch.resultTip': 'Ver solo el resultado (V)', 'retouch.hint': 'Pinta encima para borrar o recuperar. Para ampliar, usa dos dedos o la rueda del ratón.', 'retouch.canvas': 'Foto con el recorte: lo tenue se quita', 'retouch.open': 'Retocar', 'retouch.openLabel': 'Retocar el recorte de la persona {n}', 'retouch.applied': 'Recorte de la persona {n} retocado', 'retouch.empty': 'Has borrado a la persona entera: no se ha cambiado el recorte.', 'retouch.preparing': 'Preparando el retoque…',
  'zoom.open': 'Ver en grande', 'zoom.label': 'Póster en grande', 'zoom.close': 'Cerrar',
  'sample.all': 'Es un ejemplo', 'sample.text': 'Los textos son de ejemplo', 'sample.people': 'Las personas son de ejemplo', 'sample.fill': 'Poner los vuestros',
  'tools.label': 'Ajustar a esta persona', 'tools.swap': 'Cambiar de sitio',
  'tools.front': 'Poner delante de los demás', 'tools.frontShort': 'Delante (Re Pág)',
  'tools.back': 'Poner detrás de los demás', 'tools.backShort': 'Detrás (Av Pág)',
  'tools.smaller': 'Más pequeño', 'tools.bigger': 'Más grande',
  'tools.smallerTip': 'Más pequeño (− o rueda del ratón)', 'tools.biggerTip': 'Más grande (+ o rueda del ratón)',
  'tools.left': 'Girar a la izquierda', 'tools.right': 'Girar a la derecha', 'tools.reset': 'Restablecer',
  'tools.flip': 'Dar la vuelta (espejo)', 'tools.flipTip': 'Dar la vuelta (M)',
  'tools.pick': 'Toca a la persona con la que cambiarla', 'tools.cancel': 'Cancelar',
  'dock.label': 'Vista y descarga', 'dock.view': 'Vista', 'dock.form': 'Datos', 'dock.poster': 'Póster',
  'dock.share': 'Compartir', 'dock.download': 'Descargar', 'dock.more': 'Más formas de descargar',
  'menu.pdf': 'A3 en PDF', 'menu.pdfNote': 'Para la imprenta, con 3 mm de sangrado',
  'menu.all': 'Los tres formatos', 'menu.allNote': 'A3, post y story en PNG',
  'menu.text': 'Copiar texto para redes', 'menu.textNote': 'Banda, fecha, sitio y enlace, para pegar al publicar',
  'caption.live': '{band} en directo', 'status.copied': 'Texto copiado. Pégalo al publicar el póster.', 'status.noCopy': 'No se ha podido copiar el texto.', 'status.nothingToCopy': 'Pon antes los datos del concierto.',
  'form.newGig': 'Nuevo concierto', 'form.newGigTitle': 'Vacía fecha, hora, sala, localización, algo más, QR y logo de la sala',
  'form.qr': 'Enlace para el QR', 'form.qrPh': 'Opcional: web de entradas',
  'gig.cleared': 'Datos del concierto vaciados.',
  'undo.button': 'Deshacer', 'update.text': 'Hay una versión nueva. ', 'update.button': 'Actualizar',
  'style.psych': 'Psicodelia',
  'member.name': 'persona {n}', 'member.photo': 'Foto de la persona {n}', 'member.pick': 'Retocar a la persona {n} en el póster', 'member.cutout': 'Quitar fondo',
  'member.queued': 'En cola para recortar', 'member.size': 'Tamaño', 'member.retry': 'Reintentar',
  'member.retryLabel': 'Reintentar el recorte de la persona {n}', 'member.remove': 'Quitar a la persona {n}', 'member.replace': 'Cambiar la foto de la persona {n}', 'member.replaced': 'Foto de la persona {n} cambiada',
  'member.removed': 'Has quitado a la persona {n}.', 'member.swapped': 'Cambiadas de sitio la persona {a} y la {b}.',
  'cut.offline': 'Sin conexión: se usa la foto entera hasta que vuelva.',
  'cut.failed': 'No se ha podido recortar. Se usa la foto entera.',
  'cut.preparing': 'Preparando el recorte…', 'cut.cutting': 'Recortando…', 'cut.downloading': 'Descargando el recortador, {n}\u00a0%',
  'status.drawFailed': 'No se ha podido dibujar el póster. Prueba otra variación.',
  'status.saveFailed': 'No se ha podido guardar en el navegador. Descarga el póster antes de cerrar.',
  'status.nothingRedo': 'No hay nada que rehacer.', 'status.nothingUndo': 'No hay nada que deshacer.',
  'status.redone': 'Rehecho.', 'status.undone': 'Deshecho.',
  'status.badPhoto': 'No se puede abrir {name}. Prueba con JPG, PNG o WebP.',
  'status.heic': 'Este navegador no abre fotos HEIC del iPhone ({name}). Pásala a JPG o súbela desde el propio iPhone.',
  'status.badLogo': 'No se puede abrir {name}. Prueba con PNG, JPG o SVG.',
  'status.exportFailed': 'No se ha podido crear el archivo. Cierra otras pestañas y vuelve a intentarlo.',
  'status.makingPng': 'Creando el PNG…', 'status.pngDone': 'PNG descargado.',
  'status.pngFiles': 'PNG guardado en Archivos. Para tenerlo en Fotos, pulsa Compartir (junto a Descargar) y luego «Guardar imagen».',
  'status.makingPdf': 'Creando el PDF…', 'status.pdfDone': 'PDF descargado.',
  'status.makingAll': 'Creando los tres formatos…', 'status.makingOne': 'Creando {i} de {n}: {label}…',
  'status.allDone': 'Descargados A3, post y story.', 'status.tapShare': 'Ya está listo. Toca otra vez para compartir.',
  'date.choose': 'Elegir', 'date.none': 'Sin fecha', 'date.prev': 'Mes anterior', 'date.next': 'Mes siguiente',
  'time.quick': 'Horas habituales', 'time.hour': 'Hora', 'time.minutes': 'Minutos',
  'form.timeError': 'No es una hora. Prueba con 21:30 o 9pm.',
  'poster.band': 'Vuestra banda', 'poster.venue': 'La sala', 'poster.place': 'Calle y ciudad', 'poster.live': 'EN DIRECTO',
  'poster.hour': '{time} H',
};

const EN = {
  'meta.description': 'Make the poster for your band’s next gig with your own photos, without uploading them anywhere.',
  'lang.switch': 'ES', 'lang.switchLabel': 'ES: ver la página en español',
  'form.label': 'Gig details',
  'form.gig': 'Gig', 'form.band': 'Band', 'form.bandPh': 'Band name',
  'form.date': 'Date', 'form.time': 'Time', 'form.timePanel': 'Choose the time',
  'form.venue': 'Venue', 'form.venuePh': 'Name of the place',
  'form.place': 'Location', 'form.placePh': 'Street and city',
  'form.extra': 'Anything else', 'form.extraPh': 'Optional: price, support acts',
  'form.members': 'Members', 'form.addPhotos': 'Add photos',
  'hint.photos': 'One photo per person. They never leave your browser.',
  'hint.desk': ' You can also drag them here or paste them with Ctrl+V.',
  'hint.deskMac': ' You can also drag them here or paste them with ⌘V.',
  'hint.poster': 'On the poster, tap someone to move them, turn them, or bring them in front of or behind the others.',
  'form.logos': 'Logos', 'logo.band': 'Band', 'logo.venue': 'Venue',
  'logo.bandLabel': 'Band logo', 'logo.venueLabel': 'Venue logo',
  'logo.removeBand': 'Remove the band logo', 'logo.removeVenue': 'Remove the venue logo',
  'logo.remove': 'Remove', 'logo.nameToo': 'Show the band name too',
  'install.button': 'Install the app', 'install.ios': 'To install it on iPhone or iPad: Share, then “Add to Home Screen”.',
  'credits.by': 'Made by ',
  'studio.style': 'Style', 'studio.format': 'Format', 'studio.colors': 'Colours', 'studio.auto': 'Auto',
  'studio.palette': 'Colours {n}', 'studio.variation': 'Variation {n}',
  'studio.prev': 'Previous variations', 'studio.next': 'More variations', 'studio.strip': 'Variations',
  'studio.preview': 'Poster preview',
  'retouch.title': 'Touch up cutout', 'retouch.cancel': 'Cancel', 'retouch.done': 'Done', 'retouch.brush': 'Brush', 'retouch.erase': 'Erase', 'retouch.restore': 'Restore', 'retouch.eraseTip': 'Erase what shouldn’t be there (E)', 'retouch.restoreTip': 'Bring back what’s missing (R)', 'retouch.size': 'Brush', 'retouch.undo': 'Undo stroke', 'retouch.undoTip': 'Undo stroke (Ctrl+Z)', 'retouch.redo': 'Redo stroke', 'retouch.redoTip': 'Redo stroke (Ctrl+Shift+Z)', 'retouch.result': 'Show only the result', 'retouch.resultTip': 'Show only the result (V)', 'retouch.hint': 'Paint over the photo to erase or restore. Zoom with two fingers or the mouse wheel.', 'retouch.canvas': 'Photo with the cutout: faded parts are removed', 'retouch.open': 'Touch up', 'retouch.openLabel': 'Touch up the cutout of person {n}', 'retouch.applied': 'Cutout of person {n} touched up', 'retouch.empty': 'You erased the whole person, so the cutout wasn’t changed.', 'retouch.preparing': 'Getting the touch-up ready…',
  'zoom.open': 'View larger', 'zoom.label': 'Poster, larger', 'zoom.close': 'Close',
  'sample.all': 'This is an example', 'sample.text': 'The text is an example', 'sample.people': 'The people are an example', 'sample.fill': 'Add yours',
  'tools.label': 'Adjust this person', 'tools.swap': 'Swap places',
  'tools.front': 'Bring in front of the others', 'tools.frontShort': 'Front (Page Up)',
  'tools.back': 'Send behind the others', 'tools.backShort': 'Back (Page Down)',
  'tools.smaller': 'Smaller', 'tools.bigger': 'Bigger',
  'tools.smallerTip': 'Smaller (− or mouse wheel)', 'tools.biggerTip': 'Bigger (+ or mouse wheel)',
  'tools.left': 'Turn left', 'tools.right': 'Turn right', 'tools.reset': 'Reset',
  'tools.flip': 'Flip (mirror)', 'tools.flipTip': 'Flip (M)',
  'tools.pick': 'Tap the person to swap with', 'tools.cancel': 'Cancel',
  'dock.label': 'View and download', 'dock.view': 'View', 'dock.form': 'Details', 'dock.poster': 'Poster',
  'dock.share': 'Share', 'dock.download': 'Download', 'dock.more': 'More ways to download',
  'menu.pdf': 'A3 as PDF', 'menu.pdfNote': 'For the printer, with 3 mm bleed',
  'menu.all': 'All three formats', 'menu.allNote': 'A3, post and story as PNG',
  'menu.text': 'Copy text for social media', 'menu.textNote': 'Band, date, venue and link, to paste when posting',
  'caption.live': '{band} live', 'status.copied': 'Text copied. Paste it when you post the poster.', 'status.noCopy': 'Couldn’t copy the text.', 'status.nothingToCopy': 'Fill in the gig details first.',
  'form.newGig': 'New gig', 'form.newGigTitle': 'Clears date, time, venue, location, anything else, QR and the venue logo',
  'form.qr': 'Link for the QR code', 'form.qrPh': 'Optional: ticket website',
  'gig.cleared': 'Gig details cleared.',
  'undo.button': 'Undo', 'update.text': 'There’s a new version. ', 'update.button': 'Update',
  'style.psych': 'Psychedelic',
  'member.name': 'person {n}', 'member.photo': 'Photo of person {n}', 'member.pick': 'Edit person {n} on the poster', 'member.cutout': 'Remove background',
  'member.queued': 'Waiting to be cut out', 'member.size': 'Size', 'member.retry': 'Try again',
  'member.retryLabel': 'Try cutting out person {n} again', 'member.remove': 'Remove person {n}', 'member.replace': 'Change the photo of person {n}', 'member.replaced': 'Photo of person {n} changed',
  'member.removed': 'You removed person {n}.', 'member.swapped': 'Person {a} and person {b} swapped places.',
  'cut.offline': 'Offline: using the whole photo until you’re back online.',
  'cut.failed': 'Couldn’t cut it out. Using the whole photo.',
  'cut.preparing': 'Getting ready to cut out…', 'cut.cutting': 'Cutting out…', 'cut.downloading': 'Downloading the cut-out tool, {n}\u00a0%',
  'status.drawFailed': 'Couldn’t draw the poster. Try another variation.',
  'status.saveFailed': 'Couldn’t save in the browser. Download the poster before closing.',
  'status.nothingRedo': 'Nothing to redo.', 'status.nothingUndo': 'Nothing to undo.',
  'status.redone': 'Redone.', 'status.undone': 'Undone.',
  'status.badPhoto': 'Can’t open {name}. Try JPG, PNG or WebP.',
  'status.heic': 'This browser can’t open iPhone HEIC photos ({name}). Convert it to JPG or upload it from the iPhone itself.',
  'status.badLogo': 'Can’t open {name}. Try PNG, JPG or SVG.',
  'status.exportFailed': 'Couldn’t create the file. Close other tabs and try again.',
  'status.makingPng': 'Creating the PNG…', 'status.pngDone': 'PNG downloaded.',
  'status.pngFiles': 'PNG saved to Files. To put it in Photos, tap Share (next to Download) and then “Save Image”.',
  'status.makingPdf': 'Creating the PDF…', 'status.pdfDone': 'PDF downloaded.',
  'status.makingAll': 'Creating all three formats…', 'status.makingOne': 'Creating {i} of {n}: {label}…',
  'status.allDone': 'Downloaded A3, post and story.', 'status.tapShare': 'It’s ready. Tap again to share.',
  'date.choose': 'Choose', 'date.none': 'No date', 'date.prev': 'Previous month', 'date.next': 'Next month',
  'time.quick': 'Usual times', 'time.hour': 'Hour', 'time.minutes': 'Minutes',
  'form.timeError': 'That’s not a time. Try 21:30 or 9pm.',
  'poster.band': 'Your band', 'poster.venue': 'The venue', 'poster.place': 'Street and city', 'poster.live': 'LIVE',
  'poster.hour': '{time}',
};

const DICT = { es: ES, en: EN };
const pick = () => {
  const saved = globalThis.localStorage?.getItem('lang');
  if (DICT[saved]) return saved;
  return /^es\b/i.test(globalThis.navigator?.language || 'es') ? 'es' : 'en';
};
export let lang = pick();

export function t(key, vars = {}) {
  const text = DICT[lang][key] ?? ES[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

// Pone en el HTML los textos del idioma actual.
export function translate(root = document) {
  document.documentElement.lang = lang;
  document.querySelector('meta[name=description]')?.setAttribute('content', t('meta.description'));
  for (const e of root.querySelectorAll('[data-i18n]')) e.textContent = t(e.dataset.i18n);
  for (const [attr, name] of [['i18nAria', 'aria-label'], ['i18nPlaceholder', 'placeholder'], ['i18nTitle', 'title']])
    for (const e of root.querySelectorAll(`[data-${attr.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}]`)) e.setAttribute(name, t(e.dataset[attr]));
}

export function setLang(next) {
  if (!DICT[next] || next === lang) return;
  lang = next;
  localStorage.setItem('lang', next);
  translate();
}

// Fecha del póster: día de la semana, día y mes, en mayúsculas.
const NAMES = {
  es: {
    days: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
    months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  },
  en: {
    days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
};
export const dateNames = () => NAMES[lang];
