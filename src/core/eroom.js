// EROOM counter (challenge "découvrez EROOM").
// Page weight = size of every resource requested while the page is shown, even if served from cache
// (encodedBodySize, i.e. compressed size as delivered; falls back to decodedBodySize; cross-origin
// resources without timing data are counted from the bytes we actually read, see net.json).
// "Transferred" = transferSize (what really crossed the network).
// Budget of a page = max(THRESHOLD, 2/3 x previous page's weight). The first page of a journey is the reference.
// A full reload starts a new journey; the session total keeps growing across reloads (sessionStorage).
import { t, fmtBytes } from './i18n.js';
import { bus } from './bus.js';

export const THRESHOLD = 12 * 1024; // fixed at 02:30 (10 KB), raised to 12 KB at 06:10 after the Cockpit redesign, from real measurements

const pages = []; // { route, t0, weight, transferred, budget, mode, forced }
const manual = []; // { t, url, bytes }
let prevSessionTotal = Number(sessionStorage.getItem('oasis.eroom.total') || 0);
let prevSessionPages = Number(sessionStorage.getItem('oasis.eroom.pages') || 0);
let offlineBytes = Number(sessionStorage.getItem('oasis.eroom.offline') || 0); // "Préparer la sortie" downloads, shown apart
let el = null;
let scheduled = false;

try { performance.setResourceTimingBufferSize(2000); } catch {}

// Reference (gzip) sizes of our own built files, see vite.config.js. Other resources: measured size.
let table = {};
try { table = JSON.parse(document.getElementById('oasis-sizes')?.textContent || '{}'); } catch {}
const size = (e) => {
  const file = e.name.split('?')[0].split('#')[0].split('/').pop();
  return table[file] ?? (e.encodedBodySize || e.decodedBodySize || 0);
};

function entries() {
  const nav = performance.getEntriesByType('navigation')[0];
  const res = performance.getEntriesByType('resource');
  return nav ? [{ startTime: 0, name: nav.name, size: size(nav), tr: nav.transferSize || 0 }, ...res.map(mapE)] : res.map(mapE);
}
const mapE = (e) => ({ startTime: e.startTime, name: e.name, size: size(e), tr: e.transferSize || 0 });

function recompute() {
  for (const p of pages) { p.weight = 0; p.transferred = 0; }
  if (!pages.length) return;
  const pageAt = (time) => {
    for (let i = pages.length - 1; i >= 0; i--) if (time >= pages[i].t0) return pages[i];
    return pages[0];
  };
  const seen = new Set();
  for (const e of entries()) {
    const p = pageAt(e.startTime);
    p.weight += e.size;
    p.transferred += e.tr;
    if (e.size) seen.add(e.name);
  }
  for (const m of manual) {
    if (seen.has(m.url)) continue; // already measured by Resource Timing
    const p = pageAt(m.t);
    p.weight += m.bytes;
    p.transferred += m.bytes;
  }
  for (let i = 1; i < pages.length; i++) pages[i].budget = Math.max(THRESHOLD, (pages[i - 1].weight * 2) / 3);
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => { scheduled = false; recompute(); render(); persist(); }, 250);
}

function persist() {
  const total = pages.reduce((s, p) => s + p.weight, 0);
  sessionStorage.setItem('oasis.eroom.total', String(prevSessionTotal + total));
  sessionStorage.setItem('oasis.eroom.pages', String(prevSessionPages + pages.length));
  // Note: the totals of earlier journeys are kept in prevSession*; this journey is added on top.
}

export function addOfflineBytes(bytes) {
  offlineBytes += bytes;
  sessionStorage.setItem('oasis.eroom.offline', String(offlineBytes));
  schedule();
}

export function addManualWeight(url, bytes, t = performance.now()) {
  manual.push({ t, url, bytes });
  schedule();
}

/** A new page (route change). Returns the page record. */
export function startPage(route) {
  recompute();
  const prev = pages[pages.length - 1];
  const p = { route, t0: pages.length ? performance.now() : 0, weight: 0, transferred: 0, budget: prev ? Math.max(THRESHOLD, (prev.weight * 2) / 3) : Infinity, mode: 'rich', forced: false };
  pages.push(p);
  schedule();
  return p;
}

/** After the view module is loaded: choose 'rich' or 'lite' for the current page. */
export function decideMode(richExtra = 0) {
  recompute();
  const p = pages[pages.length - 1];
  if (!p) return 'rich';
  p.mode = p.forced || p.weight + richExtra <= p.budget ? 'rich' : 'lite';
  schedule();
  return p.mode;
}

export function forceRich() {
  const p = pages[pages.length - 1];
  if (p) p.forced = true;
  bus.emit('eroom:force');
}

export function current() {
  recompute();
  return pages[pages.length - 1];
}

export function stats() {
  recompute();
  const journey = pages.reduce((s, p) => s + p.weight, 0);
  return { pages: pages.map((p) => ({ ...p })), session: prevSessionTotal + journey + offlineBytes, offline: offlineBytes, threshold: THRESHOLD };
}

function render() {
  if (!el) return;
  const p = pages[pages.length - 1];
  if (!p) return;
  const session = prevSessionTotal + pages.reduce((s, x) => s + x.weight, 0) + offlineBytes;
  const isRef = p.budget === Infinity;
  const ok = isRef || p.weight <= p.budget;
  const verdict = isRef
    ? `<span class="badge badge-info">${t('eroom.ref')}</span>`
    : `<span class="badge ${ok ? 'badge-ok' : 'badge-danger'}" title="${t(ok ? 'eroom.ok' : 'eroom.ko')}">${ok ? '✓' : '✗'} ${t('eroom.budget')} ${fmtBytes(p.budget)}</span>`;
  const mode = p.forced
    ? `<span class="badge badge-warn">${t('eroom.forced')}</span>`
    : p.mode === 'lite'
      ? `<span class="badge">${t('eroom.lite')}</span> <button type="button" class="linklike" data-eroom-full>${t('eroom.full')}</button>`
      : '';
  const wasOpen = el.querySelector('details')?.open ? ' open' : '';
  el.innerHTML = `
    <span class="eroom-item"><b>EROOM</b></span>
    <span class="eroom-item">${t('eroom.page')} <b>${fmtBytes(p.weight)}</b> <small class="muted">(${fmtBytes(p.transferred)} ${t('eroom.transfer')})</small></span>
    <span class="eroom-item">${t('eroom.session')} <b>${fmtBytes(session)}</b>${offlineBytes ? ` <small class="muted">(${t('eroom.offline', { n: fmtBytes(offlineBytes) })})</small>` : ''}</span>
    <span class="eroom-item">${verdict} ${mode}</span>
    <details class="eroom-help"${wasOpen}><summary aria-label="${t('eroom.help')}">?</summary><p>${t('eroom.explain', { th: fmtBytes(THRESHOLD) })}</p></details>`;
}

export function initEroom(footer) {
  el = footer;
  el.addEventListener('click', (e) => { if (e.target.closest('[data-eroom-full]')) forceRich(); });
  try {
    new PerformanceObserver(schedule).observe({ type: 'resource', buffered: true });
  } catch {}
  bus.on('lang:change', render);
  addEventListener('load', schedule);
}
