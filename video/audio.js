// Music and sound effects for the 30 s video, synthesized in code (no samples): out/music.wav, 48 kHz stereo.
// The music ducks under the voice-over (times from timeline.json + out/voice-durations.json).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const TL = JSON.parse(fs.readFileSync(path.join(dir, 'timeline.json'), 'utf8'));
let durs = {}; try { durs = JSON.parse(fs.readFileSync(path.join(dir, 'out', 'voice-durations.json'), 'utf8')); } catch { /* defaults */ }
const SR = 48000, DUR = TL.duration, N = SR * DUR;
const L = new Float32Array(N), R = new Float32Array(N);
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const lpA = (fc) => 1 - Math.exp(-TAU * fc / SR);
function add(i, l, r = l) { if (i >= 0 && i < N) { L[i] += l; R[i] += r; } }

// ---------- music bus ----------
const mL = new Float32Array(N), mR = new Float32Array(N);
// chords: [start s, end s, midi notes]
const chords = [
  [0, 8.6, [45, 52, 57, 60, 64]],      // Am
  [8.6, 13, [41, 48, 53, 57, 60]],     // F
  [13, 17.4, [40, 47, 52, 56, 59]],    // E (tension)
  [17.4, 21, [41, 48, 53, 57, 64]],    // Fmaj7
  [21, 23.8, [43, 50, 55, 59, 62]],    // G
  [23.8, 26.3, [45, 52, 57, 60, 64]],  // Am
  [26.3, 30, [36, 48, 52, 55, 60, 64]],// C (resolution)
];
for (const [t0, t1, notes] of chords) {
  const i0 = Math.floor(Math.max(0, t0 - 0.4) * SR), i1 = Math.min(N, Math.floor((t1 + 0.6) * SR));
  notes.forEach((m, vi) => {
    const f = midi(m); const det = [0.997, 1.0, 1.0032]; const ph = [0, 0, 0]; let lp = 0; const a = lpA(t0 >= 26 ? 2400 : 1400);
    const pan = (vi / (notes.length - 1)) * 0.8 - 0.4;
    for (let i = i0; i < i1; i++) {
      const t = i / SR; const env = sstep(t0 - 0.4, t0 + 0.5, t) * (1 - sstep(t1, t1 + 0.6, t));
      let s = 0;
      for (let k = 0; k < 3; k++) { ph[k] += f * det[k] / SR; const p = ph[k] % 1; s += Math.sin(TAU * p) + 0.35 * Math.sin(TAU * 2 * p) + 0.15 * Math.sin(TAU * 3 * p) + 0.08 * Math.sin(TAU * 4 * p); }
      lp += a * (s - lp);
      const v = lp * env * 0.022 * (m < 48 ? 1.3 : 1);
      mL[i] += v * (1 - pan); mR[i] += v * (1 + pan);
    }
  });
}
// pulse / drum: kick that speeds up during the alert
function kick(t, g = 1) { const i0 = Math.floor(t * SR); let ph = 0; for (let j = 0; j < SR * 0.35; j++) { const tt = j / SR; const f = 45 + 90 * Math.exp(-tt * 30); ph += f / SR; const v = Math.sin(TAU * ph) * Math.exp(-tt * 9) * 0.5 * g; if (i0 + j < N) { mL[i0 + j] += v; mR[i0 + j] += v; } } }
{ let t = 5.0; while (t < 17.2) { const bpm = t < 8.6 ? 70 : t < 13 ? 70 + (t - 8.6) * 9 : 112; kick(t, 0.5 + 0.5 * sstep(5, 12, t)); kick(t + 0.22, 0.35 * sstep(5, 12, t)); t += 60 / bpm; } }
{ let t = 21.0; while (t < 26.2) { kick(t, 0.55); t += 60 / 100; } }
// arpeggio (pluck) in Star Command and the rescue
function pluck(t, m, g = 0.12, pan = 0) { const f = midi(m); const i0 = Math.floor(t * SR); let ph = 0; for (let j = 0; j < SR * 0.5; j++) { const tt = j / SR; ph += f / SR; const p = ph % 1; const v = (Math.sin(TAU * p) + 0.3 * Math.sin(TAU * 2 * p) + 0.12 * Math.sin(TAU * 5 * p)) * Math.exp(-tt * 7) * g; if (i0 + j < N) { mL[i0 + j] += v * (1 - pan); mR[i0 + j] += v * (1 + pan); } } }
{ const arp = [65, 69, 72, 76, 72, 69]; let k = 0; for (let t = 17.5; t < 21; t += 0.15) pluck(t, arp[k++ % arp.length], 0.07, Math.sin(k) * 0.4); }
{ const arp = [67, 71, 74, 79, 69, 72, 76, 81]; let k = 0; for (let t = 21.2; t < 26.2; t += 0.3) pluck(t, arp[k++ % arp.length], 0.06, Math.sin(k * 1.3) * 0.5); }
{ [72, 76, 79, 84].forEach((m, i) => pluck(26.4 + i * 0.18, m, 0.1, (i - 1.5) * 0.25)); }

