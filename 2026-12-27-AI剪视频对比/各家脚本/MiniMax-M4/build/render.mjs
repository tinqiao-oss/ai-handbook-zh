// Frame-accurate renderer: drives headless Chrome over CDP (no npm deps).
// usage: node build/render.mjs --frames 0-1912 [--workers 4] [--out build/out] [--format png|jpeg] [--list 10,200]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = path.resolve(ROOT, opt('out', 'build/out'));
const FORMAT = opt('format', 'png');
const WORKERS = parseInt(opt('workers', '4'), 10);
const PAGE = pathToFileURL(path.join(HERE, 'page', 'index.html')).href;
const TL = JSON.parse((await import('node:fs')).readFileSync(path.join(HERE, 'timeline.json'), 'utf8'));

let frames = [];
if (opt('list')) frames = opt('list').split(',').map(Number);
else {
  const [a, b] = opt('frames', '0-' + (TL.total_frames - 1)).split('-').map(Number);
  for (let i = a; i <= b; i++) frames.push(i);
}
mkdirSync(OUT, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const CANDIDATES = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'chrome'].filter(Boolean);

async function launch(port) {
  const profile = path.join(ROOT, 'build', 'chrome-profile-' + port);
  mkdirSync(profile, { recursive: true });
  const args = ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1', '--window-size=1080,1920', '--allow-file-access-from-files',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--font-render-hinting=none', '--disable-features=Translate,MediaRouter,OptimizationHints', '--remote-allow-origins=*', '--disable-gpu', 'about:blank'];
  let proc = null, lastErr = null;
  for (const c of CANDIDATES) {
    try {
      proc = spawn(c, args, { stdio: ['ignore', 'ignore', 'pipe'] });
      await new Promise((res, rej) => { proc.once('spawn', res); proc.once('error', rej); });
      break;
    } catch (e) { lastErr = e; proc = null; }
  }
  if (!proc) throw new Error('cannot start Chrome: ' + (lastErr && lastErr.message));
  let stderr = '';
  proc.stderr.on('data', d => { stderr += d.toString(); if (stderr.length > 20000) stderr = stderr.slice(-10000); });
  let list = null;
  for (let i = 0; i < 150; i++) {
    try { list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json(); if (list.some(t => t.type === 'page')) break; } catch (e) {}
    await sleep(100);
  }
  if (!list) { proc.kill(); throw new Error('Chrome did not expose DevTools: ' + stderr.slice(-2000)); }
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', e => rej(new Error('ws error'))); });
  let id = 0; const pending = new Map(); const logs = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    else if (m.method === 'Runtime.consoleAPICalled') logs.push('LOG ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: TL.w, height: TL.h, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: PAGE });
  let ready = false;
  for (let i = 0; i < 300; i++) {
    const r = await send('Runtime.evaluate', { expression: 'document.readyState === "complete" && window.__ready === true', returnByValue: true });
    if (r.result.value === true) { ready = true; break; }
    if (logs.some(l => l.startsWith('EXC'))) break;
    await sleep(100);
  }
  if (!ready) { proc.kill(); throw new Error('page not ready: ' + logs.join('\n')); }
  return { proc, send, logs, ws };
}

async function worker(wi, list) {
  const port = 9333 + wi;
  const c = await launch(port);
  const t0 = Date.now();
  for (let k = 0; k < list.length; k++) {
    const f = list[k];
    const r = await c.send('Runtime.evaluate', { expression: 'window.renderFrame(' + f + ')', awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('frame ' + f + ': ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    const params = { format: FORMAT, captureBeyondViewport: false, optimizeForSpeed: true };
    if (FORMAT === 'jpeg') params.quality = 93;
    const shot = await c.send('Page.captureScreenshot', params);
    const ext = FORMAT === 'jpeg' ? 'jpg' : 'png';
    writeFileSync(path.join(OUT, 'f_' + String(f).padStart(5, '0') + '.' + ext), Buffer.from(shot.data, 'base64'));
    if (wi === 0 && (k % 50 === 0)) console.log('worker0 ' + k + '/' + list.length + ' ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
  const errs = c.logs.filter(l => l.startsWith('EXC') || l.startsWith('LOG'));
  if (errs.length) console.log('worker ' + wi + ' page logs:\n' + [...new Set(errs)].slice(0, 30).join('\n'));
  c.ws.close(); c.proc.kill();
}

const n = Math.min(WORKERS, frames.length);
const chunks = Array.from({ length: n }, () => []);
frames.forEach((f, i) => chunks[i % n].push(f));
const t0 = Date.now();
await Promise.all(chunks.map((c, i) => worker(i, c)));
console.log('done ' + frames.length + ' frames in ' + ((Date.now() - t0) / 1000).toFixed(1) + 's -> ' + OUT);
process.exit(0);
