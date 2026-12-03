// Oasis — TELEVORA 30 s video. Everything is modelled in code.
// Deterministic: window.renderFrame(n) draws frame n at time n / fps. No clock, no Math.random.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const TL = await (await fetch('./timeline.json')).json();
const FPS = TL.fps;
const W = 1920, H = 1080;
const q = new URLSearchParams(location.search);
const SUBS = q.get('subs') !== '0';

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const ease = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = (s) => new THREE.Color(s);
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash(x, z) { let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function shotOf(t) { for (const s of TL.shots) if (t < s.t1) return s; return TL.shots[TL.shots.length - 1]; }

// ---------- world layout ----------
const CAMP = V(-62, 0, 32), PAD = V(22, 0, -14);
const ROUTE = [V(-62, 0, 32), V(-14, 0, 0), V(6, 0, 0), V(22, 0, -14)];
const segLen = ROUTE.slice(1).map((p, i) => p.distanceTo(ROUTE[i]));
const routeLen = segLen.reduce((a, b) => a + b, 0);
function routeAt(s) { // position + direction at arc length s
  s = clamp(s, 0, routeLen - 1e-3);
  for (let i = 0; i < segLen.length; i++) {
    if (s <= segLen[i]) { const k = s / segLen[i]; const p = ROUTE[i].clone().lerp(ROUTE[i + 1], k); const d = ROUTE[i + 1].clone().sub(ROUTE[i]).normalize(); return { p, d }; }
    s -= segLen[i];
  }
}
function distSeg(x, z, a, b) {
  const abx = b.x - a.x, abz = b.z - a.z; const k = clamp(((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz));
  return Math.hypot(x - a.x - abx * k, z - a.z - abz * k);
}
function duneH(x, z) {
  const wx = x + 14 * vnoise(x * 0.012, z * 0.012), wz = z + 14 * vnoise(x * 0.012 + 9, z * 0.012 + 3);
  const r = Math.abs(Math.sin((wx * 0.55 + wz * 0.83) * 0.042 + 2.5 * vnoise(x * 0.006 + 7, z * 0.006)));
  const ridge = Math.pow(1 - r, 1.7);
  const amp = 7 + 13 * vnoise(x * 0.008 + 3, z * 0.008 + 11);
  return ridge * amp + 1.5 * vnoise(x * 0.05, z * 0.05);
}
function groundH(x, z) {
  let d = Infinity;
  for (let i = 0; i < ROUTE.length - 1; i++) d = Math.min(d, distSeg(x, z, ROUTE[i], ROUTE[i + 1]));
  d = Math.min(d, Math.hypot(x - CAMP.x, z - CAMP.z) - 10, Math.hypot(x - PAD.x, z - PAD.z) - 8);
  const m = sstep(5, 30, d);
  return 0.35 * vnoise(x * 0.12, z * 0.12) + m * duneH(x, z);
}

// ---------- renderer ----------
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
stage.prepend(renderer.domElement);

const camera = new THREE.PerspectiveCamera(45, W / H, 0.05, 2000);

// ---------- desert scene ----------
const desert = new THREE.Scene();
const FOG = col('#f3c9a0');
desert.fog = new THREE.Fog(FOG, 60, 420);

const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { uHorizon: { value: col('#f6d2ae') }, uZenith: { value: col('#4f8fd0') }, uSunDir: { value: V(0, 1, 0) }, uSunCol: { value: col('#fff4e0') }, uGlow: { value: 1 } },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform vec3 uHorizon, uZenith, uSunDir, uSunCol; uniform float uGlow; varying vec3 vDir;
    void main(){ vec3 d = normalize(vDir); float h = clamp(d.y, 0., 1.);
      vec3 c = mix(uHorizon, uZenith, pow(h, .55));
      float s = max(dot(d, normalize(uSunDir)), 0.);
      c += uSunCol * (pow(s, 900.) * 12. + pow(s, 24.) * .35 * uGlow + pow(s, 4.) * .12 * uGlow);
      gl_FragColor = vec4(c, 1.); }`,
}));
desert.add(sky);

const hemi = new THREE.HemisphereLight(col('#bcd6ff'), col('#d98a52'), 1.1); desert.add(hemi);
const sun = new THREE.DirectionalLight(col('#fff1dc'), 3.2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 300 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
desert.add(sun, sun.target);

// terrain
{
  const size = 900, seg = 300;
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position; const colors = new Float32Array(pos.count * 3);
  const cLow = col('#b4532a'), cMid = col('#d9773f'), cHigh = col('#f0a868'), cPath = col('#d9a477'), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i); const h = groundH(x, z); pos.setY(i, h);
    const k = clamp(h / 16); tmp.copy(cLow).lerp(cMid, sstep(0, 0.35, k)).lerp(cHigh, sstep(0.45, 1, k));
    const flat = 1 - sstep(0.6, 3, h); tmp.lerp(cPath, flat * 0.55);
    const n = 0.92 + 0.16 * vnoise(x * 0.3, z * 0.3); colors[i * 3] = tmp.r * n; colors[i * 3 + 1] = tmp.g * n; colors[i * 3 + 2] = tmp.b * n;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
  m.receiveShadow = true; desert.add(m);
}
// scattered rocks and dry shrubs (deterministic)
{
  const r = rng(7); const rockG = new THREE.DodecahedronGeometry(1, 0); const rockM = new THREE.MeshStandardMaterial({ color: col('#7a4a32'), flatShading: true, roughness: 1 });
  const shrubM = new THREE.MeshStandardMaterial({ color: col('#6b6a3a'), flatShading: true, roughness: 1 }); const shrubG = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 160; i++) {
    const x = -120 + r() * 200, z = -90 + r() * 160; const big = r();
    const isShrub = r() < 0.35; const m = new THREE.Mesh(isShrub ? shrubG : rockG, isShrub ? shrubM : rockM);
    const s = isShrub ? 0.25 + r() * 0.35 : 0.15 + big * big * 0.9; m.scale.set(s * (0.8 + r() * 0.6), s * (isShrub ? 0.6 : 0.5 + r() * 0.5), s);
    if (Math.abs(z) < 2.2 && x > -20 && x < 10) continue; // keep the walking line clear
    m.position.set(x, groundH(x, z) + s * 0.15, z); m.rotation.set(r() * 3, r() * 3, r() * 3); m.castShadow = true; m.receiveShadow = true; desert.add(m);
  }
}

// ---------- materials ----------
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: col(c), flatShading: true, roughness: 0.8, ...o });
const glow = (c, i = 4) => new THREE.MeshStandardMaterial({ color: col('#000'), emissive: col(c), emissiveIntensity: i });
function shadowAll(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }
function box(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
function cyl(rt, rb, h, mat, seg = 10) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); }

// ---------- the explorer (faces +x) ----------
function makePerson(opts = {}) {
  const shirt = M(opts.shirt || '#e9dcc0'), pants = M(opts.pants || '#8a7350'), skin = M(opts.skin || '#b27a55'), boot = M('#4a3426');
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const legs = [], arms = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(0, 0.92, side * 0.11);
    const thigh = cyl(0.085, 0.07, 0.86, pants, 7); thigh.position.y = -0.43; leg.add(thigh);
    const b = box(0.24, 0.1, 0.12, boot, 0.05, -0.89, 0); leg.add(b);
    body.add(leg); legs.push(leg);
    const arm = new THREE.Group(); arm.position.set(0, 1.47, side * 0.27);
    const a = cyl(0.06, 0.05, 0.62, shirt, 7); a.position.y = -0.31; arm.add(a);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), skin); hand.position.y = -0.64; arm.add(hand);
    body.add(arm); arms.push(arm);
  }
  const torso = box(0.28, 0.62, 0.46, shirt, 0, 1.22, 0); body.add(torso);
  const belt = box(0.3, 0.07, 0.48, M('#5a4030'), 0, 0.94, 0); body.add(belt);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), skin); head.position.set(0.02, 1.71, 0); body.add(head);
  if (opts.hat !== false) {
    const hatM = M('#d8c49a'); const brim = cyl(0.3, 0.3, 0.025, hatM, 14); brim.position.set(0.02, 1.8, 0); body.add(brim);
    const crown = cyl(0.13, 0.15, 0.14, hatM, 10); crown.position.set(0.02, 1.88, 0); body.add(crown);
    const band = cyl(0.152, 0.152, 0.03, M('#7b4a2a'), 10); band.position.set(0.02, 1.83, 0); body.add(band);
    const scarf = box(0.3, 0.08, 0.5, M('#2f7f8f'), 0, 1.53, 0); body.add(scarf);
  }
  if (opts.pack !== false) {
    const pack = box(0.36, 0.7, 0.44, M('#c8462c'), -0.33, 1.18, 0); body.add(pack);
    const roll = cyl(0.11, 0.11, 0.5, M('#3b6f8f'), 8); roll.rotation.x = Math.PI / 2; roll.position.set(-0.34, 1.6, 0); body.add(roll);
    const pocket = box(0.06, 0.25, 0.3, M('#a83a24'), -0.53, 1.05, 0); body.add(pocket);
    const bottle = cyl(0.05, 0.05, 0.22, M('#9fb8c6', { metalness: 0.5, roughness: 0.3 }), 8); bottle.position.set(-0.36, 1.0, 0.27); body.add(bottle);
  }
  shadowAll(g);
  return { g, body, legs, arms, head };
}
function posePerson(P, { phase = 0, amp = 0, sway = 0, sit = 0, phoneArm = 0, bob = 0, drop = 0.42 }) {
  const sw = Math.sin(phase) * amp;
  P.legs[0].rotation.z = lerp(sw, 1.45, sit); P.legs[1].rotation.z = lerp(-sw, 1.35, sit);
  P.legs[0].rotation.x = 0; P.legs[1].rotation.x = 0;
  P.arms[0].rotation.z = lerp(-sw * 0.8, 0.35, sit); P.arms[0].rotation.x = -0.08;
  P.arms[1].rotation.z = lerp(lerp(sw * 0.8, 0.35, sit), 1.25, phoneArm); P.arms[1].rotation.x = lerp(0.08, -0.35, phoneArm);
  P.body.position.y = Math.abs(Math.cos(phase)) * 0.04 * amp / 0.5 * bob - sit * drop;
  P.body.rotation.z = -0.06 * amp - sit * 0.12; // lean forward when walking
  P.body.rotation.x = sway;
}

const explorer = makePerson(); desert.add(explorer.g);

// phone (screen faces local +z)
const phoneCanvas = document.createElement('canvas'); phoneCanvas.width = 540; phoneCanvas.height = 1080;
const phoneTex = new THREE.CanvasTexture(phoneCanvas); phoneTex.colorSpace = THREE.SRGBColorSpace; phoneTex.anisotropy = 8;
const phone = new THREE.Group();
phone.scale.setScalar(1.25); phone.add(box(0.095, 0.19, 0.012, M('#1d2228', { metalness: 0.6, roughness: 0.35 })));
{ const s = new THREE.Mesh(new THREE.PlaneGeometry(0.086, 0.172), new THREE.MeshBasicMaterial({ map: phoneTex, toneMapped: false })); s.position.z = 0.0065; phone.add(s); }
desert.add(phone);

// ---------- QrX16, the 4x4 robot mule (faces +x) ----------
function makeQrx() {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const white = M('#e8e4dc', { roughness: 0.55 }), orange = M('#ff7a2f', { roughness: 0.5 }), dark = M('#2a2d33'), rubber = M('#1b1b1d', { roughness: 1 });
  body.add(box(2.3, 0.5, 1.3, white, 0, 0.85, 0));
  body.add(box(2.36, 0.12, 1.36, orange, 0, 0.62, 0));
  body.add(box(0.6, 0.45, 1.1, dark, 0.75, 1.3, 0)); // sensor head
  body.add(box(0.05, 0.12, 0.9, glow('#5ef0ff', 6), 1.06, 1.36, 0)); // face light bar
  const seat = box(0.75, 0.16, 0.9, M('#3b3f46'), -0.35, 1.18, 0); body.add(seat);
  body.add(box(0.12, 0.5, 0.9, M('#3b3f46'), -0.75, 1.42, 0));
  const rack = box(0.5, 0.06, 1.2, dark, -0.95, 1.12, 0); body.add(rack);
  const mast = cyl(0.03, 0.03, 0.9, dark, 6); mast.position.set(0.6, 1.95, 0.4); body.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), glow('#ffb020', 5)); beacon.position.set(0.6, 2.42, 0.4); body.add(beacon);
  for (const s of [-1, 1]) { const hl = box(0.04, 0.1, 0.18, glow('#fff6d8', 5), 1.16, 0.88, s * 0.45); body.add(hl); }
  // side label
  const lc = document.createElement('canvas'); lc.width = 512; lc.height = 128; const x = lc.getContext('2d');
  x.fillStyle = '#e8e4dc'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#1d2228'; x.font = 'bold 92px Segoe UI, Arial'; x.textBaseline = 'middle'; x.fillText('QrX16', 30, 68);
  x.fillStyle = '#ff7a2f'; x.fillRect(360, 30, 120, 70);
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.6 })); p.position.set(-0.1, 0.87, s * 0.656); if (s < 0) p.rotation.y = Math.PI; body.add(p); }
  const wheels = [];
  for (const wx of [-0.75, 0.75]) for (const wz of [-0.72, 0.72]) {
    const w = new THREE.Group(); w.position.set(wx, 0.42, wz);
    const tire = cyl(0.42, 0.42, 0.34, rubber, 14); tire.rotation.x = Math.PI / 2; w.add(tire);
    const hub = cyl(0.2, 0.2, 0.36, orange, 6); hub.rotation.x = Math.PI / 2; w.add(hub);
    g.add(w); wheels.push(w);
  }
  shadowAll(g);
  return { g, body, wheels, beacon, seatLocal: V(-0.35, 1.26, 0) };
}
const qrx = makeQrx(); desert.add(qrx.g);

// ---------- CH2019, the small sensor robot ----------
function makeCh() {
  const g = new THREE.Group();
  const b = cyl(0.32, 0.36, 0.3, M('#f2efe8', { roughness: 0.5 }), 14); b.position.y = 0.3; g.add(b);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#2f6fa0', { roughness: 0.3, metalness: 0.3 })); dome.position.y = 0.45; g.add(dome);
  const ring = cyl(0.37, 0.37, 0.05, glow('#5ef0ff', 5), 16); ring.position.y = 0.36; g.add(ring);
  const ant = new THREE.Group(); ant.position.y = 0.72; const a = box(0.36, 0.04, 0.04, M('#2a2d33')); ant.add(a); const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), glow('#ff4a3a', 6)); tip.position.x = 0.18; ant.add(tip); g.add(ant);
  for (let i = 0; i < 3; i++) { const w = cyl(0.1, 0.1, 0.08, M('#1b1b1d'), 10); w.rotation.x = Math.PI / 2; const a2 = i / 3 * Math.PI * 2; w.position.set(Math.cos(a2) * 0.25, 0.1, Math.sin(a2) * 0.25); g.add(w); }
  shadowAll(g); g.scale.setScalar(1.4);
  return { g, ant };
}
const ch = makeCh(); desert.add(ch.g);

// ---------- camp ----------
const antennaTop = V(0, 0, 0);
let antennaLight;
{
  const g = new THREE.Group(); g.position.copy(CAMP); g.position.y = groundH(CAMP.x, CAMP.z);
  const tentM = M('#f1e4c8'), tentM2 = M('#e07a3e');
  const t1 = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.6, 4), tentM); t1.position.set(-4, 1.3, 3); t1.rotation.y = 0.5; g.add(t1);
  const t2 = new THREE.Mesh(new THREE.ConeGeometry(2.0, 2.1, 4), tentM2); t2.position.set(3.5, 1.05, 7); t2.rotation.y = 0.2; g.add(t2);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#e9e6df', { roughness: 0.6 })); dome.position.set(5, 0, -3); g.add(dome);
  for (let i = 0; i < 4; i++) { const p = box(1.6, 0.06, 1.0, M('#1f3a66', { metalness: 0.4, roughness: 0.3 }), -2 + i * 1.8, 1.2, -7); p.rotation.z = 0.5; g.add(p); const leg = cyl(0.04, 0.04, 1.2, M('#888'), 5); leg.position.set(-2 + i * 1.8, 0.6, -7); g.add(leg); }
  const mast = cyl(0.08, 0.14, 9, M('#c9c9c9', { metalness: 0.6 }), 6); mast.position.set(-7, 4.5, -4); g.add(mast);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 6, 0, Math.PI * 2, 0, Math.PI / 3), M('#f0f0f0')); dish.position.set(-7, 7.5, -4); dish.rotation.z = -1.0; g.add(dish);
  antennaLight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), glow('#ff3b30', 8)); antennaLight.position.set(-7, 9.1, -4); g.add(antennaLight);
  antennaTop.set(CAMP.x - 7, g.position.y + 9.1, CAMP.z - 4);
  for (let i = 0; i < 5; i++) g.add(box(0.7, 0.5, 0.5, M('#8a6a3e'), 1 + i * 0.75, 0.25, 2 + (i % 2) * 0.6));
  const flag = box(0.03, 3, 0.03, M('#ddd'), 8, 1.5, 3); g.add(flag); g.add(box(0.02, 0.6, 0.9, M('#2f7f8f'), 8, 2.7, 3.45));
  shadowAll(g); desert.add(g);
}

// ---------- helicopter pad + helicopter ----------
const padLights = [];
{
  const g = new THREE.Group(); g.position.set(PAD.x, groundH(PAD.x, PAD.z) + 0.02, PAD.z);
  const base = cyl(7, 7.2, 0.18, M('#5d5a57', { roughness: 0.9 }), 32); base.position.y = 0.09; g.add(base);
  const ring = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.1, 40), new THREE.MeshStandardMaterial({ color: col('#ffd36e'), roughness: 0.6 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.19; g.add(ring);
  const white = new THREE.MeshStandardMaterial({ color: col('#f5f5f5'), roughness: 0.6 });
  for (const s of [-1, 1]) { const b = box(0.7, 0.02, 4.2, white, s * 1.3, 0.19, 0); g.add(b); }
  g.add(box(2.0, 0.02, 0.7, white, 0, 0.19, 0));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), glow('#ffb020', 5)); l.position.set(Math.cos(a) * 7.2, 0.25, Math.sin(a) * 7.2); g.add(l); padLights.push(l); }
  g.traverse((m) => { if (m.isMesh) m.receiveShadow = true; });
  desert.add(g);
}
function makeHeli() {
  const g = new THREE.Group();
  const red = M('#d8342c', { roughness: 0.4, metalness: 0.2 }), white = M('#f4f1ea', { roughness: 0.4 }), dark = M('#24262b');
  const bodyM = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), red); bodyM.scale.set(1.7, 1.0, 1.0); bodyM.position.y = 1.7; g.add(bodyM);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.0, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: col('#1b3a55'), roughness: 0.1, metalness: 0.6 })); glass.rotation.z = -Math.PI / 2; glass.position.set(1.5, 1.85, 0); glass.scale.set(1, 1.0, 1.0); g.add(glass);
  const stripe = box(3.6, 0.3, 2.85, white, -0.2, 1.4, 0); g.add(stripe);
  const boom = cyl(0.22, 0.12, 5, red, 8); boom.rotation.z = Math.PI / 2; boom.position.set(-4.2, 2.0, 0); g.add(boom);
  const fin = box(0.8, 1.3, 0.12, red, -6.5, 2.6, 0); g.add(fin);
  const tr = new THREE.Group(); tr.position.set(-6.6, 2.7, 0.15); tr.add(box(0.12, 1.3, 0.04, dark)); g.add(tr);
  for (const s of [-1, 1]) { const sk = box(3.6, 0.1, 0.1, dark, 0.2, 0.08, s * 1.05); g.add(sk); for (const x of [-0.8, 1.0]) { const st = box(0.08, 0.6, 0.08, dark, x, 0.4, s * 0.95); g.add(st); } }
  const mastH = cyl(0.12, 0.12, 0.5, dark, 8); mastH.position.y = 3.0; g.add(mastH);
  const rotor = new THREE.Group(); rotor.position.y = 3.28;
  for (let i = 0; i < 4; i++) { const b = box(5.2, 0.05, 0.28, dark, 2.6, 0, 0); const arm = new THREE.Group(); arm.rotation.y = i * Math.PI / 2; arm.add(b); rotor.add(arm); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(5.3, 40), new THREE.MeshBasicMaterial({ color: col('#222'), transparent: true, opacity: 0.12, depthWrite: false })); disc.rotation.x = -Math.PI / 2; rotor.add(disc);
  g.add(rotor);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow('#ff2020', 10)); strobe.position.set(-6.5, 3.3, 0); g.add(strobe);
  shadowAll(g); disc.castShadow = false;
  return { g, rotor, tr, strobe };
}
const heli = makeHeli(); desert.add(heli.g);

// dust (deterministic particles around the pad)
const dustN = 260; const dustSeed = []; { const r = rng(42); for (let i = 0; i < dustN; i++) dustSeed.push([r(), r(), r(), r()]); }
const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dustN * 3), 3));
const dustTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: dustTex, color: col('#e8b88a'), size: 2.4, transparent: true, opacity: 0, depthWrite: false }));
desert.add(dust);

// ---------- peer-to-peer pulses ----------
const pulseMat = () => new THREE.MeshBasicMaterial({ color: col('#5ef0ff'), transparent: true, opacity: 0.95, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });
const links = [];
function makeLink(lift, color = '#5ef0ff') {
  const l = { lift, mesh: null, ball: new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: col('#ffffff'), toneMapped: false })), mat: pulseMat() };
  l.mat.color = col(color); l.ball.material.color = col(color).multiplyScalar(3);
  desert.add(l.ball); links.push(l); return l;
}
function setLink(l, a, b, k, width) {
  const mid = a.clone().lerp(b, 0.5); mid.y += l.lift;
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  if (l.mesh) { l.mesh.geometry.dispose(); desert.remove(l.mesh); l.mesh = null; }
  const kk = clamp(k);
  if (kk > 0.001) {
    const pts = []; const N = 40; for (let i = 0; i <= N; i++) pts.push(curve.getPoint(i / N * kk));
    l.mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, width, 6, false), l.mat); desert.add(l.mesh);
  }
  l.ball.visible = kk > 0.001 && kk < 0.999; l.ball.position.copy(curve.getPoint(kk)); l.ball.scale.setScalar(width / 0.5 * 3.2);
}
const L1 = makeLink(6), L2 = makeLink(16), L3 = makeLink(8), L4 = makeLink(90, '#ffd36e');
const rings = [];
function makeRing(color = '#5ef0ff') { const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color: col(color).multiplyScalar(2), transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; desert.add(m); rings.push(m); return m; }
const R0 = makeRing('#ff5a4e'), R1 = makeRing(), R2 = makeRing(), R3 = makeRing();
function setRing(r, p, k, maxR) { r.visible = k > 0 && k < 1; r.position.copy(p); r.position.y += 0.15; r.scale.setScalar(0.3 + k * maxR); r.material.opacity = 1 - k; }

// ---------- Star Command room ----------
const hq = new THREE.Scene(); hq.background = col('#05080f'); hq.fog = new THREE.Fog(col('#05080f'), 6, 18);
const hqCanvas = document.createElement('canvas'); hqCanvas.width = 1600; hqCanvas.height = 900;
const hqTex = new THREE.CanvasTexture(hqCanvas); hqTex.colorSpace = THREE.SRGBColorSpace; hqTex.anisotropy = 8;
const sideCanvas = document.createElement('canvas'); sideCanvas.width = 600; sideCanvas.height = 900;
const sideTex = new THREE.CanvasTexture(sideCanvas); sideTex.colorSpace = THREE.SRGBColorSpace;
let operator;
{
  hq.add(new THREE.AmbientLight(col('#30405a'), 0.6));
  const key = new THREE.PointLight(col('#5ef0ff'), 18, 9, 1.6); key.position.set(0, 2.2, 1.2); hq.add(key);
  const warm = new THREE.PointLight(col('#ff7a2f'), 6, 8, 1.8); warm.position.set(-3, 2.5, 3); hq.add(warm);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), M('#0d1420', { roughness: 0.35, metalness: 0.4 })); floor.rotation.x = -Math.PI / 2; hq.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), M('#0a1019')); wall.position.set(0, 5, -0.6); hq.add(wall);
  for (let i = -3; i <= 3; i++) { const s = box(0.04, 4, 0.04, glow('#1d6f8a', 2), i * 2.6, 2.5, -0.5); hq.add(s); }
  hq.add(box(16, 0.05, 0.05, glow('#1d6f8a', 2), 0, 4.6, -0.5));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.25), new THREE.MeshBasicMaterial({ map: hqTex, toneMapped: false })); screen.position.set(0, 1.95, -0.45); hq.add(screen);
  hq.add(box(4.2, 2.4, 0.08, M('#1a222e'), 0, 1.95, -0.52));
  for (const s of [-1, 1]) {
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.95), new THREE.MeshBasicMaterial({ map: sideTex, toneMapped: false, color: col(s < 0 ? '#bfefff' : '#ffffff') }));
    sc.position.set(s * 2.95, 1.85, -0.2); sc.rotation.y = -s * 0.45; hq.add(sc);
    const fr = box(1.4, 2.05, 0.06, M('#1a222e'), s * 2.97, 1.85, -0.24); fr.rotation.y = -s * 0.45; hq.add(fr);
  }
  const desk = box(5.5, 0.12, 1.1, M('#1c2533', { roughness: 0.4, metalness: 0.5 }), 0, 0.85, 1.3); hq.add(desk);
  hq.add(box(5.5, 0.04, 0.04, glow('#5ef0ff', 3), 0, 0.92, 1.86));
  hq.add(box(5.3, 0.8, 0.9, M('#121a26'), 0, 0.42, 1.25));
  for (let i = -2; i <= 2; i++) { const kb = box(0.5, 0.03, 0.2, glow(i === 0 ? '#ffb020' : '#2a6a8a', 1.5), i * 0.95, 0.93, 1.45); hq.add(kb); }
  operator = makePerson({ hat: false, pack: false, shirt: '#24364d', pants: '#1b2533', skin: '#9a6a4a' });
  operator.g.position.set(0.55, 0, 2.35); operator.g.rotation.y = Math.PI / 2; operator.g.scale.setScalar(1.0); hq.add(operator.g);
  posePerson(operator, { sit: 0 });
  const chairBack = box(0.1, 0.9, 0.6, M('#2a3240'), 0.55, 0.95, 2.62); hq.add(chairBack);
}

// ---------- 2D screens ----------
function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function drawPhone(t) {
  const x = phoneCanvas.getContext('2d'); const w = 540, h = 1080;
  x.fillStyle = '#0f1a24'; x.fillRect(0, 0, w, h);
  // top bar
  x.fillStyle = '#16283a'; x.fillRect(0, 0, w, 120);
  x.fillStyle = '#ffd36e'; x.beginPath(); x.arc(54, 62, 22, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold 44px Segoe UI'; x.textBaseline = 'middle'; x.fillText('Oasis', 92, 62);
  rr(x, 300, 36, 210, 52, 26); x.fillStyle = '#4a1d1a'; x.fill(); x.strokeStyle = '#ff5a4e'; x.lineWidth = 3; x.stroke();
  x.fillStyle = '#ffd2cc'; x.font = 'bold 26px Segoe UI'; x.fillText('Hors réseau', 326, 63);
  x.fillStyle = '#9fc3d6'; x.font = '600 30px Segoe UI'; x.fillText('VIE · vigilance', 36, 172);
  // gauge
  const k = sstep(8.6, 11.2, t); const v = Math.round(lerp(92, 38, k)); const react = Math.round(lerp(280, 910, k)); const hr = Math.round(lerp(96, 131, k));
  const c = v > 70 ? '#4ee08a' : v > 50 ? '#ffb020' : '#ff4a3a';
  const cx = w / 2, cy = 400, R = 160;
  x.lineCap = 'round'; x.lineWidth = 34; x.strokeStyle = '#1f3346'; x.beginPath(); x.arc(cx, cy, R, Math.PI * 0.75, Math.PI * 2.25); x.stroke();
  x.strokeStyle = c; x.beginPath(); x.arc(cx, cy, R, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * v / 100)); x.stroke();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 120px Segoe UI'; x.fillText(String(v), cx, cy - 6);
  x.font = '600 32px Segoe UI'; x.fillStyle = '#9fc3d6'; x.fillText('vigilance / 100', cx, cy + 78);
  // stats
  const stat = (label, val, y, bad) => { rr(x, 30, y, w - 60, 100, 18); x.fillStyle = '#16283a'; x.fill(); x.textAlign = 'left'; x.fillStyle = '#9fc3d6'; x.font = '600 28px Segoe UI'; x.fillText(label, 56, y + 50); x.textAlign = 'right'; x.fillStyle = bad ? '#ff8a7e' : '#fff'; x.font = 'bold 44px Segoe UI'; x.fillText(val, w - 56, y + 52); };
  stat('Temps de réaction', react + ' ms', 620, react > 600);
  stat('Pouls', hr + ' bpm', 736, hr > 120);
  stat('Température', '47 °C', 852, true);
  x.textAlign = 'left';
  // alert banner
  if (t > 10.4) {
    const on = (Math.floor((t - 10.4) * 4) % 2 === 0) || t > 12.2;
    rr(x, 20, 150, w - 40, 170, 22); x.fillStyle = on ? '#c62a20' : '#7a1a14'; x.fill();
    x.fillStyle = '#fff'; x.font = 'bold 40px Segoe UI'; x.fillText('⚠ ALERTE', 50, 205);
    x.font = '600 30px Segoe UI'; x.fillText('Réactions ralenties', 50, 252);
    x.fillStyle = '#ffd2cc'; x.font = '26px Segoe UI'; x.fillText(t > 12.2 ? 'Envoyé en pair-à-pair ✓' : 'Envoi à Star Command…', 50, 292);
  }
  x.fillStyle = '#5ef0ff'; x.font = '600 24px Segoe UI'; x.textAlign = 'center';
  x.fillText('Pairs : QrX16 · CH2019 · Star Command', w / 2, 1010); x.textAlign = 'left';
  phoneTex.needsUpdate = true;
}
function mapXY(p) { return [800 + (p.x + 20) * 9.5, 470 + (p.z - 8) * 9.5]; } // world -> HQ map pixels
function drawHQ(t, tl) {
  const x = hqCanvas.getContext('2d'); const w = 1600, h = 900;
  x.fillStyle = '#071521'; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(94,240,255,0.08)'; x.lineWidth = 1; for (let i = 0; i < w; i += 50) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 0; j < h; j += 50) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
  // dune contour lines
  x.strokeStyle = 'rgba(255,170,100,0.22)'; x.lineWidth = 2;
  for (let k = 0; k < 9; k++) { x.beginPath(); for (let i = 0; i <= 64; i++) { const px = i / 64 * w; const py = 80 + k * 95 + Math.sin(i * 0.25 + k) * 26 + Math.sin(i * 0.09 + k * 2) * 30; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
  // route
  x.setLineDash([14, 12]); x.strokeStyle = 'rgba(255,211,110,0.7)'; x.lineWidth = 4; x.beginPath(); ROUTE.forEach((p, i) => { const [a, b] = mapXY(p); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke(); x.setLineDash([]);
  const label = (txt, px, py, c) => { x.fillStyle = c; x.font = 'bold 30px Segoe UI'; x.fillText(txt, px + 22, py - 18); };
  const [cx0, cy0] = mapXY(CAMP); x.fillStyle = '#5ef0ff'; x.fillRect(cx0 - 14, cy0 - 14, 28, 28); label('Camp', cx0, cy0, '#bff8ff');
  const [px0, py0] = mapXY(PAD); x.strokeStyle = '#ffd36e'; x.lineWidth = 5; x.beginPath(); x.arc(px0, py0, 20, 0, 7); x.stroke(); x.fillStyle = '#ffd36e'; x.font = 'bold 26px Segoe UI'; x.textAlign = 'center'; x.fillText('H', px0, py0 + 1); x.textAlign = 'left'; label('Hélisurface', px0, py0, '#ffe7a8');
  const [ex, ey] = mapXY(tl.ePos); const pulse = (t * 2) % 1;
  x.strokeStyle = `rgba(255,74,58,${1 - pulse})`; x.lineWidth = 5; x.beginPath(); x.arc(ex, ey, 16 + pulse * 60, 0, 7); x.stroke();
  x.fillStyle = '#ff4a3a'; x.beginPath(); x.arc(ex, ey, 16, 0, 7); x.fill(); label('Explorateur', ex, ey, '#ffd2cc');
  const sent = t > 19.55; const qp = sent ? tl.rPos.clone().lerp(tl.ePos, sstep(19.6, 21, t) * 0.6) : tl.rPos;
  const [qx, qy] = mapXY(qp); x.fillStyle = '#4ee08a'; x.beginPath(); x.arc(qx, qy, 13, 0, 7); x.fill(); x.fillStyle = '#c9ffd9'; x.font = 'bold 26px Segoe UI'; x.fillText('QrX16', qx - 40, qy + 46);
  // header + alert panel
  x.fillStyle = 'rgba(7,21,33,0.92)'; x.fillRect(0, 0, w, 86); x.fillStyle = '#8fe9ff'; x.font = 'bold 40px Segoe UI'; x.textBaseline = 'middle'; x.fillText('STAR COMMAND', 34, 44);
  x.fillStyle = '#4ee08a'; x.font = '600 28px Segoe UI'; x.fillText('● 3 pairs connectés · sans serveur', 380, 45); x.fillStyle = '#9fc3d6'; x.textAlign = 'right'; x.fillText('Mission « Seul dans le Namib » · J+37', w - 30, 45); x.textAlign = 'left';
  const ap = sstep(17.5, 17.9, t);
  x.globalAlpha = ap; rr(x, 1010, 120, 560, 330, 22); x.fillStyle = '#3a0f0c'; x.fill(); x.strokeStyle = '#ff5a4e'; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#ff8a7e'; x.font = 'bold 40px Segoe UI'; x.fillText('⚠ ALERTE EXPLORATEUR', 1040, 172);
  x.fillStyle = '#fff'; x.font = '600 30px Segoe UI'; x.fillText('Vigilance 38/100 · réaction 910 ms', 1040, 226); x.fillText('47 °C · arrêté depuis 4 min', 1040, 270);
  x.fillStyle = '#ffb8b0'; x.font = '26px Segoe UI'; x.fillText('reçu via QrX16 → CH2019 → camp', 1040, 314);
  // button
  const hover = sstep(18.7, 19.3, t); const pressed = t > 19.4 && t < 19.6;
  rr(x, 1040, 350 + (pressed ? 4 : 0), 500, 78, 39); x.fillStyle = sent ? '#1f8a4c' : (hover > 0.5 ? '#ff7a2f' : '#d2551d'); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold 34px Segoe UI'; x.textAlign = 'center'; x.fillText(sent ? '✓ QrX16 en route' : 'Envoyer QrX16', 1290, 390 + (pressed ? 4 : 0)); x.textAlign = 'left';
  x.globalAlpha = 1;
  // cursor
  const cxp = lerp(700, 1300, ease(sstep(18.2, 19.25, t))), cyp = lerp(700, 400, ease(sstep(18.2, 19.25, t)));
  x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.beginPath(); x.moveTo(cxp, cyp); x.lineTo(cxp, cyp + 46); x.lineTo(cxp + 12, cyp + 35); x.lineTo(cxp + 22, cyp + 56); x.lineTo(cxp + 30, cyp + 52); x.lineTo(cxp + 20, cyp + 32); x.lineTo(cxp + 36, cyp + 32); x.closePath(); x.fill(); x.stroke();
  if (pressed || (t > 19.4 && t < 19.9)) { const k2 = sstep(19.4, 19.9, t); x.strokeStyle = `rgba(255,255,255,${1 - k2})`; x.lineWidth = 4; x.beginPath(); x.arc(cxp, cyp, 10 + k2 * 50, 0, 7); x.stroke(); }
  hqTex.needsUpdate = true;
  // side screens: vitals chart
  const s = sideCanvas.getContext('2d'); s.fillStyle = '#071521'; s.fillRect(0, 0, 600, 900);
  s.fillStyle = '#8fe9ff'; s.font = 'bold 38px Segoe UI'; s.textBaseline = 'middle'; s.fillText('Vigilance', 30, 50);
  s.strokeStyle = '#ff5a4e'; s.lineWidth = 6; s.beginPath(); for (let i = 0; i <= 50; i++) { const v = i < 30 ? 90 - i * 0.2 + Math.sin(i) * 2 : 84 - (i - 30) * 2.4 + Math.sin(i) * 2; const py = 120 + (100 - v) * 6; i ? s.lineTo(30 + i * 10.8, py) : s.moveTo(30, py); } s.stroke();
  s.fillStyle = '#8fe9ff'; s.fillText('Pouls', 30, 590); s.strokeStyle = '#4ee08a'; s.lineWidth = 4; s.beginPath(); for (let i = 0; i <= 100; i++) { const py = 720 + Math.sin(i * 0.9 + t * 9) * (i % 12 < 2 ? 70 : 8); i ? s.lineTo(30 + i * 5.4, py) : s.moveTo(30, py); } s.stroke();
  sideTex.needsUpdate = true;
}

// ---------- post-processing ----------
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
const renderPass = new RenderPass(desert, camera); composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.5, 1.05); composer.addPass(bloom);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uHeat: { value: 0 }, uSat: { value: 1 }, uVig: { value: 0.35 }, uRed: { value: 0 }, uFade: { value: 0 }, uBright: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uHeat, uSat, uVig, uRed, uFade, uBright; varying vec2 vUv;
    void main(){ vec2 uv = vUv; float w = uHeat * 0.0035 * (1.2 - uv.y);
      uv.x += sin(uv.y * 70. + uTime * 9.) * w + sin(uv.y * 23. - uTime * 5.) * w * .6; uv.y += cos(uv.x * 40. + uTime * 7.) * w * .4;
      vec3 c = texture2D(tDiffuse, uv).rgb; float l = dot(c, vec3(.2126, .7152, .0722));
      c = mix(vec3(l), c, uSat); c *= uBright;
      c = mix(c, vec3(l) * vec3(1.25, 1.12, 1.0) + .12, uHeat * .35);
      vec2 d = vUv - .5; float r = dot(d, d);
      c *= 1. - uVig * r * 1.8;
      c = mix(c, c * vec3(1.3, .3, .25) + vec3(.35, .02, 0.) * r, uRed * smoothstep(.04, .3, r));
      c *= 1. - uFade; gl_FragColor = vec4(c, 1.); }`,
});
composer.addPass(grade); composer.addPass(new OutputPass());

