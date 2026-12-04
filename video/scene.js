// Oasis — TELEVORA 30 s video, v2 "cinematic". Everything is modelled in code.
// Deterministic: window.renderFrame(n) draws frame n at time n / fps (+ motion-blur sub-frames). No clock, no Math.random.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TL = await (await fetch('./timeline.json')).json();
const FPS = TL.fps;
const W = 1920, H = 1080;
const q = new URLSearchParams(location.search);
const SUBS = q.get('subs') !== '0';
const MB = Math.max(1, +(q.get('mb') || 1)); // motion-blur sub-frames per frame
const SHUTTER = 0.5 / FPS; // 180° shutter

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
  const sn = Math.sin((wx * 0.55 + wz * 0.83) * 0.042 + 2.5 * vnoise(x * 0.006 + 7, z * 0.006)), r = Math.min(1, Math.sqrt(sn * sn + 0.01)); // rounded crest
  const ridge = Math.pow(1 - r, 1.7);
  const amp = 7 + 13 * vnoise(x * 0.008 + 3, z * 0.008 + 11);
  return ridge * amp + 1.5 * vnoise(x * 0.05, z * 0.05);
}
// giant Namib dunes far behind the action: sinuous sharp crest, gentle lit windward side facing the action, steep slip face behind
const MEGA = [
  { a: V(-576, 0, 37), b: V(-302, 0, -377), H: 130, sk: 1.27 },
  { a: V(-140, 0, -330), b: V(230, 0, -430), H: 95, sk: 0.9 },
  { a: V(330, 0, -300), b: V(260, 0, 70), H: 85, sk: 1.1 },
  { a: V(160, 0, 390), b: V(-300, 0, 330), H: 75, sk: 1.0 },
];
function megaH(x, z) {
  let h = 0;
  for (const m of MEGA) {
    const abx = m.b.x - m.a.x, abz = m.b.z - m.a.z, L2 = abx * abx + abz * abz, L = Math.sqrt(L2);
    const s = ((x - m.a.x) * abx + (z - m.a.z) * abz) / L2;
    const u = clamp(s * 0.8 + 0.1); if (u <= 0 || u >= 1) continue;
    const Hs = m.H * Math.pow(Math.sin(Math.PI * Math.pow(u, m.sk)), 0.6) * (0.8 + 0.2 * vnoise(s * 6, m.H));
    let d = ((x - m.a.x) * -abz + (z - m.a.z) * abx) / L;
    d -= 0.18 * Hs * Math.sin(s * 9 + m.H) + 6 * vnoise(s * 7, 5);
    const w = d > 0 ? Hs * 2.3 : Hs * 1.5, k = 1 - Math.sqrt(d * d + (0.07 * Hs) ** 2) / w; // slightly rounded crest: no stair-steps on the mesh
    if (k > 0) h = Math.max(h, Hs * Math.pow(k, d > 0 ? 1.45 : 1.1) * (1 - 0.06 * vnoise(x * 0.03, z * 0.03)));
  }
  return h;
}
function groundH(x, z) {
  let d = Infinity;
  for (let i = 0; i < ROUTE.length - 1; i++) d = Math.min(d, distSeg(x, z, ROUTE[i], ROUTE[i + 1]));
  d = Math.min(d, Math.hypot(x - CAMP.x, z - CAMP.z) - 10, Math.hypot(x - PAD.x, z - PAD.z) - 8);
  const m = sstep(5, 30, d);
  const pan = 1 - 0.85 * Math.exp(-(((x + 50) / 85) ** 2 + ((z + 12) / 70) ** 2) * 2.2);
  return 0.35 * vnoise(x * 0.12, z * 0.12) + m * pan * duneH(x, z) + megaH(x, z);
}



// ---------- renderer ----------
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = +(q.get('exp') || 0.62);
stage.prepend(renderer.domElement);
const camera = new THREE.PerspectiveCamera(45, W / H, 0.03, 6000);

// ---------- desert: physical sky, image-based light, haze ----------
const desert = new THREE.Scene();
desert.fog = new THREE.FogExp2(col('#e2bf9c'), 0.0013);
const sky = new Sky(); sky.scale.setScalar(4500); desert.add(sky);
const SU = sky.material.uniforms; SU.turbidity.value = 2.4; SU.rayleigh.value = 1.8; SU.mieCoefficient.value = 0.004; SU.mieDirectionalG.value = 0.84;
const envScene = new THREE.Scene(); { const s2 = new Sky(); s2.material = sky.material; s2.scale.setScalar(4500); envScene.add(s2);
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(3000, 32), new THREE.MeshBasicMaterial({ color: col('#b86a3c') })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -2; envScene.add(gnd); }
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null, envKey = -1;
function updateEnv(gold) { const k = Math.round(gold * 16); if (k === envKey) return; envKey = k; if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envScene, 0, 0.5, 5000); desert.environment = envRT.texture; }
desert.environmentIntensity = 0.55;
// drifting cumulus layer: procedural, lit from the sun side, fading out towards the horizon
const cloudMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uSun: { value: V(0, 1, 0) }, uT: { value: 0 }, uLit: { value: new THREE.Color(1.25, 1.08, 0.92) }, uShade: { value: new THREE.Color(0.46, 0.5, 0.62) }, uGain: { value: +(q.get('cg') || 1) } },
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform vec3 uSun, uLit, uShade; uniform float uT, uGain; varying vec3 vW;
    float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1., 0.)), f.x), mix(hh(i + vec2(0., 1.)), hh(i + vec2(1., 1.)), f.x), f.y); }
    float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * n2(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
    void main(){
      vec2 p = vW.xz * .0021 + vec2(uT * .012, uT * .004);
      float big = fbm(p * .35 + 3.1);
      float n = fbm(p + big * .8);
      float cov = smoothstep(.5, .74, n * .7 + big * .45);
      float m = fbm(p + normalize(uSun.xz + 1e-4) * .05 + big * .8);
      float lit = clamp(.6 + (n - m) * 6., 0., 1.);
      float dist = length(vW.xz - cameraPosition.xz);
      gl_FragColor = vec4(mix(uShade, uLit, lit) * uGain, cov * (1. - smoothstep(1300., 2050., dist)) * .95);
    }` });
const clouds = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), cloudMat); clouds.rotation.x = Math.PI / 2; clouds.position.y = 300; clouds.renderOrder = -1;
if (q.get('clouds') !== '0') desert.add(clouds);
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
  uniforms: { uSun: { value: V(0, 1, 0) }, uZen: { value: new THREE.Color(0.05, 0.22, 0.72) }, uHor: { value: new THREE.Color(1.15, 0.92, 0.7) }, uSunC: { value: new THREE.Color(1.6, 1.0, 0.55) }, uK: { value: +(q.get('sk') || 1) } },
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w * 0.99999; }',
  fragmentShader: `uniform vec3 uSun, uZen, uHor, uSunC; uniform float uK; varying vec3 vW;
    void main(){ vec3 d = normalize(vW - cameraPosition); float h = max(d.y, 0.);
      float sa = clamp(dot(normalize(d.xz + 1e-4), normalize(uSun.xz + 1e-4)) * .5 + .5, 0., 1.); vec3 hor = mix(vec3(.78, .9, 1.12), uHor, pow(sa, 2.5));
      vec3 c = mix(hor, uZen, pow(smoothstep(0., .4, h), .6));
      float sd = max(dot(d, normalize(uSun)), 0.);
      c = mix(c, hor * 1.1, pow(sd, 3.) * .5 * (1. - smoothstep(0., .5, h)));
      c += uSunC * (pow(sd, 10.) * .5 + pow(sd, 90.) * 1.2 + smoothstep(.9995, .99985, sd) * 30.);
      gl_FragColor = vec4(c * uK, 1.); }` });
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2100, 48, 24), skyMat); skyDome.renderOrder = -2; skyDome.frustumCulled = false;
if (q.get('sky') !== 'phys') { desert.add(skyDome); sky.visible = false; }

const hemi = new THREE.HemisphereLight(col('#cfe0ff'), col('#c9774a'), 0.35); desert.add(hemi);
const sun = new THREE.DirectionalLight(col('#fff1dc'), 3.4);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 400 });
sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
desert.add(sun, sun.target);

// ---------- sand textures (procedural, tileable): wind ripples normal map + grain ----------
function sandTextures() {
  const N = 1024; const h = new Float32Array(N * N);
  const hp = (x, y, p) => hash(((x % p) + p) % p, ((y % p) + p) % p);
  const tn = (u, v, p) => { const x = u, y = v, xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const a = hp(xi, yi, p), b = hp(xi + 1, yi, p), c = hp(xi, yi + 1, p), d = hp(xi + 1, yi + 1, p); const uu = xf * xf * (3 - 2 * xf), vv = yf * yf * (3 - 2 * yf); return a + (b - a) * uu + (c - a) * vv + (a - b - c + d) * uu * vv; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    const warp = tn(u * 6, v * 6, 6) - 0.5, warp2 = tn(u * 14 + 3, v * 14, 14) - 0.5;
    const ph = Math.PI * 2 * (u * 18 + v * 4) + 3.2 * warp + 1.2 * warp2;
    let r = 0.5 + 0.5 * Math.sin(ph); r = Math.pow(r, 2.2);
    h[y * N + x] = r * 0.9 + 0.22 * tn(u * 64, v * 64, 64) + 0.06 * hash(x, y);
  }
  const nc = document.createElement('canvas'); nc.width = nc.height = N; const nx = nc.getContext('2d'); const nd = nx.createImageData(N, N);
  const gc = document.createElement('canvas'); gc.width = gc.height = N; const gx = gc.getContext('2d'); const gd = gx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; const l = h[y * N + ((x + N - 1) % N)], r = h[y * N + ((x + 1) % N)], d = h[((y + N - 1) % N) * N + x], u = h[((y + 1) % N) * N + x];
    let ax = (l - r) * 3.2, ay = (d - u) * 3.2, az = 1; const len = Math.hypot(ax, ay, az); ax /= len; ay /= len; az /= len;
    nd.data[i * 4] = (ax * 0.5 + 0.5) * 255; nd.data[i * 4 + 1] = (ay * 0.5 + 0.5) * 255; nd.data[i * 4 + 2] = (az * 0.5 + 0.5) * 255; nd.data[i * 4 + 3] = 255;
    const gr = 0.86 + 0.1 * h[i] + 0.06 * (hash(x * 7, y * 3) - 0.5);
    gd.data[i * 4] = 255 * Math.min(1, gr); gd.data[i * 4 + 1] = 255 * Math.min(1, gr * 0.985); gd.data[i * 4 + 2] = 255 * Math.min(1, gr * 0.97); gd.data[i * 4 + 3] = 255;
  }
  nx.putImageData(nd, 0, 0); gx.putImageData(gd, 0, 0);
  const normal = new THREE.CanvasTexture(nc); const grain = new THREE.CanvasTexture(gc); grain.colorSpace = THREE.SRGBColorSpace;
  for (const t of [normal, grain]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; }
  return { normal, grain };
}
const SAND = sandTextures();

// ---------- terrain: one smooth mesh, dense (25 cm) where the action is, coarse far away ----------
{
  const TC = V(-25, 0, 8), GN = 760; const warp = (u) => 70 * u + 700 * Math.pow(u, 5);
  const n = (GN + 1) * (GN + 1); const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), colors = new Float32Array(n * 3);
  const cDeep = col('#d06a34'), cLow = col('#a9502a'), cMid = col('#d4763f'), cHigh = col('#eda46a'), cPath = col('#d7a27a'), tmp = new THREE.Color();
  let k = 0;
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) {
    const x = TC.x + warp(i / GN * 2 - 1), z = TC.z + warp(j / GN * 2 - 1), y = groundH(x, z);
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; uv[k * 2] = x / 5; uv[k * 2 + 1] = z / 5;
    const hk = clamp(y / 16); tmp.copy(cLow).lerp(cMid, sstep(0, 0.3, hk)).lerp(cHigh, sstep(0.45, 1, hk));
    tmp.lerp(cPath, (1 - sstep(0.5, 3, y)) * 0.45); tmp.lerp(cDeep, sstep(18, 70, y) * 0.75);
    const nn = 0.93 + 0.14 * vnoise(x * 0.15, z * 0.15); colors[k * 3] = tmp.r * nn; colors[k * 3 + 1] = tmp.g * nn; colors[k * 3 + 2] = tmp.b * nn; k++;
  }
  const idx = new Uint32Array(GN * GN * 6); let m = 0;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const a = j * (GN + 1) + i, b = a + 1, c = a + GN + 1, d = c + 1; idx.set([a, c, b, b, c, d], m); m += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(colors, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: SAND.grain, normalMap: SAND.normal, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.93, metalness: 0 });
  if (q.get('sand') !== '0') { // CC0 Poly Haven detail: grains up close, low-frequency colour variation far away
    const tl = new THREE.TextureLoader();
    const det = tl.load('./assets/tex/sand_03/sand_03_nor_gl_2k.jpg'), low = tl.load('./assets/tex/aerial_sand/aerial_sand_Diffuse_2k.jpg');
    for (const tx of [det, low]) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 16; }
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uDet: { value: det }, uLow: { value: low } });
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDet, uLow;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float lowL = dot(texture2D(uLow, vNormalMapUv * 0.333).rgb, vec3(0.333));
          diffuseColor.rgb *= mix(0.88, 1.12, smoothstep(0.2, 0.7, lowL));`)
        .replace('#include <normal_fragment_maps>', `
          vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; mapN.xy *= normalScale;
          float fadeD = 1.0 - smoothstep(10.0, 40.0, length(vViewPosition));
          vec3 dN = texture2D(uDet, vNormalMapUv * 2.5).xyz * 2.0 - 1.0; dN.xy *= 0.9 * fadeD;
          mapN = normalize(vec3(mapN.xy + dN.xy, mapN.z * dN.z));
          normal = normalize(tbn * mapN);`);
    };
  }
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; desert.add(mesh);
}
// CC0 scanned rocks and a dead camel-thorn trunk (Poly Haven), a few, near the camera paths
if (q.get('rocks') !== '0') {
  const gl = new GLTFLoader();
  const load = (id) => gl.loadAsync(`./assets/models/${id}/${id}.gltf`).then((g) => g.scene);
  const [b2, b4, tree] = await Promise.all([load('namaqualand_boulder_02'), load('namaqualand_boulder_04'), load('dead_tree_trunk')]);
  const place = (src, x, z, h, yaw, sink = 0.15, byLen = false) => {
    const o = src.clone(true); const bb = new THREE.Box3().setFromObject(o); const sz = bb.getSize(V(0, 0, 0)); const k = h / (byLen ? Math.max(sz.x, sz.z) : sz.y); o.scale.setScalar(k);
    o.rotation.y = yaw; o.position.set(x, groundH(x, z) - bb.min.y * k - h * sink, z);
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); desert.add(o); return o;
  };
  place(b2, -10.5, -5.5, 1.6, 0.7); place(b4, -2.5, 6.5, 1.1, 2.1); place(b2, 9, 6, 2.2, 4.0); place(b4, 15, -20, 1.4, 1.2);
  place(tree, PAD.x + 10, PAD.z - 6, 4.5, 0.4, 0.05, true); place(tree, -21, -7, 3.8, 2.6, 0.05, true);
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
    m.position.set(x, groundH(x, z) + s * 0.15, z); m.rotation.set(r() * 3, r() * 3, r() * 3); m.castShadow = true; m.receiveShadow = true; if (!isShrub || q.get('veg') === '0') desert.add(m);
  }
}



