// Mission: the home page and EROOM reference page. Owner: Yahia.
import './style.css';
import { icon, iconPaths } from '../../core/icons.js';
import { HERO } from '../../core/art.js';

export const strings = {
  fr: {
    title: 'Oasis',
    tagline: 'Même hors réseau, jamais seul.',
    intro: 'L’assistant numérique de l’explorateur en conditions extrêmes. Mission « Seul dans le Namib » : 121 jours en solitaire dans l’un des déserts les plus chauds de la planète.',
    state: 'L’explorateur en un coup d’œil',
    alertness: 'Vigilance', hr: 'Pouls', temp: 'Température', hydration: 'Hydratation',
    robots: 'Robots', alerts: 'Alertes actives', none: 'aucune',
    'vig.ok': 'Vigilant', 'vig.warn': 'Fatigué', 'vig.danger': 'Critique', 'temp.ok': 'Normale', 'temp.warn': 'Élevée', 'temp.danger': 'Très élevée',
    'hr.ok': 'Normal', 'hr.warn': 'Élevé', 'hr.danger': 'Très élevé', todo: 'À traiter',
    p2p: 'Sans serveur', p2pText: 'Les données passent directement d’un appareil à l’autre (pair-à-pair). Ouvrez le QG sur un second appareil ou un second onglet avec le même code de salle :',
    video: 'Voir la vidéo (30 s)',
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
    'vig.ok': 'Vigilant', 'vig.warn': 'Tired', 'vig.danger': 'Critical', 'temp.ok': 'Normal', 'temp.warn': 'High', 'temp.danger': 'Very high',
    'hr.ok': 'Normal', 'hr.warn': 'High', 'hr.danger': 'Very high', todo: 'To handle',
    p2p: 'No server', p2pText: 'Data goes straight from one device to another (peer-to-peer). Open HQ on a second device or tab with the same room code:',
    video: 'Watch the video (30 s)',
    room: 'Room', copy: 'Copy link', copied: 'Link copied',
    off: 'Offline', offText: 'Pages you have visited stay available offline. Before an outing or a crossing, download everything else in one go.',
    prepare: 'Prepare the outing (offline)', preparing: 'Preparing… {d}/{t}', ready: 'Ready offline since {h}', readyNow: 'Ready offline: {n} files, {kb} downloaded.', fail: 'Failed: {m}', noSw: 'This browser does not support offline mode.',
  },
};

// Small decorations at the bottom right of the two cards (dunes, a peer network, a tablet and a plant).
const DECO_P2P = `<svg class="m-deco" viewBox="0 0 300 160" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
  <path class="d-a" d="M0 160c60-40 120-64 190-68s90 10 110 4v64z"/><path class="d-b" d="M60 160c50-30 110-44 170-40s60 10 70 8v32z"/>
  <circle class="d-c" cx="226" cy="92" r="34"/><g class="d-i" transform="translate(206 72) scale(1.7)" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${iconPaths('nodes')}</g>
</svg>`;
const DECO_OFF = `<svg class="m-deco" viewBox="0 0 300 160" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
  <path class="d-a" d="M0 160c70-32 140-48 210-44s70 14 90 10v34z"/>
  <path class="d-p" d="M98 152c-4-18-12-30-22-38M104 152c2-20 0-36-6-50M110 152c6-16 14-26 24-32M92 152c-10-10-20-14-30-14" fill="none" stroke-width="3.2" stroke-linecap="round"/>
  <g transform="translate(60 40) scale(.72) rotate(8 220 95)"><rect class="d-t" x="178" y="36" width="88" height="112" rx="11"/><rect class="d-s" x="186" y="44" width="72" height="96" rx="5"/>
  <path class="d-t" d="M198 114l16-22 10 12 6-8 16 18z"/><circle class="d-t" cx="234" cy="76" r="5"/></g>
  <path class="d-b" d="M120 160c40-14 90-20 140-16s30 6 40 6v10z"/><ellipse class="d-r" cx="150" cy="153" rx="11" ry="4"/>
</svg>`;

