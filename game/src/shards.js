/* shards.js - star shards: spawning, pulse magnet, collecting, combo + scoring, and the diamond sprites. */
(function () {
  'use strict';
  const VH = window.VH;
  const { W, H, CFG, COL } = VH;
  const Shards = (VH.Shards = {});

  // opts: { vx, vy, gold }. Gold shards are spawned beside a rock and travel with it.
  Shards.spawn = function (s, x, y, opts) {
    const fall = opts.vy !== undefined ? opts.vy : VH.shardSpeed(s.wave) * VH.rand(0.92, 1.08);
    const sh = {
      x, y, vx: opts.vx || 0, vy: fall, fall, vx0: opts.vx || 0,
      gold: !!opts.gold, r: CFG.shardRadius, ph: Math.random() * 6.28, magnet: 0,
    };
    s.shards.push(sh);
    return sh;
  };

  // Score = 10 x (3 if gold) x multiplier. The multiplier grows every 3 collects and resets on a hit.
  Shards.collect = function (s, sh) {
    s.streak++;
    s.mult = VH.multFor(s.streak);
    const pts = CFG.shardBase * (sh.gold ? CFG.goldMult : 1) * s.mult;
    s.score += pts;
    VH.World.popup(s, sh.x, sh.y - 14, '+' + pts, sh.gold ? COL.gold : COL.cyan, sh.gold);
    VH.World.burst(s, sh.x, sh.y, sh.gold ? 16 : 9, sh.gold ? COL.gold : COL.cyan, 260, 0.45, 5);
    VH.Audio.collect(s.mult, sh.gold);
  };

  Shards.update = function (s, dt) {
    const ship = s.ship;
    const live = s.mode === 'play' && !ship.dead;
    for (let i = s.shards.length - 1; i >= 0; i--) {
      const sh = s.shards[i];
      if (sh.magnet > 0 && live) {
        sh.magnet -= dt;
        const dx = ship.x - sh.x;
        const dy = ship.y - sh.y;
        const d = Math.hypot(dx, dy) || 1;
        const k = 1 - Math.exp(-dt * 12);
        sh.vx += ((dx / d) * 560 - sh.vx) * k;
        sh.vy += ((dy / d) * 560 - sh.vy) * k;
      } else {
        const k = 1 - Math.exp(-dt * 4);
        sh.vx += (sh.vx0 - sh.vx) * k;
        sh.vy += (sh.fall - sh.vy) * k;
      }
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;

      if (live) {
        const dx = sh.x - ship.x;
        const dy = sh.y - ship.y;
        const reach = ship.r + sh.r + 6;
        if (dx * dx + dy * dy < reach * reach) {
          Shards.collect(s, sh);
          s.shards.splice(i, 1);
          continue;
        }
      }
      if (sh.y > H + 40 || sh.x < -60 || sh.x > W + 60) s.shards.splice(i, 1);
    }
  };

  // One bright diamond; gold ones get a pulsing ring so the extra risk is obvious at a glance.
  Shards.drawShard = function (ctx, x, y, gold, clock, ph) {
    const bob = Math.sin(clock * 5 + ph);
    ctx.save();
    ctx.translate(x, y);
    if (gold) {
      const pr = 27 + 5 * Math.sin(clock * 7 + ph);
      ctx.globalCompositeOperation = 'lighter';
      const gl = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
      gl.addColorStop(0, 'rgba(255,210,61,0.55)');
      gl.addColorStop(1, 'rgba(255,210,61,0)');
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(0, 0, 34, 0, 6.283); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = 4;
      ctx.strokeStyle = COL.ink;
      ctx.beginPath(); ctx.arc(0, 0, pr, 0, 6.283); ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = COL.gold;
      ctx.beginPath(); ctx.arc(0, 0, pr, 0, 6.283); ctx.stroke();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      const gl = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
      gl.addColorStop(0, 'rgba(54,243,255,0.4)');
      gl.addColorStop(1, 'rgba(54,243,255,0)');
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, 6.283); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    const w = 11 + 2 * bob;
    const h = 17;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = COL.ink;
    ctx.fillStyle = gold ? '#ffcf2e' : '#2fe6ff';
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w, 0); ctx.lineTo(0, h); ctx.lineTo(-w, 0); ctx.closePath();
    ctx.stroke(); ctx.fill();
    // facets
    ctx.fillStyle = gold ? '#fff2a8' : '#c9fbff';
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w, 0); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = gold ? '#e29a00' : '#10a4cf';
    ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(-w, 0); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  };

  Shards.draw = function (ctx, s) {
    for (const sh of s.shards) Shards.drawShard(ctx, sh.x, sh.y, sh.gold, s.clock, sh.ph);
  };
})();
