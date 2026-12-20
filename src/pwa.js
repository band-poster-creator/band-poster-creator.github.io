// Instalación, avisos de versión nueva y fotos recibidas desde "Compartir".
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// ¿Ha empezado ya a usarla? Entonces no se recarga por nuestra cuenta.
let touched = false;
for (const type of ['pointerdown', 'keydown', 'drop']) addEventListener(type, () => { touched = true; }, { capture: true, once: true });

export function setupInstall({ button, hint }) {
  let prompt = null;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    prompt = e;
    button.hidden = false;
  });
  addEventListener('appinstalled', () => { button.hidden = true; });
  button.onclick = async () => {
    if (!prompt) return;
    const p = prompt;
    prompt = null; // solo se puede usar una vez
    button.hidden = true;
    await p.prompt();
  };
  // Safari en iPhone y iPad no tiene botón de instalar: se hace desde su menú.
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  hint.hidden = !ios || standalone();
}

export async function setupWorker({ onUpdate }) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller;
  // En la primera visita, recargar activa los varios hilos: el recorte va unas tres veces más rápido.
  navigator.serviceWorker.addEventListener('controllerchange', () => (had || (!touched && !crossOriginIsolated)) && location.reload());
  try {
    const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    if (!reg) return; // algunos navegadores con los service workers bloqueados
    const ready = (worker) => onUpdate(() => worker.postMessage('actualizar'));
    if (reg.waiting && had) ready(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker.addEventListener('statechange', () => worker.state === 'installed' && had && ready(worker));
    });
    // Instalada puede pasar días abierta: se mira si hay versión nueva al volver a ella.
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update().catch(() => {}));
  } catch (e) {
    console.error(e); // sin service worker la app funciona igual, pero con conexión
  }
}

export async function takeShared() {
  if (!('caches' in window) || !(await caches.has('compartido'))) return [];
  const c = await caches.open('compartido');
  const files = [];
  for (const req of await c.keys()) {
    const res = await c.match(req);
    const blob = await res.blob();
    files.push(new File([blob], decodeURIComponent(res.headers.get('X-Name') || 'foto'), { type: blob.type }));
  }
  await caches.delete('compartido');
  return files;
}
