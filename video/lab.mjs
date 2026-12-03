import puppeteer from 'puppeteer-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const dir = process.cwd(); const page = process.argv[2] || 'charlab.html';
const server = http.createServer((req, res) => { const p = path.join(dir, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(p).pipe(res); }).listen(0);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11'] });
const pg = await b.newPage(); await pg.setViewport({ width: 1920, height: 1080 }); pg.on('pageerror', (e) => console.log('ERR', e.message)); pg.on('console', (m) => console.log('[c]', m.text()));
await pg.goto(`http://localhost:${server.address().port}/${page}${process.argv[3] ? '?' + process.argv[3] : ''}`); await pg.waitForFunction('window.sceneReady', { timeout: 60000 });
console.log(await pg.evaluate('window.INFO || ""')); await pg.screenshot({ path: 'out/lab.jpg', type: 'jpeg', quality: 80 });
await b.close(); server.close();
