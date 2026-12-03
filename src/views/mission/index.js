// Mission: the home page and EROOM reference page. Owner: Claude-Y.
import './style.css';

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
  ['cockpit', '🧭'], ['checklist', '✅'], ['vie', '❤️'], ['hq', '🛰️'], ['traversee', '🚆'],
];

export function mount(root, ctx) {
  const { t, esc, shared, peer } = ctx;
  const inviteUrl = () => location.origin + location.pathname + '#/hq?room=' + encodeURIComponent(peer.room);

  root.innerHTML = `
    <header class="mission-hero">
      <h1>${t('title')}</h1>
      <p class="mission-tagline">${t('tagline')}</p>
      <p class="muted">${t('intro')}</p>
    </header>
    <section class="card stack" aria-labelledby="m-state">
      <h2 id="m-state">${t('state')}</h2>
      <div class="grid-2 mission-stats" data-stats></div>
      <p class="small muted" data-robots></p>
    </section>
    <section class="stack" aria-labelledby="m-go">
      <h2 id="m-go">${t('go')}</h2>
      <div class="grid">
        ${LINKS.map(([n, ico]) => `<a class="card mission-link" href="#/${n}"><span class="mission-ico" aria-hidden="true">${ico}</span>
          <span><b>${t('nav.' + n)}</b><br><span class="small muted">${t('go.' + n)}</span></span></a>`).join('')}
      </div>
    </section>
    <section class="card stack" aria-labelledby="m-p2p">
      <h2 id="m-p2p">${t('p2p')}</h2>
      <p class="small">${t('p2pText')}</p>
      <div class="cluster"><span class="badge badge-info">${t('room')} ${esc(peer.room)}</span>
        <button type="button" class="btn btn-sm" data-copy>${t('copy')}</button>
        <a class="btn btn-sm btn-primary" href="${esc(inviteUrl())}" target="_blank" rel="noopener">${t('nav.hq')} ↗</a></div>
    </section>
    <section class="card stack" aria-labelledby="m-off">
      <h2 id="m-off">📦 ${t('off')}</h2>
      <p class="small">${t('offText')}</p>
      <div class="cluster"><button type="button" class="btn btn-primary" data-prepare>${t('prepare')}</button><span class="small" data-prep-status aria-live="polite"></span></div>
    </section>`;

  const stats = root.querySelector('[data-stats]');
  const robotsEl = root.querySelector('[data-robots]');
  const level = (v, warn, danger, inverse) => (inverse ? (v <= danger ? 'danger' : v <= warn ? 'warn' : 'ok') : v >= danger ? 'danger' : v >= warn ? 'warn' : 'ok');

  function render() {
    const v = shared.get('vitals', 'explorer') || {};
    const alerts = shared.list('alerts').filter((a) => !a.acked_by);
    const cell = (label, value, lvl) => `<div class="stat"><span class="stat-value"><span class="badge badge-${lvl}">●</span> ${esc(value)}</span><span class="stat-label">${label}</span></div>`;
    stats.innerHTML =
      cell(t('alertness'), (v.alertness ?? '–') + ' %', level(v.alertness ?? 100, 60, 40, true)) +
      cell(t('hr'), (v.hr ?? '–') + ' bpm', level(v.hr ?? 0, 110, 140)) +
      cell(t('temp'), (v.temp ?? '–') + ' °C', level(v.temp ?? 0, 38, 39.5)) +
      cell(t('alerts'), alerts.length ? String(alerts.length) : t('none'), alerts.length ? 'danger' : 'ok');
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
