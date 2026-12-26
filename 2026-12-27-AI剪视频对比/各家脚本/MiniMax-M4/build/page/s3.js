(function () {
const { A, P, E, S, T, enter, draw, ic, use, el, scene, prep, txt, sat, clamp, lerp, $, $$ } = K;
const rng = (i, k) => { const x = Math.sin(i * 91.7 + k * 173.3) * 43758.5453; return x - Math.floor(x); };

// ===================== Scene G: launch (2027) =====================
let smoke = [];
scene('launch', 43.78, 47.46, `
  <div class="chap" id="g_chap" style="left:64px;top:92px"><span class="n">04</span><span class="t">发射</span><span class="lbl" style="margin-left:10px">发射时间</span></div>
  <div class="abs chip" id="g_chip" style="left:76px;top:748px;font-size:30px">${ic('quote', 30)}按照马斯克的说法</div>
  <div class="abs w9" id="g_zui" style="left:78px;top:816px;font-size:60px;line-height:72px;letter-spacing:.1em">最早</div>
  <div class="abs" id="g_num" style="left:68px;top:884px;display:flex;align-items:baseline;gap:14px;white-space:nowrap;transform-origin:0% 80%">
    <span class="num c-lime" id="g_n" style="font-size:226px;line-height:236px">2027</span>
    <span class="w9" style="font-size:100px;line-height:110px">年</span>
  </div>
  <div class="abs w9" id="g_fs" style="left:76px;top:1128px;font-size:108px;line-height:124px;letter-spacing:.12em;transform-origin:0% 60%">发射</div>
  <svg class="abs" id="g_svg" width="1080" height="1920" viewBox="0 0 1080 1920" style="left:0;top:0">
    <defs>
      <linearGradient id="g_flameG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6D0"/><stop offset=".35" stop-color="#FFB84D"/><stop offset="1" stop-color="rgba(255,80,40,0)"/></linearGradient>
      <linearGradient id="g_trailG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(255,184,77,.0)"/><stop offset=".55" stop-color="rgba(255,184,77,.5)"/><stop offset="1" stop-color="rgba(255,140,60,.75)"/></linearGradient>
    </defs>
    <rect id="g_trail" x="836" y="1158" width="28" height="4" rx="14" fill="url(#g_trailG)"/>
    <g id="g_pad" stroke="#F3F6FB" stroke-width="3" stroke-linecap="round" fill="none">
      <path d="M768 1164H932"/>
      <path d="M792 1164v20M908 1164v20" stroke="rgba(255,255,255,.45)"/>
    </g>
    <g id="g_smoke"></g>
    <g id="g_rk" transform="translate(850,1060)">
      <g id="g_flame" transform="translate(0,98) scale(1,0)">
        <path d="M-24 0C-30 50-10 96 0 150C10 96 30 50 24 0Z" fill="url(#g_flameG)"/>
      </g>
      <path d="M-44 36L-76 96L-44 84Z" fill="#0B1322" stroke="#F3F6FB" stroke-width="3" stroke-linejoin="round"/>
      <path d="M44 36L76 96L44 84Z" fill="#0B1322" stroke="#F3F6FB" stroke-width="3" stroke-linejoin="round"/>
      <path d="M0 -132C34 -92 44 -40 44 40V84H-44V40C-44 -40 -34 -92 0 -132Z" fill="#0B1322" stroke="#F3F6FB" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="0" cy="-42" r="17" fill="rgba(90,200,255,.18)" stroke="#5AC8FF" stroke-width="2.5"/>
      <path d="M-44 58H44" stroke="rgba(255,255,255,.28)" stroke-width="2"/>
      <rect x="-30" y="84" width="60" height="14" rx="4" fill="#0B1322" stroke="#F3F6FB" stroke-width="3"/>
    </g>
  </svg>
  <div class="abs src" id="g_src" style="top:1342px">来源：法新社（马斯克）· NVIDIA 新闻稿</div>
`, (t, r) => {
  const ex = P(t, 47.28, 0.18, E.in2);
  S(r, 1 - ex);
  enter($('#g_chap'), t, 43.9, { dy: 0, dx: -24 });
  enter($('#g_chip'), t, A.s8 - 0.04, { dy: 16, d: 0.4 });
  enter($('#g_zui'), t, A.s8_ta, { dy: 0, dx: -24, d: 0.4 });
  const pn = P(t, A.s8_2027 - 0.06, 0.5, E.back);
  S($('#g_num'), clamp((t - A.s8_2027 + 0.06) / 0.12), `scale(${lerp(0.6, 1, pn).toFixed(4)})`);
  txt($('#g_n'), t < A.s8_2027 + 0.1 ? '2026' : '2027');
  const pf = P(t, A.s8_fashe - 0.05, 0.45, E.back);
  S($('#g_fs'), clamp((t - A.s8_fashe + 0.05) / 0.12), `scale(${lerp(0.5, 1, pf).toFixed(4)})`);
  S($('#g_src'), P(t, A.s8_2027 + 0.3, 0.4));
  // rocket
  const tIgn = A.s8_2027 + 0.25, tLift = A.s8_fashe;
  const pr = P(t, 43.95, 0.6, E.out5);
  const lift = t > tLift ? Math.pow((t - tLift) / 0.62, 2) : 0;
  const dy = -520 * lift;
  const shake = (t > tIgn && t < tLift + 0.25) ? Math.sin(t * 90) * 2.2 : 0;
  $('#g_rk').setAttribute('transform', `translate(${(850 + shake).toFixed(2)},${(1060 + dy + (1 - pr) * 60).toFixed(2)})`);
  S($('#g_rk'), clamp((t - 43.95) / 0.2));
  S($('#g_pad'), P(t, 44.05, 0.4));
  const fl = P(t, tIgn, 0.35, E.out) * (0.84 + 0.16 * Math.sin(t * 55));
  $('#g_flame').setAttribute('transform', `translate(0,98) scale(${(0.75 + 0.45 * fl).toFixed(3)},${fl.toFixed(3)})`);
  const yTop = 1158 + dy, tr = $('#g_trail');
  tr.setAttribute('y', yTop.toFixed(1)); tr.setAttribute('height', Math.max(4, 1164 - yTop).toFixed(1));
  S(tr, lift > 0 ? 0.9 : 0);
  smoke.forEach((s, i) => {
    const ph = clamp((t - tIgn - i * 0.045) / 0.95);
    if (t < tIgn + i * 0.045) { s.el.setAttribute('opacity', 0); return; }
    const e = E.out(ph);
    s.el.setAttribute('cx', (850 + s.dx * e).toFixed(1));
    s.el.setAttribute('cy', (1160 + s.dy * e).toFixed(1));
    s.el.setAttribute('r', (8 + e * s.r).toFixed(1));
    s.el.setAttribute('opacity', (Math.sin(Math.PI * ph) * 0.34).toFixed(3));
  });
}, (root) => {
  const g = $('#g_smoke', root);
  for (let i = 0; i < 12; i++) {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('fill', '#C9D2DF');
    g.appendChild(c);
    const side = i % 2 ? 1 : -1;
    smoke.push({ el: c, dx: side * (30 + rng(i, 1) * 150), dy: -rng(i, 2) * 46, r: 18 + rng(i, 3) * 34 });
  }
});

// ===================== Scene H: China constellation =====================
const ARC_Y = [742, 852, 962];
const arcPt = (k, u) => {
  const y = ARC_Y[k], a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
  return { x: 90 * a + 540 * b + 990 * c, y: y * a + (y - 150) * b + y * c, ang: Math.atan(-(1 - 2 * u) / 3) * 180 / Math.PI };
};
const MODELS = [['scan-search', '天基遥感模型'], ['atom', '天文时域模型'], ['cloud-sun', '伏羲气象模型'], ['bot', '千问大模型'], ['layers', '地表要素提取'], ['plus', '…等共 10 个']];
let hsats = [], hlinks = [], htiles = [], hchips = [];
scene('china', 47.42, 57.56, `
  <div class="chap" id="h_chap" style="left:334px;top:196px"><span class="n">05</span><span class="t">中国进展</span><span class="lbl" style="margin-left:10px">三体计算星座</span></div>
  <div class="abs chip" id="h_chip" style="left:70px;top:566px;font-size:30px">${ic('flag', 30)}我国当然也在做</div>
  <div class="abs" id="h_title" style="left:66px;top:640px;transform-origin:0 0">
    <div class="w7" id="h_t1" style="font-size:54px;line-height:66px;letter-spacing:.08em;color:#C9D2DF">之江实验室</div>
    <div class="w9" id="h_t2" style="font-size:112px;line-height:136px;letter-spacing:.02em;white-space:nowrap;transform-origin:0% 60%;text-shadow:0 4px 30px rgba(5,8,15,.9)"><span class="c-lime">三体</span>计算星座</div>
  </div>
  <svg class="abs" id="h_sky" width="1080" height="1920" viewBox="0 0 1080 1920" style="left:0;top:0">
    <g fill="none" stroke="rgba(255,255,255,.32)" stroke-width="2.5">
      ${ARC_Y.map((y, k) => `<path class="h_arc" data-draw d="M90 ${y}Q540 ${y - 150} 990 ${y}"/>`).join('')}
    </g>
    <g id="h_links" stroke="#B8F23C" stroke-width="2" stroke-linecap="round"></g>
    <g id="h_rings" fill="none" stroke="#B8F23C" stroke-width="2.5"></g>
    <g id="h_sats"></g>
  </svg>

  <div class="abs" id="h2" style="left:0;top:0;width:1080px;height:1920px">
    <div class="abs chip" id="h2_date" style="left:70px;top:1036px;font-size:29px">${ic('calendar', 30)}2025 年 5 月 14 日</div>
    <div class="abs" id="h2_num" style="left:66px;top:1092px;display:flex;align-items:baseline;gap:14px;white-space:nowrap">
      <span class="num c-lime" id="h2_n" style="font-size:190px;line-height:190px;width:236px;text-align:right">0</span>
      <span class="w9" style="font-size:80px">颗</span>
      <span class="w7" style="font-size:52px;margin-left:6px">计算卫星</span>
    </div>
    <div class="abs lbl" id="h2_sub" style="left:74px;top:1290px;font-size:28px">首发 12 颗全部成功入轨</div>
  </div>

  <div class="abs" id="h3" style="left:0;top:0;width:1080px;height:1920px">
    <div class="abs" id="h3_num" style="left:66px;top:1022px;display:flex;align-items:baseline;gap:10px;white-space:nowrap">
      <span class="num c-lime" id="h3_n" style="font-size:180px;line-height:190px">0</span>
      <span class="w9" style="font-size:64px">个</span>
    </div>
    <div class="abs" id="h3_tiles" style="left:72px;top:1228px;display:flex;gap:7px"></div>
    <div class="abs w7" id="h3_lab" style="left:72px;top:1264px;font-size:40px;white-space:nowrap">AI 模型和应用</div>
    <div class="abs" id="h3_chips" style="left:400px;top:1022px;width:540px;display:grid;grid-template-columns:1fr 1fr;gap:40px 14px"></div>
  </div>
  <div class="abs src" id="h_src" style="top:1342px">来源：之江实验室 / 新华社 · 科技日报（2026.02.13）</div>
`, (t, r) => {
  const ex = P(t, 57.34, 0.18, E.in2);
  S(r, 1 - ex);
  enter($('#h_chap'), t, 47.56, { dy: 0, dx: -24 });
  // ---- title ----
  const mv = P(t, A.s9_date - 0.38, 0.55, E.io);
  const tt = $('#h_title');
  const p1 = P(t, A.s9_zhijiang - 0.05, 0.45, E.out);
  S(tt, clamp((t - A.s9_zhijiang + 0.05) / 0.2), `translate(0,${((1 - p1) * 26 + lerp(0, -204, mv)).toFixed(2)}px) scale(${lerp(1, 0.6, mv).toFixed(4)})`);
  enter($('#h_t1'), t, A.s9_zhijiang - 0.02, { dy: 0, dx: -24, d: 0.4 });
  const p2 = P(t, A.s9_santi - 0.08, 0.5, E.back);
  S($('#h_t2'), clamp((t - A.s9_santi + 0.08) / 0.12), `scale(${lerp(0.6, 1, p2).toFixed(4)})`);
  const hc = $('#h_chip');
  enter(hc, t, A.s9 - 0.02, { dy: 16, d: 0.4 });
  S(hc, parseFloat(hc.style.opacity) * (1 - P(t, A.s9_date - 0.38, 0.22)));
  // ---- constellation ----
  const tS = A.s9_date + 0.02, tL = A.s9_song, tO = A.s9_yijing;
  $$('.h_arc', r).forEach((p, k) => { const q = P(t, A.s9_date - 0.32 + k * 0.08, 0.7, E.io); draw(p, q); S(p, q > 0 ? 1 : 0); });
  let lit = 0;
  hsats.forEach((s, i) => {
    const ti = tS + i * 0.155;
    if (t >= ti) lit++;
    const p = P(t, ti, 0.32, E.back);
    const u = s.u0 + (t > tO ? 0.032 * (t - tO) : 0);
    const pt = arcPt(s.k, u);
    const tl = tL + i * 0.035;
    const lime = t >= tl;
    const bump = lime ? 1 + 0.24 * Math.sin(Math.PI * clamp((t - tl) / 0.3)) : 1;
    s.el.setAttribute('transform', `translate(${pt.x.toFixed(2)},${pt.y.toFixed(2)}) rotate(${pt.ang.toFixed(2)}) scale(${(p * bump).toFixed(4)})`);
    s.el.style.color = lime ? '#B8F23C' : '#F3F6FB';
    s.el.setAttribute('opacity', clamp((t - ti) / 0.1).toFixed(3));
    const rp = clamp((t - ti) / 0.5);
    s.ring.setAttribute('cx', pt.x.toFixed(1)); s.ring.setAttribute('cy', pt.y.toFixed(1));
    s.ring.setAttribute('r', (14 + rp * 62).toFixed(1));
    s.ring.setAttribute('opacity', (t >= ti && rp < 1 ? (1 - rp) * 0.8 : 0).toFixed(3));
    s.px = pt.x; s.py = pt.y;
  });
  const pl = P(t, tO + 0.05, 0.6, E.io);
  hlinks.forEach((l) => {
    const a = hsats[l.a], b = hsats[l.b];
    l.el.setAttribute('x1', a.px.toFixed(1)); l.el.setAttribute('y1', a.py.toFixed(1));
    l.el.setAttribute('x2', b.px.toFixed(1)); l.el.setAttribute('y2', b.py.toFixed(1));
    l.el.setAttribute('opacity', (pl * 0.42).toFixed(3));
  });
  // ---- H2: 12 satellites ----
  S($('#h2'), 1 - P(t, A.s9_end1 - 0.12, 0.2, E.in2));
  enter($('#h2_date'), t, A.s9_date - 0.05, { dy: 16, d: 0.4 });
  enter($('#h2_num'), t, A.s9_date + 0.02, { dy: 30, d: 0.45 });
  txt($('#h2_n'), String(lit));
  enter($('#h2_sub'), t, A.s9_song + 0.1, { dy: 0, d: 0.4 });
  // ---- H3: 10 models ----
  S($('#h3'), P(t, A.s9_yijing - 0.02, 0.25));
  enter($('#h3_num'), t, A.s9_yijing - 0.02, { dy: 30, d: 0.45 });
  enter($('#h3_lab'), t, A.s9_yijing + 0.1, { dy: 0, d: 0.4 });
  const t3 = A.s9_yijing + 0.06;
  let n3 = 0;
  htiles.forEach((el, i) => {
    const ti = t3 + i * 0.24;
    if (t >= ti) n3++;
    const p = P(t, ti, 0.25, E.back);
    el.style.background = t >= ti ? '#B8F23C' : 'rgba(255,255,255,.05)';
    el.style.borderColor = t >= ti ? '#B8F23C' : 'rgba(255,255,255,.28)';
    el.style.boxShadow = t >= ti ? `0 0 ${(14 * p).toFixed(1)}px rgba(184,242,60,.6)` : 'none';
    el.style.transform = `scale(${(t >= ti ? lerp(0.5, 1, p) : 1).toFixed(3)})`;
  });
  txt($('#h3_n'), String(n3));
  hchips.forEach((c, i) => {
    const ti = t3 + (i < 5 ? i * 2 : 9) * 0.24;
    enter(c, t, ti, { dy: 0, s0: 0.6, e: E.back, d: 0.36 });
  });
  S($('#h_src'), P(t, A.s9_date + 0.3, 0.4));
}, (root) => {
  const sg = $('#h_sats', root), rg = $('#h_rings', root), lg = $('#h_links', root);
  for (let i = 0; i < 12; i++) {
    const k = i % 3, j = (i / 3) | 0;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.innerHTML = '<use href="#sym_sat" x="-58" y="-29" width="116" height="58"/>';
    sg.appendChild(g);
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    rg.appendChild(ring);
    hsats.push({ el: g, ring, k, u0: (j + 0.5) / 4 + k * 0.035, px: 0, py: 0 });
  }
  const idx = (k, j) => j * 3 + k;
  const add = (a, b) => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); lg.appendChild(l); hlinks.push({ el: l, a, b }); };
  for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) add(idx(k, j), idx(k, j + 1));
  for (let j = 0; j < 4; j++) for (let k = 0; k < 2; k++) add(idx(k, j), idx(k + 1, j));
  const tg = $('#h3_tiles', root);
  for (let i = 0; i < 10; i++) {
    const d = document.createElement('div');
    d.style.cssText = 'width:24px;height:24px;border-radius:6px;border:1.5px solid rgba(255,255,255,.28);background:rgba(255,255,255,.05)';
    tg.appendChild(d); htiles.push(d);
  }
  const cg = $('#h3_chips', root);
  MODELS.forEach((m, i) => {
    const c = document.createElement('div');
    c.className = 'chip' + (i === 5 ? '' : ' lime');
    c.style.cssText = 'font-size:29px;padding:18px 22px;justify-content:flex-start';
    c.innerHTML = ic(m[0], 30) + '<span>' + m[1] + '</span>';
    cg.appendChild(c); hchips.push(c);
  });
});