// ---------- vegetation: CC0 scanned Namaqualand shrubs (Poly Haven) + dry grass tufts made in code ----------
if (q.get('veg') !== '0') {
  const gl = new GLTFLoader(), tl = new THREE.TextureLoader();
  const loadP = async (id) => {
    const sc = (await gl.loadAsync(`./assets/models/${id}/${id}.gltf`)).scene; const am = tl.load(`./assets/models/${id}/textures/${id}_alpha_1k.jpg`); am.flipY = false;
    sc.traverse((o) => { if (o.isMesh) { const mt = o.material; if (mt.transparent) { mt.transparent = false; mt.alphaMap = am; mt.alphaTest = 0.5; mt.depthWrite = true; } mt.side = THREE.DoubleSide; } });
    sc.updateMatrixWorld(true); return sc;
  };
  const [rooibos, searsia] = await Promise.all([loadP('wild_rooibos_bush'), loadP('searsia_lucida')]);
  const clearOf = (x, z, m) => { let d = Infinity; for (let i = 0; i < ROUTE.length - 1; i++) d = Math.min(d, distSeg(x, z, ROUTE[i], ROUTE[i + 1]));
    return d > m && Math.hypot(x - CAMP.x, z - CAMP.z) > 14 && Math.hypot(x - PAD.x, z - PAD.z) > 12; };
  // one InstancedMesh per variant and primitive: hundreds of plants for a handful of draw calls
  const scatter = (sc, list) => sc.children.forEach((v, vi) => {
    const items = list.filter((it) => it.v === vi); if (!items.length) return;
    const inv = v.matrixWorld.clone().invert(); const bb = new THREE.Box3().setFromObject(v); const vh = bb.max.y - bb.min.y;
    v.traverse((o) => { if (!o.isMesh) return;
      const local = inv.clone().multiply(o.matrixWorld);
      const im = new THREE.InstancedMesh(o.geometry, o.material, items.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
      items.forEach((it, i) => { const k = it.h / vh; im.setMatrixAt(i, new THREE.Matrix4().compose(V(it.x, groundH(it.x, it.z) - 0.04, it.z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), it.yaw), V(k, k, k)).multiply(local)); });
      desert.add(im); });
  });
  const r = rng(11), bushes = [
    { v: 0, x: -25, z: -9, h: 1.15, yaw: 0.4 }, { v: 1, x: -31, z: -15, h: 0.9, yaw: 2 }, { v: 2, x: -43, z: 9, h: 0.8, yaw: 1 }, { v: 0, x: -56, z: 5, h: 1.0, yaw: 3 },
    { v: 3, x: -17, z: 4.5, h: 0.55, yaw: 0.2 }, { v: 1, x: -19, z: -4.2, h: 0.7, yaw: 5 }];
  for (let i = 0; i < 90; i++) { const x = -130 + r() * 220, z = -100 + r() * 180, h = 0.5 + r() * r() * 0.9, v = Math.floor(r() * 5), yaw = r() * 6.28; if (clearOf(x, z, 3.5)) bushes.push({ v, x, z, h, yaw }); }
  scatter(rooibos, bushes);
  scatter(searsia, [{ v: 4, x: -33, z: -11, h: 2.1, yaw: 0.5 }, { v: 3, x: -62, z: -18, h: 2.0, yaw: 2.2 }, { v: 5, x: 38, z: 9, h: 1.7, yaw: 4 }, { v: 4, x: -8, z: 14, h: 1.9, yaw: 1.1 }]);
  // dry grass tuft: 34 curved, tapering blades, straw tips over an olive-brown base
  const tuftG = (() => { const P = [], C = [], N = [], r2 = rng(5), c0 = col('#7a6a3c'), c1 = col('#c9ad6a'), c2 = col('#f4e4b4');
    for (let b = 0; b < 64; b++) {
      const a = r2() * Math.PI * 2, lean = 0.15 + r2() * 0.55, hg = 0.55 + r2() * 0.45, w = 0.02 + r2() * 0.014, rad = r2() * 0.09, dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
      const pt = (k) => [dx * (rad + lean * hg * k * k), hg * k * (1 - 0.25 * lean * k), dz * (rad + lean * hg * k * k), w * (1 - k), c0.clone().lerp(c1, Math.min(1, k * 1.4)).lerp(c2, Math.max(0, k - 0.3))];
      for (let sg = 0; sg < 4; sg++) { const A = pt(sg / 4), B = pt((sg + 1) / 4);
        const quad = [[A[0] - px * A[3], A[1], A[2] - pz * A[3], A[4]], [A[0] + px * A[3], A[1], A[2] + pz * A[3], A[4]], [B[0] + px * B[3], B[1], B[2] + pz * B[3], B[4]], [B[0] - px * B[3], B[1], B[2] - pz * B[3], B[4]]];
        for (const i of [0, 1, 2, 0, 2, 3]) { const vv = quad[i]; P.push(vv[0], vv[1], vv[2]); C.push(vv[3].r, vv[3].g, vv[3].b); N.push(dx * 0.4, 0.92, dz * 0.4); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g; })();
  const tufts = [[-8, 1.9, 1.0], [-9.4, 2.7, 0.8], [-12.5, -2.6, 0.6], [-6.8, -3.4, 0.7], [-21, 2.2, 0.6]];
  for (let i = 0; i < 1500; i++) { const x = -140 + r() * 240, z = -110 + r() * 200; if (clearOf(x, z, 1.8)) tufts.push([x, z, 0.3 + r() * r() * 0.7]); }
  const tm = new THREE.InstancedMesh(tuftG, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), tufts.length);
  tufts.forEach(([x, z, k], i) => tm.setMatrixAt(i, new THREE.Matrix4().compose(V(x, groundH(x, z) - 0.02, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i * 2.4), V(k * (0.8 + 0.4 * ((i * 0.37) % 1)), k, k))));
  tm.castShadow = tm.receiveShadow = true; tm.frustumCulled = false; desert.add(tm);
}

// ---------- materials ----------
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: col(c), roughness: 0.7, ...o });
const P = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: col(c), roughness: 0.4, ...o });
const glow = (c, i = 4) => new THREE.MeshStandardMaterial({ color: col('#000'), emissive: col(c), emissiveIntensity: i });
function shadowAll(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }
function box(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
function rbox(w, h, d, r, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat); m.position.set(x, y, z); return m; }
function cyl(rt, rb, h, mat, seg = 24) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); }

// ---------- people (face +x), with knees and elbows ----------
function makePerson(o = {}) {
  const fab = (c) => new THREE.MeshPhysicalMaterial({ color: col(c), roughness: 0.88, sheen: 0.7, sheenRoughness: 0.55, sheenColor: col('#fff3e0') });
  const shirt = fab(o.shirt || '#e6dcc4'), pants = fab(o.pants || '#8b7652'), skin = M(o.skin || '#b07a56', { roughness: 0.55 }), boot = M('#4a3426', { roughness: 0.65 });
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const caps = (r, len, m) => { const s = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), m); s.position.y = -len / 2 - r * 0.3; return s; };
  const legs = [], knees = [], arms = [], elbows = [], hands = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(0, 0.92, side * 0.1); hip.add(caps(0.078, 0.34, pants));
    const knee = new THREE.Group(); knee.position.y = -0.46; hip.add(knee); knee.add(caps(0.064, 0.33, pants));
    knee.add(rbox(0.28, 0.12, 0.13, 0.045, boot, 0.05, -0.43, 0));
    body.add(hip); legs.push(hip); knees.push(knee);
    const sh = new THREE.Group(); sh.position.set(0, 1.44, side * 0.235); sh.add(caps(0.057, 0.2, shirt));
    const el = new THREE.Group(); el.position.y = -0.29; sh.add(el); el.add(caps(0.046, 0.17, skin));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 10), skin); hand.scale.set(0.9, 1.3, 0.75); hand.position.y = -0.29; el.add(hand);
    body.add(sh); arms.push(sh); elbows.push(el); hands.push(hand);
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.3, 8, 20), shirt); torso.scale.set(0.82, 1, 1.28); torso.position.y = 1.2; body.add(torso);
  body.add(rbox(0.25, 0.18, 0.36, 0.07, pants, 0, 0.96, 0));
  body.add(rbox(0.27, 0.05, 0.38, 0.02, M('#4e3626'), 0, 1.04, 0));
  const neck = cyl(0.05, 0.055, 0.12, skin, 14); neck.position.y = 1.56; body.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 28, 20), skin); head.scale.set(1, 1.12, 0.94); head.position.set(0.01, 1.7, 0); body.add(head);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 10), skin); nose.rotation.z = -Math.PI / 2; nose.position.set(0.128, 1.69, 0); body.add(nose);
  if (o.hat !== false) {
    body.add(rbox(0.035, 0.045, 0.21, 0.015, P('#0d0f12', { metalness: 0.9, roughness: 0.08, clearcoat: 1 }), 0.105, 1.725, 0)); // sunglasses
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.045, 10, 24), fab('#2f7f8f')); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.55; body.add(scarf);
    const hatM = fab('#d8c49a'); hatM.side = THREE.DoubleSide;
    const prof = [[0, 0.15], [0.1, 0.145], [0.125, 0.11], [0.13, 0.03], [0.2, 0.01], [0.3, -0.01], [0.305, -0.02], [0.2, 0.0], [0.13, 0.02], [0, 0.03]].map(([a, b]) => new THREE.Vector2(a, b));
    const hat = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), hatM); hat.position.set(0.01, 1.77, 0); body.add(hat);
    const band = cyl(0.132, 0.132, 0.035, M('#6b3f24'), 32); band.position.set(0.01, 1.815, 0); body.add(band);
  }
  if (o.pack !== false) {
    const red = fab('#b8412a'), blue = fab('#35617d');
    body.add(rbox(0.32, 0.62, 0.42, 0.07, red, -0.31, 1.2, 0));
    body.add(rbox(0.3, 0.13, 0.4, 0.05, fab('#93321f'), -0.3, 1.55, 0));
    const roll = cyl(0.1, 0.1, 0.5, blue, 20); roll.rotation.x = Math.PI / 2; roll.position.set(-0.33, 1.66, 0); body.add(roll);
    body.add(rbox(0.06, 0.24, 0.3, 0.02, fab('#9a3522'), -0.5, 1.05, 0));
    const bottle = cyl(0.045, 0.045, 0.22, P('#b8c8d2', { metalness: 0.9, roughness: 0.25 }), 16); bottle.position.set(-0.34, 1.0, 0.25); body.add(bottle);
    for (const s of [-1, 1]) { const st = rbox(0.03, 0.5, 0.055, 0.01, M('#2b2b2b'), 0.135, 1.22, s * 0.11); st.rotation.z = -0.08; body.add(st); }
  }
  shadowAll(g);
  return { g, body, legs, knees, arms, elbows, hands, head };
}
function posePerson(Pp, { phase = 0, amp = 0, sway = 0, sit = 0, phoneArm = 0, drop = 0.42, kneeSit = -1.4, point = 0 }) {
  for (let i = 0; i < 2; i++) {
    const ph = phase + i * Math.PI, s = Math.sin(ph);
    Pp.legs[i].rotation.z = lerp(s * amp, 1.5, sit);
    Pp.knees[i].rotation.z = lerp(-Math.pow(Math.max(0, Math.cos(ph)), 1.5) * amp * 1.7 - 0.06 * amp, kneeSit, sit);
    Pp.arms[i].rotation.z = lerp(-s * amp * 0.85, 0.3, sit); Pp.arms[i].rotation.x = i ? 0.06 : -0.06;
    Pp.elbows[i].rotation.z = lerp(0.2 + 0.25 * amp, 0.5, sit);
  }
  Pp.arms[1].rotation.z = lerp(lerp(Pp.arms[1].rotation.z, 0.6, phoneArm), 1.35, point);
  Pp.elbows[1].rotation.z = lerp(lerp(Pp.elbows[1].rotation.z, 1.45, phoneArm), 0.15, point);
  Pp.arms[1].rotation.x = lerp(0.06, -0.28, phoneArm);
  Pp.body.position.y = Math.abs(Math.cos(phase)) * 0.045 * amp - sit * drop;
  Pp.body.rotation.z = -0.1 * amp - sit * 0.05; Pp.body.rotation.x = sway;
}
const explorer = makePerson(); desert.add(explorer.g);

