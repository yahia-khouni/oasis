// Vie: remote life assistance (national subject, "TÉLÉ-ASSISTANCE VIE"). Owner: Yahia.
import './style.css';
import { state, onChange, requestMotion, recordReaction, simulate, drink, arm, DEMO } from './monitor.js';
import { icon } from '../../core/icons.js';
import { HERO } from '../../core/art.js';

export const strings = {
  fr: {
    title: 'Vie',
    sub: 'Vigilance surveillée automatiquement, transmise à Star Command.',
    score: 'Vigilance', 'h.ok': 'En bonne santé', 'h.warn': 'À surveiller', 'h.danger': 'En danger',
    'v.ok': 'En pleine possession de ses moyens', 'v.warn': 'Vigilance réduite', 'v.danger': 'Vigilance critique',
    sent: 'Transmis au QG il y a {s} s', notSent: 'Pas encore transmis', peers: 'QG connecté', noPeers: 'QG non connecté : envoi dès que possible',
    why: 'Pourquoi ce score',
    'r.reaction': 'Réflexes plus lents que d’habitude (×{x})', 'r.idle': 'Aucun mouvement depuis {m}', 'r.idleCrit': 'Immobile depuis {m}',
    'r.hr': 'Pouls élevé ({v} bpm)', 'r.temp': 'Température corporelle élevée ({v} °C)', 'r.hydration': 'Déshydratation ({v} %)', 'r.fall': 'Chute probable détectée',
    'r.none': 'Tous les signaux sont normaux.',
    motion: 'Mouvement', active: 'Actif', still: 'Immobile', lastMove: 'Dernier mouvement il y a {m}', steps: '{n} pas/min',
    'm.granted': 'Capteurs du téléphone actifs', 'm.unknown': 'Capteurs non activés', 'm.denied': 'Capteurs refusés : l’activité à l’écran est utilisée',
    'm.unsupported': 'Pas de capteur de mouvement : l’activité à l’écran est utilisée', enable: 'Activer les capteurs',
    reaction: 'Réflexes', last: 'Dernier test', baseline: 'Référence', none: 'aucun', test: 'Faire le test (5 s)',
    testHelp: 'Touchez le cercle dès qu’il devient vert. 3 essais.', wait: 'Attendez le vert…', tap: 'Touchez !', early: 'Trop tôt, on recommence', result: 'Temps de réaction : {ms} ms',
    checkPending: 'Test demandé : sans réponse dans {s} s, le QG est alerté et QrX16 vient vous chercher.',
    body: 'Constantes', hr: 'Pouls', temp: 'Température', hydration: 'Hydratation', drink: 'J’ai bu', watch: 'Montre connectée (simulée)',
    demo: 'Démonstration', demoHelp: 'Délais de démonstration : alerte d’inactivité après {a} min, réponse attendue en {c} s.',
    'sim.walk': 'Marche', 'sim.rest': 'Repos', 'sim.tired': 'Épuisement', 'sim.fall': 'Chute', 'sim.off': 'Arrêter la simulation',
    auto: 'Aucune saisie nécessaire : Oasis déduit la vigilance des capteurs et ne propose un test que si les signaux faiblissent. Sans réponse, le QG et QrX16 sont prévenus automatiquement.',
    min: '{n} min', sec: '{n} s',
  },
  en: {
    title: 'Life',
    sub: 'Alertness monitored automatically, sent to Star Command.',
    score: 'Alertness', 'h.ok': 'Healthy', 'h.warn': 'To watch', 'h.danger': 'In danger',
    'v.ok': 'Fully in control', 'v.warn': 'Reduced alertness', 'v.danger': 'Critical alertness',
    sent: 'Sent to HQ {s} s ago', notSent: 'Not sent yet', peers: 'HQ connected', noPeers: 'HQ not connected: will send as soon as possible',
    why: 'Why this score',
    'r.reaction': 'Reflexes slower than usual (×{x})', 'r.idle': 'No movement for {m}', 'r.idleCrit': 'Motionless for {m}',
    'r.hr': 'High heart rate ({v} bpm)', 'r.temp': 'High body temperature ({v} °C)', 'r.hydration': 'Dehydration ({v} %)', 'r.fall': 'Probable fall detected',
    'r.none': 'All signals are normal.',
    motion: 'Movement', active: 'Active', still: 'Still', lastMove: 'Last movement {m} ago', steps: '{n} steps/min',
    'm.granted': 'Phone sensors active', 'm.unknown': 'Sensors not enabled', 'm.denied': 'Sensors refused: on-screen activity is used',
    'm.unsupported': 'No motion sensor: on-screen activity is used', enable: 'Enable sensors',
    reaction: 'Reflexes', last: 'Last test', baseline: 'Baseline', none: 'none', test: 'Take the test (5 s)',
    testHelp: 'Tap the circle as soon as it turns green. 3 tries.', wait: 'Wait for green…', tap: 'Tap!', early: 'Too early, again', result: 'Reaction time: {ms} ms',
    checkPending: 'Test requested: with no answer within {s} s, HQ is alerted and QrX16 comes to get you.',
    body: 'Vital signs', hr: 'Heart rate', temp: 'Temperature', hydration: 'Hydration', drink: 'I drank', watch: 'Connected watch (simulated)',
    demo: 'Demo', demoHelp: 'Demo delays: inactivity warning after {a} min, answer expected within {c} s.',
    'sim.walk': 'Walking', 'sim.rest': 'Resting', 'sim.tired': 'Exhaustion', 'sim.fall': 'Fall', 'sim.off': 'Stop simulation',
    auto: 'No input needed: Oasis infers alertness from sensors and only offers a test when signals weaken. With no answer, HQ and QrX16 are warned automatically.',
    min: '{n} min', sec: '{n} s',
  },
};

