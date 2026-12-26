// render overlay frames: node render_ov.mjs <outDir> <workers> <frames|a-b> [skipExisting]
import puppeteer from 'puppeteer-core'; import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)); const [out, wk = '4', spec, skip] = process.argv.slice(2);
let fr = spec.includes('-') ? (([a, b]) => Array.from({ length: b - a }, (_, i) => a + i))(spec.split('-').map(Number)) : spec.split(',').map(Number);
fs.mkdirSync(out, { recursive: true }); if (skip) fr = fr.filter(n => !fs.existsSync(path.join(out, String(n).padStart(4, '0') + '.png')));
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const W = Math.min(+wk, fr.length || 1); const t0 = Date.now(); let done = 0;
await Promise.all(Array.from({ length: W }, async (_, k) => {
  const prof = path.join(here, '..', 'work', 'cache', 'chrome' + k); fs.mkdirSync(prof, { recursive: true });
  const b = await puppeteer.launch({ executablePath: chrome, headless: true, userDataDir: prof, args: ['--allow-file-access-from-files', '--force-color-profile=srgb', '--hide-scrollbars', '--disable-lcd-text', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--disable-component-update'] });
  const p = await b.newPage(); p.on('pageerror', e => { console.error('PAGEERR', e.message); process.exitCode = 3 }); p.on('console', m => { if (m.type() === 'error') console.error('CONSOLE', m.text()) });
  await p.setViewport({ width: 2160, height: 1920, deviceScaleFactor: 1 }); await p.goto(pathToFileURL(path.join(here, 'overlay', 'index.html')).href, { waitUntil: 'load' }); await p.evaluate(() => window.ready);
  for (let i = k; i < fr.length; i += W) { const n = fr[i]; await p.evaluate(n => { renderFrame(n); return new Promise(r => requestAnimationFrame(() => r())) }, n);
    await p.screenshot({ path: path.join(out, String(n).padStart(4, '0') + '.png'), type: 'png', omitBackground: true, optimizeForSpeed: true, clip: { x: 0, y: 0, width: 2160, height: 1920 } });
    if (++done % 200 === 0) console.log(done, '/', fr.length, ((Date.now() - t0) / done).toFixed(0), 'ms/f') }
  await b.close() }));
console.log('done', done, ((Date.now() - t0) / 1000).toFixed(1), 's');
