// P2P layer (Débranchez le serveur!). Loaded lazily after the first render.
// - Trystero opens direct WebRTC connections between browsers. Public Nostr relays are only used
//   to find peers (signalling); they never see our data, which is encrypted end-to-end by WebRTC.
// - What travels between peers: `shared` records (outing plan, checklist, alerts, vitals, positions,
//   robots, chat). Each peer keeps its own full copy (IndexedDB); merging is deterministic
//   (latest edit wins), so peers converge whatever the order of messages.
// - Offline (real or simulated Traversée mode): nothing is sent, edits are counted as pending; when the
//   network comes back, peers exchange full snapshots and converge.
import { joinRoom } from 'trystero';
import { bus } from './bus.js';
import { net } from './net.js';
import { peer, setPeers } from './peer.js';
import { receive, snapshot, setTransport, clearPending, pendingCount } from './shared.js';

const APP_ID = 'oasis.cods.nuitdelinfo2026';

let room = null;
let act = null; // { sync, hello }
const infos = new Map(); // trystero peerId -> { id, role, name, lastSeen }

const online = () => net.state() !== 'offline';
const me = (resync = false) => ({ id: peer.id, role: peer.role, resync });

function publishPeers() {
  const connected = room ? Object.keys(room.getPeers()) : [];
  setPeers(connected.map((pid) => infos.get(pid) || { id: pid, role: '?', lastSeen: Date.now() }));
}

function sendSnapshot(target) {
  if (!act || !online()) return;
  act.sync.send({ recs: snapshot() }, target ? { target } : undefined).catch(() => {});
}

function connect() {
  if (room) return;
  room = joinRoom({ appId: APP_ID, identity: 'none' }, peer.room);
  const sync = room.makeAction('sync');
  const hello = room.makeAction('hello');
  act = { sync, hello };

  room.onPeerJoin(({ peerId }) => {
    infos.set(peerId, { id: peerId, role: '?', lastSeen: Date.now() });
    hello.send(me(), { target: peerId }).catch(() => {});
    sendSnapshot(peerId);
    if (pendingCount()) clearPending(); // our offline edits are now delivered
    publishPeers();
  });
  room.onPeerLeave(({ peerId }) => { infos.delete(peerId); publishPeers(); });

  hello.onMessage((data, { peerId }) => {
    if (!data || typeof data !== 'object') return;
    infos.set(peerId, { id: String(data.id || peerId), role: ['explorer', 'hq', 'robot'].includes(data.role) ? data.role : '?', lastSeen: Date.now() });
    if (data.resync) sendSnapshot(peerId);
    publishPeers();
  });

  sync.onMessage((data, { peerId }) => {
    if (!online()) return; // simulated offline: we "don't hear" peers; resync on reconnection
    const i = infos.get(peerId);
    if (i) i.lastSeen = Date.now();
    if (data && Array.isArray(data.recs)) receive(data.recs);
  });

  room.onError?.((e) => console.warn('[p2p]', e.code, e.message));
  publishPeers();
}

function disconnect() {
  if (!room) return;
  const r = room;
  room = null;
  act = null;
  infos.clear();
  r.leave().catch(() => {});
  publishPeers();
}

export function startP2P() {
  setTransport({
    send(recs) {
      if (!act || !online() || !Object.keys(room.getPeers()).length) return false;
      act.sync.send({ recs }).catch(() => {});
      return true;
    },
  });
  connect();

  // Back online (real or end of simulation): send our snapshot and ask peers for theirs.
  net.on((s) => {
    if (s === 'offline') return;
    if (!room) connect();
    if (act && Object.keys(room.getPeers()).length) {
      sendSnapshot();
      act.hello.send(me(true)).catch(() => {});
      clearPending();
    }
  });
  bus.on('peer:role', () => act?.hello.send(me()).catch(() => {}));
  bus.on('peer:room', () => { disconnect(); connect(); });
  addEventListener('pagehide', () => room?.leave());
}
