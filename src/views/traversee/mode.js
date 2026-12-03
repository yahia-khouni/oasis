// Traversée sous la Manche: the global crossing mode. Lives at module level so it keeps running
// while the user moves to Cockpit, Checklist or Vie (that's the point to prove). Owner: Claude-A.

export const EVENTS = ['remous', 'tunnel', 'uk', 'pause', 'fr'];
export const ICONS = { start: '🚆', remous: '🌊', tunnel: '🌑', uk: '🇬🇧', fr: '🇫🇷', pause: '🎲', end: '☀️' };

const MSG = {
  fr: {
    start: ['Mode Traversée activé', 'Embarquement à Calais : 35 min sous la Manche (accéléré : {dur}). Le réseau va faiblir puis couper ; Oasis reste utilisable.'],
    remous: ['Remous sous la Manche', 'Le train tangue : l’écran tremble un instant. Rien n’est perdu, continuez normalement.'],
    tunnel: ['Entrée dans le tunnel', 'Plus de réseau. Mode sombre pour reposer vos yeux. Cockpit, Checklist et Vie marchent hors ligne ; vos modifications partiront à la sortie.'],
    uk: ['Contrôle britannique', 'L’interface passe en anglais. Vos données restent sur cet appareil.'],
    fr: ['Retour côté français', 'L’interface repasse en français.'],
    pause: ['Pause en famille', 'Jouez sans réseau : « Fais le sac de l’explorateur » ou le quiz du désert.'],
    end: ['Sortie du tunnel', 'Réseau rétabli. Vos modifications sont envoyées à Star Command. Bon voyage !'],
    stop: ['Mode Traversée arrêté', 'Réseau, thème et langue sont revenus à la normale.'],
    chip: '🚆 {phase} · {left}',
    phase: { start: 'embarquement', remous: 'remous', tunnel: 'tunnel', uk: 'contrôle UK', fr: 'côté français', pause: 'pause en famille', end: 'arrivée' },
    net: { online: 'en ligne', degraded: 'réseau faible', offline: 'hors ligne' },
    left: '{m} min',
  },
  en: {
    start: ['Crossing mode on', 'Boarding in Calais: 35 min under the Channel (sped up: {dur}). The network will weaken then drop; Oasis stays usable.'],
    remous: ['Turbulence under the Channel', 'The train sways: the screen shakes for a moment. Nothing is lost, carry on.'],
    tunnel: ['Entering the tunnel', 'No network. Dark mode to rest your eyes. Cockpit, Checklist and Life work offline; your edits will be sent at the exit.'],
    uk: ['British border control', 'The interface switches to English. Your data stays on this device.'],
    fr: ['Back on the French side', 'The interface switches back to French.'],
    pause: ['Family break', 'Play with no network: “Pack the explorer’s bag” or the desert quiz.'],
    end: ['Out of the tunnel', 'Network back. Your edits are sent to Star Command. Have a good trip!'],
    stop: ['Crossing mode stopped', 'Network, theme and language are back to normal.'],
    chip: '🚆 {phase} · {left}',
    phase: { start: 'boarding', remous: 'turbulence', tunnel: 'tunnel', uk: 'UK control', fr: 'French side', pause: 'family break', end: 'arrival' },
    net: { online: 'online', degraded: 'weak network', offline: 'offline' },
    left: '{m} min',
  },
};
const fill = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

// Real crossing minute -> event. Scaled by `speed` (10 = 35 min in 3 min 30).
const SCRIPT = [
  [0, 'start'], [1.5, 'remous'], [3, 'tunnel'], [7.5, 'uk'], [10, 'pause'], [15, 'remous'], [17.5, 'fr'], [33, 'remous'], [35, 'end'],
];

const st = { on: false, speed: 10, t0: 0, phase: null, log: [], startLang: 'fr', lang: 'fr', timers: [], tick: null };
let ctx = null;
const subs = new Set();
const changed = () => subs.forEach((cb) => cb(st));

export const state = () => st;
export const onChange = (cb) => { subs.add(cb); return () => subs.delete(cb); };
export const msg = (lang) => MSG[lang] || MSG.fr;

