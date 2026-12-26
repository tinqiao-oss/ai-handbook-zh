(function () {
const { A, P, E, S, T, enter, draw, ic, use, el, scene, prep, txt, sat, clamp, lerp, $, $$ } = K;
const mix = (c0, c1, p) => `rgb(${Math.round(lerp(c0[0], c1[0], p))},${Math.round(lerp(c0[1], c1[1], p))},${Math.round(lerp(c0[2], c1[2], p))})`;

// ===================== Scene D: solar in orbit =====================
const DC = { x: 400, y: 800, rx: 345, ry: 92, rot: 46.5 };
const ringPt = (u) => {
  const lx = DC.rx * Math.cos(u), ly = DC.ry * Math.sin(u), c = Math.cos(DC.rot * Math.PI / 180), s = Math.sin(DC.rot * Math.PI / 180);
  return { x: DC.x + lx * c - ly * s, y: DC.y + lx * s + ly * c, back: ly > 0 };
};
scene('solar', 14.42, 21.80, `
  <div class="chap" id="d_chap" style="left:334px;top:196px"><span class="n">01</span><span class="t">能源</span><span class="lbl" style="margin-left:10px">太空供电</span></div>
  <div class="abs" id="d_sun" style="left:625px;top:255px;width:330px;height:330px;border-radius:50%;background:url(img/sun.jpg) center/cover;mix-blend-mode:screen;box-shadow:0 0 150px 50px rgba(255,170,60,.30)"></div>
  <svg class="abs" id="d_back" width="1080" height="1920" viewBox="0 0 1080 1920" style="left:0;top:0">
    <g transform="translate(${DC.x},${DC.y}) rotate(${DC.rot})">
      <rect id="d_shadow" x="-172" y="0" width="344" height="760" fill="url(#g_shadow)"/>
      <path id="d_ringB" data-draw d="M ${DC.rx} 0 A ${DC.rx} ${DC.ry} 0 0 1 ${-DC.rx} 0" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.5" stroke-linecap="round"/>
    </g>
    <g id="d_satB" style="color:#B8F23C"><use href="#sym_sat" x="-62" y="-31" width="124" height="62"/></g>
  </svg>
  <div class="abs" id="d_earth" style="left:${DC.x - 172}px;top:${DC.y - 172}px;width:344px;height:344px;border-radius:50%;background:url(img/earth.jpg) center/cover;box-shadow:0 0 80px rgba(90,200,255,.34), inset -56px 56px 96px rgba(0,0,0,.62)"></div>
  <svg class="abs" id="d_front" width="1080" height="1920" viewBox="0 0 1080 1920" style="left:0;top:0">
    <g id="d_rays" stroke="#FFD27A" stroke-width="2.2" stroke-linecap="round" opacity=".9">
      ${[-210, -140, -70, 0, 70, 140, 210].map((o, i) => `<line class="d_ray" x1="${795 + o * 0.688}" y1="${415 - o * 0.725}" x2="${795 - 620 * 0.725 + o * 0.688}" y2="${415 + 620 * 0.688 - o * 0.725}" stroke-dasharray="18 46"/>`).join('')}
    </g>
    <g transform="translate(${DC.x},${DC.y}) rotate(${DC.rot})">
      <path id="d_ringF" data-draw d="M ${-DC.rx} 0 A ${DC.rx} ${DC.ry} 0 0 1 ${DC.rx} 0" fill="none" stroke="#F3F6FB" stroke-width="3" stroke-linecap="round"/>
    </g>
    <g id="d_satF" style="color:#B8F23C"><use href="#sym_sat" x="-62" y="-31" width="124" height="62"/></g>
    <path id="d_lead" d="M640 962 L700 912" stroke="rgba(255,255,255,.5)" stroke-width="2" fill="none"/>
    <circle cx="640" cy="962" r="5" fill="#F3F6FB"/>
  </svg>
  <div class="abs lbl c-ink" id="d_orbl" style="left:708px;top:876px;font-size:29px">晨昏太阳同步轨道</div>
  <div class="abs chip lime" id="d_pill" style="left:0;top:0;padding:6px 16px;font-size:25px">${ic('sun', 26)}全天日照</div>

  <div class="abs" id="d_panel" style="left:70px;top:1052px;width:940px">
    <div class="lbl" style="font-size:30px">同样一块太阳能板 · 发电量对比</div>
    <div style="display:flex;align-items:center;gap:22px;margin-top:24px">
      <div class="w7" style="font-size:38px;width:92px">地面</div>
      <div style="position:relative;height:40px;flex:1">
        <div id="d_bar0" style="position:absolute;left:0;top:0;height:40px;border-radius:10px;background:rgba(255,255,255,.30);width:0"></div>
        <div class="num" id="d_v0" style="position:absolute;left:100px;top:-6px;font-size:46px;line-height:52px;color:#C9D2DF">1×</div>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:22px;margin-top:30px">
      <div class="w7 c-lime" style="font-size:38px;width:92px">太空</div>
      <div style="position:relative;height:56px;flex:1">
        <div id="d_bar1" style="position:absolute;left:0;top:0;height:56px;border-radius:12px;background:linear-gradient(90deg,#7FD83A,#B8F23C);box-shadow:0 0 34px rgba(184,242,60,.38);width:0"></div>
        <div class="num c-lime" id="d_v1" style="position:absolute;left:0;top:-22px;font-size:96px;line-height:100px;white-space:nowrap">1×</div>
      </div>
    </div>
  </div>
  <div class="abs src" id="d_src" style="top:1346px">最高 8 倍：Google Research · Project Suncatcher（2025.11）</div>
`, (t, r) => {
  const ex = P(t, 21.62, 0.18, E.in2);
  S(r, 1 - ex);
  enter($('#d_chap'), t, 14.50, { dy: 0, dx: -24 });
  const ps = P(t, 14.50, 0.7, E.back);
  S($('#d_sun'), clamp((t - 14.5) / 0.25), `scale(${lerp(0.4, 1, ps).toFixed(4)})`);
  const pe = P(t, 14.62, 0.7, E.out5);
  S($('#d_earth'), clamp((t - 14.62) / 0.3), `scale(${lerp(0.7, 1, pe).toFixed(4)})`);
  S($('#d_shadow'), P(t, 14.9, 0.6) * 0.9);
  const pr = P(t, 14.85, 0.8, E.io);
  draw($('#d_ringB'), pr); draw($('#d_ringF'), pr);
  S($('#d_ringB'), pr > 0 ? 1 : 0); S($('#d_ringF'), pr > 0 ? 1 : 0);
  // satellite orbit
  const u = -2.4 + (t - 14.95) * (2 * Math.PI / 5.4);
  const pt = ringPt(u);
  const tr = `translate(${pt.x.toFixed(2)},${pt.y.toFixed(2)}) rotate(${(-22).toFixed(1)})`;
  const so = P(t, 14.95, 0.3);
  $('#d_satB').setAttribute('transform', tr); $('#d_satF').setAttribute('transform', tr);
  S($('#d_satB'), pt.back ? so : 0); S($('#d_satF'), pt.back ? 0 : so);
  // rays
  const rayO = lerp(0.22, 0.95, P(t, A.s5_taiyang - 0.1, 0.5)) * P(t, 14.9, 0.5);
  $('#d_rays').setAttribute('opacity', rayO.toFixed(3));
  $$('.d_ray', r).forEach((l, i) => { l.setAttribute('stroke-dashoffset', (-(t * 260 + i * 23)).toFixed(1)); });
  enter($('#d_orbl'), t, A.s5 + 0.45, { dy: 0, dx: -16, d: 0.4 });
  S($('#d_lead'), P(t, A.s5 + 0.35, 0.3));
  const pill = $('#d_pill');
  const po = P(t, A.s5_taiyang + 0.1, 0.35) * (pt.back ? 0 : 1);
  S(pill, po);
  pill.style.transform = `translate(${(pt.x + 44).toFixed(2)}px,${(pt.y - 76).toFixed(2)}px) scale(${lerp(0.7, 1, P(t, A.s5_taiyang + 0.1, 0.35, E.back)).toFixed(3)})`;
  // panel
  enter($('#d_panel'), t, A.s5_tongyang - 0.05, { dy: 34 });
  const pg = P(t, A.s5_fadian - 0.1, A.s5_8 - A.s5_fadian + 0.2, E.io2);
  const val = 1 + 7 * pg;
  $('#d_bar0').style.width = (85 * P(t, A.s5_tongyang + 0.25, 0.4)).toFixed(1) + 'px';
  S($('#d_v0'), P(t, A.s5_tongyang + 0.4, 0.3));
  $('#d_bar1').style.width = (85 * val).toFixed(1) + 'px';
  $('#d_v1').style.left = (85 * val + 16).toFixed(1) + 'px';
  txt($('#d_v1'), Math.round(val) + '×');
  S($('#d_v1'), P(t, A.s5_tongyang + 0.45, 0.3));
  S($('#d_src'), P(t, A.s5_fadian + 0.3, 0.4));
});

// ===================== Scene E: heat =====================
const BLADE = 'M0 -34 C 56 -78, 150 -70, 176 -14 C 128 18, 52 22, 0 34 Z';
scene('heat', 21.78, 32.08, `
  <div class="chap" id="e_chap" style="left:334px;top:196px"><span class="n">02</span><span class="t">散热</span><span class="lbl" style="margin-left:10px">太空里最怕热</span></div>

  <!-- E1 thermometer -->
  <div class="abs" id="e1" style="left:0;top:0;width:1080px;height:1920px">
    <svg class="abs" width="1080" height="1920" viewBox="0 0 1080 1920" style="left:0;top:0">
      <rect x="196" y="520" width="68" height="500" rx="34" fill="#0A111E" stroke="#F3F6FB" stroke-width="3"/>
      <circle cx="230" cy="1046" r="66" fill="#0A111E" stroke="#F3F6FB" stroke-width="3"/>
      <rect id="e1_liq" x="212" y="900" width="36" height="150" rx="18" fill="#5AC8FF"/>
      <circle id="e1_bulb" cx="230" cy="1046" r="46" fill="#5AC8FF"/>
      <g stroke="rgba(255,255,255,.4)" stroke-width="2.5" stroke-linecap="round">
        ${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M282 ${560 + i * 68}h${i % 3 === 0 ? 34 : 20}"/>`).join('')}
      </g>
      <circle id="e1_glow" cx="230" cy="1046" r="150" fill="url(#g_glowR)" opacity="0"/>
    </svg>
    <div class="abs c-cyan" id="e1_cold" style="left:386px;top:512px;display:flex;align-items:center;gap:16px">
      ${ic('snowflake', 54, '', 2)}
      <span class="w7" style="font-size:44px;color:#9BA8BB">太空</span>
    </div>
    <div class="abs num c-cyan" id="e1_temp" style="left:382px;top:574px;font-size:118px;line-height:130px;white-space:nowrap">≈ −270°C</div>
    <div class="abs w9" id="e1_pa" style="left:386px;top:770px;font-size:66px;letter-spacing:.04em;white-space:nowrap">最怕的居然是</div>
    <div class="abs" id="e1_re" style="left:376px;top:846px;display:flex;align-items:center;gap:10px;transform-origin:20% 60%">
      <span class="w9" style="font-size:270px;line-height:290px;background:linear-gradient(180deg,#FFB84D 10%,#FF4D3D 85%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 44px rgba(255,90,50,.55))">热</span>
      <span class="c-red">${ic('flame', 120, '', 2)}</span>
    </div>
    <div class="abs src" id="e1_src" style="top:1346px">−270°C：NASA（宇宙微波背景辐射约 2.7 K）</div>
  </div>

  <!-- E2 fan -->
  <div class="abs" id="e2" style="left:0;top:0;width:1080px;height:1920px">
    <svg class="abs" width="1080" height="1920" viewBox="0 0 1080 1920" style="left:0;top:0">
      <g id="e2_flow" fill="none" stroke="#5AC8FF" stroke-width="3" stroke-linecap="round" opacity=".7">
        ${[0, 1, 2, 3, 4, 5, 6].map(i => `<path class="e2_l" d="M560 ${610 + i * 64} C 700 ${590 + i * 64}, 820 ${630 + i * 64}, 1010 ${606 + i * 64}" stroke-dasharray="26 34"/>`).join('')}
      </g>
      <g id="e2_parts"></g>
      <g transform="translate(330,800)">
        <circle r="214" fill="rgba(255,255,255,.03)" stroke="rgba(255,255,255,.55)" stroke-width="3"/>
        <circle r="150" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="2" stroke-dasharray="4 12"/>
        <g id="e2_blades"></g>
        <circle r="40" fill="#0B1322" stroke="#F3F6FB" stroke-width="3"/>
        <circle r="10" fill="#B8F23C"/>
      </g>
      <g id="e2_x" transform="translate(330,800)">
        <path d="M-150 -150L150 150M150 -150L-150 150" stroke="#FF5C5C" stroke-width="26" stroke-linecap="round"/>
      </g>
    </svg>
    <div class="abs chip" id="e2_vac" style="left:590px;top:560px;font-size:34px;padding:12px 26px;border-color:rgba(90,200,255,.5);color:#5AC8FF">${ic('cloud-off', 36)}没有空气 · 真空</div>
    <div class="abs w9 c-red" id="e2_no" style="left:596px;top:740px;font-size:128px;line-height:150px;letter-spacing:.06em;white-space:nowrap;transform-origin:0% 50%">无效</div>
    <div class="abs c-sub" id="e2_no2" style="left:600px;top:906px;font-size:38px;white-space:nowrap">没有空气可吹，热量带不走</div>
  </div>

  <!-- E3 radiator -->
  <div class="abs" id="e3" style="left:0;top:0;width:1080px;height:1920px">
    <svg class="abs" width="1080" height="1920" viewBox="0 0 1080 1920" style="left:0;top:0">
      <g id="e3_rip"></g>
      <g id="e3_dots"></g>
      <path id="e3_pipeA" d="M214 870H470" stroke="#5AC8FF" stroke-width="8" stroke-linecap="round" stroke-dasharray="18 16" fill="none"/>
      <path id="e3_pipeB" d="M214 960H470" stroke="#FF7A3D" stroke-width="8" stroke-linecap="round" stroke-dasharray="18 16" fill="none"/>
      <g id="e3_chip" transform="translate(150,915)">
        <circle r="120" fill="url(#g_glowR)" opacity=".9"/>
        <rect x="-62" y="-62" width="124" height="124" rx="14" fill="#0B1322" stroke="#F3F6FB" stroke-width="3"/>
        <rect x="-34" y="-34" width="68" height="68" rx="8" fill="rgba(255,90,60,.35)" stroke="#FF7A3D" stroke-width="2.5"/>
        <path d="M-30 -76v14M0 -76v14M30 -76v14M-30 62v14M0 62v14M30 62v14M-76 -30h14M-76 0h14M-76 30h14M62 -30h14M62 0h14M62 30h14" stroke="#F3F6FB" stroke-width="3" stroke-linecap="round"/>
      </g>
      <g id="e3_panel" transform="translate(660,890)">
        <rect id="e3_glow" x="-215" y="-325" width="430" height="650" rx="40" fill="url(#g_glowR)" opacity=".0"/>
        <rect x="-190" y="-300" width="380" height="600" rx="18" fill="#141018" stroke="#F3F6FB" stroke-width="3"/>
        <rect id="e3_heat" x="-184" y="-294" width="368" height="588" rx="14" fill="url(#g_heat)" opacity=".1"/>
        <g stroke="rgba(255,255,255,.34)" stroke-width="2.5">
          ${[-140, -105, -70, -35, 0, 35, 70, 105, 140].map(x => `<path d="M${x} -286V286"/>`).join('')}
        </g>
      </g>
    </svg>
    <div class="abs lbl" id="e3_chipl" style="left:84px;top:1010px;font-size:28px">芯片发热</div>
    <div class="abs lbl c-cyan" id="e3_liq" style="left:290px;top:806px;font-size:32px;font-weight:700">液冷</div>
    <div class="abs w9" id="e3_rad" style="left:470px;top:836px;width:380px;text-align:center;font-size:70px;letter-spacing:.08em;text-shadow:0 2px 18px rgba(0,0,0,.8)">散热板</div>
    <div class="abs w7 c-amber" id="e3_ir" style="left:0;right:0;top:462px;text-align:center;font-size:44px;letter-spacing:.08em">红外辐射</div>
    <div class="abs src" id="e3_src" style="top:1346px">液冷 + 外置散热板，以红外辐射散热 · NVIDIA / NASA</div>
  </div>
`, (t, r) => {
  const ex = P(t, 31.90, 0.18, E.in2);
  S(r, 1 - ex);
  enter($('#e_chap'), t, 21.9, { dy: 0, dx: -24 });
  // ---- E1 ----
  const e1o = 1 - P(t, A.s6_meiyou - 0.28, 0.26, E.in2);
  S($('#e1'), e1o);
  const lv = lerp(0.10, 0.93, P(t, A.s6_pa + 0.25, A.s6_re - A.s6_pa + 0.25, E.io));
  const col = mix([90, 200, 255], [255, 84, 60], clamp((lv - 0.15) / 0.6));
  const yTop = 1000 - lv * 440;
  const liq = $('#e1_liq');
  liq.setAttribute('y', yTop.toFixed(1)); liq.setAttribute('height', (1010 - yTop).toFixed(1)); liq.setAttribute('fill', col);
  $('#e1_bulb').setAttribute('fill', col);
  $('#e1_glow').setAttribute('opacity', (clamp((lv - 0.4) / 0.5) * 0.9).toFixed(3));
  enter($('#e1_cold'), t, A.s6 - 0.02, { dy: 0, dx: -24, d: 0.4 });
  enter($('#e1_temp'), t, A.s6 + 0.08, { dy: 26, d: 0.45 });
  enter($('#e1_pa'), t, A.s6_pa, { dy: 26, d: 0.4 });
  const pr = P(t, A.s6_re - 0.06, 0.5, E.back);
  S($('#e1_re'), clamp((t - A.s6_re + 0.06) / 0.12), `scale(${lerp(0.45, 1, pr).toFixed(4)})`);
  S($('#e1_src'), P(t, A.s6 + 0.5, 0.4));
  // ---- E2 ----
  const e2i = A.s6_meiyou - 0.2, e2o = 1 - P(t, A.s6_reliang - 0.2, 0.25, E.in2);
  const e2vis = clamp((t - e2i) / 0.3) * e2o;
  S($('#e2'), e2vis, T(0, 0, lerp(0.94, 1, P(t, e2i, 0.4))));
  const t1 = A.s6_fengshan, t2 = A.s6_zaikuai + 0.5, w0 = 260, acc = 520;
  let ang = w0 * (t - e2i);
  if (t > t1) { const d = Math.min(t, t2) - t1; ang += 0.5 * acc * d * d + (t > t2 ? acc * (t2 - t1) * (t - t2) : 0); }
  const ghosts = [[0, 1], [5, 0.42], [10, 0.24], [15, 0.13], [20, 0.07]];
  $$('#e2_blades g', r).forEach((g, k) => {
    g.setAttribute('transform', `rotate(${(ang - ghosts[k][0]).toFixed(2)})`);
    g.setAttribute('opacity', ghosts[k][1]);
  });
  const air = 1 - P(t, A.s6_kongqi - 0.1, 0.45, E.io);
  S($('#e2_flow'), 0.75 * air);
  $$('.e2_l', r).forEach((l, i) => { l.setAttribute('stroke-dashoffset', (-(t * 420 + i * 37)).toFixed(1)); });
  parts.forEach((p, i) => {
    const cyc = ((t - e2i) * p.v + p.ph) % 1;
    p.el.setAttribute('cx', (560 + cyc * 460).toFixed(1));
    p.el.setAttribute('cy', (p.y + Math.sin(cyc * 6.283 * p.f + i) * 14).toFixed(1));
    p.el.setAttribute('opacity', (air * Math.sin(Math.PI * cyc) * 0.9).toFixed(3));
  });
  enter($('#e2_vac'), t, A.s6_kongqi, { dy: 16, d: 0.4 });
  const px = P(t, A.s6_zaikuai - 0.05, 0.4, E.back);
  const xx = $('#e2_x');
  xx.setAttribute('opacity', (clamp((t - A.s6_zaikuai + 0.05) / 0.1) * 0.95).toFixed(3));
  xx.setAttribute('transform', `translate(330,800) scale(${lerp(1.7, 1, px).toFixed(3)})`);
  S($('#e2_no'), clamp((t - A.s6_zaikuai) / 0.12), `scale(${lerp(0.5, 1, P(t, A.s6_zaikuai, 0.45, E.back)).toFixed(3)})`);
  enter($('#e2_no2'), t, A.s6_zaikuai + 0.3, { dy: 14, d: 0.4 });
  // ---- E3 ----
  const e3i = A.s6_reliang - 0.12;
  S($('#e3'), clamp((t - e3i) / 0.3));
  const heat = P(t, e3i + 0.2, A.s6_end - e3i - 0.2, E.io2);
  $('#e3_heat').setAttribute('opacity', lerp(0.10, 0.78, heat).toFixed(3));
  $('#e3_glow').setAttribute('opacity', lerp(0.1, 0.75, heat).toFixed(3));
  $('#e3_pipeA').setAttribute('stroke-dashoffset', (-(t * 150)).toFixed(1));
  $('#e3_pipeB').setAttribute('stroke-dashoffset', (t * 150).toFixed(1));
  const chipS = 1 + 0.04 * Math.sin(t * 6);
  $('#e3_chip').setAttribute('transform', `translate(150,915) scale(${chipS.toFixed(3)})`);
  enter($('#e3_chipl'), t, e3i + 0.2, { dy: 0, d: 0.35 });
  enter($('#e3_liq'), t, A.s6_reliang + 0.35, { dy: 0, d: 0.35 });
  const prad = P(t, A.s6_sanreban - 0.05, 0.45, E.back);
  S($('#e3_rad'), clamp((t - A.s6_sanreban + 0.05) / 0.12), `scale(${lerp(0.6, 1, prad).toFixed(3)})`);
  enter($('#e3_ir'), t, A.s6_fushe - 0.05, { dy: 18, d: 0.4 });
  S($('#e3_src'), P(t, A.s6_sanreban + 0.3, 0.4));
  // ripples + dots
  const ripOn = P(t, A.s6_yidian - 0.1, 0.3);
  rips.forEach((g, i) => {
    const ph = ((t - A.s6_yidian) * 0.55 + i / 3) % 1;
    const o = (t > A.s6_yidian - 0.1 ? Math.sin(Math.PI * ph) * 0.75 * ripOn : 0);
    g.setAttribute('transform', `translate(660,890) scale(${(1 + ph * 0.34).toFixed(4)})`);
    g.setAttribute('opacity', o.toFixed(3));
  });
  dots.forEach((d) => {
    const dt = t - d.t0;
    if (dt < 0 || dt > d.life) { d.el.setAttribute('opacity', 0); return; }
    const p = dt / d.life;
    d.el.setAttribute('cx', (660 + d.dx * (0.42 + 0.62 * E.out(p))).toFixed(1));
    d.el.setAttribute('cy', (890 + d.dy * (0.42 + 0.62 * E.out(p))).toFixed(1));
    d.el.setAttribute('opacity', (Math.sin(Math.PI * p) * 0.95).toFixed(3));
  });
}, (root) => {
  // fan blades
  const bl = $('#e2_blades', root);
  for (let k = 0; k < 5; k++) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('fill', k === 0 ? 'rgba(243,246,251,.92)' : 'rgba(243,246,251,.8)');
    g.setAttribute('stroke', 'none');
    for (let b = 0; b < 4; b++) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', BLADE); p.setAttribute('transform', `rotate(${b * 90})`); g.appendChild(p); }
    bl.appendChild(g);
  }
  // air particles
  const pg = $('#e2_parts', root);
  const rng = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 26; i++) {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('r', (3 + rng(i, 1) * 4).toFixed(1)); c.setAttribute('fill', '#9FE3FF');
    pg.appendChild(c);
    parts.push({ el: c, v: 0.5 + rng(i, 2) * 0.5, ph: rng(i, 3), y: 600 + rng(i, 4) * 400, f: 0.6 + rng(i, 5) });
  }
  // radiator ripples
  const rg = $('#e3_rip', root);
  for (let i = 0; i < 3; i++) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    const rr = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rr.setAttribute('x', -196); rr.setAttribute('y', -306); rr.setAttribute('width', 392); rr.setAttribute('height', 612); rr.setAttribute('rx', 24);
    rr.setAttribute('fill', 'none'); rr.setAttribute('stroke', '#FF9A4D'); rr.setAttribute('stroke-width', 5);
    g.appendChild(rr); rg.appendChild(g); rips.push(g);
  }
  // heat dots in three pulses
  const dg = $('#e3_dots', root);
  const pulses = [A.s6_yidian, A.s6_yidian + 0.36, A.s6_yidian + 0.72, A.s6_fushe];
  let n = 0;
  pulses.forEach((t0, pi) => {
    for (let k = 0; k < 9; k++) {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('r', (5 + rng(n, 7) * 4).toFixed(1)); c.setAttribute('fill', '#FFB84D');
      dg.appendChild(c);
      const side = k % 3;
      const ang = side === 0 ? (rng(n, 8) - 0.5) * 1.5 : side === 1 ? Math.PI + (rng(n, 8) - 0.5) * 1.5 : (rng(n, 8) - 0.5) * 0.9 - 0.45;
      const R = 420 + rng(n, 9) * 60;
      dots.push({ el: c, t0: t0 + rng(n, 10) * 0.12, life: 0.75, dx: Math.cos(ang) * R, dy: Math.sin(ang) * R * 1.25 });
      n++;
    }
  });
});
let parts = [], rips = [], dots = [];

// ===================== Scene F: cosmic rays =====================
const BITS = [1, 0, 0, 1, 0, 1, 1, 0], BX = 187, BW = 76, BG = 14, BAD = 2;
const RAYS = [];
scene('cosmic', 32.06, 43.80, `
  <div class="chap" id="f_chap" style="left:64px;top:92px"><span class="n">03</span><span class="t">辐射</span><span class="lbl" style="margin-left:10px">宇宙射线</span></div>
  <svg class="abs" id="f_rays" width="1080" height="1920" viewBox="0 0 1080 1920" style="left:0;top:0"></svg>
  <div class="abs" id="f_title" style="left:0;right:0;top:860px;text-align:center;transform-origin:50% 50%">
    <div class="w9" style="font-size:116px;line-height:140px;letter-spacing:.06em">宇宙射线</div>
    <div class="c-sub" id="f_sub" style="font-size:40px;margin-top:8px;letter-spacing:.1em">高能粒子流</div>
  </div>
  <svg class="abs" id="f_chip" width="1080" height="1920" viewBox="0 0 1080 1920" style="left:0;top:0">
    <g id="f_chipg" transform="translate(500,1010)">
      <circle id="f_flash" r="10" fill="url(#g_glowW)" opacity="0"/>
      <rect x="-150" y="-150" width="300" height="300" rx="26" fill="#0B1322" stroke="#F3F6FB" stroke-width="3"/>
      <rect x="-86" y="-86" width="172" height="172" rx="14" fill="rgba(90,200,255,.10)" stroke="#5AC8FF" stroke-width="2.5"/>
      <g stroke="rgba(90,200,255,.35)" stroke-width="1.5"><path d="M-43 -86V86M0 -86V86M43 -86V86M-86 -43H86M-86 0H86M-86 43H86"/></g>
      <g stroke="#F3F6FB" stroke-width="4" stroke-linecap="round">
        ${[-110, -66, -22, 22, 66, 110].map(v => `<path d="M${v} -168v18M${v} 150v18M-168 ${v}h18M150 ${v}h18"/>`).join('')}
      </g>
    </g>
    <g id="f_part">
      <line id="f_tail" x1="0" y1="0" x2="120" y2="-90" stroke="url(#g_ray)" stroke-width="6" stroke-linecap="round"/>
      <circle r="13" fill="#fff"/><circle r="30" fill="url(#g_glowW)"/>
    </g>
  </svg>
  <div class="abs lbl" id="f_chipl" style="left:0;top:986px;width:1000px;text-align:center;font-size:34px;font-weight:700;color:#F3F6FB;white-space:nowrap">芯片</div>
  <div class="abs card" id="f_res" style="left:716px;top:906px;width:300px;height:208px;padding:22px 28px">
    <div class="lbl" style="font-size:27px">计算结果</div>
    <div style="display:flex;align-items:center;gap:14px;margin-top:6px">
      <div class="num" id="f_val" style="font-size:96px;line-height:110px">42</div>
      <div id="f_mark" style="margin-left:auto"></div>
    </div>
    <div class="w7" id="f_err" style="font-size:30px;margin-top:-6px">结果正确</div>
  </div>
  <div class="abs lbl" id="f_bitl" style="left:187px;top:1196px;font-size:26px">芯片里的数据位</div>
  <div class="abs" id="f_bits" style="left:${BX}px;top:1240px;width:706px;height:92px"></div>
  <div class="abs" id="f_scan" style="left:0;top:1226px;width:6px;height:120px;border-radius:3px;background:#B8F23C;box-shadow:0 0 26px 6px rgba(184,242,60,.55)"></div>
  <div class="abs w7" id="f_det" style="left:0;top:1100px;width:1000px;text-align:center;font-size:36px;white-space:nowrap;transform-origin:50% 100%">发现错误</div>
  <div class="abs src" id="f_src" style="top:1352px">单粒子翻转（SEU）→ 纠错自恢复 · NVIDIA 新闻稿</div>
`, (t, r) => {
  const ex = P(t, 43.62, 0.18, E.in2);
  S(r, 1 - ex);
  enter($('#f_chap'), t, 32.2, { dy: 0, dx: -24 });
  // rays
  const raysOn = P(t, 32.3, 0.6) * (1 - P(t, A.s7_yike + 0.3, 0.8));
  RAYS.forEach((ray) => {
    const cyc = (t - ray.t0) / ray.per;
    if (cyc < 0) { ray.el.setAttribute('opacity', 0); return; }
    const ph = cyc % 1;
    const d = ph * 2600;
    const x = ray.x - d * 0.8, y = ray.y + d * 0.6;
    ray.el.setAttribute('x1', x.toFixed(1)); ray.el.setAttribute('y1', y.toFixed(1));
    ray.el.setAttribute('x2', (x + 300 * 0.8).toFixed(1)); ray.el.setAttribute('y2', (y - 300 * 0.6).toFixed(1));
    ray.el.setAttribute('opacity', (raysOn * ray.o * Math.sin(Math.PI * ph)).toFixed(3));
  });
  // title
  const pt = P(t, A.s7_ray - 0.12, 0.5, E.back);
  const shrink = P(t, A.s7_yike - 0.25, 0.4, E.io);
  const to = P(t, A.s7_yike - 0.25, 0.3) * (1 - P(t, A.s7_jiu + 0.1, 0.3));
  S($('#f_title'), clamp((t - A.s7_ray + 0.12) / 0.12) * (1 - P(t, A.s7_jiu + 0.1, 0.3)), `translateY(${lerp(0, -142, shrink).toFixed(2)}px) scale(${(lerp(0.6, 1, pt) * lerp(1, 0.44, shrink)).toFixed(4)})`);
  S($('#f_sub'), P(t, A.s7_ray + 0.2, 0.3) * (1 - shrink));
  // chip
  const chipIn = P(t, A.s7_yike - 0.2, 0.5, E.out5);
  const hit = A.s7_dajin + 0.30;
  const shake = (t > hit && t < hit + 0.5) ? Math.sin((t - hit) * 70) * 9 * (1 - (t - hit) / 0.5) : 0;
  $('#f_chipg').setAttribute('transform', `translate(${(500 + shake).toFixed(2)},${(1010 + (1 - chipIn) * 40).toFixed(2)})`);
  S($('#f_chip'), clamp((t - A.s7_yike + 0.2) / 0.25));
  S($('#f_chipl'), clamp((t - A.s7_yike + 0.05) / 0.25));
  // particle
  const pp = P(t, A.s7_yike + 0.05, hit - A.s7_yike - 0.05, E.in2);
  const x0 = 1030, y0 = 560, x1 = 500, y1 = 1010;
  const px = lerp(x0, x1, pp), py = lerp(y0, y1, pp);
  $('#f_part').setAttribute('transform', `translate(${px.toFixed(2)},${py.toFixed(2)})`);
  S($('#f_part'), (t > A.s7_yike + 0.05 && t < hit) ? 1 : 0);
  const pf = clamp((t - hit) / 0.45);
  $('#f_flash').setAttribute('r', (20 + pf * 300).toFixed(1));
  $('#f_flash').setAttribute('opacity', (t >= hit ? (1 - pf) : 0).toFixed(3));
  // result card
  enter($('#f_res'), t, A.s7_suan - 0.1, { dy: 0, dx: 30, d: 0.4 });
  const wrong = t >= A.s7_cuo && t < A.s7_huifu;
  const fixed = t >= A.s7_huifu;
  const val = $('#f_val');
  txt(val, wrong ? '43' : '42');
  val.style.color = wrong ? '#FF5C5C' : fixed ? '#4BE38A' : '#F3F6FB';
  const jx = wrong ? Math.sin((t - A.s7_cuo) * 60) * 5 * Math.max(0, 1 - (t - A.s7_cuo) / 0.4) : 0;
  val.style.transform = `translateX(${jx.toFixed(1)}px)`;
  const mk = $('#f_mark');
  const mkKey = wrong ? 'x' : fixed ? 'ok' : 'none';
  if (mk.dataset.k !== mkKey) { mk.dataset.k = mkKey; mk.innerHTML = wrong ? `<span class="c-red">${ic('circle-x', 58, '', 2.2)}</span>` : fixed ? `<span class="c-green">${ic('circle-check', 58, '', 2.2)}</span>` : ''; }
  const err = $('#f_err');
  txt(err, wrong ? '结果错误' : fixed ? '已恢复' : '运行正常');
  err.style.color = wrong ? '#FF5C5C' : fixed ? '#4BE38A' : '#9BA8BB';
  // bits
  S($('#f_bitl'), P(t, A.s7_jiu - 0.1, 0.3));
  bits.forEach((b, i) => {
    const tin = A.s7_jiu - 0.05 + i * 0.045;
    const pin = P(t, tin, 0.3, E.out5);
    b.style.opacity = clamp((t - tin) / 0.12).toFixed(4);
    b.style.transform = `translateY(${((1 - pin) * 20).toFixed(2)}px)`;
    let v = BITS[i], col = 'rgba(255,255,255,.34)', fg = '#F3F6FB', bg = 'rgba(255,255,255,.04)', sh = 'none';
    if (i === BAD) {
      if (t >= A.s7_1 && t < A.s7_huifu) { v = 1; col = '#FF5C5C'; fg = '#FF5C5C'; bg = 'rgba(255,92,92,.14)'; sh = '0 0 26px rgba(255,92,92,.45)'; }
      else if (t >= A.s7_huifu) { v = 0; col = '#4BE38A'; fg = '#4BE38A'; bg = 'rgba(75,227,138,.12)'; sh = '0 0 26px rgba(75,227,138,.4)'; }
      else if (t >= A.s7_0) { col = '#F3F6FB'; bg = 'rgba(255,255,255,.10)'; }
    }
    txt(b.firstElementChild, String(v));
    b.style.borderColor = col; b.style.color = fg; b.style.background = bg; b.style.boxShadow = sh;
    let sc = 1;
    const flipAt = i === BAD ? A.s7_1 : -1, backAt = i === BAD ? A.s7_huifu : -1;
    for (const ft of [flipAt, backAt]) if (ft > 0 && t >= ft && t < ft + 0.3) sc = Math.abs(Math.cos(Math.PI * (t - ft) / 0.3));
    const hl = (i === BAD && t >= A.s7_0 && t < A.s7_1) ? 1 + 0.08 * Math.sin((t - A.s7_0) * 14) : 1;
    b.style.transform += ` scale(${(sc * hl).toFixed(3)})`;
  });
  // detect + recover
  const ps = P(t, A.s7_suoyi + 0.15, 1.0, E.io2);
  const sx = BX - 20 + ps * (706 + 40);
  const scan = $('#f_scan');
  S(scan, (t > A.s7_suoyi + 0.15 && t < A.s7_suoyi + 1.2) ? 1 : 0);
  scan.style.transform = `translateX(${sx.toFixed(1)}px)`;
  const det = $('#f_det');
  const isFix = t >= A.s7_huifu;
  const pd = P(t, A.s7_faxian - 0.05, 0.4, E.back);
  S(det, clamp((t - A.s7_faxian + 0.05) / 0.12));
  det.style.transform = `scale(${lerp(0.5, 1, pd).toFixed(3)})`;
  det.style.color = isFix ? '#4BE38A' : '#B8F23C';
  txt(det, isFix ? '已恢复' : '发现错误');
  S($('#f_src'), P(t, A.s7_suoyi + 0.4, 0.4));
}, (root) => {
  const rg = $('#f_rays', root);
  const rng = (i, k) => { const x = Math.sin(i * 91.7 + k * 173.3) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 16; i++) {
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('stroke', 'url(#g_ray)'); l.setAttribute('stroke-width', (1.5 + rng(i, 1) * 2.5).toFixed(1)); l.setAttribute('stroke-linecap', 'round');
    rg.appendChild(l);
    RAYS.push({ el: l, t0: 32.3 + rng(i, 2) * 1.2, per: 0.55 + rng(i, 3) * 0.5, x: 1000 + rng(i, 4) * 700, y: -200 + rng(i, 5) * 900, o: 0.45 + rng(i, 6) * 0.55 });
  }
  const bg = $('#f_bits', root);
  for (let i = 0; i < BITS.length; i++) {
    const b = document.createElement('div');
    b.className = 'num';
    b.style.cssText = `position:absolute;left:${i * (BW + BG)}px;top:0;width:${BW}px;height:92px;border-radius:14px;border:2px solid rgba(255,255,255,.34);background:rgba(255,255,255,.04);display:flex;align-items:center;justify-content:center;font-size:58px;line-height:92px;`;
    b.innerHTML = '<span>0</span>';
    bg.appendChild(b); bits.push(b);
  }
});
let bits = [];
})();
