// Star Command: the HQ peer. Owner: Yahia.
// Everything here travels peer-to-peer through ctx.shared: no server sees it.
import './style.css';
import { icon } from '../../core/icons.js';
import { HERO } from '../../core/art.js';

export const strings = {
  fr: {
    title: 'Star Command',
    sub: 'Le QG suit l’explorateur en direct, de navigateur à navigateur.',
    room: 'Salle', inviteExplorer: 'Lien pour le téléphone de l’explorateur', inviteRobot: 'Lien robot', copy: 'Copier', copied: 'Lien copié',
    explorer: 'Explorateur', connected: 'connecté', notConnected: 'non connecté', updated: 'mis à jour il y a {t}', never: 'aucune donnée reçue',
    stale: 'Pas de nouvelles depuis {t} : liaison perdue ?',
    alertness: 'Vigilance', hr: 'Pouls', temp: 'Temp.', hydration: 'Hydrat.', reaction: 'Réflexes',
    alerts: 'Alertes', noAlerts: 'Aucune alerte.', ack: 'Prendre en compte', acked: 'Pris en compte',
    map: 'Carte', camp: 'Camp', heli: 'Hélisurface', water: 'Eau', poi: 'Repère', route: 'Étape',
    plan: 'Plan de sortie (partagé avec l’explorateur)', addWp: 'Ajouter une étape', name: 'Nom', kind: 'Type', dist: 'Distance (km)', bearing: 'Cap (°)',
    add: 'Ajouter', remove: 'Retirer', hazards: 'Dangers signalés', addHz: 'Signaler un danger', text: 'Description', level: 'Niveau',
    'hz.snake': 'Serpent', 'hz.storm': 'Orage', 'hz.heat': 'Chaleur', 'hz.terrain': 'Terrain', 'lv.info': 'Info', 'lv.warn': 'Attention', 'lv.danger': 'Danger',
    robots: 'Robots', battery: 'Batterie', 'cmd.follow': 'Suivre', 'cmd.come': 'Envoyer QrX16 à l’explorateur', 'cmd.camp': 'Retour au camp', 'cmd.heli': 'Vers l’hélisurface', sentCmd: 'Ordre envoyé : {c}',
    kit: 'Sac de sortie', kitReady: '{a} / {b} prêts', missing: 'Manque : {list}',
    chat: 'Messages', say: 'Message à l’explorateur', send: 'Envoyer', quick: 'Consignes rapides',
    'q.delay': 'Reportez la sortie : risque de coup de chaleur.', 'q.drink': 'Buvez 50 cl d’eau maintenant.', 'q.camp': 'Rentrez au camp avec QrX16.', 'q.ok': 'Bien reçu, tout est en ordre.',
    you: 'QG', him: 'Explorateur', robot: 'Robot',
    pending: '(en attente du robot)', robotTab: 'Les robots sont des pairs : ouvrez leur ordinateur de bord dans un autre onglet ou appareil :',
    min: '{n} min', sec: '{n} s',
  },
  en: {
    title: 'Star Command',
    sub: 'HQ follows the explorer live, browser to browser.',
    room: 'Room', inviteExplorer: 'Link for the explorer’s phone', inviteRobot: 'Robot link', copy: 'Copy', copied: 'Link copied',
    explorer: 'Explorer', connected: 'connected', notConnected: 'not connected', updated: 'updated {t} ago', never: 'no data received',
    stale: 'No news for {t}: link lost?',
    alertness: 'Alertness', hr: 'Heart', temp: 'Temp.', hydration: 'Hydr.', reaction: 'Reflexes',
    alerts: 'Alerts', noAlerts: 'No alerts.', ack: 'Acknowledge', acked: 'Acknowledged',
    map: 'Map', camp: 'Camp', heli: 'Helipad', water: 'Water', poi: 'Landmark', route: 'Waypoint',
    plan: 'Outing plan (shared with the explorer)', addWp: 'Add a waypoint', name: 'Name', kind: 'Type', dist: 'Distance (km)', bearing: 'Bearing (°)',
    add: 'Add', remove: 'Remove', hazards: 'Reported hazards', addHz: 'Report a hazard', text: 'Description', level: 'Level',
    'hz.snake': 'Snake', 'hz.storm': 'Storm', 'hz.heat': 'Heat', 'hz.terrain': 'Terrain', 'lv.info': 'Info', 'lv.warn': 'Caution', 'lv.danger': 'Danger',
    robots: 'Robots', battery: 'Battery', 'cmd.follow': 'Follow', 'cmd.come': 'Send QrX16 to the explorer', 'cmd.camp': 'Back to camp', 'cmd.heli': 'To the helipad', sentCmd: 'Order sent: {c}',
    kit: 'Outing bag', kitReady: '{a} / {b} ready', missing: 'Missing: {list}',
    chat: 'Messages', say: 'Message to the explorer', send: 'Send', quick: 'Quick instructions',
    'q.delay': 'Postpone the outing: heatstroke risk.', 'q.drink': 'Drink 50 cl of water now.', 'q.camp': 'Go back to camp with QrX16.', 'q.ok': 'Received, all is well.',
    you: 'HQ', him: 'Explorer', robot: 'Robot',
    pending: '(waiting for the robot)', robotTab: 'Robots are peers: open their on-board computer in another tab or device:',
    min: '{n} min', sec: '{n} s',
  },
};

