/* world.js - game state, starfield + nebula backdrop, particles, popups, wave clock and spawning. */
(function () {
  'use strict';
  const VH = window.VH;
  const { W, H, CFG, COL } = VH;
  const World = (VH.World = {});

  // ---------- backdrop: parallax stars + nebula blobs (sprites pre-rendered once) ----------
  const LAYERS = [
    { n: 70, speed: 14, size: 1.5, par: 0.01, alpha: 0.5 },
    { n: 46, speed: 40, size: 2.2, par: 0.025, alpha: 0.75 },
    { n: 26, speed: 95, size: 3.2, par: 0.05, alpha: 1 },
  ];
  const stars = [];
  const nebulae = [];

  function blobSprite(rgb, size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(' + rgb + ',0.55)');
    grad.addColorStop(0.5, 'rgba(' + rgb + ',0.18)');
    grad.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function initBackdrop() {
    LAYERS.forEach((L, li) => {
      for (let i = 0; i < L.n; i++) {
        stars.push({ x: Math.random() * W, y: Math.random() * H, l: li, ph: Math.random() * 6.28 });
      }
    });
    const specs = [
      ['120,40,255', 700, 200, 120, 9], ['255,61,242', 560, 1040, 420, 7],
      ['54,243,255', 520, 640, 700, 11], ['90,60,220', 760, 1180, -80, 6], ['255,61,242', 420, 120, 560, 8],
    ];
    specs.forEach((p) => nebulae.push({ img: blobSprite(p[0], 256), size: p[1], x: p[2], y: p[3], vy: p[4], ph: Math.random() * 6 }));
  }
  initBackdrop();

  World.drawBackdrop = function (ctx, s) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, COL.bgTop);
    g.addColorStop(1, COL.bgBot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (const n of nebulae) {
      ctx.globalAlpha = 0.5 + 0.12 * Math.sin(s.clock * 0.4 + n.ph);
      ctx.drawImage(n.img, n.x - n.size / 2, n.y - n.size / 2, n.size, n.size);
    }
    ctx.globalCompositeOperation = 'source-over';
    const sx = s.ship ? s.ship.x - W / 2 : 0;
    for (const st of stars) {
      const L = LAYERS[st.l];
      let x = (st.x - sx * L.par) % W;
      if (x < 0) x += W;
      ctx.globalAlpha = L.alpha * (0.65 + 0.35 * Math.sin(s.clock * 2 + st.ph));
      ctx.fillStyle = st.l === 2 ? '#c8f6ff' : st.l === 1 ? '#b9b3ff' : '#8f89d8';
      ctx.fillRect(x, st.y, L.size, L.size * (st.l === 2 ? 2.6 : 1));
    }
    ctx.globalAlpha = 1;
  };

  // ---------- particles + popups ----------
  World.burst = function (s, x, y, n, color, speed, life, size) {
    for (let i = 0; i < n && s.parts.length < 700; i++) {
      const a = Math.random() * 6.283;
      const v = speed * (0.25 + Math.random() * 0.75);
      s.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.5 + Math.random() * 0.5), max: life, size: size * (0.6 + Math.random() * 0.8), color });
    }
  };
  World.spark = function (s, x, y, vx, vy, life, size, color) {
    if (s.parts.length < 700) s.parts.push({ x, y, vx, vy, life, max: life, size, color });
  };
  World.popup = function (s, x, y, text, color, big) {
    s.popups.push({ x, y, text, color, life: 1.0, max: 1.0, big: !!big });
  };

  World.drawParticles = function (ctx, s) {
    ctx.globalCompositeOperation = 'lighter';
    for (const p of s.parts) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  };

  World.drawPopups = function (ctx, s) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of s.popups) {
      const k = p.life / p.max;
      const size = (p.big ? 34 : 26) * (1 + 0.35 * Math.max(0, k - 0.8) * 5);
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.font = '900 ' + size + 'px ' + VH.FONT;
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = COL.ink;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  };

  // ---------- state ----------
  function loadBest() {
    try {
      const b = JSON.parse(localStorage.getItem('voidharvest.best') || 'null');
      if (b && typeof b.score === 'number') return b;
    } catch (e) { /* storage may be blocked; best just stays 0 */ }
    return { score: 0, wave: 0 };
  }
  World.saveBest = function (s) {
    if (s.shot) return;
    try {
      localStorage.setItem('voidharvest.best', JSON.stringify({ score: s.bestScore, wave: s.bestWaveEver }));
    } catch (e) { /* ignore */ }
  };

  World.reset = function (s, mode) {
    const best = loadBest();
    const keep = { clock: s.clock || 0 };
    for (const k of Object.keys(s)) delete s[k];
    Object.assign(s, keep, {
      mode: mode || 'play', t: 0, score: 0, lives: CFG.lives, wave: 1, waveTime: 0, bestWave: 1,
      streak: 0, mult: 1, invuln: 0, pulseCd: 0, pulseFx: null, shake: 0, flash: 0,
      shards: [], rocks: [], parts: [], popups: [], comet: null, cometWarn: null, cometT: 6,
      shardT: 0.6, rockT: 1.0, banner: null, hitMsg: null, cause: '', overT: 0,
      bestScore: best.score, bestWaveEver: best.wave, newBest: false,
      ghost: false, freezeWave: false, shot: null,
      ship: { x: W / 2, y: H - 120, vx: 0, vy: 0, r: CFG.shipRadius, dead: false, thrust: 0 },
    });
    if (s.mode === 'play') World.setWave(s, 1, false);
    return s;
  };

  const BANNER_SUB = {
    1: 'COLLECT SHARDS - DODGE ROCKS - GOLD PAYS x3',
    3: 'BIG ROCKS NOW SPLIT MID-SCREEN',
    5: 'A COMET SWEEPS THE FIELD - WATCH THE WARNING',
  };

  World.setWave = function (s, n, sound) {
    s.wave = n;
    s.waveTime = 0;
    s.bestWave = Math.max(s.bestWave, n);
    s.bestWaveEver = Math.max(s.bestWaveEver || 0, n);
    s.banner = { text: 'WAVE ' + n, sub: BANNER_SUB[n] || (n > 5 ? 'FASTER. DENSER. HOLD THE COMBO.' : 'ROCKS FALL FASTER'), t: 0, dur: 2.6 };
    if (sound !== false && VH.Audio) VH.Audio.wave();
  };

  // Always-on effects clock: backdrop, particles, popups, shake, banners.
  World.updateFx = function (s, dt) {
    s.clock += dt;
    for (const st of stars) {
      st.y += LAYERS[st.l].speed * dt;
      if (st.y > H) { st.y -= H; st.x = Math.random() * W; }
    }
    for (const n of nebulae) {
      n.y += n.vy * dt;
      if (n.y - n.size / 2 > H) { n.y = -n.size / 2; n.x = Math.random() * W; }
      if (n.y + n.size / 2 < 0 && n.vy < 0) n.y = H + n.size / 2;
    }
    for (let i = s.parts.length - 1; i >= 0; i--) {
      const p = s.parts[i];
      p.life -= dt;
      if (p.life <= 0) { s.parts[i] = s.parts[s.parts.length - 1]; s.parts.pop(); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - dt * 1.2;
      p.vy *= 1 - dt * 1.2;
    }
    for (let i = s.popups.length - 1; i >= 0; i--) {
      const p = s.popups[i];
      p.life -= dt;
      p.y -= 46 * dt;
      if (p.life <= 0) s.popups.splice(i, 1);
    }
    s.shake = Math.max(0, s.shake - dt * 42);
    s.flash = Math.max(0, s.flash - dt * 2.2);
    if (s.banner) {
      s.banner.t += dt;
      if (s.banner.t > s.banner.dur && !s.shot) s.banner = null;
    }
    if (s.hitMsg) {
      s.hitMsg.t -= dt;
      if (s.hitMsg.t <= 0) s.hitMsg = null;
    }
  };

  // Wave clock + spawners (play mode only).
  World.updateWaves = function (s, dt) {
    if (!s.freezeWave) {
      s.waveTime += dt;
      if (s.waveTime >= CFG.waveLength) World.setWave(s, s.wave + 1);
    }

    s.shardT -= dt;
    while (s.shardT <= 0) {
      s.shardT += CFG.shardInterval;
      VH.Shards.spawn(s, VH.rand(60, W - 60), -30, {});
    }

    s.rockT -= dt;
    while (s.rockT <= 0) {
      s.rockT += VH.rockInterval(s.wave);
      VH.Asteroids.spawnWave(s);
    }

    if (s.wave >= CFG.cometFromWave) {
      s.cometT -= dt;
      if (s.cometT <= 0 && !s.comet && !s.cometWarn) {
        VH.Asteroids.warnComet(s);
        // staged ?shot=wave keeps comets frequent so a capture always catches one
        s.cometT = s.shot === 'wave' ? 3 : Math.max(7, 14 - (s.wave - CFG.cometFromWave));
      }
    }
  };
})();
