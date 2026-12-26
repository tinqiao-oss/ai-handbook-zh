// Orbital Compute — 1080x1920 30fps motion-graphics explainer renderer
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { Resvg } from '@resvg/resvg-js';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const W = 1080, H = 1920, FPS = 30;
const TL = JSON.parse(fs.readFileSync('work/timeline.json', 'utf8'));
const DURATION = TL.duration, TOTAL_FRAMES = TL.totalFrames;
const BEATS = TL.beats;
const CAPS = TL.captions;
const CLIPS = TL.clips;

// ---------------------------------------------------------------- fonts
for (const [p, n] of [
  ['assets/fonts/NotoSansSC-Regular.otf', 'SC'],
  ['assets/fonts/NotoSansSC-Medium.otf', 'SCM'],
  ['assets/fonts/NotoSansSC-Bold.otf', 'SCB'],
  ['assets/fonts/NotoSansSC-Black.otf', 'SCK'],
  ['assets/fonts/SpaceGrotesk.ttf', 'SG'],
  ['assets/fonts/JetBrainsMono.ttf', 'MONO'],
]) {
  if (!GlobalFonts.registerFromPath(p, n)) console.warn('font register failed', p);
}

// ---------------------------------------------------------------- math / easing
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const mixSeg = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (x) => x * x * (3 - 2 * x);
const easeIn = (x) => x * x * x;
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutQuint = (x) => 1 - Math.pow(1 - x, 5);
const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const easeOutBack = (x, s = 1.70158) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
const anim = (t, t0, dur, fn = easeOut) => (t <= t0 ? 0 : t >= t0 + dur ? 1 : fn((t - t0) / dur));
const pulse = (t, freq = 1, ph = 0) => 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * freq + ph);
const inBeat = (t, name) => { const b = BEATS[name]; return t >= b[0] && t < b[1]; };

// seeded RNG
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// ---------------------------------------------------------------- colors
const COL = {
  ink: '#F4F8FF', soft: '#C9D6EC', muted: '#8FA3C4', dim: '#52627F',
  cyan: '#6FE7FF', blue: '#4D9FFF', lime: '#D4FF4F', amber: '#FFB44A',
  orange: '#FF7A3D', red: '#FF5B4D', violet: '#B39CFF', green: '#8CFFB0',
  navy: '#0B1528', bg: '#050912', pink: '#FF6FAE', steel: '#7D93B8',
};
const ICON_COLORS = [COL.ink, COL.soft, COL.muted, COL.dim, COL.cyan, COL.lime, COL.amber, COL.orange, COL.red, COL.violet, COL.green, COL.bg];
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------------------------------------------------------------- canvas helpers
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function setFont(ctx, font, ls) { ctx.font = font; if ('letterSpacing' in ctx) ctx.letterSpacing = ls || '0px'; }
function measure(ctx, s, font, ls = '0px') { ctx.save(); setFont(ctx, font, ls); const w = ctx.measureText(s).width; ctx.restore(); return w; }
function txt(ctx, s, x, y, o = {}) {
  const alpha = o.alpha === undefined ? 1 : o.alpha;
  if (alpha <= 0.001) return 0;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha *= alpha;
  setFont(ctx, o.font || `500 32px SCM`, o.ls || '0px');
  ctx.fillStyle = o.fill || COL.ink;
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.baseline || 'alphabetic';
  if (o.shadow) { ctx.shadowColor = o.shadow.color; ctx.shadowBlur = o.shadow.blur || 20; ctx.shadowOffsetY = o.shadow.y || 0; }
  ctx.fillText(s, x, y);
  const w = ctx.measureText(s).width;
  ctx.restore();
  return w;
}
function fitFontSize(ctx, s, maxW, size, minSize, fam) {
  let z = size;
  while (z > minSize && measure(ctx, s, `700 ${z}px ${fam}`) > maxW) z -= 1;
  return z;
}
function glow(ctx, x, y, r, color, a = 1, mode = 'source-over') {
  if (a <= 0.001 || r <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = mode;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(0.35, rgba(color, a * 0.5));
  g.addColorStop(0.7, rgba(color, a * 0.14));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
function glass(ctx, x, y, w, h, r, o = {}) {
  ctx.save();
  if (o.shadow) { ctx.shadowColor = o.shadow.color || 'rgba(0,0,0,0.45)'; ctx.shadowBlur = o.shadow.blur || 30; ctx.shadowOffsetY = o.shadow.y || 12; }
  rr(ctx, x, y, w, h, r);
  const g = ctx.createLinearGradient(x, y, x + w * 0.25, y + h);
  g.addColorStop(0, o.fill1 || 'rgba(16,28,52,0.88)');
  g.addColorStop(1, o.fill2 || 'rgba(8,15,30,0.92)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  if (o.stroke !== false) {
    rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r);
    ctx.strokeStyle = o.stroke || 'rgba(150,190,255,0.18)';
    ctx.lineWidth = o.lw || 1.5;
    ctx.stroke();
  }
  // top highlight
  ctx.save();
  rr(ctx, x, y, w, h, r); ctx.clip();
  const hl = ctx.createLinearGradient(x, y, x, y + 60);
  hl.addColorStop(0, 'rgba(255,255,255,0.09)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hl; ctx.fillRect(x, y, w, 60);
  ctx.restore();
}

// ---------------------------------------------------------------- assets
const IMG = {};
const ICONS = new Map();
const ICON_LIST = ['cpu','satellite','satellite-dish','sun','orbit','zap','fan','thermometer','radiation','shield-check','rotate-ccw','check','x','arrow-up-right','radio','sparkles','globe','rocket','cloud','cloud-off','wind','activity','wifi','battery-charging','circle-alert','scan-line','calendar','layers','box','gauge','signal','waves','triangle-alert','circle-check','refresh-cw','message-circle','bot','server','hard-drive','flame','snowflake','circle-slash','shield','microchip','binary','target','crosshair','plus','minus','arrow-right','arrow-down','chevron-right','play','power','database','network','timer','star','moon','sun-medium','trending-up'];
async function loadImageSafe(p) { try { return await loadImage(p); } catch (e) { console.warn('image failed', p); return null; } }
async function prepareAssets() {
  IMG.earth = await loadImageSafe('assets/img/earth.jpg');
  IMG.sun = await loadImageSafe('assets/img/sun.jpg');
  IMG.flare = await loadImageSafe('assets/img/flare.jpg');
  IMG.horizon = await loadImageSafe('assets/img/horizon.jpg');
  const jobs = [];
  for (const name of ICON_LIST) {
    let svg0;
    try { svg0 = fs.readFileSync(`assets/icons/${name}.svg`, 'utf8'); } catch { continue; }
    for (const color of ICON_COLORS) {
      const svg = svg0.replace(/currentColor/g, color).replace(/stroke-width="2"/, 'stroke-width="1.9"');
      const png = new Resvg(svg, { fitTo: { mode: 'width', value: 128 }, background: 'rgba(0,0,0,0)' }).render().asPng();
      const key = `${name}|${color}`;
      jobs.push(loadImage(png).then((im) => ICONS.set(key, im)).catch(() => {}));
    }
  }
  await Promise.all(jobs);
  console.log('assets loaded: icons', ICONS.size);
}
function ic(ctx, name, color, x, y, size, alpha = 1, rot = 0) {
  const im = ICONS.get(`${name}|${color}`) || ICONS.get(`${name}|${COL.ink}`);
  if (!im || alpha <= 0.001) return;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha *= alpha;
  ctx.translate(x + size / 2, y + size / 2);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(im, -size / 2, -size / 2, size, size);
  ctx.restore();
}

// ---------------------------------------------------------------- speaker frames
const CLIP_FRAME_COUNTS = {};
for (const c of CLIPS) {
  const dir = `work/frames/${c.name}_card`;
  CLIP_FRAME_COUNTS[c.name] = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length : 0;
}
const FULL_COUNT = fs.existsSync('work/frames/energy_full') ? fs.readdirSync('work/frames/energy_full').filter((f) => f.endsWith('.jpg')).length : 0;
const pad5 = (n) => String(n).padStart(5, '0');
const imgCache = new Map();
async function loadCached(p) {
  if (imgCache.has(p)) return imgCache.get(p);
  const im = await loadImage(p);
  if (imgCache.size > 8) { const k = imgCache.keys().next().value; imgCache.delete(k); }
  imgCache.set(p, im);
  return im;
}
const SPK = { card: null, full: null, clip: null };
function clipAt(t) {
  // returns clip + local time for the presenter picture at final time t
  if (t < 8.82) { const c = CLIPS[0]; return { c, local: t - c.dstStart }; }
  if (t < 10.82) { const c = CLIPS[1]; return { c, local: Math.max(0, t - c.dstStart) }; }
  if (t < 13.42) { const c = CLIPS[2]; return { c, local: Math.max(0, t - c.dstStart) }; }
  if (t < 34.10) { const c = CLIPS[3]; return { c, local: Math.max(0, t - c.dstStart) }; }
  const c = CLIPS[4]; return { c, local: Math.max(0, t - c.dstStart) };
}
async function prepareSpeaker(t) {
  const { c, local } = clipAt(t);
  const count = Math.max(1, CLIP_FRAME_COUNTS[c.name] || 1);
  let idx = Math.floor(local * FPS + 0.0005);
  idx = clamp(idx, 0, count - 1);
  const p = `work/frames/${c.name}_card/${pad5(idx)}.jpg`;
  SPK.card = await loadCached(p);
  SPK.clip = c.name;
  if (t >= 23.78 && t <= 26.56 && FULL_COUNT) {
    const fi = clamp(Math.floor((t - 23.82) * FPS + 0.0005), 0, FULL_COUNT - 1);
    SPK.full = await loadCached(`work/frames/energy_full/${pad5(fi)}.jpg`);
  } else SPK.full = null;
}

// ---------------------------------------------------------------- background
const STARS = (() => {
  const r = rng(77); const arr = [];
  for (let i = 0; i < 170; i++) arr.push({ x: r() * W, y: r() * 1640, s: 0.5 + r() * 1.9, a: 0.12 + r() * 0.65, ph: r() * 6.28, sp: 0.4 + r() * 1.6, c: r() < 0.14 ? 'cyan' : r() < 0.2 ? 'amber' : 'ink' });
  return arr;
})();
const THEMES = {
  hook: { c1: COL.blue, c2: COL.violet, g1: [810, 330, 760, 0.38], g2: [180, 1500, 760, 0.25], star: 1.0 },
  s1_open: { c1: COL.cyan, c2: COL.amber, g1: [170, 520, 620, 0.26], g2: [900, 1350, 700, 0.22], star: 0.55 },
  s2_gpu: { c1: COL.cyan, c2: COL.lime, g1: [860, 330, 760, 0.28], g2: [110, 1250, 720, 0.18], star: 0.7 },
  s2_size: { c1: COL.lime, c2: COL.cyan, g1: [900, 1250, 760, 0.24], g2: [120, 400, 700, 0.22], star: 0.7 },
  s3_energy: { c1: COL.amber, c2: COL.orange, g1: [760, 780, 720, 0.28], g2: [160, 1320, 700, 0.24], star: 0.6 },
  s3_orbit: { c1: COL.cyan, c2: COL.amber, g1: [180, 330, 620, 0.34], g2: [780, 1280, 760, 0.16], star: 1.0 },
  s3_solar: { c1: COL.lime, c2: COL.amber, g1: [870, 700, 700, 0.24], g2: [140, 1260, 700, 0.16], star: 0.85 },
  s3_heat: { c1: COL.orange, c2: COL.red, g1: [900, 900, 800, 0.4], g2: [120, 300, 600, 0.2], star: 0.2 },
  s3_vacuum: { c1: COL.cyan, c2: COL.orange, g1: [800, 900, 720, 0.25], g2: [160, 1150, 650, 0.2], star: 0.85 },
  s3_radiator: { c1: COL.orange, c2: COL.cyan, g1: [780, 760, 720, 0.26], g2: [180, 1300, 680, 0.16], star: 0.9 },
  s4_cosmic: { c1: COL.violet, c2: COL.blue, g1: [720, 600, 800, 0.3], g2: [140, 1360, 780, 0.25], star: 1.0 },
  s4_recover: { c1: COL.lime, c2: COL.cyan, g1: [780, 700, 760, 0.22], g2: [160, 1320, 700, 0.18], star: 0.85 },
  s4_timeline: { c1: COL.cyan, c2: COL.blue, g1: [820, 420, 760, 0.28], g2: [180, 1280, 720, 0.2], star: 0.9 },
  s4_const: { c1: COL.cyan, c2: COL.lime, g1: [780, 1020, 820, 0.25], g2: [140, 380, 700, 0.2], star: 1.0 },
  s4_future: { c1: COL.blue, c2: COL.cyan, g1: [560, 900, 900, 0.3], g2: [860, 320, 640, 0.2], star: 1.0 },
};
function beatAt(t) {
  for (const [k, b] of Object.entries(BEATS)) if (t >= b[0] && t < b[1]) return k;
  return 's4_future';
}
function drawBackground(ctx, t, beat) {
  const th = THEMES[beat] || THEMES.hook;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#050912'); g.addColorStop(0.5, '#071022'); g.addColorStop(1, '#04070F');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // slow drifting extra glow
  const dx = Math.sin(t * 0.14) * 70, dy = Math.cos(t * 0.11) * 50;
  glow(ctx, th.g1[0] + dx, th.g1[1] + dy, th.g1[2], th.c1, th.g1[3]);
  glow(ctx, th.g2[0] - dx * 0.6, th.g2[1] - dy * 0.5, th.g2[2], th.c2, th.g2[3]);
  // fine grid
  ctx.save();
  ctx.strokeStyle = 'rgba(130,170,255,0.045)'; ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 90) { ctx.beginPath(); ctx.moveTo(x + 0.5, 110); ctx.lineTo(x + 0.5, 1540); ctx.stroke(); }
  for (let y = 110; y <= 1540; y += 90) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }
  ctx.restore();
  // stars
  ctx.save();
  for (const s of STARS) {
    const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
    const a = s.a * th.star * tw;
    ctx.globalAlpha = a;
    ctx.fillStyle = COL[s.c];
    const yy = s.y - ((t * 2.2 + s.ph * 10) % 20 - 10) * 0.28;
    ctx.beginPath(); ctx.arc(s.x, yy, s.s, 0, Math.PI * 2); ctx.fill();
    if (s.s > 1.9) { ctx.globalAlpha = a * 0.5; ctx.fillRect(s.x - s.s * 3.2, yy - 0.5, s.s * 6.4, 1); ctx.fillRect(s.x - 0.5, yy - s.s * 3.2, 1, s.s * 6.4); }
  }
  ctx.restore();
  // occasional shooting stars
  const shots = [[1.05, 820, 150, -1, 0.78], [7.2, 180, 260, 1, 0.62], [15.1, 900, 210, -1, 0.7], [27.6, 240, 420, 1, 0.6], [34.6, 760, 170, -1, 0.8], [46.7, 160, 300, 1, 0.62], [52.9, 900, 250, -1, 0.66], [60.7, 240, 210, 1, 0.6]];
  for (const [ts, x0, y0, dir, dur] of shots) {
    const p = seg(t, ts, ts + dur);
    if (p > 0 && p < 1) {
      const a = Math.sin(p * Math.PI);
      const hx = x0 + dir * 320 * p, hy = y0 + 170 * p;
      const grd = ctx.createLinearGradient(hx, hy, hx - dir * 150, hy - 80);
      grd.addColorStop(0, `rgba(220,242,255,${0.85 * a})`); grd.addColorStop(1, 'rgba(220,242,255,0)');
      ctx.save(); ctx.strokeStyle = grd; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - dir * 150, hy - 80); ctx.stroke(); ctx.restore();
    }
  }
  // readability gradients
  const gt = ctx.createLinearGradient(0, 0, 0, 150); gt.addColorStop(0, 'rgba(3,6,13,0.82)'); gt.addColorStop(1, 'rgba(3,6,13,0)');
  ctx.fillStyle = gt; ctx.fillRect(0, 0, W, 150);
  const gb = ctx.createLinearGradient(0, 1450, 0, H); gb.addColorStop(0, 'rgba(3,6,13,0)'); gb.addColorStop(0.55, 'rgba(3,6,13,0.7)'); gb.addColorStop(1, 'rgba(3,6,13,0.94)');
  ctx.fillStyle = gb; ctx.fillRect(0, 1450, W, H - 1450);
}

// ---------------------------------------------------------------- persistent chrome
function drawHeader(ctx, t, o = {}) {
  const alpha = o.alpha === undefined ? 1 : o.alpha;
  const acc = o.accent || COL.cyan;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha *= alpha;
  // logo mark
  const cx = 86, cy = 76;
  ctx.save();
  ctx.lineWidth = 2.4; ctx.strokeStyle = acc; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.55); ctx.strokeStyle = COL.lime; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(0, 0, 24, 9, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.arc(cx, cy, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  txt(ctx, '轨道算力', 124, 82, { font: '700 27px SCB', fill: COL.ink });
  txt(ctx, 'ORBITAL COMPUTE', 126, 105, { font: '600 13px MONO', fill: COL.muted, ls: '3px' });
  // right
  txt(ctx, 'EP.01', 1016, 82, { font: '700 20px MONO', fill: COL.soft, align: 'right', ls: '2px' });
  txt(ctx, 'AI × SPACE', 1016, 105, { font: '600 12px MONO', fill: COL.dim, align: 'right', ls: '2.5px' });
  ctx.restore();
}
function drawFooter(ctx, t) {
  // footer labels + progress
  txt(ctx, 'ORBITAL COMPUTE · 太空算力观察', 56, 1862, { font: '600 15px MONO', fill: 'rgba(143,163,196,0.72)', ls: '2px' });
  txt(ctx, `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`, 1024, 1862, { font: '600 16px MONO', fill: 'rgba(201,214,236,0.78)', align: 'right', ls: '1.5px' });
  const y = 1894, h = 5;
  ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(0, y, W, h);
  const p = clamp(t / DURATION, 0, 1);
  const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, COL.cyan); g.addColorStop(0.55, COL.cyan); g.addColorStop(1, COL.lime);
  ctx.fillStyle = g; ctx.fillRect(0, y, W * p, h);
  glow(ctx, W * p, y + 2, 34, COL.cyan, 0.45);
  // tick marks at scene beats
  ctx.fillStyle = 'rgba(5,9,18,0.62)';
  for (const b of Object.values(BEATS)) { if (b[0] > 0.1) ctx.fillRect((b[0] / DURATION) * W - 1, y, 2, h); }
}
function chapterPill(ctx, t, num, label, accent, o = {}) {
  const x = o.x === undefined ? 64 : o.x;
  const y = o.y === undefined ? 122 : o.y;
  const a = o.alpha === undefined ? 1 : o.alpha;
  if (a <= 0.001) return;
  const numW = measure(ctx, num, '700 19px MONO', '1px');
  const labW = measure(ctx, label, '600 24px SCM');
  const w = 46 + numW + 18 + labW + 22, h = 46;
  ctx.save(); if (a < 1) ctx.globalAlpha *= a;
  rr(ctx, x, y, w, h, 23);
  ctx.fillStyle = 'rgba(11,21,40,0.72)'; ctx.fill();
  ctx.strokeStyle = rgba(accent, 0.36); ctx.lineWidth = 1.4; ctx.stroke();
  glow(ctx, x + 24, y + h / 2, 16, accent, 0.55);
  ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(x + 21, y + h / 2, 4.2, 0, Math.PI * 2); ctx.fill();
  txt(ctx, num, x + 34, y + 30, { font: '700 19px MONO', fill: accent, ls: '1px' });
  const nw = measure(ctx, num, '700 19px MONO', '1px');
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(x + 34 + nw + 5, y + 14, 1.5, 18);
  txt(ctx, label, x + 34 + nw + 17, y + 31, { font: '600 24px SCM', fill: COL.ink });
  ctx.restore();
}
function footnote(ctx, text, o = {}) {
  const x = o.x === undefined ? 64 : o.x, y = o.y === undefined ? 1482 : o.y;
  const a = o.alpha === undefined ? 1 : o.alpha;
  if (a <= 0.001) return;
  txt(ctx, text, x, y, { font: '500 18px SC', fill: 'rgba(143,163,196,0.78)', alpha: a, ls: '0.4px' });
}

// ---------------------------------------------------------------- captions
function drawCaptions(ctx, t) {
  let cap = null;
  for (const c of CAPS) if (t >= c.start - 0.001 && t < c.end) { cap = c; break; }
  if (!cap) return;
  const aIn = seg(t, cap.start, cap.start + 0.11), aOut = 1 - seg(t, cap.end - 0.10, cap.end);
  const alpha = smooth(aIn) * smooth(aOut);
  if (alpha <= 0.001) return;
  const theme = cap.theme || 'lime';
  const defHl = theme === 'heat' ? '#FF8A3D' : theme === 'cold' ? '#7EE7FF' : COL.lime;
  const maxTextW = 838;
  let size = 58;
  const wOf = (z) => cap.parts.reduce((s, p) => s + measure(ctx, p.t, p.hl ? `900 ${z}px SCK` : `700 ${z}px SCB`), 0);
  while (size > 42 && wOf(size) > maxTextW) size -= 1;
  const tw = wOf(size);
  const pillW = Math.min(956, Math.round(tw + 96));
  const pillH = 104;
  const cx = W / 2;
  const slide = (1 - easeOut(seg(t, cap.start, cap.start + 0.18))) * 24;
  const y = 1722 - pillH + slide;
  ctx.save();
  ctx.globalAlpha = alpha;
  // pill
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 10;
  rr(ctx, cx - pillW / 2, y, pillW, pillH, 28);
  const g = ctx.createLinearGradient(cx - pillW / 2, y, cx + pillW / 2, y + pillH);
  g.addColorStop(0, 'rgba(7,13,27,0.92)'); g.addColorStop(1, 'rgba(10,19,36,0.88)');
  ctx.fillStyle = g; ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  rr(ctx, cx - pillW / 2 + 0.75, y + 0.75, pillW - 1.5, pillH - 1.5, 28);
  ctx.strokeStyle = 'rgba(170,205,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
  // left accent bar
  const barC = theme === 'heat' ? COL.orange : theme === 'cold' ? COL.cyan : COL.lime;
  const bg = ctx.createLinearGradient(0, y + 22, 0, y + pillH - 22); bg.addColorStop(0, barC); bg.addColorStop(1, rgba(barC, 0.25));
  ctx.fillStyle = bg; rr(ctx, cx - pillW / 2 + 18, y + 24, 5, pillH - 48, 2.5); ctx.fill();
  // text
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  let x = cx - tw / 2;
  const by = y + pillH / 2 + size * 0.345;
  for (const p of cap.parts) {
    const font = p.hl ? `900 ${size}px SCK` : `700 ${size}px SCB`;
    setFont(ctx, font, '0.5px');
    ctx.fillStyle = p.hl ? (p.c || defHl) : '#F7FAFF';
    ctx.fillText(p.t, x, by);
    x += ctx.measureText(p.t).width;
  }
  ctx.restore();
}