// ---------- the realistic explorer (rigged CC0 human, dressed in code) ----------
const NEWCHAR = q.get('char') !== 'old';
let hero = null, vWalk = 1.2, sitOff = V(0, 0.5, 0), HM = null;
if (NEWCHAR) {
  HM = await import('./hero.js');
  hero = HM.makeHuman({ shirt: '#e3d5b8', pants: '#8a7451', boot: '#4a3426', belt: '#4e3626', sleeve: 0.47 });
  desert.add(hero.g); explorer.g.visible = false;
  hero.pose({ Idle_Loop: 1 }, { Idle_Loop: 0 }); hero.g.updateMatrixWorld(true);
  { const v = V(0, 0, 0); for (const n of ['spine_03', 'Head', 'neck_01', 'pelvis']) { hero.bone(n).getWorldPosition(v); console.log('bone', n, v.x.toFixed(2), v.y.toFixed(2), v.z.toFixed(2)); } }
  const fab = (c) => new THREE.MeshPhysicalMaterial({ color: col(c), roughness: 0.88, sheen: 0.7, sheenRoughness: 0.55, sheenColor: col('#fff3e0') });
  const bw = (n) => hero.bone(n).getWorldPosition(V(0, 0, 0)); const Hd = bw('Head'), Nk = bw('neck_01'), Sp = bw('spine_03');
  const put = (bone, mesh, p) => { mesh.position.copy(p); mesh.castShadow = mesh.receiveShadow = true; hero.g.add(mesh); hero.bone(bone).attach(mesh); return mesh; };
  const hatM = fab('#d8c49a'); hatM.side = THREE.DoubleSide;
  const prof = [[0, 0.15], [0.1, 0.145], [0.122, 0.11], [0.127, 0.03], [0.17, 0.016], [0.215, 0.004], [0.232, -0.008], [0.234, -0.02], [0.222, -0.024], [0.2, -0.012], [0.16, 0.0], [0.127, 0.012], [0, 0.02]].map(([a, b]) => new THREE.Vector2(a, b));
  (hero.hp ||= []).push(put('Head', new THREE.Mesh(new THREE.LatheGeometry(prof, 48), hatM), Hd.clone().add(V(0.01, 0.105, 0))));
  (hero.hp ||= []).push(put('Head', cyl(0.132, 0.132, 0.035, M('#6b3f24'), 32), Hd.clone().add(V(0.01, 0.15, 0))));
  { let eb = null; hero.man.traverse((o) => { if (o.isMesh && /eye/i.test((o.material && o.material.name) || '')) { const b = new THREE.Box3().setFromObject(o, true); eb = eb ? eb.union(b) : b; } });
    const gM = P('#0b0d10', { metalness: 0.6, roughness: 0.06, clearcoat: 1 }), fM = M('#1a1a1a', { roughness: 0.4, metalness: 0.5 });
    let c, half, fx;
    if (eb) { c = eb.getCenter(V(0, 0, 0)); const sz = eb.getSize(V(0, 0, 0)); half = Math.max(0.028, sz.z / 2 - 0.012); fx = eb.max.x + 0.014; console.log('eyes', c.x.toFixed(3), c.y.toFixed(3), c.z.toFixed(3), 'size', sz.x.toFixed(3), sz.y.toFixed(3), sz.z.toFixed(3), 'head', Hd.x.toFixed(3), Hd.y.toFixed(3)); }
    else { c = Hd.clone().add(V(0.09, 0.07, 0)); half = 0.032; fx = c.x + 0.01; console.log('eyes: not found'); }
    hero.eyeOff = c.clone().sub(Hd);
    for (const sg of [-1, 1]) { const lens = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), gM); lens.scale.set(0.005, 0.021, 0.026); hero.hp.push(put('Head', lens, V(fx, c.y + 0.004, c.z + sg * half)));
      hero.hp.push(put('Head', rbox(0.11, 0.008, 0.006, 0.002, fM), V(fx - 0.055, c.y + 0.012, c.z + sg * (half + 0.03)))); }
    hero.hp.push(put('Head', rbox(0.006, 0.006, Math.max(0.01, 2 * half - 0.045), 0.002, fM), V(fx + 0.002, c.y + 0.01, c.z))); }
  { const sc = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 10, 28), fab('#45484d')); sc.rotation.x = Math.PI / 2; sc.scale.set(1, 1, 1.4); put('neck_01', sc, Nk.clone().add(V(0.005, 0.0, 0))); }
  // trekking backpack: soft padded super-ellipsoids (body, lid, front pocket, side pockets), compression straps, sleeping mat strapped on top
  const softG = (sx, sy, sz, e = 0.3, bulge = 0.08) => { const g = new THREE.SphereGeometry(1, 40, 28), p = g.attributes.position, f = (v) => Math.sign(v) * Math.pow(Math.abs(v), e);
    for (let i = 0; i < p.count; i++) { const x = f(p.getX(i)), y = f(p.getY(i)), z = f(p.getZ(i)), sag = 1 - 0.07 * y; p.setXYZ(i, x * sx * sag * (1 + bulge * (1 - y * y) * (1 - z * z)), y * sy, z * sz * sag); }
    g.computeVertexNormals(); return g; };
  const red = fab('#b23c27'), red2 = fab('#8c2c1c'), grey = fab('#3a3d42'), strapM = M('#202124', { roughness: 0.7 });
  const packAt = (g, m, p) => put('spine_03', new THREE.Mesh(g, m), Sp.clone().add(p));
  packAt(softG(0.14, 0.29, 0.19), red, V(-0.27, -0.08, 0));
  packAt(softG(0.13, 0.06, 0.18, 0.35, 0.15), red2, V(-0.285, 0.235, 0));
  packAt(softG(0.045, 0.15, 0.13, 0.3, 0.2), red2, V(-0.415, -0.15, 0));
  for (const sg of [-1, 1]) packAt(softG(0.07, 0.09, 0.03, 0.35, 0.1), grey, V(-0.27, -0.25, sg * 0.2));
  for (const y of [0.08, -0.33]) { const band = new THREE.TorusGeometry(1, 0.08, 6, 48); band.rotateX(Math.PI / 2); band.scale(0.152, 0.2, 0.2); packAt(band, strapM, V(-0.27, y, 0)); }
  { const roll = cyl(0.072, 0.072, 0.46, fab('#3d6a85'), 24); roll.rotation.x = Math.PI / 2; put('spine_03', roll, Sp.clone().add(V(-0.29, 0.36, 0)));
    for (const z of [-0.15, 0.15]) packAt(new THREE.TorusGeometry(0.075, 0.007, 6, 24), strapM, V(-0.29, 0.36, z)); }
  put('spine_03', cyl(0.038, 0.038, 0.22, P('#b8c8d2', { metalness: 0.9, roughness: 0.25 }), 16), Sp.clone().add(V(-0.27, -0.18, 0.205)));
  for (const z of [-0.1, 0.1]) put('spine_03', rbox(0.03, 0.42, 0.06, 0.012, strapM), Sp.clone().add(V(0.165, -0.02, z)));
  put('spine_03', rbox(0.012, 0.022, 0.21, 0.006, strapM), Sp.clone().add(V(0.182, 0.04, 0)));
  vWalk = HM.clipSpeed(hero, 'Walk_Loop');
  hero.pose({ Sitting_Idle_Loop: 1 }, { Sitting_Idle_Loop: 0 }); hero.g.updateMatrixWorld(true); hero.bone('pelvis').getWorldPosition(sitOff);
  // phone grip: the phone is fixed in the left fist (Idle_Torch_Loop), screen towards his eyes, its bottom 3.5 cm inside the fist
  { hero.pose({ Idle_Torch_Loop: 1 }, { Idle_Torch_Loop: 3.9 }); hero.g.updateMatrixWorld(true);
    const h = bw('hand_l'), el = bw('lowerarm_l'), palm = h.clone().addScaledVector(h.clone().sub(el).normalize(), 0.075); palm.y -= 0.02;
    const n = bw('Head').add(hero.eyeOff).sub(palm).normalize(), u = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), xa = u.clone().cross(n), PS = 0.9, GX = +(q.get('gx') ?? -0.04);
    const m = new THREE.Matrix4().makeBasis(xa.clone().multiplyScalar(PS), u.clone().multiplyScalar(PS), n.clone().multiplyScalar(PS)); m.setPosition(palm.clone().addScaledVector(u, 0.19 * PS / 2 - 0.035).addScaledVector(xa, GX));
    hero.phoneLocal = hero.bone('hand_l').matrixWorld.clone().invert().multiply(m);
    // close-up (s3) grip: the phone sits in front of the fist (the hand holds it from behind), centred on it, the fist behind its lower part
    const P3 = +(q.get('ps') ?? 1.08), D3 = +(q.get('pd') ?? 0.055), U3 = +(q.get('pu') ?? 0.06), X3 = +(q.get('px') ?? 0.0);
    const m3 = new THREE.Matrix4().makeBasis(xa.clone().multiplyScalar(P3), u.clone().multiplyScalar(P3), n.clone().multiplyScalar(P3)); m3.setPosition(palm.clone().addScaledVector(n, D3).addScaledVector(u, 0.19 * P3 / 2 - 0.045 + U3).addScaledVector(xa, X3));
    hero.phoneLocal3 = hero.bone('hand_l').matrixWorld.clone().invert().multiply(m3); }
  { hero.pose({ Idle_Loop: 1 }, { Idle_Loop: 0.6 }); hero.limp = []; // arms hanging along the body, relative to the torso
    for (const nm of ['clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r']) { const b = hero.bone(nm); if (b) hero.limp.push([b, b.quaternion.clone()]); }
    console.log('limp bones', hero.limp.length); }
  // where his body lies after the collapse (Death01 held at 0.95 s), in his own frame: the litter is placed under that
  { hero.pose({ Death01: 1 }, { Death01: 0.95 }); hero.g.updateMatrixWorld(true);
    const hd = bw('Head'), ft = bw('foot_l').add(hero.bone('foot_r') ? bw('foot_r') : bw('foot_l')).multiplyScalar(0.5), pv = bw('pelvis');
    const ax = hd.clone().sub(ft); ax.y = 0; const L = ax.length(); ax.normalize(); const c = hd.clone().add(ft).multiplyScalar(0.5);
    hero.bodyT = new THREE.Matrix4().compose(V(c.x, 0, c.z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(-ax.z, ax.x)), V(1, 1, 1));
    console.log('lying: centre', c.x.toFixed(2), c.z.toFixed(2), 'axis', ax.x.toFixed(2), ax.z.toFixed(2), 'len', L.toFixed(2), 'head y', hd.y.toFixed(2), 'pelvis', pv.x.toFixed(2), pv.y.toFixed(2), pv.z.toFixed(2), 'g', hero.g.position.length().toFixed(2), hero.g.scale.x); }
  console.log('clips', ['Death01', 'Sitting_Enter', 'Sitting_Exit', 'Hit_Chest', 'Crouch_Idle_Loop', 'Fixing_Kneeling'].map((n) => n + '=' + HM.clipDuration(n).toFixed(2)).join(' '));
  console.log('hero ready, walk speed', vWalk.toFixed(2), 'sit pelvis', sitOff.x.toFixed(2), sitOff.y.toFixed(2), sitOff.z.toFixed(2));
}
function poseHero(t) {
  const wWalk = t < 9.6 ? clamp(speedAt(t) / 0.45) : 0;
  const wPhone = sstep(7.7, 8.3, t) * (1 - sstep(13.9, 14.3, t));
  const fall = sstep(13.95, 14.25, t), dFall = 0.95 * ease(clamp((t - 14.0) / 0.95)); // collapses, then stays limp: the robot does the rest
  const k0 = (1 - wPhone) * (1 - fall), kPh = wPhone * (1 - fall), kF = fall;
  if (q.get('dbgpose')) { const [c, tt] = q.get('dbgpose').split(':'); hero.pose({ [c]: 1 }, { [c]: +tt }); return 0; }
  hero.pose({ Walk_Loop: k0 * wWalk + 1e-4, Idle_Loop: k0 * (1 - wWalk), Idle_Torch_Loop: kPh, Death01: kF },
    { Walk_Loop: sOf(t) / vWalk, Idle_Loop: t, Idle_Torch_Loop: 0.4 + t * 0.35, Death01: dFall });
  { const w = kF * sstep(14.45, 15.0, t); if (w > 0 && hero.limp) for (const [b, qq] of hero.limp) b.quaternion.slerp(qq, w); } // unconscious: arms and head go limp
  return wPhone;
}

