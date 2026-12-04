// Mission: the home page and EROOM reference page. Owner: Yahia.
import './style.css';
import { icon } from '../../core/icons.js';

export const strings = {
  fr: {
    title: 'Oasis',
    tagline: 'Même hors réseau, jamais seul.',
    intro: 'L’assistant numérique de l’explorateur en conditions extrêmes. Mission « Seul dans le Namib » : 121 jours en solitaire dans l’un des déserts les plus chauds de la planète.',
    state: 'L’explorateur en un coup d’œil',
    alertness: 'Vigilance', hr: 'Pouls', temp: 'Température', hydration: 'Hydratation',
    robots: 'Robots', alerts: 'Alertes actives', none: 'aucune',
    go: 'Accès rapide',
    'go.cockpit': 'Météo, position, itinéraire, alertes',
    'go.checklist': 'Protocoles, entretien, préparation des sorties',
    'go.vie': 'Vigilance et santé, vérifiées automatiquement',
    'go.hq': 'Star Command : le QG suit l’explorateur en pair-à-pair',
    'go.traversee': 'Mode Traversée sous la Manche (hors connexion)',
    p2p: 'Sans serveur', p2pText: 'Les données passent directement d’un appareil à l’autre (pair-à-pair). Ouvrez le QG sur un second appareil ou un second onglet avec le même code de salle :',
    room: 'Salle', copy: 'Copier le lien', copied: 'Lien copié',
    off: 'Hors réseau', offText: 'Les pages visitées restent disponibles hors réseau. Avant une sortie ou une traversée, téléchargez tout le reste d’un coup.',
    prepare: 'Préparer la sortie (hors ligne)', preparing: 'Préparation… {d}/{t}', ready: 'Prêt hors ligne depuis {h}', readyNow: 'Prêt hors ligne : {n} fichiers, {kb} téléchargés.', fail: 'Échec : {m}', noSw: 'Ce navigateur ne permet pas le mode hors ligne.',
  },
  en: {
    title: 'Oasis',
    tagline: 'Even off the network, never alone.',
    intro: 'The digital assistant of an explorer in extreme conditions. Mission “Alone in the Namib”: 121 days alone in one of the hottest deserts on Earth.',
    state: 'The explorer at a glance',
    alertness: 'Alertness', hr: 'Heart rate', temp: 'Temperature', hydration: 'Hydration',
    robots: 'Robots', alerts: 'Active alerts', none: 'none',
    go: 'Quick access',
    'go.cockpit': 'Weather, position, route, alerts',
    'go.checklist': 'Protocols, maintenance, outing preparation',
    'go.vie': 'Alertness and health, checked automatically',
    'go.hq': 'Star Command: HQ follows the explorer peer-to-peer',
    'go.traversee': 'Channel crossing mode (offline)',
    p2p: 'No server', p2pText: 'Data goes straight from one device to another (peer-to-peer). Open HQ on a second device or tab with the same room code:',
    room: 'Room', copy: 'Copy link', copied: 'Link copied',
    off: 'Offline', offText: 'Pages you have visited stay available offline. Before an outing or a crossing, download everything else in one go.',
    prepare: 'Prepare the outing (offline)', preparing: 'Preparing… {d}/{t}', ready: 'Ready offline since {h}', readyNow: 'Ready offline: {n} files, {kb} downloaded.', fail: 'Failed: {m}', noSw: 'This browser does not support offline mode.',
  },
};

const LINKS = [
  ['cockpit', 'compass', 'sand'], ['checklist', 'check', 'green'], ['vie', 'heart', 'rose'], ['hq', 'satellite', 'violet'], ['traversee', 'train', 'blue'],
];

// Hero illustration: hand-drawn SVG (a few hundred bytes), colours from the theme. Decorative.
const HERO = `<svg class="mission-art" viewBox="0 0 600 300" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
  <circle class="a-sun" cx="420" cy="110" r="78"/>
  <path class="a-bird" d="M250 70q6-6 12 0q6-6 12 0M300 96q4-4 8 0q4-4 8 0" fill="none" stroke-width="2"/>
  <path class="a-d1" d="M0 230C90 180 170 170 250 196s150 4 220-46 110-30 130-22V300H0z"/>
  <path class="a-d2" d="M0 262c80-34 160-40 250-20s190 10 260-30 70-14 90-8V300H0z"/>
  <path class="a-rock" d="M440 300l18-70 30-14h40l28 12 14 30 30 42z"/>
  <g class="a-man"><path d="M512 166h14l4 34h-22z"/><rect x="524" y="168" width="11" height="24" rx="4"/><path d="M512 200l-2 18h6l4-14 4 14h6l-2-18z"/>
  <circle cx="519" cy="157" r="6"/><path d="M506 152h26v3h-26zM512 146h14v7h-14z"/><path d="M503 172l-8 46" stroke-width="3" fill="none"/></g>
</svg>`;