// ---------- the story, as functions of t ----------
const DT = 1 / FPS; const NF = Math.round(TL.duration * FPS) + 1;
const speedAt = (t) => t < 4 ? 1.4 : t < 8 ? lerp(1.4, 0.45, (t - 4) / 4) : t < 9.2 ? lerp(0.45, 0, (t - 8) / 1.2) : 0;
const S = new Float32Array(NF); for (let i = 1; i < NF; i++) S[i] = S[i - 1] + speedAt((i - 0.5) * DT) * DT;
const sOf = (t) => { const f = clamp(t * FPS, 0, NF - 1); const i = Math.floor(f); return lerp(S[i], S[Math.min(i + 1, NF - 1)], f - i); };
const E0 = segLen[0] + 0; // explorer starts at (-14, 0, 0)
const eStop = E0 + S[NF - 1];
const DRIVE0 = 23.4, DRIVE1 = 27.6;
function robotS(t) {
  if (t < 21) return E0 + sOf(t) - 16;
  if (t < 22.3) return lerp(eStop - 16, eStop - 1.9, ease((t - 21) / 1.3));
  if (t < DRIVE0) return eStop - 1.9;
  return lerp(eStop - 1.9, routeLen - 10.5, ease((t - DRIVE0) / (DRIVE1 - DRIVE0)));
}
function placeOnGround(obj, p, d, lift = 0) { obj.position.set(p.x, groundH(p.x, p.z) + lift, p.z); obj.rotation.set(0, Math.atan2(-d.z, d.x), 0); }

