// Offline support: service worker registration and "Préparer la sortie / la traversée".
import { bus } from './bus.js';
import { addOfflineBytes } from './eroom.js';

const supported = 'serviceWorker' in navigator && import.meta.env.PROD;

export function registerSW() {
  if (!supported) return;
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('[sw]', e));
}

export const offline = {
  supported,
  /** Time (ms) of the last full preparation in this browser, or null. */
  preparedAt: () => Number(localStorage.getItem('oasis.offline.at')) || null,
  /** Download everything the app needs offline. onProgress({ done, total }). Resolves { files, fetched, bytes }. */
  async prepare(onProgress) {
    if (!supported) throw new Error('Service worker unavailable');
    const reg = await navigator.serviceWorker.ready;
    return new Promise((resolve, reject) => {
      const ch = new MessageChannel();
      ch.port1.onmessage = (e) => {
        const d = e.data;
        if (d.type === 'progress') onProgress?.(d);
        else if (d.type === 'done') {
          addOfflineBytes(d.bytes);
          localStorage.setItem('oasis.offline.at', String(Date.now()));
          bus.emit('offline:ready', d);
          resolve(d);
        } else if (d.type === 'error') reject(new Error(d.message));
      };
      (reg.active || navigator.serviceWorker.controller).postMessage({ type: 'prepare' }, [ch.port2]);
    });
  },
};
