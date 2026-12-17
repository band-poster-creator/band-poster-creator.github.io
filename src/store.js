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
export const save = (key, value) => run('readwrite', (s) => s.put(value, key));