// duck the music under the voice
const duck = new Float32Array(N).fill(1);
for (const v of TL.voice) { const d = durs[v.file] || 3.2; for (let i = Math.floor((v.t - 0.25) * SR); i < Math.min(N, (v.t + d + 0.3) * SR); i++) if (i >= 0) duck[i] = 0.45; }
{ let g = 1; const a = lpA(4); for (let i = 0; i < N; i++) { g += a * (duck[i] - g); L[i] += mL[i] * g; R[i] += mR[i] * g; } }

// ---------- sound effects ----------
// wind: filtered noise, slow gusts; quiet in Star Command
{ let b1 = 0, b2 = 0; const a1 = lpA(500), a2 = lpA(180); for (let i = 0; i < N; i++) { const t = i / SR; const n = rnd(); b1 += a1 * (n - b1); b2 += a2 * (n - b2);
  const inHQ = sstep(17.2, 17.5, t) * (1 - sstep(20.9, 21.2, t)); const g = (0.10 + 0.07 * Math.sin(t * 0.7) + 0.05 * Math.sin(t * 1.9 + 1)) * (1 - 0.9 * inHQ) * (1 - sstep(29, 30, t));
  add(i, (b1 * 0.6 + b2 * 1.4) * g, (b1 * 0.5 + b2 * 1.5) * g * (1 + 0.2 * Math.sin(t * 0.37))); } }