export function mount(root, ctx) {
  const { t, esc, shared, peer } = ctx;
  const inviteUrl = () => location.origin + location.pathname + '#/hq?room=' + encodeURIComponent(peer.room);

  root.innerHTML = `
    <header class="mission-hero">
      ${HERO}
      <div class="mission-hero-text">
        <h1>${t('title')}</h1>
        <div class="mission-tagrow"><p class="mission-tagline">${t('tagline')}</p>
        <a class="btn btn-sm mission-video" href="https://drive.google.com/file/d/1JefZXljW9TXFnW5uBnQR0CGfxliynQ10/view" target="_blank" rel="noopener">${icon('play', { size: 16 })}${t('video')} ↗</a></div>
        <span class="mission-rule" aria-hidden="true"></span>
        <p class="mission-intro">${t('intro')}</p>
      </div>
    </header>
    <section class="card mission-glance" aria-labelledby="m-state">
      <div class="mission-glance-head">
        <h2 id="m-state" class="sec-title">${icon('compass', { size: 24 })}${t('state')}</h2>
        <p class="mission-robots">${icon('robot', { size: 18 })}<span data-robots></span></p>
      </div>
      <div class="mission-stats" data-stats></div>
    </section>
    <div class="mission-cards">
      <section class="card mission-card m-p2p" aria-labelledby="m-p2p">
        ${DECO_P2P}
        <h2 id="m-p2p" class="sec-title">${icon('p2p', { size: 24 })}${t('p2p')}</h2>
        <p>${t('p2pText')}</p>
        <div class="cluster"><span class="badge badge-info m-room">${icon('nodes', { size: 16 })}${t('room')} ${esc(peer.room)}</span>
          <button type="button" class="btn btn-sm" data-copy>${icon('copy', { size: 16 })}${t('copy')}</button>
          <a class="btn btn-sm btn-primary" href="${esc(inviteUrl())}" target="_blank" rel="noopener">${icon('satellite', { size: 16 })}${t('nav.hq')} ↗</a></div>
      </section>
      <section class="card mission-card m-off" aria-labelledby="m-off">
        ${DECO_OFF}
        <h2 id="m-off" class="sec-title">${icon('offline', { size: 24 })}${t('off')}</h2>
        <p>${t('offText')}</p>
        <div class="cluster"><button type="button" class="btn btn-primary" data-prepare>${icon('download', { size: 18 })}${t('prepare')}</button><span class="small" data-prep-status aria-live="polite"></span></div>
      </section>
    </div>`;

  const stats = root.querySelector('[data-stats]');
  const robotsEl = root.querySelector('[data-robots]');
  const level = (v, warn, danger, inverse) => (inverse ? (v <= danger ? 'danger' : v <= warn ? 'warn' : 'ok') : v >= danger ? 'danger' : v >= warn ? 'warn' : 'ok');

  function render() {
    const v = shared.get('vitals', 'explorer') || {};
    const alerts = shared.list('alerts').filter((a) => !a.acked_by);
    // One column: icon (or ring), value, label, and a status pill ("Vigilant", "High"...).
    const pill = (lvl, key) => (key ? `<span class="badge badge-${lvl} m-pill">${t(key)}</span>` : '');
    const col = (art, value, label, lvl, key) => `<div class="mission-stat lv-${lvl}">${art}<span class="stat"><span class="stat-value">${esc(value)}</span><span class="stat-label">${label}</span>${pill(lvl, key)}</span></div>`;
    const tile = (ico, tone, fill) => `<span class="m-ico ${tone}${fill ? ' m-fill' : ''}">${icon(ico, { size: 32 })}</span>`;
    const a = v.alertness ?? 100;
    const al = level(a, 60, 40, true);
    const ang = ((a / 100) * 360 - 90) * Math.PI / 180;
    const ring = `<svg class="mission-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><circle class="v" cx="24" cy="24" r="20" stroke-dasharray="${(a / 100) * 125.7} 125.7"/><circle class="k" cx="${(24 + 20 * Math.cos(ang)).toFixed(1)}" cy="${(24 + 20 * Math.sin(ang)).toFixed(1)}" r="3.4"/></svg>`;
    const tl = level(v.temp ?? 0, 38, 39.5), hl = level(v.hr ?? 0, 110, 140);
    stats.innerHTML =
      col(ring, (v.alertness ?? '–') + ' %', t('alertness'), al, v.alertness != null && 'vig.' + al) +
      col(tile('thermo', tl, true), (v.temp ?? '–') + ' °C', t('temp'), tl, v.temp != null && 'temp.' + tl) +
      col(tile('heart', hl, true), (v.hr ?? '–') + ' bpm', t('hr'), hl, v.hr != null && 'hr.' + hl) +
      col(tile('alert', alerts.length ? 'danger' : 'neutral'), alerts.length ? String(alerts.length) : t('none'), t('alerts'), alerts.length ? 'danger' : 'none', alerts.length && 'todo');
    const robots = shared.list('robots');
    robotsEl.textContent = robots.length ? t('robots') + ' · ' + robots.map((r) => `${r.id.toUpperCase()} ${r.battery}% · ${ctx.lang === 'en' ? r.status_en : r.status_fr}`).join(' — ') : '';
    robotsEl.parentElement.hidden = !robots.length;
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
