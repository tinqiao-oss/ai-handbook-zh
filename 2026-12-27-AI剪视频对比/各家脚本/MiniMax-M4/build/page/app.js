(function () {
'use strict';
const TL = window.TL, A = TL.a, MAP = window.CAMMAP, ICONS = window.ICONS;
const W = 1080, H = 1920;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, p) => a + (b - a) * p;
const E = {
  lin: p => p,
  out: p => 1 - Math.pow(1 - p, 3),
  out5: p => 1 - Math.pow(1 - p, 5),
  in: p => p * p * p,
  in2: p => p * p,
  io: p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2,
  io2: p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2,
  back: p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
  elastic: p => p <= 0 ? 0 : p >= 1 ? 1 : Math.pow(2, -10 * p) * Math.sin((p * 10 - .75) * (2 * Math.PI / 3)) + 1,
};
const P = (t, t0, d, e = E.out) => e(clamp((t - t0) / d));
const T = (x = 0, y = 0, s = 1, r = 0) => `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${r.toFixed(3)}deg) scale(${s.toFixed(4)})`;
function S(el, o = 1, tr = null) {
  if (!el) return;
  el.style.opacity = o.toFixed(4);
  el.style.visibility = o <= 0.002 ? 'hidden' : 'visible';
  if (tr !== null) el.style.transform = tr;
}
function enter(el, t, t0, o = {}) {
  const d = o.d ?? 0.45, e = o.e ?? E.out;
  const q = clamp((t - t0) / d), p = e(q);
  const dy = (o.dy ?? 26) * (1 - p), dx = (o.dx ?? 0) * (1 - p);
  const s = lerp(o.s0 ?? 1, 1, p);
  S(el, o.fade === false ? (t >= t0 ? 1 : 0) : Math.min(1, q * 2.4), T(dx, dy, s, (o.r0 ?? 0) * (1 - p)));
  return p;
}
function draw(el, p) {
  if (!el) return;
  const L = +el.dataset.len;
  el.style.strokeDasharray = L + ' ' + L;
  el.style.strokeDashoffset = (L * (1 - clamp(p))).toFixed(2);
}
function ic(name, size = 48, cls = '', sw = 2) {
  return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
}
function use(id, x, y, w, h, cls = '', style = '') {
  return `<svg class="abs ${cls}" style="left:${x}px;top:${y}px;${style}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><use href="#${id}" x="0" y="0" width="${w}" height="${h}"/></svg>`;
}
function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; }
const SCENES = [];
function scene(id, t0, t1, html, update, init) {
  const root = el(`<div class="scene" id="sc_${id}">${html}</div>`);
  $('#scenes').appendChild(root);
  const s = { id, t0, t1, root, update, init, on: false };
  SCENES.push(s);
  return s;
}
function prep(root) {
  $$('[data-draw]', root).forEach(p => { p.dataset.len = p.getTotalLength(); });
}
function txt(el, s) { if (el && el.textContent !== s) el.textContent = s; }
function sat(x, y, w, cls = '', style = '') { return use('sym_sat', x - w / 2, y - w / 4, w, w / 2, cls, style); }

// ---------------- background photos ----------------
const BGS = [
  { id: 'hook', t0: -1, t1: 11.47, z: [1.10, 1.03], ov: 'linear-gradient(180deg,rgba(5,8,15,.30) 0%,rgba(5,8,15,.12) 45%,rgba(5,8,15,.72) 100%)' },
  { id: 'solar', t0: 14.30, t1: 22.20, z: [1.04, 1.10], ov: 'linear-gradient(180deg,rgba(5,8,15,.40) 0%,rgba(5,8,15,.55) 60%,rgba(5,8,15,.85) 100%)' },
  { id: 'heat', t0: 21.75, t1: 32.47, z: [1.10, 1.03], ov: 'linear-gradient(180deg,rgba(5,8,15,.58) 0%,rgba(5,8,15,.66) 55%,rgba(5,8,15,.88) 100%)' },
  { id: 'cosmic', t0: 32.02, t1: 47.87, z: [1.03, 1.09], ov: 'linear-gradient(180deg,rgba(5,8,15,.35) 0%,rgba(5,8,15,.50) 100%)' },
  { id: 'china', t0: 47.42, t1: 57.95, z: [1.10, 1.03], ov: 'linear-gradient(180deg,rgba(5,8,15,.70) 0%,rgba(5,8,15,.64) 45%,rgba(5,8,15,.86) 100%)' },
  { id: 'end', t0: 57.50, t1: 1e9, z: [1.04, 1.10], ov: 'linear-gradient(180deg,rgba(5,8,15,.60) 0%,rgba(5,8,15,.66) 44%,rgba(5,8,15,.84) 66%,rgba(5,8,15,.90) 100%)' },
];
const bgsRoot = $('#bgs');
BGS.forEach(b => {
  b.root = el(`<div class="bgph"><img src="img/bg_${b.id}.jpg" alt=""><div class="ov" style="background:${b.ov}"></div></div>`);
  b.img = b.root.firstElementChild;
  bgsRoot.appendChild(b.root);
});
function renderBgs(t) {
  for (const b of BGS) {
    let o = clamp((t - b.t0) / 0.45) * clamp((b.t1 - t) / 0.45);
    if (b.id === 'hook') o *= lerp(1, 0.30, P(t, A.s2 - 0.05, 0.5, E.io));
    b.root.style.opacity = o.toFixed(4);
    if (o > 0) {
      const p = clamp((t - b.t0) / (b.t1 - b.t0));
      b.img.style.transform = `scale(${lerp(b.z[0], b.z[1], p).toFixed(4)})`;
    }
  }
}

