import { WORLD } from './game.js';
import { asteroidOutline } from './shapes.js';

export function gameOverLayout(world = WORLD) {
  const w = 200, h = 64;
  return { playAgain: { x: (world.w - w) / 2, y: world.h * 0.6, w, h } };
}

export function hitPlayAgain(x, y, world = WORLD) {
  const b = gameOverLayout(world).playAgain;
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

// view: {width,height} in CSS px. Returns scale of world -> screen.
export function viewScale(view) {
  return Math.min(view.width / WORLD.w, view.height / WORLD.h);
}

export function render(ctx, game, view = { width: WORLD.w, height: WORLD.h }, fx = {}) {
  const s = viewScale(view);
  const ox = (view.width - WORLD.w * s) / 2;
  const oy = (view.height - WORLD.h * s) / 2;
  const st = game.state;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const bg = ctx.createLinearGradient(0, 0, 0, view.height);
  bg.addColorStop(0, '#050816');
  bg.addColorStop(1, '#1a1040');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.setTransform(s, 0, 0, s, ox, oy);

  for (const p of fx.stars || []) {
    ctx.globalAlpha = 0.3 + p.z * 0.7;
    ctx.fillStyle = '#cfe3ff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 0.6 + p.z, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const a of st.asteroids) {
    const pts = asteroidOutline(a.seed, a.r);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot || 0);
    const g = ctx.createRadialGradient(-a.r * 0.3, -a.r * 0.3, a.r * 0.1, 0, 0, a.r * 1.1);
    g.addColorStop(0, '#9a8f86');
    g.addColorStop(1, '#4a423e');
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#d8cfc6';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  if (st.mode !== 'gameover') {
    const sh = st.ship;
    ctx.save();
    ctx.translate(sh.x, sh.y);
    const g = ctx.createLinearGradient(0, -sh.r, 0, sh.r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#3aa0ff');
    ctx.beginPath();
    ctx.moveTo(0, -sh.r * 1.2);
    ctx.lineTo(sh.r, sh.r);
    ctx.lineTo(0, sh.r * 0.5);
    ctx.lineTo(-sh.r, sh.r);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#bfe0ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  for (const p of fx.particles || []) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / (p.max || 1)));
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${st.score}`, 12, 32);

  if (st.mode === 'gameover') {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('Game over', WORLD.w / 2, WORLD.h * 0.35);
    ctx.font = '28px sans-serif';
    ctx.fillText(`Final score: ${st.score}`, WORLD.w / 2, WORLD.h * 0.35 + 44);
    const b = gameOverLayout().playAgain;
    const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    g.addColorStop(0, '#4fb0ff');
    g.addColorStop(1, '#1f5fd0');
    ctx.fillStyle = g;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('Play again', b.x + b.w / 2, b.y + b.h / 2 + 9);
  }
  ctx.restore();
}