const lvl = (s) => (s < 40 ? 'danger' : s < 60 ? 'warn' : 'ok');

export function mount(root, ctx) {
  const { t, esc, peer } = ctx;
  arm();
  const dur = (ms) => (ms >= 60e3 ? t('min', { n: Math.round(ms / 60e3) }) : t('sec', { n: Math.round(ms / 1000) }));

  root.innerHTML = `
    <header class="vie-hero">${HERO}<div class="vie-hero-text"><h1>${t('title')}</h1><p class="vie-sub">${t('sub')}</p><span class="vie-rule" aria-hidden="true"></span></div></header>
    <section class="card vie-score" aria-live="polite" data-score></section>
    <div class="vie-cards">
      <section class="card card-soft vie-card" data-motion></section>
      <section class="card card-soft vie-card" data-reaction></section>
      <section class="card card-soft vie-card" data-body></section>
    </div>
    <section class="card card-soft vie-demo">
      <h2 class="sec-title">${icon('play', { size: 22 })}${t('demo')}</h2>
      <p class="small">${t('demoHelp', { a: DEMO.inactiveWarn / 60e3, c: DEMO.checkTimeout / 1000 })}</p>
      <div class="cluster">${['walk', 'rest', 'tired', 'fall'].map((m) => `<button type="button" class="btn btn-sm" data-sim="${m}">${t('sim.' + m)}</button>`).join('')}
        <button type="button" class="btn btn-sm" data-sim="">${t('sim.off')}</button></div>
    </section>
    <p class="vie-info">${icon('quiz', { size: 18 })}<span>${t('auto')}</span></p>
    <dialog class="vie-test" data-dialog><p data-test-msg aria-live="assertive">${t('testHelp')}</p><button type="button" class="vie-dot" data-dot aria-label="${t('tap')}"></button><p class="small muted" data-test-n></p></dialog>`;

  const $ = (s) => root.querySelector(s);
  const cache = {};
  // Only touch the DOM when a section's content really changed (keeps focus and <details> state).
  const set = (sel, html) => { if (cache[sel] !== html) { cache[sel] = html; $(sel).innerHTML = html; } };

  function render() {
    const s = state;
    const peers = peer.peers().filter((p) => p.role === 'hq').length;
    const ago = s.sentAt ? Math.round((Date.now() - s.sentAt) / 1000) : null;
    const reasons = s.reasons.map(([k, v]) => {
      const vars = { x: (Math.round(v * 10) / 10).toString(), m: dur(v), v: Math.round(v * 10) / 10 };
      return `<li>${t('r.' + k, vars)}</li>`;
    }).join('');
    const L = lvl(s.score);
    set('[data-score]', `
      <div class="vie-left">
        <div class="vie-gauge lv-${L}"><svg class="vie-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><circle class="v" cx="24" cy="24" r="21" stroke-dasharray="${(s.score / 100) * 131.9} 131.9"/></svg>
          <span class="vie-shield">${icon('shield', { size: 30 })}</span>
          <div><div class="stat-label">${t('score')}</div><div class="big">${s.score}<small>/100</small></div><span class="badge badge-${L} vie-pill">${t('h.' + L)}</span></div></div>
        <details${s.reasons.length ? ' open' : ''}><summary>${t('why')}</summary><ul class="small">${reasons || `<li>${t('r.none')}</li>`}</ul></details>
        <p class="small muted"><span data-ago></span> · ${peers ? '🛰️ ' + t('peers') : t('noPeers')}</p>
      </div>
      <div class="vie-right">
        <div class="verdict verdict-${L}">${L === 'ok' ? icon('check', { size: 22 }) : '⚠'} ${t('v.' + L)}</div>
        <div class="meter ${L}"><span style="width:${s.score}%"></span></div>
        ${s.check ? `<p class="vie-check">${icon('clock', { size: 20 })}<b data-countdown></b> <button type="button" class="btn btn-primary" data-test>${t('test')}</button></p>` : ''}
      </div>`);
    const idle = Date.now() - s.lastMoveAt;
    set('[data-motion]', `<span class="vie-ico">${icon('user', { size: 28 })}</span><div class="vie-cbody"><h2 class="vie-h">${t('motion')}</h2>
      <div class="stat"><span class="stat-value">${idle < 10e3 ? t('active') : t('still')}</span><span class="stat-label">${t('lastMove', { m: dur(idle) })} · ${t('steps', { n: s.steps.length })}</span></div>
      <p class="small muted">${t('m.' + s.motion)}</p>
      ${s.motion === 'unknown' ? `<button type="button" class="btn btn-sm" data-motion-btn>${t('enable')}</button>` : ''}</div>`);
    const r = s.reaction;
    set('[data-reaction]', `<span class="vie-ico">${icon('bolt', { size: 28 })}</span><div class="vie-cbody"><h2 class="vie-h">${t('reaction')}</h2>
      <div class="grid-2"><div class="stat"><span class="stat-value">${r.last ? r.last + ' ms' : t('none')}</span><span class="stat-label">${t('last')}</span></div>
      <div class="stat"><span class="stat-value">${r.baseline ? r.baseline + ' ms' : '–'}</span><span class="stat-label">${t('baseline')}</span></div></div>
      <button type="button" class="btn btn-sm" data-test>${t('test')}</button></div>`);
    const m = (v, lo, hi) => (v > hi ? 'danger' : v > lo ? 'warn' : 'ok');
    set('[data-body]', `<span class="vie-ico">${icon('heart', { size: 28 })}</span><div class="vie-cbody"><h2 class="vie-h">${t('body')}</h2>
      <div class="grid-2"><div class="stat"><span class="stat-value">${Math.round(s.hr)}</span><span class="stat-label">${t('hr')} (bpm) <span class="badge badge-${m(s.hr, 105, 120)}">●</span></span></div>
      <div class="stat"><span class="stat-value">${s.temp.toFixed(1)}</span><span class="stat-label">${t('temp')} (°C) <span class="badge badge-${m(s.temp, 38, 38.5)}">●</span></span></div></div>
      <div class="stack"><div class="row small"><span>${t('hydration')}</span><b>${Math.round(s.hydration)} %</b></div>
        <div class="meter ${s.hydration < 50 ? 'danger' : s.hydration < 65 ? 'warn' : 'ok'}"><span style="width:${s.hydration}%"></span></div></div>
      <div class="row"><span class="small muted">${t('watch')}</span><button type="button" class="btn btn-sm" data-drink>💧 ${t('drink')}</button></div></div>`);
    const agoEl = $('[data-ago]');
    if (agoEl) agoEl.textContent = ago == null ? t('notSent') : t('sent', { s: ago });
    const cd = $('[data-countdown]');
    if (cd && s.check) cd.textContent = t('checkPending', { s: Math.max(0, Math.round((DEMO.checkTimeout - (Date.now() - s.check.since)) / 1000)) });
  }

  // Reaction test: 3 tries, median kept.
  const dlg = $('[data-dialog]');
  const dot = $('[data-dot]');
  let tries = [], goAt = 0, timer = 0;
  function nextTry() {
    dot.className = 'vie-dot';
    $('[data-test-msg]').textContent = t('wait');
    $('[data-test-n]').textContent = `${tries.length + 1} / 3`;
    goAt = 0;
    timer = setTimeout(() => { goAt = performance.now(); dot.className = 'vie-dot go'; $('[data-test-msg]').textContent = t('tap'); }, 1000 + Math.random() * 2000);
  }
  dot.onclick = () => {
    if (!goAt) { clearTimeout(timer); $('[data-test-msg]').textContent = t('early'); setTimeout(nextTry, 700); return; }
    tries.push(performance.now() - goAt);
    if (tries.length < 3) return nextTry();
    const med = tries.sort((a, b) => a - b)[1];
    $('[data-test-msg]').textContent = t('result', { ms: Math.round(med) });
    dot.className = 'vie-dot';
    recordReaction(med);
    setTimeout(() => dlg.close(), 1200);
  };
  dlg.addEventListener('close', () => clearTimeout(timer));
  const openTest = () => { tries = []; dlg.showModal(); nextTry(); };

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-test')) openTest();
    else if (b.hasAttribute('data-motion-btn')) requestMotion();
    else if (b.hasAttribute('data-drink')) drink();
    else if (b.hasAttribute('data-sim')) simulate(b.dataset.sim || null);
  });

  render();
  const off = onChange(render);
  const offPeers = peer.on(render);
  const iv = setInterval(render, 1000);
  return () => { off(); offPeers(); clearInterval(iv); clearTimeout(timer); };
}
