// Automatic alertness monitoring ("Télé-assistance vie"). Runs in the background on the explorer's
// device from app start (loaded by main.js), with no input needed:
// - motion sensors (DeviceMotion): activity, steps per minute, inactivity, falls;
//   on a laptop, keyboard/pointer activity counts as "movement";
// - physiological values from a (simulated) connected watch: heart rate, skin temperature, hydration;
// - reaction time, measured by a 3-tap micro-test that is ONLY proposed when signals degrade.
// The score is sent to Star Command through ctx.shared ('vitals'); if the explorer does not respond
// to a check, Star Command is alerted and QrX16 is called automatically.
import { shared } from '../../core/shared.js';
import { bus } from '../../core/bus.js';
import { ui } from '../../core/ui.js';
import { store } from '../../core/store.js';
import { peer } from '../../core/peer.js';
import { getLang } from '../../core/i18n.js';

// Demo timings are accelerated (the jury can't wait 10 minutes).
// Inactivity alone (a phone lying on a table) must not raise alarms during a demo: minutes, not seconds.
export const DEMO = { inactiveWarn: 3 * 60e3, inactiveCrit: 6 * 60e3, checkTimeout: 30e3, tick: 3e3 };

const L = (fr, en) => (getLang() === 'en' ? en : fr);

export const state = {
  motion: typeof DeviceMotionEvent === 'undefined' ? 'unsupported' : 'unknown', // unknown | granted | denied | unsupported
  lastMoveAt: Date.now(),
  activity: 0, // 0..1
  steps: [], // timestamps of detected steps
  fallAt: 0,
  sim: null, // null | 'walk' | 'rest' | 'tired' | 'fall'
  hr: 88, temp: 37.4, hydration: 78,
  reaction: { baseline: null, last: null, at: 0 },
  check: null, // { since } when a check is pending
  quietUntil: 0, // after an answered check, no new check before this time (unless a new fall)
  score: 90,
  reasons: [],
  sentAt: 0,
  armed: sessionStorage.getItem('vie.armed') === '1', // checks/escalation active (always on with real sensors)
};

/** Called by the Vie page: on devices without motion sensors, checks start once the page has been seen. */
export function arm() {
  if (state.armed) return;
  state.armed = true;
  sessionStorage.setItem('vie.armed', '1');
  state.lastMoveAt = Date.now();
  emit();
}

let started = false;
let lastSent = null;
const listeners = new Set();
export const onChange = (cb) => { listeners.add(cb); return () => listeners.delete(cb); };
const emit = () => listeners.forEach((cb) => cb(state));

// ---------- motion ----------
let lastPeak = 0;
function onMotion(e) {
  const a = e.accelerationIncludingGravity;
  if (!a || a.x == null) return;
  state.motion = 'granted';
  state.armed = true;
  const mag = Math.hypot(a.x, a.y, a.z);
  const dev = Math.abs(mag - 9.81);
  state.activity = state.activity * 0.95 + Math.min(dev / 4, 1) * 0.05;
  const now = Date.now();
  if (dev > 1.2) state.lastMoveAt = now;
  if (dev > 2.2 && now - lastPeak > 300) { lastPeak = now; state.steps.push(now); }
  if (mag > 25) state.fallAt = now; // strong impact; confirmed if followed by stillness (see compute)
}

export async function requestMotion() {
  try {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      const r = await DeviceMotionEvent.requestPermission(); // iOS
      if (r !== 'granted') { state.motion = 'denied'; emit(); return; }
    }
    addEventListener('devicemotion', onMotion);
    state.motion = 'granted';
  } catch { state.motion = 'denied'; }
  emit();
}

function onInteraction() {
  if (!state.sim || state.sim === 'walk') state.lastMoveAt = Date.now();
}

// ---------- reaction test ----------
export async function recordReaction(ms) {
  const r = state.reaction;
  r.last = Math.round(ms);
  r.at = Date.now();
  if (!r.baseline) r.baseline = r.last;
  else if (r.last < r.baseline * 1.15) r.baseline = Math.round(r.baseline * 0.8 + r.last * 0.2); // adapts slowly to good results only
  await store.set('vie.baseline', r.baseline);
  state.check = null;
  state.lastMoveAt = Date.now();
  state.fallAt = 0; // he answered: not unconscious
  state.quietUntil = Date.now() + 2 * 60e3; // the test just answered stands for 2 minutes
  if (state.sim === 'fall' || state.sim === 'tired') state.sim = 'rest';
  compute(true);
}

// ---------- simulation (demo controls) ----------
export function simulate(mode) {
  state.sim = mode;
  const now = Date.now();
  if (mode === 'walk') state.lastMoveAt = now;
  if (mode === 'rest') state.lastMoveAt = now;
  if (mode === 'tired') { state.lastMoveAt = now - DEMO.inactiveWarn - 1000; state.reaction.last = Math.round((state.reaction.baseline || 330) * 1.6); }
  if (mode === 'fall') { state.fallAt = now; state.lastMoveAt = now - 5000; state.quietUntil = 0; }
  if (mode === 'tired') state.quietUntil = 0;
  if (!mode) { state.fallAt = 0; state.check = null; }
  compute(true);
}

function simulateBody(dt) {
  const hot = 1; // Namib afternoon
  const moving = state.sim === 'walk' || Date.now() - state.lastMoveAt < 10e3;
  const targetHr = state.sim === 'fall' ? 128 : state.sim === 'tired' ? 112 : moving ? 104 : 82;
  state.hr += (targetHr - state.hr) * 0.15 + (Math.random() - 0.5) * 2;
  const targetT = 37.2 + hot * (moving ? 1.0 : 0.5) + (state.sim === 'tired' ? 0.9 : 0);
  state.temp += (targetT - state.temp) * 0.05;
  state.hydration = Math.max(20, state.hydration - dt / 1000 * (moving ? 0.05 : 0.02));
  if (state.sim === 'walk') { state.steps.push(Date.now()); state.activity = Math.min(1, state.activity + 0.1); }
  else state.activity *= 0.9;
}

