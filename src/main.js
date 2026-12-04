import './styles/tokens.css';
import './styles/base.css';
import { bus } from './core/bus.js';
import { t } from './core/i18n.js';
import { initUi, ui } from './core/ui.js';
import { initEroom } from './core/eroom.js';
import { initShared, pendingCount } from './core/shared.js';
import { runSeed } from './core/seed.js';
import { net } from './core/net.js';
import { peer } from './core/peer.js';
import { startRouter } from './core/router.js';
import { registerSW } from './core/offline.js';

initUi();
initEroom(document.getElementById('eroom'));
await initShared();
await runSeed();

// Status chips: network, peers, pending edits.
function chips() {
  const s = net.state();
  ui.status('net', (s === 'online' ? '● ' : s === 'degraded' ? '◐ ' : '○ ') + t('net.' + s));
  const n = peer.peers().length;
  const icon = { explorer: '🧭', hq: '🛰️', robot: '🤖' };
  const who = peer.peers().map((p) => icon[p.role] || '👁').sort().join('');
  ui.status('peers', n ? t('peers.n', { n }) + ' ' + who : t('peers.alone'));
  const p = pendingCount();
  ui.status('pending', p ? t('pending', { n: p }) : null);
}
chips();
for (const ev of ['net:change', 'peers:change', 'shared:pending', 'lang:change']) bus.on(ev, chips);

startRouter();
registerSW();

// P2P after the first render, so the page shows immediately even if relays are slow.
setTimeout(() => import('./core/p2p.js').then((m) => m.startP2P()).catch((e) => console.warn('[p2p]', e)), 0);
// Automatic alertness monitoring on the explorer's device (Télé-assistance vie).
setTimeout(() => import('./views/vie/monitor.js').then((m) => m.startMonitor()).catch((e) => console.warn('[vie]', e)), 0);

// Debug handle for tests and demos: open the app with ?debug
if (new URLSearchParams(location.search).has('debug')) {
  import('./core/shared.js').then(({ shared }) => { window.oasis = { shared, peer, net, ui }; });
}