const CAMP = { lat: -24.73, lon: 15.29 };
const KM_LAT = 110.57;
const KM_LON = 111.32 * Math.cos((CAMP.lat * Math.PI) / 180);
const toXY = (p) => ({ x: (p.lon - CAMP.lon) * KM_LON, y: -(p.lat - CAMP.lat) * KM_LAT });
const fromKm = (dist, bearing) => {
  const r = (bearing * Math.PI) / 180;
  return { lat: CAMP.lat + (dist * Math.cos(r)) / KM_LAT, lon: CAMP.lon + (dist * Math.sin(r)) / KM_LON };
};
const ICON = { camp: '⛺', heli: '🚁', water: '💧', poi: '📍', route: '•', snake: '🐍', storm: '⛈️', heat: '🔥', terrain: '⛰️' };

export function mount(root, ctx) {
  const { t, esc, shared, peer, ui } = ctx;
  const L = (o, k) => (ctx.lang === 'en' ? o[k + '_en'] : o[k + '_fr']) ?? o[k + '_fr'] ?? '';
  const dur = (ms) => (ms >= 60e3 ? t('min', { n: Math.round(ms / 60e3) }) : t('sec', { n: Math.max(0, Math.round(ms / 1000)) }));
  const link = (route) => location.origin + location.pathname + route + (route.includes('?') ? '&' : '?') + 'room=' + encodeURIComponent(peer.room);

  root.innerHTML = `
    <header class="hq-head">${HERO}<h1>${t('title')}</h1>
      <div class="cluster hq-links"><span class="badge badge-info hq-room">${icon('hq', { size: 16 })} ${t('room')} ${esc(peer.room)}</span>
        <button type="button" class="btn btn-sm" data-copy="#/vie">${icon('user', { size: 18 })} ${t('inviteExplorer')}</button>
        <button type="button" class="btn btn-sm" data-copy="#/robots?r=qrx16">${icon('robot', { size: 18 })} ${t('inviteRobot')}</button></div>
      <p class="muted small hq-sub">${t('sub')}</p></header>
    <div class="hq-grid">
      <section class="card stack hq-explorer" data-explorer aria-live="polite"></section>
      <section class="card stack" data-alerts></section>
      <section class="card stack hq-mapcard"><h2 class="sec-title">${icon('map', { size: 22 })}${t('map')}</h2><div data-map></div></section>
      <section class="card stack" data-robots></section>
      <section class="card stack" data-kit></section>
      <section class="card stack hq-chat"><h2 class="sec-title">${icon('chat', { size: 22 })}${t('chat')}</h2><div class="hq-msgs" data-msgs aria-live="polite"></div>
        <form class="cluster" data-say><label class="sr" for="hq-say">${t('say')}</label><input id="hq-say" name="text" placeholder="${t('say')}" autocomplete="off" required maxlength="280"><button class="btn btn-primary btn-sm">${t('send')}</button></form>
        <div class="stack"><span class="small muted">${t('quick')}</span><div class="cluster">${['delay', 'drink', 'camp', 'ok'].map((q) => `<button type="button" class="btn btn-sm" data-quick="${q}">${t('q.' + q)}</button>`).join('')}</div></div></section>
      <section class="card stack hq-plan"><h2 class="sec-title">${icon('pin', { size: 22 })}${t('plan')}</h2><ul class="list" data-wps></ul>
        <details class="hq-add"><summary class="btn btn-sm">+ ${t('addWp')}</summary><form class="hq-form" data-addwp>
          <label>${t('name')}<input name="name" required maxlength="40"></label>
          <label>${t('kind')}<select name="kind">${['route', 'water', 'poi', 'heli'].map((k) => `<option value="${k}">${t(k)}</option>`).join('')}</select></label>
          <label>${t('dist')}<input name="dist" type="number" min="0" max="50" step="0.1" value="2" required></label>
          <label>${t('bearing')}<input name="bearing" type="number" min="0" max="359" value="90" required></label>
          <button class="btn btn-sm btn-primary">${t('add')}</button></form></details></section>
      <section class="card stack hq-hz"><h2 class="sec-title">${icon('alert', { size: 22 })}${t('hazards')}</h2><ul class="list" data-hzs></ul>
        <details class="hq-add"><summary class="btn btn-sm">+ ${t('addHz')}</summary><form class="hq-form" data-addhz>
          <label>${t('kind')}<select name="kind">${['storm', 'snake', 'heat', 'terrain'].map((k) => `<option value="${k}">${t('hz.' + k)}</option>`).join('')}</select></label>
          <label>${t('level')}<select name="level">${['warn', 'danger', 'info'].map((k) => `<option value="${k}">${t('lv.' + k)}</option>`).join('')}</select></label>
          <label>${t('text')}<input name="text" required maxlength="80"></label>
          <label>${t('dist')}<input name="dist" type="number" min="0" max="50" step="0.1" value="5" required></label>
          <label>${t('bearing')}<input name="bearing" type="number" min="0" max="359" value="200" required></label>
          <button class="btn btn-sm btn-primary">${t('add')}</button></form></details></section>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const cache = {};
  const set = (sel, html) => { if (cache[sel] !== html) { cache[sel] = html; $(sel).innerHTML = html; } };

  function renderExplorer() {
    const v = shared.get('vitals', 'explorer');
    const here = peer.peers().some((p) => p.role === 'explorer');
    const age = v ? Date.now() - (v.updated || v._at) : null;
    const s = v?.alertness ?? null;
    const lv = s == null ? 'info' : s < 40 ? 'danger' : s < 60 ? 'warn' : 'ok';
    set('[data-explorer]', `<div class="row"><h2 class="sec-title">${icon('user', { size: 22 })}${t('explorer')}</h2><span class="badge ${here ? 'badge-ok' : 'badge-warn'}">${here ? t('connected') : t('notConnected')}</span></div>
      ${v ? `<div class="row"><div><div class="stat-label">${t('alertness')}</div><div class="big">${s}<small>/100</small></div></div>
        <div class="grid-2 hq-vitals"><div class="stat"><span class="stat-value">${v.hr}</span><span class="stat-label">${t('hr')} bpm</span></div>
        <div class="stat"><span class="stat-value">${v.temp}</span><span class="stat-label">${t('temp')} °C</span></div>
        <div class="stat"><span class="stat-value">${v.hydration}%</span><span class="stat-label">${t('hydration')}</span></div>
        <div class="stat"><span class="stat-value">${v.reaction_ms ? v.reaction_ms + ' ms' : '–'}</span><span class="stat-label">${t('reaction')}</span></div></div></div>
        <div class="meter ${lv}"><span style="width:${s}%"></span></div>` : `<p class="muted">${t('never')}</p>`}
      <p class="small" data-age></p>`);
    const ageEl = $('[data-age]');
    if (ageEl && age != null) {
      ageEl.className = 'small ' + (age > 60e3 ? 'hq-stale' : 'muted');
      ageEl.textContent = age > 60e3 ? '⚠ ' + t('stale', { t: dur(age) }) : t('updated', { t: dur(age) });
    }
  }

  function renderAlerts() {
    const list = shared.list('alerts').sort((a, b) => (!!a.acked_by - !!b.acked_by) || b._at - a._at).slice(0, 8);
    set('[data-alerts]', `<h2 class="sec-title">${icon('alert', { size: 22 })}${t('alerts')}</h2>${list.length ? `<ul class="list">${list.map((a) => `<li class="hq-alert ${a.acked_by ? 'done' : 'lv-' + esc(a.level)}">
      <span class="badge badge-${a.level === 'danger' ? 'danger' : a.level === 'warn' ? 'warn' : 'info'}">${a.level === 'info' ? 'i' : '!'}</span>
      <span class="hq-grow"><b>${esc(a.title)}</b><br><span class="small muted">${esc(a.body || '')} · ${new Date(a._at).toLocaleTimeString(ctx.lang, { hour: '2-digit', minute: '2-digit' })}</span></span>
      ${a.acked_by ? `<span class="badge badge-ok">✓ ${t('acked')}</span>` : `<button type="button" class="btn btn-sm btn-primary" data-ack="${esc(a.id)}">${t('ack')}</button>`}</li>`).join('')}</ul>` : `<p class="muted">${t('noAlerts')}</p>`}`);
  }

  function renderMap() {
    const wps = shared.list('waypoints');
    const hzs = shared.list('hazards');
    const robots = shared.list('robots');
    const pos = shared.list('position');
    const pts = [...wps, ...hzs, ...robots, ...pos].filter((p) => typeof p.lat === 'number').map(toXY);
    // Scale on what is within 50 km of camp; anything farther (e.g. a real GPS fix far from the Namib) is pinned to the edge.
    const R = Math.max(2, ...pts.map((p) => Math.hypot(p.x, p.y)).filter((d) => d <= 50)) * 1.15;
    const S = 100 / R; // svg units per km (viewBox -100..100)
    const clamp = (q) => { const d = Math.hypot(q.x, q.y), m = R * 0.92; return d > m ? { x: (q.x / d) * m, y: (q.y / d) * m } : q; };
    const at = (p) => { const q = clamp(toXY(p)); return `x="${(q.x * S).toFixed(1)}" y="${(q.y * S).toFixed(1)}"`; };
    const rings = [1, 2, 5, 10, 20].filter((k) => k < R).map((k) => `<circle r="${(k * S).toFixed(1)}" class="hq-ring"/><text x="${(k * S + 2).toFixed(1)}" y="-2" class="hq-ringlabel">${k} km</text>`).join('');
    const route = wps.filter((w) => w.kind === 'route' || w.kind === 'water' || w.kind === 'poi').sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const line = route.length ? `<polyline class="hq-route" points="0,0 ${route.map((w) => { const q = clamp(toXY(w)); return `${(q.x * S).toFixed(1)},${(q.y * S).toFixed(1)}`; }).join(' ')}"/>` : '';
    set('[data-map]', `<svg viewBox="-110 -110 220 220" class="hq-map" role="img" aria-label="${t('map')}">
      ${rings}${line}<text x="0" y="-102" class="hq-n">N</text>
      ${wps.map((w) => `<text ${at(w)} class="hq-ico">${ICON[w.kind] || '•'}</text><text ${at(w)} dy="9" class="hq-lbl">${esc(w.name)}</text>`).join('')}
      ${hzs.map((h) => `<text ${at(h)} class="hq-ico">${ICON[h.kind] || '⚠️'}</text>`).join('')}
      ${robots.filter((r) => typeof r.lat === 'number').map((r) => { const up = r.id === 'ch2019'; return `<text ${at(r)} dx="${up ? -9 : 9}" class="hq-ico">🤖</text><text ${at(r)} dx="${up ? -9 : 9}" dy="${up ? -8 : 10}" class="hq-lbl">${esc(r.id.toUpperCase())}</text>`; }).join('')}
      ${pos.map((p) => `<circle ${at(p).replace('x=', 'cx=').replace('y=', 'cy=')} r="3.5" class="hq-me"/>`).join('')}
    </svg>`);
  }

  function renderPlan() {
    const wps = shared.list('waypoints').sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    set('[data-wps]', wps.map((w) => `<li><span>${ICON[w.kind] || '•'}</span><span class="hq-grow">${esc(w.name)} <span class="small muted">${t(w.kind)}</span></span>
      ${w.kind === 'camp' ? '' : `<button type="button" class="btn btn-sm btn-ghost" data-delwp="${esc(w.id)}" aria-label="${t('remove')} ${esc(w.name)}">✕</button>`}</li>`).join(''));
    const hzs = shared.list('hazards').sort((a, b) => b._at - a._at);
    set('[data-hzs]', hzs.map((h) => `<li><span>${ICON[h.kind] || '⚠️'}</span><span class="hq-grow">${esc(h.text)} <span class="badge badge-${h.level === 'danger' ? 'danger' : h.level === 'warn' ? 'warn' : 'info'}">${t('lv.' + h.level)}</span></span>
      <button type="button" class="btn btn-sm btn-ghost" data-delhz="${esc(h.id)}" aria-label="${t('remove')}">✕</button></li>`).join('') || `<li class="muted small">–</li>`);
  }

  function renderRobots() {
    const robots = shared.list('robots');
    set('[data-robots]', `<h2 class="sec-title">${icon('robot', { size: 22 })}${t('robots')}</h2><ul class="list">${robots.map((r) => {
      const ordered = shared.get('commands', r.id)?.command;
      const pending = ordered && ordered !== r.command;
      return `<li class="hq-robot"><span class="hq-grow"><b>${esc(r.id.toUpperCase())}</b> · ${esc(L(r, 'status'))}<br>
      <span class="small muted">${t('battery')} ${esc(Math.round(r.battery))} %${ordered ? ' · ⟶ ' + esc(t('cmd.' + ordered)) + (pending ? ' ' + t('pending') : '') : ''}</span></span></li>
      ${r.id === 'qrx16' ? `<li class="cluster">${['follow', 'come', 'camp', 'heli'].map((c) => `<button type="button" class="btn btn-sm${ordered === c ? ' btn-primary' : ''}" data-cmd="${c}" data-robot="${esc(r.id)}">${t('cmd.' + c)}</button>`).join('')}</li>` : ''}`;
    }).join('')}</ul><p class="small muted">${t('robotTab')} <a href="#/robots" target="_blank" rel="noopener">#/robots ↗</a></p>`);
  }

  // Same rule as the Checklist page (contracts/app.md v1.2): an item counts if it is needed for the
  // planned outing; it is missing if not packed, under its minimum charge, or not operational.
  function needed(k, o) {
    const h = o.hours ?? 4, lvl = o.level ?? 1;
    switch (k.need) {
      case 'long': return h >= 4;
      case 'multi': return h > 24;
      case 'robot': return o.mode === 'qrx16';
      case 'hard': return lvl >= 2 || h > 24;
      default: return true;
    }
  }
  function renderKit() {
    const o = shared.get('outing', 'next') || {};
    const qrx = shared.get('robots', 'qrx16');
    const kit = shared.list('checklist').filter((k) => needed(k, o));
    const charge = (k) => (k.auto === 'qrx16' ? qrx?.battery : k.charge);
    const isMissing = (k) => !k.packed || k.ok === false || (k.min != null && charge(k) != null && charge(k) < k.min);
    const ready = kit.filter((k) => !isMissing(k));
    const missing = kit.filter(isMissing).map((k) => L(k, 'label'));
    set('[data-kit]', `<h2 class="sec-title">${icon('backpack', { size: 22 })}${t('kit')}</h2>${kit.length ? `<div class="big">${t('kitReady', { a: ready.length, b: kit.length })}</div>
      <div class="meter ${missing.length ? 'warn' : 'ok'}"><span style="width:${Math.round((100 * ready.length) / kit.length)}%"></span></div>
      ${missing.length ? `<p class="small">${esc(t('missing', { list: missing.slice(0, 6).join(', ') + (missing.length > 6 ? '…' : '') }))}</p>` : ''}` : '<p class="muted small">–</p>'}`);
  }

  function renderChat() {
    const msgs = shared.list('chat').sort((a, b) => a._at - b._at).slice(-30);
    const who = (m) => (m.from_role === 'hq' ? t('you') : m.from_role === 'robot' ? t('robot') : t('him'));
    const box = $('[data-msgs]');
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    set('[data-msgs]', msgs.map((m) => `<p class="hq-msg ${m.from_role === 'hq' ? 'mine' : ''}"><b>${who(m)}</b> ${esc(m.text)} <span class="small muted">${new Date(m._at).toLocaleTimeString(ctx.lang, { hour: '2-digit', minute: '2-digit' })}</span></p>`).join(''));
    if (atBottom) box.scrollTop = box.scrollHeight;
  }

  const all = () => { renderExplorer(); renderAlerts(); renderMap(); renderPlan(); renderRobots(); renderKit(); renderChat(); };
  all();

  const say = (text) => shared.set('chat', Date.now().toString(36) + peer.id.slice(0, 4), { text, from_role: 'hq' });

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.copy) { const u = link(d.copy); try { await navigator.clipboard.writeText(u); ui.toast(t('copied')); } catch { ui.toast(u); } }
    else if (d.ack) shared.patch('alerts', d.ack, { acked_by: peer.id, acked_at: Date.now() });
    else if (d.delwp) shared.del('waypoints', d.delwp);
    else if (d.delhz) shared.del('hazards', d.delhz);
    else if (d.cmd) { shared.set('commands', d.robot, { command: d.cmd, by_role: 'hq' }); ui.toast(t('sentCmd', { c: t('cmd.' + d.cmd) })); }
    else if (d.quick) say(t('q.' + d.quick));
  });
  root.querySelector('[data-say]').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = e.target.text.value.trim();
    if (text) say(text);
    e.target.reset();
  });
  root.querySelector('[data-addwp]').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const p = fromKm(+f.dist.value, +f.bearing.value);
    const order = Math.max(0, ...shared.list('waypoints').map((w) => w.order ?? 0)) + 1;
    shared.set('waypoints', 'wp-' + Date.now().toString(36), { ...p, name: f.name.value.trim(), kind: f.kind.value, order });
    f.name.value = '';
  });
  root.querySelector('[data-addhz]').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const p = fromKm(+f.dist.value, +f.bearing.value);
    const id = 'hz-' + Date.now().toString(36);
    shared.set('hazards', id, { ...p, kind: f.kind.value, level: f.level.value, text: f.text.value.trim() });
    if (f.level.value !== 'info') shared.set('alerts', 'a-' + id, { level: f.level.value, title: `${ICON[f.kind.value] || '⚠️'} ${f.text.value.trim()}`, body: `${f.dist.value} km · ${f.bearing.value}°`, from_role: 'hq' });
    f.text.value = '';
  });

  const offs = [
    shared.on('vitals', renderExplorer), shared.on('alerts', renderAlerts), shared.on('robots', () => { renderRobots(); renderMap(); }), shared.on('commands', renderRobots),
    shared.on('waypoints', () => { renderPlan(); renderMap(); }), shared.on('hazards', () => { renderPlan(); renderMap(); }),
    shared.on('position', renderMap), shared.on('checklist', renderKit), shared.on('outing', renderKit), shared.on('chat', renderChat), peer.on(renderExplorer),
  ];
  const iv = setInterval(renderExplorer, 2000);
  return () => { offs.forEach((o) => o()); clearInterval(iv); };
}
