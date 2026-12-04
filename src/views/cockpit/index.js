// Cockpit: the explorer's portable dashboard (environment, weather, heat risk, position, alerts). Owner: Asma.
import './style.css';
import { icon } from '../../core/icons.js';
import { HERO } from '../../core/art.js';
import { CAMP, loadWeather, quickWeather, simulate, localIso, nextStorm, heatRisk, distBearing } from './wx.js';

export const richExtra = 6000; // extra.js: SVG map + forecast chart

export const strings = {
  fr: {
    title: 'Cockpit', sub: 'Vue d’ensemble de votre mission en temps réel.', mapT: 'Carte de la mission', hydr: 'Hydratation', alert: 'Vigilance',
    'v.go': 'Sortie possible', 'v.caution': 'Sortie avec précautions', 'v.postpone': 'Reporter la sortie',
    'vs.go': 'Risque de coup de chaleur faible pour les 6 prochaines heures.',
    'vs.caution': 'Risque modéré : partez tôt, buvez 1 L/h, pauses à l’ombre.',
    'vs.postpone': 'Risque élevé de coup de chaleur dans les 6 prochaines heures.',
    rFeels: 'ressenti {t} °C', rFeelsAt: 'ressenti max {t} °C vers {h}', rBody: 'corps {t} °C', rHydr: 'hydratation {n} %', rAlert: 'vigilance {n} %', rHr: 'pouls {n} bpm',
    window: 'Meilleur départ : {when}', noWindow: 'Pas de créneau frais dans les 48 h.', nowUntil: 'Au frais jusqu’à {h} : sortie courte possible maintenant, retour avant {h}.',
    env: 'Environnement', air: 'Air', ground: 'Sol', hum: 'Humidité', wind: 'Vent', gust: 'rafales {n}', uv: 'UV', feels: 'Ressenti',
    'src.demo': 'Démo : la scène du sujet (11 h, jusqu’à 47 °C à l’ombre)', demo: '▶ Scène du sujet (47 °C)', demoOff: '↩ Météo réelle',
    'src.live': 'En direct · {time}', 'src.cache': 'Hors ligne · dernière mesure {time}', 'src.sim': 'Hors ligne · valeurs simulées',
    refresh: 'Actualiser', loading: 'Chargement…',
    pos: 'Position et itinéraire', toCamp: 'Camp de base', toHeli: 'Hélisurface', toWater: 'Point d’eau',
    'pos.sim': 'Position simulée près du camp', 'pos.gps': 'Position GPS (± {acc} m)', 'pos.wait': 'Recherche du GPS…',
    useGps: 'Utiliser mon GPS', useSim: 'Position simulée', gpsDenied: 'GPS indisponible : position simulée.',
    fc: 'Prévisions 4 jours', day: 'jour', night: 'nuit', today: 'Auj.',
    alerts: 'Alertes', noAlert: 'Aucune alerte en cours.',
    storm: 'Tempête prévue dans {h} h ({gust} km/h)', stormNow: 'Tempête en cours ({gust} km/h)',
    stormBody: 'Rentrez au camp ou abritez-vous. Protégez les panneaux solaires.',
    snake: 'Serpent signalé à {d} m', snakeBody: 'Signalé par {by}. Restez à distance, contournez la zone.',
    heat: 'Coup de chaleur : reportez la sortie', heatBody: 'Ressenti jusqu’à {t} °C dans les 6 h. Restez à l’ombre et buvez.',
    body: 'Corps', bodyLine: '{t} °C · hydratation {h} % · vigilance {a} %', robots: 'Robots',
    credit: 'Météo : Open-Meteo.com (CC BY 4.0)',
    N: 'N', NE: 'NE', E: 'E', SE: 'SE', S: 'S', SW: 'SO', W: 'O', NW: 'NO',
    'wc.clear': 'Ciel clair', 'wc.cloud': 'Nuageux', 'wc.fog': 'Brume', 'wc.rain': 'Pluie', 'wc.storm': 'Orage',
    go: 'Préparer la sortie', vie: 'Santé',
    camp: 'Camp', heli: 'Hélisurface', water: 'Eau', me: 'Moi', route: 'Itinéraire',
  },
  en: {
    title: 'Cockpit', sub: 'Your mission at a glance, in real time.', mapT: 'Mission map', hydr: 'Hydration', alert: 'Alertness',
    'v.go': 'Outing OK', 'v.caution': 'Outing with care', 'v.postpone': 'Postpone the outing',
    'vs.go': 'Low heatstroke risk for the next 6 hours.',
    'vs.caution': 'Moderate risk: leave early, drink 1 L/h, rest in the shade.',
    'vs.postpone': 'High heatstroke risk in the next 6 hours.',
    rFeels: 'feels like {t} °C', rFeelsAt: 'feels like up to {t} °C around {h}', rBody: 'body {t} °C', rHydr: 'hydration {n} %', rAlert: 'alertness {n} %', rHr: 'pulse {n} bpm',
    window: 'Best start: {when}', noWindow: 'No cool window in the next 48 h.', nowUntil: 'Cool until {h}: a short outing now is possible, back before {h}.',
    env: 'Environment', air: 'Air', ground: 'Ground', hum: 'Humidity', wind: 'Wind', gust: 'gusts {n}', uv: 'UV', feels: 'Feels like',
    'src.demo': 'Demo: the subject’s opening scene (11 am, up to 47 °C in the shade)', demo: '▶ Subject’s scene (47 °C)', demoOff: '↩ Real weather',
    'src.live': 'Live · {time}', 'src.cache': 'Offline · last reading {time}', 'src.sim': 'Offline · simulated values',
    refresh: 'Refresh', loading: 'Loading…',
    pos: 'Position and route', toCamp: 'Base camp', toHeli: 'Helipad', toWater: 'Water point',
    'pos.sim': 'Simulated position near camp', 'pos.gps': 'GPS position (± {acc} m)', 'pos.wait': 'Looking for GPS…',
    useGps: 'Use my GPS', useSim: 'Simulated position', gpsDenied: 'GPS unavailable: simulated position.',
    fc: '4-day forecast', day: 'day', night: 'night', today: 'Today',
    alerts: 'Alerts', noAlert: 'No active alert.',
    storm: 'Storm expected in {h} h ({gust} km/h)', stormNow: 'Storm now ({gust} km/h)',
    stormBody: 'Go back to camp or take shelter. Protect the solar panels.',
    snake: 'Snake reported {d} m away', snakeBody: 'Reported by {by}. Keep your distance, go around the area.',
    heat: 'Heatstroke: postpone the outing', heatBody: 'Feels like up to {t} °C within 6 h. Stay in the shade and drink.',
    body: 'Body', bodyLine: '{t} °C · hydration {h} % · alertness {a} %', robots: 'Robots',
    credit: 'Weather: Open-Meteo.com (CC BY 4.0)',
    N: 'N', NE: 'NE', E: 'E', SE: 'SE', S: 'S', SW: 'SW', W: 'W', NW: 'NW',
    'wc.clear': 'Clear sky', 'wc.cloud': 'Cloudy', 'wc.fog': 'Haze', 'wc.rain': 'Rain', 'wc.storm': 'Storm',
    go: 'Prepare the outing', vie: 'Health',
    camp: 'Camp', heli: 'Helipad', water: 'Water', me: 'Me', route: 'Route',
  },
};

