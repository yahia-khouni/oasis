// Voice-over (Piper, local), music, mix, and mux with the rendered video.
// node build.js [video=out/video.mp4] [final=out/oasis-televora.mp4]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ffmpeg from 'ffmpeg-static';

const dir = path.dirname(fileURLToPath(import.meta.url));
const TL = JSON.parse(fs.readFileSync(path.join(dir, 'timeline.json'), 'utf8'));
const video = path.resolve(dir, process.argv[2] || 'out/video.mp4');
const final = path.resolve(dir, process.argv[3] || 'out/oasis-televora.mp4');
const PY = process.env.PYTHON || 'python';
const VOICE = path.join(dir, 'voice', 'fr_FR-siwis-medium.onnx');
const out = (f) => path.join(dir, 'out', f);
fs.mkdirSync(out(''), { recursive: true });

// 1. voice lines (cached by text)
const durs = {};
for (const v of TL.voice) {
  const wav = path.join(dir, 'voice', v.file); const say = v.say || v.text; const stamp = wav + '.txt';
  if (!fs.existsSync(wav) || !fs.existsSync(stamp) || fs.readFileSync(stamp, 'utf8') !== say) {
    execFileSync(PY, ['-m', 'piper', '-m', VOICE, '-f', wav, '--length-scale', String(v.speed || 1)], { input: say, stdio: ['pipe', 'ignore', 'ignore'] });
    fs.writeFileSync(stamp, say);
  }
  let info = ''; try { execFileSync(ffmpeg, ['-hide_banner', '-i', wav], { stdio: 'pipe' }); } catch (e) { info = String(e.stderr); }
  const m = info.match(/Duration: (\d+):(\d+):([\d.]+)/); durs[v.file] = m ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : 3;
  console.log(v.file, durs[v.file].toFixed(2), 's  at', v.t, '->', (v.t + durs[v.file]).toFixed(2));
}
fs.writeFileSync(out('voice-durations.json'), JSON.stringify(durs, null, 1));

// 2. music + effects
execFileSync(process.execPath, [path.join(dir, 'audio.js')], { stdio: 'inherit' });

// 3. mix: voice (cleaned, slight room) over the music
const args = ['-y', '-hide_banner', '-loglevel', 'error', '-i', out('music.wav')];
TL.voice.forEach((v) => args.push('-i', path.join(dir, 'voice', v.file)));
const vparts = TL.voice.map((v, i) => `[${i + 1}]aresample=48000,highpass=f=90,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,volume=1.9,adelay=${Math.round(v.t * 1000)}|${Math.round(v.t * 1000)}[v${i}]`);
const filter = vparts.join(';') + ';' + TL.voice.map((_, i) => `[v${i}]`).join('') + `amix=inputs=${TL.voice.length}:normalize=0,aformat=channel_layouts=stereo,aecho=0.8:0.5:35:0.12[vo];[0][vo]amix=inputs=2:normalize=0,atrim=0:${TL.duration},loudnorm=I=-15:TP=-1.5:LRA=9[a]`;
args.push('-filter_complex', filter, '-map', '[a]', '-ar', '48000', out('mix.wav'));
execFileSync(ffmpeg, args, { stdio: 'inherit' });

// 4. mux
if (fs.existsSync(video)) {
  execFileSync(ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-i', video, '-i', out('mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(TL.duration), '-movflags', '+faststart', final], { stdio: 'inherit' });
  console.log('wrote', final);
} else console.log('no video yet at', video, '(mix is in out/mix.wav)');
