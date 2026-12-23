import { PICKUP_TYPES } from './constants.js';

let nextId = 1;
const uid = () => nextId++;

export function makeAsteroidShape(rng, r, vertices = 11) {
  const pts = [];
  for (let i = 0; i < vertices; i++) {
    const a = (i / vertices) * Math.PI * 2;
    const wobble = 0.74 + rng() * 0.36;
    pts.push({ x: Math.cos(a) * r * wobble, y: Math.sin(a) * r * wobble });
  }
  const craters = [];
  const cCount = r > 26 ? 4 : r > 17 ? 2 : 1;
  for (let i = 0; i < cCount; i++) {
    const ca = rng() * Math.PI * 2;
    const cd = rng() * r * 0.42;
    craters.push({ x: Math.cos(ca) * cd, y: Math.sin(ca) * cd, r: r * (0.14 + rng() * 0.12) });
  }
  return { pts, craters };
}

export function createAsteroid(rng, x, y, r, vy, kind = 'rock', vx = 0) {
  const ore = kind === 'ore';
  const volatile = kind === 'volatile';
  const hpMul = ore ? 2.4 : volatile ? 1.35 : 1.0;
  const hp = Math.max(12, Math.round((r * r) / 17 * hpMul));
  const shape = makeAsteroidShape(rng, r, ore ? 9 : volatile ? 10 : 11);
  return {
    id: uid(),
    kind, // 'rock' | 'ore' | 'volatile'
    x, y, vx, vy, r,
    hp, maxHp: hp,
    rot: rng() * Math.PI * 2,
    vrot: (rng() - 0.5) * (ore ? 1.1 : volatile ? 2.4 : 1.9),
    pts: shape.pts,
    craters: shape.craters,
    flash: 0,
    score: Math.round((ore ? 90 : volatile ? 85 : 35) + r * 1.4),
    canSplit: r >= 27 && !volatile,
  };
}

export function createDrone(rng, x, y, wave, vx = 0) {
  const hp = 26 + wave * 6;
  return {
    id: uid(),
    kind: 'drone',
    x, y, vx, vy: 82 + Math.min(90, wave * 6),
    r: 17,
    hp, maxHp: hp,
    phase: rng() * Math.PI * 2,
    fireTimer: 1.0 + rng() * 1.3,
    targetY: 110 + rng() * 145,
    age: 0,
    leaveAt: 7 + rng() * 4,
    flash: 0,
    score: 140 + wave * 12,
  };
}

export function createMine(rng, x, y, wave) {
  const hp = 22 + wave * 4;
  return {
    id: uid(),
    kind: 'mine',
    x, y, vx: 0, vy: 95 + Math.min(80, wave * 5),
    r: 15,
    hp, maxHp: hp,
    rot: rng() * Math.PI * 2,
    pulse: rng() * Math.PI * 2,
    flash: 0,
    score: 110 + wave * 8,
  };
}

export function createGunship(rng, x, y, wave) {
  const hp = 120 + wave * 24;
  return {
    id: uid(),
    kind: 'gunship',
    x, y, vx: (rng() < 0.5 ? -1 : 1) * 48, vy: 58,
    r: 29,
    hp, maxHp: hp,
    targetY: 96 + rng() * 90,
    fireTimer: 1.4 + rng() * 0.7,
    age: 0,
    leaveAt: 13,
    flash: 0,
    score: 360 + wave * 35,
  };
}

export function createInterceptor(rng, x, y, wave) {
  const hp = 42 + wave * 9;
  return {
    id: uid(),
    kind: 'interceptor',
    x, y, vx: (rng() < 0.5 ? -1 : 1) * 72, vy: 120 + Math.min(80, wave * 7),
    r: 19,
    hp, maxHp: hp,
    targetY: 100 + rng() * 110,
    fireTimer: 1.6 + rng() * 0.8,
    telegraphTimer: 0,
    aimAngle: Math.PI / 2,
    age: 0,
    leaveAt: 9.5 + rng() * 3,
    flash: 0,
    score: 210 + wave * 18,
  };
}

export function createBullet(x, y, vx, vy, dmg, r = 4, color = '#60d8ff', kind = 'plasma', extra = {}) {
  return {
    x, y, vx, vy, dmg, r, color, kind, life: extra.life ?? 3.2,
    pierce: extra.pierce ?? 0,
    chain: extra.chain ?? 0,
    hitIds: extra.pierce ? new Set() : null,
  };
}

export function createMissile(x, y, vx, vy, dmg = 85) {
  return {
    id: uid(),
    x, y, vx, vy,
    dmg,
    r: 7,
    speed: 520,
    turnRate: 7.4,
    life: 3.4,
    trailTimer: 0,
    targetId: null,
  };
}

export function createEnemyBullet(x, y, vx, vy, r = 5, color = '#ff6b4a', kind = 'orb') {
  return { x, y, vx, vy, r, color, kind, life: 5.5 };
}

export function createGem(rng, x, y, value = 25) {
  const a = rng() * Math.PI * 2;
  const sp = 35 + rng() * 65;
  return {
    x, y,
    vx: Math.cos(a) * sp,
    vy: Math.sin(a) * sp - 30,
    value,
    r: value >= 60 ? 9 : 6.5,
    age: 0,
    magnetized: false,
  };
}

export function createPickup(x, y, type) {
  const meta = PICKUP_TYPES[type] || PICKUP_TYPES.missile;
  return {
    x, y,
    vx: 0, vy: 92,
    r: 15,
    type,
    code: meta.code,
    color: meta.color,
    bg: meta.bg,
    label: meta.label,
    age: 0,
  };
}

export function choosePickupType(rng, state) {
  const ship = state.ship;
  const w = [];
  if (ship.weaponLevel < 5) w.push(['weapon', 28]);
  if (ship.hp < ship.maxHp) w.push(['repair', 22]);
  if (ship.shield < ship.maxShield) w.push(['shield', 18]);
  w.push(['missile', ship.missiles <= 1 ? 34 : 18]);
  w.push(['emp', ship.emp <= 0 ? 24 : 10]);
  w.push(['overcharge', 16]);
  const total = w.reduce((s, p) => s + p[1], 0);
  let r = rng() * total;
  for (const [type, weight] of w) {
    r -= weight;
    if (r <= 0) return type;
  }
  return 'missile';
}

export function hitCircle(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const rr = ar + br;
  return dx * dx + dy * dy <= rr * rr;
}
