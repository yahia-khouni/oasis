// Realistic rigged humans for the video: Quaternius "Universal Base Characters" + "Universal Animation Library" (both CC0).
// The base body is dressed in code (bind-pose height bands: boots, trousers, belt, shirt with rolled sleeves),
// props are attached to bones, and every clip is driven by an explicit time (deterministic, no clock).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const BASE = './assets/';
const gl = new GLTFLoader();
const [CHAR, ANIM] = await Promise.all([
  gl.loadAsync(BASE + 'ubc/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf'),
  gl.loadAsync(BASE + 'ual/Unreal-Godot/UAL1_Standard.glb'),
]);

// dress the body: everything is decided from the bind-pose vertex position (T-pose, metres, y up, facing +z)
function dress(mat, c) {
  const m = mat.clone();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uShirt: { value: new THREE.Color(c.shirt) }, uPants: { value: new THREE.Color(c.pants) }, uBoot: { value: new THREE.Color(c.boot) }, uBelt: { value: new THREE.Color(c.belt) }, uSleeve: { value: c.sleeve } });
    const zone = `
      float ax = abs(vBind.x); float y = vBind.y; float cloth = 1.; vec3 cc = vec3(0.);
      if (ax > uSleeve && y > 1.25) cloth = 0.;            // forearms and hands: skin
      else if (ax > 0.19 && y > 1.28) cc = uShirt;          // sleeves
      else if (y < 0.135) cc = uBoot;
      else if (y < 0.985) cc = uPants;
      else if (y < 1.045) cc = uBelt;
      else if (y < 1.535) cc = uShirt;
      else cloth = 0.;                                       // neck and head: original skin texture`;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBind = position;
        { float ax = abs(position.x); float y = position.y;
          float infl = (ax > ${c.sleeve.toFixed(3)} && y > 1.25) || y > 1.535 ? 0. : (y < 0.135 ? 0.018 : (y < 0.985 ? 0.014 : 0.016));
          transformed += normalize(normal) * infl; }`);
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
