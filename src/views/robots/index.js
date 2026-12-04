// Robots QrX16 and CH2019: simulated robot peers. Owner: Yahia.
// One tab = the robots' on-board computer, a peer like the others: it reads its orders from the
// shared `commands` collection (written by Star Command or the explorer's device) and publishes its
// telemetry in `robots`. CH2019 patrols the camp and reports snakes (hazards + alerts).
import './style.css';
import { icon } from '../../core/icons.js';
import { HERO } from '../../core/art.js';

export const strings = {
  fr: {
    title: 'Robots',
    sub: 'Cet onglet est l’ordinateur de bord des robots. Ils reçoivent leurs ordres et envoient leur télémétrie en pair-à-pair.',
    which: 'Simuler', both: 'Les deux', battery: 'Batterie', mode: 'Mode', order: 'Ordre reçu', none: 'aucun', toCamp: 'Camp à {d}', toExp: 'Explorateur à {d}',
    'm.follow': 'Suit l’explorateur', 'm.come': 'En route vers l’explorateur', 'm.camp': 'Retour au camp', 'm.heli': 'Vers l’hélisurface', 'm.patrol': 'Ronde autour du camp', 'm.charging': 'En charge au camp', 'm.arrived': 'Arrivé : prêt à embarquer l’explorateur',
    snake: 'Simuler un serpent', snakeTitle: '🐍 Serpent détecté près du camp', snakeBody: 'CH2019 : serpent à {d} du camp. Restez à distance.',
    pause: 'Pause', resume: 'Reprendre', log: 'Journal', arrivedMsg: 'QrX16 est arrivé auprès de l’explorateur.', heliMsg: 'QrX16 est à l’hélisurface.', campMsg: 'QrX16 est au camp.',
    noExplorer: 'Position de l’explorateur inconnue : QrX16 se dirige vers le camp.', noLog: 'Aucun événement pour l’instant.',
  },
  en: {
    title: 'Robots',
    sub: 'This tab is the robots’ on-board computer. They receive orders and send telemetry peer-to-peer.',
    which: 'Simulate', both: 'Both', battery: 'Battery', mode: 'Mode', order: 'Order received', none: 'none', toCamp: 'Camp {d} away', toExp: 'Explorer {d} away',
    'm.follow': 'Following the explorer', 'm.come': 'On its way to the explorer', 'm.camp': 'Returning to camp', 'm.heli': 'Heading to the helipad', 'm.patrol': 'Patrolling the camp', 'm.charging': 'Charging at camp', 'm.arrived': 'Arrived: ready to carry the explorer',
    snake: 'Simulate a snake', snakeTitle: '🐍 Snake detected near the camp', snakeBody: 'CH2019: snake {d} from camp. Keep your distance.',
    pause: 'Pause', resume: 'Resume', log: 'Log', arrivedMsg: 'QrX16 has reached the explorer.', heliMsg: 'QrX16 is at the helipad.', campMsg: 'QrX16 is at camp.',
    noExplorer: 'Explorer position unknown: QrX16 heads to camp.', noLog: 'No events yet.',
  },
};

const CAMP = { lat: -24.73, lon: 15.29 };
const KM_LAT = 110.57, KM_LON = 111.32 * Math.cos((CAMP.lat * Math.PI) / 180);
const distKm = (a, b) => Math.hypot((a.lat - b.lat) * KM_LAT, (a.lon - b.lon) * KM_LON);
const fmtD = (km, lang) => (km < 1 ? Math.round(km * 1000) + ' m' : new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(km) + ' km');
const TICK = 2000;
const SPEED_KM = 0.2; // per tick (demo-accelerated)

function stepTowards(p, target, km) {
  const d = distKm(p, target);
  if (d <= km) return { ...target, arrived: true };
  const f = km / d;
  return { lat: p.lat + (target.lat - p.lat) * f, lon: p.lon + (target.lon - p.lon) * f, arrived: false };
}

