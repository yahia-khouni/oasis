// Traversée sous la Manche (Getlink challenge): crossing mode control, family activity, jury panel. Owner: Asma.
import './style.css';
import * as mode from './mode.js';
import { keepFocus } from '../checklist/focus.js';
import { icon } from '../../core/icons.js';
import { HERO } from '../../core/art.js';

export const strings = {
  fr: {
    title: 'Traversée sous la Manche',
    intro: 'Votre téléphone embarque dans Le Shuttle : 35 minutes sous la mer, réseau instable puis coupé. Oasis continue de fonctionner, et la famille a de quoi jouer.',
    launch: 'Lancer le mode Traversée', stop: 'Arrêter', speed: 'Durée de la démonstration',
    fast: '3 min 30 (accéléré)', real: '35 min (réelle)', preparing: 'Préparation hors ligne… {done}/{total}',
    prepFail: 'Préparation hors ligne impossible ici : le mode démarre quand même.',
    now: 'Maintenant', left: '{m} min avant l’arrivée', net: 'Réseau', theme: 'Thème', lang: 'Langue',
    'net.online': '🟢 en ligne', 'net.degraded': '🟠 faible', 'net.offline': '🔴 coupé',
    works: 'Ce qui marche pendant la traversée',
    w1: 'Cockpit : dernière météo enregistrée, position, alertes', w2: 'Checklist : protocoles et sac, modifiables',
    w3: 'Vie : vigilance mesurée sur le téléphone', w4: 'Star Command : vos modifications attendent la sortie du tunnel, puis partent seules',
    family: 'Pause en famille', game: 'Fais le sac', quiz: 'Quiz du désert',
    jury: 'Panneau du jury : déclencher un événement', events: 'Événements', network: 'Réseau simulé',
    'ev.remous': '🌊 Remous', 'ev.tunnel': '🌑 Tunnel', 'ev.uk': '🇬🇧 Contrôle britannique', 'ev.fr': '🇫🇷 Retour côté français', 'ev.pause': '🎲 Pause en famille',
    real0: 'Réel', log: 'Journal de la traversée', idle: 'Mode Traversée inactif.', prepared: 'Prêt hors ligne depuis {t}',
    'ph.start': '🚆 Embarquement', 'ph.remous': '🌊 Remous', 'ph.tunnel': '🌑 Dans le tunnel', 'ph.uk': '🇬🇧 Contrôle britannique', 'ph.fr': '🇫🇷 Côté français', 'ph.pause': '🎲 Pause en famille', 'ph.end': '☀️ Arrivée',
    'lg.start': 'Mode lancé', 'lg.remous': 'Remous : écran secoué', 'lg.tunnel': 'Tunnel : sombre + hors ligne', 'lg.uk': 'Contrôle UK : anglais', 'lg.fr': 'Côté français : français', 'lg.pause': 'Pause en famille : jeu proposé', 'lg.end': 'Sortie : réseau rétabli',
  },
  en: {
    title: 'Channel crossing',
    intro: 'Your phone boards Le Shuttle: 35 minutes under the sea, an unstable then missing network. Oasis keeps working, and the family has something to play.',
    launch: 'Start crossing mode', stop: 'Stop', speed: 'Demo duration',
    fast: '3 min 30 (sped up)', real: '35 min (real)', preparing: 'Preparing offline… {done}/{total}',
    prepFail: 'Offline preparation not possible here: the mode starts anyway.',
    now: 'Now', left: '{m} min to arrival', net: 'Network', theme: 'Theme', lang: 'Language',
    'net.online': '🟢 online', 'net.degraded': '🟠 weak', 'net.offline': '🔴 down',
    works: 'What works during the crossing',
    w1: 'Cockpit: last saved weather, position, alerts', w2: 'Checklist: protocols and bag, editable',
    w3: 'Life: alertness measured on the phone', w4: 'Star Command: your edits wait for the tunnel exit, then go by themselves',
    family: 'Family break', game: 'Pack the bag', quiz: 'Desert quiz',
    jury: 'Jury panel: trigger an event', events: 'Events', network: 'Simulated network',
    'ev.remous': '🌊 Turbulence', 'ev.tunnel': '🌑 Tunnel', 'ev.uk': '🇬🇧 British border control', 'ev.fr': '🇫🇷 Back on the French side', 'ev.pause': '🎲 Family break',
    real0: 'Real', log: 'Crossing log', idle: 'Crossing mode off.', prepared: 'Ready offline since {t}',
    'ph.start': '🚆 Boarding', 'ph.remous': '🌊 Turbulence', 'ph.tunnel': '🌑 In the tunnel', 'ph.uk': '🇬🇧 British border control', 'ph.fr': '🇫🇷 French side', 'ph.pause': '🎲 Family break', 'ph.end': '☀️ Arrival',
    'lg.start': 'Mode started', 'lg.remous': 'Turbulence: screen shaken', 'lg.tunnel': 'Tunnel: dark + offline', 'lg.uk': 'UK control: English', 'lg.fr': 'French side: French', 'lg.pause': 'Family break: game offered', 'lg.end': 'Exit: network back',
  },
};