// phone (screen faces local +z)
const phoneCanvas = document.createElement('canvas'); phoneCanvas.width = 540; phoneCanvas.height = 1080;
const phoneTex = new THREE.CanvasTexture(phoneCanvas); phoneTex.colorSpace = THREE.SRGBColorSpace; phoneTex.anisotropy = 16;
const phone = new THREE.Group(); phone.scale.setScalar(1.25);
phone.add(rbox(0.095, 0.19, 0.012, 0.006, P('#20252c', { metalness: 0.85, roughness: 0.25, clearcoat: 1 })));
{ const s = new THREE.Mesh(new THREE.PlaneGeometry(0.087, 0.176), new THREE.MeshBasicMaterial({ map: phoneTex, toneMapped: false })); s.position.z = 0.0063; phone.add(s);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.182), P('#000000', { transparent: true, opacity: 0.12, roughness: 0.02, metalness: 1, clearcoat: 1 })); glass.position.z = 0.0066; phone.add(glass); }
desert.add(phone);

// ---------- QrX16, the 4x4 robot mule (faces +x) ----------
// desert dust: sand-coloured, matte grime that grows towards the ground (height above the robot's base), broken up by noise
const DUST = { value: 0 };
function dusty(mat, amount) {
  if (q.get('dust') === '0') return mat;
  mat.onBeforeCompile = (s) => {
    s.uniforms.uDustBase = DUST;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying float vDY; varying vec3 vDL;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vDY = (modelMatrix * vec4(transformed, 1.)).y; vDL = position;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vDY; varying vec3 vDL; uniform float uDustBase; float gDust;
      float dh(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float dn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(dh(i), dh(i + vec3(1,0,0)), f.x), mix(dh(i + vec3(0,1,0)), dh(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(dh(i + vec3(0,0,1)), dh(i + vec3(1,0,1)), f.x), mix(dh(i + vec3(0,1,1)), dh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { float h = vDY - uDustBase; float n = dn(vDL * 9.) * 0.6 + dn(vDL * 31.) * 0.4;
          gDust = ${amount.toFixed(2)} * (1. - smoothstep(0.15, 1.5, h)) * smoothstep(0.25, 0.75, n + 0.25 * (1. - smoothstep(0., 0.9, h)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.52, 0.36), gDust * 0.75); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.95, gDust);`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat *= 1. - gDust;
#endif`);
  };
  return mat;
}
function makeQrx() {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const paint = dusty(P('#e9e5dc', { roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.28 }), 0.6), orange = dusty(P('#f2651f', { roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 }), 0.65);
  const dark = dusty(M('#24272d', { roughness: 0.5, metalness: 0.55 }), 0.5), rubber = dusty(M('#151517', { roughness: 0.95 }), 0.9), seatM = P('#30343b', { roughness: 0.6, sheen: 0.4 });
  body.add(rbox(2.3, 0.5, 1.25, 0.12, paint, 0, 0.9, 0));
  body.add(rbox(2.36, 0.1, 1.3, 0.04, orange, 0, 0.66, 0));
  body.add(rbox(0.62, 0.42, 1.05, 0.1, dark, 0.78, 1.32, 0));
  body.add(rbox(0.05, 0.09, 0.84, 0.02, glow('#5ef0ff', 7), 1.1, 1.38, 0));
  body.add(rbox(0.7, 0.14, 0.86, 0.05, seatM, -0.35, 1.22, 0));
  body.add(rbox(0.1, 0.5, 0.86, 0.04, seatM, -0.74, 1.46, 0));
  body.add(rbox(0.46, 0.26, 1.1, 0.05, dark, -0.98, 1.27, 0));
  for (const z of [-0.3, 0.3]) body.add(rbox(0.48, 0.28, 0.06, 0.02, orange, -0.98, 1.27, z));
  const mast = cyl(0.025, 0.03, 0.9, dark, 12); mast.position.set(0.6, 1.95, 0.4); body.add(mast);
  const lidar = new THREE.Group(); lidar.position.set(0.6, 2.45, 0.4); lidar.add(cyl(0.09, 0.09, 0.09, P('#15171b', { metalness: 0.7, roughness: 0.15, clearcoat: 1 }), 24));
  const lr = cyl(0.092, 0.092, 0.015, glow('#5ef0ff', 5), 24); lidar.add(lr); body.add(lidar);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), glow('#ffb020', 5)); beacon.position.set(0.6, 2.56, 0.4); body.add(beacon);
  for (const s of [-1, 1]) { body.add(rbox(0.04, 0.1, 0.2, 0.02, glow('#fff6d8', 7), 1.16, 0.9, s * 0.42)); body.add(rbox(0.04, 0.08, 0.16, 0.02, glow('#ff2a1a', 4), -1.16, 0.95, s * 0.45)); }
  body.add(rbox(0.12, 0.16, 1.0, 0.04, dark, 1.2, 0.72, 0));
  for (const x of [-0.22, 0.22]) body.add(rbox(0.13, 0.15, 0.06, 0.02, dark, x, 1.0, 0.63)); // rescue-litter arm pivots
  const lc = document.createElement('canvas'); lc.width = 512; lc.height = 128; const x = lc.getContext('2d');
  x.fillStyle = '#eeebe4'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#1d2228'; x.font = 'bold 92px Segoe UI, Arial'; x.textBaseline = 'middle'; x.fillText('QrX16', 30, 68);
  x.fillStyle = '#ff6a1f'; x.fillRect(360, 34, 120, 62);
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8;
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.27), P('#ffffff', { map: lt, roughness: 0.35, clearcoat: 1 })); p.position.set(-0.1, 0.9, s * 0.627); if (s < 0) p.rotation.y = Math.PI; body.add(p); }
  const wheels = [];
  for (const wx of [-0.75, 0.75]) for (const wz of [-0.72, 0.72]) {
    const w = new THREE.Group(); w.position.set(wx, 0.43, wz); w.userData.base = V(wx, 0, wz);
    w.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.13, 16, 40), rubber));
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; const lug = rbox(0.07, 0.05, 0.24, 0.015, rubber, Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0); lug.rotation.z = a + Math.PI / 2; w.add(lug); }
    const hub = cyl(0.2, 0.2, 0.2, orange, 6); hub.rotation.x = Math.PI / 2; w.add(hub);
    const cap = cyl(0.08, 0.08, 0.24, dark, 16); cap.rotation.x = Math.PI / 2; w.add(cap);
    g.add(w); wheels.push(w);
    const arm = rbox(0.5, 0.06, 0.08, 0.02, dark, wx * 0.7, 0.55, wz * 0.75); arm.rotation.y = 0.1 * Math.sign(wz); body.add(arm);
  }
  shadowAll(g);
  return { g, body, wheels, beacon, lidar, seatLocal: V(-0.35, 1.29, 0) };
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
  // livery: orange-red, white belly band, panel lines (u = around the fuselage, v = along it)
  const lc = document.createElement('canvas'); lc.width = 2048; lc.height = 1024; const x = lc.getContext('2d');
  x.fillStyle = '#d8401f'; x.fillRect(0, 0, 2048, 1024);
  x.fillStyle = '#f2efe8'; x.fillRect(250, 0, 520, 1024);
  x.fillStyle = '#1d2228'; x.fillRect(236, 0, 14, 1024); x.fillRect(770, 0, 14, 1024);
  x.strokeStyle = 'rgba(30,20,15,0.45)'; x.lineWidth = 3;
  for (const v of [180, 330, 560, 760, 900]) { x.beginPath(); x.moveTo(0, v); x.lineTo(2048, v); x.stroke(); }
  for (const u of [880, 1140, 1400, 1660, 1900]) { x.beginPath(); x.moveTo(u, 330); x.lineTo(u, 900); x.stroke(); }
  x.fillStyle = 'rgba(30,20,15,0.5)'; for (let k = 0; k < 400; k++) { const u = (k * 97) % 2048, v = 330 + ((k * 53) % 570); x.fillRect(u, v, 3, 3); }
  const livery = new THREE.CanvasTexture(lc); livery.colorSpace = THREE.SRGBColorSpace; livery.anisotropy = 8;
  const paint = P('#ffffff', { map: livery, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const dark = M('#23262b', { roughness: 0.5, metalness: 0.5 }), red = P('#d8401f', { roughness: 0.35, clearcoat: 0.6 });
  const prof = [[0, 2.25], [0.42, 2.12], [0.8, 1.85], [1.02, 1.35], [1.1, 0.6], [1.04, -0.2], [0.82, -0.85], [0.5, -1.35], [0.26, -1.75], [0, -1.85]].map(([a, b]) => new THREE.Vector2(a, b));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), paint); body.rotation.z = -Math.PI / 2; body.scale.set(1, 1, 0.8); body.position.set(0.2, 1.75, 0); g.add(body);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.0, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2.2), P('#0b1a26', { roughness: 0.04, metalness: 0.1, clearcoat: 1, envMapIntensity: 1.6 }));
  glass.rotation.z = -Math.PI / 2 - 0.35; glass.scale.set(0.85, 1.0, 0.8); glass.position.set(1.35, 2.0, 0); g.add(glass);
  g.add(rbox(1.7, 0.5, 0.95, 0.15, red, -0.1, 2.75, 0));
  g.add(rbox(0.5, 0.25, 0.6, 0.08, dark, -0.75, 2.85, 0));
  const boom = cyl(0.26, 0.11, 4.8, red, 24); boom.rotation.z = Math.PI / 2; boom.position.set(-3.75, 2.05, 0); g.add(boom);
  const fin = rbox(0.9, 1.35, 0.1, 0.05, red, -6.15, 2.65, 0); fin.rotation.z = 0.25; g.add(fin);
  g.add(rbox(0.45, 0.06, 1.7, 0.03, red, -5.3, 2.1, 0));
  const tc = document.createElement('canvas'); tc.width = 1024; tc.height = 192; const tx = tc.getContext('2d');
  tx.fillStyle = '#ffffff'; tx.font = 'bold 140px Segoe UI, Arial'; tx.textBaseline = 'middle'; tx.fillText('SECOURS', 40, 100);
  const ttex = new THREE.CanvasTexture(tc); ttex.colorSpace = THREE.SRGBColorSpace;
  for (const s2 of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.36), new THREE.MeshStandardMaterial({ map: ttex, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -4 })); d.position.set(-0.25, 1.45, s2 * 0.885); if (s2 < 0) d.rotation.y = Math.PI; g.add(d); }
  for (const s2 of [-1, 1]) { const sk = cyl(0.06, 0.06, 3.8, dark, 12); sk.rotation.z = Math.PI / 2; sk.position.set(0.2, 0.08, s2 * 1.05); g.add(sk); for (const xx of [-0.7, 1.0]) { const st = cyl(0.045, 0.045, 0.75, dark, 10); st.position.set(xx, 0.45, s2 * 0.95); st.rotation.x = s2 * 0.35; g.add(st); } }
  const mastH = cyl(0.12, 0.12, 0.5, dark, 16); mastH.position.set(-0.1, 3.15, 0); g.add(mastH);
  // main rotor: a motion-blurred disc (as a real camera sees it) + hub
  const rc = document.createElement('canvas'); rc.width = rc.height = 1024; const r2 = rc.getContext('2d');
  const grd = r2.createRadialGradient(512, 512, 30, 512, 512, 512); grd.addColorStop(0, 'rgba(20,20,22,0.0)'); grd.addColorStop(0.15, 'rgba(20,20,22,0.10)'); grd.addColorStop(0.92, 'rgba(20,20,22,0.16)'); grd.addColorStop(0.97, 'rgba(60,60,64,0.35)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  r2.fillStyle = grd; r2.fillRect(0, 0, 1024, 1024);
  for (let b = 0; b < 4; b++) { const a0 = b * Math.PI / 2; const cg = r2.createConicGradient(a0, 512, 512); cg.addColorStop(0, 'rgba(15,15,18,0.45)'); cg.addColorStop(0.11, 'rgba(15,15,18,0.0)'); cg.addColorStop(1, 'rgba(15,15,18,0.0)');
    r2.fillStyle = cg; r2.beginPath(); r2.arc(512, 512, 505, 0, Math.PI * 2); r2.arc(512, 512, 40, 0, Math.PI * 2, true); r2.fill(); }
  const rtex = new THREE.CanvasTexture(rc); rtex.colorSpace = THREE.SRGBColorSpace;
  const rotor = new THREE.Group(); rotor.position.set(-0.1, 3.42, 0);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(5.4, 64), new THREE.MeshBasicMaterial({ map: rtex, transparent: true, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.x = -Math.PI / 2; rotor.add(disc);
  rotor.add(cyl(0.22, 0.22, 0.14, dark, 16));
  g.add(rotor);
  const tr = new THREE.Group(); tr.position.set(-6.25, 2.75, 0.14);
  const tdisc = new THREE.Mesh(new THREE.CircleGeometry(0.75, 40), new THREE.MeshBasicMaterial({ map: rtex, transparent: true, depthWrite: false, side: THREE.DoubleSide })); tr.add(tdisc); g.add(tr);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), glow('#ff2020', 10)); strobe.position.set(-6.3, 3.35, 0); g.add(strobe);
  for (const s2 of [-1, 1]) { const nl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), glow(s2 < 0 ? '#ff2a2a' : '#2aff5a', 6)); nl.position.set(-5.3, 2.12, s2 * 0.86); g.add(nl); }
  g.traverse((m) => { if (m.isMesh && !m.material.transparent) { m.castShadow = true; m.receiveShadow = true; } });
  return { g, rotor, tr, strobe };
}
const heli = makeHeli(); desert.add(heli.g);
// ---- QrX16 rescue litter: a padded stretcher on two telescopic arms, stowed along the robot's flank ----
const LIT = (() => {
  const g = new THREE.Group(); desert.add(g);
  const frameM = dusty(M('#2a2d33', { roughness: 0.45, metalness: 0.7 }), 0.4), padM = dusty(P('#e2602a', { roughness: 0.7, sheen: 0.5, sheenColor: col('#ffd9b8') }), 0.5);
  const railM = dusty(P('#e9e5dc', { roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3 }), 0.5), rodM = M('#a9b2bb', { metalness: 0.9, roughness: 0.28 }), bandM = M('#1d1f23', { roughness: 0.8 });
  g.add(rbox(1.94, 0.05, 0.66, 0.02, frameM, 0, 0.025, 0));
  g.add(rbox(1.84, 0.05, 0.56, 0.025, padM, 0, 0.07, 0));
  for (const x of [-0.45, 0.45]) g.add(rbox(0.05, 0.052, 0.57, 0.01, bandM, x, 0.072, 0));
  const rail = new THREE.Group(); g.add(rail);
  rail.add(rbox(1.3, 0.16, 0.035, 0.015, railM, 0, 0.08, 0)); rail.add(rbox(1.3, 0.022, 0.04, 0.008, glow('#ff8a2a', 3), 0, 0.152, 0));
  const mk = (m) => { m.castShadow = true; desert.add(m); return m; };
  const arms = [0, 1].map(() => ({ sleeve: mk(cyl(1, 1, 1, frameM, 14)), rod: mk(cyl(1, 1, 1, rodM, 14)), h0: mk(new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), frameM)), h1: mk(new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), frameM)) }));
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return { g, rail, arms };
})();
const UPY = V(0, 1, 0);
function rodBetween(m, a, b, r) { const d = b.clone().sub(a); const L = Math.max(d.length(), 1e-4); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UPY, d.divideScalar(L)); m.scale.set(r, L, r); }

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