export function mount(root, ctx) {
  const { t, esc, shared, peer } = ctx;
  const inviteUrl = () => location.origin + location.pathname + '#/hq?room=' + encodeURIComponent(peer.room);

  root.innerHTML = `
    <header class="mission-hero">
      ${HERO}
      <div class="mission-hero-text">
        <h1>${t('title')}</h1>
        <p class="mission-tagline">${t('tagline')}</p>
        <p class="muted">${t('intro')}</p>
      </div>
    </header>
    <section class="card stack mission-glance" aria-labelledby="m-state">
      <h2 id="m-state" class="sec-title">${icon('compass', { size: 22 })}${t('state')}</h2>
      <div class="mission-stats" data-stats></div>
      <p class="small muted mission-robots"><span class="ico-tile sm">${icon('robot', { size: 18 })}</span><span data-robots></span></p>
    </section>
    <section class="stack" aria-labelledby="m-go">
      <h2 id="m-go" class="sec-title">${icon('bolt', { size: 22 })}${t('go')}</h2>
      <div class="mission-links">
        ${LINKS.map(([n, ico, tone]) => `<a class="card mission-link" href="#/${n}"><span class="ico-tile ${tone}">${icon(ico, { size: 24 })}</span>
          <span class="mission-link-text"><b>${t('nav.' + n)}</b><span class="small muted">${t('go.' + n)}</span></span>${icon('chevron', { size: 18, cls: 'mission-chev' })}</a>`).join('')}
      </div>
    </section>
    <section class="card card-soft stack" aria-labelledby="m-p2p">
      <h2 id="m-p2p" class="sec-title">${icon('nodes', { size: 22 })}${t('p2p')}</h2>
      <p class="small">${t('p2pText')}</p>
      <div class="cluster"><span class="badge badge-info">${t('room')} ${esc(peer.room)}</span>
        <button type="button" class="btn btn-sm" data-copy>${icon('copy', { size: 16 })}${t('copy')}</button>
        <a class="btn btn-sm btn-primary" href="${esc(inviteUrl())}" target="_blank" rel="noopener">${icon('satellite', { size: 16 })}${t('nav.hq')} ↗</a></div>
    </section>
    <section class="card card-soft stack" aria-labelledby="m-off">
      <h2 id="m-off" class="sec-title">${icon('offline', { size: 22 })}${t('off')}</h2>
      <p class="small">${t('offText')}</p>
      <div class="cluster"><button type="button" class="btn btn-primary" data-prepare>${icon('download', { size: 18 })}${t('prepare')}</button><span class="small" data-prep-status aria-live="polite"></span></div>
    </section>`;

  const stats = root.querySelector('[data-stats]');
  const robotsEl = root.querySelector('[data-robots]');
  const level = (v, warn, danger, inverse) => (inverse ? (v <= danger ? 'danger' : v <= warn ? 'warn' : 'ok') : v >= danger ? 'danger' : v >= warn ? 'warn' : 'ok');

  function render() {
    const v = shared.get('vitals', 'explorer') || {};
    const alerts = shared.list('alerts').filter((a) => !a.acked_by);
    const tone = { ok: 'green', warn: 'sand', danger: 'rose' };
    const cell = (label, value, lvl, ico) => `<div class="mission-stat lv-${lvl}"><span class="ico-tile ${tone[lvl]}">${icon(ico, { size: 24 })}</span><span class="stat"><span class="stat-value">${esc(value)}</span><span class="stat-label">${label}</span></span></div>`;
    const a = v.alertness ?? 100;
    const al = level(a, 60, 40, true);
    // Alertness as a ring gauge (SVG), the others as icon tiles.
    const ring = `<div class="mission-stat lv-${al}"><svg class="mission-ring" viewBox="0 0 48 48" width="52" height="52" aria-hidden="true"><circle cx="24" cy="24" r="20"/><circle class="v" cx="24" cy="24" r="20" stroke-dasharray="${(a / 100) * 125.7} 125.7"/></svg><span class="stat"><span class="stat-value">${esc(v.alertness ?? '–')} %</span><span class="stat-label">${t('alertness')}</span></span></div>`;
    stats.innerHTML = ring +
      cell(t('temp'), (v.temp ?? '–') + ' °C', level(v.temp ?? 0, 38, 39.5), 'thermo') +
      cell(t('hr'), (v.hr ?? '–') + ' bpm', level(v.hr ?? 0, 110, 140), 'heart') +
      cell(t('alerts'), alerts.length ? String(alerts.length) : t('none'), alerts.length ? 'danger' : 'ok', 'alert');
    const robots = shared.list('robots');
    robotsEl.textContent = robots.length ? t('robots') + ' : ' + robots.map((r) => `${r.id.toUpperCase()} ${r.battery}% · ${ctx.lang === 'en' ? r.status_en : r.status_fr}`).join(' — ') : '';
  }
  render();
  const offs = ['vitals', 'alerts', 'robots'].map((c) => shared.on(c, render));

  const prepStatus = root.querySelector('[data-prep-status]');
  const at = ctx.offline.preparedAt();
  if (!ctx.offline.supported) prepStatus.textContent = t('noSw');
  else if (at) prepStatus.textContent = '✓ ' + t('ready', { h: new Date(at).toLocaleTimeString(ctx.lang, { hour: '2-digit', minute: '2-digit' }) });
  root.querySelector('[data-prepare]').onclick = async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const r = await ctx.offline.prepare(({ done, total }) => { prepStatus.textContent = t('preparing', { d: done, t: total }); });
      prepStatus.textContent = '✓ ' + t('readyNow', { n: r.files, kb: Math.round(r.bytes / 1024) + (ctx.lang === 'fr' ? ' Ko' : ' KB') });
    } catch (err) {
      prepStatus.textContent = t('fail', { m: err.message });
    } finally { btn.disabled = false; }
  };

  root.querySelector('[data-copy]').onclick = async () => {
    try { await navigator.clipboard.writeText(inviteUrl()); ctx.ui.toast(t('copied')); } catch { ctx.ui.toast(inviteUrl()); }
  };
  return () => offs.forEach((off) => off());
}
