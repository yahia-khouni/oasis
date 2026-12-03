// Download CC0 assets from Poly Haven: node tools/ph.mjs <models|textures|hdris> <1k|2k> <outDir> <id...>
import fs from 'node:fs'; import path from 'node:path';
const [type, res, out, ...ids] = process.argv.slice(2);
const get = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': 'video-asset-fetch' } }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };
const save = async (u, f) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(await (await get(u)).arrayBuffer())); console.log(f); };
for (const id of ids) {
  const files = await (await get(`https://api.polyhaven.com/files/${id}`)).json(); const dir = path.join(out, id);
  if (type === 'models') { const g = files.gltf[res].gltf; await save(g.url, path.join(dir, `${id}.gltf`)); for (const [rel, f] of Object.entries(g.include)) await save(f.url, path.join(dir, rel)); }
  else if (type === 'hdris') await save(files.hdri[res].hdr.url, path.join(dir, `${id}_${res}.hdr`));
  else for (const k of ['Diffuse', 'nor_gl', 'Rough']) await save(files[k][res].jpg.url, path.join(dir, `${id}_${k}_${res}.jpg`));
}
