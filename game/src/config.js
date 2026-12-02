/* config.js - constants, palette, tuning and tiny math helpers shared by every module. */
(function () {
  'use strict';
  const VH = (window.VH = window.VH || {});

  VH.W = 1280;
  VH.H = 720;
  VH.FONT = '"Trebuchet MS","Segoe UI",Verdana,sans-serif';

  // Deep-space indigo base, neon cyan / magenta accents, gold for the risky shards.
  VH.COL = {
    bgTop: '#150d52', bgBot: '#05031a', panel: '#120a3e', panelEdge: '#08041f',
    cyan: '#36f3ff', magenta: '#ff3df2', gold: '#ffd23d', white: '#f4f8ff',
    rock: '#9aa0b8', danger: '#ff4d6d', ink: '#07041c',
  };

  /*
   * TUNING (a run should last ~3-5 minutes, winnable but tense):
   *  - ship 420 px/s with ~70 ms of inertia; hit radius 13 px (rocks use 88% of their drawn radius)
   *  - shards fall 120 px/s at wave 1, +20 per wave, capped 260 (reached at wave 8); one spawns every 0.9 s
   *  - rocks fall 90 px/s at wave 1, +18.6 per wave, capped 220 (wave 8); spawn gap 1.6 s tightening
   *    linearly to 0.7 s by wave 8; from wave 2 a spare rock sometimes joins the spawn (density grows)
   *  - 45 s per wave; wave 3+ big rocks split mid-screen, wave 5+ a comet sweeps in
   *  - combo: every 3 collects without a hit adds +1 to the multiplier, capped x8 (28 collects)
   *  - plain shard 10 pts, gold shard 30 pts (both times the multiplier); 3 lives, 1.8 s of grace after a hit
   *  - pulse: 1.2 s cooldown, 250 px reach, drags shards to the ship for 0.55 s
   */
  VH.CFG = {
    shipSpeed: 420, shipRadius: 13, shipInertia: 14, lives: 3, invulnTime: 1.8,
    pulseCooldown: 1.2, pulseRadius: 250, pulseMagnet: 0.55,
    waveLength: 45, comboStep: 3, comboMax: 8,
    shardBase: 10, goldMult: 3, shardInterval: 0.9, shardRadius: 14,
    splitFromWave: 3, cometFromWave: 5, goldChance: 0.42,
    step: 1 / 120,
  };

  VH.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  VH.rand = (a, b) => a + Math.random() * (b - a);
  VH.pick = (arr) => arr[(Math.random() * arr.length) | 0];
  VH.fmt = (n) => Math.round(n).toLocaleString('en-US');

  VH.shardSpeed = (w) => Math.min(260, 120 + (w - 1) * 20);
  VH.rockSpeed = (w) => Math.min(220, 90 + (w - 1) * 18.6);
  VH.rockInterval = (w) => Math.max(0.7, 1.6 - (w - 1) * (0.9 / 7));
  VH.multFor = (streak) => Math.min(VH.CFG.comboMax, 1 + Math.floor(streak / VH.CFG.comboStep));

  VH.roundRect = function (ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
})();
