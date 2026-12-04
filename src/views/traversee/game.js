// "Fais le sac de l'explorateur": a bilingual offline family game using the checklist's kit. Owner: Asma.
import { icon } from '../../core/icons.js';
// State is module-level so a language switch (re-mount) in the middle of a game keeps the game going.

const S = {
  fr: {
    title: 'Fais le sac de l’explorateur',
    rules: 'Demain, l’explorateur part 1 journée à pied dans le désert. Touche les objets pour les mettre dans son sac. Attention : {kg} kg maximum et {s} secondes !',
    play: '▶ Jouer', again: '↻ Rejouer', close: 'Fermer le sac', time: '⏱ {s} s', weight: '🎒 {w} / {max} kg',
    heavy: 'Trop lourd ! Retire quelque chose.', score: 'Score : {n} points', best: 'Record : {n}',
    forgot: 'Oublié :', useless: 'Pas utile dans le désert :', perfect: 'Sac parfait ! L’explorateur est prêt.',
    inBag: 'dans le sac', out: 'hors du sac',
  },
  en: {
    title: 'Pack the explorer’s bag',
    rules: 'Tomorrow the explorer walks for 1 day in the desert. Tap the items to put them in the bag. Careful: {kg} kg max and {s} seconds!',
    play: '▶ Play', again: '↻ Play again', close: 'Close the bag', time: '⏱ {s} s', weight: '🎒 {w} / {max} kg',
    heavy: 'Too heavy! Take something out.', score: 'Score: {n} points', best: 'Best: {n}',
    forgot: 'Forgotten:', useless: 'Not useful in the desert:', perfect: 'Perfect bag! The explorer is ready.',
    inBag: 'in the bag', out: 'not in the bag',
  },
};
const MAX = 9, SECS = 60;

// Essentials: kit ids from the checklist seed -> [emoji, kg]. Labels come from the shared checklist.
const ESS = {
  water: ['💧', 3], bars: ['🍫', 0.5], phone: ['📱', 0.2], radio: ['📻', 0.5], beacon: ['🛰️', 0.3], gps: ['🧭', 0.3],
  headlamp: ['🔦', 0.2], 'first-aid': ['🩹', 0.8], 'venom-pump': ['💉', 0.1], sun: ['🧢', 0.3], signal: ['📣', 0.1], multitool: ['🛠️', 0.3],
};
const FUN = [
  ['skates', '⛸️', 2, 'Patins à glace', 'Ice skates', 'Il n’y a pas de glace à 47 °C !', 'No ice at 47 °C!'],
  ['scarf', '🧣', 0.5, 'Écharpe en laine', 'Wool scarf', 'Bien trop chaud.', 'Far too hot.'],
  ['umbrella', '☂️', 0.8, 'Parapluie', 'Umbrella', 'Il pleut presque jamais dans le Namib.', 'It almost never rains in the Namib.'],
  ['melon', '🍉', 5, 'Pastèque', 'Watermelon', 'Délicieux, mais 5 kg !', 'Tasty, but 5 kg!'],
  ['console', '🎮', 1, 'Console de jeux', 'Game console', 'Pas de prise dans les dunes.', 'No sockets in the dunes.'],
  ['books', '📚', 3, 'Encyclopédie', 'Encyclopedia', 'Trop lourde pour une journée.', 'Too heavy for one day.'],
  ['surf', '🏄', 6, 'Planche de surf', 'Surfboard', 'Les vagues sont à 50 km…', 'The waves are 50 km away…'],
  ['teddy', '🧸', 0.4, 'Ours en peluche', 'Teddy bear', 'Mignon, mais inutile.', 'Cute, but useless.'],
];

const g = { phase: 'intro', bag: new Set(), left: SECS, timer: null, items: [], score: 0, best: 0 };
let view = null; // { el, lang, store }

const fill = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function buildItems(kit) {
  const byId = Object.fromEntries((kit || []).map((k) => [k.id, k]));
  const ess = Object.entries(ESS).map(([id, [ico, kg]]) => ({ id, ico, kg, ok: true,
    fr: byId[id]?.label_fr || id, en: byId[id]?.label_en || id }));
  const fun = FUN.map(([id, ico, kg, fr, en, wfr, wen]) => ({ id, ico, kg, ok: false, fr, en, wfr, wen }));
  const all = [...ess, ...fun];
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all;
}
const weight = () => g.items.filter((x) => g.bag.has(x.id)).reduce((s, x) => s + x.kg, 0);

function finish() {
  clearInterval(g.timer); g.timer = null;
  const ess = g.items.filter((x) => x.ok), inBag = g.items.filter((x) => g.bag.has(x.id));
  const good = inBag.filter((x) => x.ok).length, bad = inBag.length - good;
  g.score = Math.max(0, good * 10 - bad * 5 + (good === ess.length ? g.left : 0));
  g.best = Math.max(g.best, g.score);
  view?.store?.set('traversee:best', g.best).catch(() => {});
  g.phase = 'done';
  render();
}

