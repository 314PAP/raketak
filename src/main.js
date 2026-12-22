import { createGame, WORLD, DT } from './game.js';
import { attach } from './input.js';
import { render, hitPlayAgain } from './render.js';
import { computeLayout } from './layout.js';
import { createStars, updateStars, spawnBurst, updateParticles } from './shapes.js';

export function makeQaHook(game) {
  return () => ({ score: game.state.score, state: game.state.mode, speed: game.state.speed });
}

export function start(doc = document, win = window) {
  const canvas = doc.getElementById('game');
  const ctx = canvas.getContext('2d');
  const game = createGame({ seed: (Date.now() & 0xffff) || 1 });
  const fx = { stars: createStars(7, WORLD.w, WORLD.h), particles: [] };
  const view = { width: WORLD.w, height: WORLD.h };
  let layout = computeLayout(win.innerWidth, win.innerHeight);
  let dpr = 1;

  function resize() {
    layout = computeLayout(win.innerWidth, win.innerHeight);
    dpr = win.devicePixelRatio || 1;
    canvas.style.width = layout.cssW + 'px';
    canvas.style.height = layout.cssH + 'px';
    canvas.width = Math.max(1, Math.round(layout.cssW * dpr));
    canvas.height = Math.max(1, Math.round(layout.cssH * dpr));
    view.width = layout.cssW;
    view.height = layout.cssH;
  }
  const toWorld = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((cx - r.left) / r.width) * WORLD.w, y: ((cy - r.top) / r.height) * WORLD.h };
  };
  const input = attach(win, canvas, (cx) => toWorld(cx, 0).x, () => game.state.mode);
  canvas.addEventListener('pointerdown', (e) => {
    const p = toWorld(e.clientX, e.clientY);
    if (game.state.mode === 'gameover' && hitPlayAgain(p.x, p.y)) game.restart();
  });
  win.addEventListener('resize', () => { resize(); draw(); });

  function draw() {
    const c = ctx;
    // render() sets its own transform, so give it the backing-store size (CSS size * dpr).
    render(c, game, { width: canvas.width, height: canvas.height }, fx);
  }

  let prevMode = game.state.mode;
  function step() {
    if (input.consumeRestart()) game.restart();
    game.update(DT, input.read());
    const m = game.state.mode;
    if (m === 'gameover' && prevMode !== 'gameover') {
      fx.particles.push(...spawnBurst(game.state.score + 1, game.state.ship.x, game.state.ship.y));
    }
    prevMode = m;
    updateStars(fx.stars, DT, game.state.speed, WORLD.h);
    updateParticles(fx.particles, DT);
  }

  resize();
  draw();
  let last = null, acc = 0;
  function frame(t) {
    if (last === null) last = t;
    acc += Math.min(0.25, (t - last) / 1000);
    last = t;
    while (acc >= DT) { step(); acc -= DT; }
    draw();
    win.requestAnimationFrame(frame);
  }
  win.requestAnimationFrame(frame);
  return game;
}
