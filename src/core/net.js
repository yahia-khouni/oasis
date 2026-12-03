// Network state: the real one (navigator.onLine) combined with a simulation (Traversée mode).
import { bus } from './bus.js';
import { addManualWeight } from './eroom.js';

let real = navigator.onLine ? 'online' : 'offline';
let sim = null;
const cbs = new Set();

const state = () => (real === 'offline' ? 'offline' : sim || real);

function fire() {
  const s = state();
  for (const cb of [...cbs]) cb(s);
  bus.emit('net:change', s);
}
addEventListener('online', () => { real = 'online'; fire(); });
addEventListener('offline', () => { real = 'offline'; fire(); });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Gzip size of a text (same definition as our own files' weights); raw size if unsupported. */
async function gzipLength(text) {
  const raw = new TextEncoder().encode(text);
  try {
    const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
    return (await new Response(stream).arrayBuffer()).byteLength;
  } catch { return raw.length; }
}

export const net = {
  state,
  isSimulated: () => sim !== null,
  simulate(s) { sim = s || null; fire(); },
  on(cb) { cbs.add(cb); return () => cbs.delete(cb); },
  /**
   * Fetch JSON with a timeout, respecting the (simulated) network state.
   * Throws when offline or on failure: callers fall back to stored data.
   * In 'degraded' state: slow and unreliable on purpose.
   */
  async json(url, { timeout = 5000 } = {}) {
    const s = state();
    if (s === 'offline') throw new Error('offline');
    if (s === 'degraded') {
      await wait(1500);
      if (Math.random() < 0.4) throw new Error('degraded network');
    }
    const startedAt = performance.now(); // EROOM: bytes belong to the page that asked for them
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await fetch(url, { signal: ctl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      gzipLength(text).then((n) => addManualWeight(url, n, startedAt));
      return JSON.parse(text);
    } finally {
      clearTimeout(timer);
    }
  },
};
