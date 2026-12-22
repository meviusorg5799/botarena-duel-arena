// main.js — BotArena entry point: five screens (Arena, Replay,
// Leaderboard, Compare, Developer) over one shared duel state. Static
// files only, no network, no build step. Demo/deep-link query params:
// ?screen=arena|replay|leaderboard|compare|developer
// &botA=<id>&botB=<id>&seed=<seed>&step=<0..59>&x=<id>&y=<id>

import { renderArenaScreen } from './arena.js';
import { renderReplayScreen } from './replay.js';
import { renderLeaderboardScreen } from './leaderboard.js';
import { renderCompareScreen } from './compare.js';
import { renderDeveloperScreen } from './developer.js';
import { h } from './ui.js';

const SCREENS = [
  ['arena', 'Arena', renderArenaScreen],
  ['replay', 'Replay', renderReplayScreen],
  ['leaderboard', 'Leaderboard', renderLeaderboardScreen],
  ['compare', 'Compare', renderCompareScreen],
  ['developer', 'Developer', renderDeveloperScreen],
];

const query = new URLSearchParams(location.search);
const ctx = {
  query,
  shared: {
    botAId: query.get('botA') || 'zufall-fix',
    botBId: query.get('botB') || 'taktik-v2',
    seed: query.get('seed') || '424242',
    step: Number.parseInt(query.get('step') ?? '0', 10) || 0,
    duel: null,
    source: 'seed',
  },
  navigate: (screen) => show(screen),
};

let currentCleanup = () => {};
const screenEl = document.getElementById('screen');
const tabsEl = document.getElementById('tabs');
const tabButtons = new Map();

function show(screenId) {
  const found = SCREENS.find(([id]) => id === screenId) ?? SCREENS[0];
  currentCleanup();
  for (const [id, btn] of tabButtons) btn.classList.toggle('active', id === found[0]);
  const { el, cleanup } = found[2](ctx);
  currentCleanup = cleanup ?? (() => {});
  screenEl.replaceChildren(el);
  document.title = `BOTARENA — ${found[1]}`;
}

for (const [id, label] of SCREENS) {
  const btn = h('button', null, label);
  btn.addEventListener('click', () => show(id));
  tabButtons.set(id, btn);
  tabsEl.append(btn);
}

document.getElementById('rules-footer').innerHTML =
  '<b>Rules:</b> 30 orders (size 1–5, ceiling 8–28) · each bot 24 capacity per playing · ' +
  'sealed integer bid or pass · valid only if bid &gt; cost (3/unit), bid ≤ ceiling and capacity suffices · ' +
  '<b>lowest valid bid wins</b> · equal bids: <b>seat A</b> (fixed tie priority) · winner spends capacity, ' +
  'earns bid − cost · no valid bid: order to nobody · sequence played twice with seats swapped · ' +
  'higher total wins the duel, equal totals draw.';

show(query.get('screen') || 'arena');
