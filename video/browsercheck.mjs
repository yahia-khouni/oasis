// Open a URL in headless Edge/Chrome, list errors and failed requests, screenshot it.
import puppeteer from 'puppeteer-core';
const url = process.argv[2] || 'http://localhost:8080/';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const pg = await b.newPage(); await pg.setViewport({ width: 420, height: 860 });
const bad = [];
pg.on('pageerror', (e) => bad.push('pageerror ' + e.message));
pg.on('console', (m) => { if (m.type() === 'error') bad.push('console ' + m.text()); });
pg.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
for (const h of ['#/', '#/cockpit', '#/checklist', '#/vie', '#/hq', '#/robots', '#/traversee']) { await pg.goto(url + h, { waitUntil: 'networkidle0' }); }
console.log('sw:', await pg.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())));
await pg.screenshot({ path: 'out/browsercheck.png' });
console.log(bad.length ? bad.join('\n') : 'no errors');
await b.close();
