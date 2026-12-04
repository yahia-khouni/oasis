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

// Hero illustration: hand-drawn SVG (a few hundred bytes), colours from the theme. Decorative.
const HERO = `<svg class="mission-art" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <circle class="a-sun" cx="820" cy="128" r="86"/>
  <path class="a-bird" d="M560 150q7-7 14 0q7-7 14 0M616 172q5-5 10 0q5-5 10 0M520 182q4-4 8 0q4-4 8 0" fill="none" stroke-width="2"/>
  <path class="a-d0" d="M0 200C120 160 240 150 360 172s220 10 330-30 200-40 300-12 160 30 210 20V300H0z"/>
  <path class="a-d1" d="M0 236C140 190 290 186 420 210s230 2 340-40 190-26 270 4 120 20 170 8V300H0z"/>
  <path class="a-d2" d="M0 270c120-30 260-36 400-18s280 8 400-24 260-12 400 8V300H0z"/>
  <g transform="translate(-100 0)"><path class="a-rock" d="M930 300l20-74 32-14h44l30 13 15 30 32 45z"/>
  <g class="a-man"><path d="M999 168h15l4 36h-23z"/><rect x="1011" y="170" width="12" height="25" rx="4"/><path d="M998 203l-2 19h7l4-15 4 15h7l-2-19z"/>
  <circle cx="1006" cy="158" r="6.5"/><path d="M992 153h28v3h-28zM999 146h14v8h-14z"/><path d="M989 174l-9 48" stroke-width="3" fill="none"/></g></g>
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
        <p class="mission-intro">${t('intro')}</p>
      </div>
    </header>
    <section class="card stack mission-glance" aria-labelledby="m-state">
      <h2 id="m-state" class="sec-title">${icon('compass', { size: 22 })}${t('state')}</h2>
      <div class="mission-stats" data-stats></div>
      <p class="small muted mission-robots"><span class="ico-tile sm">${icon('robot', { size: 18 })}</span><span data-robots></span></p>
    </section>
    <section class="card card-soft stack" aria-labelledby="m-p2p">
      <h2 id="m-p2p" class="sec-title">${icon('p2p', { size: 22 })}${t('p2p')}</h2>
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
    const cell = (label, value, lvl, ico, big) => `<div class="mission-stat lv-${lvl}${big ? ' big-stat' : ''}"><span class="ico-tile ${tone[lvl]}">${icon(ico, { size: big ? 30 : 24 })}</span><span class="stat"><span class="stat-value">${esc(value)}</span><span class="stat-label">${label}</span></span></div>`;
    const a = v.alertness ?? 100;
    const al = level(a, 60, 40, true);
    // Alertness as a ring gauge (SVG), the others as icon tiles.
    const ring = `<div class="mission-stat big-stat lv-${al}"><svg class="mission-ring" viewBox="0 0 48 48" width="76" height="76" aria-hidden="true"><circle cx="24" cy="24" r="20"/><circle class="v" cx="24" cy="24" r="20" stroke-dasharray="${(a / 100) * 125.7} 125.7"/></svg><span class="stat"><span class="stat-value">${esc(v.alertness ?? '–')} %</span><span class="stat-label">${t('alertness')}</span></span></div>`;
    // Three columns: alertness | temperature | heart rate above alerts.
    stats.innerHTML = ring +
      cell(t('temp'), (v.temp ?? '–') + ' °C', level(v.temp ?? 0, 38, 39.5), 'thermo', true) +
      `<div class="mission-col3">` +
      cell(t('hr'), (v.hr ?? '–') + ' bpm', level(v.hr ?? 0, 110, 140), 'heart') +
      cell(t('alerts'), alerts.length ? String(alerts.length) : t('none'), alerts.length ? 'danger' : 'ok', 'alert') + `</div>`;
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