// ---------------- camera (speaker) ----------------
const CAM = {
  FULL: { x: 0, y: -150, w: 1080, h: 1920, r: 0 },
  W169: { x: 60, y: 160, w: 960, h: 540, r: 30 },
  T43: { x: 0, y: -46, w: 1080, h: 856, r: 50 },
  PIP: { x: 64, y: 150, w: 236, h: 236, r: 118 },
};
const CAMKEYS = [
  [0, 'FULL'], [A.s1_ai - 0.06, 'FULL'], [A.s1_ai + 0.44, 'W169'],
  [11.00, 'W169'], [11.46, 'T43'],
  [14.30, 'T43'], [14.76, 'PIP'],
  [32.02, 'PIP'], [32.48, 'W169'],
  [47.42, 'W169'], [47.88, 'PIP'],
  [57.50, 'PIP'], [57.96, 'T43'],
];
function camAt(t) {
  let a = CAMKEYS[0], b = CAMKEYS[0];
  for (let i = 0; i < CAMKEYS.length - 1; i++) {
    if (t >= CAMKEYS[i][0] && t < CAMKEYS[i + 1][0]) { a = CAMKEYS[i]; b = CAMKEYS[i + 1]; break; }
  }
  if (t >= CAMKEYS[CAMKEYS.length - 1][0]) a = b = CAMKEYS[CAMKEYS.length - 1];
  const p = a === b ? 0 : E.io(clamp((t - a[0]) / (b[0] - a[0])));
  const c0 = CAM[a[1]], c1 = CAM[b[1]];
  return { x: lerp(c0.x, c1.x, p), y: lerp(c0.y, c1.y, p), w: lerp(c0.w, c1.w, p), h: lerp(c0.h, c1.h, p), r: lerp(c0.r, c1.r, p), mode: a[1] + '>' + b[1], p };
}
const cam = $('#cam'), camWide = $('#camWide'), camTall = $('#camTall'), camShade = $('#camShade'), camRing = $('#camRing'), camWide2 = $('#camWide2');
// 6-frame cross dissolve on every jump cut (hides the change of pose between takes)
const DISS = {};
for (const p of TL.pieces.slice(1)) {
  const c = p.f0;
  for (let k = -3; k < 3; k++) DISS[c + k] = k < 0 ? { base: c + k, top: c, o: (k + 4) / 7 } : { base: c - 1, top: c + k, o: (k + 4) / 7 };
}
const camName = (m) => `${m.p}/${String(m.j).padStart(5, '0')}.jpg`;
const camExt = $('#camExt'), camExtImg = $('#camExtImg');
let needTall = false, needExt = false;
function renderCam(t) {
  const c = camAt(t);
  cam.style.left = c.x.toFixed(2) + 'px'; cam.style.top = c.y.toFixed(2) + 'px';
  cam.style.width = c.w.toFixed(2) + 'px'; cam.style.height = c.h.toFixed(2) + 'px';
  cam.style.borderRadius = c.r.toFixed(2) + 'px';
  const tallO = clamp((c.h - 1080) / 200);
  needTall = tallO > 0;
  camTall.style.opacity = tallO.toFixed(4);
  camTall.style.left = (0.5 * c.w - 0.28125 * c.h).toFixed(2) + 'px';
  camTall.style.height = c.h.toFixed(2) + 'px';
  const full = clamp((c.h - 1500) / 420);
  camShade.style.opacity = full.toFixed(4);
  camRing.style.borderRadius = c.r.toFixed(2) + 'px';
  camRing.style.opacity = (1 - full).toFixed(4);
  const extO = clamp((c.h - 1760) / 120);
  needExt = extO > 0;
  camExt.style.opacity = extO.toFixed(4);
  camExt.style.top = (c.y + c.h).toFixed(2) + 'px';
  camExtImg.style.top = (c.y + c.h - 1920).toFixed(2) + 'px';
  return c;
}