// ---------- tracks: footprints and tyre marks (they tell where they came from) ----------
const printMat = new THREE.MeshStandardMaterial({ color: col('#7c3c1e'), transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 1 });
const prints = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14), printMat, 120); prints.receiveShadow = true; desert.add(prints);
const tyres = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), printMat, 700); desert.add(tyres);
const dummy = new THREE.Object3D(); dummy.rotation.order = 'YXZ';
const STEP = 0.95;
function updateTracks(sE, sR, rFrom) {
  let c = 0;
  for (let s = 0.5; s < sE - 0.6 && c < 120; s += STEP) {
    const { p, d } = routeAt(s); const side = (Math.round(s / STEP) % 2 ? 1 : -1) * 0.11; const px = p.x - d.z * side, pz = p.z + d.x * side;
    dummy.position.set(px, groundH(px, pz) + 0.012, pz); dummy.rotation.set(-Math.PI / 2, Math.atan2(-d.z, d.x), 0); dummy.scale.set(0.15, 0.06, 1); dummy.updateMatrix(); prints.setMatrixAt(c++, dummy.matrix);
  }
  prints.count = c; prints.instanceMatrix.needsUpdate = true;
  c = 0;
  for (let s = rFrom; s < sR - 0.9 && c < 698; s += 0.45) {
    const { p, d } = routeAt(s);
    for (const side of [-0.72, 0.72]) { const px = p.x - d.z * side, pz = p.z + d.x * side;
      dummy.position.set(px, groundH(px, pz) + 0.014, pz); dummy.rotation.set(-Math.PI / 2, Math.atan2(-d.z, d.x), 0); dummy.scale.set(0.47, 0.26, 1); dummy.updateMatrix(); tyres.setMatrixAt(c++, dummy.matrix); }
  }
  tyres.count = c; tyres.instanceMatrix.needsUpdate = true;
}

// ---------- particles: drifting sand grains + wheel dust (soft round sprites with per-particle alpha) ----------
function particles(n, color, size) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(n), 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uColor: { value: col(color) }, uSize: { value: size } },
    vertexShader: 'attribute float aA, aS; varying float vA; uniform float uSize; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = uSize * aS * 1080. / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d) * vA; if (a < .004) discard; gl_FragColor = vec4(uColor, a); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; desert.add(p); return p;
}
const grains = particles(3000, '#f6d3ad', 0.03); const grainSeed = []; { const r = rng(9); for (let i = 0; i < 3000; i++) grainSeed.push([r(), r(), r(), r()]); }
const wdust = particles(400, '#d9a273', 0.9); const wSeed = []; { const r = rng(5); for (let i = 0; i < 400; i++) wSeed.push([r(), r(), r(), r()]); }
function updateParticles(t, anchor) {
  { const a = grains.geometry.attributes; const B = [36, 2.2, 36], wind = [3.2, 0, 0.9];
    for (let i = 0; i < 3000; i++) { const [r1, r2, r3, r4] = grainSeed[i];
      const x = anchor.x - B[0] / 2 + (((r1 * B[0] + wind[0] * t * (0.7 + r4 * 0.6)) % B[0]) + B[0]) % B[0];
      const z = anchor.z - B[2] / 2 + (((r3 * B[2] + wind[2] * t) % B[2]) + B[2]) % B[2];
      const y = groundH(x, z) + Math.pow(r2, 3) * B[1] + 0.05 * Math.sin(t * 3 + r4 * 20);
      a.position.array.set([x, y, z], i * 3); a.aA.array[i] = 0.45 * (1 - r2 * 0.6); a.aS.array[i] = 0.6 + r4 * 0.8; }
    a.position.needsUpdate = a.aA.needsUpdate = a.aS.needsUpdate = true; }
  { const a = wdust.geometry.attributes;
    for (let i = 0; i < 400; i++) { const [r1, r2, r3, r4] = wSeed[i]; const age = r1 * 1.6; const tb = t - age;
      const s0 = robotS(tb), s1 = robotS(tb + 0.05); const sp = Math.abs(s1 - s0) / 0.05; const on = tb > 20.9 && sp > 0.8 ? clamp((sp - 0.8) / 4) : 0;
      const { p, d } = routeAt(s0 - 0.8); const side = (r2 < 0.5 ? -0.72 : 0.72);
      const x = p.x - d.z * side + (r3 - 0.5) * age * 1.6 - d.x * age * 0.6, z = p.z + d.x * side + (r4 - 0.5) * age * 1.6 - d.z * age * 0.6;
      a.position.array.set([x, groundH(x, z) + 0.15 + age * (0.5 + r3 * 0.6), z], i * 3); a.aA.array[i] = on * 0.32 * Math.pow(1 - age / 1.6, 1.5); a.aS.array[i] = 0.4 + age * 1.4; }
    a.position.needsUpdate = a.aA.needsUpdate = a.aS.needsUpdate = true; }
}

