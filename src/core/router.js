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
import { icon } from './icons.js';

export const ROUTES = ['mission', 'cockpit', 'checklist', 'vie', 'hq', 'traversee', 'robots'];
const NAV = ['mission', 'cockpit', 'checklist', 'vie', 'hq', 'traversee', 'robots'];
const DESKTOP_ONLY = ['robots'];
const ROLE_OF = { hq: 'hq', robots: 'robot', cockpit: 'explorer', checklist: 'explorer', vie: 'explorer' };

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
  nav.innerHTML = NAV.map((n) => `<a href="#/${n === 'mission' ? '' : n}" class="tab${n === active ? ' active' : ''}${DESKTOP_ONLY.includes(n) ? ' tab-desktop' : ''}"${n === active ? ' aria-current="page"' : ''} title="${t('nav.' + n)}">
      ${icon(n, { size: 20 })}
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