function sceneState(t) {
  const sE = E0 + sOf(t); const e = routeAt(sE);
  const sR = robotS(t); const r = routeAt(sR);
  return { ePos: e.p, eDir: e.d, rPos: r.p, rDir: r.d, sE, sR };
}

const ov = Object.fromEntries([...document.querySelectorAll('#ov > *')].map((el) => [el.id, el]));
const subEl = ov.sub;
function show(el, a, extra = '') { el.style.opacity = String(clamp(a)); if (extra) el.style.transform = extra; }
function label(el, worldPos, a) {
  const p = worldPos.clone().project(camera); const vis = p.z < 1 && a > 0.01;
  el.style.opacity = vis ? String(clamp(a)) : '0'; el.style.left = ((p.x + 1) / 2 * W) + 'px'; el.style.top = ((1 - p.y) / 2 * H - 20) + 'px';
}
const fade = (t, a, b, f = 0.35) => sstep(a, a + f, t) * (1 - sstep(b - f, b, t));

// keep reusable vectors
const tmpV = V(0, 0, 0), handLocal = V(0, 0, 0);

function update(t) {
  const shot = shotOf(t); const st = sceneState(t);
  // ---- day light: harsh white midday -> warm golden end ----
  const gold = sstep(22, 29, t);
  const sunDir = V(lerp(0.25, -0.55, gold), lerp(0.92, 0.32, gold), lerp(0.3, -0.55, gold)).normalize();
  sun.color.copy(col('#fff6e6')).lerp(col('#ffb36b'), gold); sun.intensity = lerp(3.4, 2.8, gold);
  hemi.intensity = lerp(1.15, 0.75, gold); hemi.color.copy(col('#cfe2ff')).lerp(col('#9fa8d8'), gold);
  sky.material.uniforms.uHorizon.value.copy(col('#f7dcc0')).lerp(col('#ffb27a'), gold);
  sky.material.uniforms.uZenith.value.copy(col('#5f9bd6')).lerp(col('#3a4f8f'), gold);
  sky.material.uniforms.uSunCol.value.copy(col('#fff4e0')).lerp(col('#ffc27a'), gold);
  sky.material.uniforms.uSunDir.value.copy(sunDir);
  desert.fog.color.copy(col('#f3d3b0')).lerp(col('#f2a878'), gold);

  // ---- QrX16 ----
  placeOnGround(qrx.g, st.rPos, st.rDir);
  { const ahead = routeAt(st.sR + 1.0).p, behind = routeAt(st.sR - 1.0).p; const pitch = Math.atan2(groundH(ahead.x, ahead.z) - groundH(behind.x, behind.z), 2); qrx.body.rotation.z = pitch; }
  for (const w of qrx.wheels) w.rotation.z = -st.sR / 0.42;
  qrx.body.position.y = Math.sin(st.sR * 3.1) * 0.02;
  qrx.beacon.material.emissiveIntensity = t > 19.6 ? (Math.floor(t * 4) % 2 ? 9 : 1) : 4;

  // ---- explorer ----
  const sit = sstep(14.2, 15.2, t); const drop = lerp(0.8, 0.42, sstep(22.6, 23.4, t));
  const walkAmp = clamp(speedAt(t) / 1.4) * 0.55;
  const phase = (sOf(t) / 1.35) * Math.PI;
  const swayK = sstep(5.5, 8, t) * (1 - sstep(14.5, 15, t));
  const sway = Math.sin(t * 2.3) * 0.07 * swayK + Math.sin(t * 5.1) * 0.02 * swayK;
  const phoneArm = sstep(8.3, 8.6, t) * (1 - sstep(13.8, 14.4, t));
  posePerson(explorer, { phase, amp: walkAmp, sway, sit, phoneArm, bob: 1, drop });
  if (t < 22.6) placeOnGround(explorer.g, st.ePos, st.eDir);
  else {
    qrx.g.updateMatrixWorld(true);
    const seat = qrx.seatLocal.clone(); qrx.g.localToWorld(seat);
    const k = sstep(22.6, 23.4, t); const ground = V(st.ePos.x, groundH(st.ePos.x, st.ePos.z), st.ePos.z);
    explorer.g.position.copy(ground).lerp(seat.clone().add(V(0, -0.5, 0)), k);
    if (k < 1) explorer.g.position.y += Math.sin(k * Math.PI) * 0.5;
    explorer.g.rotation.set(0, Math.atan2(-st.rDir.z, st.rDir.x), 0);
  }

  // ---- CH2019 circling the camp ----
  { const a = t * 0.45; const p = V(CAMP.x + Math.cos(a) * 9, 0, CAMP.z + Math.sin(a) * 9); placeOnGround(ch.g, p, V(-Math.sin(a), 0, Math.cos(a))); ch.ant.rotation.y = t * 4; }
  antennaLight.material.emissiveIntensity = Math.floor(t * 2) % 2 ? 10 : 2;

  // ---- helicopter ----
  { const k = ease(sstep(22.5, 27.2, t)); const hp = V(PAD.x + (1 - k) * 45, groundH(PAD.x, PAD.z) + 0.2 + (1 - k) * 42 + (t > 28.6 ? 0 : 0), PAD.z - (1 - k) * 40);
    heli.g.position.copy(hp); heli.g.rotation.set(0, Math.atan2(-(PAD.z - (PAD.z - 40)), (PAD.x - (PAD.x + 45))) + 0.0, (1 - k) * 0.12);
    heli.g.visible = t > 21; heli.rotor.rotation.y = t * 38; heli.tr.rotation.z = t * 60; heli.strobe.material.emissiveIntensity = Math.floor(t * 3) % 3 === 0 ? 12 : 0;
    // dust when the heli is low
    const low = sstep(18, 3, hp.y - PAD.y) * heli.g.visible; const arr = dustGeo.attributes.position.array;
    for (let i = 0; i < dustN; i++) { const [a, b, c, d] = dustSeed[i]; const life = (t * (0.3 + d * 0.4) + a) % 1; const ang = b * Math.PI * 2 + life * 0.8; const rad = 2 + life * (8 + c * 8);
      arr[i * 3] = PAD.x + Math.cos(ang) * rad; arr[i * 3 + 1] = PAD.y + 0.3 + life * (1 + c * 2.5); arr[i * 3 + 2] = PAD.z + Math.sin(ang) * rad; }
    dustGeo.attributes.position.needsUpdate = true; dust.material.opacity = 0.55 * low * (1 - sstep(27.2, 28, t));
  }
  padLights.forEach((l, i) => { l.material.emissiveIntensity = (Math.floor(t * 6) % 12) === i ? 12 : 3; });

  // ---- phone (follows the right hand) ----
  explorer.g.updateMatrixWorld(true);
  const showPhone = phoneArm > 0.05;
  phone.visible = showPhone;
  if (showPhone) {
    const arm = explorer.arms[1]; handLocal.set(0, -0.7, 0); arm.localToWorld(handLocal);
    phone.position.copy(handLocal); phone.position.y += 0.1;
    const vib = t > 10.4 && t < 12.4 ? Math.sin(t * 90) * 0.003 : 0; phone.position.y += 0.04 + vib;
    drawPhone(t);
  }

  // ---- P2P links (shot s4) ----
  const phoneP = showPhone ? phone.position.clone() : st.ePos.clone().add(V(0, 1.2, 0));
  const qrxP = st.rPos.clone(); qrxP.y = groundH(qrxP.x, qrxP.z) + 2.45;
  const chP = ch.g.position.clone().add(V(0, 1.1, 0));
  const farP = V(CAMP.x - 120, 40, CAMP.z - 230);
  const inS4 = t >= 12.6 && t < 17.4;
  const k1 = sstep(13.7, 14.4, t), k2 = sstep(14.4, 15.3, t), k3 = sstep(15.3, 15.8, t), k4 = sstep(15.9, 17.0, t);
  setLink(L1, phoneP, qrxP, inS4 ? k1 : 0, 0.16);
  setLink(L2, qrxP, chP, inS4 ? k2 : 0, 0.35);
  setLink(L3, chP, antennaTop, inS4 ? k3 : 0, 0.3);
  setLink(L4, antennaTop, farP, inS4 ? k4 : 0, 0.9);
  setRing(R0, st.ePos, inS4 ? ((t - 13.2) / 1.0) : 0, 8);
  setRing(R1, st.rPos, inS4 ? ((t - 14.3) / 0.9) : 0, 7);
  setRing(R2, ch.g.position, inS4 ? ((t - 15.25) / 0.9) : 0, 9);
  setRing(R3, V(antennaTop.x, groundH(antennaTop.x, antennaTop.z), antennaTop.z), inS4 ? ((t - 15.8) / 1.0) : 0, 14);

  // ---- camera + grading per shot ----
  let pos, look, fov = 45; let heat = 0, sat = 1, red = 0, fadeOut = 0, vig = 0.35;
  const head = st.ePos.clone(); head.y = groundH(head.x, head.z) + 1.4;
  renderPass.scene = desert; bloom.strength = 0.5;
  switch (shot.id) {
    case 's1': { const k = ease(t / 5); pos = head.clone().add(V(lerp(34, 8, k), lerp(16, 2.2, k), lerp(40, 11, k))); look = head.clone().add(V(lerp(-10, -4, k), lerp(4, 0.6, k), 0)); fov = 40; heat = 0.25; fadeOut = 1 - sstep(0, 0.6, t); break; }
    case 's2': { const k = (t - 5) / 3.5; pos = head.clone().add(V(lerp(1.0, 2.0, k), lerp(-0.1, 0.1, k), lerp(4.6, 3.3, k))); look = head.clone().add(V(0.6, -0.2, 0)); fov = 38; heat = sstep(5, 8.3, t) * 1.0; sat = lerp(1, 0.6, sstep(5.5, 8.5, t)); break; }
    case 's3': { const k = ease((t - 8.5) / 4.5); const h2 = st.ePos.clone(); h2.y = groundH(h2.x, h2.z) + 1.72; const to = h2.clone().sub(phone.position);
      to.y = 0; to.normalize(); pos = phone.position.clone().add(to.multiplyScalar(lerp(0.42, 0.3, k))).add(V(0, lerp(0.3, 0.2, k), lerp(-0.12, -0.06, k))); look = phone.position.clone(); fov = 40; heat = 0.5 * (1 - k); sat = lerp(0.7, 1, k);
      red = sstep(10.4, 10.8, t) * (0.6 + 0.4 * Math.sin(t * 12)) * (1 - sstep(12.3, 13, t)); vig = 0.5; break; }
    case 's4': { const k = ease(sstep(13, 14.6, t)); const mid = V(-36, 0, 14);
      const a = phone.visible ? phone.position.clone() : head.clone(); const close = a.clone().add(V(-0.4, 0.5, 0.5));
      const far = mid.clone().add(V(30, 62, 68)); pos = close.lerp(far, k); pos.add(V(-(t - 14.6) * 1.2 * k, 0, 0));
      look = a.clone().lerp(V(-36, 4, 6), k); const lk = sstep(15.6, 17.2, t); look.lerp(V(-60, 18, -10), lk * 0.6); fov = lerp(40, 46, k); heat = 0.1; sat = 0.95; break; }
    case 's5': { const k = ease((t - 17.4) / 3.6); renderPass.scene = hq; pos = V(lerp(-0.6, 0.15, k), lerp(1.9, 1.75, k), lerp(5.6, 3.6, k)); look = V(0.25, 1.8, -0.4); fov = 42; bloom.strength = 0.75; vig = 0.6; drawHQ(t, st); break; }
    case 's6': { const k = (t - 21) / 2.8; const g0 = st.ePos.clone(); g0.y = groundH(g0.x, g0.z);
      pos = g0.clone().add(V(lerp(5.5, 4.2, k), lerp(1.0, 1.6, k), lerp(5.5, 4.6, k))); look = g0.clone().add(V(-2.5 + k * 2, 0.9, 0)); fov = 44; heat = 0.15; break; }
    case 's7': { const k = (t - 23.8) / 2.5; const rp = st.rPos.clone(); rp.y = groundH(rp.x, rp.z); const side = V(st.rDir.z, 0, -st.rDir.x);
      pos = rp.clone().add(side.multiplyScalar(-7.5)).add(st.rDir.clone().multiplyScalar(lerp(-1, 2.5, k))).add(V(0, 2.2, 0)); look = rp.clone().add(st.rDir.clone().multiplyScalar(2.5)).add(V(0, 1.6, 0)); fov = 46; break; }
    default: { const k = ease((t - 26.3) / 3.7); const p0 = PAD.clone(); p0.y = groundH(PAD.x, PAD.z);
      pos = p0.clone().add(V(lerp(-14, -26, k), lerp(4, 17, k), lerp(18, 34, k))); look = p0.clone().add(V(lerp(-6, 6, k), lerp(2, 10, k), lerp(0, -10, k))); fov = 46;
      vig = 0.5; fadeOut = sstep(29.4, 30, t) * 0.0; break; }
  }
  camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look); camera.updateMatrixWorld(true);
  sky.position.copy(camera.position);
  // keep the sun's shadow box around the action
  const focus = renderPass.scene === desert ? look.clone() : V(0, 0, 0);
  sun.target.position.copy(focus); sun.position.copy(focus).add(sunDir.clone().multiplyScalar(120)); sun.target.updateMatrixWorld();
  const wide = shot.id === 's1' || shot.id === 's4' || shot.id === 's8';
  const ext = wide ? 70 : 22; Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext }); sun.shadow.camera.updateProjectionMatrix();
  // phone faces the camera in close-ups
  if (phone.visible) { phone.lookAt(camera.position); phone.rotateZ(Math.sin(t * 1.7) * 0.03); }

  const u = grade.uniforms; u.uTime.value = t; u.uHeat.value = heat; u.uSat.value = sat; u.uRed.value = red; u.uFade.value = fadeOut; u.uVig.value = vig;

  // ---- overlays ----
  show(ov.title1, fade(t, 0.5, 4.7, 0.5), `translateY(${(1 - sstep(0.5, 1.2, t)) * 30}px)`);
  show(ov.nonet, fade(t, 13.35, 17.2, 0.3), `translateX(-50%) scale(${1 + 0.06 * Math.sin(t * 8) * (t < 14.4 ? 1 : 0)})`);
  const s4 = t >= 13 && t < 17.4;
  label(ov['l-exp'], st.ePos.clone().add(V(0, 2.6, 0)), s4 ? fade(t, 14.0, 17.3, 0.3) : 0);
  label(ov['l-qrx'], qrxP.clone().add(V(0, 1.2, 0)), s4 ? fade(t, 14.3, 17.3, 0.3) : 0);
  label(ov['l-ch'], chP.clone().add(V(0, 1.6, 0)), s4 ? fade(t, 15.2, 17.3, 0.3) : 0);
  label(ov['l-camp'], antennaTop.clone().add(V(0, 2.2, 0)), s4 ? fade(t, 15.7, 17.3, 0.3) : 0);
  const lhq = antennaTop.clone().lerp(farP, 0.18); lhq.y += 30; label(ov['l-hq'], lhq, s4 ? fade(t, 16.1, 17.3, 0.3) : 0);
  label(ov['l-heli'], PAD.clone().add(V(0, groundH(PAD.x, PAD.z) + 4, 0)), shot.id === 's7' ? fade(t, 24.2, 26.2, 0.3) : 0);
  show(ov.hqtag, 0);
  const endA = sstep(26.6, 27.4, t);
  show(ov.end, endA, `scale(${lerp(1.06, 1, ease(sstep(26.6, 28, t)))})`);
  let sub = ''; if (SUBS && t < 26.4) for (const v of TL.voice) if (t >= v.t - 0.05 && t < v.t + v.dur + 0.25) sub = v.text;
  if (subEl.textContent !== sub) subEl.textContent = sub; subEl.style.opacity = sub ? '1' : '0';
}

// voice durations (filled by the build script, so subtitles match the audio)
for (const v of TL.voice) v.dur = v.dur || 3.2;
try { const d = await (await fetch('./out/voice-durations.json')).json(); for (const v of TL.voice) if (d[v.file]) v.dur = d[v.file]; } catch { /* draft: default durations */ }

window.renderFrame = (n) => { const t = n / FPS; update(t); composer.render(); return t; };
window.renderTime = (t) => { update(t); composer.render(); return t; };
window.FRAMES = Math.round(TL.duration * FPS);
window.sceneReady = true;
