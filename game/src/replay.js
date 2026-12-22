// replay.js — Screen 2, Replay: open any finished duel from its seed (or
// from an imported duel log) and step through every one of the 60 orders,
// with a why-won/lost explanation per order: lower bid, tie seat priority,
// invalid bid (at-or-below cost / over ceiling / no capacity), pass, or
// nobody. The seed and the duel-log hash stay in large type at the top.

import { createDuelViewer } from './arena.js';
import { h } from './ui.js';

/** Screen 2: step-by-step replay of a finished duel, from its seed. */
export function renderReplayScreen(ctx) {
  const viewer = createDuelViewer(ctx, 'replay');
  const wrap = h('div', null, [
    h('h2', 'screen-title', 'Replay — every order, explained'),
    viewer.el,
  ]);
  return { el: wrap, cleanup: viewer.cleanup };
}