const SIM_POS = { lat: -24.7245, lon: 15.2795, acc: 0 }; // on the way to the red dune, ~1.2 km from camp
const VERDICT = { go: ['ok', '✅'], caution: ['warn', '⚠️'], postpone: ['danger', '⛔'] };
const wc = (c) => (c >= 95 ? ['⛈️', 'storm'] : c >= 51 ? ['🌧️', 'rain'] : c >= 45 ? ['🌫️', 'fog'] : c >= 2 ? ['⛅', 'cloud'] : ['☀️', 'clear']);
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function mount(root, ctx) {
  const { t, esc, shared, lang } = ctx;
  const nf = (n, d = 0) => (n == null || Number.isNaN(n) ? '–' : new Intl.NumberFormat(lang, { maximumFractionDigits: d }).format(n));
  const hhmm = (ms) => new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' }).format(ms);
  const dayName = (date, i) => (i === 0 ? t('today') : new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' }).format(new Date(date + 'T12:00Z')));
  const isoWhen = (iso) => new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' }).format(new Date(iso.slice(0, 10) + 'T12:00Z')) + ' ' + iso.slice(11, 16);

  let wx = null, settled = false, demo = false, pos = { ...SIM_POS }, gps = false, watchId = null, extra = null, alive = true;
  const timers = [];
  // Demo: the subject's opening scene, today 11:00 mission time, peak 47 °C. Local only, never shared.
  const demoNow = () => Date.parse(localIso(Date.now()).slice(0, 10) + 'T11:00:00Z') - 2 * 3600e3;
  const nowRef = () => (demo ? demoNow() : Date.now());

  root.innerHTML = `
    <header class="ck-hero">
      ${HERO}
      <div class="ck-hero-text">
        <h1>${t('title')}</h1>
        <div class="ck-subrow"><p class="ck-sub">${t('sub')}</p>
          <button type="button" class="btn btn-sm ck-demo" data-demo aria-pressed="false">${t('demo')}</button></div>
        <span class="ck-rule" aria-hidden="true"></span>
      </div>
    </header>
    <div class="verdict cockpit-verdict" data-verdict aria-live="polite"><p>${t('loading')}</p></div>
    <div class="ck-row3">
      <section class="card ck-card" aria-labelledby="ck-al"><h2 id="ck-al" class="cockpit-h2 sec-title">${icon('alert')} ${t('alerts')}</h2><ul class="list cockpit-alerts" data-alerts></ul></section>
      <section class="card ck-card" aria-labelledby="ck-env">
        <div class="row"><h2 id="ck-env" class="cockpit-h2 sec-title">${icon('thermo')} ${t('env')}</h2>
          <button type="button" class="btn btn-sm btn-ghost" data-refresh>↻ ${t('refresh')}</button></div>
        <div class="ck-env" data-env></div>
        <p class="ck-src" data-src></p>
      </section>
      <section class="card ck-card" aria-labelledby="ck-pos">
        <h2 id="ck-pos" class="cockpit-h2 sec-title">${icon('pin')} ${t('pos')}</h2>
        <ul class="cockpit-nav" data-nav></ul>
        <div class="row ck-posfoot"><p class="ck-src" data-possrc></p><button type="button" class="btn btn-sm btn-ghost" data-gps></button></div>
      </section>
    </div>
    <div class="ck-row2">
      <section class="card ck-card ck-mapcard" aria-labelledby="ck-map"><h2 id="ck-map" class="cockpit-h2 sec-title">${icon('map')} ${t('mapT')}</h2><div class="ck-map" data-map></div></section>
      <section class="card ck-card" aria-labelledby="ck-fc">
        <h2 id="ck-fc" class="cockpit-h2 sec-title">${icon('calendar')} ${t('fc')}</h2>
        <div data-chart></div>
        <ul class="cockpit-fc" data-fc></ul>
        <p class="ck-src">${t('credit')}</p>
      </section>
    </div>
    <section class="card ck-dock">
      <p data-body class="ck-body"></p>
      <div class="ck-actions"><a class="btn btn-primary" href="#/checklist">${icon('bag')} ${t('go')}</a><a class="btn" href="#/vie">${icon('heart')} ${t('vie')}</a></div>
    </section>`;
  const $ = (s) => root.querySelector(s);

  // ---- alerts (local banner once per event; the list on the page stays) ----
  const seen = new Set();
  ctx.store.get('cockpit:alerted').then((a) => (a || []).forEach((k) => seen.add(k))).catch(() => {});
  function once(key, alert) {
    if (!settled || wx.src === 'sim' || seen.has(key)) return; // never banner on stale first paint or simulated data
    seen.add(key);
    ctx.store.set('cockpit:alerted', [...seen].slice(-50)).catch(() => {});
    ctx.ui.alert(alert);
  }

  function renderAlerts() {
    const items = [];
    const storm = wx && nextStorm(wx, nowRef());
    if (storm) {
      const h = Math.round(storm.inMin / 60);
      const title = storm.inMin < 60 ? t('stormNow', { gust: nf(storm.gust) }) : t('storm', { h, gust: nf(storm.gust) });
      items.push(['danger', 'storm', title, t('stormBody')]);
      if (storm.inMin <= 24 * 60) once('storm:' + storm.time, { key: 'storm', ttl: storm.inMin < 180 ? 0 : 10000, level: storm.inMin < 180 ? 'danger' : 'warn', title, body: t('stormBody') });
      const hz = shared.get('hazards', 'storm-forecast');
      if (settled && (wx.src === 'live' || wx.src === 'cache') && (!hz || hz.until !== storm.time)) {
        shared.set('hazards', 'storm-forecast', { lat: CAMP.lat, lon: CAMP.lon, kind: 'storm', level: 'warn', text: title, until: storm.time });
      }
    }
    const now = Date.now();
    for (const z of shared.list('hazards')) {
      if (z.kind !== 'snake' || (z.until && typeof z.until === 'number' && z.until < now)) continue;
      const d = Math.round(distBearing(pos, z).km * 1000);
      const title = t('snake', { d: nf(d) }), body = t('snakeBody', { by: /CH2019/i.test(z.text || '') || !z.text ? 'CH2019' : 'Star Command' });
      items.push([z.level === 'danger' ? 'danger' : 'warn', 'alert', title, body]);
      // Core already banners the robot's/HQ's companion alert ('a-' + hazard id): no second banner then.
      if (!shared.get('alerts', 'a-' + z.id)) once('snake:' + z.id + ':' + z._at, { level: 'danger', title, body, vibrate: true, sound: true });
    }
    const risk = wx && heatRisk(wx, shared.get('vitals', 'explorer'), nowRef());
    if (risk && risk.verdict === 'postpone') {
      const title = t('heat'), body = t('heatBody', { t: nf(risk.feels) });
      items.push(['danger', 'thermo', title, body]);
      once('heat:' + new Date().toDateString(), { level: 'warn', title, body });
    }
    $('[data-alerts]').innerHTML = items.length
      ? items.map(([lvl, ico, title, body]) => `<li class="cockpit-alert"><span class="ico-tile sm ${lvl === 'danger' ? 'rose' : 'sand'}">${icon(ico)}</span>
          <span><b>${esc(title)}</b><br><span class="small">${esc(body)}</span></span></li>`).join('')
      : `<li class="cockpit-alert"><span class="ico-tile sm green">${icon('check')}</span> ${t('noAlert')}</li>`;
  }

  // ---- heat verdict ----
  function renderVerdict() {
    const el = $('[data-verdict]');
    if (!wx) return;
    const v = shared.get('vitals', 'explorer');
    const r = heatRisk(wx, v, nowRef());
    const [lvl, ico] = VERDICT[r.verdict];
    el.className = `verdict verdict-${lvl} cockpit-verdict`;
    el.innerHTML = `<p class="cockpit-vtitle"><span class="ck-vico" aria-hidden="true">${ico}</span> ${t('v.' + r.verdict)}</p>
      <p class="ck-vline">${t('vs.' + r.verdict)} <span>${r.reasons.map((x) => esc(t(x.key, x.vars))).join(' · ')}</span></p>
      ${r.verdict !== 'go' && r.feels >= 32 ? `<p class="ck-vwin">${icon('clock', { size: 16 })} ${r.backBy ? t('nowUntil', { h: r.backBy }) : r.window ? t('window', { when: isoWhen(r.window) }) : t('noWindow')}</p>` : ''}`;
    const rb = shared.list('robots');
    $('[data-body]').innerHTML = v
      ? `<span>${icon('heart', { size: 18 })} ${t('body')} : <b>${nf(v.temp, 1)} °C</b></span><span>${icon('drop', { size: 18 })} ${t('hydr')} <b>${nf(v.hydration)} %</b></span>`
        + `<span>${icon('shield', { size: 18 })} ${t('alert')} <b>${nf(v.alertness)} %</b></span>`
        + (rb.length ? `<span class="ck-robots">${icon('robots', { size: 18 })} <span><b>${t('robots')}</b> : ${rb.map((r) => `${esc(r.id.toUpperCase())} ${nf(r.battery)} % · ${esc(lang === 'en' ? r.status_en : r.status_fr)}`).join(' — ')}</span></span>` : '')
      : '';
  }

  // ---- environment ----
  function renderEnv() {
    if (!wx) return;
    const c = wx.cur, [ico, wk] = wc(c.code);
    const r = heatRisk(wx, null, nowRef());
    const cell = (label, value, unit, lvl, sub = '') => `<div class="ck-big"><span class="ck-dot ck-${lvl}" aria-hidden="true"></span><span class="stat"><span class="stat-value">${value}<small> ${unit}</small></span><span class="stat-label">${label}${sub ? ' · ' + sub : ''}</span></span></div>`;
    const small = (ico, value, label) => `<span class="ck-small">${icon(ico, { size: 18 })}<b>${value}</b> ${label}</span>`;
    const lv = (x, w, d) => (x >= d ? 'danger' : x >= w ? 'warn' : 'ok');
    $('[data-env]').innerHTML = `<div class="ck-bigs">` +
      cell(t('air'), nf(c.t, 1), '°C', lv(c.t, 35, 42), ico + ' ' + t('wc.' + wk)) +
      cell(t('ground'), nf(c.tg), '°C', lv(c.tg, 50, 65)) +
      cell(t('feels'), nf(r.feels), '°C', lv(r.feels, 32, 41)) + `</div><div class="ck-smalls">` +
      small('drop', nf(c.rh) + ' %', t('hum')) +
      small('wind', nf(c.wind) + ' km/h', t('wind') + ' ' + t(COMPASS[Math.round(c.dir / 45) % 8]) + ' · ' + t('gust', { n: nf(c.gust) })) +
      small('sun', nf(c.uv), t('uv')) + `</div>`;
    $('[data-src]').textContent = t('src.' + wx.src, { time: hhmm(wx.at) });
    const fc = $('[data-fc]');
    fc.innerHTML = wx.days.map((d, i) => {
      const [di, dk] = wc(d.code);
      return `<li class="cockpit-day"><b>${esc(dayName(d.date, i))}</b>
        <span aria-label="${t('wc.' + dk)}">${di}</span>
        <span><span class="badge badge-${lv(d.tmax, 35, 42)}">${nf(d.tmax)}°</span> ${t('day')} · ${nf(d.tmin)}° ${t('night')}</span>
        <span class="small muted">💧 ${nf(d.rhmin)}–${nf(d.rhmax)} % · 💨 ${nf(d.wind)} km/h · UV ${nf(d.uv)}</span></li>`;
    }).join('');
    if (extra) $('[data-chart]').innerHTML = extra.chart(wx, { lang, t, esc });
  }

  // ---- position ----
  function renderPos() {
    const wps = shared.list('waypoints');
    const find = (k) => wps.find((w) => w.kind === k) || (k === 'camp' ? { ...CAMP, name: t('toCamp') } : null);
    const rows = [['camp', 'tent', t('toCamp'), 'sand'], ['heli', 'heli', t('toHeli'), 'violet'], ['water', 'drop', t('toWater'), 'blue']];
    $('[data-nav]').innerHTML = rows.map(([k, ico, label, tile]) => {
      const w = find(k);
      if (!w) return '';
      const { km, deg } = distBearing(pos, w);
      return `<li><span class="cockpit-dest"><span class="ico-tile sm ${tile}">${icon(ico)}</span><span><b>${label}</b> ${w.name && w.name.toLowerCase() !== label.toLowerCase() ? `<span class="small muted">${esc(w.name)}</span>` : ''}</span></span>
        <span class="cockpit-dist"><b>${nf(km, km < 10 ? 1 : 0)} km</b> <span class="cockpit-arrow" style="transform:rotate(${Math.round(deg)}deg)" aria-hidden="true">↑</span> ${t(COMPASS[Math.round(deg / 45) % 8])} ${nf(deg)}°</span></li>`;
    }).join('');
    $('[data-possrc]').textContent = gps ? (pos.acc ? t('pos.gps', { acc: nf(pos.acc) }) : t('pos.wait')) : t('pos.sim');
    $('[data-gps]').innerHTML = icon('pin') + ' ' + (gps ? t('useSim') : t('useGps'));
    if (extra) {
      $('[data-map]').innerHTML = extra.map({
        me: pos, waypoints: wps.length ? wps : [{ ...CAMP, kind: 'camp', name: t('camp') }],
        hazards: shared.list('hazards'), robots: shared.list('robots'),
      }, { t, esc });
    }
  }

  let lastPush = 0;
  function publishPos() {
    if (ctx.peer.role !== 'explorer' || Date.now() - lastPush < 10e3) return;
    lastPush = Date.now();
    shared.set('position', ctx.peer.id, { lat: pos.lat, lon: pos.lon, acc: pos.acc || 0 });
  }

  function startGps() {
    if (!navigator.geolocation) { ctx.ui.toast(t('gpsDenied'), 'warn'); return; }
    gps = true;
    watchId = navigator.geolocation.watchPosition((p) => {
      pos = { lat: p.coords.latitude, lon: p.coords.longitude, acc: Math.round(p.coords.accuracy) };
      publishPos(); renderPos(); renderAlerts();
    }, () => { stopGps(); ctx.ui.toast(t('gpsDenied'), 'warn'); }, { enableHighAccuracy: true, maximumAge: 30e3, timeout: 15e3 });
    ctx.store.set('cockpit:gps', true).catch(() => {});
    renderPos();
  }
  function stopGps() {
    if (watchId != null) navigator.geolocation.clearWatch(watchId);
    watchId = null; gps = false; pos = { ...SIM_POS };
    ctx.store.set('cockpit:gps', false).catch(() => {});
    if (alive) { publishPos(); renderPos(); renderAlerts(); }
  }
  $('[data-gps]').onclick = () => (gps ? stopGps() : startGps());

  // ---- data flow ----
  async function refresh(force) {
    const btn = $('[data-refresh]');
    btn.disabled = true;
    if (demo) wx = { ...simulate(demoNow(), 47), src: 'demo', at: Date.now(), now: demoNow() };
    else {
      if (!wx) { wx = await quickWeather(ctx); if (alive) { renderEnv(); renderVerdict(); renderAlerts(); } }
      wx = await loadWeather(ctx, force);
    }
    settled = true;
    if (!alive) return;
    btn.disabled = false;
    renderEnv(); renderVerdict(); renderAlerts();
  }
  $('[data-refresh]').onclick = () => refresh(true);
  $('[data-demo]').onclick = () => {
    demo = !demo;
    $('[data-demo]').textContent = t(demo ? 'demoOff' : 'demo');
    $('[data-demo]').setAttribute('aria-pressed', String(demo));
    refresh(false);
  };

  const all = () => { renderVerdict(); renderAlerts(); renderPos(); };
  const offs = ['vitals', 'hazards', 'robots', 'waypoints'].map((c) => shared.on(c, all));
  offs.push(ctx.net.on((s) => { if (s === 'online') refresh(false); }));
  timers.push(setInterval(() => refresh(false), 5 * 60e3));

  renderPos();
  refresh(false);
  ctx.store.get('cockpit:gps').then((on) => { if (on && alive) startGps(); else publishPos(); }).catch(() => {});
  if (ctx.mode === 'rich') {
    import('./extra.js').then((m) => { if (!alive) return; extra = m; renderPos(); renderEnv(); });
  }

  return () => {
    alive = false;
    offs.forEach((off) => off());
    timers.forEach(clearInterval);
    if (watchId != null) navigator.geolocation.clearWatch(watchId);
  };
}
