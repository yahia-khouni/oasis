// This device/tab's identity in the P2P room.
// - id: per tab (sessionStorage), so two tabs of the same browser are two peers (demo on one laptop).
// - role: 'explorer' | 'hq' | 'robot', set by the page the tab is on (see router). A tab that has only
//   seen neutral pages (Mission, Traversée) is a 'visitor': it never writes the explorer's data.
// - room: shared by all tabs of the browser (localStorage) or taken from the URL (?room=...).
import { bus } from './bus.js';

function rid(n = 8) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return [...a].map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
}

let id = sessionStorage.getItem('oasis.peer');
if (!id) sessionStorage.setItem('oasis.peer', (id = rid(10)));

let role = sessionStorage.getItem('oasis.role') || 'visitor';

function roomFromHash() {
  const q = location.hash.split('?')[1];
  return q ? new URLSearchParams(q).get('room') : null;
}

let room = roomFromHash() || localStorage.getItem('oasis.room');
if (!room) room = 'NAMIB-' + String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000));
localStorage.setItem('oasis.room', room);

let peers = []; // [{ id, role, name, lastSeen }]
const cbs = new Set();

export const peer = {
  get id() { return id; },
  get role() { return role; },
  get room() { return room; },
  peers: () => peers.slice(),
  on(cb) { cbs.add(cb); return () => cbs.delete(cb); },
};

export function setRole(r) {
  if (r === role) return;
  role = r;
  sessionStorage.setItem('oasis.role', r);
  bus.emit('peer:role', r);
}

export function setRoom(r) {
  if (!r || r === room) return;
  room = r;
  localStorage.setItem('oasis.room', r);
  bus.emit('peer:room', r);
}

export function checkRoomInHash() {
  const r = roomFromHash();
  if (r) setRoom(r);
}

/** Called by the P2P layer whenever the peer list changes. */
export function setPeers(list) {
  peers = list;
  for (const cb of [...cbs]) cb(peers.slice());
  bus.emit('peers:change', peers.slice());
}

export function inviteUrl(route = '#/hq') {
  return location.origin + location.pathname + route + (route.includes('?') ? '&' : '?') + 'room=' + encodeURIComponent(room);
}