function render() {
  if (!view) return;
  const { el, lang } = view, s = S[lang] || S.fr, L = (x) => x[lang] || x.fr;
  if (g.phase === 'intro') {
    el.innerHTML = `<h3 class="sec-title">${icon('bag')} ${s.title}</h3><p>${fill(s.rules, { kg: MAX, s: SECS })}</p>
      ${g.best ? `<p class="small">${fill(s.best, { n: g.best })}</p>` : ''}
      <button type="button" class="btn btn-primary btn-block" data-g="play">${s.play}</button>`;
    return;
  }
  if (g.phase === 'play') {
    const w = weight();
    el.innerHTML = `<h3 class="sec-title">${icon('bag')} ${s.title}</h3>
      <div class="row trav-hud"><b class="trav-time ${g.left <= 10 ? 'is-low' : ''}">${fill(s.time, { s: g.left })}</b>
        <b>${fill(s.weight, { w: w.toFixed(1), max: MAX })}</b></div>
      <div class="meter ${w > MAX * 0.85 ? 'danger' : w > MAX * 0.6 ? 'warn' : 'ok'}"><span style="width:${Math.min(100, (w / MAX) * 100)}%"></span></div>
      <div class="trav-items">${g.items.map((x) => { const on = g.bag.has(x.id); return `<button type="button" class="trav-item ${on ? 'is-on' : ''}" data-i="${x.id}" aria-pressed="${on}"
        aria-label="${esc(L(x))}, ${x.kg} kg, ${on ? s.inBag : s.out}"><span class="trav-ico" aria-hidden="true">${x.ico}</span><span>${esc(L(x))}</span><span class="small">${x.kg} kg</span></button>`; }).join('')}</div>
      <button type="button" class="btn btn-primary btn-block" data-g="close">${s.close}</button>`;
    return;
  }
  const forgot = g.items.filter((x) => x.ok && !g.bag.has(x.id)), useless = g.items.filter((x) => !x.ok && g.bag.has(x.id));
  const stars = g.score >= 120 ? 3 : g.score >= 80 ? 2 : g.score >= 40 ? 1 : 0;
  el.innerHTML = `<h3 class="sec-title">${icon('bag')} ${s.title}</h3>
    <p class="trav-score" aria-live="polite">${'⭐'.repeat(stars) || '🌵'} ${fill(s.score, { n: g.score })}</p>
    <p class="small">${fill(s.best, { n: g.best })}</p>
    ${!forgot.length && !useless.length ? `<p><b>${s.perfect}</b></p>` : ''}
    ${forgot.length ? `<p><b>${s.forgot}</b> ${forgot.map((x) => `${x.ico} ${esc(L(x))}`).join(', ')}</p>` : ''}
    ${useless.length ? `<p><b>${s.useless}</b></p><ul>${useless.map((x) => `<li>${x.ico} ${esc(L(x))} : ${esc(lang === 'en' ? x.wen : x.wfr)}</li>`).join('')}</ul>` : ''}
    <button type="button" class="btn btn-primary btn-block" data-g="play">${s.again}</button>`;
}

function onClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.g === 'play') {
    g.items = buildItems(view.kit); g.bag = new Set(); g.left = SECS; g.phase = 'play';
    clearInterval(g.timer);
    g.timer = setInterval(() => { g.left--; if (g.left <= 0) finish(); else if (view) { const t = view.el.querySelector('.trav-time'); if (t) { t.textContent = fill((S[view.lang] || S.fr).time, { s: g.left }); t.classList.toggle('is-low', g.left <= 10); } } }, 1000);
    render(); view.el.querySelector('.trav-item')?.focus();
  } else if (b.dataset.g === 'close') finish();
  else if (b.dataset.i) {
    const x = g.items.find((i) => i.id === b.dataset.i);
    if (g.bag.has(x.id)) g.bag.delete(x.id);
    else if (weight() + x.kg > MAX + 1e-9) { view.toast((S[view.lang] || S.fr).heavy, 'warn'); navigator.vibrate?.(120); return; }
    else g.bag.add(x.id);
    render();
    view.el.querySelector(`[data-i="${x.id}"]`)?.focus();
  }
}

// Mount the game in `el`. Returns cleanup (the game keeps its state; the timer keeps running).
export function mountGame(el, ctx) {
  view = { el, lang: ctx.lang, store: ctx.store, toast: ctx.ui.toast, kit: ctx.shared.list('checklist') };
  if (!g.best) ctx.store.get('traversee:best').then((b) => { if (b) { g.best = b; render(); } }).catch(() => {});
  el.addEventListener('click', onClick);
  render();
  return () => { el.removeEventListener('click', onClick); view = null; };
}