// ---------------------------------------------------------------- transitions
const MAJOR_WIPES = [
  [2.40, COL.cyan], [8.70, COL.cyan], [13.35, COL.amber], [26.44, COL.cyan], [33.76, COL.violet],
  [45.02, COL.cyan], [49.88, COL.cyan], [58.72, COL.cyan], [63.51, COL.lime],
];
function drawWipes(ctx, t) {
  for (const [tb, col] of MAJOR_WIPES) {
    const p = seg(t, tb - 0.11, tb + 0.25);
    if (p <= 0 || p >= 1) continue;
    const x = -260 + easeInOut(p) * (W + 520);
    ctx.save();
    const g = ctx.createLinearGradient(x - 300, 0, x + 40, 0);
    g.addColorStop(0, 'rgba(4,8,17,0)'); g.addColorStop(0.72, 'rgba(4,8,17,0.72)'); g.addColorStop(0.93, 'rgba(5,10,20,0.96)'); g.addColorStop(1, 'rgba(5,10,20,0.96)');
    ctx.fillStyle = g; ctx.fillRect(x - 300, 0, 340, H);
    const lg = ctx.createLinearGradient(0, 140, 0, H - 100);
    lg.addColorStop(0, rgba(col, 0)); lg.addColorStop(0.2, rgba(col, 0.95)); lg.addColorStop(0.8, rgba('#FFFFFF', 0.95)); lg.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = lg; ctx.shadowColor = col; ctx.shadowBlur = 28;
    ctx.fillRect(x + 20, 130, 4, H - 230);
    ctx.shadowBlur = 0;
    ctx.fillStyle = rgba(col, 0.5); ctx.fillRect(x + 38, 160, 1.5, H - 320);
    ctx.fillStyle = rgba('#FFFFFF', 0.12); ctx.fillRect(x - 130, 0, 1.5, H);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- generic visuals
function drawEarth(ctx, cx, cy, R, o = {}) {
  const a = o.alpha === undefined ? 1 : o.alpha;
  if (a <= 0.001) return;
  const lightX = o.lightX === undefined ? -0.55 : o.lightX, lightY = o.lightY === undefined ? -0.55 : o.lightY;
  ctx.save();
  if (a < 1) ctx.globalAlpha *= a;
  // atmosphere glow
  const rim = o.rim || COL.cyan;
  glow(ctx, cx, cy, R * 1.5, rim, 0.22);
  // space crescent halo
  const halo = ctx.createRadialGradient(cx, cy, R * 0.94, cx, cy, R * 1.15);
  halo.addColorStop(0, rgba(rim, 0.0)); halo.addColorStop(0.45, rgba(rim, 0.42)); halo.addColorStop(1, rgba(rim, 0));
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.15, 0, Math.PI * 2); ctx.fill();
  // globe
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  if (IMG.earth) {
    const s = R * 2.12;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(o.rot || 0);
    ctx.drawImage(IMG.earth, -s / 2, -s / 2, s, s);
    ctx.restore();
  } else {
    ctx.fillStyle = '#12305C'; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  }
  // tone down photo, cool tint
  ctx.fillStyle = o.tint || 'rgba(5,14,34,0.24)'; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  // terminator shading
  const lx = cx + lightX * R, ly = cy + lightY * R;
  const shade = ctx.createRadialGradient(lx, ly, R * 0.2, cx - lightX * R * 0.35, cy - lightY * R * 0.35, R * 1.85);
  shade.addColorStop(0, 'rgba(2,5,14,0)'); shade.addColorStop(0.5, 'rgba(2,5,14,0.3)'); shade.addColorStop(0.82, 'rgba(2,5,14,0.82)'); shade.addColorStop(1, 'rgba(2,5,14,0.95)');
  ctx.fillStyle = shade; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  // subtle lat/long arcs
  ctx.strokeStyle = rgba(COL.cyan, 0.14); ctx.lineWidth = Math.max(1, R * 0.006);
  for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(cx, cy, R * Math.abs(Math.cos(k * 0.32 + 0.2)), R, 0, 0, Math.PI * 2); ctx.stroke(); }
  for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.ellipse(cx, cy, R, R * 0.34 * (k + 1.5) * 0.4, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
  // rim stroke
  ctx.save(); ctx.strokeStyle = rgba(rim, 0.7); ctx.lineWidth = 2.2; ctx.shadowColor = rim; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  ctx.restore();
}
function drawSun(ctx, cx, cy, R, t, o = {}) {
  const a = o.alpha === undefined ? 1 : o.alpha;
  if (a <= 0.001) return;
  ctx.save(); if (a < 1) ctx.globalAlpha *= a;
  // ray beams
  const rays = o.rays === undefined ? 12 : o.rays;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.06);
  for (let i = 0; i < rays; i++) {
    const ang = (i / rays) * Math.PI * 2;
    const len = R * (1.45 + 0.35 * Math.sin(t * 1.6 + i * 1.7));
    const grd = ctx.createLinearGradient(Math.cos(ang) * R * 0.9, Math.sin(ang) * R * 0.9, Math.cos(ang) * len, Math.sin(ang) * len);
    grd.addColorStop(0, 'rgba(255,196,90,0.42)'); grd.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.strokeStyle = grd; ctx.lineWidth = i % 2 ? 3 : 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(Math.cos(ang) * R * 0.95, Math.sin(ang) * R * 0.95); ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len); ctx.stroke();
  }
  ctx.restore();
  glow(ctx, cx, cy, R * 2.3, COL.amber, 0.45);
  glow(ctx, cx, cy, R * 1.45, COL.orange, 0.5);
  // disc clipped
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  if (IMG.sun) { const s = R * 2.08; ctx.drawImage(IMG.sun, cx - s / 2, cy - s / 2, s, s); }
  else { ctx.fillStyle = '#FF9A3C'; ctx.fillRect(cx - R, cy - R, R * 2, R * 2); }
  const hot = ctx.createRadialGradient(cx - R * 0.1, cy - R * 0.1, 0, cx, cy, R);
  hot.addColorStop(0, 'rgba(255,246,200,0.55)'); hot.addColorStop(0.5, 'rgba(255,170,60,0.18)'); hot.addColorStop(1, 'rgba(255,80,20,0.25)');
  ctx.fillStyle = hot; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,224,160,0.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
