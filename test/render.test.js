import test from 'node:test';
import assert from 'node:assert/strict';
import { asteroidOutline, createStars, spawnBurst } from '../src/shapes.js';
import { render, gameOverLayout, hitPlayAgain, viewScale } from '../src/render.js';
import { createGame } from '../src/game.js';

const stub = () => {
  const fn = () => new Proxy(function () {}, { get: () => fn(), apply: () => fn(), set: () => true });
  return new Proxy({}, { get: (_, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
};

test('outline deterministic, >= 8 vertices', () => {
  const a = asteroidOutline(7, 30);
  assert.ok(a.length >= 8);
  assert.deepEqual(a, asteroidOutline(7, 30));
  assert.ok(asteroidOutline(3, 30, 4).length >= 8);
  assert.notDeepEqual(a, asteroidOutline(8, 30));
});

test('render runs in playing and gameover', () => {
  const g = createGame({ seed: 1 });
  for (let i = 0; i < 120; i++) g.update(1 / 60, { dir: 0, targetX: null });
  const fx = { stars: createStars(1, 360, 640), particles: spawnBurst(1, 100, 100) };
  const view = { width: 390, height: 844 };
  assert.doesNotThrow(() => render(stub(), g, view, fx));
  g.state.mode = 'gameover';
  assert.doesNotThrow(() => render(stub(), g, view, fx));
  assert.doesNotThrow(() => render(stub(), g, view));
});

test('Play again button >= 44px at 390x844', () => {
  const s = viewScale({ width: 390, height: 844 });
  const b = gameOverLayout().playAgain;
  assert.ok(b.w * s >= 44 && b.h * s >= 44);
  assert.ok(hitPlayAgain(b.x + 1, b.y + 1));
  assert.ok(!hitPlayAgain(0, 0));
});
