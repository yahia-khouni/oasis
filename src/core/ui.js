// Global UI controls: alerts, toasts, theme, language, shake, status chips.
import { bus } from './bus.js';
import { t, esc, setLangValue, getLang } from './i18n.js';

let forcedTheme = null;
const chips = new Map(); // key -> text
let audioCtx = null;

const userTheme = () => localStorage.getItem('oasis.theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

function applyTheme() {
  const th = forcedTheme || userTheme();
  document.documentElement.dataset.theme = th;
  bus.emit('theme:change', th);
}

function beep() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'square';
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.15, audioCtx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.5);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + 0.5);
  } catch {}
}

function renderChips() {
  const el = document.getElementById('chips');
  if (!el) return;
  el.innerHTML = [...chips.entries()].map(([k, v]) => `<span class="chip chip-${esc(k)}">${esc(v)}</span>`).join('');
}

export const ui = {
  alert({ level = 'info', title = '', body = '', vibrate = level === 'danger', sound = level === 'danger', action = null, key = null, ttl = level === 'info' ? 8000 : 0 } = {}) {
    const box = document.getElementById('alerts');
    if (!box) return;
    if (key) box.querySelector(`[data-key="${CSS.escape(key)}"]`)?.remove(); // same key: replace
    const a = document.createElement('div');
    a.className = `alert alert-${level}`;
    if (key) a.dataset.key = key;
    a.setAttribute('role', level === 'info' ? 'status' : 'alert');
    a.innerHTML = `<div class="alert-text"><strong>${esc(title)}</strong>${body ? `<span>${esc(body)}</span>` : ''}</div>
      ${action ? `<a class="btn btn-sm btn-primary" href="${esc(action.href)}">${esc(action.label)}</a>` : ''}
      <button type="button" class="btn btn-ghost btn-sm" data-close aria-label="${t('close')}">✕</button>`;
    a.querySelector('[data-close]').onclick = () => a.remove();
    a.querySelector('a')?.addEventListener('click', () => a.remove());
    box.prepend(a);
    while (box.children.length > 3) box.lastElementChild.remove();
    if (ttl > 0) setTimeout(() => a.remove(), ttl);
    if (vibrate && navigator.vibrate) try { navigator.vibrate([250, 120, 250, 120, 400]); } catch {}
    if (sound) beep();
  },
  toast(text, level = 'info') {
    const box = document.getElementById('toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = `toast toast-${level}`;
    el.textContent = text;
    box.append(el);
    setTimeout(() => el.remove(), 3500);
  },
  setTheme(th) { forcedTheme = th === 'dark' || th === 'light' ? th : null; applyTheme(); },
  /** User's own choice (top bar button). */
  toggleUserTheme() {
    localStorage.setItem('oasis.theme', userTheme() === 'dark' ? 'light' : 'dark');
    forcedTheme = null;
    applyTheme();
  },
  setLang(l) {
    if (l === getLang()) return;
    setLangValue(l);
    bus.emit('lang:change', getLang());
  },
  shake(ms = 1500) {
    const app = document.getElementById('app');
    if (!app) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cls = reduced ? 'flash' : 'shake';
    app.classList.remove(cls);
    void app.offsetWidth;
    app.classList.add(cls);
    setTimeout(() => app.classList.remove(cls), ms);
  },
  status(k, text) {
    if (text == null) chips.delete(k);
    else chips.set(k, text);
    renderChips();
  },
};

export function initUi() {
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
  document.getElementById('btn-theme').onclick = () => ui.toggleUserTheme();
  document.getElementById('btn-lang').onclick = () => ui.setLang(getLang() === 'fr' ? 'en' : 'fr');
  const labels = () => {
    const bl = document.getElementById('btn-lang');
    bl.textContent = getLang() === 'fr' ? 'EN' : 'FR';
    bl.setAttribute('aria-label', t('lang.switch'));
    bl.lang = getLang() === 'fr' ? 'en' : 'fr'; // the label is in the target language
    document.getElementById('btn-theme').setAttribute('aria-label', t('theme'));
    document.getElementById('skip').textContent = t('skip');
  };
  labels();
  bus.on('lang:change', labels);
  // Alerts from other peers: only fresh ones pop up (old ones arriving with a resync stay in the lists),
  // and one banner per kind of alert (same title replaces the previous banner).
  bus.on('alert:new', (a) => {
    if (Date.now() - (a._at || 0) > 120e3) return;
    ui.alert({ level: a.level, title: a.title, body: a.body, key: 'shared:' + a.title });
  });
}
