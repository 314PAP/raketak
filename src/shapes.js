import { mulberry32 } from './game.js';

export function asteroidOutline(seed, r, n = 10) {
  const count = Math.max(8, Math.floor(n));
  const rng = mulberry32(seed);
  const pts = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const k = 0.7 + rng() * 0.4;
    pts.push({ x: Math.cos(a) * r * k, y: Math.sin(a) * r * k });
  }
  return pts;
}

export function createStars(seed, w, h, n = 60) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < n; i++) {
    stars.push({ x: rng() * w, y: rng() * h, z: 0.3 + rng() * 0.7 });
  }
  return stars;
}

export function updateStars(stars, dt, speed, h) {
  for (const s of stars) {
    s.y += speed * 0.25 * s.z * dt;
    if (s.y > h) s.y -= h;
  }
}

export function spawnBurst(seed, x, y, n = 30) {
  const rng = mulberry32(seed);
  const ps = [];
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const sp = 40 + rng() * 200;
    ps.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6 + rng() * 0.6, max: 1.2 });
  }
  return ps;
}

export function updateParticles(ps, dt) {
  for (const p of ps) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  for (let i = ps.length - 1; i >= 0; i--) if (ps[i].life <= 0) ps.splice(i, 1);
}
