// Checklist & sorties: recurring protocols checked against the mission specs, and outing preparation. Owner: Asma.
import './style.css';
import { quickWeather, heatRisk } from '../cockpit/wx.js';
import { keepFocus } from './focus.js';
import { icon } from '../../core/icons.js';
import { HERO } from '../../core/art.js';

export const strings = {
  fr: {
    title: 'Checklist & sorties',
    tabOut: 'Sortie', tabTasks: 'Protocoles',
    outing: 'Prochaine sortie', dur: 'Durée', mode: 'Mode', level: 'Difficulté',
    foot: '🚶 À pied', robot: '🤖 Avec QrX16', l1: 'Facile', l2: 'Moyenne', l3: 'Difficile', h: '{n} h', d: '{n} j',
    ready: 'Prêt à partir', notReady: 'Pas encore prêt : {n} point(s)', readyBody: 'Tout est dans le sac et fonctionne.',
    'm.packed': '{item} : pas dans le sac', 'm.ok': '{item} : à vérifier', 'm.charge': '{item} : chargé à {c} % (min. {min} %)',
    wx: 'Météo : {v} (ressenti {t} °C)', 'v.go': 'sortie possible', 'v.caution': 'prudence', 'v.postpone': 'reporter la sortie',
    'cat.water': 'Eau', 'cat.food': 'Nourriture', 'cat.comms': 'Communication', 'cat.tech': 'Technique', 'cat.safety': 'Sécurité', 'cat.health': 'Santé',
    packed: 'Dans le sac', works: 'Fonctionne', charge: 'Charge', auto: 'auto', byPeer: 'vérifié par {who}',
    qtyWater: '{n} L', qtyRations: '{n} ration(s)', carried: 'porté par QrX16',
    notNeeded: 'Non requis pour cette sortie ({n})', unpack: 'Vider le sac (retour au camp)', unpacked: 'Sac vidé.',
    'st.ok': 'À jour', 'st.due': 'À faire', 'st.late': 'En retard', 'st.out-of-spec': 'Hors norme',
    'k.health': 'Santé', 'k.life-support': 'Survie', 'k.maintenance': 'Entretien', 'k.camp': 'Camp',
    every: 'toutes les {n} h', doneAgo: 'fait il y a {t}', never: 'jamais fait', dueIn: 'prochain dans {t}',
    expected: 'Attendu : {min}–{max} {unit}', last: 'Dernière valeur : {v} {unit}', value: 'Valeur mesurée ({unit})',
    confirm: '✓ Confirmer', confirmed: '« {item} » confirmé.', badValue: 'Entrez une valeur numérique.',
    outTitle: 'Hors norme : {item}', outBody: 'Valeur {v} {unit}, attendu {min}–{max} {unit}. Star Command est prévenu.',
    summary: '{late} en retard · {due} à faire · {out} hors norme',
    min: '{n} min', hours: '{n} h', days: '{n} j', hq: 'le QG', peer: 'un pair',
  },
  en: {
    title: 'Checklist & outings',
    tabOut: 'Outing', tabTasks: 'Protocols',
    outing: 'Next outing', dur: 'Duration', mode: 'Mode', level: 'Difficulty',
    foot: '🚶 On foot', robot: '🤖 With QrX16', l1: 'Easy', l2: 'Medium', l3: 'Hard', h: '{n} h', d: '{n} d',
    ready: 'Ready to go', notReady: 'Not ready yet: {n} item(s)', readyBody: 'Everything is packed and working.',
    'm.packed': '{item}: not packed', 'm.ok': '{item}: to check', 'm.charge': '{item}: charged {c} % (min. {min} %)',
    wx: 'Weather: {v} (feels like {t} °C)', 'v.go': 'outing OK', 'v.caution': 'take care', 'v.postpone': 'postpone the outing',
    'cat.water': 'Water', 'cat.food': 'Food', 'cat.comms': 'Comms', 'cat.tech': 'Tech', 'cat.safety': 'Safety', 'cat.health': 'Health',
    packed: 'Packed', works: 'Works', charge: 'Charge', auto: 'auto', byPeer: 'checked by {who}',
    qtyWater: '{n} L', qtyRations: '{n} ration(s)', carried: 'carried by QrX16',
    notNeeded: 'Not needed for this outing ({n})', unpack: 'Empty the bag (back at camp)', unpacked: 'Bag emptied.',
    'st.ok': 'Up to date', 'st.due': 'To do', 'st.late': 'Late', 'st.out-of-spec': 'Out of spec',
    'k.health': 'Health', 'k.life-support': 'Life support', 'k.maintenance': 'Maintenance', 'k.camp': 'Camp',
    every: 'every {n} h', doneAgo: 'done {t} ago', never: 'never done', dueIn: 'next in {t}',
    expected: 'Expected: {min}–{max} {unit}', last: 'Last value: {v} {unit}', value: 'Measured value ({unit})',
    confirm: '✓ Confirm', confirmed: '“{item}” confirmed.', badValue: 'Enter a number.',
    outTitle: 'Out of spec: {item}', outBody: 'Value {v} {unit}, expected {min}–{max} {unit}. Star Command has been told.',
    summary: '{late} late · {due} to do · {out} out of spec',
    min: '{n} min', hours: '{n} h', days: '{n} d', hq: 'HQ', peer: 'a peer',
  },
};