// ===================== Scene I: ending =====================
const Q = '明天天气怎么样？';
scene('end', 57.50, 1e9, `
  <div class="abs" id="i_main" style="left:0;top:0;width:1080px;height:1920px">
    <div class="abs chip" id="i_chip" style="left:70px;top:866px;font-size:30px">${ic('clock', 30)}再过几年</div>
    <div class="abs chip lime" id="i_up" style="left:70px;top:866px;font-size:30px">${ic('arrow-up', 30)}头顶上</div>
    <svg class="abs" width="1080" height="1920" viewBox="0 0 1080 1920" style="left:0;top:0">
      <path id="i_l1" data-draw d="M512 998L300 966" stroke="rgba(90,200,255,.5)" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path id="i_l1d" d="M512 998L300 966" stroke="#5AC8FF" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="4 44"/>
      <path id="i_l2" data-draw d="M200 1014V1102" stroke="rgba(184,242,60,.55)" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path id="i_l2d" d="M200 1014V1102" stroke="#B8F23C" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="4 40"/>
      <circle id="i_glow" cx="200" cy="962" r="130" fill="url(#g_glowL)" opacity="0"/>
      <g id="i_sat" style="color:#B8F23C"><use href="#sym_sat" x="-84" y="-42" width="168" height="84"/></g>
    </svg>
    <div class="abs" id="i_q" style="right:140px;top:948px;transform-origin:100% 100%">
      <div style="display:flex;align-items:center;gap:12px;padding:22px 34px;border-radius:38px 38px 8px 38px;background:#B8F23C;color:#07101C;font-size:44px;font-weight:700;white-space:nowrap;box-shadow:0 10px 40px rgba(184,242,60,.22)">
        <span id="i_qt"></span><span id="i_caret" style="width:4px;height:46px;background:#07101C;border-radius:2px"></span>
      </div>
    </div>
    <div class="abs" id="i_a" style="left:70px;top:1110px;width:430px;height:104px;transform-origin:0% 100%">
      <div style="position:relative;display:flex;align-items:center;gap:16px;height:104px;padding:0 34px;border-radius:38px 38px 38px 8px;background:rgba(9,15,27,.94);border:2px solid rgba(184,242,60,.7);font-size:44px;font-weight:700;white-space:nowrap;box-shadow:0 10px 40px rgba(0,0,0,.45)">
        <span class="c-lime">${ic('satellite', 44)}</span>
        <span id="i_at">卫星在回答</span>
        <span id="i_dots" style="position:absolute;left:98px;top:50%;transform:translateY(-50%);display:flex;gap:11px"><i class="i_d" style="width:13px;height:13px;border-radius:50%;background:#B8F23C"></i><i class="i_d" style="width:13px;height:13px;border-radius:50%;background:#B8F23C"></i><i class="i_d" style="width:13px;height:13px;border-radius:50%;background:#B8F23C"></i></span>
        <span id="i_ok" class="c-lime" style="margin-left:auto">${ic('circle-check', 42, '', 2.4)}</span>
      </div>
    </div>
  </div>
  <div class="abs" id="i_end" style="left:0;top:0;width:1080px;height:1920px">
    <div class="abs" id="i_et" style="left:0;right:0;top:884px;text-align:center;font-size:86px;line-height:108px;font-weight:900;letter-spacing:.04em;white-space:nowrap">AI 机房 <span class="c-lime">送上太空</span></div>
    <div class="abs" id="i_ec" style="left:220px;right:220px;top:1028px;display:flex;flex-wrap:wrap;justify-content:center;gap:14px">
      <div class="chip i_c" style="font-size:26px">NVIDIA</div><div class="chip i_c" style="font-size:26px">SpaceX</div><div class="chip i_c" style="font-size:26px">Google Research</div><div class="chip i_c" style="font-size:26px">IEA</div><div class="chip i_c" style="font-size:26px">NASA</div><div class="chip i_c" style="font-size:26px">之江实验室</div>
    </div>
    <div class="abs src" id="i_es" style="top:1342px">资料来源见片中标注 · 信息截至 2026 年 12 月</div>
  </div>
`, (t, r) => {
  const tE = A.s10b_end + 0.08;
  S($('#i_main'), 1 - P(t, tE, 0.22, E.in2));
  // chip -> 头顶上
  const c = $('#i_chip');
  enter(c, t, A.s10a - 0.04, { dy: 14, d: 0.35 });
  S(c, parseFloat(c.style.opacity) * (1 - P(t, A.s10b - 0.14, 0.18)));
  enter($('#i_up'), t, A.s10b_touding - 0.06, { dy: 14, d: 0.35 });
  // question bubble
  const q = $('#i_q');
  const pq = P(t, A.s10a_niwen - 0.14, 0.4, E.back);
  S(q, clamp((t - A.s10a_niwen + 0.14) / 0.12), `scale(${lerp(0.6, 1, pq).toFixed(4)})`);
  const n = clamp(Math.floor((t - A.s10a_niwen) / 0.09) + 1, 0, Q.length);
  txt($('#i_qt'), Q.slice(0, n));
  const typing = t > A.s10a_niwen - 0.05 && t < A.s10a_niwen + 0.09 * Q.length + 0.25;
  S($('#i_caret'), typing ? (Math.sin(t * 16) > -0.2 ? 1 : 0) : 0);
  // uplink
  const u1 = P(t, A.s10b - 0.02, 0.5, E.io);
  draw($('#i_l1'), u1); S($('#i_l1'), u1 > 0 ? 1 : 0);
  S($('#i_l1d'), u1 >= 1 ? 0.9 : 0);
  $('#i_l1d').setAttribute('stroke-dashoffset', (-(t * 120)).toFixed(1));
  // satellite
  const ps = P(t, A.s10b_weixing - 0.08, 0.45, E.back);
  const bob = Math.sin((t - A.s10b_weixing) * 2.4) * 5;
  $('#i_sat').setAttribute('transform', `translate(200,${(962 + bob).toFixed(2)}) rotate(-14) scale(${lerp(0.4, 1, ps).toFixed(4)})`);
  S($('#i_sat'), clamp((t - A.s10b_weixing + 0.08) / 0.12));
  $('#i_glow').setAttribute('opacity', (clamp((t - A.s10b_weixing + 0.08) / 0.2) * (0.7 + 0.3 * Math.sin(t * 5))).toFixed(3));
  const u2 = P(t, A.s10b_weixing + 0.06, 0.3, E.io);
  draw($('#i_l2'), u2); S($('#i_l2'), u2 > 0 ? 1 : 0);
  S($('#i_l2d'), u2 >= 1 ? 0.95 : 0);
  $('#i_l2d').setAttribute('stroke-dashoffset', (-(t * 120)).toFixed(1));
  // answer bubble
  const a = $('#i_a');
  const pa = P(t, A.s10b_weixing + 0.1, 0.4, E.back);
  S(a, clamp((t - A.s10b_weixing - 0.1) / 0.12), `scale(${lerp(0.6, 1, pa).toFixed(4)})`);
  const ans = t >= A.s10b_huida;
  S($('#i_at'), ans ? clamp((t - A.s10b_huida) / 0.1) : 0);
  S($('#i_dots'), ans ? 0 : 1);
  $$('.i_d', r).forEach((d, i) => { d.style.transform = `translateY(${(-7 * Math.max(0, Math.sin((t - A.s10b_weixing) * 9 - i * 0.9))).toFixed(2)}px)`; });
  const pok = P(t, A.s10b_huida + 0.05, 0.35, E.back);
  S($('#i_ok'), clamp((t - A.s10b_huida - 0.05) / 0.1), `scale(${lerp(0.3, 1, pok).toFixed(3)})`);
  // end card
  const pe = P(t, tE + 0.16, 0.35);
  S($('#i_end'), pe);
  enter($('#i_et'), t, tE + 0.16, { dy: 26, d: 0.5, e: E.out5 });
  $$('.i_c', r).forEach((ch, i) => { enter(ch, t, tE + 0.36 + i * 0.06, { dy: 14, d: 0.35 }); });
  S($('#i_es'), P(t, tE + 0.62, 0.4));
});
})();
