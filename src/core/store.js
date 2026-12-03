// Local persistence in IndexedDB (falls back to memory if IndexedDB is unavailable).
// Two object stores: 'kv' (ctx.store, local only) and 'shared' (ctx.shared records).
let dbp = null;
const mem = { kv: new Map(), shared: new Map() };

function db() {
  if (!('indexedDB' in self)) return Promise.resolve(null);
  return (dbp ||= new Promise((resolve) => {
    const req = indexedDB.open('oasis', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('kv');
      req.result.createObjectStore('shared');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  }));
}

async function op(name, mode, fn, memFn) {
  const d = await db();
  if (!d) return memFn(mem[name]);
  return new Promise((resolve, reject) => {
    const tx = d.transaction(name, mode);
    const req = fn(tx.objectStore(name));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
}

export const store = {
  get: (k) => op('kv', 'readonly', (s) => s.get(k), (m) => m.get(k)),
  set: (k, v) => op('kv', 'readwrite', (s) => s.put(v, k), (m) => void m.set(k, v)),
  del: (k) => op('kv', 'readwrite', (s) => s.delete(k), (m) => void m.delete(k)),
};

export const sharedDB = {
  all: () => op('shared', 'readonly', (s) => s.getAll(), (m) => [...m.values()]),
  put: (rec) => op('shared', 'readwrite', (s) => s.put(rec, rec.col + '/' + rec.id), (m) => void m.set(rec.col + '/' + rec.id, rec)),
};