export function drink() {
  state.hydration = Math.min(100, state.hydration + 15);
  compute(true);
}

// ---------- scoring ----------
function compute(force = false) {
  const now = Date.now();
  state.steps = state.steps.filter((t) => now - t < 60e3);
  const idle = now - state.lastMoveAt;
  const reasons = [];
  let score = 100;
  const r = state.reaction;
  if (r.last && r.baseline && now - r.at < 30 * 60e3) {
    const ratio = r.last / r.baseline;
    if (ratio > 1.25) { score -= Math.min(40, (ratio - 1) * 60); reasons.push(['reaction', ratio]); }
  }
  if (idle > DEMO.inactiveCrit) { score -= 40; reasons.push(['idleCrit', idle]); }
  else if (idle > DEMO.inactiveWarn) { score -= 20; reasons.push(['idle', idle]); }
  if (state.hr > 120) { score -= 15; reasons.push(['hr', state.hr]); }
  if (state.temp > 38.5) { score -= 20; reasons.push(['temp', state.temp]); }
  if (state.hydration < 50) { score -= 15; reasons.push(['hydration', state.hydration]); }
  const fallen = state.fallAt && now - state.fallAt < 5 * 60e3 && idle > 4000;
  if (fallen) { score = Math.min(score, 15); reasons.push(['fall', 0]); }
  state.score = Math.max(0, Math.round(score));
  state.reasons = reasons;

  // Ask for a check only when signals degrade, and escalate if there is no answer.
  if (state.armed && !state.check && (fallen || (state.score < 60 && now > state.quietUntil))) {
    state.check = { since: now };
    bus.emit('vie:check');
    ui.alert({
      key: 'vie-esc', // one banner for the whole check -> alert -> acknowledged sequence
      level: 'warn', vibrate: true, sound: true,
      title: L('Vérification de vigilance', 'Alertness check'),
      body: L('Vos signaux faiblissent. Touchez pour un test de 5 secondes.', 'Your signals are weakening. Tap for a 5-second test.'),
      action: { href: '#/vie', label: L('Faire le test', 'Take the test') },
    });
  }
  if (state.check && !state.check.escalated && now - state.check.since > DEMO.checkTimeout) {
    state.check.escalated = true;
    escalate(fallen);
  }
  send(force);
  emit();
}

function escalate(fallen) {
  const id = 'vie-' + Date.now();
  shared.set('alerts', id, {
    level: 'danger', from_role: 'explorer',
    title: fallen ? 'Chute probable, pas de réponse / Probable fall, no response' : 'Pas de réponse au test de vigilance / No response to alertness check',
    body: `Score ${state.score}/100. QrX16 appelé automatiquement. / QrX16 called automatically.`,
  });
  shared.set('commands', 'qrx16', { command: 'come', by_role: 'explorer', auto: true });
  escalatedId = id;
  ui.alert({ key: 'vie-esc', level: 'danger', title: L('Star Command prévenu', 'Star Command notified'), body: L('Pas de réponse : le QG est alerté et QrX16 arrive.', 'No response: HQ is alerted and QrX16 is on its way.') });
}

// When Star Command acknowledges our alert, the explorer's banner says so (replaces "Star Command prévenu").
let escalatedId = null;
function watchAck(list) {
  const a = escalatedId && list.find((x) => x.id === escalatedId);
  if (!a || !a.acked_by) return;
  escalatedId = null;
  ui.alert({ key: 'vie-esc', level: 'info', ttl: 15000, title: L('Star Command a pris en compte', 'Star Command acknowledged'), body: L('Le QG suit la situation. QrX16 est en route.', 'HQ is on it. QrX16 is on its way.') });
}

function send(force) {
  const now = Date.now();
  const v = { hr: Math.round(state.hr), temp: Math.round(state.temp * 10) / 10, hydration: Math.round(state.hydration), alertness: state.score, reaction_ms: state.reaction.last, steps_min: state.steps.length, updated: now };
  const changed = !lastSent || Math.abs(lastSent.alertness - v.alertness) >= 3 || Math.abs(lastSent.hr - v.hr) >= 5 || lastSent.temp !== v.temp;
  if (force || changed || now - state.sentAt > 15e3) {
    shared.set('vitals', 'explorer', v);
    lastSent = v;
    state.sentAt = now;
  }
}

export async function startMonitor() {
  if (started) return;
  started = true;
  state.reaction.baseline = (await store.get('vie.baseline')) || null;
  const v = shared.get('vitals', 'explorer');
  if (v) Object.assign(state, { hr: v.hr ?? state.hr, temp: v.temp ?? state.temp, hydration: v.hydration ?? state.hydration });
  shared.on('alerts', watchAck);
  for (const ev of ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart']) addEventListener(ev, onInteraction, { passive: true });
  // Android/desktop browsers deliver motion events without a prompt; iOS needs the button on the Vie page.
  // Others report 'unsupported' until a real motion event arrives (laptops without sensors).
  if (state.motion === 'unknown' && typeof DeviceMotionEvent?.requestPermission !== 'function') {
    state.motion = 'unsupported';
    addEventListener('devicemotion', onMotion);
  }
  let last = Date.now();
  setInterval(() => {
    if (peer.role !== 'explorer') return; // only the explorer's device reports vitals
    const now = Date.now();
    simulateBody(now - last);
    last = now;
    compute();
  }, DEMO.tick);
}
