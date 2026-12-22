import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput } from '../src/input.js';
import { createGame, DT } from '../src/game.js';

test('keys map to steering', () => {
  const i = createInput();
  assert.equal(i.read().dir, 0);
  i.handleKeyDown({ key: 'ArrowLeft' });
  assert.equal(i.read().dir, -1);
  i.handleKeyDown({ key: 'd' });
  assert.equal(i.read().dir, 0);
  i.handleKeyUp({ key: 'ArrowLeft' });
  assert.equal(i.read().dir, 1);
  i.handleKeyUp({ key: 'D' });
  assert.equal(i.read().dir, 0);
});

test('pointerdown sets target; ship approaches without overshoot', () => {
  const i = createInput();
  i.handlePointer('pointerdown', 300);
  assert.equal(i.read().targetX, 300);
  const g = createGame({ seed: 1 });
  let prev = g.state.ship.x;
  for (let n = 0; n < 200; n++) {
    g.update(DT, i.read());
    const x = g.state.ship.x;
    assert.ok(x <= 300 && x >= prev);
    prev = x;
  }
  assert.equal(g.state.ship.x, 300);
  i.handlePointer('pointerup', 300);
  assert.equal(i.read().targetX, null);
});

test('move without press does not set target; drag does', () => {
  const i = createInput();
  i.handlePointer('pointermove', 50);
  assert.equal(i.read().targetX, null);
  i.handlePointer('pointerdown', 10);
  i.handlePointer('pointermove', 50);
  assert.equal(i.read().targetX, 50);
});

test('Enter/Space restart only on gameover', () => {
  const i = createInput();
  i.handleKeyDown({ key: 'Enter' }, 'playing');
  assert.equal(i.consumeRestart(), false);
  i.handleKeyDown({ key: 'Enter' }, 'gameover');
  assert.equal(i.consumeRestart(), true);
  assert.equal(i.consumeRestart(), false);
  i.handleKeyDown({ key: ' ' }, 'gameover');
  assert.equal(i.consumeRestart(), true);
});
