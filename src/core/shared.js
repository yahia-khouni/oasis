// Collaborative state, local-first and synced peer-to-peer.
// Each item is a record { col, id, v (value, or null when deleted), _by (peer id), _at (ms) }.
// Merge rule: the record with the latest _at wins; ties are broken by _by. Same result on every peer, in any order.
// Offline (real or simulated), edits are kept and counted as pending; the P2P layer sends a full
// snapshot when a peer joins and when the network comes back, so nothing is lost.
import { sharedDB } from './store.js';
import { peer } from './peer.js';
import { bus } from './bus.js';

const items = new Map(); // 'col/id' -> record
const listeners = new Map(); // col -> Set(cb)
const dirtyCols = new Set();
let transport = null; // { send(records) } provided by p2p.js
const pending = new Set(); // records changed while they could not be delivered (counted once each)

const key = (col, id) => col + '/' + id;
const newer = (a, b) => !b || a._at > b._at || (a._at === b._at && a._by > b._by);

function notifySoon(col) {
  if (!dirtyCols.size) queueMicrotask(flush);
  dirtyCols.add(col);
}
function flush() {
  const cols = [...dirtyCols];
  dirtyCols.clear();
  for (const col of cols) {
    const list = shared.list(col);
    for (const cb of [...(listeners.get(col) || [])]) {
      try { cb(list); } catch (e) { console.error('[shared]', col, e); }
    }
    bus.emit('shared:change', col);
  }
}

function apply(rec) {
  const k = key(rec.col, rec.id);
  if (!newer(rec, items.get(k))) return false;
  items.set(k, rec);
  sharedDB.put(rec).catch(() => {});
  notifySoon(rec.col);
  if (rec.col === 'alerts' && rec.v && rec._by !== peer.id && !rec.v.acked_by) bus.emit('alert:new', { id: rec.id, ...rec.v, _at: rec._at });
  return true;
}

function write(col, id, v) {
  const prev = items.get(key(col, id));
  const rec = { col, id: String(id), v, _by: peer.id, _at: Math.max(Date.now(), (prev?._at || 0) + 1) };
  apply(rec);
  if (!transport || !transport.send([rec])) {
    pending.add(key(col, id));
    bus.emit('shared:pending', pending.size);
  }
}

const view = (r) => ({ id: r.id, ...r.v, _by: r._by, _at: r._at });

export const shared = {
  list(col) {
    const out = [];
    for (const r of items.values()) if (r.col === col && r.v) out.push(view(r));
    return out;
  },
  get(col, id) {
    const r = items.get(key(col, id));
    return r?.v ? view(r) : undefined;
  },
  set(col, id, value) { write(col, id, { ...value }); },
  patch(col, id, partial) { write(col, id, { ...(items.get(key(col, id))?.v || {}), ...partial }); },
  del(col, id) { write(col, id, null); },
  on(col, cb) {
    if (!listeners.has(col)) listeners.set(col, new Set());
    listeners.get(col).add(cb);
    return () => listeners.get(col)?.delete(cb);
  },
};

// ---- used by core only ----
export async function initShared() {
  try {
    for (const rec of await sharedDB.all()) {
      const k = key(rec.col, rec.id);
      if (newer(rec, items.get(k))) items.set(k, rec);
    }
  } catch (e) { console.warn('[shared] load failed', e); }
}
/** Seed data: very old timestamp, so any real edit on any peer wins. Identical on every device. */
export function seed(col, id, v) {
  apply({ col, id: String(id), v, _by: 'seed', _at: 1 });
}
export function receive(records) {
  let changed = 0;
  for (const r of records || []) if (r && r.col && r.id != null && typeof r._at === 'number' && apply(r)) changed++;
  return changed;
}
export const snapshot = () => [...items.values()];
export function setTransport(t) { transport = t; }
export function clearPending() { pending.clear(); bus.emit('shared:pending', 0); }
export const pendingCount = () => pending.size;
