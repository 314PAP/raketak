import { startArcade, makeQaHook as makeArcadeQaHook } from './engine/controller.js';

export function makeQaHook(game) {
  return makeArcadeQaHook(game);
}

export function start(doc = document, win = window) {
  return startArcade(doc, win);
}
