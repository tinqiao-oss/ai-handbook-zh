(function () {
const { A, P, E, S, T, enter, draw, ic, use, el, scene, prep, txt, sat, clamp, lerp, $, $$ } = K;

// ===================== Scene A: hook title (FULL -> window) =====================
scene('hook', 0, A.s2 + 0.04, `
  <svg class="abs" id="hk_svg" width="1080" height="400" viewBox="0 0 1080 400" style="left:0;top:700px">
    <path id="hk_arc" data-draw d="M90 170 Q 540 -40 990 110" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="2" stroke-dasharray="3 11" stroke-linecap="round"/>
    <path id="hk_trail" d="M90 170 Q 540 -40 990 110" fill="none" stroke="#B8F23C" stroke-width="3" stroke-linecap="round"/>
    <g id="hk_sat" style="color:#F3F6FB"><use href="#sym_sat" x="-66" y="-33" width="132" height="66"/></g>
  </svg>
  <div class="abs" id="hk_scrim" style="left:-260px;top:640px;width:1600px;height:900px;background:radial-gradient(ellipse 50% 50% at 50% 50%,rgba(5,8,15,.90) 0%,rgba(5,8,15,.74) 42%,rgba(5,8,15,0) 100%)"></div>
  <div class="abs" id="hk_t" style="left:0;right:0;top:872px;text-align:center">
    <div class="mask"><div class="hk_l1" id="hk_l1">AI 机房</div></div>
    <div class="mask"><div class="hk_l2" id="hk_l2">送上太空</div></div>
  </div>
  <div class="abs chip" id="hk_chip" style="left:0;right:0;top:1276px;margin:0 auto;width:max-content">${ic('satellite', 30)}英伟达 × SpaceX 共同发布</div>
  <div class="abs src" id="hk_src" style="top:1342px">来源：NVIDIA 新闻稿 · 2026.12.01</div>
`, (t, r) => {
  const t1 = A.s1_ai, t2 = A.s1_song;
  const ex = P(t, A.s2 - 0.16, 0.26, E.in2);
  S(r, 1 - ex, T(0, -30 * ex));
  S($('#hk_scrim'), clamp((t - t1 + 0.1) / 0.35));
  $('#hk_l1').style.transform = `translateY(${((1 - P(t, t1, 0.45, E.out5)) * 100).toFixed(2)}%)`;
  $('#hk_l2').style.transform = `translateY(${((1 - P(t, t2, 0.45, E.out5)) * 100).toFixed(2)}%)`;
  const pa = P(t, t1 - 0.05, 1.25, E.io2);
  const arc = $('#hk_arc'), L = +arc.dataset.len;
  const pt = arc.getPointAtLength(L * pa), pt2 = arc.getPointAtLength(Math.min(L, L * pa + 5));
  const ang = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180 / Math.PI;
  $('#hk_sat').setAttribute('transform', `translate(${pt.x.toFixed(2)},${pt.y.toFixed(2)}) rotate(${ang.toFixed(2)})`);
  S($('#hk_sat'), clamp((t - t1 + 0.05) / 0.15));
  const tr = $('#hk_trail');
  tr.style.strokeDasharray = L + ' ' + L; tr.style.strokeDashoffset = (L * (1 - pa)).toFixed(2);
  S(tr, pa > 0 ? 0.85 : 0);
  enter($('#hk_chip'), t, t2 + 0.22, { dy: 16 });
  enter($('#hk_src'), t, t2 + 0.36, { dy: 0, d: 0.4 });
});

// ===================== Scene B: server / 72 GPU / one third =====================
const GR = 6, GC = 12;
scene('server', A.s2 - 0.10, 11.04, `
  <div class="abs" id="b1_head" style="left:80px;top:764px">
    <div class="mono c-lime" style="font-size:24px;font-weight:600">NVIDIA × SPACEX · 2026.12.01</div>
    <div class="num" style="font-size:68px;line-height:80px;margin-top:4px;text-shadow:0 2px 22px rgba(5,8,15,.95),0 0 4px rgba(5,8,15,.8)">Kyber Galaxy</div>
  </div>
  <div class="abs chip" id="b1_tag" style="right:80px;top:790px">轨道 AI 计算平台</div>
  <svg class="abs" id="b1_svg" width="1080" height="440" viewBox="0 0 1080 440" style="left:0;top:862px">
    <ellipse id="b1_orbit" cx="540" cy="215" rx="470" ry="168" fill="none" stroke="rgba(255,255,255,.20)" stroke-width="2" stroke-dasharray="3 12" stroke-linecap="round"/>
    <g id="b1_sat">
      <g stroke="#5AC8FF" stroke-width="2.5" fill="rgba(90,200,255,.07)">
        <rect x="128" y="135" width="160" height="160" rx="6"/><rect x="792" y="135" width="160" height="160" rx="6"/>
      </g>
      <g stroke="#5AC8FF" stroke-width="1.4" opacity=".55">
        <path d="M168 135v160M208 135v160M248 135v160M832 135v160M872 135v160M912 135v160M128 188h160M128 242h160M792 188h160M792 242h160"/>
      </g>
      <path d="M288 215h44M748 215h44" stroke="#F3F6FB" stroke-width="5" stroke-linecap="round"/>
      <rect x="332" y="110" width="416" height="210" rx="20" fill="#0B1322" stroke="#F3F6FB" stroke-width="3"/>
      <g fill="none" stroke="rgba(255,255,255,.5)" stroke-width="2">
        <rect x="360" y="138" width="360" height="42" rx="8"/><rect x="360" y="194" width="360" height="42" rx="8"/><rect x="360" y="250" width="360" height="42" rx="8"/>
      </g>
      <g stroke="rgba(255,255,255,.34)" stroke-width="2" stroke-linecap="round">
        <path d="M382 152h110M382 166h110M382 208h110M382 222h110M382 264h110M382 278h110"/>
      </g>
      <g id="b1_leds" fill="#B8F23C"><circle cx="690" cy="159" r="5"/><circle cx="690" cy="215" r="5"/><circle cx="690" cy="271" r="5"/></g>
      <path d="M540 110V92" stroke="#F3F6FB" stroke-width="3"/><circle cx="540" cy="86" r="7" fill="#0B1322" stroke="#F3F6FB" stroke-width="2.5"/>
    </g>
  </svg>
  <div class="abs" id="b1_chips" style="left:0;right:0;top:1292px;display:flex;justify-content:center;gap:20px">
    <div class="chip">${ic('shield-check', 30)}抗辐射</div><div class="chip">${ic('waves', 30)}液冷散热</div><div class="chip">${ic('sun', 30)}太阳能供电</div>
  </div>

  <div class="abs" id="b2_num" style="left:96px;top:758px;display:flex;align-items:flex-end;gap:22px">
    <div class="num c-lime" id="b2_n" style="font-size:210px;line-height:224px;width:268px;text-align:right">0</div>
    <div style="padding-bottom:30px">
      <div class="w7" style="font-size:48px;line-height:58px;white-space:nowrap">颗 Rubin GPU</div>
      <div class="c-sub" style="font-size:30px;line-height:40px;margin-top:4px;white-space:nowrap">+ 36 颗 Vera CPU</div>
    </div>
  </div>
  <div class="abs" id="b2_frame" style="left:112px;top:1000px;width:856px;height:320px;border-radius:22px;border:1.5px solid rgba(255,255,255,.16);background:rgba(255,255,255,.025)"></div>
  <div class="abs" id="b_grid" style="left:136px;top:1020px;width:808px;height:280px;transform-origin:0 0"></div>
  <div class="abs src" id="b2_src" style="top:1342px">来源：NVIDIA 新闻稿（2026.12.01）</div>

  <div class="abs" id="b3" style="left:0;top:0;width:1080px;height:1920px">
    <div class="abs" id="b3_title" style="left:150px;top:766px;display:flex;align-items:baseline;gap:20px;white-space:nowrap">
      <span class="w9" style="font-size:74px">体积</span>
      <span class="w7 c-sub" style="font-size:42px">≈ 地面版的</span>
      <span class="num c-lime" id="b3_f" style="font-size:150px;line-height:150px;display:inline-block;transform-origin:20% 80%">1/3</span>
    </div>
    <div class="abs lbl" id="b3_gl" style="left:150px;top:906px">地面版机架</div>
    <div class="abs" id="b3_rack" style="left:150px;top:952px;width:300px;height:376px">
      <div class="abs b3_u" style="left:0;top:0;width:300px;height:120px"></div>
      <div class="abs b3_u" style="left:0;top:128px;width:300px;height:120px"></div>
      <div class="abs b3_u" style="left:0;top:256px;width:300px;height:120px"></div>
    </div>
    <svg class="abs" id="b3_arrow" width="180" height="40" viewBox="0 0 180 40" style="left:462px;top:1120px">
      <path d="M6 20H150" stroke="rgba(255,255,255,.5)" stroke-width="3" stroke-dasharray="6 10" stroke-linecap="round"/>
      <path d="M148 8l16 12-16 12" fill="none" stroke="#F3F6FB" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <div class="abs" id="b3_unit" style="left:630px;top:1080px;width:300px;height:120px;border-radius:14px;border:2px solid #B8F23C;background:rgba(184,242,60,.06);box-shadow:0 0 44px rgba(184,242,60,.20)"></div>
    <div class="abs lbl c-lime" id="b3_ul" style="left:630px;top:1036px">太空版</div>
    <div class="abs chip lime" id="b3_ton" style="left:630px;top:1224px">${ic('box', 28)}约 0.5 吨</div>
    <div class="abs src" id="b3_src" style="top:1342px">来源：NVIDIA 新闻稿；央视财经 / 路透社</div>
  </div>
`, (t, r) => {
  const ex = P(t, 10.86, 0.18, E.in2);
  S(r, 1 - ex);
  // ---------- B1 ----------
  const b1o = 1 - P(t, A.s3a - 0.12, 0.28, E.in2);
  enter($('#b1_head'), t, A.s2 - 0.02, { dy: 22 });
  enter($('#b1_tag'), t, A.s2 + 0.12, { dy: 0, dx: 24 });
  const pSat = P(t, A.s2 + 0.05, 0.9, E.out5);
  const bob = Math.sin((t - A.s2) * 1.7) * 7 * clamp((t - A.s2 - 0.6) / 0.6);
  $('#b1_sat').setAttribute('transform', `translate(0,${((1 - pSat) * 90 + bob).toFixed(2)})`);
  S($('#b1_sat'), clamp((t - A.s2 - 0.05) / 0.2) * b1o);
  S($('#b1_orbit'), P(t, A.s2 + 0.25, 0.6) * 0.9 * b1o);
  S($('#b1_svg'), b1o);
  $$('#b1_leds circle').forEach((c, i) => { S(c, 0.35 + 0.65 * (Math.sin(t * 7 + i * 2.1) > 0 ? 1 : 0)); });
  $$('#b1_chips .chip').forEach((c, i) => { enter(c, t, A.s2_shangtian + 0.1 + i * 0.13, { dy: 18, d: 0.4 }); S(c, (t >= A.s2_shangtian + 0.1 + i * 0.13 ? parseFloat(c.style.opacity) : 0) * b1o); });
  S($('#b1_head'), parseFloat($('#b1_head').style.opacity) * b1o);
  S($('#b1_tag'), parseFloat($('#b1_tag').style.opacity) * b1o);
  // ---------- B2 ----------
  const b2i = A.s3a - 0.02;
  const b2o = 1 - P(t, A.s3b - 0.05, 0.25, E.in2);
  enter($('#b2_num'), t, b2i, { dy: 30 });
  S($('#b2_num'), parseFloat($('#b2_num').style.opacity) * b2o);
  S($('#b2_frame'), P(t, b2i + 0.1, 0.4) * b2o);
  S($('#b2_src'), P(t, b2i + 0.4, 0.4) * b2o);
  const tA = A.s3a_72 - 0.55, tB = A.s3a_gpu + 0.12;
  let lit = 0;
  const g = $('#b_grid');
  const pMove = P(t, A.s3b - 0.02, 0.6, E.io);
  g.style.transform = `translate(${lerp(0, 630 - 136, pMove).toFixed(2)}px,${lerp(0, 1088 - 1020, pMove).toFixed(2)}px) scale(${lerp(1, 300 / 808, pMove).toFixed(4)})`;
  S(g, P(t, b2i + 0.05, 0.3));
  cells.forEach((c, i) => {
    const col = i % GC, row = (i / GC) | 0;
    const tc = tA + (col + row * 0.5) / (GC + GR * 0.5) * (tB - tA);
    const p = P(t, tc, 0.16, E.out);
    if (t >= tc) lit++;
    c.style.background = `rgba(184,242,60,${(0.92 * p).toFixed(3)})`;
    c.style.borderColor = `rgba(184,242,60,${(0.25 + 0.75 * p).toFixed(3)})`;
    c.style.boxShadow = `0 0 ${(18 * p).toFixed(1)}px rgba(184,242,60,${(0.55 * p).toFixed(3)})`;
    c.style.transform = `scale(${(1 + 0.18 * Math.sin(Math.PI * clamp((t - tc) / 0.22))).toFixed(3)})`;
  });
  txt($('#b2_n'), String(lit));
  // ---------- B3 ----------
  const t3 = A.s3b + 0.12;
  enter($('#b3_title'), t, t3, { dy: 24 });
  enter($('#b3_gl'), t, t3 + 0.1, { dy: 0, d: 0.3 });
  const ghost = P(t, A.s3b_zhiyou, 0.4);
  $$('.b3_u').forEach((u, i) => {
    const ti = t3 + 0.08 + i * 0.11;
    const p = P(t, ti, 0.4, E.out5);
    u.style.opacity = clamp((t - ti) / 0.15).toFixed(4);
    u.style.transform = `translateY(${((1 - p) * -40).toFixed(2)}px)`;
    const gh = i < 2 ? ghost : 0;
    u.style.border = `2px ${gh > 0.5 ? 'dashed' : 'solid'} rgba(255,255,255,${lerp(0.5, 0.22, gh).toFixed(3)})`;
    u.style.borderRadius = '14px';
    u.style.background = `rgba(255,255,255,${lerp(0.05, 0.012, gh).toFixed(3)})`;
  });
  S($('#b3_arrow'), P(t, A.s3b_zhiyou + 0.1, 0.35), T(-20 * (1 - P(t, A.s3b_zhiyou + 0.1, 0.35)), 0, 1));
  S($('#b3_unit'), P(t, A.s3b + 0.45, 0.4));
  enter($('#b3_ul'), t, A.s3b + 0.55, { dy: 0, d: 0.3 });
  const pf = P(t, A.s3b_13 - 0.05, 0.5, E.back);
  S($('#b3_f'), clamp((t - A.s3b_13 + 0.05) / 0.12), `scale(${lerp(0.5, 1, pf).toFixed(4)})`);
  enter($('#b3_ton'), t, A.s3b_13 + 0.3, { dy: 14, d: 0.35 });
  S($('#b3_src'), P(t, t3 + 0.3, 0.4));
}, (root) => {
  const g = $('#b_grid', root);
  for (let i = 0; i < GR * GC; i++) {
    const c = document.createElement('div');
    c.className = 'gcell';
    c.style.left = (i % GC) * 68 + 'px';
    c.style.top = ((i / GC) | 0) * 48 + 'px';
    g.appendChild(c);
  }
  cells = $$('.gcell', root);
});

// ===================== Scene C: why? AI is power hungry =====================
scene('question', 11.02, 14.44, `
  <div class="abs" id="q_t" style="left:0;right:0;top:868px;text-align:center;font-size:100px;line-height:124px;font-weight:900;letter-spacing:.05em;white-space:nowrap;transform-origin:50% 0%">
    <span class="q_c" style="display:inline-block">为</span><span class="q_c" style="display:inline-block">什</span><span class="q_c" style="display:inline-block">么</span><span class="q_c" style="display:inline-block">要</span><span class="q_c" style="display:inline-block">上</span><span class="q_c" style="display:inline-block">天</span><span class="q_c c-lime" style="display:inline-block">？</span>
  </div>
  <div class="abs card" id="q_card" style="left:70px;top:1008px;width:940px;height:330px;padding:30px 42px">
    <div style="display:flex;align-items:center;gap:22px">
      <div id="q_zap" class="c-lime">${ic('zap', 84, '', 2.2)}</div>
      <div class="w9" id="q_ai" style="font-size:80px;line-height:96px;letter-spacing:.03em;white-space:nowrap">AI 太费电</div>
      <div class="mono c-dim" style="font-size:24px;margin-left:auto;align-self:flex-start">POWER</div>
    </div>
    <div id="q_houses" style="display:flex;gap:14px;margin-top:24px"></div>
    <div class="c-sub" id="q_fact" style="font-size:33px;margin-top:18px;white-space:nowrap">1 座 AI 数据中心 ≈ <span class="c-ink w7">10 万户</span>家庭的用电量</div>
  </div>
  <div class="abs src" id="q_src" style="top:1350px">来源：IEA《Energy and AI》（2025）</div>
`, (t, r) => {
  const ex = P(t, 14.26, 0.18, E.in2);
  S(r, 1 - ex);
  const qs = $$('.q_c', r);
  qs.forEach((c, i) => {
    const ti = A.s4 + i * 0.105;
    const p = P(t, ti, 0.34, E.out5);
    S(c, clamp((t - ti) / 0.12), `translateY(${((1 - p) * 46).toFixed(2)}px) scale(${(i === 6 ? lerp(1.8, 1, p) : 1).toFixed(3)})`);
  });
  const pq = P(t, A.s4_yinwei - 0.05, 0.4, E.io);
  $('#q_t').style.transform = `translateY(${lerp(0, -8, pq).toFixed(2)}px) scale(${lerp(1, 0.6, pq).toFixed(4)})`;
  enter($('#q_card'), t, A.s4_yinwei + 0.02, { dy: 44, d: 0.45 });
  const pz = P(t, A.s4_ai - 0.05, 0.4, E.back);
  S($('#q_zap'), clamp((t - A.s4_ai + 0.05) / 0.1), `scale(${lerp(0.3, 1, pz).toFixed(3)}) rotate(${(Math.sin(t * 9) * 4 * clamp((t - A.s4_ai) / 0.3)).toFixed(2)}deg)`);
  enter($('#q_ai'), t, A.s4_ai, { dy: 0, dx: -30, d: 0.4 });
  const hs = $$('.q_h', r);
  hs.forEach((h, i) => {
    const ti = A.s4_feidian - 0.35 + i * 0.085;
    const p = P(t, ti, 0.28, E.back);
    h.style.color = t >= ti ? '#B8F23C' : 'rgba(255,255,255,.2)';
    h.style.transform = `scale(${(t >= ti ? lerp(0.6, 1, p) : 1).toFixed(3)})`;
  });
  enter($('#q_fact'), t, A.s4_feidian - 0.05, { dy: 12, d: 0.4 });
  S($('#q_src'), P(t, A.s4_feidian + 0.15, 0.4));
}, (root) => {
  const h = $('#q_houses', root);
  for (let i = 0; i < 10; i++) { const d = document.createElement('div'); d.className = 'q_h'; d.innerHTML = ic('house', 50, '', 2); h.appendChild(d); }
});
})();