export function mount(root, ctx) {
  const { t, esc, shared, peer, ui } = ctx;
  const which = ['qrx16', 'ch2019'].includes(ctx.params.get('r')) ? [ctx.params.get('r')] : ['qrx16', 'ch2019'];
  const log = [];
  let paused = false;
  let angle = 0;
  let lastArrived = null;
  const say = (text) => shared.set('chat', Date.now().toString(36) + peer.id.slice(0, 4), { text, from_role: 'robot' });
  const addLog = (s) => { log.unshift(new Date().toLocaleTimeString(ctx.lang) + ' · ' + s); log.length = Math.min(log.length, 8); };

  root.innerHTML = `
    <header class="rb-hero">${HERO}<div class="rb-hero-text"><h1>${t('title')}</h1>
    <p class="muted">${t('sub')}</p></div></header>
    <div class="cluster robots-pick"><span class="small muted">${t('which')} :</span>
      <a class="btn btn-sm${which.length === 2 ? ' btn-primary' : ''}" href="#/robots">${t('both')}</a>
      <a class="btn btn-sm${which.length === 1 && which[0] === 'qrx16' ? ' btn-primary' : ''}" href="#/robots?r=qrx16">QrX16</a>
      <a class="btn btn-sm${which.length === 1 && which[0] === 'ch2019' ? ' btn-primary' : ''}" href="#/robots?r=ch2019">CH2019</a>
      <button type="button" class="btn btn-sm btn-ghost" data-pause>${t('pause')}</button></div>
    <div class="grid" data-cards></div>
    <section class="card stack"><h2 class="sec-title">${icon('list', { size: 22 })}${t('log')}</h2><ul class="list small" data-log></ul></section>`;

  const $ = (s) => root.querySelector(s);

  function explorerPos() {
    const ps = shared.list('position').sort((a, b) => b._at - a._at);
    return ps[0] && typeof ps[0].lat === 'number' ? ps[0] : null;
  }

  function tickQrx() {
    const r = shared.get('robots', 'qrx16') || { lat: CAMP.lat, lon: CAMP.lon, battery: 80 };
    const cmd = shared.get('commands', 'qrx16')?.command || r.command || 'follow';
    const exp = explorerPos();
    const heli = shared.get('waypoints', 'heli') || { lat: -24.705, lon: 15.335 };
    let target = CAMP;
    if (cmd === 'heli') target = heli;
    else if (cmd === 'come' || cmd === 'follow') target = exp || CAMP;
    const followGap = cmd === 'follow' ? 0.02 : 0;
    let next = { lat: r.lat, lon: r.lon, arrived: distKm(r, target) <= followGap + 0.005 };
    if (!next.arrived) next = stepTowards(r, target, SPEED_KM);
    const moving = !next.arrived;
    let battery = r.battery ?? 80;
    const atCamp = distKm(next, CAMP) < 0.05;
    battery = Math.max(5, Math.min(100, battery + (moving ? -0.15 : atCamp ? 1 : 0.3))); // solar panels recharge it when stopped
    let mode = cmd;
    let key = 'm.' + cmd;
    if (!moving && (cmd === 'come' || cmd === 'heli' || cmd === 'camp')) {
      key = cmd === 'come' ? 'm.arrived' : cmd === 'camp' ? 'm.charging' : 'm.heli';
      const tag = cmd + ':' + shared.get('commands', 'qrx16')?._at;
      if (lastArrived !== tag) {
        lastArrived = tag;
        const msg = t(cmd === 'come' ? 'arrivedMsg' : cmd === 'heli' ? 'heliMsg' : 'campMsg');
        say(msg); addLog(msg);
      }
    }
    const fr = strings.fr[key], en = strings.en[key];
    shared.set('robots', 'qrx16', { lat: next.lat, lon: next.lon, battery: Math.round(battery * 10) / 10, mode, command: cmd, status_fr: fr, status_en: en });
  }

  function tickCh() {
    const r = shared.get('robots', 'ch2019') || { battery: 70 };
    angle += 0.35;
    const R = 0.15; // km
    const lat = CAMP.lat + (R * Math.cos(angle)) / KM_LAT, lon = CAMP.lon + (R * Math.sin(angle)) / KM_LON;
    const b0 = r.battery ?? 70;
    const battery = Math.max(10, Math.min(100, b0 + (b0 < 60 ? 0.1 : -0.05))); // solar: hovers around 60 %
    shared.set('robots', 'ch2019', { lat, lon, battery: Math.round(battery * 10) / 10, mode: 'patrol', status_fr: strings.fr['m.patrol'], status_en: strings.en['m.patrol'] });
    if (Math.random() < 0.002) snake(); // ~ one snake every 15-20 min; the button triggers one on demand
  }

  function snake() {
    const r = shared.get('robots', 'ch2019') || CAMP;
    const id = 'snake-' + Date.now().toString(36);
    const d = fmtD(distKm(r, CAMP), 'fr');
    shared.set('hazards', id, { lat: r.lat, lon: r.lon, kind: 'snake', level: 'danger', text: 'Serpent détecté par CH2019 / Snake detected by CH2019', until: Date.now() + 30 * 60e3 });
    shared.set('alerts', 'a-' + id, { level: 'danger', from_role: 'robot', title: strings.fr.snakeTitle + ' / ' + strings.en.snakeTitle.replace('🐍 ', ''), body: strings.fr.snakeBody.replace('{d}', d) + ' / ' + strings.en.snakeBody.replace('{d}', fmtD(distKm(r, CAMP), 'en')) });
    addLog(t('snakeTitle'));
    ui.toast(t('snakeTitle'), 'danger');
  }

  function render() {
    const exp = explorerPos();
    $('[data-cards]').innerHTML = which.map((id) => {
      const r = shared.get('robots', id);
      if (!r) return '';
      const cmd = shared.get('commands', id)?.command;
      const st = ctx.lang === 'en' ? r.status_en : r.status_fr;
      const b = Math.round(r.battery);
      return `<section class="card card-soft stack robots-card"><div class="row"><h2 class="sec-title"><span class="ico-tile sm ${id === 'qrx16' ? 'sand' : 'blue'}">${icon('robot', { size: 18 })}</span>${id.toUpperCase()}</h2><span class="badge badge-info">${esc(st || '')}</span></div>
        <div class="stack"><div class="row small"><span>${icon('battery', { size: 16 })} ${t('battery')}</span><b>${b} %</b></div><div class="meter ${b < 25 ? 'danger' : b < 50 ? 'warn' : 'ok'}"><span style="width:${b}%"></span></div></div>
        <p class="small muted robots-dist">${icon('pin', { size: 16 })} ${t('toCamp', { d: fmtD(distKm(r, CAMP), ctx.lang) })}${exp ? ' · ' + t('toExp', { d: fmtD(distKm(r, exp), ctx.lang) }) : ''}</p>
        ${id === 'qrx16' ? `<p class="small">${t('order')} : <b>${cmd ? esc(t('m.' + cmd)) : t('none')}</b></p>${!exp ? `<p class="small muted">${t('noExplorer')}</p>` : ''}`
          : `<button type="button" class="btn btn-sm btn-danger" data-snake>${icon('alert', { size: 16 })} ${t('snake')}</button>`}
      </section>`;
    }).join('');
    $('[data-log]').innerHTML = log.map((l) => `<li>${esc(l)}</li>`).join('') || `<li class="muted">${t('noLog')}</li>`;
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-snake]')) { snake(); render(); }
    const p = e.target.closest('[data-pause]');
    if (p) { paused = !paused; p.textContent = paused ? t('resume') : t('pause'); }
  });

  const iv = setInterval(() => {
    if (paused) return;
    if (which.includes('qrx16')) tickQrx();
    if (which.includes('ch2019')) tickCh();
  }, TICK);
  render();
  const offs = ['robots', 'commands', 'position'].map((c) => shared.on(c, render));
  return () => { clearInterval(iv); offs.forEach((o) => o()); };
}
