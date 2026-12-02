/* hud.js - score, lives, wave, combo, pulse meter, banners, and the title / pause / game-over screens. */
(function () {
  'use strict';
  const VH = window.VH;
  const { W, H, COL } = VH;
  const HUD = (VH.HUD = {});

  function label(ctx, str, x, y, size, color, align) {
    ctx.font = '900 ' + size + 'px ' + VH.FONT;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function outlined(ctx, str, x, y, size, color, align, edge) {
    ctx.font = '900 ' + size + 'px ' + VH.FONT;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, size / 5);
    ctx.strokeStyle = edge || COL.ink;
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  // Chunky rounded panel: dark drop slab, indigo body, neon rim.
  function panel(ctx, x, y, w, h, rim, r) {
    r = r || 16;
    ctx.fillStyle = COL.panelEdge;
    VH.roundRect(ctx, x, y + 5, w, h, r); ctx.fill();
    ctx.fillStyle = 'rgba(18,10,62,0.92)';
    VH.roundRect(ctx, x, y, w, h, r); ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = rim;
    ctx.stroke();
  }

  function bar(ctx, x, y, w, h, k, color) {
    ctx.fillStyle = COL.panelEdge;
    VH.roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
    if (k > 0) {
      ctx.fillStyle = color;
      VH.roundRect(ctx, x, y, Math.max(h, w * VH.clamp(k, 0, 1)), h, h / 2); ctx.fill();
    }
  }

  function drawPlayHud(ctx, s) {
    // wave: top-left
    panel(ctx, 20, 16, 168, 72, COL.magenta);
    label(ctx, 'WAVE', 36, 36, 14, '#c9b8ff');
    label(ctx, String(s.wave), 36, 66, 38, COL.white);
    bar(ctx, 90, 56, 82, 10, s.waveTime / VH.CFG.waveLength, COL.magenta);
    label(ctx, 'NEXT', 90, 40, 11, '#8f89d8');

    // score: top-centre, large
    panel(ctx, W / 2 - 150, 14, 300, 76, COL.cyan, 20);
    label(ctx, 'SCORE', W / 2, 30, 13, '#9fe9ff', 'center');
    label(ctx, VH.fmt(s.score), W / 2, 62, 46, COL.white, 'center');

    // combo: directly under the score
    // Skipped on the game-over screen: the GAME OVER panel starts at y~120 and would clip the pill half-hidden.
    if (s.mode !== 'over') {
      const hot = s.mult > 1;
      const col = s.mult >= VH.CFG.comboMax ? COL.gold : hot ? COL.magenta : COL.cyan;
      panel(ctx, W / 2 - 110, 100, 220, 38, col, 14);
      label(ctx, 'x' + s.mult, W / 2 - 96, 119, 26, col);
      label(ctx, s.mult >= VH.CFG.comboMax ? 'MAX COMBO' : 'COMBO', W / 2 - 52, 119, 15, COL.white);
      const into = s.mult >= VH.CFG.comboMax ? 1 : (s.streak % VH.CFG.comboStep) / VH.CFG.comboStep;
      bar(ctx, W / 2 + 28, 113, 70, 12, into, col);
    }

    // lives: top-right, one ship icon each
    panel(ctx, W - 20 - 176, 16, 176, 72, COL.cyan);
    label(ctx, 'SHIPS', W - 20 - 160, 36, 14, '#9fe9ff');
    for (let i = 0; i < VH.CFG.lives; i++) {
      const x = W - 20 - 130 + i * 52;
      ctx.globalAlpha = i < s.lives ? 1 : 0.22;
      VH.Player.drawShip(ctx, x, 64, 0.8, { flame: 0 });
    }
    ctx.globalAlpha = 1;

    // pulse cooldown: thin bar bottom-centre
    const ready = s.pulseCd <= 0;
    const k = ready ? 1 : 1 - s.pulseCd / VH.CFG.pulseCooldown;
    label(ctx, 'PULSE', W / 2 - 138, H - 22, 13, ready ? COL.cyan : '#8f89d8', 'right');
    bar(ctx, W / 2 - 124, H - 28, 248, 12, k, ready ? COL.cyan : '#5a55c8');
    label(ctx, ready ? 'SPACE' : '', W / 2 + 136, H - 22, 13, COL.cyan);

    // controls hint (two short lines, bottom-left) + sound indicator (bottom-right)
    ctx.globalAlpha = 0.6;
    label(ctx, 'WASD / ARROWS MOVE  -  HOLD MOUSE TO STEER', 22, H - 38, 12, COL.white);
    label(ctx, 'SPACE PULSE  -  P PAUSE  -  M MUTE  -  R RESTART', 22, H - 20, 12, COL.white);
    ctx.globalAlpha = 1;
    label(ctx, VH.Audio.muted ? 'SOUND OFF (M)' : 'SOUND ON (M)', W - 24, H - 22, 13, VH.Audio.muted ? COL.danger : '#8f89d8', 'right');

    // reason for the last hit
    if (s.hitMsg) {
      const a = Math.min(1, s.hitMsg.t * 2);
      ctx.globalAlpha = a;
      panel(ctx, W / 2 - 250, 150, 500, 40, COL.danger, 14);
      label(ctx, s.hitMsg.text, W / 2, 171, 17, COL.white, 'center');
      ctx.globalAlpha = 1;
    }

    // wave banner
    const b = s.banner;
    if (b) {
      const a = Math.min(1, b.t / 0.2, Math.max(0, (b.dur - b.t) / 0.4));
      const pop = 1 + 0.3 * Math.max(0, 1 - b.t / 0.25);
      if (a > 0 || s.shot) {
        ctx.save();
        ctx.globalAlpha = s.shot ? 1 : a;
        ctx.translate(W / 2, 270);
        ctx.scale(pop, pop);
        outlined(ctx, b.text, 0, 0, 84, COL.magenta, 'center');
        outlined(ctx, b.sub, 0, 58, 22, COL.cyan, 'center');
        ctx.restore();
      }
    }
  }

  function dim(ctx, a) {
    ctx.fillStyle = 'rgba(5,3,26,' + a + ')';
    ctx.fillRect(0, 0, W, H);
  }

  function drawTitle(ctx, s) {
    dim(ctx, 0.62);
    panel(ctx, W / 2 - 400, 100, 800, 500, COL.cyan, 28);
    outlined(ctx, 'VOID HARVEST', W / 2, 170, 84, COL.cyan, 'center', COL.magenta);
    label(ctx, 'ASTEROID FIELD - STAR SHARD SALVAGE', W / 2, 228, 18, '#c9b8ff', 'center');

    VH.Shards.drawShard(ctx, W / 2 - 330, 300, false, s.clock, 0);
    label(ctx, 'COLLECT STAR SHARDS  -  10 POINTS EACH', W / 2 - 290, 300, 22, COL.white);
    if (!HUD.demoRock) HUD.demoRock = VH.Asteroids.makeRock(W / 2 - 330, 355, 26, 0, 0);
    HUD.demoRock.rot = s.clock * 0.6;
    VH.Asteroids.drawRock(ctx, HUD.demoRock, null, s.clock);
    label(ctx, 'DODGE THE ROCKS  -  A HIT COSTS A SHIP AND YOUR COMBO', W / 2 - 290, 355, 22, COL.white);
    VH.Shards.drawShard(ctx, W / 2 - 330, 410, true, s.clock, 1);
    label(ctx, 'GOLD SHARDS RIDE NEXT TO ROCKS  -  WORTH TRIPLE', W / 2 - 290, 410, 22, COL.gold);

    label(ctx, 'CHAIN COLLECTS TO BUILD A x8 COMBO. SURVIVE EVERY WAVE FOR THE HIGH SCORE.', W / 2, 468, 17, '#c9b8ff', 'center');
    label(ctx, 'WASD / ARROWS MOVE  -  MOUSE HOLD STEERS  -  SPACE PULSE PULLS SHARDS IN', W / 2, 500, 16, COL.white, 'center');
    label(ctx, 'P PAUSE  -  M MUTE  -  R INSTANT RESTART', W / 2, 524, 16, COL.white, 'center');
    if (Math.floor(s.clock * 2.2) % 2 === 0) outlined(ctx, 'PRESS SPACE OR CLICK TO LAUNCH', W / 2, 568, 30, COL.gold, 'center');
    if (s.bestScore > 0) label(ctx, 'BEST ' + VH.fmt(s.bestScore) + '  -  WAVE ' + s.bestWaveEver, W / 2 + 330, 130, 15, '#9fe9ff', 'right');
  }

  function drawPause(ctx) {
    dim(ctx, 0.6);
    panel(ctx, W / 2 - 230, H / 2 - 100, 460, 200, COL.magenta, 26);
    outlined(ctx, 'PAUSED', W / 2, H / 2 - 30, 70, COL.white, 'center', COL.magenta);
    label(ctx, 'P RESUMES  -  R RESTARTS  -  M MUTES', W / 2, H / 2 + 44, 18, COL.cyan, 'center');
  }

  function drawOver(ctx, s) {
    const a = VH.clamp(s.overT / 0.5, 0, 1);
    ctx.globalAlpha = a;
    dim(ctx, 0.55);
    const y0 = 120 + (1 - a) * 30;
    panel(ctx, W / 2 - 330, y0, 660, 480, COL.magenta, 30);
    outlined(ctx, 'GAME OVER', W / 2, y0 + 70, 84, COL.magenta, 'center');
    label(ctx, s.cause || 'HULL BREACHED', W / 2, y0 + 128, 20, COL.danger, 'center');
    label(ctx, 'FINAL SCORE', W / 2, y0 + 176, 18, '#9fe9ff', 'center');
    outlined(ctx, VH.fmt(s.score), W / 2, y0 + 232, 76, COL.white, 'center', COL.cyan);
    if (s.newBest) outlined(ctx, 'NEW BEST!', W / 2, y0 + 288, 28, COL.gold, 'center');
    panel(ctx, W / 2 - 280, y0 + 318, 250, 70, COL.cyan, 16);
    label(ctx, 'BEST WAVE', W / 2 - 155, y0 + 340, 14, '#9fe9ff', 'center');
    label(ctx, String(s.bestWave), W / 2 - 155, y0 + 368, 32, COL.white, 'center');
    panel(ctx, W / 2 + 30, y0 + 318, 250, 70, COL.cyan, 16);
    label(ctx, 'HIGH SCORE', W / 2 + 155, y0 + 340, 14, '#9fe9ff', 'center');
    label(ctx, VH.fmt(Math.max(s.bestScore, s.score)), W / 2 + 155, y0 + 368, 32, COL.white, 'center');
    if (Math.floor(s.clock * 2.2) % 2 === 0 || s.shot) outlined(ctx, 'PRESS R TO RESTART', W / 2, y0 + 436, 30, COL.gold, 'center');
    ctx.globalAlpha = 1;
  }

  HUD.draw = function (ctx, s) {
    if (s.mode === 'title') { drawTitle(ctx, s); return; }
    drawPlayHud(ctx, s);
    if (s.mode === 'pause') drawPause(ctx);
    if (s.mode === 'over') drawOver(ctx, s);
  };
})();
