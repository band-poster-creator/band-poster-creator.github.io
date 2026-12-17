// Service worker. vite.config.js rellena la versión y la lista de ficheros al compilar.
const VERSION = '__VERSION__';
const FILES = __FILES__;
const APP = `app-${VERSION}`;
const MODEL = 'modelo'; // recortador de fondos: pesa mucho y no cambia entre versiones
const INBOX = 'compartido';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('app-') && key !== APP) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'actualizar') self.skipWaiting();
});

// Con estas cabeceras el recortador usa varios hilos; GitHub Pages no deja ponerlas.
function isolated(res) {
  const headers = new Headers(res.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.status === 200) {
    const copy = res.clone();
    const c = await caches.open(name);
    await c.put(req, copy).catch(() => {}); // sin espacio: se sigue sin guardar
  }
  return res;
}

async function receive(req) {
  const files = (await req.formData()).getAll('fotos');
  const c = await caches.open(INBOX);
  await Promise.all(files.map((f, i) => c.put(`./compartido/${Date.now()}-${i}`, new Response(f, {
    headers: { 'Content-Type': f.type, 'X-Name': encodeURIComponent(f.name) },
  }))));
  return Response.redirect('./', 303);
}

self.addEventListener('fetch', (e) => {
  const { request: req } = e;
  const url = new URL(req.url);
  if (req.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/compartir')) return e.respondWith(receive(req));
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    return e.respondWith((async () => isolated((await (await caches.open(APP)).match('./')) || (await fetch(req))))());
  }
  if (url.hostname === 'staticimgly.com') return e.respondWith(cacheFirst(req, MODEL));
  if (url.origin === location.origin) {
    // Los scripts de los hilos también necesitan las cabeceras.
    return e.respondWith(cacheFirst(req, APP).then((res) => (/\.m?js$/.test(url.pathname) ? isolated(res) : res)));
  }
});