// ---------- Star Command: a dark, high-tech room around a holographic map table ----------
const hq = new THREE.Scene(); hq.background = col('#03060b'); hq.fog = new THREE.Fog(col('#03060b'), 7, 20);
hq.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; hq.environmentIntensity = 0.22;
const hqCanvas = document.createElement('canvas'); hqCanvas.width = 1600; hqCanvas.height = 900;
const hqTex = new THREE.CanvasTexture(hqCanvas); hqTex.colorSpace = THREE.SRGBColorSpace; hqTex.anisotropy = 16;
const sideCanvas = document.createElement('canvas'); sideCanvas.width = 600; sideCanvas.height = 900;
const sideTex = new THREE.CanvasTexture(sideCanvas); sideTex.colorSpace = THREE.SRGBColorSpace;
let operator, operator2; const holo = new THREE.Group(); const holoMarks = {};
const TABLE = V(0, 0, 3.1);
{
  const key = new THREE.SpotLight(col('#9ff4ff'), 60, 9, 0.6, 0.6, 1.5); key.position.set(0, 4, 3.1); key.target.position.copy(TABLE); hq.add(key, key.target);
  const warm = new THREE.PointLight(col('#ff7a2f'), 5, 9, 1.8); warm.position.set(-3.5, 2.5, 4.5); hq.add(warm);
  const fill = new THREE.PointLight(col('#3a6cff'), 4, 10, 1.8); fill.position.set(3.5, 2.8, 5.5); hq.add(fill);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), M('#0a0f17', { roughness: 0.16, metalness: 0.75 })); floor.rotation.x = -Math.PI / 2; hq.add(floor);
  for (let i = -6; i <= 6; i++) { const l = box(0.02, 0.005, 14, glow('#12384a', 1.5), i * 1.2, 0.003, 4); hq.add(l); }
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), M('#080c14', { roughness: 0.5, metalness: 0.4 })); wall.position.set(0, 6, -0.7); hq.add(wall);
  for (let i = -4; i <= 4; i++) if (Math.abs(i) > 1) hq.add(box(0.035, 4.2, 0.03, glow('#1d7f9a', 2.2), i * 1.6, 2.3, -0.62));
  hq.add(box(18, 0.035, 0.03, glow('#1d7f9a', 2.2), 0, 4.45, -0.62));
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), M('#05080e')); ceil.rotation.x = Math.PI / 2; ceil.position.y = 4.6; hq.add(ceil);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.025, 8, 80), glow('#5ef0ff', 4)); halo.rotation.x = Math.PI / 2; halo.position.set(0, 4.5, 3.1); hq.add(halo);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.7), new THREE.MeshBasicMaterial({ map: hqTex, toneMapped: false })); screen.position.set(0, 2.15, -0.52); hq.add(screen);
  hq.add(rbox(5.0, 2.9, 0.08, 0.03, M('#141b26', { metalness: 0.7, roughness: 0.3 }), 0, 2.15, -0.6));
  for (const s of [-1, 1]) {
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.25), new THREE.MeshBasicMaterial({ map: sideTex, toneMapped: false, color: col(s < 0 ? '#bfefff' : '#ffffff') }));
    sc.position.set(s * 3.55, 2.05, -0.15); sc.rotation.y = -s * 0.5; hq.add(sc);
    const fr = rbox(1.6, 2.35, 0.06, 0.02, M('#141b26', { metalness: 0.7, roughness: 0.3 }), s * 3.57, 2.05, -0.19); fr.rotation.y = -s * 0.5; hq.add(fr);
  }
  // the table
  const base = cyl(1.05, 1.25, 0.95, M('#121821', { metalness: 0.8, roughness: 0.25 }), 64); base.position.set(TABLE.x, 0.475, TABLE.z); hq.add(base);
  const top = cyl(1.4, 1.4, 0.05, P('#0b2230', { metalness: 0.2, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 }), 64); top.position.set(TABLE.x, 0.97, TABLE.z); hq.add(top);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.012, 8, 96), glow('#5ef0ff', 2.2)); rim.rotation.x = Math.PI / 2; rim.position.set(TABLE.x, 0.995, TABLE.z); hq.add(rim);
  // hologram: the real dunes around the route, as light
  const S2W = 48, HC = V(-22, 0, 12);
  const toHolo = (p) => V((p.x - HC.x) / S2W, 0.06 + groundH(p.x, p.z) / S2W * 1.6, (p.z - HC.z) / S2W);
  const hg = new THREE.PlaneGeometry(2.4, 2.4, 110, 110); hg.rotateX(-Math.PI / 2); const hpz = hg.attributes.position; const alpha = new Float32Array(hpz.count);
  for (let i = 0; i < hpz.count; i++) { const x = hpz.getX(i), z = hpz.getZ(i); const wx = HC.x + x * S2W, wz = HC.z + z * S2W; hpz.setY(i, 0.06 + groundH(wx, wz) / S2W * 1.6); }
  const holoMat = new THREE.MeshBasicMaterial({ color: col('#5ef0ff'), wireframe: true, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const holoFill = new THREE.MeshBasicMaterial({ color: col('#1a6f88'), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const hm = new THREE.Mesh(hg, holoMat); holo.add(hm); holo.add(new THREE.Mesh(hg, holoFill));
  const clip = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 0.5, 64, 1, true), new THREE.MeshBasicMaterial({ color: col('#5ef0ff'), transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); clip.position.y = 0.25;
  holo.add(clip);
  const route = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ROUTE.map((p) => toHolo(p).add(V(0, 0.01, 0)))), 80, 0.006, 6), new THREE.MeshBasicMaterial({ color: col('#ffd36e').multiplyScalar(2.5), toneMapped: false }));
  holo.add(route);
  const mk = (c, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color: col(c).multiplyScalar(3), toneMapped: false })); holo.add(m); return m; };
  holoMarks.exp = mk('#ff4a3a', 0.03); holoMarks.qrx = mk('#4ee08a', 0.022); holoMarks.camp = mk('#5ef0ff', 0.025); holoMarks.pad = mk('#ffd36e', 0.025);
  holoMarks.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.6, 8), new THREE.MeshBasicMaterial({ color: col('#ff4a3a').multiplyScalar(3), toneMapped: false, transparent: true, opacity: 0.8 })); holo.add(holoMarks.beam);
  holoMarks.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: col('#ff4a3a').multiplyScalar(3), transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false })); holoMarks.ring.rotation.x = -Math.PI / 2; holo.add(holoMarks.ring);
  holoMarks.toHolo = toHolo;
  holo.position.set(TABLE.x, 1.0, TABLE.z); hq.add(holo);
  operator = makePerson({ hat: false, pack: false, shirt: '#24364d', pants: '#1b2533', skin: '#8f5f42' });
  operator.g.position.set(TABLE.x + 1.75, 0, TABLE.z - 0.35); operator.g.rotation.y = Math.PI + 0.25; hq.add(operator.g);
  operator2 = makePerson({ hat: false, pack: false, shirt: '#3a2f4d', pants: '#1b2533', skin: '#c28d6a' });
  operator2.g.position.set(TABLE.x - 1.85, 0, TABLE.z + 0.5); operator2.g.rotation.y = -0.15; hq.add(operator2.g);
  posePerson(operator2, {});
  if (NEWCHAR) {
    for (const [old, c] of [[operator, { shirt: '#22344a', pants: '#1a2230', boot: '#111', belt: '#111', sleeve: 0.9 }], [operator2, { shirt: '#3a2f4d', pants: '#1a2230', boot: '#111', belt: '#111', sleeve: 0.9 }]]) {
      const h = HM.makeHuman(c); h.g.position.copy(old.g.position); h.g.rotation.copy(old.g.rotation); hq.add(h.g); old.g.visible = false; old.h = h; }
  }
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
  const hover = sstep(18.9, 19.3, t); const pressed = t > 19.4 && t < 19.6;
  rr(x, 1040, 350 + (pressed ? 4 : 0), 500, 78, 39); x.fillStyle = sent ? '#1f8a4c' : (hover > 0.5 ? '#ff7a2f' : '#d2551d'); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold 34px Segoe UI'; x.textAlign = 'center'; x.fillText(sent ? '✓ QrX16 en route' : 'Envoyer QrX16', 1290, 390 + (pressed ? 4 : 0)); x.textAlign = 'left';
  x.globalAlpha = 1;
  // cursor
  const cxp = lerp(700, 1300, ease(sstep(18.75, 19.3, t))), cyp = lerp(700, 400, ease(sstep(18.75, 19.3, t)));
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



