/* debug.js - window.__arcade test hook and the ?shot=action|wave|over staging used for screenshots. */
(function () {
  'use strict';
  const VH = window.VH;
  const { W, H, COL } = VH;
  const Debug = (VH.Debug = {});

  function ensurePlaying() {
    if (VH.state.mode === 'title') VH.startGame();
  }

  // Spawns n shards or rocks on screen (shards beside an existing rock are gold).
  function spawnBurst(kind, n) {
    const s = VH.state;
    ensurePlaying();
    n = n | 0;
    for (let i = 0; i < n; i++) {
      if (kind === 'asteroids' || kind === 'rocks') {
        const r = VH.Asteroids.spawnRock(s, false);
        r.y = VH.rand(130, 420);
      } else {
        const x = VH.rand(80, W - 80);
        const y = VH.rand(150, 480);
        let gold = false;
        let sx = x;
        if (s.rocks.length && i % 3 === 0) {
          const r = s.rocks[i % s.rocks.length];
          gold = true;
          sx = VH.clamp(r.x + (r.x > W / 2 ? -1 : 1) * (r.r + 60), 40, W - 40);
          VH.Shards.spawn(s, sx, r.y, { gold, vx: r.vx, vy: r.vy });
          continue;
        }
        VH.Shards.spawn(s, x, y, {});
      }
    }
  }

  Debug.install = function () {
    window.__arcade = {
      get state() { return VH.state; },
      setWave(n) { ensurePlaying(); VH.World.setWave(VH.state, Math.max(1, n | 0), true); },
      setScore(v) { VH.state.score = Math.max(0, +v || 0); },
      setLives(n) { VH.state.lives = Math.max(0, n | 0); },
      spawnBurst,
    };
  };

  function rockAt(s, x, y, r, vy) {
    const k = VH.Asteroids.makeRock(x, y, r, VH.rand(-20, 20), vy);
    s.rocks.push(k);
    return k;
  }

  // Staged scenes: the ship is invulnerable (s.ghost) so a screenshot never dies mid-capture.
  Debug.applyShot = function (name) {
    const s = VH.state;
    if (!name) return false;
    s.shot = name;
    s.ghost = true;
    s.freezeWave = true;
    if (name === 'action') {
      VH.startGame();
      s.shot = 'action'; s.ghost = true; s.freezeWave = true;
      VH.World.setWave(s, 3, false);
      s.waveTime = 12;
      s.banner = null;
      s.score = 1250; s.streak = 10; s.mult = VH.multFor(10); // streak 10 -> x4 with a third of the next step filled
      s.ship.x = 640; s.ship.y = 580;
      const a = rockAt(s, 250, 190, 38, 38);
      rockAt(s, 960, 120, 32, 34);
      rockAt(s, 800, 330, 30, 30);
      const b = rockAt(s, 470, 400, 27, 28);
      rockAt(s, 1120, 360, 17, 36);
      VH.Shards.spawn(s, a.x + 100, a.y + 6, { gold: true, vx: a.vx, vy: a.vy });
      VH.Shards.spawn(s, b.x - 90, b.y, { gold: true, vx: b.vx, vy: b.vy });
      VH.Shards.spawn(s, 640, 470, {});
      VH.Shards.spawn(s, 560, 330, {});
      VH.Shards.spawn(s, 900, 220, {});
      VH.Shards.spawn(s, 360, 560, {});
      VH.Shards.spawn(s, 1010, 470, {});
      VH.World.popup(s, 700, 520, '+120', COL.gold, true);
    } else if (name === 'wave') {
      VH.startGame();
      s.shot = 'wave'; s.ghost = true; s.freezeWave = true;
      VH.World.setWave(s, 5, false);
      s.waveTime = 1;
      s.score = 2380; s.streak = 6; s.mult = VH.multFor(6); s.lives = 3;
      s.ship.x = 520; s.ship.y = 590;
      rockAt(s, 300, 230, 34, 40);
      rockAt(s, 940, 160, 30, 36);
      rockAt(s, 760, 430, 26, 34);
      VH.Shards.spawn(s, 400, 260, { gold: true, vx: 0, vy: 40 });
      VH.Shards.spawn(s, 620, 380, {});
      VH.Shards.spawn(s, 880, 520, {});
      VH.Asteroids.launchComet(s, 1, 330, 30, 360);
      s.cometT = 2.5; // another comet, with its warning, follows quickly
    } else if (name === 'over') {
      VH.startGame();
      s.shot = 'over'; s.ghost = true;
      VH.World.setWave(s, 6, false);
      s.banner = null;
      s.score = 4180; s.bestWave = 6; s.bestWaveEver = Math.max(s.bestWaveEver, 6);
      s.lives = 0; s.mode = 'over'; s.overT = 2; s.ship.dead = true;
      s.cause = 'CRUSHED BY AN ASTEROID';
      s.bestScore = Math.max(0, Math.min(s.bestScore, 3900));
      s.newBest = true;
      rockAt(s, 220, 220, 36, 26);
      rockAt(s, 1040, 300, 32, 24);
      rockAt(s, 700, 520, 28, 22);
      VH.Shards.spawn(s, 460, 180, {});
      VH.Shards.spawn(s, 860, 430, { gold: true, vx: 0, vy: 30 });
      VH.World.burst(s, 640, 600, 40, COL.cyan, 300, 1.2, 6);
    } else {
      s.shot = null; s.ghost = false; s.freezeWave = false;
      return false;
    }
    return true;
  };

  Debug.shotParam = function () {
    try { return new URLSearchParams(window.location.search).get('shot'); } catch (e) { return null; }
  };
})();