const H = 3600e3;
const DURS = [2, 4, 8, 24, 96];
const CATS = ['water', 'food', 'comms', 'safety', 'health', 'tech'];
const ST = { ok: ['ok', 'check'], due: ['warn', 'clock'], late: ['danger', 'clock'], 'out-of-spec': ['danger', 'alert'] };
const CAT_TILE = { water: ['drop', 'blue'], food: ['bolt', 'sand'], comms: ['radio', 'violet'], safety: ['shield', 'rose'], health: ['heart', 'rose'], tech: ['wrench', 'green'] };
const ORDER = { 'out-of-spec': 0, late: 1, due: 2, ok: 3 };
let tab = 'out';

// Task status from its last confirmation and value.
export function taskStatus(k, now = Date.now()) {
  const r = k.range, v = k.last_value;
  if (r && v != null && (v < r.min || v > r.max)) return 'out-of-spec';
  if (!k.last_done) return 'due';
  const el = (now - k.last_done) / H;
  return el > k.every_h + Math.max(2, k.every_h * 0.25) ? 'late' : el >= k.every_h ? 'due' : 'ok';
}

const needed = (it, o) => ({ always: true, long: o.hours >= 4, multi: o.hours > 24, robot: o.mode === 'qrx16', hard: o.level >= 2 || o.hours > 24 })[it.need || 'always'];

