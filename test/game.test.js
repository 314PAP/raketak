import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, mulberry32, WORLD, DT, START_SPEED, MAX_SPEED } from '../src/game.js';

const run = (g, secs, input = { dir: 0, targetX: null }) => {
  for (let i = 0; i < Math.round(secs * 60); i++) g.update(DT, input);
};

test('holding left clamps ship x', () => {
  const g = createGame({ seed: 1 });
  g.update(DT, { dir: -1, targetX: null });
  assert.ok(g.state.ship.x < WORLD.w / 2);
  for (let i = 0; i < 300; i++) g.state.asteroids.length = 0, g.update(DT, { dir: -1, targetX: null });
  assert.equal(g.state.ship.x, g.state.ship.r);
});

test('seeded spawns are deterministic and removed below screen', () => {
  const a = createGame({ seed: 42 }), b = createGame({ seed: 42 });
  a.state.ship.x = -1e9; // irrelevant; keep ship clamped away
  const keep = (g) => { g.state.ship.y = -1000; };
  keep(a); keep(b);
  run(a, 3); run(b, 3);
  assert.ok(a.state.asteroids.length > 0);
  assert.deepEqual(a.state.asteroids, b.state.asteroids);
  for (const s of a.state.asteroids) assert.ok(s.x >= s.r && s.x <= WORLD.w - s.r);
  const rng = mulberry32(42), rng2 = mulberry32(42);
  assert.equal(rng(), rng2());
  run(a, 30);
  for (const s of a.state.asteroids) assert.ok(s.y - s.r <= WORLD.h);
  assert.ok(a.state.asteroids.length < 200);
});

test('asteroid on ship ends game', () => {
  const g = createGame({ seed: 1 });
  const s = g.state.ship;
  g.state.asteroids.push({ x: s.x, y: s.y, r: 20, vy: 0, seed: 1, rot: 0 });
  g.update(DT, { dir: 0, targetX: null });
  assert.equal(g.state.mode, 'gameover');
});

test('score is 10 after 10 s and frozen after game over', () => {
  const g = createGame({ seed: 1 });
  g.state.ship.y = -1000;
  run(g, 10);
  assert.equal(g.state.score, 10);
  g.state.mode = 'gameover';
  run(g, 5);
  assert.equal(g.state.score, 10);
});

test('speed ramps and is capped', () => {
  const g = createGame({ seed: 1 });
  g.state.ship.y = -1000;
  const s0 = g.state.speed;
  run(g, 60);
  assert.ok(g.state.speed > s0);
  run(g, 940);
  assert.ok(g.state.speed <= MAX_SPEED);
  assert.equal(g.state.speed, MAX_SPEED);
});

test('restart resets', () => {
  const g = createGame({ seed: 1 });
  g.state.ship.y = -1000;
  run(g, 5);
  g.restart();
  assert.equal(g.state.score, 0);
  assert.equal(g.state.asteroids.length, 0);
  assert.equal(g.state.speed, START_SPEED);
  assert.equal(g.state.mode, 'playing');
});