// heartbeat 6 s -> 13 s, getting louder
{ let t = 6; while (t < 13) { for (const [dt, g] of [[0, 1], [0.16, 0.7]]) { const i0 = Math.floor((t + dt) * SR); let ph = 0; for (let j = 0; j < SR * 0.18; j++) { const tt = j / SR; ph += (55 + 30 * Math.exp(-tt * 40)) / SR; add(i0 + j, Math.sin(TAU * ph) * Math.exp(-tt * 22) * 0.35 * g * sstep(6, 10, t)); } } t += 60 / (78 + (t - 6) * 5); } }
// phone: alert beeps + vibration
function tone(t, f, d, g, pan = 0, shape = 'sine') { const i0 = Math.floor(t * SR); let ph = 0; for (let j = 0; j < SR * d; j++) { const tt = j / SR; ph += f / SR; const p = ph % 1; const w = shape === 'square' ? (p < 0.5 ? 1 : -1) * 0.5 : Math.sin(TAU * p); const env = Math.min(1, tt * 200) * Math.min(1, (d - tt) * 60); add(i0 + j, w * env * g * (1 - pan), w * env * g * (1 + pan)); } }
for (let k = 0; k < 3; k++) { tone(10.45 + k * 0.42, 988, 0.13, 0.13); tone(10.6 + k * 0.42, 740, 0.16, 0.13); }
for (let k = 0; k < 4; k++) tone(10.45 + k * 0.5, 160, 0.3, 0.08, 0, 'square');
// peer-to-peer pings, ascending
[[13.3, 76, 0.3], [14.4, 79, -0.3], [15.3, 83, -0.5], [15.85, 86, -0.2], [17.0, 88, 0]].forEach(([t, m, pan]) => { pluck(t, m, 0); const f = midi(m); const i0 = Math.floor(t * SR); for (let j = 0; j < SR * 1.2; j++) { const tt = j / SR; const v = (Math.sin(TAU * f * tt) + 0.4 * Math.sin(TAU * f * 2.01 * tt) + 0.2 * Math.sin(TAU * f * 3.03 * tt)) * Math.exp(-tt * 4) * 0.12; add(i0 + j, v * (1 - pan), v * (1 + pan)); } });
// Star Command: room hum, click, confirmation chime
for (let i = Math.floor(17.4 * SR); i < 21 * SR; i++) { const t = i / SR; const v = (Math.sin(TAU * 60 * t) * 0.5 + Math.sin(TAU * 120 * t) * 0.25) * 0.025 * sstep(17.4, 17.7, t) * (1 - sstep(20.8, 21, t)); add(i, v); }
for (let j = 0; j < SR * 0.02; j++) add(Math.floor(19.4 * SR) + j, rnd() * 0.25 * Math.exp(-j / SR * 300));
tone(19.55, 1318, 0.12, 0.1); tone(19.68, 1760, 0.25, 0.1);
// QrX16 electric motor: whine following its speed
{ let ph = 0, lp = 0; const a = lpA(900); for (let i = Math.floor(20.9 * SR); i < N; i++) { const t = i / SR; const sp = sstep(21, 21.4, t) * (1 - sstep(22.1, 22.4, t)) + sstep(23.4, 23.9, t) * (1 - sstep(27.2, 27.7, t));
  const f = 90 + 160 * sp; ph += f / SR; const p = ph % 1; const s = (p * 2 - 1) * 0.6 + Math.sin(TAU * ph * 3) * 0.3; lp += a * (s - lp);
  const g = (0.02 + 0.07 * sp) * (1 - sstep(27.5, 28.5, t)); add(i, lp * g, lp * g * 0.8); } }
// helicopter: rotor thump (amplitude-modulated noise) approaching then idling
{ let lp = 0; const a = lpA(350); for (let i = Math.floor(22 * SR); i < N; i++) { const t = i / SR; lp += a * (rnd() - lp); const thump = Math.pow(0.5 + 0.5 * Math.sin(TAU * 17 * t), 6);
  const g = sstep(22.3, 26.5, t) * 0.5 * (1 - 0.6 * sstep(27.5, 29.8, t)); add(i, lp * thump * g * 1.3, lp * thump * g); } }
// whooshes on cuts
for (const t of [5, 8.5, 13, 17.4, 21, 23.8, 26.3]) { let lp = 0; const i0 = Math.floor((t - 0.35) * SR); for (let j = 0; j < SR * 0.6; j++) { const tt = j / SR; const fc = 200 + 3000 * Math.sin(Math.PI * tt / 0.6); lp += lpA(fc) * (rnd() - lp); const env = Math.sin(Math.PI * tt / 0.6); add(i0 + j, lp * env * 0.12, lp * env * 0.12); } }

// fade in/out, soft clip, write 16-bit WAV
let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const norm = 0.9 / Math.max(peak, 1e-6);
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const t = i / SR; const f = Math.min(1, t / 0.4) * (1 - sstep(29.2, 30, t));
  buf.writeInt16LE(Math.round(Math.tanh(L[i] * norm * f) * 32000), 44 + i * 4); buf.writeInt16LE(Math.round(Math.tanh(R[i] * norm * f) * 32000), 46 + i * 4); }
fs.mkdirSync(path.join(dir, 'out'), { recursive: true });
fs.writeFileSync(path.join(dir, 'out', 'music.wav'), buf);
console.log('wrote out/music.wav, peak before normalising', peak.toFixed(2));
