// Realistic rigged humans for the video: Quaternius "Universal Base Characters" + "Universal Animation Library" (both CC0).
// The base body is dressed in code (bind-pose height bands: boots, trousers, belt, shirt with rolled sleeves),
// props are attached to bones, and every clip is driven by an explicit time (deterministic, no clock).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const BASE = './assets/'; const q0 = new URLSearchParams(location.search);
const gl = new GLTFLoader();
const [CHAR, ANIM] = await Promise.all([
  gl.loadAsync(BASE + 'ubc/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf'),
  gl.loadAsync(BASE + 'ual/Unreal-Godot/UAL1_Standard.glb'),
]);

// dress the body: everything is decided from the bind-pose vertex position (T-pose, metres, y up, facing +z)
function dress(mat, c) {
  const m = mat.clone();
  m.onBeforeCompile = (s) => {
    const B = c.B; Object.assign(s.uniforms, { uSh: { value: B.sh }, uWr: { value: B.wr }, uTh: { value: B.th }, uAn: { value: B.an }, uNk: { value: B.nk }, uSp: { value: B.sp }, uShirt: { value: new THREE.Color(c.shirt) }, uPants: { value: new THREE.Color(c.pants) }, uBoot: { value: new THREE.Color(c.boot) }, uBelt: { value: new THREE.Color(c.belt) }, uSleeve: { value: c.sleeve } });
    const zone = `
      float ax = abs(vBind.x); float y = vBind.y; float cloth = 1.; vec3 cc = vec3(0.);
      if (ax > uSleeve && y > 1.25) cloth = 0.;            // forearms and hands: skin
      else if (ax > 0.19 && y > 1.28) cc = uShirt;          // sleeves
      else if (y < 0.135) cc = uBoot;
      else if (y < 0.985) cc = uPants;
      else if (y < 1.045) cc = uBelt;
      else if (y < 1.535) cc = uShirt;
      else cloth = 0.;                                       // neck and head: original skin texture`;
    // natural build under loose clothes: round sleeves and trouser legs, a smooth torso section (no superhero muscles); normals follow the new shape
    const sculpt = `uniform vec3 uSh, uWr, uTh, uAn, uNk, uSp;
      vec3 sculpt(vec3 p, inout vec3 n) {
        float sx = p.x < 0. ? -1. : 1.; vec3 q = vec3(abs(p.x), p.y, p.z); vec3 an = vec3(n.x * sx, n.y, n.z);
        vec3 ab = uWr - uSh; float ta = dot(q - uSh, ab) / dot(ab, ab); vec3 ca = uSh + ab * clamp(ta, 0., 1.); vec3 ra = q - ca; float la = max(length(ra), 1e-4);
        float wa = smoothstep(-0.02, 0.12, ta) * (1. - smoothstep(0.93, 1.0, ta)) * (1. - smoothstep(0.1, 0.16, la));
        q = mix(q, ca + ra * (mix(0.056, 0.038, smoothstep(0.35, 0.95, ta)) / la), 0.75 * wa); an = mix(an, ra / la, 0.75 * wa);
        vec3 hk = uAn - uTh; float tl = dot(q - uTh, hk) / dot(hk, hk); vec3 cl = uTh + hk * clamp(tl, 0., 1.); vec3 rl = q - cl; float ll = max(length(rl), 1e-4);
        float wl = smoothstep(0.02, 0.15, tl) * (1. - smoothstep(0.9, 0.98, tl)) * (1. - smoothstep(0.14, 0.2, ll));
        q = mix(q, cl + rl * (mix(0.085, 0.058, smoothstep(0.1, 0.85, tl)) / ll), 0.6 * wl); an = mix(an, rl / ll, 0.6 * wl);
        float wt = smoothstep(uTh.y + 0.05, uTh.y + 0.15, q.y) * (1. - smoothstep(uNk.y - 0.14, uNk.y - 0.06, q.y)) * (1. - smoothstep(uSh.x - 0.09, uSh.x - 0.02, q.x));
        float zc = uSp.z + 0.035; vec2 d = vec2(q.x, q.z - zc); float rx = mix(0.15, 0.165, smoothstep(uTh.y + 0.1, uSh.y - 0.1, q.y)), rz = 0.115;
        float e = max(length(d / vec2(rx, rz)), 1e-4); vec2 dt = d / e; q.xz = mix(q.xz, vec2(dt.x, dt.y + zc), 0.55 * wt);
        an = mix(an, normalize(vec3(dt.x / (rx * rx), 0., dt.y / (rz * rz))), 0.55 * wt);
        n = normalize(vec3(an.x * sx, an.y, an.z)); return vec3(q.x * sx, q.y, q.z);
      }`;
    const flat = 'vec3 sculpt(vec3 p, inout vec3 n) { return p; }';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;\n' + (q0.get('body') === 'orig' ? flat : sculpt))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 sculptP = sculpt(position, objectNormal);')
      .replace('#include <begin_vertex>', `vec3 transformed = sculptP;
        vBind = position;
        { float ax = abs(position.x); float y = position.y;
          float infl = (ax > ${c.sleeve.toFixed(3)} && y > 1.25) || y > 1.535 ? 0. : (y < 0.135 ? 0.018 : (y < 0.985 ? 0.014 : 0.016));
          transformed += normalize(objectNormal) * infl; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind; uniform vec3 uShirt, uPants, uBoot, uBelt; uniform float uSleeve;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${zone}
        if (cloth > 0.5) { float fold = 0.9 + 0.1 * sin(vBind.y * 70. + sin(vBind.x * 30.) * 2.) * sin(vBind.x * 45. + vBind.z * 30.); diffuseColor.rgb = cc * fold; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.92, cloth);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, 0.8 * cloth));');
  };
  return m;
}

const CLIPS = {};
for (const a of ANIM.animations) { const c = a.clone(); c.tracks = c.tracks.filter((t) => t.name !== 'root.position'); CLIPS[a.name] = c; }

// a dressed, animated human. opts: colours, clip names used
export function makeHuman(colors) {
  const man = SkeletonUtils.clone(CHAR.scene);
  { man.updateMatrixWorld(true); let body = null; man.traverse((o) => { if (o.isSkinnedMesh && o.material.name === 'MI_Superhero_Male') body = o; });
    const inv = body.matrixWorld.clone().invert(), P = (n) => man.getObjectByName(n).getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const a = (v) => new THREE.Vector3(Math.abs(v.x), v.y, v.z);
    colors = { ...colors, B: { sh: a(P('upperarm_l')), wr: a(P('hand_l')), th: a(P('thigh_l')), an: a(P('foot_l')), nk: P('neck_01'), sp: P('spine_02') } }; }
  man.traverse((o) => {
    if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      if (o.material.name === 'MI_Superhero_Male') o.material = dress(o.material, colors); }
  });
  const g = new THREE.Group(); man.rotation.y = Math.PI / 2; g.add(man); // glTF faces +z, our actors face +x
  const mixer = new THREE.AnimationMixer(man); const act = {};
  const bone = (n) => man.getObjectByName(n);
  function pose(w, time) { // w: { clipName: weight }, time: { clipName: seconds }; weights are normalised
    let sum = 0; for (const k in w) sum += w[k];
    for (const k in act) act[k].setEffectiveWeight(0);
    for (const k in w) {
      if (!act[k]) { act[k] = mixer.clipAction(CLIPS[k]); act[k].play(); }
      const d = CLIPS[k].duration; act[k].setEffectiveWeight(w[k] / (sum || 1)); act[k].time = (((time[k] || 0) % d) + d) % d;
    }
    mixer.update(0);
  }
  return { g, man, bone, pose };
}

// metres per second of an in-place locomotion clip, measured from the planted foot
export function clipSpeed(h, clip, foot = 'foot_l') {
  const d = CLIPS[clip].duration, N = 120, p = new THREE.Vector3(), s = [];
  for (let i = 0; i <= N; i++) { h.pose({ [clip]: 1 }, { [clip]: i / N * d }); h.g.updateMatrixWorld(true); h.bone(foot).getWorldPosition(p); s.push(p.clone()); }
  const yMin = Math.min(...s.map((q) => q.y)); const v = [];
  for (let i = 1; i <= N; i++) if (s[i].y < yMin + 0.03) v.push(Math.abs(s[i].x - s[i - 1].x) / (d / N));
  v.sort((a, b) => a - b); return v[v.length >> 1] || 1.2;
}
export const clipDuration = (n) => CLIPS[n].duration;
