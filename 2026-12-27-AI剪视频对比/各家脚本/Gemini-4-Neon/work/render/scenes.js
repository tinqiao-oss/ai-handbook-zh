// Deterministic 1080x1920 30fps Tech Explainer Motion Graphics Engine
(function () {
  const FPS = 30;
  const W = 1080;
  const H = 1920;

  // ---------- Helpers & Easing ----------
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => clamp((v - a) / (b - a));
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const easeInOutCubic = (t) => {
    t = clamp(t);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };
  const easeOutQuart = (t) => 1 - Math.pow(1 - clamp(t), 4);
  const easeOutBack = (t) => {
    t = clamp(t);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  function hexToRgba(hex, a) {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${a})`;
  }

  function lerpColor(hexA, hexB, t) {
    t = clamp(t);
    const a = hexA.replace('#', '');
    const b = hexB.replace('#', '');
    const r = Math.round(lerp(parseInt(a.slice(0, 2), 16), parseInt(b.slice(0, 2), 16), t));
    const g = Math.round(lerp(parseInt(a.slice(2, 4), 16), parseInt(b.slice(2, 4), 16), t));
    const bl = Math.round(lerp(parseInt(a.slice(4, 6), 16), parseInt(b.slice(4, 6), 16), t));
    return `rgb(${r},${g},${bl})`;
  }

  // Deterministic pseudo-random stars
  const STARS = Array.from({ length: 110 }, (_, i) => {
    const s1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
    const s3 = Math.sin(i * 419.2 + 97.1) * 43758.5453;
    return {
      x: (s1 - Math.floor(s1)) * W,
      y: (s2 - Math.floor(s2)) * H,
      r: 0.7 + (s3 - Math.floor(s3)) * 1.8,
      phase: (s1 - Math.floor(s1)) * Math.PI * 2,
      speed: 0.8 + (s2 - Math.floor(s2)) * 2.0,
    };
  });

  // ---------- Chapters & Timeline Config ----------
  const CHAPTERS = [
    { start: 0.0,  end: 10.35, num: '01', title: '太空 AI 机房',   tel: 'NVIDIA × SPACEX · NVL72', accent: '#34D399', accent2: '#38BDF8' },
    { start: 10.35, end: 20.62, num: '02', title: '能源与轨道优势', tel: 'SSO · 1,361 W/m²',        accent: '#FBBF24', accent2: '#38BDF8' },
    { start: 20.62, end: 30.80, num: '03', title: '真空散热难题',   tel: 'VACUUM · 2.7 K (-270°C)', accent: '#FB923C', accent2: '#60A5FA' },
    { start: 30.80, end: 41.38, num: '04', title: '宇宙射线与容错', tel: 'SEU · ECC SELF-HEAL',     accent: '#C084FC', accent2: '#34D399' },
    { start: 41.38, end: 55.22, num: '05', title: '全球太空算力进度', tel: '2025.05 → 2027 LEO',    accent: '#38BDF8', accent2: '#F59E0B' },
    { start: 55.22, end: 61.10, num: '06', title: '头顶的算力未来', tel: 'ORBITAL AI · UPLINK',     accent: '#38BDF8', accent2: '#FBBF24' },
  ];

  // Layout Modes: A = Fullscreen Hero, B = Upper Theater + Lower Speaker Cinema, C = Full Diagram + Bottom-Left Floating Speaker
  const MODES = {
    A: { x: 0,  y: 0,    w: 1080, h: 1920, r: 0,  scrim: 1.0,  wide: 0.0, objY: 42 },
    B: { x: 48, y: 964,  w: 984,  h: 476,  r: 30, scrim: 0.10, wide: 1.0, objY: 48 },
    C: { x: 64, y: 1082, w: 286,  h: 344,  r: 26, scrim: 0.08, wide: 0.0, objY: 34 },
  };

  const LAYOUT_SEGMENTS = [
    { start: 0.00,  end: 3.18,  mode: 'A' },
    { start: 3.18,  end: 10.35, mode: 'B' },
    { start: 10.35, end: 13.05, mode: 'A' },
    { start: 13.05, end: 16.45, mode: 'C' },
    { start: 16.45, end: 22.98, mode: 'B' },
    { start: 22.98, end: 26.85, mode: 'C' },
    { start: 26.85, end: 33.80, mode: 'B' },
    { start: 33.80, end: 37.72, mode: 'C' },
    { start: 37.72, end: 45.05, mode: 'B' },
    { start: 45.05, end: 51.88, mode: 'C' },
    { start: 51.88, end: 57.32, mode: 'B' },
    { start: 57.32, end: 61.10, mode: 'A' },
  ];

  function getSpeakerLayout(t) {
    const TRANS = 0.36;
    let idx = LAYOUT_SEGMENTS.findIndex((s) => t >= s.start && t < s.end);
    if (idx < 0) idx = LAYOUT_SEGMENTS.length - 1;
    const cur = LAYOUT_SEGMENTS[idx];
    const mCur = MODES[cur.mode];
    if (idx > 0 && t - cur.start < TRANS) {
      const mPrev = MODES[LAYOUT_SEGMENTS[idx - 1].mode];
      const p = easeInOutCubic((t - cur.start) / TRANS);
      return {
        x: lerp(mPrev.x, mCur.x, p),
        y: lerp(mPrev.y, mCur.y, p),
        w: lerp(mPrev.w, mCur.w, p),
        h: lerp(mPrev.h, mCur.h, p),
        r: lerp(mPrev.r, mCur.r, p),
        scrim: lerp(mPrev.scrim, mCur.scrim, p),
        wide: lerp(mPrev.wide, mCur.wide, p),
        objY: lerp(mPrev.objY, mCur.objY, p),
      };
    }
    return mCur;
  }

  // ---------- Verified Proofread Subtitles ----------
  const SUBTITLES = [
    { start: 0.08,  end: 1.18,  text: '英伟达和 SpaceX', hi: ['英伟达', 'SpaceX'] },
    { start: 1.18,  end: 3.16,  text: '要一起把 AI 机房送上太空', hi: ['AI 机房', '太空'] },
    { start: 3.28,  end: 4.72,  text: '两家一起设计了一台', hi: ['设计'] },
    { start: 4.72,  end: 6.26,  text: '能上天的 AI 服务器', hi: ['AI 服务器'] },
    { start: 6.32,  end: 8.20,  text: '里面装着 72 颗 GPU', hi: ['72 颗 GPU'] },
    { start: 8.22,  end: 10.24, text: '体积只有地面版的三分之一', hi: ['三分之一'] },
    { start: 10.38, end: 11.44, text: '为什么要上天？', hi: ['上天'] },
    { start: 11.44, end: 13.04, text: '因为 AI 太费电了', hi: ['太费电了'] },
    { start: 13.08, end: 14.32, text: '在合适的轨道上', hi: ['合适的轨道'] },
    { start: 14.34, end: 16.40, text: '太阳几乎全天都照得到', hi: ['全天都照得到'] },
    { start: 16.44, end: 17.90, text: '同样的一块太阳能板', hi: ['太阳能板'] },
    { start: 17.94, end: 20.52, text: '发电量最高能到地面的 8 倍', hi: ['8 倍'] },
    { start: 20.66, end: 21.64, text: '太空那么冷', hi: ['那么冷'] },
    { start: 21.64, end: 22.94, text: '它最怕的居然是热', hi: ['居然是热'] },
    { start: 22.98, end: 24.60, text: '因为太空里面没有空气', hi: ['没有空气'] },
    { start: 24.62, end: 26.84, text: '风扇你转得再快也没有用', hi: ['再快也没有用'] },
    { start: 26.86, end: 28.90, text: '热量只能靠大块的散热板', hi: ['大块的散热板'] },
    { start: 28.92, end: 30.62, text: '一点一点地辐射出去', hi: ['辐射出去'] },
    { start: 30.82, end: 32.12, text: '它还怕宇宙射线', hi: ['宇宙射线'] },
    { start: 32.14, end: 33.80, text: '一颗高能粒子打进芯片', hi: ['高能粒子'] },
    { start: 33.82, end: 35.62, text: '就有可能把 0 变成 1', hi: ['0 变成 1'] },
    { start: 35.66, end: 37.68, text: '算出来的结果也就错了', hi: ['也就错了'] },
    { start: 37.70, end: 40.24, text: '所以它必须要能发现自己的错误', hi: ['发现自己的错误'] },
    { start: 40.26, end: 41.36, text: '然后自己恢复', hi: ['自己恢复'] },
    { start: 41.38, end: 42.82, text: '按照马斯克的说法', hi: ['马斯克'] },
    { start: 42.84, end: 45.04, text: '它最早是 2027 年发射', hi: ['2027 年发射'] },
    { start: 45.06, end: 46.36, text: '我国当然也在做', hi: ['我国'] },
    { start: 46.38, end: 48.38, text: '之江实验室的三体计算星座', hi: ['三体计算星座'] },
    { start: 48.40, end: 49.70, text: '2025 年 5 月', hi: ['2025 年 5 月'] },
    { start: 49.72, end: 51.88, text: '就已经把 12 颗计算卫星送上了天', hi: ['12 颗计算卫星'] },
    { start: 51.90, end: 53.10, text: '已经在轨道上', hi: ['轨道上'] },
    { start: 53.12, end: 55.22, text: '跑起了 10 个 AI 模型和应用', hi: ['10 个 AI 模型和应用'] },
    { start: 55.24, end: 56.16, text: '再过几年', hi: ['再过几年'] },
    { start: 56.18, end: 57.34, text: '你问 AI 的一句话', hi: ['问 AI 的一句话'] },
    { start: 57.36, end: 58.86, text: '就有可能是头顶上的', hi: ['头顶上'] },
    { start: 58.88, end: 60.45, text: '一颗卫星在回答', hi: ['一颗卫星在回答'] },
  ];

  // ---------- Asset Preloading ----------
  const ASSET_PATHS = {
    earth_horizon: '../assets/clean/earth_horizon.jpg',
    earth_day: '../assets/clean/earth_day.jpg',
    earth_twilight: '../assets/clean/earth_twilight.jpg',
    iss_solar: '../assets/clean/iss_solar.jpg',
    iss_radiator: '../assets/clean/iss_radiator.jpg',
    falcon9_launch: '../assets/clean/falcon9_launch.jpg',
    earth_globe: '../assets/clean/earth_globe.jpg',
    earth_night: '../assets/clean/earth_night.jpg',
    stars_bg: '../assets/clean/stars_bg.jpg',
    sat_deploy: '../assets/clean/sat_deploy.jpg',
  };
  const ASSETS = {};

  function loadImage(src) {
    return new Promise((resolve) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = src;
    });
  }

  // ---------- Canvas Drawing Primitives ----------
  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawGlassCard(ctx, x, y, w, h, r = 28, accent = '#38BDF8', alpha = 0.84) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, r);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, `rgba(14, 22, 40, ${alpha})`);
    g.addColorStop(1, `rgba(8, 13, 26, ${Math.min(0.95, alpha + 0.08)})`);
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Subtle top accent sheen
    const sheen = ctx.createRadialGradient(x + w * 0.5, y, 10, x + w * 0.5, y, w * 0.65);
    sheen.addColorStop(0, hexToRgba(accent, 0.14));
    sheen.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sheen;
    ctx.fill();

    // Crisp specular border
    ctx.lineWidth = 1.5;
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, 'rgba(255,255,255,0.22)');
    bg.addColorStop(0.25, hexToRgba(accent, 0.28));
    bg.addColorStop(1, 'rgba(148,163,184,0.12)');
    ctx.strokeStyle = bg;
    ctx.stroke();
    ctx.restore();
  }

  function drawImageCover(ctx, img, x, y, w, h, r = 0, zoom = 1.0, panX = 0, panY = 0) {
    if (!img) return;
    ctx.save();
    if (r > 0) {
      roundRectPath(ctx, x, y, w, h, r);
      ctx.clip();
    } else {
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
    }
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(w / iw, h / ih) * zoom;
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = x + (w - dw) / 2 + panX;
    const dy = y + (h - dh) / 2 + panY;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  }

  function drawPill(ctx, cx, cy, text, accent = '#38BDF8', fontSize = 22, mono = false) {
    ctx.save();
    ctx.font = `700 ${fontSize}px ${mono ? 'JetBrainsMono, NotoSansSC' : 'Inter, NotoSansSC'}`;
    const tw = ctx.measureText(text).width;
    const pw = tw + 36;
    const ph = fontSize + 18;
    const x = cx - pw / 2;
    const y = cy - ph / 2;
    roundRectPath(ctx, x, y, pw, ph, ph / 2);
    ctx.fillStyle = hexToRgba(accent, 0.16);
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = hexToRgba(accent, 0.55);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 1);
    ctx.restore();
  }

  function drawSourceTag(ctx, x, y, text, align = 'right') {
    ctx.save();
    ctx.font = '500 17px JetBrainsMono, NotoSansSC';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
    ctx.textAlign = align;
    ctx.textBaseline = 'bottom';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // ---------- Background Canvas ----------
  function drawBackground(ctx, t, chapter) {
    ctx.clearRect(0, 0, W, H);
    // Deep space base gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#050914');
    bg.addColorStop(0.5, '#091224');
    bg.addColorStop(1, '#04070F');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle ambient chapter glow orb
    const gx = W * (0.5 + 0.18 * Math.sin(t * 0.25));
    const gy = H * (0.28 + 0.05 * Math.cos(t * 0.2));
    const orb = ctx.createRadialGradient(gx, gy, 30, gx, gy, 720);
    orb.addColorStop(0, hexToRgba(chapter.accent, 0.18));
    orb.addColorStop(0.5, hexToRgba(chapter.accent2, 0.06));
    orb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, W, H);

    // Precision engineering dot/line grid
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 185, 255, 0.045)';
    ctx.lineWidth = 1;
    const grid = 48;
    const offY = (t * 6) % grid;
    for (let x = 0; x <= W; x += grid) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = offY; y <= H; y += grid) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();

    // Subtle twinkling stars
    ctx.save();
    for (const s of STARS) {
      const a = 0.15 + 0.35 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
      ctx.fillStyle = `rgba(226, 232, 240, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, (s.y + t * 2) % H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- SCENE 1 (0.00 - 3.18): Mode A Hero Floating Kinetic Title ----------
  function drawScene1HeroFG(ctx, t) {
    const enter = easeOutQuart(invLerp(-0.15, 0.22, t));
    const exit = 1 - easeInOutCubic(invLerp(2.90, 3.18, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = a;
    const yOff = (1 - enter) * -14;
    ctx.translate(0, yOff);

    // Sleek floating dark-glass title block ABOVE speaker's hair (y=152..406)
    const bx = 56, by = 154, bw = 968, bh = 248;
    drawGlassCard(ctx, bx, by, bw, bh, 28, '#34D399', 0.78);

    // Subtle NASA earth horizon accent strip along bottom edge of card
    ctx.save();
    roundRectPath(ctx, bx, by, bw, bh, 28);
    ctx.clip();
    ctx.globalAlpha = a * 0.34;
    drawImageCover(ctx, ASSETS.earth_horizon, bx, by, bw, bh, 0, 1.06 + t * 0.015, 0, 30);
    const sc = ctx.createLinearGradient(bx, by, bx, by + bh);
    sc.addColorStop(0, 'rgba(6,11,22,0.72)');
    sc.addColorStop(1, 'rgba(6,11,22,0.52)');
    ctx.fillStyle = sc;
    ctx.fillRect(bx, by, bw, bh);
    ctx.restore();

    // Brand collaboration pill: NVIDIA × SpaceX (already crisp on Frame 0 for Douyin cover!)
    const p1 = easeOutBack(invLerp(-0.10, 0.25, t));
    ctx.save();
    ctx.translate(W / 2, by + 62);
    ctx.scale(lerp(0.94, 1, p1), lerp(0.94, 1, p1));
    roundRectPath(ctx, -205, -24, 410, 48, 24);
    ctx.fillStyle = 'rgba(10, 18, 34, 0.85)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.stroke();

    // Green Nvidia dot + Cyan SpaceX dot
    ctx.fillStyle = '#76B900';
    ctx.beginPath(); ctx.arc(-168, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath(); ctx.arc(168, 0, 7, 0, Math.PI * 2); ctx.fill();

    ctx.font = '800 25px Inter, NotoSansSC';
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NVIDIA  ×  SpaceX', 0, 1);
    ctx.restore();

    // Main bold kinetic headline (immediately legible on Frame 0!)
    const p2 = easeOutCubic(invLerp(-0.18, 0.28, t));
    ctx.save();
    ctx.globalAlpha = a * p2;
    ctx.font = '900 66px NotoSansSC, Inter';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tg = ctx.createLinearGradient(bx + 120, by + 130, bx + bw - 120, by + 185);
    tg.addColorStop(0, '#FFFFFF');
    tg.addColorStop(0.55, '#E2F2FF');
    tg.addColorStop(1, '#6EE7B7');
    ctx.fillStyle = tg;
    ctx.shadowColor = 'rgba(56, 189, 248, 0.32)';
    ctx.shadowBlur = 22;
    ctx.fillText('把 AI 机房送上太空', W / 2, by + 148);
    ctx.shadowBlur = 0;

    // Animated luminous underline sweep
    const lineW = 460 * easeOutQuart(invLerp(0.0, 0.95, t));
    const lg = ctx.createLinearGradient(W / 2 - lineW / 2, 0, W / 2 + lineW / 2, 0);
    lg.addColorStop(0, 'rgba(52,211,153,0)');
    lg.addColorStop(0.5, '#34D399');
    lg.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(W / 2 - lineW / 2, by + 198, lineW, 4);

    ctx.font = '600 21px JetBrainsMono, NotoSansSC';
    ctx.fillStyle = 'rgba(203, 213, 225, 0.88)';
    ctx.fillText('ORBITAL DATA CENTER · 太空算力时代', W / 2, by + 223);
    ctx.restore();
    ctx.restore();
  }

  // ---------- SCENE 2 & 3 (3.18 - 10.35): Orbital Server Blueprint -> 72 GPUs -> 1/3 Volume ----------
  function drawScene2And3(ctx, t) {
    const enter = easeOutQuart(invLerp(3.18, 3.68, t));
    const exit = 1 - easeInOutCubic(invLerp(10.05, 10.35, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 790;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#34D399', 0.88);

    // Subtle NASA earth horizon background inside theater
    ctx.save();
    roundRectPath(ctx, sx, sy, sw, sh, 30);
    ctx.clip();
    ctx.globalAlpha = a * 0.24;
    drawImageCover(ctx, ASSETS.earth_horizon, sx, sy, sw, sh, 0, 1.08 + (t - 3.18) * 0.012, 0, 100);
    const fade = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    fade.addColorStop(0, 'rgba(7,12,24,0.88)');
    fade.addColorStop(0.55, 'rgba(7,12,24,0.68)');
    fade.addColorStop(1, 'rgba(7,12,24,0.92)');
    ctx.fillStyle = fade;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.restore();

    // Sub-phase A: 3.18 - 6.35 -> Space AI Server Blueprint Reveal
    if (t < 6.45) {
      const pFade = t < 6.15 ? 1 : 1 - invLerp(6.15, 6.45, t);
      const pBuild = easeOutCubic(invLerp(3.30, 4.60, t));
      ctx.save();
      ctx.globalAlpha = a * pFade;

      drawPill(ctx, W / 2, sy + 56, 'SPACE-QUALIFIED AI SERVER · 太空版 AI 服务器', '#34D399', 21, true);

      // Isometric / architectural front chassis of Kyber Galaxy / NVL72 orbital server
      const cx = W / 2, cy = sy + 370;
      const cw = 520, ch = 360;

      // Ambient orbital halo behind chassis
      const glow = ctx.createRadialGradient(cx, cy, 40, cx, cy, 320);
      glow.addColorStop(0, 'rgba(52, 211, 153, 0.22)');
      glow.addColorStop(0.6, 'rgba(56, 189, 248, 0.08)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(cx, cy, 320, 0, Math.PI * 2); ctx.fill();

      // Chassis body with subtle floating hover
      const hoverY = Math.sin((t - 3.2) * 2.4) * 6;
      ctx.save();
      ctx.translate(cx, cy + hoverY);
      ctx.scale(lerp(0.86, 1.0, pBuild), lerp(0.86, 1.0, pBuild));

      // Solar / structural wing tabs on sides
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 2;
      const wingExt = 155 * easeOutCubic(invLerp(3.8, 4.9, t));
      if (wingExt > 4) {
        // Left & right radiator/mounting trusses
        for (const dir of [-1, 1]) {
          ctx.fillStyle = 'rgba(15, 28, 48, 0.85)';
          roundRectPath(ctx, dir === -1 ? -cw / 2 - wingExt : cw / 2, -110, wingExt, 220, 10);
          ctx.fill();
          ctx.stroke();
          // Grid lines on wings
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.lineWidth = 1;
          for (let k = 1; k < 4; k++) {
            const lx = dir === -1 ? -cw / 2 - wingExt * (k / 4) : cw / 2 + wingExt * (k / 4);
            ctx.beginPath(); ctx.moveTo(lx, -106); ctx.lineTo(lx, 106); ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.lineWidth = 2;
        }
      }

      // Main outer armored metallic chassis
      roundRectPath(ctx, -cw / 2, -ch / 2, cw, ch, 22);
      const mg = ctx.createLinearGradient(-cw / 2, -ch / 2, cw / 2, ch / 2);
      mg.addColorStop(0, '#1E293B');
      mg.addColorStop(0.5, '#0F172A');
      mg.addColorStop(1, '#1A2438');
      ctx.fillStyle = mg;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#34D399';
      ctx.stroke();

      // 8 modular compute trays inside chassis
      const trayRows = 6;
      const padX = 28, padY = 26;
      const trayH = (ch - padY * 2 - (trayRows - 1) * 10) / trayRows;
      for (let r = 0; r < trayRows; r++) {
        const rp = easeOutCubic(invLerp(3.6 + r * 0.12, 4.1 + r * 0.12, t));
        const ty = -ch / 2 + padY + r * (trayH + 10);
        ctx.save();
        ctx.globalAlpha = rp;
        roundRectPath(ctx, -cw / 2 + padX, ty, cw - padX * 2, trayH, 8);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Status LEDs & NVLink spine bars
        for (let b = 0; b < 12; b++) {
          const bx = -cw / 2 + padX + 18 + b * 36;
          const pulse = 0.55 + 0.45 * Math.sin(t * 5 + r * 0.9 + b * 0.4);
          ctx.fillStyle = b % 3 === 0 ? `rgba(56,189,248,${pulse})` : `rgba(52,211,153,${pulse})`;
          ctx.fillRect(bx, ty + 11, 22, trayH - 22);
        }
        ctx.restore();
      }

      // Vertical Blueprint Scanline sweep
      const scanP = ((t - 3.2) * 0.7) % 1;
      const scanY = -ch / 2 + scanP * ch;
      const sg = ctx.createLinearGradient(0, scanY - 26, 0, scanY + 26);
      sg.addColorStop(0, 'rgba(52,211,153,0)');
      sg.addColorStop(0.5, 'rgba(52,211,153,0.45)');
      sg.addColorStop(1, 'rgba(52,211,153,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(-cw / 2, scanY - 26, cw, 52);

      ctx.restore();

      // Bottom verified caption card inside theater
      ctx.font = '800 38px Inter, NotoSansSC';
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.fillText('NVIDIA Kyber Galaxy · 轨道 AI 节点', W / 2, sy + 645);

      ctx.font = '500 23px Inter, NotoSansSC';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.95)';
      ctx.fillText('基于 Vera Rubin NVL72 架构 · 与 SpaceX 联合为低轨航天定制', W / 2, sy + 695);
      drawSourceTag(ctx, sx + sw - 26, sy + sh - 18, '资料来源：NVIDIA GTC DC (2026.12) / NASA Earth Horizon');
      ctx.restore();
    }

    // Sub-phase B: 6.32 - 8.18 -> 72 GPUs Array Matrix Counter! (clean non-overlapping handoff)
    if (t >= 6.26 && t < 8.20) {
      const pIn = easeOutCubic(invLerp(6.26, 6.52, t));
      const pOut = t < 8.00 ? 1 : 1 - invLerp(8.00, 8.20, t);
      ctx.save();
      ctx.globalAlpha = a * pIn * pOut;

      drawPill(ctx, W / 2, sy + 56, 'COMPUTE DENSITY · 单机满配算力', '#76B900', 21, true);

      // Giant live ticking counter: 00 -> 72 GPUs
      const countP = easeOutQuart(invLerp(6.45, 7.65, t));
      const countVal = Math.round(countP * 72);

      ctx.font = '900 132px Inter, NotoSansSC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#4ADE80';
      ctx.shadowColor = 'rgba(74, 222, 128, 0.45)';
      ctx.shadowBlur = 28;
      ctx.fillText(String(countVal).padStart(2, '0'), W / 2 - 115, sy + 185);
      ctx.shadowBlur = 0;

      ctx.font = '800 44px Inter, NotoSansSC';
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.fillText('颗 GPU', W / 2 + 5, sy + 168);
      ctx.font = '600 22px JetBrainsMono, NotoSansSC';
      ctx.fillStyle = '#38BDF8';
      ctx.fillText('NVLINK FULL INTERCONNECT', W / 2 + 5, sy + 216);

      // 12 x 6 = 72 GPU die grid cascading online!
      const cols = 12, rows = 6;
      const cellW = 64, cellH = 54, gap = 10;
      const gridW = cols * cellW + (cols - 1) * gap;
      const gx0 = W / 2 - gridW / 2;
      const gy0 = sy + 286;

      for (let idx = 0; idx < 72; idx++) {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const lit = idx < countVal;
        const x = gx0 + c * (cellW + gap);
        const y = gy0 + r * (cellH + gap);

        roundRectPath(ctx, x, y, cellW, cellH, 9);
        if (lit) {
          const pulse = 0.8 + 0.2 * Math.sin(t * 8 + idx * 0.35);
          ctx.fillStyle = `rgba(52, 211, 153, ${0.22 * pulse})`;
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#4ADE80';
          ctx.stroke();
          // Inner silicon die square
          roundRectPath(ctx, x + 14, y + 12, cellW - 28, cellH - 24, 4);
          ctx.fillStyle = `rgba(110, 231, 183, ${0.85 * pulse})`;
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
          ctx.stroke();
        }
      }

      ctx.font = '600 24px NotoSansSC';
      ctx.fillStyle = 'rgba(203, 213, 225, 0.92)';
      ctx.textAlign = 'center';
      ctx.fillText('12 × 6 阵列 · 完整地面超算级算力塞入航天载荷', W / 2, sy + 725);
      ctx.restore();
    }

    // Sub-phase C: 8.20 - 10.35 -> 1/3 Volume Compression Comparison! (starts cleanly after Sub-phase B exits)
    if (t >= 8.20) {
      const pIn = easeOutCubic(invLerp(8.20, 8.48, t));
      const pShrink = easeOutBack(invLerp(8.50, 9.40, t));
      ctx.save();
      ctx.globalAlpha = a * pIn;

      drawPill(ctx, W / 2, sy + 56, 'FOOTPRINT COMPRESSION · 极致体积压缩', '#38BDF8', 21, true);

      // Left: Terrestrial Rack (3 stacked full blocks = 100%)
      const lx = sx + 128, baseY = sy + 662;
      const rackW = 246, unitH = 132, unitGap = 13;

      ctx.font = '700 26px NotoSansSC';
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'center';
      ctx.fillText('地面版机柜', lx + rackW / 2, sy + 132);
      ctx.font = '600 20px JetBrainsMono';
      ctx.fillStyle = 'rgba(148,163,184,0.78)';
      ctx.fillText('100% VOLUME', lx + rackW / 2, sy + 166);

      for (let u = 0; u < 3; u++) {
        const uy = baseY - (u + 1) * unitH - u * unitGap;
        roundRectPath(ctx, lx, uy, rackW, unitH, 14);
        ctx.fillStyle = 'rgba(51, 65, 85, 0.45)';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.stroke();
        // Horizontal server blades
        for (let l = 0; l < 4; l++) {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
          ctx.fillRect(lx + 20, uy + 20 + l * 25, rackW - 40, 11);
        }
      }

      // Center animated arrow & chevron between columns
      const rx = sx + sw - 128 - rackW;
      const midY = sy + 448;
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -(t * 36);
      ctx.beginPath();
      ctx.moveTo(lx + rackW + 32, midY);
      ctx.lineTo(rx - 40, midY);
      ctx.stroke();
      ctx.setLineDash([]);
      // Arrowhead
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(rx - 28, midY);
      ctx.lineTo(rx - 46, midY - 12);
      ctx.lineTo(rx - 46, midY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Right: Space-qualified Orbital Server compressing down to 1/3 height!
      const fullH = unitH * 3 + unitGap * 2;
      const targetH = unitH;
      const curH = lerp(fullH, targetH, clamp(pShrink));
      const ry = baseY - curH;

      // Dashed ghost outline of original terrestrial height
      ctx.save();
      ctx.setLineDash([8, 8]);
      roundRectPath(ctx, rx, baseY - fullH, rackW, fullH, 14);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Downward compression arrows inside upper ghost area
      const arrowY = baseY - fullH + 46 + Math.sin(t * 7) * 8;
      ctx.fillStyle = '#38BDF8';
      ctx.font = '700 40px Inter';
      ctx.textAlign = 'center';
      ctx.fillText('↓', rx + rackW / 2, arrowY + 34);
      ctx.fillText('↓', rx + rackW / 2, arrowY + 96);

      // Compact glowing orbital block
      roundRectPath(ctx, rx, ry, rackW, curH, 16);
      const cg = ctx.createLinearGradient(rx, ry, rx + rackW, ry + curH);
      cg.addColorStop(0, 'rgba(52, 211, 153, 0.36)');
      cg.addColorStop(1, 'rgba(56, 189, 248, 0.28)');
      ctx.fillStyle = cg;
      ctx.shadowColor = 'rgba(52, 211, 153, 0.45)';
      ctx.shadowBlur = 26;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#34D399';
      ctx.stroke();

      ctx.font = '900 54px Inter';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1 / 3', rx + rackW / 2, ry + curH / 2 - 14);
      ctx.font = '700 21px NotoSansSC';
      ctx.fillStyle = '#6EE7B7';
      ctx.fillText('太空版体积', rx + rackW / 2, ry + curH / 2 + 30);

      ctx.font = '700 26px NotoSansSC';
      ctx.fillStyle = '#4ADE80';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('太空定制版', rx + rackW / 2, sy + 132);
      ctx.font = '600 20px JetBrainsMono';
      ctx.fillStyle = '#6EE7B7';
      ctx.fillText('33% SIZE · ~0.5 TON', rx + rackW / 2, sy + 166);

      // Bottom summary
      ctx.font = '700 26px NotoSansSC';
      ctx.fillStyle = '#E2E8F0';
      ctx.textAlign = 'center';
      ctx.fillText('同等级 72 GPU 算力 · 体积压缩至地面版 1/3', W / 2, sy + 728);
      drawSourceTag(ctx, sx + sw - 26, sy + sh - 18, '资料来源：NVIDIA Kyber Galaxy 官方参数');
      ctx.restore();
    }

    ctx.restore();
  }

  // ---------- SCENE 4 (10.35 - 13.05): Mode A Hero Power Overload HUD ----------
  function drawScene4PowerFG(ctx, t) {
    const enter = easeOutQuart(invLerp(10.35, 10.75, t));
    const exit = 1 - easeInOutCubic(invLerp(12.78, 13.05, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = a;
    const bx = 56, by = 154, bw = 968, bh = 244;
    drawGlassCard(ctx, bx, by, bw, bh, 28, '#FBBF24', 0.82);

    // Chapter tag + bold question -> answer
    const isAnswer = t >= 11.40;
    const ansP = easeOutBack(invLerp(11.40, 11.90, t));

    drawPill(ctx, W / 2, by + 50, 'WHY ORBIT? · 为什么要上天', '#FBBF24', 20, true);

    if (!isAnswer) {
      ctx.font = '900 62px NotoSansSC';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('为什么要把机房搬上太空？', W / 2, by + 148);
    } else {
      ctx.save();
      ctx.translate(W / 2, by + 132);
      ctx.scale(lerp(0.86, 1.0, ansP), lerp(0.86, 1.0, ansP));
      ctx.font = '900 64px NotoSansSC';
      ctx.fillStyle = '#FBBF24';
      ctx.shadowColor = 'rgba(245, 158, 11, 0.45)';
      ctx.shadowBlur = 24;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡ 因为 AI 太费电了', 0, 0);
      ctx.restore();

      // Animated surging power load meter bar
      const barX = bx + 84, barY = by + 188, barW = bw - 168, barH = 22;
      roundRectPath(ctx, barX, barY, barW, barH, 11);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
      ctx.fill();
      const fillP = easeOutCubic(invLerp(11.45, 12.60, t));
      const pulse = 0.92 + 0.08 * Math.sin(t * 22);
      roundRectPath(ctx, barX, barY, barW * fillP * pulse, barH, 11);
      const pg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      pg.addColorStop(0, '#FBBF24');
      pg.addColorStop(0.65, '#F97316');
      pg.addColorStop(1, '#EF4444');
      ctx.fillStyle = pg;
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- SCENE 5 (13.05 - 16.45): Mode C Full-Stage Dawn-Dusk Sun-Synchronous Orbit ----------
  function drawScene5Orbit(ctx, t) {
    const enter = easeOutQuart(invLerp(13.05, 13.50, t));
    const exit = 1 - easeInOutCubic(invLerp(16.15, 16.45, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 1292;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#FBBF24', 0.88);

    drawPill(ctx, W / 2, sy + 56, 'DAWN-DUSK SSO · 晨昏太阳同步轨道', '#FBBF24', 21, true);

    // Sun glow on left edge of diagram
    const sunX = sx + 70, earthX = sx + 565, earthY = sy + 490;
    const sunGlow = ctx.createRadialGradient(sunX, earthY, 20, sunX, earthY, 340);
    sunGlow.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
    sunGlow.addColorStop(0.25, 'rgba(245, 158, 11, 0.42)');
    sunGlow.addColorStop(0.7, 'rgba(245, 158, 11, 0.06)');
    sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath(); ctx.arc(sunX, earthY, 340, 0, Math.PI * 2); ctx.fill();

    // Crisp sun half-disc
    ctx.save();
    roundRectPath(ctx, sx, sy, sw, sh, 30);
    ctx.clip();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath(); ctx.arc(sx - 30, earthY, 110, 0, Math.PI * 2); ctx.fill();

    // Animated golden parallel solar rays streaming from left to Earth
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
    ctx.lineWidth = 2.5;
    for (let i = -4; i <= 4; i++) {
      const ry = earthY + i * 68;
      ctx.setLineDash([28, 22]);
      ctx.lineDashOffset = -(t * 110 + i * 15);
      ctx.beginPath();
      ctx.moveTo(sx + 95, ry);
      ctx.lineTo(earthX - 205, ry);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // Earth shadow cone extending to the right
    ctx.save();
    roundRectPath(ctx, sx, sy, sw, sh, 30);
    ctx.clip();
    const shg = ctx.createLinearGradient(earthX, earthY, sx + sw, earthY);
    shg.addColorStop(0, 'rgba(2, 6, 18, 0.78)');
    shg.addColorStop(1, 'rgba(2, 6, 18, 0.15)');
    ctx.fillStyle = shg;
    ctx.fillRect(earthX, earthY - 195, sw, 390);
    ctx.restore();

    // Earth Globe (Clipped NASA Blue Marble + Day/Night Terminator Lighting!)
    const R = 195;
    ctx.save();
    ctx.beginPath();
    ctx.arc(earthX, earthY, R, 0, Math.PI * 2);
    ctx.clip();
    drawImageCover(ctx, ASSETS.earth_globe, earthX - R - 18, earthY - R - 18, (R + 18) * 2, (R + 18) * 2, 0, 1.12);
    // Night-side terminator shading on right half
    const term = ctx.createLinearGradient(earthX - R * 0.25, earthY, earthX + R * 0.85, earthY);
    term.addColorStop(0, 'rgba(253, 224, 71, 0.12)');
    term.addColorStop(0.35, 'rgba(5, 10, 24, 0.15)');
    term.addColorStop(0.55, 'rgba(5, 10, 24, 0.82)');
    term.addColorStop(1, 'rgba(2, 6, 18, 0.94)');
    ctx.fillStyle = term;
    ctx.fillRect(earthX - R, earthY - R, R * 2, R * 2);
    ctx.restore();

    // Blue atmospheric rim on sunlit side of Earth
    ctx.save();
    ctx.beginPath();
    ctx.arc(earthX, earthY, R + 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.restore();

    // Labels for Day side & Night side with clean dark backing pills for contrast over Earth clouds
    roundRectPath(ctx, earthX - 150, earthY - 14, 102, 36, 18);
    ctx.fillStyle = 'rgba(5, 9, 18, 0.72)'; ctx.fill();
    roundRectPath(ctx, earthX + 38, earthY - 14, 134, 36, 18);
    ctx.fillStyle = 'rgba(5, 9, 18, 0.72)'; ctx.fill();
    ctx.font = '700 21px NotoSansSC';
    ctx.fillStyle = '#FDE047';
    ctx.textAlign = 'center';
    ctx.fillText('向阳面', earthX - 99, earthY + 11);
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('地球阴影区', earthX + 105, earthY + 11);

    // Dawn-Dusk Terminator Orbit Ring (vertical ellipse riding the day/night line -> ALWAYS in sunlight!)
    const orbRx = 92, orbRy = 315;
    ctx.save();
    ctx.translate(earthX - 8, earthY);
    ctx.rotate(-0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, orbRx, orbRy, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.shadowColor = '#FBBF24';
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Orbiting AI Satellite riding the sunlit ring
    const ang = (t - 13.05) * 1.45 - Math.PI / 2;
    const satX = Math.cos(ang) * orbRx;
    const satY = Math.sin(ang) * orbRy;

    // Trail behind satellite
    for (let k = 1; k <= 10; k++) {
      const a2 = ang - k * 0.08;
      ctx.fillStyle = `rgba(251, 191, 36, ${(1 - k / 11) * 0.55})`;
      ctx.beginPath();
      ctx.arc(Math.cos(a2) * orbRx, Math.sin(a2) * orbRy, 6 - k * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vector Satellite with golden solar wings
    ctx.save();
    ctx.translate(satX, satY);
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-48, -10, 34, 20);
    ctx.strokeRect(-48, -10, 34, 20);
    ctx.fillRect(14, -10, 34, 20);
    ctx.strokeRect(14, -10, 34, 20);
    ctx.fillStyle = '#F8FAFC';
    roundRectPath(ctx, -12, -14, 24, 28, 5);
    ctx.fill();
    ctx.fillStyle = '#34D399';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore();

    // Right-side lower stat cards (beside bottom-left Speaker Window at x=64..350, y=1082..1426!)
    const cardX = 376, cardY = 1082, cardW = 630, cardH = 344;
    drawGlassCard(ctx, cardX, cardY, cardW, cardH, 24, '#FBBF24', 0.72);

    ctx.font = '800 32px NotoSansSC';
    ctx.fillStyle = '#FEF08A';
    ctx.textAlign = 'left';
    ctx.fillText('沿着晨昏线飞行', cardX + 34, cardY + 68);

    ctx.font = '600 24px NotoSansSC';
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText('• 避开地球阴影，几乎 24 小时持续受光', cardX + 34, cardY + 124);
    ctx.fillText('• 无云层、无大气衰减，光照恒定稳定', cardX + 34, cardY + 170);

    // Verified NASA solar constant badge
    roundRectPath(ctx, cardX + 34, cardY + 206, 560, 88, 16);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '800 36px Inter';
    ctx.fillStyle = '#FBBF24';
    ctx.fillText('1,361 W/m²', cardX + 58, cardY + 258);
    ctx.font = '600 21px NotoSansSC';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText('太空太阳常数 · 全年日照 >95%', cardX + 270, cardY + 256);

    drawSourceTag(ctx, cardX + cardW - 22, cardY + cardH - 14, '数据来源：NASA SORCE/TIM 太阳常数');
    ctx.restore();
  }

  // ---------- SCENE 6 (16.45 - 20.62): Mode B 8x Solar Power Chart + NASA ISS Solar Photo ----------
  function drawScene6Solar8x(ctx, t) {
    const enter = easeOutQuart(invLerp(16.45, 16.90, t));
    const exit = 1 - easeInOutCubic(invLerp(20.32, 20.62, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 790;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#FBBF24', 0.90);

    drawPill(ctx, W / 2, sy + 56, 'SOLAR YIELD COMPARISON · 发电效率对比', '#FBBF24', 21, true);

    // Left panel: Bar Chart 1x vs 8x
    const chartX = sx + 48, chartY = sy + 120, chartW = 470, chartH = 590;
    roundRectPath(ctx, chartX, chartY, chartW, chartH, 22);
    ctx.fillStyle = 'rgba(10, 17, 32, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const baseLine = chartY + 478;
    // Grid lines
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    for (let k = 0; k <= 4; k++) {
      const gy = baseLine - k * 90;
      ctx.beginPath(); ctx.moveTo(chartX + 36, gy); ctx.lineTo(chartX + chartW - 36, gy); ctx.stroke();
    }

    // Earth 1x Bar
    const pEarth = easeOutCubic(invLerp(16.80, 17.60, t));
    const hEarth = 48 * pEarth;
    const ex = chartX + 76, bw = 128;
    roundRectPath(ctx, ex, baseLine - hEarth, bw, hEarth, 12);
    ctx.fillStyle = '#475569';
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '800 34px Inter';
    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'center';
    ctx.fillText('1×', ex + bw / 2, baseLine - hEarth - 18);
    ctx.font = '700 24px NotoSansSC';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText('地面太阳能板', ex + bw / 2, baseLine + 38);
    ctx.font = '500 18px NotoSansSC';
    ctx.fillStyle = '#64748B';
    ctx.fillText('昼夜 · 云层遮挡', ex + bw / 2, baseLine + 68);

    // Space 8x Bar soaring up!
    const pSpace = easeOutQuart(invLerp(17.95, 19.35, t));
    const hSpace = 384 * pSpace;
    const ox = chartX + 266;
    roundRectPath(ctx, ox, baseLine - hSpace, bw, hSpace, 14);
    const sg = ctx.createLinearGradient(ox, baseLine - hSpace, ox, baseLine);
    sg.addColorStop(0, '#FEF08A');
    sg.addColorStop(0.4, '#FBBF24');
    sg.addColorStop(1, '#D97706');
    ctx.fillStyle = sg;
    ctx.shadowColor = 'rgba(251, 191, 36, 0.55)';
    ctx.shadowBlur = 28;
    ctx.fill();
    ctx.shadowBlur = 0;

    const multVal = (1 + 7 * pSpace).toFixed(1).replace('.0', '');
    ctx.font = '900 60px Inter';
    ctx.fillStyle = '#FEF08A';
    ctx.textAlign = 'center';
    ctx.fillText(`${pSpace > 0.96 ? '8' : multVal}×`, ox + bw / 2, baseLine - hSpace - 20);

    ctx.font = '700 24px NotoSansSC';
    ctx.fillStyle = '#FDE047';
    ctx.fillText('轨道太阳能板', ox + bw / 2, baseLine + 38);
    ctx.font = '500 18px NotoSansSC';
    ctx.fillStyle = '#FBBF24';
    ctx.fillText('全天直射 · 最高 8 倍', ox + bw / 2, baseLine + 68);

    // Right panel: Real NASA ISS Solar Array Photo Card + Key Fact
    const px = sx + 544, py = sy + 120, pw = 392, ph = 590;
    roundRectPath(ctx, px, py, pw, ph, 22);
    ctx.fillStyle = 'rgba(10, 17, 32, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Photo area (top 380px)
    const zoom = 1.04 + (t - 16.45) * 0.025;
    drawImageCover(ctx, ASSETS.iss_solar, px + 14, py + 14, pw - 28, 370, 16, zoom);
    ctx.font = '600 17px JetBrainsMono';
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.textAlign = 'left';
    roundRectPath(ctx, px + 28, py + 28, 178, 32, 8);
    ctx.fillStyle = 'rgba(5, 9, 18, 0.72)';
    ctx.fill();
    ctx.fillStyle = '#FBBF24';
    ctx.fillText('NASA · ISS 实拍', px + 42, py + 50);

    // Caption below photo
    ctx.font = '800 30px NotoSansSC';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('空间站巨型太阳能翼', px + 24, py + 436);

    ctx.font = '500 21px NotoSansSC';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText('无天气干扰、无夜间停机，', px + 24, py + 480);
    ctx.fillText('让 100% 太阳能 AI 算力成为可能。', px + 24, py + 514);

    drawSourceTag(ctx, px + pw - 20, py + ph - 16, '图片：NASA iss073e0850593');
    ctx.restore();
  }

  // ---------- SCENE 7 (20.62 - 22.98): Mode B Cold Space vs Hot GPU Paradox ----------
  function drawScene7Paradox(ctx, t) {
    const enter = easeOutQuart(invLerp(20.62, 21.05, t));
    const exit = 1 - easeInOutCubic(invLerp(22.72, 22.98, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 790;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#FB923C', 0.90);

    drawPill(ctx, W / 2, sy + 56, 'THERMAL PARADOX · 太空温差悖论', '#FB923C', 21, true);

    const cardW = 428, cardH = 580, cy = sy + 128;

    // Left Card: Freezing Space (-270°C / 2.7K)
    const pCold = easeOutCubic(invLerp(20.70, 21.35, t));
    ctx.save();
    ctx.globalAlpha = a * pCold;
    const lx = sx + 44;
    roundRectPath(ctx, lx, cy, cardW, cardH, 24);
    const cg = ctx.createLinearGradient(lx, cy, lx, cy + cardH);
    cg.addColorStop(0, 'rgba(30, 58, 138, 0.45)');
    cg.addColorStop(1, 'rgba(15, 23, 42, 0.85)');
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.65)';
    ctx.stroke();

    // Stylized geometric frost crystal
    const fcx = lx + cardW / 2, fcy = cy + 190;
    ctx.save();
    ctx.translate(fcx, fcy);
    ctx.rotate(t * 0.4);
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -78); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -45); ctx.lineTo(-18, -60); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -45); ctx.lineTo(18, -60); ctx.stroke();
    }
    ctx.restore();

    ctx.font = '900 84px Inter';
    ctx.fillStyle = '#93C5FD';
    ctx.textAlign = 'center';
    ctx.fillText('-270°C', fcx, cy + 372);
    ctx.font = '700 28px NotoSansSC';
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText('深空背景温度', fcx, cy + 432);
    ctx.font = '600 22px JetBrainsMono';
    ctx.fillStyle = '#60A5FA';
    ctx.fillText('2.7 K · EXTREME COLD', fcx, cy + 478);
    ctx.restore();

    // Right Card: Overheating GPU Core (triggered right as he says "它最怕的居然是热"!)
    const pHot = easeOutBack(invLerp(21.62, 22.35, t));
    ctx.save();
    ctx.globalAlpha = a * clamp(pHot);
    const rx = sx + sw - 44 - cardW;
    ctx.translate(rx + cardW / 2, cy + cardH / 2);
    ctx.scale(lerp(0.9, 1.0, pHot), lerp(0.9, 1.0, pHot));
    ctx.translate(-(rx + cardW / 2), -(cy + cardH / 2));

    roundRectPath(ctx, rx, cy, cardW, cardH, 24);
    const hg = ctx.createLinearGradient(rx, cy, rx, cy + cardH);
    hg.addColorStop(0, 'rgba(154, 52, 18, 0.55)');
    hg.addColorStop(1, 'rgba(28, 12, 18, 0.90)');
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#F97316';
    ctx.stroke();

    // Pulsing thermal GPU chip icon
    const hcx = rx + cardW / 2, hcy = cy + 190;
    for (let r = 0; r < 3; r++) {
      const rp = ((t * 1.4 + r * 0.33) % 1);
      ctx.strokeStyle = `rgba(249, 115, 22, ${(1 - rp) * 0.7})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(hcx, hcy, 44 + rp * 72, 0, Math.PI * 2);
      ctx.stroke();
    }
    roundRectPath(ctx, hcx - 46, hcy - 46, 92, 92, 16);
    ctx.fillStyle = '#EF4444';
    ctx.shadowColor = '#EF4444';
    ctx.shadowBlur = 24;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.font = '800 28px Inter';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GPU', hcx, hcy);
    ctx.textBaseline = 'alphabetic';

    ctx.font = '900 66px NotoSansSC';
    ctx.fillStyle = '#FB923C';
    ctx.fillText('最怕「热」', hcx, cy + 372);
    ctx.font = '700 28px NotoSansSC';
    ctx.fillStyle = '#FED7AA';
    ctx.fillText('热量被困在芯片内部', hcx, cy + 432);
    ctx.font = '600 22px JetBrainsMono';
    ctx.fillStyle = '#F87171';
    ctx.fillText('OVERHEAT RISK · 散热瓶颈', hcx, cy + 478);
    ctx.restore();

    // Center VS badge
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, cy + cardH / 2, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#F8FAFC';
    ctx.stroke();
    ctx.font = '900 28px Inter';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VS', W / 2, cy + cardH / 2 + 1);
    ctx.restore();

    drawSourceTag(ctx, sx + sw - 26, sy + sh - 18, '深空宇宙微波背景温度：2.7 K（约 -270.45°C）');
    ctx.restore();
  }

  // ---------- SCENE 8 (22.98 - 26.85): Mode C Full-Stage Vacuum Fan Failure ----------
  function drawScene8VacuumFan(ctx, t) {
    const enter = easeOutQuart(invLerp(22.98, 23.42, t));
    const exit = 1 - easeInOutCubic(invLerp(26.55, 26.85, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 1292;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#FB923C', 0.90);

    drawPill(ctx, W / 2, sy + 56, 'VACUUM PHYSICS · 太空真空无对流', '#FB923C', 21, true);

    // Vacuum chamber frame (upper open area y=110..860)
    const chX = sx + 56, chY = sy + 115, chW = sw - 112, chH = 740;
    roundRectPath(ctx, chX, chY, chW, chH, 26);
    ctx.fillStyle = 'rgba(6, 10, 20, 0.85)';
    ctx.fill();
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    // Top chamber badge: VACUUM · 0 Pa · NO AIR MOLECULES
    ctx.font = '700 23px JetBrainsMono, NotoSansSC';
    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'center';
    ctx.fillText('VACUUM ENVIRONMENT · 真空环境 · 空气分子 = 0', W / 2, chY + 48);

    // Left: Rapidly spinning server fan (12,000 RPM) - symmetrically balanced inside chamber
    const fx = chX + 216, fy = chY + 370, fr = 148;
    // Fan housing
    ctx.save();
    roundRectPath(ctx, fx - fr - 22, fy - fr - 22, (fr + 22) * 2, (fr + 22) * 2, 28);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Spinning blades (accelerates when he says "转得再快也没有用"!)
    const spinSpeed = t > 24.8 ? 19.0 : 8.0;
    ctx.translate(fx, fy);
    ctx.rotate((t - 23.0) * spinSpeed);
    for (let i = 0; i < 7; i++) {
      ctx.rotate((Math.PI * 2) / 7);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(46, -44, 24, -fr + 12);
      ctx.quadraticCurveTo(-18, -fr + 4, -22, -48);
      ctx.closePath();
      ctx.fillStyle = '#475569';
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    // Center hub
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A'; ctx.fill();
    ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();

    ctx.font = '800 26px JetBrainsMono';
    ctx.fillStyle = '#38BDF8';
    ctx.textAlign = 'center';
    ctx.fillText(t > 24.8 ? '12,000 RPM' : '6,000 RPM', fx, fy + fr + 64);

    // Middle: Crossed-out airflow arrows!
    const midX = chX + 468, midY = fy;
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 10]);
    for (const dy of [-55, 0, 55]) {
      ctx.beginPath(); ctx.moveTo(midX - 58, midY + dy); ctx.lineTo(midX + 58, midY + dy); ctx.stroke();
    }
    ctx.setLineDash([]);
    // Big bold red X over airflow
    const xP = easeOutBack(invLerp(24.75, 25.35, t));
    if (xP > 0.01) {
      ctx.translate(midX, midY);
      ctx.scale(xP, xP);
      ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.22)'; ctx.fill();
      ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 4; ctx.stroke();
      ctx.lineCap = 'round'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(-22, -22); ctx.lineTo(22, 22); ctx.moveTo(22, -22); ctx.lineTo(-22, 22); ctx.stroke();
    }
    ctx.restore();

    ctx.font = '800 25px NotoSansSC';
    ctx.fillStyle = '#F87171';
    ctx.textAlign = 'center';
    ctx.fillText('无热对流', midX, midY + 95);

    // Right: Trapped Overheating GPU Core!
    const gx = chX + 686, gy = fy;
    const heatPulse = 0.75 + 0.25 * Math.sin(t * 9);
    const hg = ctx.createRadialGradient(gx, gy, 20, gx, gy, 150);
    hg.addColorStop(0, `rgba(239, 68, 68, ${0.75 * heatPulse})`);
    hg.addColorStop(0.6, `rgba(249, 115, 22, ${0.28 * heatPulse})`);
    hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(gx, gy, 150, 0, Math.PI * 2); ctx.fill();

    roundRectPath(ctx, gx - 84, gy - 84, 168, 168, 22);
    ctx.fillStyle = '#7F1D1D';
    ctx.fill();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.font = '900 38px Inter';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AI GPU', gx, gy - 14);
    ctx.font = '700 24px JetBrainsMono';
    ctx.fillStyle = '#FCA5A5';
    ctx.fillText('HEAT TRAPPED', gx, gy + 32);
    ctx.textBaseline = 'alphabetic';

    // Bottom-right physics explanation card beside floating speaker
    const bx = 376, by = 1082, bw = 630, bh = 344;
    drawGlassCard(ctx, bx, by, bw, bh, 24, '#FB923C', 0.76);

    ctx.font = '800 32px NotoSansSC';
    ctx.fillStyle = '#FB923C';
    ctx.textAlign = 'left';
    ctx.fillText('为什么风扇完全失效？', bx + 34, by + 68);

    ctx.font = '600 24px NotoSansSC';
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText('• 地面散热靠「空气流动」带走热量', bx + 34, by + 126);
    ctx.fillText('• 太空接近绝对真空，没有空气介质', bx + 34, by + 174);
    ctx.fillText('• 风扇空转，热量只能困在机身里堆积', bx + 34, by + 222);

    ctx.font = '700 22px JetBrainsMono';
    ctx.fillStyle = '#F87171';
    ctx.fillText('CONVECTION = 0  ·  CONDUCTION = 0', bx + 34, by + 286);
    ctx.restore();
  }

  // ---------- SCENE 9 (26.85 - 30.80): Mode B Space Radiators + NASA ISS Radiator Photo ----------
  function drawScene9Radiator(ctx, t) {
    const enter = easeOutQuart(invLerp(26.85, 27.18, t));
    const exit = 1 - easeInOutCubic(invLerp(30.65, 30.88, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 790;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#FB923C', 0.90);

    drawPill(ctx, W / 2, sy + 56, 'THERMAL RADIATION · 巨型散热板红外辐射', '#FB923C', 21, true);

    // Left panel: Animated Unfolding White Radiator Wings + Infrared Waves
    const lx = sx + 42, ly = sy + 116, lw = 486, lh = 594;
    roundRectPath(ctx, lx, ly, lw, lh, 22);
    ctx.fillStyle = 'rgba(7, 12, 24, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.30)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const cx = lx + lw / 2, cy = ly + 260;
    const unfold = easeOutQuart(invLerp(27.05, 28.25, t));
    const coolP = easeOutCubic(invLerp(28.0, 30.2, t));

    // Animated sinusoidal infrared radiation waves flowing outward up & down from radiator panels
    ctx.save();
    for (const dir of [-1, 1]) {
      for (let w = 0; w < 3; w++) {
        const waveP = ((t * 0.95 + w * 0.33) % 1);
        const wy = cy + dir * (48 + waveP * 145);
        const alphaW = (1 - waveP) * 0.85 * unfold;
        ctx.strokeStyle = `rgba(251, 146, 60, ${alphaW})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let px = -190; px <= 190; px += 8) {
          const yw = wy + Math.sin(px * 0.07 + t * 8) * 6;
          if (px === -190) ctx.moveTo(cx + px, yw);
          else ctx.lineTo(cx + px, yw);
        }
        ctx.stroke();
      }
    }
    ctx.restore();

    // Accordion white radiator wings extending left & right from central server hub
    const segs = 4;
    const segW = 42 * unfold;
    for (const dir of [-1, 1]) {
      for (let s = 0; s < segs; s++) {
        const px = cx + dir * (46 + s * (segW + 4));
        const rx = dir === 1 ? px : px - segW;
        roundRectPath(ctx, rx, cy - 34, segW, 68, 4);
        ctx.fillStyle = '#F1F5F9';
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Cooling fluid micro-channels
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(rx + 4, cy - 12); ctx.lineTo(rx + segW - 4, cy - 12);
        ctx.moveTo(rx + 4, cy + 12); ctx.lineTo(rx + segW - 4, cy + 12);
        ctx.stroke();
      }
    }

    // Central AI Server Node cooling from hot red -> calm cyan
    roundRectPath(ctx, cx - 44, cy - 48, 88, 96, 14);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = lerpColor('#EF4444', '#38BDF8', coolP);
    ctx.shadowColor = lerpColor('#EF4444', '#38BDF8', coolP);
    ctx.shadowBlur = 20;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.font = '800 22px Inter';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AI', cx, cy - 10);
    ctx.font = '700 17px JetBrainsMono';
    ctx.fillStyle = lerpColor('#F87171', '#38BDF8', coolP);
    ctx.fillText(coolP > 0.5 ? 'COOLING' : 'HOT', cx, cy + 18);
    ctx.textBaseline = 'alphabetic';

    // Stefan-Boltzmann Law formula pill
    roundRectPath(ctx, lx + 34, ly + 458, lw - 68, 98, 16);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.font = '800 32px Inter';
    ctx.fillStyle = '#FDBA74';
    ctx.textAlign = 'center';
    ctx.fillText('Q = ε · σ · A · T⁴', cx, ly + 503);
    ctx.font = '600 19px NotoSansSC';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText('斯特藩-玻尔兹曼定律：散热面积 A 越大，辐射越强', cx, ly + 538);

    // Right panel: Real NASA ISS Space Radiator Photo!
    const px = sx + 548, py = sy + 116, pw = 394, ph = 594;
    roundRectPath(ctx, px, py, pw, ph, 22);
    ctx.fillStyle = 'rgba(10, 17, 32, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const zoom = 1.04 + (t - 26.85) * 0.025;
    drawImageCover(ctx, ASSETS.iss_radiator, px + 14, py + 14, pw - 28, 370, 16, zoom);
    roundRectPath(ctx, px + 28, py + 28, 186, 32, 8);
    ctx.fillStyle = 'rgba(5, 9, 18, 0.76)';
    ctx.fill();
    ctx.font = '600 17px JetBrainsMono';
    ctx.fillStyle = '#FB923C';
    ctx.textAlign = 'left';
    ctx.fillText('NASA · 散热翼实拍', px + 42, py + 50);

    ctx.font = '800 30px NotoSansSC';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('液冷循环 + 白色散热板', px + 24, py + 436);
    ctx.font = '500 21px NotoSansSC';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText('用液冷把芯片热量导至展开式', px + 24, py + 478);
    ctx.fillText('散热翼，以红外辐射排入深空。', px + 24, py + 512);
    drawSourceTag(ctx, px + pw - 20, py + ph - 16, '图片：NASA iss063e034131');
    ctx.restore();
  }

  // ---------- SCENE 10 (30.80 - 33.80): Mode B Cosmic Ray Particle Striking Silicon Chip ----------
  function drawScene10CosmicRay(ctx, t) {
    const enter = easeOutQuart(invLerp(30.72, 31.02, t));
    const exit = 1 - easeInOutCubic(invLerp(33.66, 33.88, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 790;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#C084FC', 0.90);

    drawPill(ctx, W / 2, sy + 56, 'COSMIC RADIATION · 高能宇宙射线威胁', '#C084FC', 21, true);

    // Macro Silicon GPU Die centered at (W/2, sy + 425)
    const cx = W / 2, cy = sy + 420;
    const dieS = 330;

    // Gold circuit traces radiating outward
    ctx.save();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.25)';
    ctx.lineWidth = 2;
    for (let i = -5; i <= 5; i++) {
      const off = i * 26;
      ctx.beginPath(); ctx.moveTo(cx - dieS / 2 - 90, cy + off); ctx.lineTo(cx - dieS / 2, cy + off); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + dieS / 2, cy + off); ctx.lineTo(cx + dieS / 2 + 90, cy + off); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + off, cy - dieS / 2 - 65); ctx.lineTo(cx + off, cy - dieS / 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + off, cy + dieS / 2); ctx.lineTo(cx + off, cy + dieS / 2 + 65); ctx.stroke();
    }
    ctx.restore();

    // Substrate package
    roundRectPath(ctx, cx - dieS / 2, cy - dieS / 2, dieS, dieS, 24);
    const dg = ctx.createLinearGradient(cx - dieS / 2, cy - dieS / 2, cx + dieS / 2, cy + dieS / 2);
    dg.addColorStop(0, '#1E1B4B');
    dg.addColorStop(0.5, '#0F172A');
    dg.addColorStop(1, '#1E293B');
    ctx.fillStyle = dg;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#A855F7';
    ctx.stroke();

    // Inner silicon transistor grid (6x6)
    const n = 6, gPad = 32, gGap = 8;
    const cell = (dieS - gPad * 2 - gGap * (n - 1)) / n;
    const impactP = invLerp(33.15, 33.75, t);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const bx = cx - dieS / 2 + gPad + c * (cell + gGap);
        const by = cy - dieS / 2 + gPad + r * (cell + gGap);
        const isHit = (r === 2 && c === 3) && t >= 33.25;
        roundRectPath(ctx, bx, by, cell, cell, 6);
        ctx.fillStyle = isHit ? 'rgba(244, 63, 94, 0.85)' : 'rgba(56, 189, 248, 0.14)';
        ctx.fill();
        ctx.strokeStyle = isHit ? '#FDA4AF' : 'rgba(168, 85, 247, 0.40)';
        ctx.lineWidth = isHit ? 2.5 : 1;
        ctx.stroke();
      }
    }

    // Cosmic ray particle streaking diagonally and striking at t=33.25s!
    const targetX = cx + 22, targetY = cy - 22;
    const startX = sx + 80, startY = sy + 115;
    const travel = invLerp(32.35, 33.25, t);
    if (travel > 0 && travel <= 1) {
      const px = lerp(startX, targetX, travel);
      const py = lerp(startY, targetY, travel);
      const tx = lerp(startX, targetX, Math.max(0, travel - 0.35));
      const ty = lerp(startY, targetY, Math.max(0, travel - 0.35));

      const beam = ctx.createLinearGradient(tx, ty, px, py);
      beam.addColorStop(0, 'rgba(168, 85, 247, 0)');
      beam.addColorStop(0.7, 'rgba(216, 180, 254, 0.9)');
      beam.addColorStop(1, '#FFFFFF');
      ctx.strokeStyle = beam;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(px, py); ctx.stroke();

      // Particle head glow
      const pg = ctx.createRadialGradient(px, py, 2, px, py, 32);
      pg.addColorStop(0, '#FFFFFF');
      pg.addColorStop(0.35, '#E879F9');
      pg.addColorStop(1, 'rgba(168,85,247,0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(px, py, 32, 0, Math.PI * 2); ctx.fill();
    }

    // Shockwave ring on impact (t >= 33.25)
    if (impactP > 0) {
      const rad = 16 + easeOutQuart(impactP) * 240;
      ctx.strokeStyle = `rgba(244, 63, 94, ${(1 - impactP) * 0.95})`;
      ctx.lineWidth = 6 * (1 - impactP * 0.6);
      ctx.beginPath(); ctx.arc(targetX, targetY, rad, 0, Math.PI * 2); ctx.stroke();

      // Crisp flash badge neatly above silicon chip (zero overlap!)
      drawPill(ctx, W / 2, sy + 148, '⚡ 高能粒子击中芯片 · 电荷被瞬间改写', '#F43F5E', 22, false);
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(W / 2, sy + 174); ctx.lineTo(targetX, targetY - 26); ctx.stroke();
      ctx.restore();
    }

    ctx.font = '700 28px NotoSansSC';
    ctx.fillStyle = '#E2E8F0';
    ctx.textAlign = 'center';
    ctx.fillText('脱离地球大气层与磁场保护 · 芯片直面高能粒子轰击', W / 2, sy + 725);
    ctx.restore();
  }

  // ---------- SCENE 11 (33.80 - 37.72): Mode C Full-Stage Binary Matrix 0 -> 1 Bit Flip ----------
  function drawScene11BitFlip(ctx, t) {
    const enter = easeOutQuart(invLerp(33.72, 34.04, t));
    const exit = 1 - easeInOutCubic(invLerp(37.56, 37.78, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 1292;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#F43F5E', 0.90);

    drawPill(ctx, W / 2, sy + 56, 'SINGLE-EVENT UPSET (SEU) · 单粒子翻转', '#F43F5E', 21, true);

    // 7 x 5 Binary Matrix in upper theater
    const cols = 7, rows = 5;
    const cellW = 114, cellH = 92, gap = 14;
    const mw = cols * cellW + (cols - 1) * gap;
    const mx0 = W / 2 - mw / 2;
    const my0 = sy + 122;

    const flipped = t >= 34.85;
    const flipAnim = easeOutBack(invLerp(34.85, 35.35, t));
    const errSpread = invLerp(35.65, 36.80, t);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const isTarget = (r === 2 && c === 3);
        const origBit = ((idx * 7 + r * 3) % 2 === 0) ? '0' : '1';
        const val = isTarget ? (flipped ? '1' : '0') : origBit;
        const x = mx0 + c * (cellW + gap);
        const y = my0 + r * (cellH + gap);

        // Error ripple to neighboring cells after flip
        const dist = Math.hypot(c - 3, r - 2);
        const corrupted = flipped && !isTarget && errSpread > dist * 0.18;

        ctx.save();
        ctx.translate(x + cellW / 2, y + cellH / 2);
        if (isTarget && flipped) {
          const s = lerp(1.0, 1.16, flipAnim);
          ctx.scale(s, s);
        }
        roundRectPath(ctx, -cellW / 2, -cellH / 2, cellW, cellH, 14);
        if (isTarget) {
          ctx.fillStyle = flipped ? 'rgba(244, 63, 94, 0.34)' : 'rgba(56, 189, 248, 0.24)';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = flipped ? '#F43F5E' : '#38BDF8';
          ctx.shadowColor = flipped ? '#F43F5E' : '#38BDF8';
          ctx.shadowBlur = 24;
          ctx.stroke();
          ctx.shadowBlur = 0;
        } else if (corrupted) {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
          ctx.stroke();
        }

        ctx.font = isTarget ? '900 54px JetBrainsMono' : '700 40px JetBrainsMono';
        ctx.fillStyle = isTarget ? (flipped ? '#FDA4AF' : '#7DD3FC') : (corrupted ? '#FB7185' : 'rgba(148, 163, 184, 0.55)');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(val, 0, 2);
        ctx.restore();
      }
    }

    // Center bold Callout Banner beneath matrix (y = sy + 675..855)
    const by = sy + 678;
    roundRectPath(ctx, sx + 56, by, sw - 112, 168, 22);
    ctx.fillStyle = flipped ? 'rgba(136, 19, 55, 0.42)' : 'rgba(15, 23, 42, 0.8)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = flipped ? '#F43F5E' : 'rgba(56, 189, 248, 0.4)';
    ctx.stroke();

    ctx.font = '900 54px JetBrainsMono, NotoSansSC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (!flipped) {
      ctx.fillStyle = '#7DD3FC';
      ctx.fillText('BIT STATE:  0   (NORMAL)', W / 2, by + 62);
      ctx.font = '600 24px NotoSansSC';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText('高能粒子即将改写晶体管电荷状态…', W / 2, by + 122);
    } else {
      ctx.fillStyle = '#FDA4AF';
      ctx.fillText('0  →  1   BIT FLIP!', W / 2, by + 62);
      ctx.font = '700 26px NotoSansSC';
      ctx.fillStyle = '#FECDD3';
      ctx.fillText(errSpread > 0.2 ? '⚠ 错误沿矩阵扩散 · AI 推理结果出错' : '单粒子翻转 · 内存比特被意外篡改', W / 2, by + 122);
    }
    ctx.textBaseline = 'alphabetic';

    // Right lower card beside floating speaker
    const cx2 = 376, cy2 = 1082, cw2 = 630, ch2 = 344;
    drawGlassCard(ctx, cx2, cy2, cw2, ch2, 24, '#F43F5E', 0.78);
    ctx.font = '800 32px NotoSansSC';
    ctx.fillStyle = '#FDA4AF';
    ctx.textAlign = 'left';
    ctx.fillText('哪怕只错 1 个比特', cx2 + 34, cy2 + 68);

    ctx.font = '600 24px NotoSansSC';
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText('• AI 矩阵运算对数值精度极度敏感', cx2 + 34, cy2 + 126);
    ctx.fillText('• 1 次单粒子翻转即可导致计算异常或崩溃', cx2 + 34, cy2 + 174);

    // Output status pill
    roundRectPath(ctx, cx2 + 34, cy2 + 216, 560, 74, 14);
    ctx.fillStyle = flipped ? 'rgba(244, 63, 94, 0.22)' : 'rgba(52, 211, 153, 0.14)';
    ctx.fill();
    ctx.strokeStyle = flipped ? '#F43F5E' : '#34D399';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = '800 24px JetBrainsMono, NotoSansSC';
    ctx.fillStyle = flipped ? '#FDA4AF' : '#6EE7B7';
    ctx.fillText(flipped ? 'STATUS: SILENT DATA CORRUPTION [ERR]' : 'STATUS: TENSOR COMPUTING [OK]', cx2 + 56, cy2 + 262);
    ctx.restore();
  }

  // ---------- SCENE 12 (37.72 - 41.38): Mode B ECC Self-Detection & Self-Recovery ----------
  function drawScene12ECCHeal(ctx, t) {
    const enter = easeOutQuart(invLerp(37.64, 37.96, t));
    const exit = 1 - easeInOutCubic(invLerp(41.22, 41.44, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 790;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#10B981', 0.90);

    drawPill(ctx, W / 2, sy + 56, 'FAULT TOLERANCE · 自主检测与纠错恢复', '#10B981', 21, true);

    const scanP = invLerp(38.10, 39.75, t);
    const healed = t >= 39.85;
    const healP = easeOutBack(invLerp(39.85, 40.45, t));

    // Step pipeline header: 1. Detect -> 2. ECC/TMR Verify -> 3. Auto Recover
    const steps = [
      { label: '01 实时检错', active: t >= 38.1, done: t >= 39.2 },
      { label: '02 冗余比对', active: t >= 39.0, done: t >= 39.85 },
      { label: '03 自动恢复', active: t >= 39.85, done: t >= 40.35 },
    ];
    for (let i = 0; i < 3; i++) {
      const bx = sx + 56 + i * 304;
      const by = sy + 114;
      const bw = 264, bh = 68;
      roundRectPath(ctx, bx, by, bw, bh, 16);
      ctx.fillStyle = steps[i].done ? 'rgba(16, 185, 129, 0.24)' : (steps[i].active ? 'rgba(56, 189, 248, 0.20)' : 'rgba(15, 23, 42, 0.7)');
      ctx.fill();
      ctx.strokeStyle = steps[i].done ? '#10B981' : (steps[i].active ? '#38BDF8' : 'rgba(148,163,184,0.2)');
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.font = '700 24px NotoSansSC';
      ctx.fillStyle = steps[i].done ? '#6EE7B7' : (steps[i].active ? '#E0F2FE' : '#64748B');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((steps[i].done ? '✓ ' : '') + steps[i].label, bx + bw / 2, by + bh / 2 + 1);
    }
    ctx.textBaseline = 'alphabetic';

    // Center Visual: Triple-Modular / ECC Recovery Box
    const boxX = sx + 74, boxY = sy + 220, boxW = sw - 148, boxH = 380;
    roundRectPath(ctx, boxX, boxY, boxW, boxH, 24);
    ctx.fillStyle = 'rgba(6, 12, 24, 0.85)';
    ctx.fill();
    ctx.strokeStyle = healed ? 'rgba(16, 185, 129, 0.65)' : 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Three parallel redundant compute lanes (TMR / ECC)
    const lanes = [
      { name: 'NODE A', bit: '0', err: false },
      { name: 'NODE B', bit: healed ? '0' : '1', err: !healed },
      { name: 'NODE C', bit: '0', err: false },
    ];
    for (let i = 0; i < 3; i++) {
      const lx = boxX + 54 + i * 258;
      const ly = boxY + 64;
      const lw = 212, lh = 224;
      roundRectPath(ctx, lx, ly, lw, lh, 18);
      ctx.fillStyle = lanes[i].err ? 'rgba(244, 63, 94, 0.22)' : 'rgba(16, 185, 129, 0.16)';
      ctx.fill();
      ctx.lineWidth = lanes[i].err ? 3 : 2;
      ctx.strokeStyle = lanes[i].err ? '#F43F5E' : '#10B981';
      ctx.stroke();

      ctx.font = '700 20px JetBrainsMono';
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'center';
      ctx.fillText(lanes[i].name, lx + lw / 2, ly + 40);

      ctx.font = '900 84px JetBrainsMono';
      ctx.fillStyle = lanes[i].err ? '#FDA4AF' : '#6EE7B7';
      ctx.fillText(lanes[i].bit, lx + lw / 2, ly + 144);

      ctx.font = '700 20px NotoSansSC';
      ctx.fillStyle = lanes[i].err ? '#FB7185' : '#34D399';
      ctx.fillText(lanes[i].err ? '异常锁定' : (i === 1 && healed ? '✓ 已纠错恢复' : '校验正常'), lx + lw / 2, ly + 196);
    }

    // Sweeping emerald scan beam across lanes while detecting
    if (scanP > 0 && scanP < 1) {
      const sxScan = boxX + 20 + scanP * (boxW - 40);
      const sg = ctx.createLinearGradient(sxScan - 40, 0, sxScan + 40, 0);
      sg.addColorStop(0, 'rgba(16, 185, 129, 0)');
      sg.addColorStop(0.5, 'rgba(16, 185, 129, 0.65)');
      sg.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sxScan - 40, boxY + 12, 80, boxH - 24);
    }

    // Bottom status bar inside box
    ctx.font = '800 28px Inter, NotoSansSC';
    ctx.textAlign = 'center';
    if (healed) {
      ctx.fillStyle = '#34D399';
      ctx.fillText('✓  ECC 纠错 + 冗余投票完成 · 1 → 0 自主恢复正常', W / 2, boxY + 342);
    } else {
      ctx.fillStyle = '#38BDF8';
      ctx.fillText('正在扫描异常比特位 · ECC + 三模冗余校验中…', W / 2, boxY + 342);
    }

    ctx.font = '600 24px NotoSansSC';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText('宇航级容错设计：无需人工干预，在轨自动纠错持续运行', W / 2, sy + 706);
    ctx.restore();
  }

  // ---------- SCENE 13 (41.38 - 45.05): Mode B 2027 SpaceX Roadmap + NASA Launch Photo ----------
  function drawScene13Roadmap2027(ctx, t) {
    const enter = easeOutQuart(invLerp(41.38, 41.80, t));
    const exit = 1 - easeInOutCubic(invLerp(44.75, 45.05, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 790;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#38BDF8', 0.90);

    drawPill(ctx, W / 2, sy + 56, 'LAUNCH TIMELINE · SpaceX 轨道部署计划', '#38BDF8', 21, true);

    // Left: Big Bold 2027 Hero Launch Card + Trajectory Arc
    const lx = sx + 44, ly = sy + 118, lw = 472, lh = 590;
    roundRectPath(ctx, lx, ly, lw, lh, 22);
    ctx.fillStyle = 'rgba(8, 14, 28, 0.84)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const pYear = easeOutBack(invLerp(42.80, 43.80, t));
    ctx.save();
    ctx.translate(lx + lw / 2, ly + 178);
    ctx.scale(lerp(0.88, 1.0, pYear), lerp(0.88, 1.0, pYear));
    ctx.font = '900 132px Inter';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const yg = ctx.createLinearGradient(-150, -60, 150, 60);
    yg.addColorStop(0, '#FFFFFF');
    yg.addColorStop(1, '#38BDF8');
    ctx.fillStyle = yg;
    ctx.shadowColor = 'rgba(56, 189, 248, 0.50)';
    ctx.shadowBlur = 28;
    ctx.fillText('2027', 0, 0);
    ctx.restore();

    ctx.font = '800 32px NotoSansSC';
    ctx.fillStyle = '#E0F2FE';
    ctx.textAlign = 'center';
    ctx.fillText('最早计划发射窗口', lx + lw / 2, ly + 286);

    ctx.font = '600 22px Inter, NotoSansSC';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('SpaceX × NVIDIA · 低轨 AI 算力卫星', lx + lw / 2, ly + 332);

    // Animated launch trajectory curve rising into LEO
    const trajP = easeOutCubic(invLerp(41.80, 44.50, t));
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx + 46, ly + 528);
    ctx.quadraticCurveTo(lx + 150, ly + 410, lx + lw - 46, ly + 392);
    ctx.stroke();

    // Glowing progress portion
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    const steps = 30;
    const maxS = Math.floor(steps * trajP);
    for (let i = 0; i <= maxS; i++) {
      const u = i / steps;
      const qx = (1 - u) * (1 - u) * (lx + 46) + 2 * (1 - u) * u * (lx + 150) + u * u * (lx + lw - 46);
      const qy = (1 - u) * (1 - u) * (ly + 528) + 2 * (1 - u) * u * (ly + 410) + u * u * (ly + 392);
      if (i === 0) ctx.moveTo(qx, qy);
      else ctx.lineTo(qx, qy);
    }
    ctx.stroke();
    const u = trajP;
    const rx = (1 - u) * (1 - u) * (lx + 46) + 2 * (1 - u) * u * (lx + 150) + u * u * (lx + lw - 46);
    const ry = (1 - u) * (1 - u) * (ly + 528) + 2 * (1 - u) * u * (ly + 410) + u * u * (ly + 392);
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(rx, ry, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.font = '600 18px JetBrainsMono';
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'left';
    ctx.fillText('GROUND', lx + 46, ly + 558);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#38BDF8';
    ctx.fillText('LEO ORBIT', lx + lw - 46, ly + 372);

    // Right: NASA SpaceX Falcon 9 Launch Real Photo Card!
    const px = sx + 540, py = sy + 118, pw = 400, ph = 590;
    roundRectPath(ctx, px, py, pw, ph, 22);
    ctx.fillStyle = 'rgba(10, 17, 32, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const zoom = 1.12 + (t - 41.38) * 0.025;
    ctx.save();
    ctx.filter = 'contrast(1.14) saturate(1.12) brightness(1.04)';
    drawImageCover(ctx, ASSETS.falcon9_launch, px + 14, py + 14, pw - 28, 445, 16, zoom, 0, 26 - (t - 41.38) * 6);
    ctx.restore();

    roundRectPath(ctx, px + 28, py + 28, 248, 34, 8);
    ctx.fillStyle = 'rgba(5, 9, 18, 0.78)';
    ctx.fill();
    ctx.font = '600 17px JetBrainsMono, NotoSansSC';
    ctx.fillStyle = '#38BDF8';
    ctx.textAlign = 'left';
    ctx.fillText('NASA · SpaceX 发射实拍', px + 40, py + 51);

    ctx.font = '700 24px NotoSansSC';
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText('可回收重型火箭降低入轨成本', px + 24, py + 506);
    ctx.font = '500 20px NotoSansSC';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('推动太空 AI 基础设施进入规划期', px + 24, py + 540);
    drawSourceTag(ctx, px + pw - 20, py + ph - 14, '图片：NASA NHQ201903020014');
    ctx.restore();
  }

  // ---------- SCENE 14 (45.05 - 51.88): Mode C China's Three-Body Computing Constellation (12 Sats!) ----------
  function drawScene14ThreeBody(ctx, t) {
    const enter = easeOutQuart(invLerp(45.05, 45.48, t));
    const exit = 1 - easeInOutCubic(invLerp(51.58, 51.88, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 1292;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#F59E0B', 0.90);

    // Top Header: China's Three-Body Computing Constellation + Timeline Lead Badge
    drawPill(ctx, W / 2, sy + 52, 'CHINA SPACE COMPUTING · 我国已率先入轨', '#F59E0B', 21, true);

    ctx.font = '900 48px NotoSansSC';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText('之江实验室 · 三体计算星座', W / 2, sy + 132);

    // Compact Milestone Timeline Strip: 2025.05 (DONE!) vs 2027 (PLANNED)
    const tlY = sy + 168;
    roundRectPath(ctx, sx + 92, tlY, 370, 56, 16);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '800 23px Inter, NotoSansSC';
    ctx.fillStyle = '#6EE7B7';
    ctx.fillText('✓ 2025.05  三体计算星座已首发', sx + 92 + 185, tlY + 36);

    roundRectPath(ctx, sx + sw - 92 - 370, tlY, 370, 56, 16);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.font = '700 22px Inter, NotoSansSC';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('◷ 2027  SpaceX 计划最早发射', sx + sw - 92 - 185, tlY + 36);

    // Hero Earth (NASA Blue Marble East showing China/Asia) + 12 Interconnected Laser Satellites!
    const ecx = W / 2, ecy = sy + 575, eR = 205;

    // Orbital glow
    const glow = ctx.createRadialGradient(ecx, ecy, eR * 0.7, ecx, ecy, eR + 140);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(ecx, ecy, eR + 140, 0, Math.PI * 2); ctx.fill();

    // Clipped Blue Marble East Earth
    ctx.save();
    ctx.beginPath();
    ctx.arc(ecx, ecy, eR, 0, Math.PI * 2);
    ctx.clip();
    drawImageCover(ctx, ASSETS.earth_globe, ecx - eR - 18, ecy - eR - 18, (eR + 18) * 2, (eR + 18) * 2, 0, 1.08);
    // Subtle deep-tech shading
    const eg = ctx.createRadialGradient(ecx - 60, ecy - 60, 20, ecx, ecy, eR);
    eg.addColorStop(0, 'rgba(255,255,255,0.06)');
    eg.addColorStop(0.7, 'rgba(6,11,22,0.22)');
    eg.addColorStop(1, 'rgba(4,8,18,0.72)');
    ctx.fillStyle = eg;
    ctx.fillRect(ecx - eR, ecy - eR, eR * 2, eR * 2);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(ecx, ecy, eR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 12 Computing Satellites appearing strictly monotonically (1->4 during 45.5..48.0, then 4->12 during 48.0..50.25!)
    const satCount = t < 48.0
      ? Math.min(4, Math.max(1, Math.round(lerp(1, 4, invLerp(45.5, 48.0, t)))))
      : Math.min(12, Math.max(4, Math.round(lerp(4, 12, invLerp(48.0, 50.25, t)))));
    const orbR = 308;

    // Faint orbital ring
    ctx.beginPath();
    ctx.arc(ecx, ecy, orbR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const satPts = [];
    for (let i = 0; i < 12; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / 12 + (t - 45.05) * 0.14;
      satPts.push({ x: ecx + Math.cos(ang) * orbR, y: ecy + Math.sin(ang) * orbR });
    }

    // Inter-satellite laser links (100 Gbps cyan-gold mesh!)
    if (satCount >= 2) {
      ctx.save();
      for (let i = 0; i < satCount; i++) {
        const next = (i + 1) % 12;
        if (next < satCount || satCount === 12) {
          const p1 = satPts[i], p2 = satPts[next];
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 2.5;
          ctx.shadowColor = '#38BDF8';
          ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();

          // Moving laser data pulse packet along link
          const pkt = ((t * 1.6 + i * 0.23) % 1);
          const lx = lerp(p1.x, p2.x, pkt);
          const ly = lerp(p1.y, p2.y, pkt);
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath(); ctx.arc(lx, ly, 3.8, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    // Draw each glowing satellite node
    for (let i = 0; i < satCount; i++) {
      const p = satPts[i];
      ctx.save();
      ctx.translate(p.x, p.y);
      // Halo
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
      // Solar wings
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-19, -4, 12, 8);
      ctx.fillRect(7, -4, 12, 8);
      // Core
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Live satellite counter badge in center of Earth
    roundRectPath(ctx, ecx - 118, ecy - 44, 236, 88, 20);
    ctx.fillStyle = 'rgba(5, 9, 20, 0.82)';
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '900 44px Inter';
    ctx.fillStyle = '#FBBF24';
    ctx.textAlign = 'center';
    ctx.fillText(`${String(satCount).padStart(2, '0')} / 12`, ecx, ecy + 4);
    ctx.font = '700 18px NotoSansSC';
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText('颗计算卫星整轨互联', ecx, ecy + 32);

    // Bottom-right verified data card beside floating speaker
    const bx = 376, by = 1082, bw = 630, bh = 344;
    drawGlassCard(ctx, bx, by, bw, bh, 24, '#F59E0B', 0.80);

    ctx.font = '800 30px NotoSansSC';
    ctx.fillStyle = '#FBBF24';
    ctx.textAlign = 'left';
    ctx.fillText('2025年5月14日 · 酒泉成功发射', bx + 32, by + 64);

    // 3 crisp verified stat blocks
    const stats = [
      { v: '12 颗', l: '首发计算卫星' },
      { v: '5 POPS', l: '星群总算力' },
      { v: '100 Gbps', l: '星间激光互联' },
    ];
    for (let i = 0; i < 3; i++) {
      const stx = bx + 32 + i * 194;
      roundRectPath(ctx, stx, by + 98, 178, 146, 16);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.30)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.font = '900 32px Inter, NotoSansSC';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(stats[i].v, stx + 89, by + 162);
      ctx.font = '600 20px NotoSansSC';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(stats[i].l, stx + 89, by + 206);
    }

    ctx.save();
    ctx.font = '500 15px JetBrainsMono, NotoSansSC';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('来源：之江实验室 / 科技日报 · 底图 NASA Blue Marble', bx + bw - 22, by + bh - 16);
    ctx.restore();
    ctx.restore();
  }

  // ---------- SCENE 15 (51.88 - 55.24): Mode B 10 Orbital AI Models & Apps Live Grid ----------
  function drawScene15TenModels(ctx, t) {
    const enter = easeOutQuart(invLerp(51.82, 52.14, t));
    const exit = 1 - easeInOutCubic(invLerp(55.08, 55.32, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 790;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#38BDF8', 0.90);

    drawPill(ctx, W / 2, sy + 54, 'IN-ORBIT AI DEPLOYMENT · 轨道在轨运行实绩', '#34D399', 21, true);

    // Big headline with live animated glowing cyan 10 counter
    const cnt = Math.min(10, Math.round(easeOutCubic(invLerp(52.4, 54.1, t)) * 10));
    const pre = '已在轨跑起 ';
    const numStr = String(cnt);
    const post = ' 个 AI 模型与应用';
    ctx.font = '900 54px Inter, NotoSansSC';
    const wPre = ctx.measureText(pre).width;
    ctx.font = '900 66px Inter';
    const wNum = ctx.measureText(numStr).width;
    ctx.font = '900 54px Inter, NotoSansSC';
    const wPost = ctx.measureText(post).width;
    const totalW = wPre + wNum + wPost;
    let curX = W / 2 - totalW / 2;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(pre, curX, sy + 144);
    curX += wPre;
    ctx.font = '900 66px Inter';
    ctx.fillStyle = '#38BDF8';
    ctx.shadowColor = 'rgba(56, 189, 248, 0.5)';
    ctx.shadowBlur = 18;
    ctx.fillText(numStr, curX, sy + 146);
    ctx.shadowBlur = 0;
    curX += wNum;
    ctx.font = '900 54px Inter, NotoSansSC';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(post, curX, sy + 144);

    // 6 clean verified telemetry bento cards (2 columns x 3 rows)
    const cards = [
      { title: '80 亿参数天基遥感模型', sub: '在轨自主对地观测与地物解译', tag: '8B REMOTE SENSING', color: '#38BDF8' },
      { title: '80 亿参数天文时域模型', sub: '实时捕捉宇宙瞬变天文现象', tag: '8B ASTRONOMY', color: '#C084FC' },
      { title: '1.5 亿参数「伏羲」气象模型', sub: '地面上注更新 · 轨道气象推演', tag: 'FUXI WEATHER', color: '#34D399' },
      { title: '6 亿参数千问大语言模型', sub: '天基星载推理 · 智能任务调度', tag: 'QWEN LLM IN ORBIT', color: '#FBBF24' },
      { title: '森林火灾 / 应急分钟级预警', sub: '「天感天算」突破地面传输瓶颈', tag: 'REALTIME ALERT', color: '#FB923C' },
      { title: '天基分布式操作系统 + 5 项应用', sub: '整轨协同计算 · 30 TB 在轨存储', tag: 'SPACE OS · +5 APPS', color: '#60A5FA' },
    ];

    const cw = 436, ch = 152, gapX = 24, gapY = 20;
    const gx0 = W / 2 - (cw * 2 + gapX) / 2;
    const gy0 = sy + 190;

    for (let i = 0; i < cards.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cp = easeOutBack(invLerp(52.15 + i * 0.22, 52.65 + i * 0.22, t));
      if (cp <= 0.01) continue;

      const cx = gx0 + col * (cw + gapX);
      const cy = gy0 + row * (ch + gapY);

      ctx.save();
      ctx.globalAlpha = a * clamp(cp);
      ctx.translate(cx + cw / 2, cy + ch / 2);
      ctx.scale(lerp(0.92, 1.0, cp), lerp(0.92, 1.0, cp));
      ctx.translate(-(cx + cw / 2), -(cy + ch / 2));

      roundRectPath(ctx, cx, cy, cw, ch, 20);
      ctx.fillStyle = 'rgba(11, 18, 34, 0.88)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = hexToRgba(cards[i].color, 0.45);
      ctx.stroke();

      // Pulsing green status dot + mono tag
      const pulse = 0.55 + 0.45 * Math.sin(t * 7 + i);
      ctx.fillStyle = `rgba(52, 211, 153, ${pulse})`;
      ctx.beginPath(); ctx.arc(cx + 28, cy + 34, 6, 0, Math.PI * 2); ctx.fill();

      ctx.font = '700 17px JetBrainsMono';
      ctx.fillStyle = cards[i].color;
      ctx.textAlign = 'left';
      ctx.fillText(cards[i].tag, cx + 44, cy + 40);

      ctx.font = '800 26px NotoSansSC';
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(cards[i].title, cx + 22, cy + 86);

      ctx.font = '500 20px NotoSansSC';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(cards[i].sub, cx + 22, cy + 124);
      ctx.restore();
    }

    drawSourceTag(ctx, sx + sw - 26, sy + sh - 18, '资料来源：科技日报 / 之江实验室「三体计算星座」公开进展');
    ctx.restore();
  }

  // ---------- SCENE 16A (55.24 - 57.32): Mode B Phone-to-Satellite Uplink over NASA Night Earth ----------
  function drawScene16Uplink(ctx, t) {
    const enter = easeOutQuart(invLerp(55.14, 55.44, t));
    const exit = 1 - easeInOutCubic(invLerp(57.14, 57.38, t));
    const a = enter * exit;
    if (a <= 0.01) return;

    const sx = 48, sy = 148, sw = 984, sh = 790;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlassCard(ctx, sx, sy, sw, sh, 30, '#38BDF8', 0.90);

    // Clipped NASA Night Earth City Lights Backdrop!
    ctx.save();
    roundRectPath(ctx, sx, sy, sw, sh, 30);
    ctx.clip();
    drawImageCover(ctx, ASSETS.earth_night, sx, sy, sw, sh, 0, 1.06 + (t - 55.24) * 0.025, 0, 60);
    const sc = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    sc.addColorStop(0, 'rgba(5, 9, 20, 0.85)');
    sc.addColorStop(0.45, 'rgba(5, 9, 20, 0.45)');
    sc.addColorStop(1, 'rgba(5, 9, 20, 0.88)');
    ctx.fillStyle = sc;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.restore();

    drawPill(ctx, W / 2, sy + 54, 'FUTURE VISION · 太空直连 AI 问答', '#38BDF8', 21, true);

    // Orbiting AI Satellite at top (x moving gently across sky)
    const satX = W / 2 + lerp(-120, 110, invLerp(55.24, 57.32, t));
    const satY = sy + 215;

    // Glowing satellite orbital arc (fixed moveTo!)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(sx + 60, sy + 280);
    ctx.quadraticCurveTo(W / 2, sy + 145, sx + sw - 60, sy + 280);
    ctx.stroke();
    ctx.setLineDash([]);

    // Uplink beam from User Prompt Bubble (bottom) -> Satellite -> Downlink Reply!
    const phoneX = W / 2, phoneY = sy + 605;
    const beamUp = easeOutCubic(invLerp(55.60, 56.45, t));
    const beamDown = easeOutCubic(invLerp(56.45, 57.15, t));

    if (beamUp > 0) {
      const ux = lerp(phoneX - 40, satX - 10, beamUp);
      const uy = lerp(phoneY - 56, satY + 26, beamUp);
      const lg = ctx.createLinearGradient(phoneX - 40, phoneY - 56, ux, uy);
      lg.addColorStop(0, 'rgba(56, 189, 248, 0.15)');
      lg.addColorStop(1, '#38BDF8');
      ctx.strokeStyle = lg;
      ctx.lineWidth = 6;
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.moveTo(phoneX - 40, phoneY - 56); ctx.lineTo(ux, uy); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    if (beamDown > 0) {
      const dx = lerp(satX + 10, phoneX + 40, beamDown);
      const dy = lerp(satY + 26, phoneY - 56, beamDown);
      const lg2 = ctx.createLinearGradient(satX + 10, satY + 26, dx, dy);
      lg2.addColorStop(0, '#FBBF24');
      lg2.addColorStop(1, '#FEF08A');
      ctx.strokeStyle = lg2;
      ctx.lineWidth = 6;
      ctx.shadowColor = '#FBBF24';
      ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.moveTo(satX + 10, satY + 26); ctx.lineTo(dx, dy); ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Satellite icon
    ctx.save();
    ctx.translate(satX, satY);
    const sg = ctx.createRadialGradient(0, 0, 8, 0, 0, 80);
    sg.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(0, 0, 80, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(-74, -14, 48, 28);
    ctx.fillRect(26, -14, 48, 28);
    ctx.fillStyle = '#F8FAFC';
    roundRectPath(ctx, -20, -22, 40, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // User AI Chat Prompt Glass Bubble at bottom
    roundRectPath(ctx, W / 2 - 340, phoneY - 54, 680, 118, 26);
    ctx.fillStyle = 'rgba(8, 14, 28, 0.88)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = beamDown > 0.4 ? '#FBBF24' : '#38BDF8';
    ctx.stroke();

    ctx.font = '700 28px NotoSansSC';
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.fillText(beamDown > 0.4 ? '✨  由低轨 AI 卫星实时推理回答' : '💬  "你好 AI，帮我分析一下…"', W / 2, phoneY + 8);
    ctx.font = '600 18px JetBrainsMono';
    ctx.fillStyle = beamDown > 0.4 ? '#FBBF24' : '#38BDF8';
    ctx.fillText(beamDown > 0.4 ? 'RESPONSE VIA ORBITAL COMPUTE NODE' : 'UPLINKING PROMPT TO LEO...', W / 2, phoneY + 42);

    drawSourceTag(ctx, sx + sw - 26, sy + sh - 16, '夜景地球实拍：NASA iss070e062746');
    ctx.restore();
  }

  // ---------- SCENE 16B (57.32 - 61.10): Mode A Closing Hero Fullscreen + Subtle Orbital Arc ----------
  function drawScene16ClosingFG(ctx, t) {
    const enter = easeOutCubic(invLerp(57.45, 58.15, t));
    if (enter <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = enter;

    // Subtle luminous orbital horizon arc floating gracefully above speaker's head (y=230..360)
    const arcY = 300;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(90, arcY + 46);
    ctx.quadraticCurveTo(W / 2, arcY - 62, W - 90, arcY + 46);
    ctx.stroke();

    // Small glowing satellite smoothly gliding across the arc!
    const u = invLerp(57.45, 61.10, t);
    const sx = (1 - u) * (1 - u) * 90 + 2 * (1 - u) * u * (W / 2) + u * u * (W - 90);
    const sy = (1 - u) * (1 - u) * (arcY + 46) + 2 * (1 - u) * u * (arcY - 62) + u * u * (arcY + 46);

    const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 48);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    glow.addColorStop(0.4, 'rgba(56, 189, 248, 0.45)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy, 48, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Clean understated closing tagline pill right after he finishes speaking (59.2 - 61.1s)
    const tagP = easeOutQuart(invLerp(59.15, 59.85, t));
    if (tagP > 0.01) {
      ctx.save();
      ctx.globalAlpha = enter * tagP;
      const by = 166 + (1 - tagP) * 16;
      roundRectPath(ctx, W / 2 - 260, by, 520, 84, 24);
      ctx.fillStyle = 'rgba(6, 11, 22, 0.78)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      const bg = ctx.createLinearGradient(W / 2 - 260, by, W / 2 + 260, by);
      bg.addColorStop(0, '#38BDF8');
      bg.addColorStop(1, '#FBBF24');
      ctx.strokeStyle = bg;
      ctx.stroke();

      ctx.font = '800 30px NotoSansSC, Inter';
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.fillText('头顶的卫星 · 正在成为 AI 机房', W / 2, by + 40);
      ctx.font = '600 17px JetBrainsMono';
      ctx.fillStyle = '#7DD3FC';
      ctx.fillText('ORBITAL AI COMPUTING · 2025 — 2027+', W / 2, by + 68);
      ctx.restore();
    }

    ctx.restore();
  }

  // ---------- DOM Handles ----------
  const bgCanvas = document.getElementById('bgCanvas');
  const bgCtx = bgCanvas.getContext('2d');
  const stageCanvas = document.getElementById('stageCanvas');
  const stageCtx = stageCanvas.getContext('2d');
  const fgCanvas = document.getElementById('fgCanvas');
  const fgCtx = fgCanvas.getContext('2d');

  const speakerWrap = document.getElementById('speakerWrap');
  const speakerImg = document.getElementById('speakerImg');
  const speakerImgWide = document.getElementById('speakerImgWide');
  const speakerScrimTop = document.getElementById('speakerScrimTop');
  const speakerScrimBottom = document.getElementById('speakerScrimBottom');

  const chapterNumEl = document.getElementById('chapterNum');
  const chapterTitleEl = document.getElementById('chapterTitle');
  const telemetryTextEl = document.getElementById('telemetryText');
  const telemetryDotEl = document.getElementById('telemetryDot');
  const segFills = [0, 1, 2, 3, 4, 5].map((i) => document.getElementById(`seg${i}`));

  const subtitleBox = document.getElementById('subtitleBox');
  const subtitleText = document.getElementById('subtitleText');

  function formatSubtitleHtml(sub) {
    let html = sub.text;
    for (const kw of sub.hi || []) {
      html = html.replace(kw, `<span class="sub-hi">${kw}</span>`);
    }
    return html;
  }

  // ---------- Main Deterministic Frame Renderer ----------
  window.renderFrame = async function renderFrame(frameIdx) {
    const f = Math.max(0, Math.min(1832, frameIdx));
    const t = f / FPS;

    // 1. Load & decode exact speaker frame (portrait for Mode A/C, wide 16:9 for Mode B!)
    const padded = String(f).padStart(4, '0');
    const L = getSpeakerLayout(t);
    if (L.wide < 0.99 && speakerImg.getAttribute('data-frame') !== padded) {
      speakerImg.setAttribute('data-frame', padded);
      speakerImg.src = `../speaker_frames/f_${padded}.jpg`;
      try { await speakerImg.decode(); } catch {}
    }
    if (L.wide > 0.01 && speakerImgWide.getAttribute('data-frame') !== padded) {
      speakerImgWide.setAttribute('data-frame', padded);
      speakerImgWide.src = `../speaker_frames_wide/f_${padded}.jpg`;
      try { await speakerImgWide.decode(); } catch {}
    }

    // 2. Active chapter & Top HUD
    let ch = CHAPTERS.find((c) => t >= c.start && t < c.end) || CHAPTERS[CHAPTERS.length - 1];
    document.documentElement.style.setProperty('--accent', ch.accent);
    chapterNumEl.textContent = ch.num;
    chapterNumEl.style.color = ch.accent;
    chapterTitleEl.textContent = ch.title;
    telemetryTextEl.textContent = ch.tel;
    telemetryDotEl.style.background = ch.accent;
    telemetryDotEl.style.boxShadow = `0 0 10px ${ch.accent}`;

    CHAPTERS.forEach((c, i) => {
      const p = clamp((t - c.start) / (c.end - c.start));
      segFills[i].style.width = `${(p * 100).toFixed(2)}%`;
      segFills[i].style.background = c.accent;
    });

    // 3. Smooth Speaker Layout Morph
    speakerWrap.style.left = `${L.x.toFixed(1)}px`;
    speakerWrap.style.top = `${L.y.toFixed(1)}px`;
    speakerWrap.style.width = `${L.w.toFixed(1)}px`;
    speakerWrap.style.height = `${L.h.toFixed(1)}px`;
    speakerWrap.style.borderRadius = `${L.r.toFixed(1)}px`;
    speakerWrap.style.boxShadow = L.r > 2
      ? `0 22px 54px rgba(0,0,0,0.62), 0 0 28px ${hexToRgba(ch.accent, 0.16)}`
      : 'none';
    speakerImg.style.objectPosition = `50% ${L.objY.toFixed(1)}%`;
    speakerImgWide.style.objectPosition = '50% 42%';
    speakerImgWide.style.opacity = L.wide.toFixed(3);
    speakerScrimTop.style.opacity = L.scrim.toFixed(3);
    speakerScrimBottom.style.opacity = L.scrim.toFixed(3);

    // 4. Render Background Canvas
    drawBackground(bgCtx, t, ch);

    // 5. Render Stage Motion Graphics (behind floating speaker in Mode C)
    stageCtx.clearRect(0, 0, W, H);
    if (t >= 3.10 && t <= 10.45) drawScene2And3(stageCtx, t);
    if (t >= 13.00 && t <= 16.50) drawScene5Orbit(stageCtx, t);
    if (t >= 16.40 && t <= 20.68) drawScene6Solar8x(stageCtx, t);
    if (t >= 20.58 && t <= 23.04) drawScene7Paradox(stageCtx, t);
    if (t >= 22.94 && t <= 26.90) drawScene8VacuumFan(stageCtx, t);
    if (t >= 26.80 && t <= 30.85) drawScene9Radiator(stageCtx, t);
    if (t >= 30.68 && t <= 33.90) drawScene10CosmicRay(stageCtx, t);
    if (t >= 33.70 && t <= 37.82) drawScene11BitFlip(stageCtx, t);
    if (t >= 37.62 && t <= 41.48) drawScene12ECCHeal(stageCtx, t);
    if (t >= 41.34 && t <= 45.10) drawScene13Roadmap2027(stageCtx, t);
    if (t >= 45.00 && t <= 51.94) drawScene14ThreeBody(stageCtx, t);
    if (t >= 51.80 && t <= 55.34) drawScene15TenModels(stageCtx, t);
    if (t >= 55.12 && t <= 57.40) drawScene16Uplink(stageCtx, t);

    // 6. Render Foreground Overlays (above fullscreen speaker in Mode A)
    fgCtx.clearRect(0, 0, W, H);
    if (t <= 3.22) drawScene1HeroFG(fgCtx, t);
    if (t >= 10.30 && t <= 13.10) drawScene4PowerFG(fgCtx, t);
    if (t >= 57.30) drawScene16ClosingFG(fgCtx, t);

    // Keep Frame 0 100% crisp for Douyin cover; subtle clean end dim on final 6 frames
    if (f > 1826) {
      fgCtx.fillStyle = `rgba(5,9,18,${((f - 1826) / 7 * 0.35).toFixed(3)})`;
      fgCtx.fillRect(0, 0, W, H);
    }

    // 7. Update Dynamic Subtitles
    const sub = SUBTITLES.find((s) => t >= s.start && t <= s.end);
    if (sub) {
      const subEnter = easeOutCubic(invLerp(sub.start, sub.start + 0.11, t));
      const subExit = 1 - invLerp(sub.end - 0.08, sub.end, t);
      const op = clamp(subEnter * subExit);
      subtitleBox.style.opacity = op.toFixed(3);
      subtitleBox.style.transform = `translateY(${((1 - subEnter) * 10).toFixed(1)}px) scale(${lerp(0.965, 1.0, subEnter).toFixed(4)})`;
      if (subtitleBox.getAttribute('data-text') !== sub.text) {
        subtitleBox.setAttribute('data-text', sub.text);
        subtitleText.innerHTML = formatSubtitleHtml(sub);
      }
    } else {
      subtitleBox.style.opacity = '0';
    }
  };

  // ---------- Init: preload fonts & all NASA images ----------
  (async function init() {
    await document.fonts.ready;
    const keys = Object.keys(ASSET_PATHS);
    const loaded = await Promise.all(keys.map((k) => loadImage(ASSET_PATHS[k])));
    keys.forEach((k, i) => (ASSETS[k] = loaded[i]));
    await window.renderFrame(0);
    window.__SCENE_READY__ = true;
  })();
})();