// ---------------- subtitles ----------------
const subs = $('#subs');
let curCue = null;
function fmtCue(s) { return s.replace(/\{([^}]+)\}/g, '<span class="hl">$1</span>'); }
function renderSubs(t) {
  let cue = null;
  for (const c of TL.cues) if (t >= c.t0 && t < c.t1) { cue = c; break; }
  if (cue !== curCue) { subs.innerHTML = cue ? `<span>${fmtCue(cue.text)}</span>` : ''; curCue = cue; }
  if (cue) {
    const a = clamp((t - cue.t0) / 0.09), b = clamp((cue.t1 - t) / 0.07);
    subs.style.opacity = Math.min(a, b).toFixed(4);
    subs.style.transform = `translateY(${((1 - E.out(a)) * 8).toFixed(2)}px)`;
  }
}
function renderHud(t, i) {
  $('#prog').style.width = (W * (i + 1) / TL.total_frames).toFixed(2) + 'px';
  $('#grain').style.backgroundPosition = `${(i * 37) % 256}px ${(i * 91) % 256}px`;
}

// ---------------- frame ----------------
let lastWide = '', lastTall = '', lastExt = '', lastWide2 = '';
async function renderFrame(i) {
  i = Math.max(0, Math.min(TL.total_frames - 1, i | 0));
  const t = i / TL.fps;
  for (const s of SCENES) {
    const on = t >= s.t0 && t < s.t1;
    if (on !== s.on) { s.root.style.display = on ? 'block' : 'none'; s.on = on; }
    if (on) s.update(t, s.root, i);
  }
  renderBgs(t);
  renderCam(t);
  renderSubs(t);
  renderHud(t, i);
  const d = DISS[i] || null;
  const m = MAP[d ? d.base : i];
  const name = camName(m);
  const srcW = '../cam/wide/' + name, srcT = '../cam/tall/' + name;
  const jobs = [];
  if (srcW !== lastWide) { camWide.src = srcW; lastWide = srcW; jobs.push(camWide.decode()); }
  if (needTall && srcT !== lastTall) { camTall.src = srcT; lastTall = srcT; jobs.push(camTall.decode()); }
  if (needExt && srcT !== lastExt) { camExtImg.src = srcT; lastExt = srcT; jobs.push(camExtImg.decode()); }
  if (d) {
    const src2 = '../cam/wide/' + camName(MAP[d.top]);
    if (src2 !== lastWide2) { camWide2.src = src2; lastWide2 = src2; jobs.push(camWide2.decode()); }
    camWide2.style.opacity = d.o.toFixed(4);
  } else camWide2.style.opacity = '0';
  if (jobs.length) await Promise.all(jobs);
  return i;
}

async function init() {
  const fonts = ['400 40px "Noto Sans SC"', '500 40px "Noto Sans SC"', '700 40px "Noto Sans SC"', '900 40px "Noto Sans SC"',
    '500 40px "Space Grotesk"', '700 40px "Space Grotesk"', '500 40px "JetBrains Mono"', '700 40px "JetBrains Mono"'];
  await Promise.all(fonts.map(f => document.fonts.load(f, 'AI 机房上太空 0123456789 ×')));
  await document.fonts.ready;
  await Promise.all(BGS.map(b => new Promise((res, rej) => { const im = new Image(); im.onload = res; im.onerror = () => rej(new Error('bg ' + b.id)); im.src = 'img/bg_' + b.id + '.jpg'; })));
  for (const s of SCENES) { s.root.style.display = 'block'; prep(s.root); if (s.init) s.init(s.root); s.root.style.display = 'none'; s.on = false; }
  await renderFrame(0);
  window.__ready = true;
}
window.K = { TL, A, W, H, $, $$, clamp, lerp, E, P, T, S, enter, draw, ic, use, el, scene, prep, txt, sat, SCENES, camAt };
window.renderFrame = renderFrame;
init().catch(e => { console.error('INIT FAIL', e && e.stack || e); window.__initError = String(e); });
})();