// ---------- post-processing: DOF, bloom, grade (heat haze, grain, lens), then sub-frame accumulation (motion blur) ----------
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
const renderPass = new RenderPass(desert, camera); composer.addPass(renderPass);
const bokeh = new BokehPass(desert, camera, { focus: 10, aperture: 0.0002, maxblur: 0.01 }); composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.45, 0.55, 1.0); composer.addPass(bloom);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uHeat: { value: 0 }, uSat: { value: 1 }, uVig: { value: 0.35 }, uRed: { value: 0 }, uFade: { value: 0 }, uBar: { value: 0.06 }, uWarm: { value: 0 }, uLeakP: { value: new THREE.Vector2(-1, -1) }, uLeak: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uHeat, uSat, uVig, uRed, uFade, uBar, uWarm, uLeak; uniform vec2 uLeakP; varying vec2 vUv;
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main(){ vec2 uv = vUv; float w = uHeat * 0.0032 * smoothstep(1., .25, uv.y);
      uv.x += sin(uv.y * 80. + uTime * 9.) * w + sin(uv.y * 23. - uTime * 5.) * w * .6; uv.y += cos(uv.x * 40. + uTime * 7.) * w * .4;
      vec2 d = uv - .5; float r = dot(d, d);
      vec3 c; c.r = texture2D(tDiffuse, uv + d * .0045).r; c.g = texture2D(tDiffuse, uv).g; c.b = texture2D(tDiffuse, uv - d * .0045).b;
      float l = dot(c, vec3(.2126, .7152, .0722));
      c = mix(vec3(l), c, uSat);
      c = mix(c, vec3(l) * vec3(1.22, 1.1, .98) + .1, uHeat * .3);
      vec2 dl = (vUv - uLeakP) * vec2(1.7778, 1.); float ll = dot(dl, dl);
      c += vec3(1., .6, .3) * uLeak * (exp(-ll * 2.5) * .16 + exp(-ll * 14.) * .7);
      c *= mix(vec3(.97, 1., 1.05), vec3(1.06, 1., .92), smoothstep(.05, .6, l) * (.6 + uWarm));
      c *= 1. - uVig * r * 1.9;
      c = mix(c, c * vec3(1.3, .3, .25) + vec3(.35, .02, 0.) * r, uRed * smoothstep(.04, .3, r));
      c *= 1. + (h21(vUv * 1000. + fract(uTime * 7.3)) - .5) * .06;
      c *= 1. - uFade;
      if (abs(vUv.y - .5) > .5 - uBar) c = vec3(0.);
      gl_FragColor = vec4(c, 1.); }`,
});
composer.addPass(grade); composer.addPass(new OutputPass());
composer.renderToScreen = false;
const accRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const addQ = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, uW: { value: 1 } }, vertexShader: VS, fragmentShader: 'uniform sampler2D tDiffuse; uniform float uW; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb * uW, uW); }',
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false }));
const showQ = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: accRT.texture } }, vertexShader: VS, fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb, 1.); }', depthTest: false, depthWrite: false }));

// ---------- the story, as functions of t ----------
const DT = 1 / FPS; const NF = Math.round(TL.duration * FPS) + 1;
const speedAt = (t) => t < 4 ? 1.4 : t < 8 ? lerp(1.4, 0.45, (t - 4) / 4) : t < 9.2 ? lerp(0.45, 0, (t - 8) / 1.2) : 0;
const S = new Float32Array(NF); for (let i = 1; i < NF; i++) S[i] = S[i - 1] + speedAt((i - 0.5) * DT) * DT;
const sOf = (t) => { const f = clamp(t * FPS, 0, NF - 1); const i = Math.floor(f); return lerp(S[i], S[Math.min(i + 1, NF - 1)], f - i); };
const E0 = segLen[0] + 0; // explorer starts at (-14, 0, 0)
const eStop = E0 + S[NF - 1];
const DRIVE0 = 24.15, DRIVE1 = 28.0;
function robotS(t) {
  if (t < 21) return E0 + sOf(t) - 16;
  if (t < 22.3) return lerp(eStop - 16, eStop, ease((t - 21) / 1.3));
  if (t < DRIVE0) return eStop;
  return lerp(eStop, routeLen - 10.5, ease((t - DRIVE0) / (DRIVE1 - DRIVE0)));
}
function heroDrift(t, dir) { return V(-dir.z, 0, dir.x).multiplyScalar(NEWCHAR ? 1.6 * ease(sstep(13.6, 15.0, t)) : 0); } // he stumbles off the track as he collapses
// the rescue, as a function of t: the litter reaches down beside him, slides under him, lifts him onto the flank, the side rail closes
const RS = { dep0: 22.0, dep1: 22.6, sc1: 23.0, lf1: 23.85, rl0: 23.7, rl1: 24.0 };
const STOWP = V(0, 1.02, 0.97), FLIPQ = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI), ONEQ = new THREE.Quaternion(), ONE = V(1, 1, 1);
let litFlip = null;
function blendM(A, B, k, arc) { const pa = V(0, 0, 0), pb = V(0, 0, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), sc = V(0, 0, 0);
  A.decompose(pa, qa, sc); B.decompose(pb, qb, sc); pa.lerp(pb, k); pa.y += Math.sin(Math.PI * k) * arc; qa.slerp(qb, k); return new THREE.Matrix4().compose(pa, qa, ONE); }
function updateLitter(t, actor) {
  qrx.g.updateMatrixWorld(true); const B = qrx.body.matrixWorld;
  let G = null;
  if (actor && hero && hero.bodyT && t >= RS.dep0) { actor.updateMatrix(); G = actor.matrix.clone().multiply(hero.bodyT);
    if (litFlip === null) litFlip = V(1, 0, 0).transformDirection(G).dot(routeAt(eStop).d) < 0; }
  const sx = G && litFlip ? -1 : 1;
  const S = B.clone().multiply(new THREE.Matrix4().compose(STOWP, sx < 0 ? FLIPQ : ONEQ, ONE));
  let T = S, ride = false, raise = 0;
  if (G) {
    const dr = V(0, 0, 0).applyMatrix4(B).sub(V(0, 0, 0).applyMatrix4(G)); dr.y = 0; dr.normalize();
    const R = new THREE.Matrix4().makeTranslation(dr.x * 0.72, 0, dr.z * 0.72).multiply(G);
    if (t < RS.dep1) T = blendM(S, R, ease((t - RS.dep0) / (RS.dep1 - RS.dep0)), 0.35);
    else if (t < RS.sc1) { const k = ease((t - RS.dep1) / (RS.sc1 - RS.dep1)); T = blendM(R, G, k, 0); raise = 0.09 * k; }
    else { ride = true; if (t < RS.lf1) T = blendM(G, S, ease((t - RS.sc1) / (RS.lf1 - RS.sc1)), 0.3); }
  }
  T.decompose(LIT.g.position, LIT.g.quaternion, LIT.g.scale);
  LIT.rail.position.set(0, 0.06, sx * 0.32); LIT.rail.rotation.set(sx * Math.PI / 2 * (1 - ease(sstep(RS.rl0, RS.rl1, t))), 0, 0);
  LIT.arms.forEach((a, i) => { const x = i ? -0.22 : 0.22; const P0 = V(x, 1.0, 0.6).applyMatrix4(B), A0 = V(sx * x, 0.035, -sx * 0.29).applyMatrix4(T); const L = P0.distanceTo(A0);
    rodBetween(a.rod, P0, A0, 0.022); rodBetween(a.sleeve, P0, P0.clone().lerp(A0, Math.min(1, 0.3 / L)), 0.038); a.h0.position.copy(P0); a.h1.position.copy(A0); });
  if (ride) T.clone().multiply(hero.bodyT.clone().invert()).multiply(new THREE.Matrix4().makeTranslation(0, 0.09, 0)).decompose(actor.position, actor.quaternion, V(0, 0, 0));
  else if (raise) actor.position.y += raise;
}
function placeOnGround(obj, p, d, lift = 0) { obj.position.set(p.x, groundH(p.x, p.z) + lift, p.z); obj.rotation.set(0, Math.atan2(-d.z, d.x), 0); }

function sceneState(t) {
  const sE = E0 + sOf(t); const e = routeAt(sE);
  const sR = robotS(t); const r = routeAt(sR);
  const off = 0.55 * sstep(21.0, 22.3, t) * (1 - sstep(DRIVE0, DRIVE0 + 1.6, t));
  return { ePos: e.p, eDir: e.d, rPos: r.p.clone().add(V(r.d.z, 0, -r.d.x).multiplyScalar(off)), rDir: r.d, sE, sR };
}

const ov = Object.fromEntries([...document.querySelectorAll('#ov > *')].map((el) => [el.id, el]));
const subEl = ov.sub;
function show(el, a, extra = '') { el.style.opacity = String(clamp(a)); if (extra) el.style.transform = extra; }
function label(el, worldPos, a) {
  const p = worldPos.clone().project(camera); const vis = p.z < 1 && a > 0.01;
  el.style.opacity = vis ? String(clamp(a)) : '0'; el.style.left = clamp((p.x + 1) / 2 * W, 170, W - 170) + 'px'; el.style.top = ((1 - p.y) / 2 * H - 20) + 'px';
}
const fade = (t, a, b, f = 0.35) => sstep(a, a + f, t) * (1 - sstep(b - f, b, t));
// ---- end card: the mark draws itself (three peers on a ring around a drop of water), the wordmark tracks in, then the tagline ----
const EN = (() => { const $ = (sel) => [...ov.end.querySelectorAll(sel)]; return { arcs: $('.arc'), nodes: $('.node'), drop: $('.drop')[0], rip: $('.ripple')[0], name: $('.name')[0], div: $('.divider')[0], tag: $('.tagline')[0], url: $('.url')[0], cred: $('.credits')[0] }; })();
const backOut = (k) => { const c = 1.70158; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
function endCard(t) {
  show(ov.endbg, sstep(26.45, 27.25, t));
  ov.end.style.opacity = t > 26.5 ? '1' : '0'; ov.end.style.transform = `scale(${lerp(1, 1.035, clamp((t - 26.5) / 3.5)).toFixed(4)})`;
  EN.arcs.forEach((a, i) => { a.style.strokeDashoffset = (77 * (1 - ease(sstep(26.55 + i * 0.1, 27.1 + i * 0.1, t)))).toFixed(2); });
  EN.nodes.forEach((n, i) => { const k = sstep(26.95 + i * 0.1, 27.25 + i * 0.1, t); n.style.opacity = String(k); n.style.transform = `scale(${Math.max(0, backOut(k)).toFixed(3)})`; });
  { const k = sstep(27.1, 27.45, t); EN.drop.style.opacity = String(k); EN.drop.style.transform = `translateY(${(-26 * (1 - k) ** 2).toFixed(2)}px)`; }
  { const k = sstep(27.4, 28.3, t); EN.rip.setAttribute('rx', (5 + 24 * k).toFixed(2)); EN.rip.setAttribute('ry', (1.4 + 5 * k).toFixed(2)); EN.rip.style.opacity = String(k > 0 ? 0.85 * (1 - k) : 0); }
  { const k = ease(sstep(26.75, 27.6, t)), ls = lerp(0.8, 0.3, k); EN.name.style.opacity = String(k); EN.name.style.letterSpacing = ls.toFixed(3) + 'em'; EN.name.style.paddingLeft = ls.toFixed(3) + 'em';
    EN.name.style.filter = `blur(${((1 - k) * 10).toFixed(2)}px) drop-shadow(0 3px 20px rgba(30,10,0,.6))`; EN.name.style.backgroundPosition = `${lerp(115, -15, sstep(28.0, 28.9, t)).toFixed(2)}% 0`; }
  EN.div.style.width = (380 * ease(sstep(27.35, 27.85, t))).toFixed(1) + 'px';
  { const k = ease(sstep(27.5, 28.0, t)); EN.tag.style.opacity = String(k); EN.tag.style.transform = `translateY(${((1 - k) * 18).toFixed(2)}px)`; }
  { const k = ease(sstep(28.1, 28.5, t)); EN.url.style.opacity = String(k); EN.url.style.transform = `translateY(${((1 - k) * 12).toFixed(2)}px)`; }
  EN.cred.style.opacity = String(0.75 * sstep(28.35, 28.85, t));
}



// keep reusable vectors
const handW = V(0, 0, 0);
const shake = (t, a) => V(Math.sin(t * 1.31) * 0.6 + Math.sin(t * 2.93 + 1) * 0.3 + Math.sin(t * 6.1) * 0.08, Math.sin(t * 1.73 + 2) * 0.5 + Math.sin(t * 3.7) * 0.25, Math.sin(t * 1.11 + 4) * 0.5).multiplyScalar(a);

function update(t) {
  const shot = shotOf(t); const st = sceneState(t);
  // ---- light: harsh white midday -> warm golden end ----
  const late = sstep(21, 29.5, t), gold = lerp(0.62, 1, late);
  const elev = lerp(16, 7.5, sstep(0, 29.5, t)) * Math.PI / 180, azim = lerp(1.75, 2.55, late);
  const sunDir = V(Math.cos(elev) * Math.cos(azim), Math.sin(elev), Math.cos(elev) * Math.sin(azim));
  SU.sunPosition.value.copy(sunDir); SU.turbidity.value = lerp(2.4, 4.5, late); SU.rayleigh.value = lerp(1.8, 2.3, late); updateEnv(gold);
  sun.color.copy(col('#ffd7a6')).lerp(col('#ff9e58'), late); sun.intensity = lerp(3.5, 2.7, late);
  hemi.intensity = lerp(0.32, 0.22, late);
  desert.fog.color.copy(col('#e2bf9c')).lerp(col('#e9a679'), late); desert.fog.density = lerp(0.0013, 0.0019, late);
  cloudMat.uniforms.uSun.value.copy(sunDir); skyMat.uniforms.uSun.value.copy(sunDir); cloudMat.uniforms.uT.value = t;

  // ---- QrX16 ----
  placeOnGround(qrx.g, st.rPos, st.rDir);
  { const ahead = routeAt(st.sR + 1.0).p, behind = routeAt(st.sR - 1.0).p; qrx.body.rotation.z = Math.atan2(groundH(ahead.x, ahead.z) - groundH(behind.x, behind.z), 2); }
  for (const w of qrx.wheels) w.rotation.z = -st.sR / 0.43;
  DUST.value = qrx.g.position.y;
  // per-wheel suspension: each wheel follows the sand under it, the body rolls and heaves with the average
  { qrx.g.updateMatrixWorld(true); const dy = [];
    for (const w of qrx.wheels) { const q = qrx.g.localToWorld(w.userData.base.clone()); const d = clamp(groundH(q.x, q.z) - qrx.g.position.y, -0.14, 0.14); w.position.y = 0.43 + d; dy.push(d); }
    const zs = qrx.wheels.map((w) => w.userData.base.z), side = (sg) => dy.filter((_, i) => Math.sign(zs[i]) === sg).reduce((a, b) => a + b, 0) / 2;
    qrx.body.rotation.x = -Math.atan2(side(1) - side(-1), 1.44); qrx._heave = dy.reduce((a, b) => a + b, 0) / 4 * 0.6; }
  qrx.body.position.y = Math.sin(st.sR * 3.1) * 0.015 + qrx._heave; qrx.lidar.rotation.y = t * 6;
  qrx.beacon.material.emissiveIntensity = t > 19.6 ? (Math.floor(t * 4) % 2 ? 10 : 1) : 4;

  // ---- explorer ----
  const sit = sstep(14.2, 15.2, t), climb = sstep(22.6, 23.4, t);
  const walkAmp = clamp(speedAt(t) / 1.4) * 0.5;
  const phase = (sOf(t) / STEP) * Math.PI;
  const swayK = sstep(5.5, 8, t) * (1 - sstep(14.5, 15, t));
  const sway = Math.sin(t * 2.3) * 0.07 * swayK + Math.sin(t * 5.1) * 0.02 * swayK;
  const phoneArm = sstep(7.7, 8.0, t) * (1 - sstep(13.8, 14.4, t));
  posePerson(explorer, { phase, amp: walkAmp, sway, sit, phoneArm, drop: lerp(0.8, 0.42, climb), kneeSit: lerp(-0.3, -1.45, climb) });
  const actor = hero ? hero.g : explorer.g; if (hero) poseHero(t);
  if (hero && hero.hp) for (const m of hero.hp) m.visible = shot.id !== 's3'; // the phone close-up (and the start of the pull-back) sits under the brim
  if (hero) {
    const yawR = Math.atan2(-st.eDir.z, st.eDir.x), base = st.ePos.clone().add(heroDrift(t, st.eDir)); base.y = groundH(base.x, base.z);
    actor.position.copy(base); actor.rotation.set(0, yawR, 0); if (t < 14) actor.rotation.x = sway * 0.6;
    updateLitter(t, actor);
  }
  else if (t < 22.6) placeOnGround(actor, st.ePos, st.eDir);
  else {
    qrx.g.updateMatrixWorld(true); const seat = qrx.seatLocal.clone(); qrx.g.localToWorld(seat);
    const ground = V(st.ePos.x, groundH(st.ePos.x, st.ePos.z), st.ePos.z);
    explorer.g.position.copy(ground).lerp(seat.add(V(0, -0.5, 0)), climb); explorer.g.position.y += Math.sin(climb * Math.PI) * 0.45;
    explorer.g.rotation.set(0, Math.atan2(-st.rDir.z, st.rDir.x), 0);
  }
  if (!hero) updateLitter(t, null);
  updateTracks(st.sE, st.sR, 2);

  // ---- CH2019 circling the camp, camp light ----
  { const a = t * 0.45; const p = V(CAMP.x + Math.cos(a) * 9, 0, CAMP.z + Math.sin(a) * 9); placeOnGround(ch.g, p, V(-Math.sin(a), 0, Math.cos(a))); ch.ant.rotation.y = t * 4; }
  antennaLight.material.emissiveIntensity = Math.floor(t * 2) % 2 ? 10 : 2;

  // ---- helicopter + its dust ----
  { const k = ease(sstep(22.5, 27.2, t)); const hp = V(PAD.x + (1 - k) * 45, groundH(PAD.x, PAD.z) + 0.2 + (1 - k) * 42, PAD.z - (1 - k) * 40);
    heli.g.position.copy(hp); heli.g.rotation.set(0, Math.PI * 0.77, (1 - k) * 0.12 + Math.sin(t * 1.3) * 0.02 * (1 - k));
    heli.g.visible = t > 21; heli.rotor.rotation.y = t * 38; heli.tr.rotation.z = t * 60; heli.g.position.y -= 0.03 * sstep(27.0, 27.4, t); heli.strobe.material.emissiveIntensity = Math.floor(t * 3) % 3 === 0 ? 12 : 0;
    const low = sstep(18, 3, hp.y - PAD.y) * (heli.g.visible ? 1 : 0); const arr = dustGeo.attributes.position.array;
    for (let i = 0; i < dustN; i++) { const [a, b, c, d] = dustSeed[i]; const life = (t * (0.3 + d * 0.4) + a) % 1; const ang = b * Math.PI * 2 + life * 0.8; const rad = 2 + life * (8 + c * 8);
      arr[i * 3] = PAD.x + Math.cos(ang) * rad; arr[i * 3 + 1] = PAD.y + 0.3 + life * (1 + c * 2.5); arr[i * 3 + 2] = PAD.z + Math.sin(ang) * rad; }
    dustGeo.attributes.position.needsUpdate = true; dust.material.opacity = 0.4 * low * (1 - sstep(27.2, 28, t)); }
  padLights.forEach((l, i) => { l.material.emissiveIntensity = (Math.floor(t * 6) % 12) === i ? 12 : 3; });

  // ---- phone in the right hand ----
  explorer.g.updateMatrixWorld(true);
  const showPhone = phoneArm > 0.05; phone.visible = showPhone;
  if (showPhone) { if (hero) { hero.g.updateMatrixWorld(true); new THREE.Matrix4().multiplyMatrices(hero.bone('hand_l').matrixWorld, shot.id === 's3' ? hero.phoneLocal3 : hero.phoneLocal).decompose(phone.position, phone.quaternion, phone.scale); }
    else { explorer.hands[1].getWorldPosition(handW); phone.position.copy(handW); phone.position.y += 0.1; } drawPhone(t); }

  // ---- peer-to-peer links ----
  const phoneP = showPhone ? phone.position.clone() : st.ePos.clone().add(V(0, 1.2, 0));
  const qrxP = st.rPos.clone(); qrxP.y = groundH(qrxP.x, qrxP.z) + 2.55;
  const chP = ch.g.position.clone().add(V(0, 1.1, 0));
  const farP = V(CAMP.x - 120, 40, CAMP.z - 230);
  const inS4 = t >= 12.6 && t < 17.4;
  setLink(L1, phoneP, qrxP, inS4 ? sstep(13.7, 14.4, t) : 0, 0.16);
  setLink(L2, qrxP, chP, inS4 ? sstep(14.4, 15.3, t) : 0, 0.35);
  setLink(L3, chP, antennaTop, inS4 ? sstep(15.3, 15.8, t) : 0, 0.3);
  setLink(L4, antennaTop, farP, inS4 ? sstep(15.9, 17.0, t) : 0, 0.9);
  setRing(R0, st.ePos, inS4 ? ((t - 13.2) / 1.0) : 0, 8);
  setRing(R1, st.rPos, inS4 ? ((t - 14.3) / 0.9) : 0, 7);
  setRing(R2, ch.g.position, inS4 ? ((t - 15.25) / 0.9) : 0, 9);
  setRing(R3, V(antennaTop.x, groundH(antennaTop.x, antennaTop.z), antennaTop.z), inS4 ? ((t - 15.8) / 1.0) : 0, 14);

  // ---- camera, lens and grade per shot ----
  let pos, look, fov = 40, heat = 0, sat = 1.1, red = 0, fadeOut = 0, vig = 0.4, focus = null, ap = 0, warm = gold, leak = shot.id === 's1' ? 1.1 : 0.55;
  const E = st.ePos.clone().add(heroDrift(t, st.eDir)); E.y = groundH(E.x, E.z); const head = E.clone().add(V(0, 1.45, 0));
  renderPass.scene = desert; bokeh.scene = desert; bloom.strength = 0.45;
  switch (shot.id) {
    case 's1': { // low macro over the ripples, the explorer walks towards us, then a crane up to reveal QrX16 and the dunes
      const S0 = routeAt(E0).p; const C0 = V(S0.x + 9.5, groundH(S0.x + 9.5, S0.z + 1.4) + 0.16, S0.z + 1.4);
      const k = ease(sstep(2.4, 5, t)); const C1 = head.clone().add(V(6.5, 3.2, 8.5));
      pos = C0.clone().lerp(C1, k); look = head.clone().add(V(0, -0.35, 0)).lerp(head.clone().add(V(-7, -0.6, -1)), k);
      fov = lerp(30, 40, k); const rack = sstep(0.6, 2.0, t); focus = lerp(1.4, pos.distanceTo(head), rack); ap = lerp(0.0035, 0.00045, sstep(1.5, 3.5, t));
      heat = 0.3; fadeOut = 1 - sstep(0, 0.8, t); pos.add(shake(t, 0.02)); break; }
    case 's2': { const k = (t - 5) / 3.5; pos = head.clone().add(V(lerp(1.2, 2.1, k), lerp(-0.15, 0.05, k), lerp(4.4, 3.1, k))).add(shake(t, 0.03)); look = head.clone().add(V(0.5, -0.2, 0));
      fov = 34; focus = pos.distanceTo(head); ap = 0.0007; heat = sstep(5, 8.3, t); sat = lerp(1.1, 0.62, sstep(5.5, 8.5, t)); break; }
    case 's3': { const k = ease((t - 8.5) / 4.5); const to = head.clone().add(V(0, 0.27, 0)).sub(phone.position); to.y = 0; to.normalize();
      pos = phone.position.clone().add(to.multiplyScalar(lerp(0.52, 0.4, k))).add(V(0, lerp(0.3, 0.2, k), lerp(-0.12, -0.06, k))).add(shake(t, 0.004)); look = phone.position.clone();
      { const bz = V(Math.sin(t * 173), Math.sin(t * 191 + 1), Math.sin(t * 157 + 2)).multiplyScalar(0.0008 * sstep(10.4, 10.45, t) * (1 - sstep(11.0, 11.25, t))); pos.add(bz); look.add(bz); } // the alert buzzes in his hand
      fov = 38; focus = pos.distanceTo(look); ap = 0.004; heat = 0.06 * (1 - k); sat = lerp(0.72, 1.1, k);
      red = sstep(10.4, 10.8, t) * (0.6 + 0.4 * Math.sin(t * 12)) * (1 - sstep(12.3, 13, t)); vig = 0.55; break; }
    case 's4': { const k = ease(sstep(13, 14.6, t)); const mid = V(-36, 0, 14);
      const a = phone.visible ? phone.position.clone() : head.clone(); const close = a.clone().add(V(0.8, 1.6, 0.9)); // high and in front: clear of the hat brim
      const far = mid.clone().add(V(30, 62, 68)); pos = close.lerp(far, k); pos.add(V(-(t - 14.6) * 1.2 * k, 0, 0));
      look = a.clone().lerp(V(-36, 4, 6), k); look.lerp(V(-60, 18, -10), sstep(15.6, 17.2, t) * 0.6); fov = lerp(40, 46, k); heat = 0.1; sat = 0.95; break; }
    case 's5': { renderPass.scene = hq; bokeh.scene = hq; bloom.strength = 0.42; vig = 0.6; warm = 0;
      const k1 = ease(sstep(17.4, 18.7, t)), k2 = ease(sstep(18.5, 19.35, t)), k3 = sstep(19.35, 21, t);
      const p0 = V(2.3, 2.3, 5.4), p1 = V(1.3, 1.75, 4.6), p2 = V(0.5, 1.95, 6.9), p3 = V(0.35, 1.95, 6.0);
      pos = p0.clone().lerp(p1, k1).lerp(p2, k2).lerp(p3, k3 * 0.8);
      look = V(TABLE.x - 0.2, 1.15, TABLE.z).lerp(V(0, 2.0, -0.5), k2);
      fov = 40; focus = pos.distanceTo(look); ap = 0.0012;
      drawHQ(t, st);
      { const hm = holoMarks; hm.exp.position.copy(hm.toHolo(st.ePos)); hm.beam.position.copy(hm.exp.position).add(V(0, 0.3, 0));
        const qp = t > 19.55 ? st.rPos.clone().lerp(st.ePos, sstep(19.6, 21, t) * 0.6) : st.rPos; hm.qrx.position.copy(hm.toHolo(qp)); hm.camp.position.copy(hm.toHolo(CAMP)); hm.pad.position.copy(hm.toHolo(PAD));
        const pk = (t * 1.5) % 1; hm.ring.position.copy(hm.exp.position); hm.ring.scale.setScalar(0.02 + pk * 0.16); hm.ring.material.opacity = 1 - pk; holo.rotation.y = 0.35 - (t - 17.4) * 0.08; }
      posePerson(operator, { point: sstep(18.3, 18.8, t) });
      if (operator.h) { const wi = sstep(18.2, 18.6, t) * (1 - sstep(19.6, 20.1, t)); operator.h.pose({ Idle_Loop: 1 - wi, Interact: wi }, { Idle_Loop: t, Interact: (t - 18.2) * 0.9 }); operator2.h.pose({ Idle_Talking_Loop: 1 }, { Idle_Talking_Loop: t }); }
      break; }
    case 's6': { const k = (t - 21) / 2.8; pos = E.clone().add(V(lerp(4.8, 3.9, k), lerp(0.35, 0.75, k), lerp(4.2, 3.8, k))).add(shake(t, 0.025)); look = E.clone().add(V(-2.6 + k * 2.2, 0.95 + 0.4 * ease(sstep(23.0, 23.9, t)), 0));
      fov = 38; focus = pos.distanceTo(st.rPos.clone().add(V(0, 1, 0))); ap = 0.0006; heat = 0.12; break; }
    case 's7': { const k = (t - 24.0) / 2.3; const rp = st.rPos.clone(); rp.y = groundH(rp.x, rp.z); const side = V(st.rDir.z, 0, -st.rDir.x);
      pos = rp.clone().add(side.clone().multiplyScalar(lerp(-5.5, -3.2, k))).add(st.rDir.clone().multiplyScalar(lerp(-4.5, -6.5, k))).add(V(0, lerp(1.6, 2.4, k), 0)).add(shake(t, 0.04));
      const padP = PAD.clone(); padP.y = groundH(PAD.x, PAD.z) + 4; look = rp.clone().add(V(0, 1.4, 0)).lerp(padP, 0.55); fov = 44; focus = pos.distanceTo(rp); ap = 0.00025; break; }
    default: { // s8: low and backlit at the pad, then a slow crane up and back into the sunset while the end card resolves
      const k = ease(sstep(26.3, 30, t)), kc = ease(sstep(26.4, 29.8, t)); const p0 = PAD.clone(); p0.y = groundH(PAD.x, PAD.z);
      const sd = V(sunDir.x, 0, sunDir.z).normalize(), sv = V(-sd.z, 0, sd.x), cs = q.get('s8') ? q.get('s8').split(',').map(Number) : [1.25, 34, 13, 10];
      const th = lerp(0.12, cs[0], ease(sstep(26.35, 28.6, t))), d = V(0, 0, 0).addScaledVector(sd, Math.cos(th)).addScaledVector(sv, Math.sin(th));
      pos = p0.clone().addScaledVector(d, -lerp(14, cs[1], kc)); pos.y = Math.max(p0.y + lerp(1.4, cs[2], kc), groundH(pos.x, pos.z) + 1.2);
      look = p0.clone().addScaledVector(d, lerp(0, 45, kc)); look.y = p0.y + lerp(2.4, cs[3], kc);
      fov = lerp(36, 44, k); focus = pos.distanceTo(p0); ap = 0.0005 * (1 - kc); vig = 0.62; leak = lerp(0.6, 1.0, kc); bloom.strength = lerp(0.4, 0.6, k); break; }
  }
  if (q.get('camh') && hero) { const c = q.get('camh').split(',').map(Number); pos = hero.g.position.clone().add(V(c[0], c[1], c[2])); look = hero.g.position.clone().add(V(0, c[3] ?? 0.9, 0)); ap = 0; fov = 40; }
  if (q.get('cam')) { const c = q.get('cam').split(',').map(Number); pos = V(c[0], c[1], c[2]); look = V(c[3], c[4], c[5]); ap = 0; }
  camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look); camera.updateMatrixWorld(true);
  bokeh.enabled = ap > 0; if (ap > 0) { bokeh.uniforms.focus.value = focus; bokeh.uniforms.aperture.value = ap; bokeh.uniforms.maxblur.value = 0.012; }
  const focusPt = renderPass.scene === desert ? look.clone() : V(0, 0, 0);
  sun.target.position.copy(focusPt); sun.position.copy(focusPt).add(sunDir.clone().multiplyScalar(150)); sun.target.updateMatrixWorld();
  const wide = shot.id === 's4' || shot.id === 's8' || (shot.id === 's1' && t > 3);
  const ext = wide ? 75 : 16; Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext }); sun.shadow.camera.updateProjectionMatrix();
  if (renderPass.scene === desert) updateParticles(t, look);
  if (phone.visible && !hero) { phone.lookAt(camera.position); phone.rotateZ(Math.sin(t * 1.7) * 0.03); }
  { const v = sunDir.clone().transformDirection(camera.matrixWorldInverse), th = Math.tan(camera.fov * Math.PI / 360); let lx = 9, ly = 9;
    if (-v.z > 0.15) { lx = v.x / -v.z / (th * camera.aspect); ly = v.y / -v.z / th; }
    if (Math.abs(lx) > 1.6 || Math.abs(ly) > 1.6) { const d = Math.hypot(v.x, v.y) || 1; lx = v.x / d * 1.6; ly = v.y / d * 1.6; }
    grade.uniforms.uLeakP.value.set(lx * 0.5 + 0.5, ly * 0.5 + 0.5); grade.uniforms.uLeak.value = renderPass.scene === desert ? leak * sstep(-0.45, 0.2, -v.z) : 0; }
  const u = grade.uniforms; u.uTime.value = t; u.uHeat.value = heat; u.uSat.value = sat; u.uRed.value = red; u.uFade.value = fadeOut; u.uVig.value = vig; u.uWarm.value = warm;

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
  endCard(t);
  let sub = ''; if (SUBS && t < 26.4) for (const v of TL.voice) if (t >= v.t - 0.05 && t < v.t + v.dur + 0.25) sub = v.text;
  if (subEl.textContent !== sub) subEl.textContent = sub; subEl.style.opacity = sub ? '1' : '0';
}

// voice durations (written by build.js, so subtitles match the audio)
for (const v of TL.voice) v.dur = v.dur || 3.2;
try { const d = await (await fetch('./out/voice-durations.json')).json(); for (const v of TL.voice) if (d[v.file]) v.dur = d[v.file]; } catch { /* defaults */ }

const HAL = [[0.5, 0.333], [0.25, 0.667], [0.75, 0.111], [0.125, 0.444], [0.625, 0.778], [0.375, 0.222], [0.875, 0.556], [0.0625, 0.889]];
function renderAt(t) {
  renderer.setRenderTarget(accRT); renderer.setClearColor(0x000000, 0); renderer.clear();
  for (let i = 0; i < MB; i++) {
    const ts = MB > 1 ? t + ((i + 0.5) / MB - 0.5) * SHUTTER : t;
    update(ts);
    if (MB > 1) { const [hx, hy] = HAL[i % HAL.length]; camera.setViewOffset(W, H, hx - 0.5, hy - 0.5, W, H); }
    composer.render(); camera.clearViewOffset();
    addQ.material.uniforms.tDiffuse.value = composer.readBuffer.texture; addQ.material.uniforms.uW.value = 1 / MB;
    renderer.setRenderTarget(accRT); renderer.autoClear = false; addQ.render(renderer); renderer.autoClear = true;
  }
  renderer.setRenderTarget(null); showQ.render(renderer);
  return t;
}
window.renderFrame = (n) => renderAt(n / FPS);
window.renderTime = (t) => renderAt(t);
window.FRAMES = Math.round(TL.duration * FPS);
window.sceneReady = true;