let speed = 10, activity = null; // which family activity is open ('game' | 'quiz'), kept across re-mounts

export function mount(root, ctx) {
  const { t, lang, net } = ctx;
  mode.attach(ctx);
  if (Number(ctx.params?.get('speed')) > 0) speed = Number(ctx.params.get('speed'));
  if (ctx.params?.get('play')) activity = activity || 'game';
  const hhmm = (ms) => new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(ms);
  let alive = true, actOff = null, preparing = null;

  root.innerHTML = `<header class="tr-hero">${HERO}<div class="tr-hero-text"><h1>${t('title')}</h1>
    <p class="muted">${t('intro')}</p></div></header>
    <section class="card card-soft stack trav-state" data-state></section>
    <section class="card stack" aria-labelledby="tr-w"><h2 id="tr-w" class="trav-h2 sec-title">${icon('check')} ${t('works')}</h2>
      <ul class="list trav-works"><li><span class="ico-tile sm sand">${icon('cockpit')}</span><a href="#/cockpit">${t('w1')}</a>${icon('chevron', { size: 18 })}</li><li><span class="ico-tile sm green">${icon('checklist')}</span><a href="#/checklist">${t('w2')}</a>${icon('chevron', { size: 18 })}</li>
        <li><span class="ico-tile sm rose">${icon('heart')}</span><a href="#/vie">${t('w3')}</a>${icon('chevron', { size: 18 })}</li><li><span class="ico-tile sm blue">${icon('satellite')}</span><span>${t('w4')}</span></li></ul></section>
    <section class="card stack" aria-labelledby="tr-f"><h2 id="tr-f" class="trav-h2 sec-title">${icon('dice')} ${t('family')}</h2>
      <div class="cluster"><button type="button" class="btn" data-act="game">${icon('bag')} ${t('game')}</button><button type="button" class="btn" data-act="quiz">${icon('quiz')} ${t('quiz')}</button></div>
      <div data-activity class="stack trav-activity"></div></section>
    <details class="card" data-jury><summary class="sec-title">${icon('sliders')} ${t('jury')}</summary>
      <div class="stack trav-jury"><p class="small muted">${t('events')}</p>
        <div class="cluster">${mode.EVENTS.map((e) => `<button type="button" class="btn btn-sm" data-ev="${e}">${t('ev.' + e)}</button>`).join('')}</div>
        <p class="small muted">${t('network')}</p>
        <div class="cluster" data-nets>${['online', 'degraded', 'offline'].map((s) => `<button type="button" class="btn btn-sm" data-net="${s}">${t('net.' + s)}</button>`).join('')}
          <button type="button" class="btn btn-sm btn-ghost" data-net="">${t('real0')}</button></div>
      </div></details>
    <section class="card stack" aria-labelledby="tr-l"><h2 id="tr-l" class="trav-h2 sec-title">${icon('list')} ${t('log')}</h2><ol class="list trav-log" data-log></ol></section>`;
  const $ = (s) => root.querySelector(s);

  function renderState() {
    if (alive) keepFocus(root, drawState);
  }
  let lastHtml = '';
  function drawState() {
    const st = mode.state(), s = net.state();
    const el = { set innerHTML(h) { if (h !== lastHtml) { lastHtml = h; $('[data-state]').innerHTML = h; } } };
    if (preparing) {
      el.innerHTML = `<p><b>${t('preparing', preparing)}</b></p><div class="meter ok"><span style="width:${preparing.total ? (preparing.done / preparing.total) * 100 : 5}%"></span></div>`;
    } else if (st.on) {
      el.innerHTML = `<div class="row"><p class="trav-phase"><span class="small muted">${t('now')}</span><br><b>${t('ph.' + st.phase)}</b></p>
          <button type="button" class="btn btn-danger" data-stop>${t('stop')}</button></div>
        <div class="meter ok trav-progress" aria-hidden="true"><span style="width:${mode.progress() * 100}%"></span><i class="trav-train" style="left:${mode.progress() * 100}%">🚆</i></div>
        <p>${t('left', { m: Math.max(0, Math.ceil(35 * (1 - mode.progress()))) })}</p>
        <div class="cluster"><span class="badge">${t('net')} : ${t('net.' + s)}</span><span class="badge">${t('lang')} : ${lang.toUpperCase()}</span></div>`;
    } else {
      const at = ctx.offline?.preparedAt?.();
      el.innerHTML = `<p class="small">${t('idle')}${at ? ' · ✓ ' + t('prepared', { t: hhmm(at) }) : ''}</p>
        <fieldset class="trav-speed"><legend class="small">${icon('clock', { size: 18 })} ${t('speed')}</legend><div class="cluster">
          <button type="button" class="btn btn-sm" data-speed="10" aria-pressed="${speed === 10}">${t('fast')}</button>
          <button type="button" class="btn btn-sm" data-speed="1" aria-pressed="${speed === 1}">${t('real')}</button></div></fieldset>
        <button type="button" class="btn btn-primary btn-block trav-launch" data-launch>${icon('traversee')} ${t('launch')}</button>`;
    }
    root.querySelectorAll('[data-net]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.net ? net.isSimulated() && b.dataset.net === s : !net.isSimulated())));
    $('[data-log]').innerHTML = st.log.map((x) => `<li><span class="small muted">${hhmm(x.at)}</span> ${mode.ICONS[x.ev]} ${t('lg.' + x.ev)}</li>`).join('') || `<li class="muted">—</li>`;
  }

  async function openActivity(which) {
    activity = which;
    root.querySelectorAll('[data-act]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.act === which)));
    actOff?.(); actOff = null;
    const el = $('[data-activity]');
    const m = which === 'game' ? await import('./game.js') : await import('./quiz.js');
    if (!alive || activity !== which) return;
    actOff = which === 'game' ? m.mountGame(el, ctx) : m.mountQuiz(el, ctx);
  }

  async function launch() {
    if (ctx.offline?.supported) {
      preparing = { done: 0, total: 0 }; renderState();
      try { await ctx.offline.prepare((p) => { preparing = p; renderState(); }); } catch { ctx.ui.toast(t('prepFail'), 'warn'); }
      preparing = null;
    }
    // Save a fresh forecast for the Cockpit before the network drops.
    await import('../cockpit/wx.js').then((m) => m.loadWeather(ctx, true)).catch(() => {});
    mode.start(speed);
    renderState();
  }

  const onClick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-launch')) launch();
    else if (b.hasAttribute('data-stop')) mode.stop();
    else if (b.dataset.speed) { speed = Number(b.dataset.speed); renderState(); }
    else if (b.dataset.ev) { if (!mode.state().on) mode.start(speed, true); mode.fire(b.dataset.ev); }
    else if (b.dataset.net != null) net.simulate(b.dataset.net || null);
    else if (b.dataset.act) openActivity(b.dataset.act);
  };
  root.addEventListener('click', onClick);
  const offs = [mode.onChange(renderState), net.on(renderState), ctx.bus.on('traversee:pause', () => openActivity('game'))];
  const tick = setInterval(renderState, 2000);
  renderState();
  if (activity) openActivity(activity);
  if (ctx.params?.get('jury')) $('[data-jury]').open = true;

  return () => {
    alive = false;
    root.removeEventListener('click', onClick);
    offs.forEach((off) => off());
    clearInterval(tick);
    actOff?.();
  };
}