function drawSatellite(ctx, x, y, s, rot, t, o = {}) {
  const a = o.alpha === undefined ? 1 : o.alpha;
  if (a <= 0.001) return;
  const acc = o.accent || COL.cyan;
  ctx.save();
  if (a < 1) ctx.globalAlpha *= a;
  ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(s, s);
  if (o.glow !== false) glow(ctx, 0, 0, 150, acc, 0.28 * (o.glowA === undefined ? 1 : o.glowA));
  // wings
  const wingGrad = ctx.createLinearGradient(0, -20, 0, 20);
  wingGrad.addColorStop(0, '#1D5EA8'); wingGrad.addColorStop(1, '#0F3366');
  for (const dir of [-1, 1]) {
    const x0 = dir > 0 ? 34 : -34 - 82;
    rr(ctx, x0, -21, 82, 42, 5); ctx.fillStyle = wingGrad; ctx.fill();
    ctx.strokeStyle = rgba(acc, 0.75); ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = rgba(COL.cyan, 0.45); ctx.lineWidth = 1.1;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x0 + i * 20.5, -20); ctx.lineTo(x0 + i * 20.5, 20); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x0 + 2, 0); ctx.lineTo(x0 + 80, 0); ctx.stroke();
    ctx.strokeStyle = rgba(COL.steel, 0.8); ctx.lineWidth = 3; line(ctx, dir * 27, 0, dir * 36, 0);
  }
  // body
  rr(ctx, -27, -27, 54, 54, 10);
  const bg = ctx.createLinearGradient(-27, -27, 27, 27); bg.addColorStop(0, '#172A4E'); bg.addColorStop(1, '#081224');
  ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = acc; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.strokeStyle = rgba(COL.cyan, 0.4); ctx.lineWidth = 1.1;
  line(ctx, -16, -14, 16, -14); line(ctx, -16, -4, 16, -4); line(ctx, -16, 6, 8, 6);
  ctx.fillStyle = COL.lime; ctx.beginPath(); ctx.arc(-14, 15, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rgba(COL.cyan, 0.8); ctx.beginPath(); ctx.arc(-3, 15, 2.4, 0, Math.PI * 2); ctx.fill();
  // dish
  ctx.save(); ctx.translate(8, -34); ctx.rotate(-0.5);
  ctx.fillStyle = '#142649'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = rgba(COL.ink, 0.85); line(ctx, 0, 0, 11, -8); ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.arc(11, -8, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // antenna beacon
  const bl = 0.35 + 0.65 * pulse(t, 1.2);
  glow(ctx, 0, -42, 22, COL.lime, 0.5 * bl);
  ctx.fillStyle = COL.lime; ctx.beginPath(); ctx.arc(0, -42, 3, 0, Math.PI * 2); ctx.fill();
  if (o.label) {
    ctx.font = '600 17px MONO'; ctx.fillStyle = COL.soft; ctx.textAlign = 'left';
  }
  ctx.restore();
}
function drawFan(ctx, cx, cy, R, angle, o = {}) {
  const a = o.alpha === undefined ? 1 : o.alpha;
  if (a <= 0.001) return;
  const acc = o.accent || COL.cyan;
  ctx.save(); if (a < 1) ctx.globalAlpha *= a;
  ctx.translate(cx, cy);
  glow(ctx, 0, 0, R * 1.55, acc, 0.16);
  // housing
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2);
  const hg = ctx.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R);
  hg.addColorStop(0, 'rgba(22,38,66,0.95)'); hg.addColorStop(1, 'rgba(6,12,24,0.97)');
  ctx.fillStyle = hg; ctx.fill();
  ctx.strokeStyle = rgba(acc, 0.5); ctx.lineWidth = 3; ctx.stroke();
  // outer tick ring
  ctx.save(); ctx.rotate(angle * 0.25);
  ctx.strokeStyle = rgba(acc, 0.35); ctx.lineWidth = 2;
  for (let i = 0; i < 36; i++) { const an = (i / 36) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(an) * (R - 14), Math.sin(an) * (R - 14)); ctx.lineTo(Math.cos(an) * (R - (i % 3 === 0 ? 2 : 7)), Math.sin(an) * (R - (i % 3 === 0 ? 2 : 7))); ctx.stroke(); }
  ctx.restore();
  // motion arcs
  ctx.save(); ctx.rotate(angle * 0.8);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = rgba(acc, 0.28 - i * 0.06); ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, R - 34 - i * 5, i * 2.1, i * 2.1 + 0.85); ctx.stroke();
  }
  ctx.restore();
  // blades
  ctx.save(); ctx.rotate(angle);
  ctx.beginPath(); ctx.arc(0, 0, R - 26, 0, Math.PI * 2); ctx.clip();
  const n = 5;
  for (let i = 0; i < n; i++) {
    ctx.save(); ctx.rotate((i / n) * Math.PI * 2);
    const bg = ctx.createLinearGradient(0, 0, 0, -(R - 24));
    bg.addColorStop(0, '#3B5C8C'); bg.addColorStop(1, 'rgba(160,205,255,0.85)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(R * 0.28, -R * 0.42, R * 0.58, -R * 0.8);
    ctx.quadraticCurveTo(R * 0.12, -R * 0.86, -R * 0.04, -R * 0.2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(COL.ink, 0.25); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  // hub
  const hub = ctx.createRadialGradient(-6, -6, 2, 0, 0, R * 0.26);
  hub.addColorStop(0, '#D8E9FF'); hub.addColorStop(0.45, '#4E6CA0'); hub.addColorStop(1, '#0D1930');
  ctx.fillStyle = hub; ctx.beginPath(); ctx.arc(0, 0, R * 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rgba(acc, 0.8); ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawBits(ctx, x, y, s, bits, o = {}) {
  // small 2-row bit ribbon
  const a = o.alpha === undefined ? 1 : o.alpha;
  const col = o.color || COL.cyan;
  ctx.save(); if (a < 1) ctx.globalAlpha *= a;
  txt(ctx, bits, x, y, { font: `700 ${s}px MONO`, fill: col, ls: '4px', align: o.align || 'left' });
  ctx.restore();
}
function drawIsoRack(ctx, cx, baseY, w, h, d, o = {}) {
  // simple isometric tower: front face, right side face, top face
  const grow = o.grow === undefined ? 1 : o.grow;
  if (grow <= 0.001) return;
  const a = o.alpha === undefined ? 1 : o.alpha;
  ctx.save(); if (a < 1) ctx.globalAlpha *= a;
  ctx.translate(cx, baseY); ctx.scale(1, grow); ctx.translate(-cx, -baseY);
  const acc = o.accent || COL.cyan;
  const dx = d, dy = -d * 0.52;
  const x0 = cx - w / 2, x1 = cx + w / 2, yT = baseY - h, yB = baseY;
  if (o.glow !== false) glow(ctx, cx, baseY - h * 0.5, Math.max(w, h) * 0.95, acc, 0.18);
  // top face
  poly(ctx, [[x0, yT], [x0 + dx, yT + dy], [x1 + dx, yT + dy], [x1, yT]]);
  ctx.fillStyle = o.topFill || rgba(acc, 0.28); ctx.fill();
  ctx.strokeStyle = rgba(acc, 0.7); ctx.lineWidth = 2; ctx.stroke();
  // side face
  poly(ctx, [[x1, yT], [x1 + dx, yT + dy], [x1 + dx, yB + dy], [x1, yB]]);
  const sg = ctx.createLinearGradient(x1, yT, x1 + dx, yB);
  sg.addColorStop(0, o.side1 || 'rgba(18,35,64,0.94)'); sg.addColorStop(1, o.side2 || 'rgba(7,15,30,0.96)');
  ctx.fillStyle = sg; ctx.fill(); ctx.strokeStyle = rgba(acc, 0.38); ctx.lineWidth = 1.6; ctx.stroke();
  // front face
  rr(ctx, x0, yT, w, h, 10);
  const fg = ctx.createLinearGradient(x0, yT, x1, yB);
  fg.addColorStop(0, o.front1 || 'rgba(19,37,68,0.98)'); fg.addColorStop(1, o.front2 || 'rgba(7,15,30,0.98)');
  ctx.fillStyle = fg; ctx.fill(); ctx.strokeStyle = rgba(acc, 0.78); ctx.lineWidth = o.lw || 2.4; ctx.stroke();
  // trays
  const n = o.trays || 7, pad = w * 0.1, gap = h * 0.028, th = (h - pad * 1.4 - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const ty = yT + pad * 0.8 + i * (th + gap);
    rr(ctx, x0 + pad, ty, w - pad * 2, th, 5);
    ctx.fillStyle = i === (o.hotRow === undefined ? -1 : o.hotRow) ? rgba(COL.orange, o.hotA === undefined ? 0.3 : o.hotA) : 'rgba(255,255,255,0.055)'; ctx.fill();
    ctx.strokeStyle = 'rgba(160,200,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
    // leds
    const blink = pulse(o.t || 0, 1.1 + i * 0.17, i) > 0.35;
    ctx.fillStyle = i === (o.hotRow === undefined ? -1 : o.hotRow) ? COL.orange : (blink ? acc : rgba(acc, 0.25));
    ctx.beginPath(); ctx.arc(x0 + pad + 8, ty + th / 2, Math.max(2, th * 0.13), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgba(acc, 0.5); ctx.fillRect(x0 + pad + 18, ty + th * 0.39, (w - pad * 2) * 0.42, Math.max(1.5, th * 0.16));
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x0 + pad + 18, ty + th * 0.62, (w - pad * 2) * 0.2, Math.max(1, th * 0.1));
  }
  // side face detail
  ctx.strokeStyle = 'rgba(160,200,255,0.16)'; ctx.lineWidth = 1.2;
  for (let i = 1; i < 6; i++) { const yy = yT + (h * i) / 6; line(ctx, x1 + 2, yy, x1 + dx - 2, yy + dy); }
  if (o.cap) {
    txt(ctx, o.cap, cx, yB + 58, { font: '700 36px SCB', fill: COL.ink, align: 'center' });
  }
  ctx.restore();
}
function drawSolarPanelProp(ctx, cx, cy, s, o = {}) {
  // 3/4 view solar panel, centered
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.rotate((o.tilt || -12) * Math.PI / 180);
  const a = o.alpha === undefined ? 1 : o.alpha; if (a < 1) ctx.globalAlpha *= a;
  const w = 230, h = 140, sk = 0.32, dp = 20;
  // panel frame corners
  const pts = [[-w / 2, -h / 2 + sk * w / 2], [w / 2, -h / 2 - sk * w / 2], [w / 2, h / 2 - sk * w / 2], [-w / 2, h / 2 + sk * w / 2]];
  // thickness
  poly(ctx, [pts[3], pts[2], [pts[2][0], pts[2][1] + dp], [pts[3][0], pts[3][1] + dp]]);
  ctx.fillStyle = 'rgba(8,18,38,0.95)'; ctx.fill(); ctx.strokeStyle = rgba(COL.cyan, 0.45); ctx.lineWidth = 2; ctx.stroke();
  const pg = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  pg.addColorStop(0, o.c1 || '#123A78'); pg.addColorStop(0.5, o.c2 || '#1B65B8'); pg.addColorStop(1, o.c3 || '#0E2E60');
  poly(ctx, pts); ctx.fillStyle = pg; ctx.fill();
  ctx.strokeStyle = o.glowEdge ? rgba(o.accent || COL.cyan, 0.95) : 'rgba(150,205,255,0.8)'; ctx.lineWidth = 3; ctx.stroke();
  // grid lines (bilinear interpolation)
  const bil = (u, v) => {
    const ax = lerp(pts[0][0], pts[1][0], u), ay = lerp(pts[0][1], pts[1][1], u);
    const bx = lerp(pts[3][0], pts[2][0], u), by = lerp(pts[3][1], pts[2][1], u);
    return [lerp(ax, bx, v), lerp(ay, by, v)];
  };
  ctx.strokeStyle = rgba(COL.cyan, 0.42); ctx.lineWidth = 1.4;
  for (let i = 1; i < 6; i++) { const p1 = bil(i / 6, 0), p2 = bil(i / 6, 1); line(ctx, p1[0], p1[1], p2[0], p2[1]); }
  for (let j = 1; j < 4; j++) { const p1 = bil(0, j / 4), p2 = bil(1, j / 4); line(ctx, p1[0], p1[1], p2[0], p2[1]); }
  // specular sweep
  if (o.shine !== undefined) {
    ctx.save(); poly(ctx, pts); ctx.clip();
    const sx = -w + (w * 2.2) * o.shine;
    const sg = ctx.createLinearGradient(sx - 50, 0, sx + 50, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.38)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(-w, -h, w * 2, h * 2.4); ctx.restore();
  }
  // stand
  if (o.stand !== false) {
    ctx.strokeStyle = 'rgba(160,190,230,0.55)'; ctx.lineWidth = 5; line(ctx, 0, h / 2 + dp, 0, h / 2 + dp + 38);
    ctx.strokeStyle = 'rgba(160,190,230,0.4)'; ctx.lineWidth = 3; line(ctx, -32, h / 2 + dp + 38, 32, h / 2 + dp + 38);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- PiP
function drawPiP(ctx, t, o = {}) {
  const x = o.x === undefined ? 706 : o.x, y = o.y === undefined ? 112 : o.y, w = o.w || 318, h = o.h || 400;
  const a = o.alpha === undefined ? 1 : o.alpha;
  if (a <= 0.001) return;
  const acc = o.accent || COL.cyan;
  const k = o.enter === undefined ? 1 : o.enter;
  const scale = 0.92 + 0.08 * easeOutBack(clamp(k));
  ctx.save();
  ctx.globalAlpha *= a * clamp(k * 1.5);
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(scale, scale); ctx.translate(-x - w / 2, -y - h / 2);
  const r = 30;
  // shadow + glow
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 16;
  rr(ctx, x, y, w, h, r); ctx.fillStyle = '#0B1426'; ctx.fill(); ctx.restore();
  glow(ctx, x + w * 0.5, y + h * 0.5, w * 1.15, acc, 0.14);
  // image
  ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip();
  if (SPK.card) {
    // source 1200x868 -> crop aspect w/h around center x, full height
    const srcAR = 1200 / 868, dstAR = w / h;
    let sx = 0, sy = 0, sw = 1200, sh = 868;
    if (srcAR > dstAR) { sw = 868 * dstAR; sx = (1200 - sw) / 2; } else { sh = 1200 / dstAR; sy = 0; }
    const zoom = 1 + 0.045 * smooth(seg(t, 63.5, 66.6));
    const dw = w * zoom, dh = h * zoom, dx = x - (dw - w) / 2, dy = y - (dh - h) / 2 - (zoom - 1) * h * 0.18;
    ctx.drawImage(SPK.card, sx, sy, sw, sh, dx, dy, dw, dh);
  }
  // subtle overlays
  const vg = ctx.createLinearGradient(0, y, 0, y + h);
  vg.addColorStop(0, 'rgba(4,8,16,0.16)'); vg.addColorStop(0.5, 'rgba(4,8,16,0)'); vg.addColorStop(1, 'rgba(4,8,16,0.66)');
  ctx.fillStyle = vg; ctx.fillRect(x, y, w, h);
  const ig = ctx.createRadialGradient(x + w / 2, y + h * 0.45, w * 0.25, x + w / 2, y + h * 0.5, w * 0.8);
  ig.addColorStop(0, 'rgba(0,0,0,0)'); ig.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = ig; ctx.fillRect(x, y, w, h);
  // entry sweep
  if (k < 1) {
    const p = 1 - k; const sx2 = x - w + (w * 2.4) * p;
    const sg = ctx.createLinearGradient(sx2 - 60, 0, sx2 + 60, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, `rgba(255,255,255,${0.28 * (1 - p)})`); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
  // border
  ctx.save(); rr(ctx, x + 1, y + 1, w - 2, h - 2, r - 1);
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, rgba(acc, 0.9)); bg.addColorStop(0.45, 'rgba(255,255,255,0.25)'); bg.addColorStop(1, rgba(acc, 0.28));
  ctx.strokeStyle = bg; ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore();
  // badge
  const bx = x + 16, by = y + h - 50;
  rr(ctx, bx, by, 132, 36, 18); ctx.fillStyle = 'rgba(5,10,20,0.72)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1; ctx.stroke();
  const pl = 0.45 + 0.55 * pulse(t, 0.9);
  glow(ctx, bx + 20, by + 18, 15, acc, 0.6 * pl);
  ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(bx + 20, by + 18, 4.6, 0, Math.PI * 2); ctx.fill();
  txt(ctx, o.label || '讲解中', bx + 33, by + 25, { font: '600 19px SCM', fill: COL.ink });
  // corner ticks
  ctx.strokeStyle = rgba(acc, 0.7); ctx.lineWidth = 3; ctx.lineCap = 'round';
  line(ctx, x - 8, y + 26, x - 8, y + 8); line(ctx, x - 8, y + 8, x + 10, y + 8);
  line(ctx, x + w + 8, y + h - 26, x + w + 8, y + h - 8); line(ctx, x + w + 8, y + h - 8, x + w - 10, y + h - 8);
  ctx.restore();
}

// ---------------------------------------------------------------- scene: HOOK (0 - 2.40)
function drawHook(ctx, t) {
  const u = t / 2.4;
  // earth horizon rising at bottom
  ctx.save();
  const ey = 1960 - 120 * easeOut(seg(t, 0.0, 1.8));
  const eg = ctx.createLinearGradient(0, 1450, 0, 1920); eg.addColorStop(0, 'rgba(5,10,20,0)'); eg.addColorStop(1, 'rgba(4,8,16,0.9)');
  // huge earth limb circle
  ctx.save(); ctx.beginPath(); ctx.arc(760, 2050, 820, 0, Math.PI * 2); ctx.clip();
  if (IMG.earth) { ctx.drawImage(IMG.earth, 760 - 860, 2050 - 860, 1720, 1720); }
  ctx.fillStyle = 'rgba(4,12,28,0.55)'; ctx.fillRect(0, 1200, W, 720);
  const night = ctx.createLinearGradient(0, 1220, 0, 1600); night.addColorStop(0, 'rgba(3,8,18,0.2)'); night.addColorStop(1, 'rgba(3,8,18,0.96)');
  ctx.fillStyle = night; ctx.fillRect(0, 1200, W, 720);
  ctx.restore();
  ctx.save(); ctx.strokeStyle = rgba(COL.cyan, 0.85); ctx.lineWidth = 3; ctx.shadowColor = COL.cyan; ctx.shadowBlur = 30;
  ctx.beginPath(); ctx.arc(760, 2050, 820, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); ctx.restore();
  ctx.restore();
  // orbit lines
  ctx.save();
  ctx.translate(540, 1040);
  for (let i = 0; i < 3; i++) {
    ctx.save(); ctx.rotate(-0.35 + i * 0.32);
    ctx.strokeStyle = rgba(i === 0 ? COL.cyan : i === 1 ? COL.violet : COL.lime, 0.28 - i * 0.05); ctx.lineWidth = 2;
    ctx.setLineDash([i === 1 ? 10 : 0, 14]);
    ctx.beginPath(); ctx.ellipse(0, 0, 500 + i * 55, 180 + i * 32, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  // satellite crossing
  const sp = easeInOut(seg(t, 0.1, 2.4));
  const sx = lerp(170, 810, sp), sy = 1130 - 310 * Math.sin(sp * Math.PI * 0.9) + 150 * sp;
  drawSatellite(ctx, sx, sy, 1.35, -0.22 + sp * 0.36, t, { accent: COL.cyan, glowA: 1.2 });
  // trailing arc
  ctx.save(); ctx.strokeStyle = rgba(COL.cyan, 0.32); ctx.lineWidth = 2.5; ctx.setLineDash([3, 12]); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(120, 1180); ctx.quadraticCurveTo(480, 760, 880, 1240); ctx.stroke(); ctx.restore();
  // big title
  ctx.save();
  const tx = 76;
  // kicker pill
  const pa = anim(t, 0.05, 0.45);
  ctx.save(); ctx.globalAlpha = pa; ctx.translate(0, (1 - easeOut(anim(t, 0.05, 0.45))) * 18);
  rr(ctx, tx, 300, 290, 54, 27); ctx.fillStyle = 'rgba(10,20,40,0.72)'; ctx.fill();
  ctx.strokeStyle = rgba(COL.cyan, 0.45); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.arc(tx + 26, 327, 5, 0, Math.PI * 2); ctx.fill();
  txt(ctx, 'NVIDIA × SpaceX', tx + 42, 336, { font: '700 26px SG', fill: COL.ink, ls: '0.8px' });
  ctx.restore();
  // line 1
  const a1 = anim(t, 0.16, 0.55, easeOutExpo);
  ctx.save(); ctx.globalAlpha = clamp(a1 * 1.4);
  const y1 = 520;
  ctx.save(); ctx.beginPath(); ctx.rect(tx - 10, y1 - 150, 900, 180); ctx.clip();
  txt(ctx, '把 AI 机房', tx, y1 + (1 - a1) * 150, { font: '900 132px SCK', fill: COL.ink, shadow: { color: 'rgba(0,0,0,0.5)', blur: 30, y: 8 } });
  ctx.restore(); ctx.restore();
  // line 2
  const a2 = anim(t, 0.40, 0.58, easeOutExpo);
  ctx.save(); ctx.globalAlpha = clamp(a2 * 1.4);
  const y2 = 710;
  ctx.save(); ctx.beginPath(); ctx.rect(tx - 10, y2 - 180, 960, 215); ctx.clip();
  const tg = ctx.createLinearGradient(tx, y2 - 140, tx + 700, y2);
  tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(0.45, COL.cyan); tg.addColorStop(1, COL.lime);
  txt(ctx, '送上太空', tx - 4, y2 + (1 - a2) * 170, { font: '900 170px SCK', fill: tg, shadow: { color: rgba(COL.cyan, 0.45), blur: 36, y: 6 } });
  ctx.restore(); ctx.restore();
  // accent underline
  const ul = easeOut(seg(t, 0.78, 1.35));
  ctx.save(); ctx.strokeStyle = COL.lime; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.shadowColor = COL.lime; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.moveTo(tx + 6, 748); ctx.lineTo(tx + 6 + 320 * ul, 748); ctx.stroke(); ctx.restore();
  // sub info chips
  const c1 = anim(t, 0.95, 0.5);
  if (c1 > 0) {
    ctx.save(); ctx.globalAlpha = c1;
    const cy = 812 + (1 - easeOut(c1)) * 16;
    const chips = [['72 颗 GPU', COL.lime], ['体积 1/3', COL.cyan], ['最早 2027', COL.amber]];
    let x = tx;
    for (const [label, colr] of chips) {
      const w = measure(ctx, label, '700 26px SCB') + 54;
      rr(ctx, x, cy, w, 52, 26); ctx.fillStyle = 'rgba(10,20,40,0.72)'; ctx.fill();
      ctx.strokeStyle = rgba(colr, 0.5); ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = colr; ctx.beginPath(); ctx.arc(x + 22, cy + 26, 4.5, 0, Math.PI * 2); ctx.fill();
      txt(ctx, label, x + 36, cy + 35, { font: '700 26px SCB', fill: COL.ink });
      x += w + 14;
    }
    ctx.restore();
  }
  ctx.restore();
  // tagline bottom (above captions area / footer)
  const ta = anim(t, 1.25, 0.55);
  txt(ctx, '轨道数据中心 · 一次讲清', 540, 1460, { font: '600 28px SCM', fill: rgba(COL.ice || COL.soft, 0.9), align: 'center', alpha: ta, ls: '6px' });
}

// ---------------------------------------------------------------- scene 1: OPENING (2.40 - 8.70)
function brandTile(ctx, x, y, w, h, name, sub, accent, t, k, iconName, iconCol) {
  if (k <= 0.001) return;
  const e = easeOutBack(clamp(k));
  ctx.save();
  ctx.globalAlpha = clamp(k * 1.6);
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(0.88 + 0.12 * e, 0.88 + 0.12 * e); ctx.translate(-x - w / 2, -y - h / 2);
  glass(ctx, x, y, w, h, 22, { fill1: 'rgba(17,30,55,0.95)', fill2: 'rgba(8,16,32,0.95)', stroke: rgba(accent, 0.55), shadow: { color: rgba(accent, 0.25), blur: 26, y: 8 } });
  glow(ctx, x + 42, y + h / 2, 34, accent, 0.3);
  ic(ctx, iconName, iconCol || accent, x + 24, y + h / 2 - 20, 40);
  txt(ctx, name, x + 78, y + 51, { font: '700 40px SG', fill: COL.ink, ls: '0.5px' });
  txt(ctx, sub, x + 79, y + 78, { font: '600 18px SCM', fill: COL.muted });
  ctx.restore();
}
function drawScene1(ctx, t) {
  const t0 = 2.40, T0 = BEATS.s1_open[0], T1 = BEATS.s1_open[1];
  // presenter card (large)
  const ca = anim(t, t0, 0.5);
  const cx = 64, cy = 124 + (1 - easeOut(ca)) * 36, cw = 952, ch = 648;
  ctx.save(); ctx.globalAlpha = ca;
  // warm glow behind card
  glow(ctx, 540, cy + ch / 2, 560, COL.amber, 0.18);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 44; ctx.shadowOffsetY = 18;
  rr(ctx, cx, cy, cw, ch, 36); ctx.fillStyle = '#0B1426'; ctx.fill(); ctx.restore();
  ctx.save(); rr(ctx, cx, cy, cw, ch, 36); ctx.clip();
  if (SPK.card) {
    const srcAR = 1200 / 868, dstAR = cw / ch;
    let sx = 0, sy = 0, sw = 1200, sh = 868;
    if (srcAR > dstAR) { sw = 868 * dstAR; sx = (1200 - sw) / 2; } else { sh = 1200 / dstAR; sy = 0; }
    ctx.drawImage(SPK.card, sx, sy, sw, sh, cx, cy, cw, ch);
  }
  // cinematic overlays
  const vg = ctx.createLinearGradient(0, cy, 0, cy + ch);
  vg.addColorStop(0, 'rgba(4,8,16,0.22)'); vg.addColorStop(0.4, 'rgba(4,8,16,0)'); vg.addColorStop(0.82, 'rgba(4,8,16,0.28)'); vg.addColorStop(1, 'rgba(4,8,16,0.72)');
  ctx.fillStyle = vg; ctx.fillRect(cx, cy, cw, ch);
  const ig = ctx.createRadialGradient(cx + cw / 2, cy + ch * 0.42, cw * 0.22, cx + cw / 2, cy + ch * 0.5, cw * 0.72);
  ig.addColorStop(0, 'rgba(0,0,0,0)'); ig.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = ig; ctx.fillRect(cx, cy, cw, ch);
  // entry sweep
  if (ca < 1) {
    const p = 1 - ca, sx2 = cx - cw + cw * 2.3 * p;
    const sg = ctx.createLinearGradient(sx2 - 90, 0, sx2 + 90, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, `rgba(255,255,255,${0.32 * (1 - p)})`); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(cx, cy, cw, ch);
  }
  ctx.restore();
  // border
  ctx.save(); rr(ctx, cx + 1.2, cy + 1.2, cw - 2.4, ch - 2.4, 35);
  const bg = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
  bg.addColorStop(0, rgba(COL.cyan, 0.9)); bg.addColorStop(0.4, 'rgba(255,255,255,0.3)'); bg.addColorStop(1, rgba(COL.amber, 0.5));
  ctx.strokeStyle = bg; ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore();
  // card tags
  const tagA = anim(t, t0 + 0.35, 0.4);
  ctx.save(); ctx.globalAlpha = tagA;
  rr(ctx, cx + 22, cy + 22, 190, 44, 22); ctx.fillStyle = 'rgba(5,10,20,0.62)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = COL.lime; ctx.beginPath(); ctx.arc(cx + 42, cy + 44, 4.5, 0, Math.PI * 2); ctx.fill();
  txt(ctx, '联合设计', cx + 56, cy + 51, { font: '600 21px SCM', fill: COL.ink });
  txt(ctx, 'STUDIO / 01', cx + cw - 24, cy + 52, { font: '600 17px MONO', fill: 'rgba(244,248,255,0.72)', align: 'right', ls: '2px' });
  ctx.restore();
  ctx.restore(); // end card

  // stage panel
  const pa = anim(t, t0 + 0.14, 0.55);
  const px = 64, pw = 952, ph = 748, py = 724 + (1 - easeOut(pa)) * 40;
  ctx.save(); ctx.globalAlpha = pa;
  glass(ctx, px, py, pw, ph, 36, { fill1: 'rgba(13,24,46,0.93)', fill2: 'rgba(6,12,25,0.95)', stroke: 'rgba(140,185,255,0.22)', shadow: { color: 'rgba(0,0,0,0.55)', blur: 40, y: 18 } });
  ctx.save(); rr(ctx, px, py, pw, ph, 36); ctx.clip();
  // panel inner grid + glow
  glow(ctx, px + pw * 0.5, py + 390, 430, COL.cyan, 0.12);
  ctx.strokeStyle = 'rgba(130,170,255,0.055)'; ctx.lineWidth = 1;
  for (let x = px + 38; x < px + pw; x += 74) { line(ctx, x + 0.5, py + 80, x + 0.5, py + ph - 20); }
  for (let y = py + 86; y < py + ph; y += 74) { line(ctx, px + 10, y + 0.5, px + pw - 10, y + 0.5); }
  // top-right tiny label
  txt(ctx, 'NVIDIA × SpaceX', px + pw - 28, py + 44, { font: '600 19px MONO', fill: 'rgba(143,163,196,0.85)', align: 'right', ls: '1.5px' });
  ctx.restore();
  chapterPill(ctx, t, '01', '轨道数据中心', COL.cyan, { x: px + 26, y: py + 24 });
  // ---- sub-layout A (2.40 - 5.62): brands -> orbit core
  const swA = 1 - smooth(seg(t, 5.56, 5.80)); // fade out A
  if (swA > 0.001) {
    ctx.save(); ctx.globalAlpha *= swA;
    // brand tiles
    const k1 = anim(t, 2.52, 0.45), k2 = anim(t, 2.78, 0.45);
    brandTile(ctx, px + 66, py + 98, 322, 104, 'NVIDIA', '加速计算', COL.lime, t, k1, 'cpu', COL.lime);
    brandTile(ctx, px + 564, py + 98, 322, 104, 'SpaceX', '太空运输', COL.cyan, t, k2, 'rocket', COL.cyan);
    // plus connector
    const pk = anim(t, 2.98, 0.35);
    if (pk > 0) {
      ctx.save(); ctx.globalAlpha = pk;
      const mcx = px + pw / 2, mcy = py + 150;
      glow(ctx, mcx, mcy, 48, COL.ink, 0.18);
      ctx.beginPath(); ctx.arc(mcx, mcy, 28, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,20,40,0.95)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.26)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = COL.ink; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      line(ctx, mcx - 10, mcy, mcx + 10, mcy); line(ctx, mcx, mcy - 10, mcx, mcy + 10);
      ctx.restore();
    }
    // connector lines down to core
    const dc = anim(t, 3.20, 0.5);
    if (dc > 0) {
      ctx.save();
      ctx.strokeStyle = rgba(COL.cyan, 0.55); ctx.lineWidth = 2.4; ctx.setLineDash([7, 9]); ctx.lineDashOffset = -t * 36; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px + 227, py + 204); ctx.quadraticCurveTo(px + 290, py + 300, px + pw / 2 - 84, py + 380); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + 725, py + 204); ctx.quadraticCurveTo(px + 662, py + 300, px + pw / 2 + 84, py + 380); ctx.stroke();
      // data packets
      const pp = (t * 0.65) % 1;
      for (const sx of [px + 227, px + 725]) {
        const dir = sx < px + pw / 2 ? 1 : -1;
        const gx = sx + dir * (150 * pp + 40 * pp * pp), gy = py + 204 + 190 * pp;
        glow(ctx, gx, gy, 18, COL.lime, 0.9); ctx.fillStyle = COL.lime; ctx.beginPath(); ctx.arc(gx, gy, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    // core AI rack with orbit rings
    const coreK = anim(t, 3.28, 0.55, easeOutBack);
    if (coreK > 0) {
      const ocx = px + pw / 2, ocy = py + 470;
      ctx.save(); ctx.translate(ocx, ocy); ctx.scale(0.7 + 0.3 * coreK, 0.7 + 0.3 * coreK); ctx.translate(-ocx, -ocy);
      ctx.globalAlpha *= clamp(coreK * 1.5);
      glow(ctx, ocx, ocy, 210, COL.cyan, 0.22);
      // orbit ellipses
      ctx.save(); ctx.translate(ocx, ocy); ctx.rotate(-0.22);
      for (let i = 0; i < 2; i++) {
        ctx.save(); ctx.rotate(i === 0 ? 0 : 0.5);
        ctx.strokeStyle = rgba(i === 0 ? COL.cyan : COL.lime, 0.42 - i * 0.12); ctx.lineWidth = 2.2; ctx.setLineDash(i === 0 ? [] : [9, 12]);
        ctx.beginPath(); ctx.ellipse(0, 0, 248 - i * 34, 112 - i * 22, 0, 0, Math.PI * 2); ctx.stroke();
        const ang = t * (i === 0 ? 0.8 : -1.05) + i * 2.2;
        ctx.fillStyle = i === 0 ? COL.lime : COL.cyan; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(Math.cos(ang) * (248 - i * 34), Math.sin(ang) * (112 - i * 22), 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      // mini server rack (isometric-ish front)
      const rw = 132, rh = 200, rx = ocx - rw / 2, ry = ocy - rh / 2 + 4;
      rr(ctx, rx, ry, rw, rh, 18);
      const rg = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh); rg.addColorStop(0, '#18325C'); rg.addColorStop(1, '#081326');
      ctx.fillStyle = rg; ctx.fill(); ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2.6; ctx.shadowColor = COL.cyan; ctx.shadowBlur = 20; ctx.stroke(); ctx.shadowBlur = 0;
      for (let i = 0; i < 6; i++) {
        const yy = ry + 22 + i * 27;
        rr(ctx, rx + 17, yy, rw - 34, 17, 5); ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
        ctx.fillStyle = pulse(t, 1.3 + i * 0.2, i) > 0.4 ? COL.lime : rgba(COL.lime, 0.28); ctx.beginPath(); ctx.arc(rx + 28, yy + 8.5, 3.1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgba(COL.cyan, 0.55); ctx.fillRect(rx + 38, yy + 6, 42, 4); ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(rx + 86, yy + 6, 16, 4);
      }
      // little AI glow label
      rr(ctx, ocx - 64, ocy + rh / 2 + 26, 128, 36, 18); ctx.fillStyle = 'rgba(8,16,32,0.92)'; ctx.fill();
      ctx.strokeStyle = rgba(COL.lime, 0.7); ctx.lineWidth = 1.5; ctx.stroke();
      txt(ctx, 'AI 机房', ocx, ocy + rh / 2 + 52, { font: '700 22px SCB', fill: COL.lime, align: 'center' });
      ctx.restore();
    }
    // launch arrow chip at right
    const lk = anim(t, 4.25, 0.45);
    if (lk > 0) {
      ctx.save(); ctx.globalAlpha *= lk;
      const ax = px + pw - 172, ay = py + 420 - 18 * Math.sin((t - 4.25) * 5);
      glow(ctx, ax + 54, ay + 40, 60, COL.lime, 0.22);
      ic(ctx, 'arrow-up-right', COL.lime, ax, ay, 42);
      txt(ctx, '送入轨道', ax + 50, ay + 30, { font: '600 24px SCM', fill: COL.ink });
      ctx.restore();
    }
    ctx.restore();
  }
  // ---- sub-layout B (5.62 - 8.70): orbital AI server hero
  const swB = smooth(seg(t, 5.64, 5.94));
  if (swB > 0.001) {
    ctx.save(); ctx.globalAlpha *= swB;
    const tB = 5.64;
    // panel light sweep on entry
    if (swB < 1) {
      ctx.save(); rr(ctx, px, py, pw, ph, 36); ctx.clip();
      const xw = px + pw * (1 - swB) * 1.4 - 150;
      const lg = ctx.createLinearGradient(xw - 90, 0, xw + 90, 0); lg.addColorStop(0, 'rgba(111,231,255,0)'); lg.addColorStop(0.5, `rgba(111,231,255,${0.22 * (1 - swB)})`); lg.addColorStop(1, 'rgba(111,231,255,0)');
      ctx.fillStyle = lg; ctx.fillRect(px, py, pw, ph); ctx.restore();
    }
    // title
    txt(ctx, '能上天的', px + 46, py + 118, { font: '700 42px SCB', fill: COL.soft });
    txt(ctx, 'AI 服务器', px + 42, py + 206, { font: '900 86px SCK', fill: COL.ink, shadow: { color: rgba(COL.cyan, 0.25), blur: 26, y: 4 } });
    // badges right (below label)
    ctx.save();
    rr(ctx, px + pw - 304, py + 126, 256, 46, 23); ctx.fillStyle = rgba(COL.cyan, 0.12); ctx.fill(); ctx.strokeStyle = rgba(COL.cyan, 0.55); ctx.lineWidth = 1.5; ctx.stroke();
    ic(ctx, 'layers', COL.cyan, px + pw - 288, py + 137, 24); txt(ctx, '两家联合设计', px + pw - 256, py + 157, { font: '600 23px SCM', fill: COL.ink });
    rr(ctx, px + pw - 304, py + 186, 256, 46, 23); ctx.fillStyle = rgba(COL.lime, 0.12); ctx.fill(); ctx.strokeStyle = rgba(COL.lime, 0.5); ctx.lineWidth = 1.5; ctx.stroke();
    ic(ctx, 'orbit', COL.lime, px + pw - 288, py + 197, 24); txt(ctx, '为轨道环境而生', px + pw - 256, py + 217, { font: '600 23px SCM', fill: COL.ink });
    ctx.restore();
    // hero satellite-server illustration centered
    const hx = px + pw / 2, hy = py + 505;
    const hk = anim(t, 5.68, 0.62, easeOutBack);
    // orbit arena
    glow(ctx, hx, hy, 390, COL.cyan, 0.16);
    ctx.save(); ctx.translate(hx, hy);
    for (let i = 0; i < 2; i++) {
      ctx.save(); ctx.rotate(i === 0 ? -0.16 : 0.34);
      ctx.strokeStyle = rgba(i === 0 ? COL.cyan : COL.violet, 0.38 - i * 0.1); ctx.lineWidth = 2.2; ctx.setLineDash(i === 0 ? [18, 12] : [6, 10]); ctx.lineDashOffset = -t * 34;
      ctx.beginPath(); ctx.ellipse(0, 0, 372 - i * 56, 140 - i * 24, 0, 0, Math.PI * 2); ctx.stroke();
      const ang = t * 0.55 + i * 2.3;
      ctx.fillStyle = i === 0 ? COL.lime : COL.cyan; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(Math.cos(ang) * (372 - i * 56), Math.sin(ang) * (140 - i * 24), 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // satellite wings unfold
    const wk = easeOutBack(seg(t, 5.74, 6.35), 1.2);
    ctx.save(); ctx.translate(hx, hy); ctx.scale(0.8 + 0.2 * hk, 0.8 + 0.2 * hk);
    // arms
    ctx.strokeStyle = 'rgba(180,210,250,0.75)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    line(ctx, -96, -18, -96 - 115 * wk, -18); line(ctx, 96, -18, 96 + 115 * wk, -18);
    // wing panels (angled parallelograms)
    for (const dir of [-1, 1]) {
      const win = Math.max(0.03, wk);
      ctx.save(); ctx.translate(dir * 104, -18); ctx.scale(dir * win, 1);
      const w = 250, h = 128, sk = 0.2;
      const pts = [[0, -h / 2 + 24], [w, -h / 2 - 24], [w, h / 2 - 24], [0, h / 2 + 24]];
      // thickness
      poly(ctx, [pts[3], pts[2], [pts[2][0], pts[2][1] + 12], [pts[3][0], pts[3][1] + 12]]); ctx.fillStyle = 'rgba(7,17,36,0.95)'; ctx.fill(); ctx.strokeStyle = rgba(COL.cyan, 0.35); ctx.lineWidth = 1.6; ctx.stroke();
      const pg = ctx.createLinearGradient(0, -h / 2, w, h / 2); pg.addColorStop(0, '#16468C'); pg.addColorStop(0.55, '#2A7AD0'); pg.addColorStop(1, '#0F3268');
      poly(ctx, pts); ctx.fillStyle = pg; ctx.fill(); ctx.strokeStyle = rgba(COL.cyan, 0.95); ctx.lineWidth = 2.8; ctx.stroke();
      // cells
      ctx.strokeStyle = rgba(COL.cyan, 0.42); ctx.lineWidth = 1.3;
      const bil = (u, v) => { const ax = lerp(pts[0][0], pts[1][0], u), ay = lerp(pts[0][1], pts[1][1], u); const bx = lerp(pts[3][0], pts[2][0], u), by = lerp(pts[3][1], pts[2][1], u); return [lerp(ax, bx, v), lerp(ay, by, v)]; };
      for (let i = 1; i < 6; i++) { const a = bil(i / 6, 0), b = bil(i / 6, 1); line(ctx, a[0], a[1], b[0], b[1]); }
      for (let j = 1; j < 4; j++) { const a = bil(0, j / 4), b = bil(1, j / 4); line(ctx, a[0], a[1], b[0], b[1]); }
      // shine
      const sx = -w + w * 2.2 * ((t * 0.24) % 1);
      ctx.save(); poly(ctx, pts); ctx.clip(); const sg = ctx.createLinearGradient(sx - 40, 0, sx + 40, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.28)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = sg; ctx.fillRect(0, -h, w * 2, h * 2); ctx.restore();
      ctx.restore();
    }
    // central rack body
    const rw = 178, rh = 244;
    rr(ctx, -rw / 2, -rh / 2 - 6, rw, rh, 24);
    const bg2 = ctx.createLinearGradient(-rw / 2, -rh / 2, rw / 2, rh / 2); bg2.addColorStop(0, '#1B355E'); bg2.addColorStop(1, '#081326');
    ctx.fillStyle = bg2; ctx.fill(); ctx.strokeStyle = COL.cyan; ctx.lineWidth = 3.2; ctx.shadowColor = COL.cyan; ctx.shadowBlur = 28; ctx.stroke(); ctx.shadowBlur = 0;
    // inner slots
    for (let i = 0; i < 6; i++) {
      const yy = -rh / 2 + 18 + i * 34;
      rr(ctx, -rw / 2 + 20, yy, rw - 40, 23, 7); ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill(); ctx.strokeStyle = 'rgba(160,205,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
      const blink = pulse(t, 1.4 + i * 0.21, i * 1.3) > 0.32;
      ctx.fillStyle = blink ? COL.lime : rgba(COL.lime, 0.25); ctx.beginPath(); ctx.arc(-rw / 2 + 34, yy + 11.5, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = blink ? COL.cyan : rgba(COL.cyan, 0.25); ctx.beginPath(); ctx.arc(-rw / 2 + 47, yy + 11.5, 3.0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(COL.cyan, 0.55); ctx.fillRect(-rw / 2 + 62, yy + 8.5, 48, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(-rw / 2 + 116, yy + 8.5, 20, 5);
    }
    // dish on top
    ctx.save(); ctx.translate(52, -rh / 2 - 12); ctx.rotate(-0.45);
    ctx.fillStyle = '#142A50'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(0, 0, 34, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    line(ctx, 0, 0, 24, -16); ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.arc(24, -16, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // beacon
    const bl = 0.4 + 0.6 * pulse(t, 1.3);
    glow(ctx, -50, -rh / 2 - 24, 34, COL.lime, 0.65 * bl); ctx.fillStyle = COL.lime; ctx.beginPath(); ctx.arc(-50, -rh / 2 - 24, 5.5, 0, Math.PI * 2); ctx.fill();
    // label under body
    rr(ctx, -72, rh / 2 + 22, 144, 40, 20); ctx.fillStyle = 'rgba(7,15,30,0.92)'; ctx.fill(); ctx.strokeStyle = rgba(COL.lime, 0.72); ctx.lineWidth = 1.5; ctx.stroke();
    txt(ctx, '轨道 AI 服务器', 0, rh / 2 + 50, { font: '700 21px SCB', fill: COL.lime, align: 'center' });
    ctx.restore();
    // bottom hint strip
    txt(ctx, 'NVIDIA × SpaceX 联合设计', px + pw / 2, py + ph - 26, { font: '600 20px MONO', fill: 'rgba(143,163,196,0.85)', align: 'center', ls: '1.2px', alpha: anim(t, 6.2, 0.4) });
    ctx.restore();
  }
  ctx.restore(); // panel
}

function stageWipe(ctx, t, tb, col, y0 = 110, y1 = 1500) {
  const p = seg(t, tb - 0.08, tb + 0.22);
  if (p <= 0 || p >= 1) return;
  const x = -140 + easeInOut(p) * (W + 280);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, y0, W, y1 - y0); ctx.clip();
  const g = ctx.createLinearGradient(x - 180, 0, x + 30, 0);
  g.addColorStop(0, 'rgba(5,9,18,0)'); g.addColorStop(0.75, 'rgba(5,9,18,0.66)'); g.addColorStop(1, 'rgba(5,9,18,0.88)');
  ctx.fillStyle = g; ctx.fillRect(x - 180, y0, 220, y1 - y0);
  ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = 3; ctx.shadowColor = col; ctx.shadowBlur = 20;
  line(ctx, x + 24, y0 + 10, x + 24, y1 - 10);
  ctx.shadowBlur = 0; ctx.strokeStyle = rgba(col, 0.35); ctx.lineWidth = 1.2;
  line(ctx, x + 40, y0 + 30, x + 40, y1 - 30);
  ctx.restore();
}

// ---------------------------------------------------------------- scene 2: GPU count + size comparison (8.70 - 13.35)
function drawGPUStage(ctx, t) {
  const t0 = 8.70;
  // big stat 72 (counts up with the tiles)
  const countP = easeInOut(seg(t, 8.96, 10.28));
  const num = Math.round(72 * countP);
  const statX = 62, statBase = 574, statFont = '700 286px SG';
  const finalW = measure(ctx, '72', statFont);
  // decorative rings behind stat
  ctx.save(); ctx.globalAlpha = 0.5;
  ctx.strokeStyle = rgba(COL.lime, 0.2); ctx.lineWidth = 1.6; ctx.setLineDash([4, 12]); ctx.lineDashOffset = -t * 22;
  ctx.beginPath(); ctx.arc(statX + 190, statBase - 105, 205, -2.5, 0.9); ctx.stroke();
  ctx.restore();
  const grd = ctx.createLinearGradient(0, 300, 0, 585);
  grd.addColorStop(0, '#FFFFFF'); grd.addColorStop(0.55, '#EDFFD0'); grd.addColorStop(1, COL.lime);
  txt(ctx, String(num), statX, statBase, { font: statFont, fill: grd, shadow: { color: rgba(COL.lime, 0.28), blur: 34, y: 6 } });
  const la = anim(t, t0 + 0.16, 0.38);
  txt(ctx, '颗 GPU', statX + finalW + 14, statBase - 36, { font: '900 74px SCK', fill: COL.ink, alpha: la });
  // subtitle line
  const sa = anim(t, t0 + 0.32, 0.4);
  ctx.save(); ctx.globalAlpha = sa;
  glow(ctx, 90, 630, 24, COL.lime, 0.45);
  ctx.fillStyle = COL.lime; ctx.beginPath(); ctx.arc(76, 624, 5, 0, Math.PI * 2); ctx.fill();
  txt(ctx, 'NVIDIA Kyber Galaxy', 92, 634, { font: '700 31px SG', fill: COL.lime, ls: '1px' });
  const w1 = measure(ctx, 'NVIDIA Kyber Galaxy', '700 31px SG', '1px');
  txt(ctx, '轨道 AI 服务器', 92 + w1 + 20, 633, { font: '500 25px SCM', fill: COL.muted });
  ctx.restore();
  // grid card
  const gx = 58, gy = 692, gw = 964, gh = 552;
  glass(ctx, gx, gy, gw, gh, 32, { fill1: 'rgba(12,24,46,0.9)', fill2: 'rgba(6,13,26,0.94)', stroke: 'rgba(150,190,255,0.16)', shadow: { color: 'rgba(0,0,0,0.35)', blur: 26, y: 12 } });
  const cols = 12, rows = 6, tw = 68, th = 74, gapX = 10, gapY = 13;
  const totalW = cols * tw + (cols - 1) * gapX, totalH = rows * th + (rows - 1) * gapY;
  const ox = (W - totalW) / 2, oy = gy + (gh - totalH) / 2 + 2;
  for (let i = 0; i < 72; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const st = 8.98 + (i / 71) * 1.26;
    let k = seg(t, st, st + 0.24);
    if (k <= 0) continue;
    const e = easeOutBack(k, 1.5);
    const x = ox + c * (tw + gapX), y = oy + r * (th + gapY);
    ctx.save();
    ctx.globalAlpha = clamp(k * 1.8);
    ctx.translate(x + tw / 2, y + th / 2); ctx.scale(0.62 + 0.38 * e, 0.62 + 0.38 * e); ctx.translate(-x - tw / 2, -y - th / 2);
    const wave = 0.5 + 0.5 * Math.sin((c * 0.62 + r * 0.5) - (t - 10.3) * 5.2);
    const lit = 0.78 + 0.22 * wave;
    rr(ctx, x, y, tw, th, 13);
    const tg = ctx.createLinearGradient(x, y, x + tw, y + th);
    tg.addColorStop(0, `rgba(${Math.round(18 + 16 * wave)},${Math.round(46 + 28 * wave)},${Math.round(66 + 20 * wave)},0.96)`);
    tg.addColorStop(1, 'rgba(8,18,36,0.97)');
    ctx.fillStyle = tg; ctx.fill();
    ctx.strokeStyle = rgba(COL.lime, 0.2 + 0.35 * wave); ctx.lineWidth = 1.4; ctx.stroke();
    // chip glyph
    ctx.save(); ctx.strokeStyle = rgba(COL.cyan, 0.82 * lit); ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let p = 0; p < 3; p++) {
      line(ctx, x + 18 + p * 6, y + 13, x + 18 + p * 6, y + 20);
      line(ctx, x + 18 + p * 6, y + 34, x + 18 + p * 6, y + 41);
      line(ctx, x + 13, y + 21 + p * 6, x + 20, y + 21 + p * 6);
      line(ctx, x + 34, y + 21 + p * 6, x + 41, y + 21 + p * 6);
    }
    rr(ctx, x + 20, y + 20, 14, 14, 3); ctx.fillStyle = rgba(COL.cyan, 0.2 + 0.25 * wave); ctx.fill(); ctx.stroke();
    ctx.restore();
    // LED
    const bl = pulse(t, 1.6 + (i % 5) * 0.2, i * 0.7);
    glow(ctx, x + 55, y + 17, 11, COL.lime, 0.35 + 0.5 * bl);
    ctx.fillStyle = COL.lime; ctx.beginPath(); ctx.arc(x + 55, y + 17, 2.8, 0, Math.PI * 2); ctx.fill();
    txt(ctx, 'GPU', x + 13, y + 63, { font: '700 13px MONO', fill: rgba(COL.soft, 0.78), ls: '0.6px' });
    ctx.restore();
  }
  // scan sweep across finished grid
  const sp = seg(t, 10.38, 10.78);
  if (sp > 0 && sp < 1) {
    ctx.save(); ctx.beginPath(); ctx.rect(gx, gy, gw, gh); ctx.clip();
    const sx = gx + gw * sp;
    const sg = ctx.createLinearGradient(sx - 120, 0, sx + 30, 0); sg.addColorStop(0, 'rgba(212,255,79,0)'); sg.addColorStop(0.85, 'rgba(212,255,79,0.18)'); sg.addColorStop(1, 'rgba(255,255,255,0.55)');
    ctx.fillStyle = sg; ctx.fillRect(sx - 120, gy, 150, gh); ctx.restore();
  }
  footnote(ctx, '来源：NVIDIA Newsroom 2026-12-01（Kyber Galaxy：72 颗 Rubin GPU）');
}

function drawSizeStage(ctx, t) {
  const t0 = 10.78;
  // heading
  const ha = anim(t, t0, 0.3);
  txt(ctx, 'VOLUME · 体积对比', 64, 224, { font: '600 23px MONO', fill: COL.cyan, ls: '2.5px', alpha: ha });
  txt(ctx, '只有地面版的', 64, 292, { font: '700 50px SCB', fill: COL.soft, alpha: anim(t, t0 + 0.02, 0.34) });
  const pop = anim(t, t0 + 0.05, 0.48, easeOutBack);
  ctx.save(); ctx.globalAlpha = clamp(pop * 1.5);
  ctx.translate(64, 566); ctx.scale(0.86 + 0.14 * pop, 0.86 + 0.14 * pop); ctx.translate(-64, -566);
  const grd = ctx.createLinearGradient(0, 320, 0, 580); grd.addColorStop(0, '#FFFFFF'); grd.addColorStop(0.5, '#F0FFD0'); grd.addColorStop(1, COL.lime);
  txt(ctx, '1/3', 54, 566, { font: '700 276px SG', fill: grd, shadow: { color: rgba(COL.lime, 0.3), blur: 36, y: 6 } });
  ctx.restore();
  // tag line
  const ta = anim(t, t0 + 0.22, 0.38);
  if (ta > 0) {
    ctx.save(); ctx.globalAlpha = ta;
    const ty = 630;
    ic(ctx, 'layers', COL.lime, 64, ty - 25, 30);
    txt(ctx, '同算力密度', 102, ty + 1, { font: '700 28px SCB', fill: COL.ink });
    rr(ctx, 258, ty - 31, 162, 42, 21); ctx.fillStyle = rgba(COL.lime, 0.14); ctx.fill(); ctx.strokeStyle = rgba(COL.lime, 0.5); ctx.lineWidth = 1.3; ctx.stroke();
    txt(ctx, '体积 ≈ 33%', 339, ty - 2, { font: '600 21px SCM', fill: COL.lime, align: 'center' });
    ctx.restore();
  }
  // iso floor
  ctx.save(); ctx.strokeStyle = 'rgba(130,170,255,0.10)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) { line(ctx, 96 + i * 24, 1268 + i * 20, 984 - i * 24, 1268 + i * 20); }
  for (let i = 0; i < 9; i++) { line(ctx, 140 + i * 100, 1180, 140 + i * 100 - 150, 1368); line(ctx, 140 + i * 100, 1180, 140 + i * 100 + 150, 1368); }
  ctx.restore();
  // ground rack
  const gk = anim(t, t0 + 0.02, 0.44, easeOut);
  const sd = 1 - 0.35 * smooth(seg(t, t0 + 0.34, t0 + 0.82));
  if (gk > 0) {
    ctx.save(); ctx.globalAlpha = gk;
    drawIsoRack(ctx, 292, 1270, 236, 408 * sd, 62, { accent: '#8CA3CC', grow: easeOut(gk), t, front1: 'rgba(25,38,66,0.98)', front2: 'rgba(10,17,32,0.98)', topFill: 'rgba(140,163,204,0.22)', glow: false, trays: 8, lw: 2 });
    txt(ctx, '地面版', 292, 1348, { font: '700 36px SCB', fill: COL.soft, align: 'center' });
    txt(ctx, '基准体积 100%', 292, 1386, { font: '500 22px SCM', fill: COL.muted, align: 'center' });
    ctx.restore();
  }
  // shrink arrow between
  const ak = anim(t, t0 + 0.38, 0.42);
  if (ak > 0) {
    ctx.save(); ctx.globalAlpha = ak;
    const ax = 560, ay = 1020;
    glow(ctx, ax, ay, 56, COL.lime, 0.2);
    ctx.strokeStyle = rgba(COL.lime, 0.55); ctx.lineWidth = 2; ctx.setLineDash([5, 8]); ctx.lineDashOffset = -t * 28;
    ctx.beginPath(); ctx.moveTo(440, 900); ctx.quadraticCurveTo(560, 820, 690, 930); ctx.stroke();
    ctx.setLineDash([]);
    ic(ctx, 'arrow-right', COL.lime, ax - 22, ay - 22, 44);
    txt(ctx, '压缩', ax, ay + 46, { font: '600 22px SCM', fill: COL.lime, align: 'center' });
    const pp = (t * 0.7) % 1;
    const px = 440 + 250 * pp, py = 900 - 78 * Math.sin(pp * Math.PI) - 6;
    glow(ctx, px, py, 18, COL.lime, 0.9); ctx.fillStyle = COL.lime; ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // space rack
  const sk = anim(t, t0 + 0.28, 0.52, easeOutBack);
  if (sk > 0) {
    const grow = easeOut(clamp(anim(t, t0 + 0.28, 0.58)));
    ctx.save();
    glow(ctx, 760, 1100, 240, COL.lime, 0.22);
    drawIsoRack(ctx, 764, 1270, 178, 300 * grow, 52, { accent: COL.lime, grow, t, front1: 'rgba(24,48,58,0.98)', front2: 'rgba(8,18,24,0.98)', topFill: rgba(COL.lime, 0.3), lw: 3.2, trays: 6 });
    // corner sparkle
    const sp = anim(t, t0 + 0.9, 0.4);
    if (sp > 0) { ctx.save(); ctx.globalAlpha = sp; ic(ctx, 'sparkles', COL.lime, 900, 880, 42); ctx.restore(); }
    txt(ctx, '太空版', 764, 1348, { font: '700 36px SCB', fill: COL.lime, align: 'center' });
    txt(ctx, '体积 ≈ 1/3', 764, 1386, { font: '600 22px SCM', fill: COL.ink, align: 'center' });
    ctx.restore();
  }
  footnote(ctx, '来源：NVIDIA Newsroom 2026-12-01（同算力密度，体积约为地面版三分之一）');
}

function drawScene2(ctx, t) {
  const beat = beatAt(t);
  const acc = beat === 's2_gpu' ? COL.lime : COL.cyan;
  const pipK = anim(t, 8.72, 0.42, easeOut);
  drawPiP(ctx, t, { accent: acc, enter: pipK });
  if (beat === 's2_gpu') {
    chapterPill(ctx, t, '02', '轨道服务器', COL.lime, { x: 64, y: 122, alpha: anim(t, 8.74, 0.3) });
    drawGPUStage(ctx, t);
  } else {
    chapterPill(ctx, t, '02', '体积对比', COL.cyan, { x: 64, y: 122, alpha: 1 });
    drawSizeStage(ctx, t);
  }
}

// ---------------------------------------------------------------- scene 3: why space / energy / cooling
function drawEnergyStage(ctx, t) {
  const t0 = BEATS.s3_energy[0];
  drawPiP(ctx, t, { accent: COL.amber, enter: anim(t, 13.42, 0.42) });
  chapterPill(ctx, t, '03', '为什么上天', COL.amber, { x: 64, y: 122, alpha: anim(t, 13.42, 0.3) });
  // Phase Q
  const qOut = 1 - smooth(seg(t, 14.56, 14.76));
  if (qOut > 0.001) {
    ctx.save(); ctx.globalAlpha *= qOut;
    const up = (1 - easeOut(clamp(qOut))) * -40;
    txt(ctx, 'WHY SPACE? · 核心问题', 64, 226 + up, { font: '600 24px MONO', fill: COL.amber, ls: '2.5px', alpha: anim(t, t0 + 0.01, 0.3) });
    const a1 = anim(t, t0 + 0.03, 0.44, easeOutExpo);
    const a2 = anim(t, t0 + 0.20, 0.48, easeOutExpo);
    ctx.save(); ctx.beginPath(); ctx.rect(40, 270, 660, 190); ctx.clip();
    txt(ctx, '为什么', 58, 444 + up + (1 - a1) * 120, { font: '900 156px SCK', fill: COL.ink, shadow: { color: 'rgba(0,0,0,0.4)', blur: 24, y: 6 }, alpha: clamp(a1 * 1.5) });
    ctx.restore();
    const qg = ctx.createLinearGradient(58, 470, 660, 640); qg.addColorStop(0, '#FFFFFF'); qg.addColorStop(0.55, '#FFE19A'); qg.addColorStop(1, COL.amber);
    ctx.save(); ctx.beginPath(); ctx.rect(40, 468, 680, 230); ctx.clip();
    txt(ctx, '要上天？', 58, 632 + up + (1 - a2) * 140, { font: '900 166px SCK', fill: qg, shadow: { color: rgba(COL.amber, 0.32), blur: 32, y: 6 }, alpha: clamp(a2 * 1.5) });
    ctx.restore();
    // question mark decorative orbit
    const qk = anim(t, t0 + 0.42, 0.5);
    if (qk > 0) {
      ctx.save(); ctx.globalAlpha *= qk;
      const qx = 872, qy = 1010;
      glow(ctx, qx, qy, 190, COL.amber, 0.22);
      ctx.strokeStyle = rgba(COL.amber, 0.42); ctx.lineWidth = 2; ctx.setLineDash([8, 11]); ctx.lineDashOffset = t * 20;
      ctx.beginPath(); ctx.arc(qx, qy, 132, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = rgba(COL.amber, 0.25); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(qx, qy, 162, 0.4, 2.6); ctx.stroke();
      txt(ctx, '？', qx, qy + 78, { font: '900 210px SCK', fill: rgba(COL.amber, 0.26), align: 'center' });
      ctx.fillStyle = COL.lime; ctx.beginPath(); ctx.arc(qx + Math.cos(t * 1.1) * 132, qy + Math.sin(t * 1.1) * 132, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const sub = anim(t, t0 + 0.62, 0.4);
    txt(ctx, '算力越强，电从哪里来？', 64, 756 + up, { font: '500 34px SCM', fill: COL.soft, alpha: sub });
    ctx.restore();
  }
  // Phase A
  const aIn = smooth(seg(t, 14.66, 14.92));
  if (aIn > 0.001) {
    ctx.save(); ctx.globalAlpha *= aIn;
    const slide = (1 - easeOut(clamp(aIn))) * 50;
    txt(ctx, 'ANSWER · 答案', 64, 226, { font: '600 24px MONO', fill: COL.amber, ls: '2.5px' });
    txt(ctx, '因为 AI', 64, 330, { font: '700 58px SCB', fill: COL.soft });
    const eg = ctx.createLinearGradient(0, 360, 0, 590); eg.addColorStop(0, '#FFE08A'); eg.addColorStop(0.55, COL.amber); eg.addColorStop(1, COL.orange);
    txt(ctx, '太费电', 54, 572 + slide, { font: '900 196px SCK', fill: eg, shadow: { color: rgba(COL.orange, 0.36), blur: 38, y: 8 } });
    txt(ctx, '算力越强，耗电越大', 64, 630, { font: '500 28px SCM', fill: COL.muted, alpha: anim(t, 15.0, 0.4) });
    // big power hub
    const hx = 208, hy = 1018, R = 128;
    const hk = anim(t, 14.76, 0.52, easeOutBack);
    if (hk > 0) {
      ctx.save(); ctx.translate(hx, hy); ctx.scale(0.8 + 0.2 * hk, 0.8 + 0.2 * hk); ctx.translate(-hx, -hy);
      glow(ctx, hx, hy, 260, COL.amber, 0.26);
      const pl = 0.5 + 0.5 * pulse(t, 1.5);
      for (let i = 0; i < 2; i++) {
        const rr0 = R + 18 + i * 26 + ((t * 36 + i * 24) % 36);
        ctx.strokeStyle = rgba(COL.amber, 0.34 - i * 0.13 - ((t * 36 + i * 24) % 36) / 160); ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(hx, hy, rr0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(hx, hy, R, 0, Math.PI * 2);
      const hg = ctx.createRadialGradient(hx - 35, hy - 40, 10, hx, hy, R); hg.addColorStop(0, 'rgba(64,40,22,0.96)'); hg.addColorStop(1, 'rgba(14,12,18,0.98)');
      ctx.fillStyle = hg; ctx.fill(); ctx.strokeStyle = rgba(COL.amber, 0.85); ctx.lineWidth = 3; ctx.stroke();
      // lightning
      ctx.save(); ctx.translate(hx, hy); ctx.scale(2.7, 2.7);
      ctx.beginPath(); ctx.moveTo(5, -30); ctx.lineTo(-16, 4); ctx.lineTo(-2, 4); ctx.lineTo(-8, 30); ctx.lineTo(17, -6); ctx.lineTo(3, -6); ctx.closePath();
      const lg = ctx.createLinearGradient(0, -30, 0, 30); lg.addColorStop(0, '#FFF2B8'); lg.addColorStop(1, COL.amber);
      ctx.fillStyle = lg; ctx.shadowColor = COL.amber; ctx.shadowBlur = 18; ctx.fill();
      ctx.restore();
      ctx.restore();
    }
    // rising power bars
    const bx0 = 386, by = 1270, bw = 56, bgap = 25;
    const heights = [112, 150, 190, 227, 265, 305, 350, 406];
    const baseA = anim(t, 14.9, 0.4);
    for (let i = 0; i < 8; i++) {
      const x = bx0 + i * (bw + bgap);
      const fill = easeOut(seg(t, 14.86 + i * 0.09, 15.35 + i * 0.09));
      const h = heights[i];
      ctx.save(); ctx.globalAlpha = baseA;
      rr(ctx, x, by - 430, bw, 430, 16); ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
      ctx.strokeStyle = 'rgba(160,190,240,0.12)'; ctx.lineWidth = 1.3; ctx.stroke();
      const fh = Math.max(0, (h + 20) * fill);
      if (fh > 2) {
        const y0 = by - fh;
        rr(ctx, x, y0, bw, fh, 16);
        const bg = ctx.createLinearGradient(0, y0, 0, by);
        bg.addColorStop(0, '#FFE08A'); bg.addColorStop(0.45, COL.amber); bg.addColorStop(1, '#E25A24');
        ctx.fillStyle = bg; ctx.shadowColor = rgba(COL.orange, 0.5); ctx.shadowBlur = 22; ctx.fill(); ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; rr(ctx, x + 10, y0 + 8, 8, Math.max(0, fh - 18), 4); ctx.fill();
      }
      // ticks
      ctx.strokeStyle = 'rgba(160,190,240,0.22)'; ctx.lineWidth = 2;
      line(ctx, x - 4, by, x + bw + 4, by);
      ctx.restore();
    }
    txt(ctx, 'AI 算力负载', bx0 + 4, by + 44, { font: '600 26px SCM', fill: COL.soft, alpha: baseA });
    ctx.save(); ctx.globalAlpha = baseA; ic(ctx, 'trending-up', COL.lime, 928, by + 12, 34); ctx.restore();
    ctx.restore();
  }
  stageWipe(ctx, t, 14.66, COL.amber, 180, 1470);
  footnote(ctx, '');
}

function drawOrbitStage(ctx, t) {
  const t0 = BEATS.s3_orbit[0];
  drawPiP(ctx, t, { accent: COL.cyan });
  chapterPill(ctx, t, '03', '合适轨道', COL.cyan, { x: 64, y: 122 });
  txt(ctx, 'ORBIT · 选对轨道', 64, 224, { font: '600 23px MONO', fill: COL.cyan, ls: '2.5px', alpha: anim(t, t0 + 0.02, 0.35) });
  txt(ctx, '合适的轨道', 60, 304, { font: '900 78px SCK', fill: COL.ink, alpha: anim(t, t0 + 0.06, 0.42, easeOut) });
  const sa = anim(t, t0 + 0.28, 0.45);
  // sub line with highlighted 全天
  ctx.save(); ctx.globalAlpha = sa;
  let sx = 64; const sy = 362;
  sx += txt(ctx, '太阳几乎', sx, sy, { font: '700 38px SCB', fill: COL.soft });
  sx += txt(ctx, '全天', sx, sy, { font: '900 38px SCK', fill: COL.lime });
  sx += txt(ctx, '都照得到', sx, sy, { font: '700 38px SCB', fill: COL.soft });
  ctx.restore();
  const ecx = 540, ecy = 1112, eR = 226;
  // sun
  const sunX = 166, sunY = 492, sunR = 82;
  const ek = anim(t, t0, 0.6, easeOut);
  // rays from sun across earth/orbit
  ctx.save();
  const beam = 0.6 + 0.4 * pulse(t, 0.35);
  for (let i = 0; i < 4; i++) {
    const ang = 0.38 + i * 0.17;
    const len = 980;
    const ex = sunX + Math.cos(ang) * len, ey = sunY + Math.sin(ang) * len;
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const hw0 = 22 + i * 4, hw1 = 80 + i * 24;
    const bg = ctx.createLinearGradient(sunX, sunY, ex, ey);
    bg.addColorStop(0, rgba(COL.amber, 0.26 * beam * ek)); bg.addColorStop(0.55, rgba(COL.amber, 0.10 * beam * ek)); bg.addColorStop(1, rgba(COL.amber, 0));
    poly(ctx, [[sunX + nx * hw0, sunY + ny * hw0], [ex + nx * hw1, ey + ny * hw1], [ex - nx * hw1, ey - ny * hw1], [sunX - nx * hw0, sunY - ny * hw0]]);
    ctx.fillStyle = bg; ctx.fill();
  }
  ctx.restore();
  drawSun(ctx, sunX, sunY, sunR, t, { alpha: ek });
  txt(ctx, '太阳', sunX, sunY + sunR + 44, { font: '600 24px SCM', fill: COL.amber, align: 'center', alpha: anim(t, t0 + 0.3, 0.4) });
  // earth
  drawEarth(ctx, ecx, ecy, eR, { alpha: ek, rot: -0.06 + (t - t0) * 0.01, lightX: -0.62, lightY: -0.58, rim: COL.cyan });
  txt(ctx, '地球', ecx, ecy + eR + 46, { font: '600 24px SCM', fill: COL.muted, align: 'center', alpha: anim(t, t0 + 0.35, 0.4) });
  // orbit ellipse (tilted)
  const rot = -0.24, rx = 462, ry = 214, ocx = 540, ocy = 1086;
  ctx.save(); ctx.translate(ocx, ocy); ctx.rotate(rot);
  // orbit glow
  ctx.strokeStyle = rgba(COL.cyan, 0.22); ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = rgba(COL.cyan, 0.85); ctx.lineWidth = 2.6; ctx.setLineDash([13, 11]); ctx.lineDashOffset = -t * 30;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  // sunlit arc highlight (top/left side)
  ctx.strokeStyle = rgba(COL.amber, 0.85); ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.shadowColor = COL.amber; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.92); ctx.stroke(); ctx.shadowBlur = 0;
  ctx.restore();
  // satellite moving along orbit
  const ang = Math.PI * 1.50 - (t - t0) * 0.30; // sweeps across the sunlit top arc
  const lx = Math.cos(ang) * rx, ly = Math.sin(ang) * ry;
  const sxp = ocx + lx * Math.cos(rot) - ly * Math.sin(rot);
  const syp = ocy + lx * Math.sin(rot) + ly * Math.cos(rot);
  // trail
  ctx.save(); ctx.strokeStyle = rgba(COL.lime, 0.5); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash([2, 10]); ctx.lineDashOffset = -t * 40;
  for (let k = 1; k <= 7; k++) {
    const a2 = ang + 0.045 * k; const l2x = Math.cos(a2) * rx, l2y = Math.sin(a2) * ry;
    const p2x = ocx + l2x * Math.cos(rot) - l2y * Math.sin(rot), p2y = ocy + l2x * Math.sin(rot) + l2y * Math.cos(rot);
    ctx.globalAlpha = 0.7 * (1 - k / 8); line(ctx, sxp, syp, p2x, p2y);
  }
  ctx.restore();
  drawSatellite(ctx, sxp, syp, 0.86, 0.18, t, { accent: COL.cyan, glowA: 1.25 });
  // sunlit chip near orbit
  const ck = anim(t, t0 + 1.2, 0.45, easeOutBack);
  if (ck > 0) {
    const cx2 = 668, cy2 = 788;
    ctx.save(); ctx.globalAlpha = clamp(ck * 1.5);
    ctx.translate(cx2 + 118, cy2 + 24); ctx.scale(0.85 + 0.15 * ck, 0.85 + 0.15 * ck); ctx.translate(-cx2 - 118, -cy2 - 24);
    glass(ctx, cx2, cy2, 236, 48, 24, { fill1: 'rgba(16,28,46,0.9)', fill2: 'rgba(8,16,28,0.92)', stroke: rgba(COL.lime, 0.55), shadow: { color: 'rgba(0,0,0,0.35)', blur: 18, y: 8 } });
    ic(ctx, 'sun', COL.lime, cx2 + 14, cy2 + 11, 26);
    txt(ctx, '几乎全天有光', cx2 + 48, cy2 + 32, { font: '700 23px SCM', fill: COL.ink });
    ctx.restore();
  }
  // moving light packet from sun to satellite
  const pk = (t * 0.45) % 1;
  const pkx = lerp(sunX + sunR, sxp, pk), pky = lerp(sunY + sunR * 0.2, syp, pk);
  glow(ctx, pkx, pky, 20, COL.amber, 0.85 * Math.sin(pk * Math.PI)); ctx.fillStyle = COL.amber; ctx.beginPath(); ctx.arc(pkx, pky, 4.5, 0, Math.PI * 2); ctx.fill();
  footnote(ctx, '示意图：合适轨道上的卫星几乎全程处于太阳照射区');
}

function drawSolarStage(ctx, t) {
  const t0 = BEATS.s3_solar[0];
  drawPiP(ctx, t, { accent: COL.lime });
  chapterPill(ctx, t, '03', '太阳能板', COL.lime, { x: 64, y: 122 });
  txt(ctx, 'SOLAR POWER · 同样一块板', 64, 218, { font: '600 23px MONO', fill: COL.lime, ls: '2.2px', alpha: anim(t, t0 + 0.02, 0.35) });
  txt(ctx, '同样一块', 64, 292, { font: '900 58px SCK', fill: COL.ink, alpha: anim(t, t0 + 0.08, 0.4, easeOut) });
  txt(ctx, '太阳能板', 64, 362, { font: '900 58px SCK', fill: COL.lime, alpha: anim(t, t0 + 0.18, 0.4, easeOut), shadow: { color: rgba(COL.lime, 0.25), blur: 22, y: 4 } });
  const cyc = 526, chh = 800;
  // ground card
  const gk = anim(t, t0 + 0.05, 0.5, easeOut);
  const gx = 64, gw = 448;
  if (gk > 0) {
    ctx.save(); ctx.globalAlpha = gk; ctx.translate(0, (1 - gk) * 34);
    glass(ctx, gx, cyc, gw, chh, 34, { fill1: 'rgba(20,31,50,0.94)', fill2: 'rgba(9,16,30,0.96)', stroke: 'rgba(143,163,196,0.3)', shadow: { color: 'rgba(0,0,0,0.4)', blur: 26, y: 12 } });
    ctx.save(); rr(ctx, gx, cyc, gw, chh, 34); ctx.clip();
    // hazy sky
    const hg = ctx.createLinearGradient(0, cyc, 0, cyc + 400); hg.addColorStop(0, 'rgba(76,104,140,0.36)'); hg.addColorStop(1, 'rgba(20,32,52,0)');
    ctx.fillStyle = hg; ctx.fillRect(gx, cyc, gw, 430);
    // clouds
    const cloud = (cx, cy, s, a) => {
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(190,210,235,0.8)';
      for (const [dx, dy, r] of [[-52, 6, 28], [-22, -12, 38], [16, -16, 34], [48, 2, 28], [0, 12, 40]]) { ctx.beginPath(); ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    };
    cloud(gx + 330 + Math.sin(t * 0.25) * 22, cyc + 150, 0.95, 0.55);
    cloud(gx + 96 + Math.sin(t * 0.2 + 1) * 16, cyc + 330, 0.72, 0.36);
    // panel
    drawSolarPanelProp(ctx, gx + gw / 2, cyc + 252, 1.02, { tilt: -8, c1: '#25436F', c2: '#3B6298', c3: '#1B3154', stand: true, alpha: 0.95, shine: (t * 0.22) % 1 });
    // haze overlay on panel
    ctx.fillStyle = 'rgba(23,37,60,0.25)'; ctx.fillRect(gx, cyc, gw, chh);
    // header
    ic(ctx, 'cloud', COL.soft, gx + 28, cyc + 28, 38);
    txt(ctx, '地面', gx + 78, cyc + 58, { font: '800 36px SCB', fill: COL.ink });
    txt(ctx, '云层 + 大气削弱', gx + 80, cyc + 86, { font: '500 21px SCM', fill: COL.muted });
    // bars
    const bars = 8, bw = 26, bg2 = 13, bx0 = gx + (gw - (bars * bw + (bars - 1) * bg2)) / 2, by = cyc + 640, maxH = 140;
    for (let i = 0; i < bars; i++) {
      const x = bx0 + i * (bw + bg2);
      rr(ctx, x, by - maxH, bw, maxH, 8); ctx.fillStyle = 'rgba(255,255,255,0.055)'; ctx.fill(); ctx.strokeStyle = 'rgba(160,190,230,0.14)'; ctx.lineWidth = 1.2; ctx.stroke();
      if (i === 0) {
        const hh = 28 * easeOut(seg(t, 20.7, 21.3));
        rr(ctx, x, by - hh, bw, hh, 8); ctx.fillStyle = COL.steel; ctx.fill();
      }
    }
    txt(ctx, '1×', gx + gw / 2, cyc + 760, { font: '700 124px SG', fill: '#AEBAD0', align: 'center' });
    txt(ctx, '基准发电量', gx + gw / 2, cyc + 786, { font: '500 21px SCM', fill: COL.muted, align: 'center' });
    ctx.restore();
    ctx.restore();
  }
  // space card
  const sk = anim(t, t0 + 0.20, 0.5, easeOut);
  const sx0 = 568;
  if (sk > 0) {
    ctx.save(); ctx.globalAlpha = sk; ctx.translate(0, (1 - sk) * 34);
    glow(ctx, sx0 + gw / 2, cyc + 380, 310, COL.lime, 0.18);
    glass(ctx, sx0, cyc, gw, chh, 34, { fill1: 'rgba(12,26,46,0.95)', fill2: 'rgba(6,14,27,0.97)', stroke: rgba(COL.lime, 0.6), shadow: { color: rgba(COL.lime, 0.15), blur: 34, y: 12 }, lw: 2 });
    ctx.save(); rr(ctx, sx0, cyc, gw, chh, 34); ctx.clip();
    const sg = ctx.createLinearGradient(0, cyc, 0, cyc + 420); sg.addColorStop(0, 'rgba(212,255,79,0.14)'); sg.addColorStop(1, 'rgba(12,26,46,0)');
    ctx.fillStyle = sg; ctx.fillRect(sx0, cyc, gw, 430);
    // mini sun
    const msx = sx0 + gw - 74, msy = cyc + 86;
    glow(ctx, msx, msy, 96, COL.amber, 0.45);
    ctx.fillStyle = COL.amber; ctx.beginPath(); ctx.arc(msx, msy, 32, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(COL.amber, 0.8); ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + t * 0.25; line(ctx, msx + Math.cos(a) * 42, msy + Math.sin(a) * 42, msx + Math.cos(a) * (52 + 5 * Math.sin(t * 2 + i)), msy + Math.sin(a) * (52 + 5 * Math.sin(t * 2 + i))); }
    // bright panel
    drawSolarPanelProp(ctx, sx0 + gw / 2, cyc + 252, 1.02, { tilt: -8, c1: '#123E86', c2: '#2F86E0', c3: '#0F336C', stand: true, glowEdge: true, accent: COL.lime, shine: (t * 0.3 + 0.3) % 1 });
    // header
    ic(ctx, 'sun', COL.lime, sx0 + 28, cyc + 28, 38);
    txt(ctx, '太空', sx0 + 78, cyc + 58, { font: '800 36px SCB', fill: COL.ink });
    txt(ctx, '无云层遮挡', sx0 + 80, cyc + 86, { font: '500 21px SCM', fill: COL.lime });
    // bars
    const bars = 8, bw = 26, bg2 = 13, bx0 = sx0 + (gw - (bars * bw + (bars - 1) * bg2)) / 2, by = cyc + 640, maxH = 140;
    for (let i = 0; i < bars; i++) {
      const x = bx0 + i * (bw + bg2);
      rr(ctx, x, by - maxH, bw, maxH, 8); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill(); ctx.strokeStyle = 'rgba(160,190,230,0.15)'; ctx.lineWidth = 1.2; ctx.stroke();
      const fk = easeOut(seg(t, 21.24 + i * 0.085, 21.56 + i * 0.085));
      if (fk > 0) {
        const hh = Math.max(2, maxH * fk);
        rr(ctx, x, by - hh, bw, hh, 8);
        const bg = ctx.createLinearGradient(0, by - hh, 0, by); bg.addColorStop(0, '#FFF7C2'); bg.addColorStop(0.4, COL.lime); bg.addColorStop(1, '#8EDB3A');
        ctx.fillStyle = bg; ctx.shadowColor = COL.lime; ctx.shadowBlur = 18; ctx.fill(); ctx.shadowBlur = 0;
      }
    }
    // big 8x
    const stp = anim(t, 22.0, 0.45, easeOutBack);
    ctx.save(); ctx.globalAlpha = stp; ctx.translate(sx0 + gw / 2, cyc + 706); ctx.scale(0.82 + 0.18 * stp, 0.82 + 0.18 * stp); ctx.translate(-(sx0 + gw / 2), -(cyc + 706));
    const bg8 = ctx.createLinearGradient(0, cyc + 610, 0, cyc + 760); bg8.addColorStop(0, '#FFFFFF'); bg8.addColorStop(0.5, '#F2FFD2'); bg8.addColorStop(1, COL.lime);
    glow(ctx, sx0 + gw / 2, cyc + 705, 150, COL.lime, 0.24);
    txt(ctx, '8×', sx0 + gw / 2, cyc + 760, { font: '700 146px SG', fill: bg8, align: 'center', shadow: { color: rgba(COL.lime, 0.45), blur: 34, y: 6 } });
    ctx.restore();
    txt(ctx, '最高发电量', sx0 + gw / 2, cyc + 786, { font: '500 21px SCM', fill: COL.soft, align: 'center' });
    ctx.restore();
    ctx.restore();
  }
  // burst particles at 22.05
  const bp = seg(t, 22.05, 22.75);
  if (bp > 0 && bp < 1) {
    ctx.save(); ctx.globalAlpha = 1 - bp;
    for (let i = 0; i < 14; i++) {
      const a = i * 2.399 + 0.4; const rad = 80 + easeOut(bp) * 170;
      const px = 792 + Math.cos(a) * rad, py = 1000 + Math.sin(a) * rad * 0.75;
      glow(ctx, px, py, 14, i % 2 ? COL.lime : COL.amber, 0.8); ctx.fillStyle = i % 2 ? COL.lime : COL.amber; ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  footnote(ctx, '来源：《科普时报》2026-04-03（合适轨道单位面积辐射量可达地面 8–10 倍）');
}

function drawHeatScene(ctx, t) {
  const t0 = BEATS.s3_heat[0], t1 = BEATS.s3_heat[1];
  // full bleed speaker
  if (SPK.full) {
    ctx.drawImage(SPK.full, 0, 0, W, H);
  } else if (SPK.card) {
    ctx.drawImage(SPK.card, 0, 0, W, H);
  }
  const heat = smooth(seg(t, 24.70, 25.05));
  const cold = 1 - smooth(seg(t, 24.64, 24.95));
  // cold wash
  ctx.save(); ctx.globalAlpha = cold;
  const cg = ctx.createLinearGradient(0, 0, W, H); cg.addColorStop(0, 'rgba(16,62,112,0.42)'); cg.addColorStop(0.5, 'rgba(10,36,78,0.18)'); cg.addColorStop(1, 'rgba(6,18,46,0.38)');
  ctx.fillStyle = cg; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // heat wash
  if (heat > 0.001) {
    ctx.save(); ctx.globalAlpha = heat;
    const hg = ctx.createLinearGradient(W, 0, 0, H * 0.85); hg.addColorStop(0, 'rgba(255,96,38,0.42)'); hg.addColorStop(0.5, 'rgba(170,46,20,0.18)'); hg.addColorStop(1, 'rgba(40,12,10,0.05)');
    ctx.fillStyle = hg; ctx.fillRect(0, 0, W, H);
    glow(ctx, 880, 920, 640, COL.orange, 0.42 * heat);
    glow(ctx, 960, 420, 380, COL.red, 0.22 * heat);
    ctx.restore();
    // rising sparks
    ctx.save(); ctx.globalAlpha = heat;
    for (let i = 0; i < 26; i++) {
      const ph = ((t * 0.35 + i * 0.137) % 1);
      const px = 680 + ((i * 97) % 370) + Math.sin(t * 2 + i) * 20;
      const py = 1330 - ph * 680;
      const al = Math.sin(ph * Math.PI) * 0.8;
      glow(ctx, px, py, 16, i % 3 === 0 ? COL.amber : COL.orange, 0.5 * al);
      ctx.fillStyle = rgba(COL.amber, 0.9 * al); ctx.beginPath(); ctx.arc(px, py, 2.4 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
    // heat shimmer waves on right
    ctx.strokeStyle = rgba('#FFD9A0', 0.16); ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      for (let k = 0; k <= 22; k++) {
        const yy = 420 + j * 165 + k * 21;
        const xx = 1042 - (k % 2 ? 0 : 12) + Math.sin(k * 0.6 + t * 3 + j) * 10;
        if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  // dark gradients for readability
  const gt = ctx.createLinearGradient(0, 0, 0, 420); gt.addColorStop(0, 'rgba(3,6,13,0.85)'); gt.addColorStop(0.55, 'rgba(3,6,13,0.35)'); gt.addColorStop(1, 'rgba(3,6,13,0)');
  ctx.fillStyle = gt; ctx.fillRect(0, 0, W, 460);
  // smooth left-side readability wash (full-height, no boxy edges)
  const gl = ctx.createLinearGradient(0, 0, 760, 0);
  gl.addColorStop(0, 'rgba(3,7,15,0.74)'); gl.addColorStop(0.42, 'rgba(3,7,15,0.42)'); gl.addColorStop(0.78, 'rgba(3,7,15,0.12)'); gl.addColorStop(1, 'rgba(3,7,15,0)');
  ctx.fillStyle = gl; ctx.fillRect(0, 0, 760, H);
  const gb = ctx.createLinearGradient(0, 1420, 0, H); gb.addColorStop(0, 'rgba(3,6,13,0)'); gb.addColorStop(0.55, 'rgba(3,6,13,0.72)'); gb.addColorStop(1, 'rgba(3,6,13,0.94)');
  ctx.fillStyle = gb; ctx.fillRect(0, 1420, W, H - 1420);
  // chapter pill (overlay)
  chapterPill(ctx, t, '03', '反常识', heat > 0.5 ? COL.orange : COL.cyan, { x: 64, y: 122, alpha: anim(t, t0 + 0.04, 0.3) });
  // cold text
  const cOut = 1 - smooth(seg(t, 24.62, 24.86));
  if (cOut > 0.001) {
    ctx.save(); ctx.globalAlpha = cOut;
    const ck = anim(t, t0 + 0.12, 0.45, easeOut);
    ctx.translate(0, (1 - ck) * 26);
    const cx0 = 64, cy0 = 800;
    glass(ctx, cx0, cy0 - 58, 388, 84, 26, { fill1: 'rgba(10,26,46,0.72)', fill2: 'rgba(8,20,38,0.72)', stroke: rgba(COL.cyan, 0.45), shadow: { color: 'rgba(0,0,0,0.35)', blur: 24, y: 10 } });
    ic(ctx, 'snowflake', COL.cyan, cx0 + 22, cy0 - 44, 54);
    txt(ctx, '太空那么冷', cx0 + 92, cy0 + 0, { font: '900 52px SCK', fill: COL.ink, shadow: { color: 'rgba(0,0,0,0.6)', blur: 18, y: 3 } });
    ctx.restore();
  }
  // heat text
  const hIn = smooth(seg(t, 24.80, 25.02));
  if (hIn > 0.001) {
    ctx.save(); ctx.globalAlpha = hIn;
    // heading
    const hk = anim(t, 24.82, 0.36, easeOut);
    ctx.save(); ctx.translate(0, (1 - hk) * 30);
    glass(ctx, 64, 692, 432, 82, 26, { fill1: 'rgba(38,16,12,0.72)', fill2: 'rgba(20,10,10,0.72)', stroke: rgba(COL.orange, 0.6), shadow: { color: 'rgba(0,0,0,0.4)', blur: 24, y: 10 } });
    ic(ctx, 'flame', COL.orange, 86, 706, 52);
    txt(ctx, '最怕的居然是', 144, 752, { font: '900 50px SCK', fill: COL.ink, shadow: { color: 'rgba(0,0,0,0.65)', blur: 18, y: 3 } });
    ctx.restore();
    // giant 热
    const pk = anim(t, 24.86, 0.5, easeOutExpo);
    const shake = Math.sin(t * 38) * 5 * (1 - seg(t, 24.86, 25.3)) + Math.sin(t * 2.2) * 1.5;
    const hx = 924 + shake, hy = 1026;
    glow(ctx, hx, hy - 110, 340, COL.orange, 0.45);
    glow(ctx, hx, hy - 100, 190, COL.red, 0.22);
    ctx.save(); ctx.translate(hx, hy - 110); ctx.scale(1.35 - 0.35 * pk, 1.35 - 0.35 * pk); ctx.translate(-hx, -(hy - 110));
    const tg = ctx.createLinearGradient(0, hy - 370, 0, hy + 10); tg.addColorStop(0, '#FFF0A8'); tg.addColorStop(0.4, '#FFB347'); tg.addColorStop(1, '#FF4B2B');
    txt(ctx, '热', hx, hy, { font: '900 304px SCK', fill: tg, align: 'center', shadow: { color: rgba(COL.orange, 0.85), blur: 54, y: 10 } });
    ctx.restore();
    // orbit arc around 热
    ctx.strokeStyle = rgba(COL.amber, 0.45); ctx.lineWidth = 2.4; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -t * 36;
    ctx.beginPath(); ctx.ellipse(hx, hy - 130, 178, 212, 0.25, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = COL.amber; ctx.beginPath(); ctx.arc(hx + Math.cos(t * 1.3) * 178 * Math.cos(0.25), hy - 130 + Math.sin(t * 1.3) * 212, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // quick flash-in
  const fl = 1 - seg(t, t0, t0 + 0.28);
  if (fl > 0.001) { ctx.fillStyle = `rgba(210,240,255,${0.22 * fl})`; ctx.fillRect(0, 0, W, H); }
}

function drawVacuumStage(ctx, t) {
  const t0 = BEATS.s3_vacuum[0];
  drawPiP(ctx, t, { accent: COL.cyan });
  chapterPill(ctx, t, '03', '真空散热', COL.cyan, { x: 64, y: 122 });
  txt(ctx, 'VACUUM · 没有空气', 64, 224, { font: '600 23px MONO', fill: COL.cyan, ls: '2.4px', alpha: anim(t, t0 + 0.02, 0.35) });
  txt(ctx, '没有空气', 60, 312, { font: '900 82px SCK', fill: COL.ink, alpha: anim(t, t0 + 0.06, 0.42, easeOut) });
  txt(ctx, '风扇转得再快也没用', 64, 368, { font: '700 36px SCB', fill: COL.soft, alpha: anim(t, t0 + 0.25, 0.42) });
  // left heat server card
  const lk = anim(t, t0 + 0.04, 0.5, easeOut);
  const cardX = 64, cardY = 560, cardW = 372, cardH = 616;
  if (lk > 0) {
    ctx.save(); ctx.globalAlpha = lk; ctx.translate(0, (1 - lk) * 26);
    glass(ctx, cardX, cardY, cardW, cardH, 32, { fill1: 'rgba(38,24,24,0.82)', fill2: 'rgba(12,12,20,0.94)', stroke: rgba(COL.orange, 0.38), shadow: { color: 'rgba(0,0,0,0.35)', blur: 26, y: 12 } });
    ctx.save(); rr(ctx, cardX, cardY, cardW, cardH, 32); ctx.clip();
    glow(ctx, cardX + cardW / 2, 900, 250, COL.orange, 0.25 + 0.08 * pulse(t, 0.8));
    // rising heat waves
    ctx.strokeStyle = rgba(COL.orange, 0.35); ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      for (let k = 0; k <= 14; k++) {
        const yy = 720 + k * 12;
        const xx = 120 + j * 66 + Math.sin(k * 0.9 + t * 4 + j) * 9;
        if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
    drawIsoRack(ctx, cardX + cardW / 2, 1090, 172, 350, 46, { accent: COL.orange, t, front1: 'rgba(48,28,26,0.98)', front2: 'rgba(15,11,16,0.98)', topFill: rgba(COL.orange, 0.3), hotRow: 3, hotA: 0.32, trays: 7, lw: 2.4, glow: false });
    ctx.restore();
    ic(ctx, 'thermometer', COL.orange, cardX + 26, cardY + 24, 32);
    txt(ctx, 'AI 机柜', cardX + 68, cardY + 50, { font: '700 28px SCB', fill: COL.ink });
    txt(ctx, '热量持续积聚', cardX + 30, cardY + cardH - 28, { font: '600 24px SCM', fill: COL.amber });
    ctx.restore();
  }
  // right vacuum chamber panel
  const panX = 466, panY = 560, panW = 550, panH = 616;
  if (lk > 0) {
    ctx.save(); ctx.globalAlpha = lk; ctx.translate(0, (1 - lk) * 26);
    glass(ctx, panX, panY, panW, panH, 32, { fill1: 'rgba(11,24,44,0.88)', fill2: 'rgba(6,13,26,0.94)', stroke: rgba(COL.cyan, 0.28), shadow: { color: 'rgba(0,0,0,0.35)', blur: 26, y: 12 } });
    ctx.save(); rr(ctx, panX, panY, panW, panH, 32); ctx.clip();
    glow(ctx, panX + panW * 0.52, 850, 300, COL.cyan, 0.16);
    ctx.strokeStyle = 'rgba(130,170,255,0.06)'; ctx.lineWidth = 1;
    for (let x = panX + 40; x < panX + panW; x += 46) line(ctx, x + 0.5, panY + 64, x + 0.5, panY + panH - 20);
    for (let y = panY + 70; y < panY + panH; y += 46) line(ctx, panX + 14, y + 0.5, panX + panW - 14, y + 0.5);
    ctx.restore();
    ic(ctx, 'wind', COL.cyan, panX + 26, panY + 24, 30);
    txt(ctx, '真空环境', panX + 66, panY + 49, { font: '700 27px SCB', fill: COL.ink });
    txt(ctx, 'VACUUM · 无空气介质', panX + 190, panY + 48, { font: '600 18px MONO', fill: COL.muted, ls: '1.4px' });
    ctx.restore();
  }
  // right fan side
  const fk = anim(t, t0 + 0.16, 0.5, easeOut);
  if (fk > 0) {
    const fx = 744, fy = 852, fr = 156;
    // speed ramps
    const ang = (t - t0) * (8.5 + 5.5 * seg(t, t0, t0 + 3.2));
    ctx.save(); ctx.globalAlpha = fk;
    // air particles emitted and fading
    for (let i = 0; i < 16; i++) {
      const ph = ((t * 0.52 + i / 16) % 1);
      const a = (-0.75 + (i % 8) * 0.2) + 0.08 * Math.sin(i * 2.1);
      const rad = fr + 24 + ph * 150;
      const px = fx + Math.cos(a) * rad, py = fy + Math.sin(a) * rad;
      const al = (1 - ph) * 0.75;
      glow(ctx, px, py, 16, COL.cyan, 0.35 * al);
      ctx.fillStyle = rgba(COL.cyan, 0.9 * al); ctx.beginPath(); ctx.arc(px, py, 3.2 + (i % 2) * 1.4, 0, Math.PI * 2); ctx.fill();
    }
    // dashed airflow arcs
    ctx.save(); ctx.strokeStyle = rgba(COL.cyan, 0.45); ctx.lineWidth = 3; ctx.setLineDash([8, 12]); ctx.lineDashOffset = -t * 54; ctx.lineCap = 'round';
    for (const a of [-0.58, -0.2, 0.16]) {
      const ax0 = fx + Math.cos(a) * (fr + 22), ay0 = fy + Math.sin(a) * (fr + 22);
      const ax1 = fx + Math.cos(a) * (fr + 148), ay1 = fy + Math.sin(a) * (fr + 148);
      ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.quadraticCurveTo((ax0 + ax1) / 2 + 12, (ay0 + ay1) / 2 - 26, ax1, ay1); ctx.stroke();
    }
    ctx.restore();
    drawFan(ctx, fx, fy, fr, ang, { accent: COL.cyan, alpha: fk });
    // fail cross
    const xk = anim(t, 29.22, 0.42, easeOutBack);
    if (xk > 0) {
      ctx.save(); ctx.globalAlpha = clamp(xk * 1.6);
      const xx = 964, xy = 708;
      glow(ctx, xx, xy, 72, COL.orange, 0.35);
      ctx.beginPath(); ctx.arc(xx, xy, 36, 0, Math.PI * 2); ctx.fillStyle = 'rgba(42,16,12,0.95)'; ctx.fill();
      ctx.strokeStyle = COL.orange; ctx.lineWidth = 3.4; ctx.stroke();
      ctx.save(); ctx.translate(xx, xy); ctx.scale(xk, xk); ctx.rotate((1 - xk) * 0.6);
      ic(ctx, 'x', COL.orange, -20, -20, 40); ctx.restore();
      ctx.restore();
    }
    // fan labels
    const fa = anim(t, t0 + 0.5, 0.4);
    ctx.save(); ctx.globalAlpha = fa;
    rr(ctx, fx - 134, fy + fr + 28, 268, 44, 22); ctx.fillStyle = 'rgba(9,18,34,0.88)'; ctx.fill(); ctx.strokeStyle = rgba(COL.cyan, 0.4); ctx.lineWidth = 1.4; ctx.stroke();
    ic(ctx, 'fan', COL.cyan, fx - 118, fy + fr + 37, 26);
    txt(ctx, '风扇全速运转', fx - 84, fy + fr + 58, { font: '600 24px SCM', fill: COL.ink });
    const xa = anim(t, 29.3, 0.4);
    if (xa > 0) {
      ctx.globalAlpha = fa * xa;
      glow(ctx, fx, fy + fr + 138, 120, COL.orange, 0.16);
      ic(ctx, 'circle-slash', COL.orange, fx - 140, fy + fr + 108, 30);
      txt(ctx, '没有空气，热量带不走', fx - 102, fy + fr + 131, { font: '700 27px SCB', fill: COL.orange });
    }
    ctx.restore();
    ctx.restore();
  }
  footnote(ctx, '示意图：真空没有空气介质，风扇无法靠对流带走热量');
}

function drawRadiatorStage(ctx, t) {
  const t0 = BEATS.s3_radiator[0];
  drawPiP(ctx, t, { accent: COL.orange });
  chapterPill(ctx, t, '03', '辐射散热', COL.orange, { x: 64, y: 122 });
  txt(ctx, 'THERMAL RADIATION · 散热', 64, 224, { font: '600 23px MONO', fill: COL.amber, ls: '2.2px', alpha: anim(t, t0 + 0.02, 0.35) });
  // heading rich line
  ctx.save(); ctx.globalAlpha = anim(t, t0 + 0.06, 0.42, easeOut);
  let hx = 60;
  hx += txt(ctx, '热量靠', hx, 304, { font: '900 60px SCK', fill: COL.ink });
  hx += txt(ctx, '散热板', hx, 304, { font: '900 60px SCK', fill: COL.amber });
  hx += txt(ctx, '辐射出去', hx, 304, { font: '900 60px SCK', fill: COL.ink });
  ctx.restore();
  txt(ctx, '再大的风扇也没用，只能一点一点把热送进太空', 64, 362, { font: '500 28px SCM', fill: COL.muted, alpha: anim(t, t0 + 0.24, 0.42) });
  // small "辐射 → 太空" chip
  const ck = anim(t, t0 + 0.42, 0.4);
  if (ck > 0) {
    ctx.save(); ctx.globalAlpha = ck;
    rr(ctx, 724, 636, 258, 48, 24); ctx.fillStyle = rgba(COL.orange, 0.13); ctx.fill(); ctx.strokeStyle = rgba(COL.orange, 0.55); ctx.lineWidth = 1.5; ctx.stroke();
    ic(ctx, 'waves', COL.amber, 740, 647, 26);
    txt(ctx, '热辐射 → 太空', 778, 668, { font: '600 23px SCM', fill: COL.ink });
    ctx.restore();
  }
  const hotness = lerp(1.0, 0.58, smooth(seg(t, t0 + 0.3, t0 + 3.2)));
  // server rack
  const sk = anim(t, t0 + 0.02, 0.44, easeOut);
  if (sk > 0) {
    ctx.save(); ctx.globalAlpha = sk;
    glow(ctx, 210, 1030, 250, COL.orange, 0.25);
    drawIsoRack(ctx, 204, 1170, 166, 318 * easeOut(clamp(sk)), 42, { accent: COL.orange, t, front1: 'rgba(48,28,26,0.98)', front2: 'rgba(14,11,18,0.98)', topFill: rgba(COL.orange, 0.3), hotRow: 2, hotA: 0.45, trays: 7, lw: 2.4, glow: false });
    txt(ctx, 'AI 机柜', 204, 1232, { font: '700 28px SCB', fill: COL.soft, align: 'center' });
    ctx.restore();
  }
  // heat pipes + radiator panels
  const panels = [{ x: 424, w: 132, y: 770, h: 392 }, { x: 596, w: 132, y: 742, h: 420 }, { x: 768, w: 132, y: 770, h: 392 }];
  // pipes
  const pk = anim(t, t0 + 0.22, 0.42, easeOut);
  if (pk > 0) {
    ctx.save(); ctx.globalAlpha = pk;
    for (let j = 0; j < 3; j++) {
      const py = 960 + j * 54;
      const pg = ctx.createLinearGradient(256, py, panels[j].x, py); pg.addColorStop(0, rgba(COL.orange, 0.95)); pg.addColorStop(0.55, rgba(COL.amber, 0.8)); pg.addColorStop(1, rgba(COL.orange, 0.5));
      ctx.strokeStyle = pg; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.shadowColor = COL.orange; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.moveTo(256, py + 16); ctx.bezierCurveTo(320, py + 16, 340, panels[j].y + panels[j].h * 0.62, panels[j].x + 6, panels[j].y + panels[j].h * 0.62); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // flowing packets
    const fp = (t * 0.55) % 1;
    for (let j = 0; j < 3; j++) {
      const py = 960 + j * 54;
      const px = lerp(262, panels[j].x + 4, (fp + j * 0.18) % 1), pyy = lerp(py + 16, panels[j].y + panels[j].h * 0.62, easeInOut((fp + j * 0.18) % 1));
      glow(ctx, px, pyy, 18, '#FFF2B0', 0.9); ctx.fillStyle = '#FFF2B0'; ctx.beginPath(); ctx.arc(px, pyy, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // panels
  for (let j = 0; j < panels.length; j++) {
    const p = panels[j];
    const gk = easeOut(seg(t, t0 + 0.26 + j * 0.12, t0 + 0.72 + j * 0.12));
    if (gk <= 0) continue;
    ctx.save();
    ctx.globalAlpha = clamp(gk * 1.5);
    ctx.translate(p.x + p.w / 2, p.y + p.h); ctx.scale(1, 0.15 + 0.85 * gk); ctx.translate(-p.x - p.w / 2, -(p.y + p.h));
    glow(ctx, p.x + p.w / 2, p.y + p.h * 0.6, 190, COL.orange, 0.16 * hotness);
    rr(ctx, p.x, p.y, p.w, p.h, 20);
    const pgr = ctx.createLinearGradient(p.x, p.y + p.h, p.x + p.w, p.y);
    pgr.addColorStop(0, `rgba(${Math.round(160 + 70 * hotness)},${Math.round(70 + 30 * hotness)},28,0.96)`);
    pgr.addColorStop(0.42, `rgba(${Math.round(96 + 50 * hotness)},${Math.round(58 + 22 * hotness)},46,0.96)`);
    pgr.addColorStop(1, 'rgba(18,32,58,0.97)');
    ctx.fillStyle = pgr; ctx.fill();
    ctx.strokeStyle = rgba(COL.orange, 0.6); ctx.lineWidth = 2.4; ctx.stroke();
    // internal channels
    ctx.save(); rr(ctx, p.x, p.y, p.w, p.h, 20); ctx.clip();
    ctx.strokeStyle = 'rgba(255,224,170,0.28)'; ctx.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      const xx = p.x + 20 + k * 18.5;
      ctx.beginPath(); ctx.moveTo(xx, p.y + p.h - 18);
      for (let q = 1; q <= 8; q++) ctx.lineTo(xx + (q % 2 ? 5 : -5), p.y + p.h - 18 - (q * (p.h - 36)) / 8);
      ctx.stroke();
    }
    // moving heat gradient pulse
    const hg = ctx.createLinearGradient(0, p.y + p.h, 0, p.y);
    const off = 0.35 + 0.3 * Math.sin(t * 1.8 + j * 1.2);
    hg.addColorStop(Math.max(0, off - 0.2), 'rgba(255,170,80,0)'); hg.addColorStop(off, `rgba(255,196,110,${0.3 * hotness})`); hg.addColorStop(Math.min(1, off + 0.2), 'rgba(255,170,80,0)');
    ctx.fillStyle = hg; ctx.fillRect(p.x, p.y, p.w, p.h);
    // top sheen
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(p.x + 8, p.y + 8, p.w - 16, 10);
    ctx.restore();
    ctx.restore();
  }
  // radiating waves from right edges & tops
  if (pk > 0) {
    ctx.save(); ctx.globalAlpha = pk;
    for (let j = 0; j < panels.length; j++) {
      const p = panels[j];
      for (let k = 0; k < 4; k++) {
        const ph = ((t * 0.42 + k * 0.25 + j * 0.11) % 1);
        const startX = p.x + p.w + 8, startY = p.y + 34 + ((k * 97 + j * 53) % (p.h - 100));
        const len = 36 + 108 * ph;
        const al = Math.sin(ph * Math.PI) * 0.95;
        const wg = ctx.createLinearGradient(startX, 0, startX + len, 0);
        wg.addColorStop(0, rgba(COL.amber, 0.85 * al)); wg.addColorStop(1, rgba(COL.orange, 0));
        ctx.strokeStyle = wg; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let q = 0; q <= 14; q++) {
          const u = q / 14; const xx = startX + u * len; const yy = startY + Math.sin(u * 10 + t * 5 + k) * 8;
          if (q === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.stroke();
        if (k === 0) { glow(ctx, startX + len, startY + 2, 18, COL.amber, 0.5 * al); ctx.fillStyle = rgba('#FFE7B0', al); ctx.beginPath(); ctx.arc(startX + len, startY + 2, 3.6, 0, Math.PI * 2); ctx.fill(); }
      }
      // upward waves from panel top
      for (let k = 0; k < 2; k++) {
        const ph = ((t * 0.38 + k * 0.5 + j * 0.19) % 1);
        const sx = p.x + 30 + k * 68, sy = p.y - 8, len = 30 + 78 * ph, al = Math.sin(ph * Math.PI) * 0.9;
        const wg = ctx.createLinearGradient(0, sy, 0, sy - len); wg.addColorStop(0, rgba(COL.amber, 0.8 * al)); wg.addColorStop(1, rgba(COL.amber, 0));
        ctx.strokeStyle = wg; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let q = 0; q <= 12; q++) { const u = q / 12; const yy = sy - u * len; const xx = sx + Math.sin(u * 9 + t * 5 + k) * 7; if (q === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy); }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // bottom heat scale / progress
  const ba = anim(t, t0 + 0.6, 0.4);
  if (ba > 0) {
    ctx.save(); ctx.globalAlpha = ba;
    glass(ctx, 64, 1256, 952, 64, 22, { fill1: 'rgba(16,25,44,0.8)', fill2: 'rgba(8,14,26,0.86)', stroke: 'rgba(150,190,255,0.16)' });
    ic(ctx, 'waves', COL.orange, 86, 1272, 32);
    txt(ctx, '热量 → 热辐射 → 太空', 132, 1298, { font: '600 26px SCM', fill: COL.ink });
    // bar
    const bx = 486, bw = 490, byy = 1282;
    rr(ctx, bx, byy, bw, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
    const coolP = smooth(seg(t, t0 + 0.7, t0 + 3.15));
    rr(ctx, bx, byy, Math.max(16, bw * (0.96 - 0.5 * coolP)), 12, 6);
    const cg = ctx.createLinearGradient(bx, 0, bx + bw, 0); cg.addColorStop(0, COL.orange); cg.addColorStop(1, COL.amber);
    ctx.fillStyle = cg; ctx.fill();
    txt(ctx, '温度', bx - 14, 1296, { font: '500 21px SCM', fill: COL.muted, align: 'right' });
    ctx.restore();
  }
  footnote(ctx, '示意：真空中没有空气对流，散热板以热辐射方式向太空排热');
}

function drawScene3(ctx, t) {
  const beat = beatAt(t);
  if (beat === 's3_heat') { drawHeatScene(ctx, t); return; }
  if (beat === 's3_energy') drawEnergyStage(ctx, t);
  else if (beat === 's3_orbit') drawOrbitStage(ctx, t);
  else if (beat === 's3_solar') drawSolarStage(ctx, t);
  else if (beat === 's3_vacuum') drawVacuumStage(ctx, t);
  else if (beat === 's3_radiator') drawRadiatorStage(ctx, t);
  stageWipe(ctx, t, 16.30, COL.cyan, 104, 1500);
  stageWipe(ctx, t, 19.62, COL.lime, 104, 1500);
  stageWipe(ctx, t, 26.44, COL.cyan, 104, 1500);
  stageWipe(ctx, t, 30.28, COL.orange, 104, 1500);
}

// ---------------------------------------------------------------- scene 4: cosmic rays / recovery / roadmap / constellation / future
function bez2(p0, p1, p2, u) {
  const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
  return [a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1]];
}
function bez3(p0, p1, p2, p3, u) {
  const v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}

const CHIP = { bx: 200, by: 672, bw: 560, bh: 560, ox: 252, oy: 724, cs: 66, gap: 12, tc: 3, tr: 2 };
const CHIP_BITS = (() => {
  const r = rng(5150), a = [];
  for (let i = 0; i < 36; i++) a.push(r() < 0.5 ? '0' : '1');
  a[CHIP.tr * 6 + CHIP.tc] = '0';
  return a;
})();
const COSMIC_HIT = 37.98, COSMIC_FLIP = 38.56, RECOVER_SCAN0 = 41.30, RECOVER_SCAN1 = 42.30, RECOVER_OK = 43.82;

function chipCellRect(r, c) { return { x: CHIP.ox + c * (CHIP.cs + CHIP.gap), y: CHIP.oy + r * (CHIP.cs + CHIP.gap), w: CHIP.cs, h: CHIP.cs }; }
const TARGET_RECT = chipCellRect(CHIP.tr, CHIP.tc);
const TARGET_CX = TARGET_RECT.x + CHIP.cs / 2, TARGET_CY = TARGET_RECT.y + CHIP.cs / 2;

function drawChipBoard(ctx, t, mode) {
  const cosmic = mode === 'cosmic';
  const restored = !cosmic && t >= RECOVER_OK;
  const tcol = cosmic ? (t >= COSMIC_HIT ? COL.red : COL.lime) : restored ? COL.lime : (t >= RECOVER_SCAN1 ? COL.amber : COL.red);
  let dx = 0, dy = 0;
  if (cosmic && t >= COSMIC_HIT) {
    const d = t - COSMIC_HIT;
    if (d < 0.5) { const amp = 8 * Math.exp(-d * 11); dx = Math.sin(d * 74) * amp; dy = Math.cos(d * 63) * amp * 0.7; }
  }
  const { bx, by, bw, bh } = CHIP;
  ctx.save(); ctx.translate(dx, dy);
  glow(ctx, bx + bw / 2, by + bh / 2, 360, cosmic ? COL.violet : COL.lime, 0.16);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
  rr(ctx, bx, by, bw, bh, 38);
  const bg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  if (cosmic) { bg.addColorStop(0, 'rgba(21,22,52,0.97)'); bg.addColorStop(1, 'rgba(8,10,26,0.98)'); }
  else { bg.addColorStop(0, 'rgba(14,30,40,0.97)'); bg.addColorStop(1, 'rgba(6,14,24,0.98)'); }
  ctx.fillStyle = bg; ctx.fill(); ctx.restore();
  rr(ctx, bx + 1.2, by + 1.2, bw - 2.4, bh - 2.4, 37);
  ctx.strokeStyle = cosmic ? rgba(COL.violet, 0.5) : rgba(COL.lime, 0.4); ctx.lineWidth = 2.2; ctx.stroke();
  ctx.save(); ctx.strokeStyle = cosmic ? 'rgba(179,156,255,0.55)' : 'rgba(212,255,79,0.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let x = bx + 48; x <= bx + bw - 48; x += 29) { line(ctx, x, by - 13, x, by - 2); line(ctx, x, by + bh + 2, x, by + bh + 13); }
  for (let y = by + 48; y <= by + bh - 48; y += 29) { line(ctx, bx - 13, y, bx - 2, y); line(ctx, bx + bw + 2, y, bx + bw + 13, y); }
  ctx.restore();
  ctx.save(); ctx.strokeStyle = cosmic ? rgba(COL.violet, 0.65) : rgba(COL.lime, 0.6); ctx.lineWidth = 3; ctx.lineCap = 'round';
  line(ctx, bx + 18, by + 44, bx + 18, by + 18); line(ctx, bx + 18, by + 18, bx + 44, by + 18);
  line(ctx, bx + bw - 18, by + bh - 44, bx + bw - 18, by + bh - 18); line(ctx, bx + bw - 18, by + bh - 18, bx + bw - 44, by + bh - 18);
  ctx.restore();
  txt(ctx, cosmic ? 'AI CHIP · DIE 6×6' : 'AI CHIP · SELF-CHECK', bx + 28, by + 36, { font: '600 16px MONO', fill: 'rgba(160,180,220,0.6)', ls: '1.5px' });
  txt(ctx, cosmic ? 'SEU TEST' : 'SEU RECOVERY', bx + bw - 28, by + 36, { font: '600 16px MONO', fill: cosmic ? rgba(COL.violet, 0.75) : rgba(COL.lime, 0.7), align: 'right', ls: '1.4px' });
  const scanY = by + seg(t, RECOVER_SCAN0, RECOVER_SCAN1) * (bh + 30);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const rc = chipCellRect(r, c);
      const idx = r * 6 + c, isT = (c === CHIP.tc && r === CHIP.tr);
      const cx0 = rc.x + CHIP.cs / 2, cy0 = rc.y + CHIP.cs / 2;
      let bit = CHIP_BITS[idx], bitCol = 'rgba(164,190,240,0.72)';
      let bgA = 'rgba(26,36,72,0.72)', borderC = 'rgba(130,160,255,0.17)';
      let scanFlash = 0;
      if (!cosmic) {
        const d = scanY - cy0;
        if (d > -10 && d < 70) scanFlash = Math.max(0, 1 - Math.abs(d - 24) / 44);
        if (scanFlash > 0) { bgA = `rgba(${Math.round(26 + 30 * scanFlash)},${Math.round(36 + 60 * scanFlash)},${Math.round(72 + 10 * scanFlash)},0.82)`; borderC = rgba(COL.lime, 0.25 + 0.6 * scanFlash); }
      }
      if (isT) {
        if (cosmic) {
          bit = CHIP_BITS[idx];
          if (t >= COSMIC_HIT) {
            if (t >= COSMIC_FLIP) bit = '1';
            else bit = (Math.floor(t * 26) % 2 === 0 && t < COSMIC_HIT + 0.52) ? '0' : '1';
          }
          bgA = t >= COSMIC_HIT ? 'rgba(110,30,34,0.88)' : 'rgba(52,66,38,0.88)';
          borderC = rgba(tcol, 0.95); bitCol = tcol;
        } else {
          bit = restored ? '0' : '1';
          bgA = restored ? 'rgba(38,74,42,0.9)' : (t >= RECOVER_SCAN1 ? 'rgba(96,54,28,0.9)' : 'rgba(96,30,34,0.9)');
          borderC = rgba(tcol, 0.95); bitCol = tcol;
        }
      }
      rr(ctx, rc.x, rc.y, rc.w, rc.h, 13); ctx.fillStyle = bgA; ctx.fill();
      ctx.strokeStyle = borderC; ctx.lineWidth = isT ? 3 : 1.6; ctx.stroke();
      let jx = 0, jy = 0;
      if (isT && cosmic && t >= COSMIC_HIT && t < COSMIC_FLIP) { jx = Math.sin(t * 90) * 3.5; jy = Math.cos(t * 71) * 2.5; }
      txt(ctx, bit, cx0 + jx, cy0 + 2 + jy, { font: '700 30px MONO', fill: bitCol, align: 'center', baseline: 'middle', alpha: isT ? 1 : 0.9 });
      if (isT) {
        const pad = 5, L = 14;
        ctx.save(); ctx.strokeStyle = tcol; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.shadowColor = tcol; ctx.shadowBlur = 12;
        line(ctx, rc.x - pad, rc.y - pad + L, rc.x - pad, rc.y - pad); line(ctx, rc.x - pad, rc.y - pad, rc.x - pad + L, rc.y - pad);
        line(ctx, rc.x + rc.w + pad - L, rc.y - pad, rc.x + rc.w + pad, rc.y - pad); line(ctx, rc.x + rc.w + pad, rc.y - pad, rc.x + rc.w + pad, rc.y - pad + L);
        line(ctx, rc.x - pad, rc.y + rc.h + pad - L, rc.x - pad, rc.y + rc.h + pad); line(ctx, rc.x - pad, rc.y + rc.h + pad, rc.x - pad + L, rc.y + rc.h + pad);
        line(ctx, rc.x + rc.w + pad - L, rc.y + rc.h + pad, rc.x + rc.w + pad, rc.y + rc.h + pad); line(ctx, rc.x + rc.w + pad, rc.y + rc.h + pad, rc.x + rc.w + pad, rc.y + rc.h + pad - L);
        ctx.restore();
      }
    }
  }
  if (!cosmic) {
    const sp = seg(t, RECOVER_SCAN0, RECOVER_SCAN1);
    if (sp > 0 && sp < 1) {
      ctx.save(); rr(ctx, bx, by, bw, bh, 38); ctx.clip();
      const sy = by + sp * (bh + 30);
      const sg = ctx.createLinearGradient(0, sy - 110, 0, sy + 4);
      sg.addColorStop(0, 'rgba(212,255,79,0)'); sg.addColorStop(0.75, 'rgba(212,255,79,0.2)'); sg.addColorStop(1, 'rgba(212,255,79,0.72)');
      ctx.fillStyle = sg; ctx.fillRect(bx, sy - 110, bw, 114);
      ctx.fillStyle = 'rgba(240,255,200,0.95)'; ctx.shadowColor = COL.lime; ctx.shadowBlur = 22; ctx.fillRect(bx, sy - 2, bw, 3.4);
      ctx.restore();
    }
  }
  const burstT = cosmic ? COSMIC_HIT : RECOVER_OK;
  const bcol = cosmic ? COL.red : COL.lime;
  if (t >= burstT && t < burstT + 0.85) {
    const d = (t - burstT) / 0.85, e = easeOut(d);
    ctx.save(); ctx.globalAlpha = 1 - d;
    ctx.strokeStyle = bcol; ctx.lineWidth = 4.5; ctx.shadowColor = bcol; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(TARGET_CX, TARGET_CY, 36 + e * 300, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2.2; ctx.globalAlpha = (1 - d) * 0.7;
    ctx.beginPath(); ctx.arc(TARGET_CX, TARGET_CY, 24 + easeOut(d) * 170, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    for (let i = 0; i < 12; i++) {
      const a = i * 0.5236 + 0.3, r1 = 46 + e * 160, r2 = r1 + 22 * (1 - d);
      ctx.globalAlpha = (1 - d) * 0.85; ctx.strokeStyle = i % 2 ? COL.amber : bcol; ctx.lineWidth = 3.2;
      line(ctx, TARGET_CX + Math.cos(a) * r1, TARGET_CY + Math.sin(a) * r1, TARGET_CX + Math.cos(a) * r2, TARGET_CY + Math.sin(a) * r2);
    }
    ctx.restore();
  }
  if (cosmic && t >= COSMIC_HIT && t < COSMIC_HIT + 0.18) {
    const f = 1 - (t - COSMIC_HIT) / 0.18;
    ctx.save(); rr(ctx, bx, by, bw, bh, 38); ctx.clip();
    ctx.fillStyle = `rgba(255,226,190,${0.5 * f})`; ctx.fillRect(bx, by, bw, bh); ctx.restore();
  }
  ctx.restore();
}

function drawChipCallout(ctx, t, mode) {
  const cosmic = mode === 'cosmic';
  const restored = !cosmic && t >= RECOVER_OK;
  const x = 790, y = 800, w = 226, h = 286;
  const acc = cosmic ? COL.red : (restored ? COL.lime : t >= RECOVER_SCAN1 ? COL.amber : COL.red);
  const appear = cosmic ? anim(t, COSMIC_HIT, 0.36, easeOutBack) : 1;
  if (appear <= 0.001) return;
  ctx.save(); ctx.globalAlpha = clamp(appear * 1.5);
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(0.85 + 0.15 * appear, 0.85 + 0.15 * appear); ctx.translate(-x - w / 2, -y - h / 2);
  glow(ctx, x + w / 2, y + h / 2, 165, acc, 0.2);
  glass(ctx, x, y, w, h, 28, { fill1: 'rgba(15,24,44,0.94)', fill2: 'rgba(7,13,26,0.96)', stroke: rgba(acc, 0.65), shadow: { color: 'rgba(0,0,0,0.4)', blur: 24, y: 12 }, lw: 1.8 });
  const chipTxt = cosmic ? '单粒子翻转' : (restored ? '自主恢复' : (t >= RECOVER_SCAN1 ? '已定位错误' : '自检扫描中'));
  const chipW = measure(ctx, chipTxt, '700 22px SCB') + 36;
  rr(ctx, x + 20, y + 20, chipW, 40, 20); ctx.fillStyle = rgba(acc, 0.16); ctx.fill(); ctx.strokeStyle = rgba(acc, 0.55); ctx.lineWidth = 1.3; ctx.stroke();
  txt(ctx, chipTxt, x + 38, y + 48, { font: '700 22px SCB', fill: acc });
  txt(ctx, 'SEU', x + w - 22, y + 46, { font: '600 16px MONO', fill: COL.dim, align: 'right', ls: '1.5px' });
  let lcol, rcol, lch, rch;
  if (cosmic) { lcol = COL.soft; rcol = COL.red; lch = '0'; rch = '1'; }
  else { lcol = restored ? COL.amber : COL.red; rcol = restored ? COL.lime : COL.soft; lch = '1'; rch = '0'; }
  const cy = y + 150;
  txt(ctx, lch, x + 46, cy, { font: '700 84px SG', fill: lcol, alpha: cosmic && t < COSMIC_FLIP ? 0.55 + 0.45 * Math.abs(Math.sin(t * 20)) : 1 });
  ctx.strokeStyle = rgba(acc, 0.85); ctx.fillStyle = rgba(acc, 0.85); ctx.lineWidth = 4; ctx.lineCap = 'round';
  line(ctx, x + 94, cy - 28, x + 146, cy - 28);
  ctx.beginPath(); ctx.moveTo(x + 146, cy - 38); ctx.lineTo(x + 160, cy - 28); ctx.lineTo(x + 146, cy - 18); ctx.closePath(); ctx.fill();
  txt(ctx, rch, x + 172, cy, { font: '700 84px SG', fill: rcol, alpha: !cosmic && !restored ? 0.45 : 1 });
  const lbl = cosmic ? '一个比特被改写' : (restored ? '比特已恢复' : (t >= RECOVER_SCAN1 ? '定位到错误比特' : '逐位扫描校验'));
  txt(ctx, lbl, x + w / 2, y + 208, { font: '600 23px SCM', fill: COL.ink, align: 'center' });
  txt(ctx, cosmic ? '高能粒子打进芯片' : (restored ? '结果已自动纠正' : '发现错误，准备恢复'), x + w / 2, y + 244, { font: '500 20px SCM', fill: COL.muted, align: 'center' });
  ctx.restore();
}

function drawChipResult(ctx, t, mode) {
  const cosmic = mode === 'cosmic';
  const errored = cosmic ? t >= 39.42 : t < RECOVER_OK;
  const acc = errored ? COL.red : COL.lime;
  const x = 124, y = 1262, w = 832, h = 110;
  glass(ctx, x, y, w, h, 28, { fill1: 'rgba(13,23,44,0.92)', fill2: 'rgba(7,13,26,0.95)', stroke: errored ? rgba(COL.red, 0.5) : rgba(COL.lime, 0.45), shadow: { color: 'rgba(0,0,0,0.35)', blur: 22, y: 10 } });
  ic(ctx, 'binary', COL.cyan, x + 22, y + 38, 34);
  txt(ctx, '运算结果', x + 66, y + 65, { font: '600 25px SCM', fill: COL.soft });
  const bitsX = x + 236, bitsY = y + 72;
  const bit = errored ? '1' : '0';
  const pre = '0101 0', post = '10';
  const f = '700 38px MONO';
  let jx = 0;
  const errT = cosmic ? 39.42 : RECOVER_OK;
  if (Math.abs(t - errT) < 0.26) jx = Math.sin(t * 110) * 4;
  ctx.save(); ctx.translate(jx, 0);
  let xx = bitsX;
  xx += txt(ctx, pre, xx, bitsY, { font: f, fill: 'rgba(201,214,236,0.92)' });
  ctx.fillStyle = rgba(acc, 0.16); rr(ctx, xx - 5, bitsY - 36, 28, 46, 8); ctx.fill();
  xx += txt(ctx, bit, xx, bitsY, { font: f, fill: acc });
  xx += txt(ctx, post, xx, bitsY, { font: f, fill: 'rgba(201,214,236,0.92)' });
  ctx.restore();
  const sw = 190, sx = x + w - sw - 22, sy = y + 29;
  rr(ctx, sx, sy, sw, 52, 26); ctx.fillStyle = rgba(acc, 0.14); ctx.fill(); ctx.strokeStyle = rgba(acc, 0.65); ctx.lineWidth = 1.5; ctx.stroke();
  ic(ctx, errored ? 'circle-alert' : 'circle-check', acc, sx + 16, sy + 12, 28);
  txt(ctx, errored ? '结果错了' : '结果正确', sx + 52, sy + 35, { font: '700 25px SCB', fill: acc });
}

function drawCosmicStage(ctx, t) {
  drawPiP(ctx, t, { accent: COL.violet, enter: anim(t, 33.84, 0.42, easeOut) });
  chapterPill(ctx, t, '04', '宇宙射线', COL.violet, { x: 64, y: 122, alpha: anim(t, 34.08, 0.3) });
  txt(ctx, 'RADIATION · 宇宙射线', 64, 224, { font: '600 23px MONO', fill: COL.violet, ls: '2.4px', alpha: anim(t, 34.12, 0.35) });
  txt(ctx, '看不见的宇宙射线', 60, 302, { font: '900 62px SCK', fill: COL.ink, alpha: anim(t, 34.16, 0.42, easeOut), shadow: { color: rgba(COL.violet, 0.25), blur: 24, y: 4 } });
  txt(ctx, '一颗高能粒子，就可能改写一个比特', 64, 356, { font: '500 27px SCM', fill: COL.muted, alpha: anim(t, 34.34, 0.4) });
  const p0 = [-70, 480], p1 = [150, 560], p2 = [TARGET_CX, TARGET_CY];
  drawChipBoard(ctx, t, 'cosmic');
  drawChipCallout(ctx, t, 'cosmic');
  drawChipResult(ctx, t, 'cosmic');
  const hit = COSMIC_HIT, launch = hit - 1.56;
  const u = seg(t, launch, hit);
  if (t >= 35.55 && t < hit + 0.25) {
    ctx.save();
    ctx.strokeStyle = rgba(COL.violet, 0.24); ctx.lineWidth = 2; ctx.setLineDash([5, 12]); ctx.lineCap = 'round';
    ctx.beginPath(); for (let k = 0; k <= 24; k++) { const q = bez2(p0, p1, p2, k / 24); if (k === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); } ctx.stroke(); ctx.setLineDash([]);
    if (u > 0) {
      const trail = 0.20;
      for (let k = 0; k <= 30; k++) {
        const uq = Math.max(0, u - trail + (trail * k) / 30);
        const q = bez2(p0, p1, p2, uq);
        const rel = k / 30;
        glow(ctx, q[0], q[1], 9 + 24 * rel, COL.violet, 0.18 + 0.5 * rel * rel);
        ctx.fillStyle = `rgba(${Math.round(180 + 70 * rel)},${Math.round(150 + 80 * rel)},255,${0.18 + 0.8 * rel * rel})`;
        ctx.beginPath(); ctx.arc(q[0], q[1], 1.6 + 4.2 * rel * rel, 0, Math.PI * 2); ctx.fill();
      }
      if (u < 1) {
        const q = bez2(p0, p1, p2, u);
        glow(ctx, q[0], q[1], 60, COL.violet, 0.85);
        glow(ctx, q[0], q[1], 24, '#FFFFFF', 0.95);
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(q[0], q[1], 6.5, 0, Math.PI * 2); ctx.fill();
        for (let k = 0; k < 3; k++) { const a = u * 26 + k * 2.1; ctx.strokeStyle = rgba(COL.violet, 0.55); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q[0], q[1], 18 + k * 8, a, a + 1.4); ctx.stroke(); }
      }
    }
    ctx.restore();
  }
  const lk = anim(t, 35.72, 0.4);
  if (lk > 0 && t < 39.2) {
    ctx.save(); ctx.globalAlpha = lk * (1 - seg(t, 38.7, 39.1));
    glass(ctx, 64, 458, 210, 48, 24, { fill1: 'rgba(23,18,48,0.88)', fill2: 'rgba(12,10,28,0.9)', stroke: rgba(COL.violet, 0.55), shadow: { color: 'rgba(0,0,0,0.3)', blur: 16, y: 8 } });
    ic(ctx, 'radiation', COL.violet, 78, 469, 26);
    txt(ctx, '高能粒子', 114, 489, { font: '700 24px SCM', fill: COL.ink });
    ctx.restore();
  }
  footnote(ctx, '来源：NVIDIA Newsroom 2026-12-01（radiation tolerance / single-event upset recovery）');
}

function drawRecoverStage(ctx, t) {
  const t0 = BEATS.s4_recover[0];
  drawPiP(ctx, t, { accent: COL.lime });
  chapterPill(ctx, t, '04', '自主容错', COL.lime, { x: 64, y: 122 });
  txt(ctx, 'FAULT TOLERANCE · 自主容错', 64, 224, { font: '600 23px MONO', fill: COL.lime, ls: '2.2px', alpha: anim(t, t0 + 0.02, 0.32) });
  txt(ctx, '自己发现，自己恢复', 60, 302, { font: '900 64px SCK', fill: COL.ink, alpha: anim(t, t0 + 0.05, 0.42, easeOut), shadow: { color: rgba(COL.lime, 0.22), blur: 24, y: 4 } });
  const steps = [['01', '扫描发现'], ['02', '定位错误'], ['03', '自主恢复']];
  let active = 0;
  if (t >= RECOVER_SCAN1) active = 1;
  if (t >= RECOVER_OK) active = 2;
  const sx0 = 64, sy0 = 340, sw = 184, sh = 44, sgap = 14;
  for (let i = 0; i < 3; i++) {
    const x = sx0 + i * (sw + sgap);
    const isA = i === active, done = i < active;
    ctx.save(); ctx.globalAlpha = anim(t, t0 + 0.18 + i * 0.08, 0.35) * (isA ? 1 : 0.82);
    rr(ctx, x, sy0, sw, sh, 22);
    ctx.fillStyle = isA ? rgba(active === 2 ? COL.lime : COL.cyan, 0.18) : 'rgba(255,255,255,0.045)'; ctx.fill();
    ctx.strokeStyle = isA ? rgba(active === 2 ? COL.lime : COL.cyan, 0.8) : done ? rgba(COL.lime, 0.45) : 'rgba(150,175,220,0.22)'; ctx.lineWidth = 1.6; ctx.stroke();
    if (done) ic(ctx, 'check', COL.lime, x + 12, sy0 + 11, 22);
    else txt(ctx, steps[i][0], x + 16, sy0 + 29, { font: '700 18px MONO', fill: isA ? (active === 2 ? COL.lime : COL.cyan) : COL.dim });
    txt(ctx, steps[i][1], x + (done ? 40 : 50), sy0 + 30, { font: '600 22px SCM', fill: isA ? COL.ink : done ? COL.soft : COL.muted });
    if (i < 2) { ctx.strokeStyle = 'rgba(150,175,220,0.25)'; ctx.lineWidth = 2; line(ctx, x + sw + 2, sy0 + sh / 2, x + sw + sgap - 2, sy0 + sh / 2); }
    ctx.restore();
  }
  drawChipBoard(ctx, t, 'recover');
  drawChipCallout(ctx, t, 'recover');
  drawChipResult(ctx, t, 'recover');
  const okK = anim(t, RECOVER_OK + 0.15, 0.45, easeOutBack);
  if (okK > 0) {
    ctx.save(); ctx.globalAlpha = clamp(okK * 1.5);
    const bx = 640, by = 592 - 8 * Math.sin(t * 2.5);
    rr(ctx, bx, by, 232, 52, 26); ctx.fillStyle = rgba(COL.lime, 0.15); ctx.fill(); ctx.strokeStyle = rgba(COL.lime, 0.75); ctx.lineWidth = 1.6; ctx.stroke();
    ic(ctx, 'shield-check', COL.lime, bx + 14, by + 11, 30);
    txt(ctx, '已自动恢复', bx + 52, by + 34, { font: '700 25px SCB', fill: COL.lime });
    ctx.restore();
  }
  footnote(ctx, '来源：NVIDIA Newsroom 2026-12-01（radiation tolerance / single-event upset recovery）');
}

function drawTimelineStage(ctx, t) {
  const t0 = BEATS.s4_timeline[0];
  drawPiP(ctx, t, { accent: COL.cyan });
  const out = 1 - smooth(seg(t, 48.62, 48.82));
  const inp = smooth(seg(t, 48.66, 48.88));
  chapterPill(ctx, t, '05', '发射时间表', COL.cyan, { x: 64, y: 122, alpha: out });
  chapterPill(ctx, t, '05', '中国方案', COL.lime, { x: 64, y: 122, alpha: inp });
  if (out > 0.001) {
    ctx.save(); ctx.globalAlpha *= out; ctx.translate(0, (1 - out) * -30);
    txt(ctx, 'ROADMAP · 发射时间表', 64, 224, { font: '600 23px MONO', fill: COL.cyan, ls: '2.4px', alpha: anim(t, t0 + 0.0, 0.3) });
    const ak = anim(t, t0 + 0.04, 0.4);
    ctx.save(); ctx.globalAlpha *= ak;
    ctx.beginPath(); ctx.arc(90, 278, 24, 0, Math.PI * 2); ctx.fillStyle = 'rgba(25,42,74,0.95)'; ctx.fill(); ctx.strokeStyle = rgba(COL.cyan, 0.7); ctx.lineWidth = 2; ctx.stroke();
    txt(ctx, 'EM', 90, 285, { font: '700 19px MONO', fill: COL.cyan, align: 'center', ls: '0.5px' });
    txt(ctx, '马斯克的说法', 126, 287, { font: '600 28px SCM', fill: COL.soft });
    txt(ctx, '“', 290, 268, { font: '900 56px SCK', fill: rgba(COL.cyan, 0.55) });
    ctx.restore();
    const bk = anim(t, t0 + 0.08, 0.44, easeOutExpo);
    ctx.save(); ctx.beginPath(); ctx.rect(40, 300, 660, 140); ctx.clip();
    txt(ctx, '最早', 64, 402 + (1 - bk) * 80, { font: '900 66px SCK', fill: COL.soft, alpha: clamp(bk * 1.5) });
    ctx.restore();
    const ck = anim(t, t0 + 0.14, 0.5, easeOutExpo);
    ctx.save(); ctx.beginPath(); ctx.rect(40, 430, 680, 250); ctx.clip();
    const yg = ctx.createLinearGradient(0, 440, 0, 660); yg.addColorStop(0, '#FFFFFF'); yg.addColorStop(0.55, '#E7FFD0'); yg.addColorStop(1, COL.lime);
    txt(ctx, '2027', 52, 652 + (1 - ck) * 150, { font: '700 252px SG', fill: yg, alpha: clamp(ck * 1.5), shadow: { color: rgba(COL.lime, 0.3), blur: 34, y: 8 } });
    ctx.restore();
    const dk = anim(t, t0 + 0.38, 0.4);
    txt(ctx, '年发射', 64, 736, { font: '900 64px SCK', fill: COL.ink, alpha: dk });
    txt(ctx, 'SpaceX × NVIDIA · Kyber Galaxy', 286, 731, { font: '600 19px MONO', fill: COL.muted, alpha: dk, ls: '0.6px' });
    const p0 = [128, 1268], p1 = [168, 940], p2 = [542, 840], p3 = [790, 930];
    const rp = easeInOut(seg(t, 46.38, 47.95));
    ctx.save();
    ctx.strokeStyle = 'rgba(111,231,255,0.30)'; ctx.lineWidth = 2.6; ctx.setLineDash([8, 12]); ctx.lineCap = 'round'; ctx.lineDashOffset = -t * 28;
    ctx.beginPath(); for (let k = 0; k <= 40; k++) { const q = bez3(p0, p1, p2, p3, k / 40); if (k === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); } ctx.stroke();
    ctx.setLineDash([]);
    if (rp > 0) {
      ctx.strokeStyle = rgba(COL.lime, 0.9); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.shadowColor = COL.lime; ctx.shadowBlur = 14;
      ctx.beginPath(); const NN = Math.max(2, Math.floor(40 * rp)); for (let k = 0; k <= NN; k++) { const q = bez3(p0, p1, p2, p3, (rp * k) / NN); if (k === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); } ctx.stroke();
      ctx.shadowBlur = 0;
    }
    if (t >= 46.30 && rp < 0.995) {
      const q = bez3(p0, p1, p2, p3, rp), q2 = bez3(p0, p1, p2, p3, Math.min(1, rp + 0.02));
      const ang = Math.atan2(q2[1] - q[1], q2[0] - q[0]) + Math.PI / 4;
      for (let k = 0; k < 7; k++) {
        const ph = ((t * 2.2 + k * 0.14) % 1);
        glow(ctx, q[0] - 24 + Math.sin(k * 2.3 + t * 18) * 12, q[1] + 30 + ph * 64, 18, k % 2 ? COL.orange : COL.amber, 0.5 * (1 - ph));
      }
      glow(ctx, q[0], q[1], 68, COL.lime, 0.35);
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(ang); ic(ctx, 'rocket', COL.ink, -28, -28, 56); ctx.restore();
    }
    ctx.restore();
    const dkp = anim(t, 47.8, 0.5, easeOutBack);
    if (dkp > 0) {
      const ex = 790, ey = 930;
      ctx.save(); ctx.globalAlpha = clamp(dkp * 1.5);
      glow(ctx, ex, ey, 140, COL.lime, 0.28);
      ctx.strokeStyle = rgba(COL.lime, 0.65); ctx.lineWidth = 2.4; ctx.setLineDash([8, 9]); ctx.lineDashOffset = -t * 24;
      ctx.beginPath(); ctx.ellipse(ex, ey, 132, 46, -0.2, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = rgba(COL.cyan, 0.35); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(ex, ey, 96, 0.2, Math.PI * 1.1); ctx.stroke();
      drawSatellite(ctx, ex, ey, 0.72, -0.12, t, { accent: COL.cyan, glowA: 1.2 });
      ctx.restore();
      ctx.save(); ctx.globalAlpha = clamp(dkp * 1.5); ctx.translate(0, (1 - dkp) * 24);
      const cx = 620, cy = 1006, cw = 398, ch = 188;
      glass(ctx, cx, cy, cw, ch, 28, { fill1: 'rgba(14,28,50,0.93)', fill2: 'rgba(7,14,28,0.96)', stroke: rgba(COL.lime, 0.55), shadow: { color: 'rgba(0,0,0,0.4)', blur: 26, y: 12 } });
      ic(ctx, 'calendar', COL.lime, cx + 24, cy + 22, 30);
      txt(ctx, '最早发射窗口', cx + 66, cy + 46, { font: '600 25px SCM', fill: COL.soft });
      txt(ctx, '2027', cx + 24, cy + 128, { font: '700 86px SG', fill: COL.lime });
      txt(ctx, '年', cx + 222, cy + 126, { font: '700 33px SCB', fill: COL.ink });
      txt(ctx, 'SpaceX × NVIDIA · Kyber Galaxy', cx + 26, cy + 168, { font: '600 17px MONO', fill: COL.muted, ls: '0.6px' });
      ctx.strokeStyle = rgba(COL.lime, 0.35); ctx.lineWidth = 2; ctx.setLineDash([5, 9]);
      line(ctx, cx + cw / 2, cy + ch, 790, 1206); ctx.setLineDash([]);
      ctx.restore();
    }
    const trk = anim(t, t0 + 0.42, 0.45);
    if (trk > 0) {
      ctx.save(); ctx.globalAlpha *= trk;
      const ly = 1284, lx0 = 110, lx1 = 970;
      rr(ctx, lx0, ly - 3, lx1 - lx0, 6, 3); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
      const pr = easeInOut(seg(t, 46.35, 48.0));
      rr(ctx, lx0, ly - 3, Math.max(10, (lx1 - lx0) * pr), 6, 3);
      const tg = ctx.createLinearGradient(lx0, 0, lx1, 0); tg.addColorStop(0, COL.cyan); tg.addColorStop(1, COL.lime); ctx.fillStyle = tg; ctx.fill();
      for (const [nx, lab, col, sub] of [[170, '现在', COL.muted, '2026'], [790, '最早发射', COL.lime, '2027']]) {
        glow(ctx, nx, ly, 28, col, 0.5);
        ctx.fillStyle = '#07101F'; ctx.beginPath(); ctx.arc(nx, ly, 10, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
        if (pr * (lx1 - lx0) + lx0 >= nx - 4) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(nx, ly, 4.5, 0, Math.PI * 2); ctx.fill(); }
        txt(ctx, lab, nx, ly + 44, { font: '600 23px SCM', fill: col, align: 'center' });
        txt(ctx, sub, nx, ly + 72, { font: '700 18px MONO', fill: COL.dim, align: 'center', ls: '1px' });
      }
      txt(ctx, '轨道 AI 服务器', 935, ly - 18, { font: '600 20px SCM', fill: COL.muted, align: 'right' });
      ctx.restore();
    }
    ctx.restore();
  }
  if (inp > 0.001) {
    ctx.save(); ctx.globalAlpha = inp;
    const slide = (1 - easeOut(clamp(inp))) * 60;
    glow(ctx, 430, 700, 520, COL.lime, 0.18);
    txt(ctx, 'CHINA · 中国方案', 64, 236, { font: '600 25px MONO', fill: COL.lime, ls: '2.6px' });
    const cg = ctx.createLinearGradient(50, 320, 660, 500); cg.addColorStop(0, '#FFFFFF'); cg.addColorStop(0.5, COL.cyan); cg.addColorStop(1, COL.lime);
    txt(ctx, '中国方案', 52 - slide, 498, { font: '900 166px SCK', fill: cg, shadow: { color: rgba(COL.cyan, 0.3), blur: 36, y: 8 } });
    txt(ctx, '之江实验室 · 三体计算星座', 64, 582, { font: '700 42px SCB', fill: COL.ink });
    txt(ctx, '不只是看别人做，我们自己的太空算力，已经在轨道上。', 64, 640, { font: '500 28px SCM', fill: COL.muted });
    const arcC = { x: 540, y: 1510, rx: 440, ry: 610 };
    ctx.save();
    ctx.strokeStyle = rgba(COL.cyan, 0.35); ctx.lineWidth = 2.4; ctx.setLineDash([8, 12]); ctx.lineDashOffset = -t * 26;
    ctx.beginPath(); ctx.ellipse(arcC.x, arcC.y, arcC.rx, arcC.ry, 0, Math.PI * 1.16, Math.PI * 1.84); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 12; i++) {
      const k = seg(t, 48.74 + i * 0.05, 49.02 + i * 0.05);
      if (k <= 0) continue;
      const e = easeOutBack(k);
      const a = Math.PI * (1.16 + (0.68 * i) / 11);
      const px = arcC.x + Math.cos(a) * arcC.rx, py = arcC.y + Math.sin(a) * arcC.ry;
      glow(ctx, px, py, 26, i % 2 ? COL.lime : COL.cyan, 0.6 * e);
      ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.arc(px, py, 6.5 * e, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = i % 2 ? COL.lime : COL.cyan; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(px, py, (13 + 2 * Math.sin(t * 3 + i)) * e, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    txt(ctx, '下一站', 64, 820, { font: '600 22px MONO', fill: COL.dim, ls: '2.2px' });
    ctx.restore();
  }
  stageWipe(ctx, t, 48.70, COL.lime, 104, 1500);
  footnote(ctx, out > 0.5 ? '来源：NVIDIA GTC 2026-12-01；CNBC 报道（计划 2027 年发射）' : '');
}

function drawConstellationStage(ctx, t) {
  const t0 = BEATS.s4_const[0];
  drawPiP(ctx, t, { accent: COL.cyan });
  chapterPill(ctx, t, '06', '中国方案', COL.cyan, { x: 64, y: 122 });
  txt(ctx, 'CHINA · 太空计算', 64, 204, { font: '600 22px MONO', fill: COL.cyan, ls: '2.6px', alpha: anim(t, t0 + 0.04, 0.34) });
  txt(ctx, '之江实验室', 64, 250, { font: '600 32px SCM', fill: COL.lime, alpha: anim(t, t0 + 0.10, 0.38) });
  const ttK = anim(t, t0 + 0.16, 0.5, easeOutExpo);
  ctx.save(); ctx.beginPath(); ctx.rect(40, 255, 660, 112); ctx.clip();
  const tg = ctx.createLinearGradient(50, 270, 620, 350); tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(0.55, '#CFF8FF'); tg.addColorStop(1, COL.cyan);
  txt(ctx, '三体计算星座', 58, 350 + (1 - ttK) * 100, { font: '900 90px SCK', fill: tg, alpha: clamp(ttK * 1.5), shadow: { color: rgba(COL.cyan, 0.25), blur: 28, y: 5 } });
  ctx.restore();
  const dk = anim(t, 52.05, 0.45, easeOutBack);
  if (dk > 0) {
    ctx.save(); ctx.globalAlpha = clamp(dk * 1.5);
    ctx.translate(64, 420); ctx.scale(0.84 + 0.16 * dk, 0.84 + 0.16 * dk); ctx.translate(-64, -420);
    glow(ctx, 70, 404, 90, COL.lime, 0.25);
    const dw = txt(ctx, '2025.05', 64, 424, { font: '700 62px SG', fill: COL.lime, shadow: { color: rgba(COL.lime, 0.35), blur: 22, y: 4 } });
    rr(ctx, 64 + dw + 18, 380, 152, 46, 23); ctx.fillStyle = rgba(COL.lime, 0.14); ctx.fill(); ctx.strokeStyle = rgba(COL.lime, 0.55); ctx.lineWidth = 1.4; ctx.stroke();
    ic(ctx, 'rocket', COL.lime, 64 + dw + 28, 390, 24);
    txt(ctx, '首发入轨', 64 + dw + 58, 411, { font: '600 23px SCM', fill: COL.ink });
    ctx.restore();
  }
  const ecx = 540, ecy = 1076, eR = 202;
  const orbitA = { rx: 446, ry: 192, rot: -0.22 }, orbitB = { rx: 366, ry: 238, rot: 0.36 };
  const posOn = (orb, ang, scale = 1) => {
    const lx = Math.cos(ang) * orb.rx * scale, ly = Math.sin(ang) * orb.ry * scale;
    return [ecx + lx * Math.cos(orb.rot) - ly * Math.sin(orb.rot), ecy + lx * Math.sin(orb.rot) + ly * Math.cos(orb.rot)];
  };
  const ok = anim(t, 50.0, 0.7, easeOut);
  ctx.save(); ctx.globalAlpha = ok;
  for (const [orb, col, dash] of [[orbitA, COL.cyan, [14, 10]], [orbitB, COL.violet, [7, 10]]]) {
    ctx.save(); ctx.translate(ecx, ecy); ctx.rotate(orb.rot);
    ctx.strokeStyle = rgba(col, 0.14); ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(0, 0, orb.rx, orb.ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = rgba(col, 0.72); ctx.lineWidth = 2.4; ctx.setLineDash(dash); ctx.lineDashOffset = -t * 22;
    ctx.beginPath(); ctx.ellipse(0, 0, orb.rx, orb.ry, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  ctx.restore();
  const ek = anim(t, 50.05, 0.65, easeOut);
  drawEarth(ctx, ecx, ecy, eR, { alpha: ek, rot: 0.2 + (t - 50) * 0.012, lightX: -0.45, lightY: -0.52, rim: COL.cyan });
  const satDefs = [];
  for (let i = 0; i < 6; i++) satDefs.push({ orb: orbitA, ang: 0.32 + i * (Math.PI * 2 / 6), k: i * 2 });
  for (let i = 0; i < 6; i++) satDefs.push({ orb: orbitB, ang: 0.86 + i * (Math.PI * 2 / 6), k: i * 2 + 1 });
  const satPos = [];
  let satsShown = 0;
  for (const sd of satDefs) {
    const [px, py] = posOn(sd.orb, sd.ang);
    satPos[sd.k] = [px, py];
    const st = 53.24 + sd.k * 0.122;
    if (seg(t, st, st + 0.42) > 0) satsShown++;
  }
  const lk = anim(t, 54.62, 0.55);
  if (lk > 0) {
    ctx.save(); ctx.globalAlpha = lk * 0.62;
    const drawLink = (i, j) => {
      const a = satPos[i], b = satPos[j]; if (!a || !b) return;
      ctx.strokeStyle = rgba(COL.cyan, 0.4); ctx.lineWidth = 1.8; line(ctx, a[0], a[1], b[0], b[1]);
      const ph = (t * 0.5 + i * 0.17) % 1; const px = lerp(a[0], b[0], ph), py = lerp(a[1], b[1], ph);
      glow(ctx, px, py, 9, COL.cyan, 0.85); ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.arc(px, py, 2.4, 0, Math.PI * 2); ctx.fill();
    };
    const A = [0, 2, 4, 6, 8, 10], B = [1, 3, 5, 7, 9, 11];
    for (let i = 0; i < 6; i++) { drawLink(A[i], A[(i + 1) % 6]); drawLink(B[i], B[(i + 1) % 6]); drawLink(A[i], B[i]); drawLink(A[i], B[(i + 5) % 6]); }
    ctx.restore();
  }
  for (const sd of satDefs) {
    const [px, py] = satPos[sd.k];
    const st = 53.24 + sd.k * 0.122;
    const k = seg(t, st, st + 0.44);
    if (k <= 0) continue;
    const e = easeOutBack(k, 1.4);
    const rrScale = 1.10 - 0.10 * k;
    const x = ecx + (px - ecx) * rrScale, y = ecy + (py - ecy) * rrScale;
    ctx.save(); ctx.globalAlpha = clamp(k * 1.7);
    if (k < 1) {
      const grd = ctx.createLinearGradient(ecx, ecy, px, py); grd.addColorStop(0, rgba(COL.cyan, 0)); grd.addColorStop(1, rgba(COL.lime, 0.7));
      ctx.strokeStyle = grd; ctx.lineWidth = 4; ctx.lineCap = 'round'; line(ctx, ecx + (px - ecx) * 0.5, ecy + (py - ecy) * 0.5, x, y);
    }
    glow(ctx, x, y, 58, sd.k % 2 ? COL.violet : COL.cyan, 0.28);
    const rot = Math.atan2(py - ecy, px - ecx) + Math.PI / 2;
    drawSatellite(ctx, x, y, 0.44 * (0.6 + 0.4 * e), rot * 0.25, t + sd.k, { accent: sd.k % 2 ? COL.violet : COL.cyan, glow: false });
    const age = t - (st + 0.12);
    if (age > 0 && age < 0.9) {
      const pp = age / 0.9; ctx.globalAlpha *= (1 - pp); ctx.strokeStyle = sd.k % 2 ? COL.violet : COL.lime; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(x, y, 18 + pp * 38, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  const inner = { rx: 314, ry: 226, rot: 0.10 };
  const innerK = anim(t, 56.62, 0.5);
  if (innerK > 0) {
    ctx.save(); ctx.globalAlpha = innerK;
    ctx.save(); ctx.translate(ecx, ecy); ctx.rotate(inner.rot);
    ctx.strokeStyle = rgba(COL.lime, 0.36); ctx.lineWidth = 2.2; ctx.setLineDash([3, 9]); ctx.lineDashOffset = -t * 16;
    ctx.beginPath(); ctx.ellipse(0, 0, inner.rx, inner.ry, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore(); ctx.restore();
  }
  let modelsShown = 0;
  for (let i = 0; i < 10; i++) {
    const st = 56.86 + i * 0.135;
    const k = seg(t, st, st + 0.34);
    if (k <= 0) continue;
    modelsShown++;
    const ang = -Math.PI * 0.94 + (i / 10) * Math.PI * 2 + 0.25;
    const [px, py] = posOn(inner, ang);
    const e = easeOutBack(k, 1.6);
    ctx.save(); ctx.globalAlpha = clamp(k * 1.8);
    glow(ctx, px, py, 34, COL.lime, 0.42 + 0.15 * pulse(t, 1.2, i));
    ctx.translate(px, py); ctx.scale(0.5 + 0.5 * e, 0.5 + 0.5 * e);
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,22,24,0.95)'; ctx.fill();
    ctx.strokeStyle = COL.lime; ctx.lineWidth = 2.4; ctx.stroke();
    txt(ctx, 'AI', 0, 1, { font: '700 13px MONO', fill: COL.lime, align: 'center', baseline: 'middle' });
    const rr0 = 22 + ((t * 34 + i * 9) % 26);
    ctx.globalAlpha *= 0.4; ctx.strokeStyle = COL.lime; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, rr0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  const c1k = anim(t, 53.22, 0.36);
  if (c1k > 0) {
    ctx.save(); ctx.globalAlpha = c1k; ctx.translate(0, (1 - easeOut(c1k)) * 24);
    glass(ctx, 64, 1368, 452, 82, 26, { fill1: 'rgba(14,28,50,0.93)', fill2: 'rgba(7,14,28,0.96)', stroke: rgba(COL.cyan, 0.5), shadow: { color: 'rgba(0,0,0,0.35)', blur: 20, y: 8 } });
    ic(ctx, 'satellite', COL.cyan, 84, 1392, 34);
    txt(ctx, String(Math.min(12, satsShown)), 180, 1424, { font: '700 50px SG', fill: COL.lime, align: 'right' });
    txt(ctx, '颗计算卫星', 194, 1420, { font: '700 28px SCB', fill: COL.ink });
    ctx.restore();
  }
  const c2k = anim(t, 56.84, 0.36);
  if (c2k > 0) {
    ctx.save(); ctx.globalAlpha = c2k; ctx.translate(0, (1 - easeOut(c2k)) * 24);
    glow(ctx, 780, 1410, 190, COL.lime, 0.14);
    glass(ctx, 548, 1368, 468, 82, 26, { fill1: 'rgba(18,30,34,0.93)', fill2: 'rgba(8,15,20,0.96)', stroke: rgba(COL.lime, 0.6), shadow: { color: 'rgba(0,0,0,0.35)', blur: 20, y: 8 } });
    ic(ctx, 'sparkles', COL.lime, 568, 1392, 34);
    txt(ctx, String(modelsShown), 676, 1424, { font: '700 50px SG', fill: COL.lime, align: 'right' });
    txt(ctx, '个 AI 模型与应用', 690, 1420, { font: '700 28px SCB', fill: COL.ink });
    ctx.restore();
  }
  footnote(ctx, '来源：新华社 2025-05-14；科技日报 2026-02（10 个 AI 模型与应用在轨部署验证）', { y: 1482 });
}

function drawFutureStage(ctx, t) {
  const t0 = BEATS.s4_future[0], tOut = 63.51;
  drawPiP(ctx, t, { accent: COL.cyan });
  const outK = smooth(seg(t, tOut - 0.04, tOut + 0.28));
  // night earth horizon
  const eh = anim(t, t0 - 0.02, 0.85, easeOut);
  const erc = 1240, ex = 540, ey = 2600;
  const topY = ey - erc;
  ctx.save(); ctx.globalAlpha = eh;
  glow(ctx, 540, topY + 40, 760, COL.blue, 0.28);
  const ag = ctx.createLinearGradient(0, topY - 80, 0, topY + 180);
  ag.addColorStop(0, 'rgba(77,159,255,0)'); ag.addColorStop(0.45, 'rgba(77,159,255,0.34)'); ag.addColorStop(1, 'rgba(77,159,255,0)');
  ctx.fillStyle = ag; ctx.fillRect(0, topY - 80, W, 260);
  ctx.save(); ctx.beginPath(); ctx.arc(ex, ey, erc, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#071428'; ctx.fillRect(0, topY, W, 600);
  if (IMG.earth) { ctx.globalAlpha *= 0.24; ctx.drawImage(IMG.earth, ex - 1480, ey - 1480, 2960, 2960); ctx.globalAlpha = eh; }
  const nightG = ctx.createLinearGradient(0, topY, 0, topY + 360); nightG.addColorStop(0, 'rgba(8,22,48,0.15)'); nightG.addColorStop(0.45, 'rgba(4,10,24,0.78)'); nightG.addColorStop(1, 'rgba(3,7,15,0.96)');
  ctx.fillStyle = nightG; ctx.fillRect(0, topY, W, 600);
  const lr = rng(909);
  for (let i = 0; i < 140; i++) {
    const xx = lr() * W, yy = topY + 14 + Math.pow(lr(), 1.8) * 190;
    const al = (0.25 + 0.65 * lr()) * (0.75 + 0.25 * Math.sin(t * 1.3 + i));
    glow(ctx, xx, yy, 9 + lr() * 10, i % 3 ? COL.amber : COL.cyan, 0.55 * al);
    ctx.fillStyle = rgba(i % 3 ? '#FFD58A' : '#BFEAFF', al); ctx.beginPath(); ctx.arc(xx, yy, 1.2 + lr() * 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.save(); ctx.strokeStyle = rgba(COL.cyan, 0.9); ctx.lineWidth = 3.6; ctx.shadowColor = COL.cyan; ctx.shadowBlur = 32;
  ctx.beginPath(); ctx.arc(ex, ey, erc, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
  ctx.strokeStyle = rgba('#BFEFFF', 0.8); ctx.lineWidth = 1.6; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(ex, ey, erc - 4, Math.PI * 1.22, Math.PI * 1.78); ctx.stroke();
  ctx.restore();
  ctx.restore();
  // satellite
  const satIn = easeOut(seg(t, 58.80, 60.9));
  const sx = lerp(286, 424, satIn) + Math.sin(t * 0.45) * 7;
  const sy = lerp(735, 835, satIn) + Math.cos(t * 0.52) * 6;
  const gx = 692, gy = 1368;
  const bk = anim(t, 60.62, 0.55, easeOut);
  if (bk > 0) {
    ctx.save(); ctx.globalAlpha = bk;
    const bdx = gx - sx, bdy = gy - sy, bl = Math.hypot(bdx, bdy);
    const spread = 112;
    const g1 = [gx - spread, gy], g2 = [gx + spread, gy];
    const cg = ctx.createLinearGradient(sx, sy, gx, gy);
    const boost = 0.12 + 0.16 * smooth(seg(t, 62.3, 62.7));
    cg.addColorStop(0, rgba(COL.cyan, 0.62)); cg.addColorStop(0.5, rgba(COL.cyan, boost)); cg.addColorStop(1, rgba(COL.cyan, 0.05));
    poly(ctx, [[sx, sy], g2, g1]); ctx.fillStyle = cg; ctx.fill();
    ctx.strokeStyle = rgba(COL.cyan, 0.6); ctx.lineWidth = 2;
    line(ctx, sx, sy, g1[0], g1[1]); line(ctx, sx, sy, g2[0], g2[1]);
    for (let k = 0; k < 4; k++) {
      const ph = ((t * 0.55 + k * 0.25) % 1);
      const rr0 = 70 + ph * 520;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.atan2(bdy, bdx));
      ctx.strokeStyle = rgba(k % 2 ? COL.lime : COL.cyan, 0.55 * (1 - ph)); ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(0, 0, rr0, -0.24, 0.24); ctx.stroke(); ctx.restore();
    }
    const up = smooth(seg(t, 62.3, 62.62));
    for (let k = 0; k < 5; k++) {
      const ph = ((t * 0.62 + k * 0.21) % 1);
      const q = up > 0.5 ? 1 - ph : ph;
      const px = lerp(sx, gx, q) + Math.sin(k * 2.2 + t * 2) * 22, py = lerp(sy, gy, q);
      glow(ctx, px, py, 15, up > 0.5 ? COL.lime : COL.cyan, 0.8 * Math.sin(ph * Math.PI));
      ctx.fillStyle = up > 0.5 ? COL.lime : COL.cyan; ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
    }
    glow(ctx, gx, gy, 140, COL.cyan, 0.4);
    for (let k = 0; k < 3; k++) {
      const ph = ((t * 0.5 + k * 0.33) % 1);
      ctx.strokeStyle = rgba(k % 2 ? COL.lime : COL.cyan, 0.6 * (1 - ph)); ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(gx, gy + 4, 24 + ph * 150, (24 + ph * 150) * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  const satK = anim(t, 58.82, 0.5, easeOutBack);
  if (satK > 0) {
    ctx.save(); ctx.globalAlpha = clamp(satK * 1.5) * (1 - 0.25 * outK);
    drawSatellite(ctx, sx, sy, lerp(1.0, 1.18, satK), -0.10 + Math.sin(t * 0.4) * 0.04, t, { accent: COL.cyan, glowA: 1.3 });
    ctx.restore();
  }
  const futA = 1 - outK;
  if (futA > 0.001) {
    ctx.save(); ctx.globalAlpha = futA;
    footnote(ctx, '示意：卫星在轨处理推理请求，直接向地面返回结果', { alpha: anim(t, 61.5, 0.45) });
    ctx.save(); ctx.translate(0, -outK * 36);
    txt(ctx, 'FUTURE · 再过几年', 64, 210, { font: '600 24px MONO', fill: COL.cyan, ls: '2.4px', alpha: anim(t, 58.86, 0.34) });
    ctx.save(); ctx.beginPath(); ctx.rect(40, 230, 640, 110); ctx.clip();
    const a1 = anim(t, 59.66, 0.48, easeOutExpo);
    txt(ctx, '你问 AI 的', 60, 322 + (1 - a1) * 90, { font: '900 88px SCK', fill: COL.ink, alpha: clamp(a1 * 1.5), shadow: { color: 'rgba(0,0,0,0.45)', blur: 24, y: 5 } });
    ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(40, 330, 640, 120); ctx.clip();
    const a2 = anim(t, 59.88, 0.5, easeOutExpo);
    const fg = ctx.createLinearGradient(60, 350, 420, 430); fg.addColorStop(0, '#FFFFFF'); fg.addColorStop(0.55, COL.cyan); fg.addColorStop(1, COL.lime);
    txt(ctx, '一句话', 60, 428 + (1 - a2) * 100, { font: '900 92px SCK', fill: fg, alpha: clamp(a2 * 1.5), shadow: { color: rgba(COL.cyan, 0.3), blur: 28, y: 5 } });
    ctx.restore();
    const sl = easeOut(seg(t, 60.0, 60.6));
    ctx.save(); ctx.strokeStyle = COL.lime; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.shadowColor = COL.lime; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(64, 452); ctx.lineTo(64 + 356 * sl, 452); ctx.stroke(); ctx.restore();
    const sa = anim(t, 60.98, 0.42);
    txt(ctx, '答案，可能来自', 64, 502, { font: '500 30px SCM', fill: COL.soft, alpha: sa });
    txt(ctx, '头顶上的一颗卫星', 64, 548, { font: '800 34px SCB', fill: COL.lime, alpha: anim(t, 62.34, 0.4) });
    ctx.restore();
    ctx.restore();
    const ck = anim(t, 60.55, 0.46, easeOutBack);
    if (ck > 0) {
      const cx = 596, cy = 1074, cw = 420, ch = 228;
      ctx.save(); ctx.globalAlpha = clamp(ck * 1.5) * futA;
      ctx.translate(cx + cw / 2, cy + ch / 2); ctx.scale(0.86 + 0.14 * ck, 0.86 + 0.14 * ck); ctx.translate(-cx - cw / 2, -cy - ch / 2);
      glow(ctx, cx + cw / 2, cy + ch / 2, 270, COL.cyan, 0.18);
      glass(ctx, cx, cy, cw, ch, 30, { fill1: 'rgba(10,26,46,0.9)', fill2: 'rgba(6,14,28,0.95)', stroke: rgba(COL.cyan, 0.55), shadow: { color: 'rgba(0,0,0,0.45)', blur: 30, y: 14 }, lw: 1.8 });
      ic(ctx, 'orbit', COL.cyan, cx + 22, cy + 20, 28);
      txt(ctx, 'ORBITAL AI', cx + 60, cy + 42, { font: '700 20px MONO', fill: COL.cyan, ls: '2px' });
      const pl = pulse(t, 0.9);
      glow(ctx, cx + cw - 108, cy + 33, 14, COL.lime, 0.6 * pl); ctx.fillStyle = COL.lime; ctx.beginPath(); ctx.arc(cx + cw - 108, cy + 33, 4.2, 0, Math.PI * 2); ctx.fill();
      txt(ctx, t >= 62.36 ? '在轨响应' : '连接卫星', cx + cw - 94, cy + 39, { font: '600 19px SCM', fill: COL.soft });
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(cx + 22, cy + 64, cw - 44, 1.5);
      const r1 = anim(t, 60.86, 0.34);
      if (r1 > 0) {
        ctx.save(); ctx.globalAlpha *= r1;
        ctx.beginPath(); ctx.arc(cx + 48, cy + 108, 19, 0, Math.PI * 2); ctx.fillStyle = rgba(COL.cyan, 0.16); ctx.fill(); ctx.strokeStyle = rgba(COL.cyan, 0.5); ctx.lineWidth = 1.4; ctx.stroke();
        txt(ctx, '你', cx + 48, cy + 115, { font: '700 19px SCM', fill: COL.ink, align: 'center' });
        txt(ctx, '你问 AI 的一句话', cx + 80, cy + 116, { font: '600 26px SCM', fill: COL.ink });
        ctx.restore();
      }
      const ans = smooth(seg(t, 62.34, 62.58));
      if (r1 > 0) {
        ctx.save(); ctx.globalAlpha *= anim(t, 61.15, 0.34);
        ctx.beginPath(); ctx.arc(cx + 48, cy + 168, 19, 0, Math.PI * 2); ctx.fillStyle = rgba(COL.lime, 0.15); ctx.fill(); ctx.strokeStyle = rgba(COL.lime, 0.55); ctx.lineWidth = 1.4; ctx.stroke();
        ic(ctx, 'satellite-dish', COL.lime, cx + 34, cy + 154, 28);
        if (ans < 0.5) {
          txt(ctx, '信号上行中', cx + 80, cy + 176, { font: '600 25px SCM', fill: COL.muted });
          for (let k = 0; k < 3; k++) { const d = 0.4 + 0.6 * Math.abs(Math.sin(t * 4 - k * 0.8)); ctx.fillStyle = rgba(COL.cyan, d); ctx.beginPath(); ctx.arc(cx + 228 + k * 15, cy + 168, 4, 0, Math.PI * 2); ctx.fill(); }
        } else {
          txt(ctx, '卫星在回答', cx + 80, cy + 177, { font: '800 28px SCB', fill: COL.lime });
          for (let k = 0; k < 4; k++) { const h = 8 + 12 * Math.abs(Math.sin(t * 9 + k * 1.4)); ctx.fillStyle = rgba(COL.lime, 0.85); rr(ctx, cx + 228 + k * 10, cy + 168 - h / 2, 5, h, 2.5); ctx.fill(); }
          ic(ctx, 'circle-check', COL.lime, cx + cw - 54, cy + 154, 28);
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }
  if (outK > 0.001) {
    ctx.save(); ctx.globalAlpha = outK;
    // smooth edge-less scrim behind the closing title
    const sc = ctx.createRadialGradient(380, 1130, 120, 380, 1130, 720);
    sc.addColorStop(0, 'rgba(3,7,16,0.86)'); sc.addColorStop(0.5, 'rgba(3,7,16,0.62)'); sc.addColorStop(0.82, 'rgba(3,7,16,0.2)'); sc.addColorStop(1, 'rgba(3,7,16,0)');
    ctx.fillStyle = sc; ctx.fillRect(0, 0, W, H);
    glow(ctx, 420, 1120, 480, COL.cyan, 0.14);
    const kA = anim(t, tOut + 0.20, 0.4);
    ctx.save(); ctx.globalAlpha *= kA;
    ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.arc(78, 975, 5, 0, Math.PI * 2); ctx.fill();
    txt(ctx, 'ORBITAL COMPUTE · 下一次抬头', 96, 984, { font: '600 25px MONO', fill: COL.cyan, ls: '2px' });
    ctx.restore();
    const a1 = anim(t, tOut + 0.10, 0.55, easeOutExpo);
    const a2 = anim(t, tOut + 0.26, 0.58, easeOutExpo);
    ctx.save(); ctx.beginPath(); ctx.rect(40, 1000, 820, 136); ctx.clip();
    txt(ctx, '下一次抬头', 58, 1120 + (1 - a1) * 130, { font: '900 118px SCK', fill: COL.ink, alpha: clamp(a1 * 1.5), shadow: { color: 'rgba(0,0,0,0.6)', blur: 26, y: 6 } });
    ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(40, 1120, 860, 140); ctx.clip();
    const eg = ctx.createLinearGradient(58, 1140, 700, 1250); eg.addColorStop(0, '#FFFFFF'); eg.addColorStop(0.45, COL.cyan); eg.addColorStop(1, COL.lime);
    txt(ctx, 'AI 正在回答', 58, 1244 + (1 - a2) * 140, { font: '900 118px SCK', fill: eg, alpha: clamp(a2 * 1.5), shadow: { color: rgba(COL.cyan, 0.42), blur: 36, y: 8 } });
    ctx.restore();
    const ul = easeOut(seg(t, tOut + 0.52, tOut + 1.15));
    ctx.save(); ctx.strokeStyle = COL.lime; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.shadowColor = COL.lime; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.moveTo(64, 1272); ctx.lineTo(64 + 420 * ul, 1272); ctx.stroke(); ctx.restore();
    const ta = anim(t, tOut + 0.72, 0.42);
    txt(ctx, '关注我，一起看懂太空科技', 64, 1320, { font: '600 30px SCM', fill: COL.soft, alpha: ta });
    if (ta > 0) {
      const cw = 382;
      ctx.save(); ctx.globalAlpha *= ta;
      const cg = ctx.createLinearGradient(64, 0, 64 + cw, 0); cg.addColorStop(0, COL.lime); cg.addColorStop(1, COL.cyan);
      rr(ctx, 64, 1346, cw, 62, 31); ctx.fillStyle = cg; ctx.fill();
      txt(ctx, '关注 · 一起看懂太空算力', 88, 1387, { font: '700 26px SCB', fill: '#07101F' });
      ic(ctx, 'arrow-up-right', COL.bg, 64 + cw - 46, 1361, 32);
      ctx.restore();
    }
    ctx.restore();
  }
}

function drawScene4(ctx, t) {
  const beat = beatAt(t);
  if (beat === 's4_cosmic') drawCosmicStage(ctx, t);
  else if (beat === 's4_recover') drawRecoverStage(ctx, t);
  else if (beat === 's4_timeline') drawTimelineStage(ctx, t);
  else if (beat === 's4_const') drawConstellationStage(ctx, t);
  else if (beat === 's4_future') drawFutureStage(ctx, t);
  stageWipe(ctx, t, 41.20, COL.lime, 104, 1500);
  stageWipe(ctx, t, 45.02, COL.cyan, 104, 1500);
  stageWipe(ctx, t, 49.88, COL.cyan, 104, 1500);
  stageWipe(ctx, t, 58.72, COL.cyan, 104, 1500);
  stageWipe(ctx, t, 63.51, COL.lime, 104, 1500);
}

// ---------------------------------------------------------------- dispatcher
function drawSceneContent(ctx, t) {
  const beat = beatAt(t);
  if (beat === 'hook') drawHook(ctx, t);
  else if (beat === 's1_open') drawScene1(ctx, t);
  else if (beat.startsWith('s2_')) drawScene2(ctx, t);
  else if (beat.startsWith('s3_')) drawScene3(ctx, t);
  else drawScene4(ctx, t);
}
async function renderAt(t) {
  await prepareSpeaker(t);
  const beat = beatAt(t);
  const ctx = CTX;
  ctx.save();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.setLineDash([]);
  drawBackground(ctx, t, beat);
  drawSceneContent(ctx, t);
  // cinema bars? none. wipes + captions + chrome
  drawWipes(ctx, t);
  drawCaptions(ctx, t);
  drawHeader(ctx, t);
  drawFooter(ctx, t);
  // global fades
  const fin = seg(t, 0.0, 0.35), fout = 1 - seg(t, DURATION - 0.55, DURATION - 0.04);
  const gfa = Math.min(fin, fout);
  if (gfa < 1) { ctx.fillStyle = `rgba(2,4,9,${1 - smooth(gfa)})`; ctx.fillRect(0, 0, W, H); }
  // very subtle grain/vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ---------------------------------------------------------------- entry points
const CANVAS = createCanvas(W, H);
const CTX = CANVAS.getContext('2d');
const canvas = CANVAS;

async function generatePreviews(times, outDir = '.tmp/preview') {
  fs.mkdirSync(outDir, { recursive: true });
  const files = [];
  for (const t of times) {
    await renderAt(t);
    const f = path.join(outDir, `f_${t.toFixed(2).replace('.', '_')}.jpg`);
    fs.writeFileSync(f, canvas.toBuffer('image/jpeg', 90));
    files.push(f);
  }
  return files;
}

async function renderRaw(rawPath, startFrame = 0, endFrame = TOTAL_FRAMES) {
  fs.mkdirSync(path.dirname(rawPath), { recursive: true });
  const ws = fs.createWriteStream(rawPath, { highWaterMark: 1 << 26 });
  const t0 = Date.now();
  for (let f = startFrame; f < endFrame; f++) {
    const t = f / FPS;
    await renderAt(t);
    const buf = canvas.data(); // RGBA raw pixels
    if (buf.length !== W * H * 4) throw new Error('unexpected raw buffer length ' + buf.length);
    if (!ws.write(Buffer.from(buf))) await once(ws, 'drain');
    if ((f - startFrame) % 50 === 0) console.log(`frame ${f}/${endFrame} t=${t.toFixed(2)} elapsed=${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  ws.end();
  await once(ws, 'finish');
  console.log('raw done', rawPath, 'frames', endFrame - startFrame, 'elapsed', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}

async function main() {
  await prepareAssets();
  const args = process.argv.slice(2);
  if (args[0] === '--preview') {
    const times = args[1].split(',').map(Number);
    const files = await generatePreviews(times, args[2] || '.tmp/preview');
    console.log(JSON.stringify(files));
  } else if (args[0] === '--sheet') {
    // build contact sheet from times
    const times = args[1].split(',').map(Number);
    const out = args[2] || '.tmp/preview/sheet.jpg';
    const dir = '.tmp/preview/tmp_sheet'; fs.mkdirSync(dir, { recursive: true });
    const files = await generatePreviews(times, dir);
    const cols = Number(args[3] || 4), tw = 360, th = 640;
    const rows = Math.ceil(files.length / cols);
    const sheet = createCanvas(cols * tw, rows * th + rows * 22); const sc = sheet.getContext('2d');
    sc.fillStyle = '#0a0f1a'; sc.fillRect(0, 0, sheet.width, sheet.height);
    for (let i = 0; i < files.length; i++) {
      const im = await loadImage(files[i]); const x = (i % cols) * tw, y = Math.floor(i / cols) * (th + 22);
      sc.drawImage(im, x, y, tw, th); sc.fillStyle = '#fff'; sc.font = '16px MONO'; sc.fillText(`t=${times[i].toFixed(2)}s`, x + 8, y + th + 17);
    }
    fs.writeFileSync(out, sheet.toBuffer('image/jpeg', 88));
    console.log('sheet saved', out);
  } else if (args[0] === '--video') {
    const out = args[1] || '.tmp/out/video_noaudio.mp4';
    const s = args[2] ? Number(args[2]) : 0, e = args[3] ? Number(args[3]) : TOTAL_FRAMES;
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await renderRaw(out, s, e);
  } else if (args[0] === '--raw') {
    const out = args[1] || '.tmp/render/full.rgba';
    const s = args[2] ? Number(args[2]) : 0, e = args[3] ? Number(args[3]) : TOTAL_FRAMES;
    await renderRaw(out, s, e);
  } else {
    console.log('usage: --preview t1,t2,... | --sheet t1,t2,... out.jpg [cols] | --video out.mp4 [startFrame endFrame crf preset]');
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
