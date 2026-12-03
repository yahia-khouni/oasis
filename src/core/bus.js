// Tiny in-page event bus.
const handlers = new Map();

export const bus = {
  on(name, cb) {
    if (!handlers.has(name)) handlers.set(name, new Set());
    handlers.get(name).add(cb);
    return () => handlers.get(name)?.delete(cb);
  },
  emit(name, data) {
    for (const cb of [...(handlers.get(name) || [])]) {
      try { cb(data); } catch (e) { console.error(`[bus] ${name}`, e); }
    }
  },
};
