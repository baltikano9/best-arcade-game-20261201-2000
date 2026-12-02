/* main.js - canvas setup, input, the fixed-timestep loop and the title/play/pause/over state machine. */
(function () {
  'use strict';
  const VH = window.VH;
  const { W, H, CFG } = VH;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;

  const state = (VH.state = {});
  VH.World.reset(state, 'title');

  const input = { keys: new Set(), mouse: { x: W / 2, y: H - 120, down: false }, pulse: false };

  // R restarts instantly from any screen; also what the title's launch does.
  VH.startGame = function () {
    VH.Audio.init();
    VH.World.reset(state, 'play');
    input.pulse = false;
    input.keys.delete('Space'); // the launching tap must not also fire a pulse
  };

  function togglePause() {
    if (state.mode === 'play') state.mode = 'pause';
    else if (state.mode === 'pause') state.mode = 'play';
  }

  const BLOCKED = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

  window.addEventListener('keydown', (e) => {
    if (BLOCKED.has(e.code)) e.preventDefault();
    VH.Audio.init();
    if (e.repeat) { input.keys.add(e.code); return; }
    input.keys.add(e.code);
    switch (e.code) {
      case 'KeyR': VH.startGame(); break;
      case 'KeyP': togglePause(); break;
      case 'KeyM': VH.Audio.toggle(); break;
      case 'Space':
      case 'Enter':
        if (state.mode === 'title') VH.startGame();
        else if (state.mode === 'over') { if (state.overT > 0.45) VH.startGame(); }
        else if (state.mode === 'play') input.pulse = true;
        break;
      default: break;
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
    input.pulse = false;
    if (state.mode === 'play' && !state.shot) state.mode = 'pause';
  });

  function pointer(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) * W) / rect.width;
    input.mouse.y = ((e.clientY - rect.top) * H) / rect.height;
  }
  canvas.addEventListener('mousemove', pointer);
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    pointer(e);
    VH.Audio.init();
    if (state.mode === 'title') VH.startGame();
    else if (state.mode === 'over' && state.overT > 0.45) VH.startGame();
    else if (state.mode === 'pause') state.mode = 'play';
    else input.mouse.down = true;
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- fixed timestep ----------
  function step(dt) {
    const s = state;
    if (s.mode === 'pause') return;
    VH.World.updateFx(s, dt);
    if (s.mode === 'play') {
      s.t += dt;
      // a tap is latched until a step sees it; holding Space re-fires whenever the cooldown ends
      input.fire = input.pulse || input.keys.has('Space');
      input.pulse = false;
      VH.Player.update(s, dt, { keys: input.keys, mouse: input.mouse, pulse: input.fire });
      VH.World.updateWaves(s, dt);
    } else if (s.mode === 'over') {
      s.overT += dt;
    }
    if (s.mode !== 'title') {
      VH.Shards.update(s, dt);
      VH.Asteroids.update(s, dt);
    }
  }

  function render() {
    const s = state;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (s.shake > 0) ctx.translate(VH.rand(-1, 1) * s.shake, VH.rand(-1, 1) * s.shake);
    VH.World.drawBackdrop(ctx, s);
    if (s.mode !== 'title') {
      VH.Shards.draw(ctx, s);
      VH.Asteroids.draw(ctx, s);
      VH.Player.draw(ctx, s);
      VH.World.drawParticles(ctx, s);
      VH.World.drawPopups(ctx, s);
    }
    ctx.restore();
    if (s.flash > 0) {
      ctx.fillStyle = 'rgba(255,90,200,' + s.flash * 0.4 + ')';
      ctx.fillRect(0, 0, W, H);
    }
    VH.HUD.draw(ctx, s);
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= CFG.step) {
      step(CFG.step);
      acc -= CFG.step;
    }
    render();
    requestAnimationFrame(frame);
  }

  VH.Debug.install();
  const shot = VH.Debug.shotParam();
  if (shot) VH.Debug.applyShot(shot);
  requestAnimationFrame(frame);
})();
