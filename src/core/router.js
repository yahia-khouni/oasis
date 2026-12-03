// Hash router. Each view is its own lazily loaded chunk (one EROOM "page" per route change).
import { bus } from './bus.js';
import { makeT, t, esc, getLang } from './i18n.js';
import { store } from './store.js';
import { shared } from './shared.js';
import { ui } from './ui.js';
import { net } from './net.js';
import { peer, setRole, checkRoomInHash } from './peer.js';
import * as eroom from './eroom.js';
import { offline } from './offline.js';

export const ROUTES = ['mission', 'cockpit', 'checklist', 'vie', 'hq', 'traversee', 'robots'];
const NAV = ['mission', 'cockpit', 'checklist', 'vie', 'hq', 'traversee', 'robots'];
const DESKTOP_ONLY = ['robots'];
const ROLE_OF = { hq: 'hq', robots: 'robot', cockpit: 'explorer', checklist: 'explorer', vie: 'explorer' };
const ICONS = {
  mission: '<path d="M3 20 12 4l9 16z"/><path d="M12 10v5"/>',
  cockpit: '<circle cx="12" cy="12" r="8"/><path d="M12 12l4-3"/>',
  checklist: '<path d="M5 7l2 2 3-4M5 15l2 2 3-4M13 8h7M13 16h7"/>',
  vie: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  hq: '<path d="M4 20V9l8-5 8 5v11z"/><path d="M10 20v-6h4v6"/>',
  traversee: '<rect x="5" y="4" width="14" height="13" rx="3"/><path d="M5 12h14M8 21l2-4M16 21l-2-4"/>',
  robots: '<rect x="5" y="8" width="14" height="10" rx="2"/><path d="M12 4v4M9 13h.01M15 13h.01"/>',
};

const loaders = import.meta.glob('../views/*/index.js');
let cleanup = null;
let token = 0;
let currentName = null;

function parse() {
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  const name = ROUTES.includes(path) ? path : 'mission';
  return { name, params: new URLSearchParams(query || '') };
}

function renderNav(active) {
  const nav = document.getElementById('tabbar');
  nav.innerHTML = NAV.map((n) => `<a href="#/${n === 'mission' ? '' : n}" class="tab${n === active ? ' active' : ''}${DESKTOP_ONLY.includes(n) ? ' tab-desktop' : ''}"${n === active ? ' aria-current="page"' : ''}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>
      <span>${t('nav.' + n)}</span></a>`).join('');
}

function card(title, body) {
  return `<div class="card"><h1>${esc(title)}</h1><p class="muted">${esc(body)}</p></div>`;
}

async function show(reason) {
  const my = ++token;
  const { name, params } = parse();
  checkRoomInHash();
  if (ROLE_OF[name]) setRole(ROLE_OF[name]);
  if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  const main = document.getElementById('main');
  const isNewPage = reason === 'route' || name !== currentName;
  currentName = name;
  if (isNewPage) eroom.startPage(name);
  renderNav(NAV.includes(name) ? name : null);

  const root = document.createElement('section');
  root.className = `view view-${name}`;
  const loader = loaders[`../views/${name}/index.js`];
  if (!loader) {
    eroom.decideMode(0);
    root.innerHTML = card(t('wip.title'), t('wip.body'));
    main.replaceChildren(root);
    return;
  }
  let mod;
  try {
    mod = await loader();
  } catch (e) {
    if (my !== token) return;
    root.innerHTML = card(t('error.title'), t('error.body', { msg: e.message }));
    main.replaceChildren(root);
    return;
  }
  if (my !== token) return;
  const mode = isNewPage ? eroom.decideMode(mod.richExtra || 0) : eroom.current()?.forced ? 'rich' : eroom.current()?.mode || 'rich';
  const ctx = {
    t: makeT(mod.strings),
    lang: getLang(),
    esc,
    mode,
    params,
    navigate: (h) => { location.hash = h; },
    store, shared, bus, ui, net, peer, offline,
  };
  main.replaceChildren(root);
  try {
    const c = mod.mount(root, ctx);
    cleanup = typeof c === 'function' ? c : null;
  } catch (e) {
    console.error(e);
    root.innerHTML = card(t('error.title'), t('error.body', { msg: e.message }));
  }
  const h1 = root.querySelector('h1');
  document.title = (h1 ? h1.textContent + ' · ' : '') + 'Oasis';
  if (reason === 'route') {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}

export function startRouter() {
  addEventListener('hashchange', () => show('route'));
  bus.on('lang:change', () => show('remount'));
  bus.on('eroom:force', () => show('remount'));
  show('route');
}
