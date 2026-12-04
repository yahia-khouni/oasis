import './extra.css';
// Cockpit rich mode only: hand-made SVG map (no tiles) and the 4-day temperature chart.
import { CAMP, localIso } from './wx.js';

const W = 360, H = 260, PAD = 28;
const ICON = { camp: '⛺', heli: '🚁', water: '💧', poi: '📍', route: '•' };
const HZ = { snake: '🐍', storm: '🌪️', heat: '🌡️', terrain: '⛰️' };

export function map({ me, waypoints, hazards, robots }, { t, esc }) {
  const near = (p) => p && Math.abs(p.lat - CAMP.lat) < 0.3 && Math.abs(p.lon - CAMP.lon) < 0.3;
  const pts = [me, ...waypoints, ...robots, ...hazards].filter(near);
  const k = Math.cos(CAMP.lat * Math.PI / 180);
  const xs = pts.map((p) => p.lon * k), ys = pts.map((p) => -p.lat);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const min = 0.02; // ~2 km minimum span
  if (x1 - x0 < min) { const c = (x0 + x1) / 2; x0 = c - min / 2; x1 = c + min / 2; }
  if (y1 - y0 < min) { const c = (y0 + y1) / 2; y0 = c - min / 2; y1 = c + min / 2; }
  const s = Math.min((W - 2 * PAD) / (x1 - x0), (H - 2 * PAD) / (y1 - y0));
  const ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * s) / 2;
  const P = (p) => [+(ox + (p.lon * k - x0) * s).toFixed(1), +(oy + (-p.lat - y0) * s).toFixed(1)];

  // Decorative dunes (deterministic waves).
  let dunes = '';
  for (let i = 0; i < 6; i++) {
    const y = 30 + i * 42, a = 10 + (i % 3) * 5;
    dunes += `<path class="cockpit-dune" d="M0 ${y} Q ${60 + i * 7} ${y - a} 120 ${y} T 240 ${y} T 360 ${y} V ${y + 18} H 0 Z"/>`;
  }
  const route = waypoints.filter((w) => w.kind !== 'heli').sort((a, b) => (a.order ?? 99) - (b.order ?? 99)).map(P);
  const camp = waypoints.find((w) => w.kind === 'camp') || CAMP;
  const heli = waypoints.find((w) => w.kind === 'heli');
  const label = (x, y, txt, cls = '', dy = 16) => `<text class="cockpit-lbl ${cls}" x="${x}" y="${y + dy}" text-anchor="middle">${esc(txt)}</text>`;
  const mark = (p, ico, txt, cls, dy) => { const [x, y] = P(p); return `<g class="${cls || ''}"><text x="${x}" y="${y + 6}" text-anchor="middle" class="cockpit-ico">${ico}</text>${txt ? label(x, y, txt, '', dy) : ''}</g>`; };

  // Scale bar: 1 km.
  const kmPx = s / 111.32;
  const [cx, cy] = P(camp), [mx, my] = near(me) ? P(me) : [cx, cy];
  const desc = waypoints.map((w) => w.name).filter(Boolean).join(', ');
  return `<svg class="cockpit-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('pos'))}: ${esc(desc)}">
    <rect width="${W}" height="${H}" class="cockpit-sand"/>${dunes}
    ${route.length > 1 ? `<polyline class="cockpit-route" points="${route.map((p) => p.join(',')).join(' ')}"/>` : ''}
    ${heli ? `<line class="cockpit-evac" x1="${cx}" y1="${cy}" x2="${P(heli).join('" y2="')}"/>` : ''}
    ${near(me) ? `<line class="cockpit-home" x1="${mx}" y1="${my}" x2="${cx}" y2="${cy}"/>` : ''}
    ${waypoints.filter(near).map((w) => mark(w, ICON[w.kind] || '📍', w.name || t(w.kind))).join('')}
    ${hazards.filter(near).map((z) => { const [x, y] = P(z); return `<circle class="cockpit-hz cockpit-hz-${esc(z.level)}" cx="${x}" cy="${y}" r="${z.kind === 'storm' ? 40 : 16}"/>${mark(z, HZ[z.kind] || '⚠️', '')}`; }).join('')}
    ${robots.filter(near).map((r) => mark(r, '🤖', r.id.toUpperCase(), 'cockpit-robot', r.id === 'ch2019' ? -12 : 28)).join('')}
    ${near(me) ? `<circle class="cockpit-me-halo" cx="${mx}" cy="${my}" r="14"/><circle class="cockpit-me" cx="${mx}" cy="${my}" r="6"/>${label(mx, my + 2, t('me'), 'cockpit-me-lbl')}` : ''}
    <g transform="translate(${W - 24} 26)"><text class="cockpit-lbl" text-anchor="middle" y="-6">N</text><path class="cockpit-north" d="M0 -2 L6 14 L0 10 L-6 14 Z"/></g>
    <g transform="translate(${(W - 12 - kmPx).toFixed(1)} ${H - 12})"><line class="cockpit-scale" x1="0" y1="0" x2="${kmPx.toFixed(1)}" y2="0"/><text class="cockpit-lbl" x="${(kmPx / 2).toFixed(1)}" y="-5" text-anchor="middle">1 km</text></g>
  </svg>`;
}

