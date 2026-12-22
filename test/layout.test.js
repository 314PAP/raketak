import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { computeLayout } from '../src/layout.js';
import { makeQaHook } from '../src/main.js';
import { createGame } from '../src/game.js';

for (const [w, h] of [[390, 844], [1280, 720]]) {
  test(`layout fits ${w}x${h}`, () => {
    const l = computeLayout(w, h);
    assert.ok(l.cssW <= w + 1e-9 && l.cssH <= h + 1e-9);
    assert.ok(Math.abs(l.cssW / l.cssH - 360 / 640) < 1e-9);
    assert.ok(l.offsetX >= 0 && l.offsetY >= 0);
  });
}

test('index.html greps', () => {
  const s = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(s, /<meta name="viewport"/);
  assert.ok(s.includes('touch-action: none'));
  assert.ok(s.includes('window.__pwr_qa'));
});

test('no absolute URLs', () => {
  const dir = new URL('../src/', import.meta.url);
  const files = [new URL('../index.html', import.meta.url)];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const u = new URL(e.name + (e.isDirectory() ? '/' : ''), dir);
    if (e.isDirectory()) {
      for (const f of readdirSync(u)) if (f.endsWith('.js')) files.push(new URL(f, u));
    } else if (e.name.endsWith('.js')) {
      files.push(u);
    }
  }
  for (const f of files) assert.doesNotMatch(readFileSync(f, 'utf8'), /https?:\/\//, String(f));
});

test('qa hook shape', () => {
  const q = makeQaHook(createGame({ seed: 1 }))();
  assert.equal(typeof q.score, 'number');
  assert.equal(q.state, 'playing');
  assert.equal(typeof q.speed, 'number');
});
