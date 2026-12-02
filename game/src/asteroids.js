/* asteroids.js - faceted rocks (drift, split, collide) and the sweeping comet with its warning. */
(function () {
  'use strict';
  const VH = window.VH;
  const { W, H, CFG, COL } = VH;
  const Ast = (VH.Asteroids = {});

  const BIG_MIN = 28; // radius at or above this can split from wave 3

  Ast.makeRock = function (x, y, r, vx, vy) {
    const n = 9;
    const verts = [];
    for (let i = 0; i < n; i++) verts.push(VH.rand(0.8, 1.08));
    const craters = [];
    const nc = r >= BIG_MIN ? 3 : 2;
    for (let i = 0; i < nc; i++) craters.push({ a: VH.rand(0, 6.28), d: VH.rand(0.1, 0.55), s: VH.rand(0.14, 0.24) });
    return {
      x, y, r, vx, vy, hr: r * 0.88, verts, craters, rot: VH.rand(0, 6.28), spin: VH.rand(-1.1, 1.1),
      big: r >= BIG_MIN, split: false,
    };
  };

  // Spawns a rock above the screen; sometimes a gold shard rides beside it (the risk that pays x3).
  Ast.spawnRock = function (s, withGold) {
    const r = VH.rand(24, 40);
    const x = VH.rand(80, W - 80);
    const vx = VH.rand(-32, 32);
    const vy = VH.rockSpeed(s.wave) * VH.rand(0.88, 1.12);
    const rock = Ast.makeRock(x, -r - 10, r, vx, vy);
    s.rocks.push(rock);
    if (withGold) {
      let side = Math.random() < 0.5 ? -1 : 1;
      let off = side * (r + VH.rand(52, 72));
      if (x + off < 40 || x + off > W - 40) off = -off;
      VH.Shards.spawn(s, x + off, rock.y + VH.rand(-14, 14), { gold: true, vx, vy });
    }
    return rock;
  };

  // From wave 2 a spare rock sometimes joins the spawn so the field thickens as waves climb.
  Ast.spawnWave = function (s) {
    Ast.spawnRock(s, Math.random() < CFG.goldChance);
    const extra = Math.min(0.5, (s.wave - 1) * 0.08);
    if (Math.random() < extra) Ast.spawnRock(s, false);
  };

  function splitRock(s, rock) {
    rock.split = true;
    rock.dead = true;
    VH.Audio.split();
    VH.World.burst(s, rock.x, rock.y, 12, COL.rock, 160, 0.5, 5);
    for (let side = -1; side <= 1; side += 2) {
      const small = Ast.makeRock(rock.x + side * 14, rock.y, VH.rand(15, 19), rock.vx + side * 85, rock.vy * 1.08);
      small.split = true;
      small.big = false;
      s.rocks.push(small);
    }
  }

  // ---------- comet ----------
  Ast.warnComet = function (s) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    s.cometWarn = { t: 1.3, dir, y: VH.rand(170, 520), vy: VH.rand(-90, 90) };
    VH.Audio.warn();
  };

  Ast.launchComet = function (s, dir, y, vy, x) {
    s.comet = { x: x !== undefined ? x : dir > 0 ? -60 : W + 60, y, vx: dir * 560, vy, r: 18 };
  };

  // ---------- update ----------
  Ast.update = function (s, dt) {
    const ship = s.ship;
    const live = s.mode === 'play' && !ship.dead;

    for (let i = s.rocks.length - 1; i >= 0; i--) {
      const r = s.rocks[i];
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.rot += r.spin * dt;
      if (!r.split && r.big && s.wave >= CFG.splitFromWave && r.y > H * 0.5) splitRock(s, r);
      if (r.dead) { s.rocks.splice(i, 1); continue; }
      if (r.y > H + 80 || r.x < -100 || r.x > W + 100) { s.rocks.splice(i, 1); continue; }
      if (live) {
        const dx = r.x - ship.x;
        const dy = r.y - ship.y;
        const reach = r.hr + ship.r;
        if (dx * dx + dy * dy < reach * reach) {
          if (Player_hit(s, 'asteroid')) {
            VH.World.burst(s, r.x, r.y, 16, COL.rock, 300, 0.6, 6);
            s.rocks.splice(i, 1);
          }
        }
      }
    }

    if (s.cometWarn) {
      s.cometWarn.t -= dt;
      if (s.cometWarn.t <= 0) {
        Ast.launchComet(s, s.cometWarn.dir, s.cometWarn.y, s.cometWarn.vy);
        s.cometWarn = null;
      }
    }
    const c = s.comet;
    if (c) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      for (let k = 0; k < 3; k++) {
        VH.World.spark(s, c.x - Math.sign(c.vx) * VH.rand(6, 26), c.y + VH.rand(-12, 12), -c.vx * VH.rand(0.05, 0.18), VH.rand(-30, 30), VH.rand(0.4, 0.8), VH.rand(4, 9), Math.random() < 0.5 ? COL.magenta : '#ffd9ff');
      }
      if (live) {
        const dx = c.x - ship.x;
        const dy = c.y - ship.y;
        const reach = c.r + ship.r;
        if (dx * dx + dy * dy < reach * reach) Player_hit(s, 'comet');
      }
      if (c.x < -140 || c.x > W + 140) s.comet = null;
    }
  };

  function Player_hit(s, cause) {
    return VH.Player.hit(s, cause);
  }

  // ---------- drawing ----------
  function facetColor(l) {
    const v = Math.round(70 + 120 * l);
    return 'rgb(' + v + ',' + (v + 6) + ',' + Math.min(255, v + 28) + ')';
  }

  Ast.drawRock = function (ctx, r, ship, clock) {
    const n = r.verts.length;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = r.rot + (i / n) * 6.2832;
      pts.push([Math.cos(a) * r.r * r.verts[i], Math.sin(a) * r.r * r.verts[i], a]);
    }
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.lineJoin = 'round';
    // nearest-threat cue: a pulsing hot outline when a rock is close to the ship
    let near = 0;
    if (ship && !ship.dead) {
      const d = Math.hypot(r.x - ship.x, r.y - ship.y) - r.hr - ship.r;
      if (d < 130) near = 1 - Math.max(0, d) / 130;
    }
    // facets lit from the top-left
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % n];
      const mid = (p[2] + q[2]) / 2;
      const l = 0.5 + 0.5 * Math.cos(mid - (-2.35));
      ctx.fillStyle = facetColor(l);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.fill();
    }
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.lineWidth = 5;
    ctx.strokeStyle = COL.ink;
    ctx.stroke();
    if (near > 0) {
      ctx.lineWidth = 2.5 + 2 * Math.sin(clock * 14);
      ctx.strokeStyle = 'rgba(255,77,109,' + (0.35 + 0.65 * near) + ')';
      ctx.stroke();
    }
    // craters
    ctx.fillStyle = 'rgba(30,24,70,0.55)';
    for (const c of r.craters) {
      const a = c.a + r.rot;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * c.d * r.r, Math.sin(a) * c.d * r.r, c.s * r.r, 0, 6.283);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    // about to split: glowing crack
    if (r.big && !r.split && r.y > H * 0.5 - 90 && VH.state && VH.state.wave >= CFG.splitFromWave) {
      ctx.strokeStyle = 'rgba(255,61,242,' + (0.6 + 0.4 * Math.sin(clock * 30)) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-r.r * 0.6, -r.r * 0.3); ctx.lineTo(0, 0); ctx.lineTo(r.r * 0.55, r.r * 0.4); ctx.stroke();
    }
    ctx.restore();
  };

  function drawComet(ctx, c, clock) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 52);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.3, 'rgba(255,120,250,0.6)');
    g.addColorStop(1, 'rgba(255,61,242,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, 6.283); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = COL.ink;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, c.r - 2 + Math.sin(clock * 20), 0, 6.283); ctx.stroke(); ctx.fill();
    ctx.restore();
  }

  function drawWarning(ctx, w, clock) {
    const startX = w.dir > 0 ? 0 : W;
    const endX = w.dir > 0 ? W : 0;
    const endY = w.y + w.vy * (W / 560);
    const on = Math.floor(clock * 10) % 2 === 0;
    ctx.save();
    ctx.setLineDash([22, 16]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,61,242,' + (on ? 0.75 : 0.35) + ')';
    ctx.beginPath(); ctx.moveTo(startX, w.y); ctx.lineTo(endX, endY); ctx.stroke();
    ctx.setLineDash([]);
    // edge marker where the comet enters
    const mx = w.dir > 0 ? 44 : W - 44;
    ctx.fillStyle = on ? COL.magenta : COL.gold;
    VH.roundRect(ctx, mx - 26, w.y - 22, 52, 44, 12);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = COL.ink;
    ctx.stroke();
    ctx.fillStyle = COL.ink;
    ctx.font = '900 30px ' + VH.FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', mx, w.y + 1);
    ctx.restore();
  }

  Ast.draw = function (ctx, s) {
    if (s.cometWarn) drawWarning(ctx, s.cometWarn, s.clock);
    for (const r of s.rocks) Ast.drawRock(ctx, r, s.ship, s.clock);
    if (s.comet) drawComet(ctx, s.comet, s.clock);
  };
})();