// Called by the page on every mount: keeps the freshest ctx (ui, net, bus, navigate are global anyway).
export function attach(c) {
  const first = !ctx;
  ctx = c;
  st.lang = c.lang;
  if (first) c.bus.on('lang:change', (l) => { st.lang = l; chip(); });
}

const minutesLeft = () => Math.max(0, Math.ceil(35 - ((Date.now() - st.t0) / 60e3) * st.speed));

function chip() {
  if (!ctx) return;
  if (!st.on) { ctx.ui.status('traversee', null); return; }
  const m = msg(st.lang);
  ctx.ui.status('traversee', fill(m.chip, { phase: m.phase[st.phase] || '', net: m.net[ctx.net.state()], left: fill(m.left, { m: minutesLeft() }) }));
}

// Fire one event (scenario or jury panel).
export function fire(ev) {
  if (!ctx) return;
  const { ui, net, bus } = ctx;
  if (ev === 'remous') { ui.shake(1500); navigator.vibrate?.([80, 60, 120]); }
  if (ev === 'tunnel') { ui.setTheme('dark'); net.simulate('offline'); }
  if (ev === 'uk') { st.lang = 'en'; ui.setLang('en'); }
  if (ev === 'fr') { st.lang = 'fr'; ui.setLang('fr'); }
  if (ev === 'start') net.simulate('degraded');
  if (ev === 'end') { net.simulate(null); ui.setTheme(null); }
  if (EVENTS.includes(ev)) bus.emit('traversee:event', ev);
  const [title, body] = msg(st.lang)[ev];
  const pause = ev === 'pause' ? { action: { href: '#/traversee?play=1', label: '🎒 ' + (st.lang === 'en' ? 'Play' : 'Jouer') } } : {};
  ui.alert({ key: 'traversee', ttl: ev === 'tunnel' ? 12000 : 8000, level: ev === 'tunnel' ? 'warn' : 'info', title: ICONS[ev] + ' ' + title, body: fill(body, { dur: fmtDur() }), ...pause });
  st.phase = ev === 'remous' && st.phase ? st.phase : ev;
  st.log.unshift({ ev, at: Date.now() });
  st.log = st.log.slice(0, 20);
  if (ev === 'pause' && !location.hash.startsWith('#/traversee')) ctx.navigate('#/traversee?play=1');
  if (ev === 'pause') bus.emit('traversee:pause');
  if (ev === 'end') setTimeout(() => stop(true), 0);
  chip(); changed();
}

const fmtDur = () => { const s = Math.round(35 * 60 / st.speed); return s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : `${s} s`; };

export function start(speed = 10, manual = false) {
  if (!ctx || st.on) return;
  Object.assign(st, { on: true, speed, t0: Date.now(), phase: 'start', log: [], startLang: ctx.lang });
  ctx.bus.emit('traversee:mode', true);
  if (manual) net0(); else for (const [min, ev] of SCRIPT) st.timers.push(setTimeout(() => fire(ev), (min * 60e3) / speed));
  st.tick = setInterval(() => { chip(); changed(); }, 5000);
  // Without a service worker (dev), keep the crossing's modules in memory so it works with the network really cut too.
  if (!ctx.offline?.supported) Promise.allSettled([import('./game.js'), import('./quiz.js'), import('../cockpit/index.js'), import('../checklist/index.js')]);
}

export function stop(finished = false) {
  if (!st.on) return;
  st.timers.forEach(clearTimeout); st.timers = [];
  clearInterval(st.tick);
  st.on = false; st.phase = null;
  if (ctx) {
    ctx.net.simulate(null);
    ctx.ui.setTheme(null);
    if (!finished) {
      const [title, body] = msg(st.lang).stop;
      ctx.ui.alert({ key: 'traversee', ttl: 6000, level: 'info', title: '🚆 ' + title, body });
    }
    if (ctx.lang !== st.startLang) ctx.ui.setLang(st.startLang);
    ctx.bus.emit('traversee:mode', false);
  }
  chip(); changed();
}

function net0() { chip(); changed(); }

export const progress = () => (st.on ? Math.min(1, ((Date.now() - st.t0) / 60e3) * st.speed / 35) : 0);
