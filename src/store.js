// Guarda la sesión en el navegador: las fotos de la banda sirven para el siguiente concierto.
const open = () =>
  new Promise((ok, fail) => {
    const req = indexedDB.open('band-poster-maker', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });

async function run(mode, fn) {
  const db = await open();
  try {
    return await new Promise((ok, fail) => {
      const tx = db.transaction('kv', mode);
      const req = fn(tx.objectStore('kv'));
      tx.oncomplete = () => ok(req.result);
      tx.onerror = tx.onabort = () => fail(tx.error);
    });
  } finally {
    db.close();
  }
}

export const load = (key) => run('readonly', (s) => s.get(key));

// Safari en privado (y el WebKit de las pruebas) no guarda Blobs en IndexedDB: van como bytes.
const packed = new WeakMap();
export async function pack(blob) {
  if (!blob) return null;
  if (!packed.has(blob)) packed.set(blob, { bytes: await blob.arrayBuffer(), type: blob.type });
  return packed.get(blob);
}
export const unpack = (v) => (!v || v instanceof Blob ? v || null : new Blob([v.bytes], { type: v.type }));
export const save = (key, value) => run('readwrite', (s) => s.put(value, key));