export function mount(root, ctx) {
  const { t, esc, shared, lang, peer } = ctx;
  const nf = (n, d = 1) => new Intl.NumberFormat(lang, { maximumFractionDigits: d }).format(n);
  const label = (x) => (lang === 'en' ? x.label_en : x.label_fr) || x.id;
  const span = (ms) => (ms < H ? t('min', { n: Math.max(1, Math.round(ms / 60e3)) }) : ms < 48 * H ? t('hours', { n: Math.round(ms / H) }) : t('days', { n: Math.round(ms / 24 / H) }));
  const outing = () => ({ hours: 8, mode: 'foot', level: 1, ...(shared.get('outing', 'next') || {}) });
  let alive = true, battery = null, risk = null;
  if (['out', 'tasks'].includes(ctx.params?.get('tab'))) tab = ctx.params.get('tab');

  root.innerHTML = `<header class="cl-hero">${HERO}<div class="cl-hero-text"><h1>${t('title')}</h1>
    <div class="cluster checklist-tabs" role="group" aria-label="${t('title')}">
      <button type="button" class="btn" data-tab="out">${icon('bag')} ${t('tabOut')}</button>
      <button type="button" class="btn" data-tab="tasks">${icon('list')} ${t('tabTasks')} <span class="badge" data-count></span></button>
    </div></div></header>
    <div data-body class="cl-body"></div>`;
  const body = root.querySelector('[data-body]');

  // ---------- Outing ----------
  const charge = (it) => (it.auto === 'qrx16' ? shared.get('robots', 'qrx16')?.battery ?? it.charge : it.charge);
  const missing = (it) => {
    if (!it.packed) return t('m.packed', { item: label(it) });
    const c = charge(it);
    if (it.min != null && (c ?? 0) < it.min) return t('m.charge', { item: label(it), c: nf(c ?? 0, 0), min: it.min });
    if (!it.ok) return t('m.ok', { item: label(it) });
    return null;
  };
  const who = (it) => {
    if (!it._by || it._by === peer.id || (it._at || 0) <= 1) return '';
    const p = peer.peers().find((x) => x.id === it._by);
    return t('byPeer', { who: p?.role === 'hq' ? t('hq') : p?.name ? esc(p.name) : t('peer') });
  };
  const qty = (it, o) => {
    if (it.id === 'water') return t('qtyWater', { n: o.hours <= 24 ? Math.ceil(o.hours) + 2 : Math.ceil(o.hours / 24) * 10 + 2 }) + (o.mode === 'qrx16' ? ' · ' + t('carried') : '');
    if (it.id === 'rations') return t('qtyRations', { n: Math.ceil(o.hours / 8) });
    return '';
  };

  function itemRow(it, o) {
    const c = charge(it), m = missing(it), q = qty(it, o), by = who(it);
    const pressed = (b) => `aria-pressed="${b}"`;
    return `<li class="checklist-item ${m ? 'is-missing' : 'is-ready'}" data-id="${esc(it.id)}">
      <div class="checklist-name"><span class="checklist-st ${m ? 'is-missing' : 'is-ok'}">${icon(m ? 'alert' : 'check', { size: 18 })}</span> <b>${esc(label(it))}</b>
        ${q ? `<span class="small">${esc(q)}</span>` : ''}${by ? ` <span class="badge badge-info">${icon('satellite', { size: 14 })} ${by}</span>` : ''}</div>
      <div class="cluster checklist-ctl">
        <button type="button" class="btn btn-sm checklist-toggle" data-f="packed" ${pressed(!!it.packed)}>${icon('bag', { size: 16 })} ${t('packed')}</button>
        <button type="button" class="btn btn-sm checklist-toggle" data-f="ok" ${pressed(!!it.ok)}>${icon('bolt', { size: 16 })} ${t('works')}</button>
        ${it.min != null ? `<label class="checklist-charge"><span class="small">${t('charge')}${it.auto ? ` <span class="badge">${t('auto')}</span>` : ''}</span>
          <input type="range" min="0" max="100" step="5" value="${c ?? 0}" data-charge ${it.auto ? 'disabled' : ''} aria-label="${esc(t('charge') + ' ' + label(it))}">
          <span class="badge badge-${(c ?? 0) >= it.min ? 'ok' : 'danger'}">${nf(c ?? 0, 0)} %</span></label>` : ''}
      </div></li>`;
  }

  function renderOut() {
    const o = outing();
    const items = shared.list('checklist').filter((x) => x.cat && x.id !== 'next');
    const req = items.filter((x) => needed(x, o)), other = items.filter((x) => !needed(x, o));
    const miss = req.map(missing).filter(Boolean);
    const seg = (name, vals, cur, txt) => `<div class="checklist-seg" role="group" aria-label="${t(name)}"><span class="small muted">${t(name)}</span>
      <div class="cluster">${vals.map((v) => `<button type="button" class="btn btn-sm" data-o="${name}" data-v="${v}" aria-pressed="${v === cur}">${txt(v)}</button>`).join('')}</div></div>`;
    const wxLine = risk ? `<p><a href="#/cockpit">${icon('thermo', { size: 18 })} ${esc(t('wx', { v: t('v.' + risk.verdict), t: Math.round(risk.feels) }))}</a></p>` : '';
    body.innerHTML = `
      <section class="card card-soft cl-card cl-outing" aria-labelledby="cl-o"><span class="cl-ico">${icon('calendar', { size: 26 })}</span><div class="cl-cbody"><h2 id="cl-o" class="checklist-h2">${t('outing')}</h2>
        <div class="cl-segs">${seg('dur', DURS, o.hours, (v) => (v < 24 ? t('h', { n: v }) : t('d', { n: v / 24 })))}
        ${seg('mode', ['foot', 'qrx16'], o.mode, (v) => t(v === 'foot' ? 'foot' : 'robot'))}
        ${seg('level', [1, 2, 3], o.level, (v) => t('l' + v))}</div></div>
      </section>
      <div class="verdict ${miss.length ? 'verdict-danger' : 'verdict-ok'} checklist-verdict" aria-live="polite">
        <span class="cl-vico">${icon(miss.length ? 'alert' : 'check', { size: 22 })}</span><div class="cl-vbody">
        <p class="checklist-vtitle">${miss.length ? t('notReady', { n: miss.length }) : t('ready')}</p>
        ${miss.length ? `<ul>${miss.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : `<p>${t('readyBody')}</p>`}
        ${wxLine}</div>
      </div>
      ${CATS.map((c) => { const xs = req.filter((x) => x.cat === c); return xs.length ? `<section class="card card-soft cl-card"><span class="cl-ico">${icon(CAT_TILE[c][0], { size: 26 })}</span><div class="cl-cbody"><h2 class="checklist-h2 checklist-cat">${t('cat.' + c)}</h2>
        <ul class="list">${xs.map((x) => itemRow(x, o)).join('')}</ul></div></section>` : ''; }).join('')}
      ${other.length ? `<details class="card"><summary>${t('notNeeded', { n: other.length })}</summary><ul class="list">${other.map((x) => itemRow(x, o)).join('')}</ul></details>` : ''}
      <p class="cl-foot">${icon('bag', { size: 18 })}<button type="button" class="btn btn-sm" data-unpack>${t('unpack')}</button></p>`;
  }

  // ---------- Protocols ----------
  function renderTasks() {
    const now = Date.now();
    const list = shared.list('tasks').map((k) => ({ ...k, st: taskStatus(k, now) })).sort((a, b) => ORDER[a.st] - ORDER[b.st] || a.every_h - b.every_h);
    const n = (s) => list.filter((k) => k.st === s).length;
    body.innerHTML = `<p class="checklist-summary"><b>${t('summary', { late: n('late'), due: n('due'), out: n('out-of-spec') })}</b></p>
      <ul class="list checklist-tasks">${list.map((k) => {
        const [lvl, ico] = ST[k.st], r = k.range;
        const steps = ((lang === 'en' ? k.spec_en : k.spec_fr) || '').split('\n').filter(Boolean);
        const when = k.last_done ? t('doneAgo', { t: span(now - k.last_done) }) + (k.st === 'ok' ? ' · ' + t('dueIn', { t: span(k.last_done + k.every_h * H - now) }) : '') : t('never');
        return `<li><details data-id="${esc(k.id)}"><summary class="checklist-task">
          <span class="badge badge-${lvl}">${icon(ico, { size: 14 })} ${t('st.' + k.st)}</span>
          <span><b>${esc(label(k))}</b><br><span class="small muted">${t('k.' + k.kind)} · ${t('every', { n: k.every_h })} · ${when}</span></span></summary>
          <div class="stack checklist-spec"><ol>${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          ${r ? `<p class="small">${t('expected', { min: nf(r.min), max: nf(r.max), unit: esc(r.unit) })}${k.last_value != null ? ' · ' + t('last', { v: nf(k.last_value), unit: esc(r.unit) }) : ''}</p>
            <label class="stack checklist-val"><span class="small">${t('value', { unit: esc(r.unit) })}</span><input type="text" inputmode="decimal" data-val></label>` : ''}
          <button type="button" class="btn btn-primary" data-confirm>${t('confirm')}</button></div></details></li>`;
      }).join('')}</ul>`;
  }

  function counts() {
    const late = shared.list('tasks').filter((k) => taskStatus(k) !== 'ok').length;
    const el = root.querySelector('[data-count]');
    el.textContent = late || '';
    el.className = 'badge' + (late ? ' badge-danger' : '');
  }

  function render() {
    if (alive) keepFocus(root, draw);
  }
  function draw() {
    // Keep open <details> and focus across re-renders.
    const open = [...body.querySelectorAll('details[open]')].map((d) => d.dataset.id || 'other');
    const typed = {};
    body.querySelectorAll('details[data-id] [data-val]').forEach((i) => { if (i.value) typed[i.closest('details').dataset.id] = i.value; });
    root.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
    tab === 'out' ? renderOut() : renderTasks();
    body.querySelectorAll('details').forEach((d) => { if (open.includes(d.dataset.id || 'other')) d.open = true; });
    for (const [id, v] of Object.entries(typed)) { const i = body.querySelector(`details[data-id="${CSS.escape(id)}"] [data-val]`); if (i) i.value = v; }
    counts();
  }

  // ---------- events (delegated) ----------
  const onClick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; render(); return; }
    if (b.dataset.o) {
      const v = b.dataset.o === 'mode' ? b.dataset.v : Number(b.dataset.v);
      shared.set('outing', 'next', { ...outing(), [b.dataset.o === 'dur' ? 'hours' : b.dataset.o]: v });
      return;
    }
    if (b.dataset.f) {
      const id = b.closest('[data-id]').dataset.id;
      shared.patch('checklist', id, { [b.dataset.f]: b.getAttribute('aria-pressed') !== 'true' });
      return;
    }
    if (b.hasAttribute('data-unpack')) {
      shared.list('checklist').filter((x) => x.packed).forEach((x) => shared.patch('checklist', x.id, { packed: false }));
      ctx.ui.toast(t('unpacked'));
      return;
    }
    if (b.hasAttribute('data-confirm')) {
      const d = b.closest('details'), k = shared.get('tasks', d.dataset.id);
      if (!k) return;
      const patch = { last_done: Date.now() };
      if (k.range) {
        const v = parseFloat(String(d.querySelector('[data-val]').value).replace(',', '.'));
        if (Number.isNaN(v)) { ctx.ui.toast(t('badValue'), 'warn'); d.querySelector('[data-val]').focus(); return; }
        patch.last_value = v;
      }
      patch.status = taskStatus({ ...k, ...patch });
      shared.patch('tasks', k.id, patch);
      if (patch.status === 'out-of-spec') {
        const r = k.range, vars = { item: label(k), v: nf(patch.last_value), min: nf(r.min), max: nf(r.max), unit: r.unit };
        const a = { level: 'warn', title: t('outTitle', vars), body: t('outBody', vars) };
        ctx.ui.alert(a);
        shared.set('alerts', 'task-' + k.id + '-' + patch.last_done, { ...a, from_role: peer.role });
      } else ctx.ui.toast(t('confirmed', { item: label(k) }), 'ok');
    }
  };
  const onChange = (e) => {
    if (!e.target.matches('[data-charge]')) return;
    const id = e.target.closest('[data-id]').dataset.id, it = shared.get('checklist', id), c = Number(e.target.value);
    shared.patch('checklist', id, { charge: c, ok: it?.min != null ? c >= it.min : it?.ok });
  };
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);

  const offs = ['checklist', 'tasks', 'outing', 'robots'].map((c) => shared.on(c, render));
  offs.push(peer.on(render));
  const tick = setInterval(render, 60e3);

  // This phone's own battery, automatically (Chrome/Android; not Safari/Firefox).
  if (peer.role === 'explorer' && navigator.getBattery) {
    navigator.getBattery().then((b) => {
      battery = b;
      const upd = () => {
        const it = shared.get('checklist', 'phone');
        if (!alive || !it) return;
        const c = Math.round(b.level * 100);
        if (Math.abs((it.charge ?? -100) - c) >= 5 || it.ok !== (c >= (it.min ?? 80) || b.charging)) {
          shared.patch('checklist', 'phone', { charge: c, ok: c >= (it.min ?? 80) || b.charging });
        }
      };
      upd();
      b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd);
      battery.upd = upd;
    }).catch(() => {});
  }
  quickWeather(ctx).then((wx) => { risk = heatRisk(wx, shared.get('vitals', 'explorer')); if (tab === 'out') render(); }).catch(() => {});

  render();
  return () => {
    alive = false;
    root.removeEventListener('click', onClick);
    root.removeEventListener('change', onChange);
    offs.forEach((off) => off());
    clearInterval(tick);
    if (battery) { battery.removeEventListener('levelchange', battery.upd); battery.removeEventListener('chargingchange', battery.upd); }
  };
}
