/* player.js - the harvester: inertial movement, the pulse, taking a hit, and the ship sprite. */
(function () {
  'use strict';
  const VH = window.VH;
  const { W, H, CFG, COL } = VH;
  const Player = (VH.Player = {});

  const MARGIN_X = 26;
  const TOP = 150; // keep the ship below the score / combo panels so it is never hidden by them
  const BOTTOM = H - 40;

  // input: { keys:Set, mouse:{x,y,down}, pulse:boolean }
  Player.update = function (s, dt, input) {
    const ship = s.ship;
    if (ship.dead) return;
    const k = input.keys;
    let ax = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let ay = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);

    if (input.mouse.down && ax === 0 && ay === 0) {
      const dx = input.mouse.x - ship.x;
      const dy = input.mouse.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        const m = Math.min(1, d / 80); // ease to a stop on the pointer
        ax = (dx / d) * m;
        ay = (dy / d) * m;
      }
    }
    const len = Math.hypot(ax, ay);
    if (len > 1) { ax /= len; ay /= len; }

    // Exponential approach: ~70 ms of inertia, yet the very first frame already responds.
    const blend = 1 - Math.exp(-dt * CFG.shipInertia);
    ship.vx += (ax * CFG.shipSpeed - ship.vx) * blend;
    ship.vy += (ay * CFG.shipSpeed - ship.vy) * blend;
    ship.x = VH.clamp(ship.x + ship.vx * dt, MARGIN_X, W - MARGIN_X);
    ship.y = VH.clamp(ship.y + ship.vy * dt, TOP, BOTTOM);
    ship.thrust = Math.min(1, Math.hypot(ship.vx, ship.vy) / CFG.shipSpeed);

    if (s.invuln > 0) s.invuln -= dt;
    if (s.pulseCd > 0) s.pulseCd -= dt;
    if (s.pulseFx) {
      s.pulseFx.t += dt;
      if (s.pulseFx.t > 0.38) s.pulseFx = null;
    }

    if (input.pulse && s.pulseCd <= 0) Player.pulse(s);

    // engine trail
    if (Math.random() < 0.8) {
      VH.World.spark(s, ship.x + VH.rand(-5, 5), ship.y + 16, VH.rand(-18, 18) - ship.vx * 0.1, 90 + 80 * ship.thrust, 0.32, 3.5, Math.random() < 0.5 ? COL.magenta : COL.cyan);
    }
  };

  // Short-range pulse: every shard in reach is dragged toward the ship for a moment.
  Player.pulse = function (s) {
    s.pulseCd = CFG.pulseCooldown;
    s.pulseFx = { t: 0 };
    const r2 = CFG.pulseRadius * CFG.pulseRadius;
    let n = 0;
    for (const sh of s.shards) {
      const dx = sh.x - s.ship.x;
      const dy = sh.y - s.ship.y;
      if (dx * dx + dy * dy < r2) { sh.magnet = CFG.pulseMagnet; n++; }
    }
    VH.Audio.pulse();
    VH.World.burst(s, s.ship.x, s.ship.y, 10, COL.cyan, 220, 0.3, 4);
    return n;
  };

  // A rock or comet touched the ship. Returns true if it cost a life.
  Player.hit = function (s, cause) {
    if (s.ship.dead || s.invuln > 0 || s.ghost) return false;
    const ship = s.ship;
    s.lives = Math.max(0, s.lives - 1);
    s.streak = 0;
    s.mult = 1;
    s.shake = 18;
    s.flash = 1;
    VH.Audio.hit();
    const name = cause === 'comet' ? 'THE COMET' : 'AN ASTEROID';
    s.cause = cause === 'comet' ? 'BURNED UP BY THE COMET' : 'CRUSHED BY AN ASTEROID';
    VH.World.burst(s, ship.x, ship.y, 34, COL.cyan, 420, 0.8, 6);
    VH.World.burst(s, ship.x, ship.y, 18, COL.magenta, 320, 0.7, 7);
    VH.World.burst(s, ship.x, ship.y, 10, COL.white, 260, 0.5, 5);
    if (s.lives <= 0) {
      ship.dead = true;
      s.mode = 'over';
      s.overT = 0;
      s.newBest = s.score > s.bestScore;
      s.bestScore = Math.max(s.bestScore, s.score);
      VH.World.saveBest(s);
      s.hitMsg = null;
      VH.Audio.over();
    } else {
      s.invuln = CFG.invulnTime;
      s.hitMsg = { text: 'HIT BY ' + name + '  -1 SHIP  COMBO LOST', t: 2.4 };
    }
    return true;
  };

  // Chunky triangular harvester pointing up, with a glowing scoop at the nose.
  Player.drawShip = function (ctx, x, y, scale, o) {
    o = o || {};
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    const flame = o.flame === undefined ? 0.4 : o.flame;
    // thruster flame
    if (flame > 0) {
      const fl = 8 + 14 * flame + Math.random() * 5;
      ctx.fillStyle = COL.magenta;
      ctx.beginPath(); ctx.moveTo(-7, 11); ctx.lineTo(0, 11 + fl); ctx.lineTo(7, 11); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe8ff';
      ctx.beginPath(); ctx.moveTo(-3.5, 11); ctx.lineTo(0, 11 + fl * 0.55); ctx.lineTo(3.5, 11); ctx.closePath(); ctx.fill();
    }
    // wings (magenta) behind the hull
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = COL.ink;
    ctx.fillStyle = COL.magenta;
    ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(-22, 18); ctx.lineTo(-8, 14); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, 2); ctx.lineTo(22, 18); ctx.lineTo(8, 14); ctx.closePath(); ctx.stroke(); ctx.fill();
    // hull
    const g = ctx.createLinearGradient(-14, -22, 14, 16);
    g.addColorStop(0, '#9ffcff');
    g.addColorStop(1, '#1fb7e6');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, -23); ctx.lineTo(15, 14); ctx.lineTo(0, 7); ctx.lineTo(-15, 14); ctx.closePath();
    ctx.stroke(); ctx.fill();
    // centre spine highlight
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(4, 3); ctx.lineTo(0, 1); ctx.closePath(); ctx.fill();
    // glowing scoop
    ctx.globalCompositeOperation = 'lighter';
    const gl = ctx.createRadialGradient(0, -21, 0, 0, -21, 15);
    gl.addColorStop(0, 'rgba(255,240,150,0.95)');
    gl.addColorStop(0.4, 'rgba(255,210,61,0.5)');
    gl.addColorStop(1, 'rgba(255,210,61,0)');
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.arc(0, -21, 15, 0, 6.283); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = COL.gold;
    ctx.beginPath(); ctx.arc(0, -20, 3.4, 0, 6.283); ctx.fill();
    ctx.restore();
  };

  Player.draw = function (ctx, s) {
    const ship = s.ship;
    if (ship.dead) return;
    // pulse ring
    if (s.pulseFx) {
      const k = s.pulseFx.t / 0.38;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = COL.cyan;
      ctx.lineWidth = 8 * (1 - k) + 2;
      ctx.beginPath(); ctx.arc(ship.x, ship.y, 30 + (CFG.pulseRadius - 30) * k, 0, 6.283); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // invulnerable: blink + soft shield so the reason for the grace period is readable
    if (s.invuln > 0) {
      if (Math.floor(s.invuln * 14) % 2 === 0) return;
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(ship.x, ship.y, 30, 0, 6.283); ctx.stroke();
    }
    Player.drawShip(ctx, ship.x, ship.y, 1, { flame: 0.25 + 0.75 * ship.thrust });
  };
})();