export function chart(wx, { lang, t, esc }) {
  const hs = wx.hours.filter((h) => h.time >= wx.hours[0].time).slice(0, 96);
  if (hs.length < 2) return '';
  const w = 360, h = 150, l = 30, r = 6, top = 10, bot = 22;
  const ts = hs.map((x) => x.t), lo = Math.floor(Math.min(...ts, 15) / 5) * 5, hi = Math.ceil(Math.max(...ts, 45) / 5) * 5;
  const X = (i) => l + (i / (hs.length - 1)) * (w - l - r);
  const Y = (v) => top + (1 - (v - lo) / (hi - lo)) * (h - top - bot);
  const line = hs.map((x, i) => `${X(i).toFixed(1)},${Y(x.t).toFixed(1)}`).join(' ');
  const band = (from, to, cls) => `<rect class="${cls}" x="${l}" y="${Y(Math.min(to, hi)).toFixed(1)}" width="${w - l - r}" height="${(Y(from) - Y(Math.min(to, hi))).toFixed(1)}"/>`;
  const grid = [lo, (lo + hi) / 2, hi].map((v) => `<text class="cockpit-lbl" x="${l - 4}" y="${Y(v) + 4}" text-anchor="end">${v}°</text><line class="cockpit-grid" x1="${l}" x2="${w - r}" y1="${Y(v)}" y2="${Y(v)}"/>`).join('');
  const days = hs.map((x, i) => [x, i]).filter(([x]) => x.time.endsWith('T12:00')).map(([x, i]) =>
    `<text class="cockpit-lbl" x="${X(i)}" y="${h - 6}" text-anchor="middle">${esc(new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' }).format(new Date(x.time.slice(0, 10) + 'T12:00Z')))}</text>`).join('');
  const nowI = hs.findIndex((x) => x.time >= localIso((wx.now || Date.now()) - 3600e3));
  const storms = hs.map((x, i) => (x.code >= 95 || x.gust >= 55 ? `<text x="${X(i)}" y="${top + 12}" text-anchor="middle" class="cockpit-ico-sm">⛈</text>` : '')).filter(Boolean).filter((_, i) => i % 3 === 0).join('');
  const max = Math.max(...ts), min = Math.min(...ts);
  return `<svg class="cockpit-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(t('fc'))}: ${min}–${max} °C">
    ${hi > 42 ? band(42, hi, 'cockpit-band-danger') : ''}${band(35, 42, 'cockpit-band-warn')}${grid}
    <polyline class="cockpit-temp" points="${line}"/>
    ${nowI >= 0 ? `<line class="cockpit-now" x1="${X(nowI)}" x2="${X(nowI)}" y1="${top}" y2="${h - bot}"/>` : ''}
    ${storms}${days}
  </svg>`;
}
