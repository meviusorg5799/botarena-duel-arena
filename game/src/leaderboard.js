// leaderboard.js — Screen 3, Leaderboard: round-robin of all built-in
// bots. Every pair meets on a fixed seed set in both seat orders (each duel
// itself plays the 30 orders twice with seats swapped). Wins, draws,
// losses, league points (3 per win, 1 per draw) and average duel score.

import { runLeaderboard } from './engine.js';
import { BOT_REGISTRY, botById, botDisplayName } from './bots.js';
import { h } from './ui.js';

/** Fixed seed set for the league — stated on screen, never changes. */
export const LEADERBOARD_SEEDS = [101, 202, 303];

/** Screen 3: round-robin league table of all built-in bots. */
export function renderLeaderboardScreen() {
  const { rows, duelsPlayed } = runLeaderboard(BOT_REGISTRY, LEADERBOARD_SEEDS);

  const head = h('tr', null, [
    h('th', null, '#  BOT'), h('th', null, 'PLAYED'), h('th', null, 'W'),
    h('th', null, 'D'), h('th', null, 'L'), h('th', null, 'POINTS'),
    h('th', null, 'AVG SCORE'), h('th', null, 'SCORE FOR–AGAINST'),
  ]);
  const body = rows.map((row, i) => {
    const bot = botById(row.botId);
    return h('tr', i === 0 ? 'first' : null, [
      h('td', 'bot', [
        document.createTextNode(`${i + 1}. ${botDisplayName(bot)}${i === 0 ? ' ' : ''}`),
        i === 0 ? h('span', 'crown', '♛') : null,
        h('span', 'tag', bot.tagline),
      ]),
      h('td', null, String(row.played)),
      h('td', null, String(row.wins)),
      h('td', null, String(row.draws)),
      h('td', null, String(row.losses)),
      h('td', 'pts', String(row.points)),
      h('td', null, row.avgScore.toFixed(1)),
      h('td', null, `${row.scoreFor}–${row.scoreAgainst}`),
    ]);
  });
  const table = h('table', 'league', [h('thead', null, head), h('tbody', null, body)]);

  const champion = botById(rows[0].botId);
  const side = h('aside', 'side-panel', [
    h('h3', null, 'HOW THE LEAGUE RUNS'),
    h('p', null, [
      'All ', h('b', null, `${BOT_REGISTRY.length} built-in bots`),
      ', every pair, on the fixed seed set ',
      h('b', null, LEADERBOARD_SEEDS.join(' · ')),
      ', in ', h('b', null, 'both seat orders'),
      ' — and each duel already swaps seats for its second playing.',
    ]),
    h('div', 'big-stat', [`${duelsPlayed}`, h('span', 'unit', ' duels played')]),
    h('p', null, [
      'League points: ', h('b', null, '3 per win, 1 per draw'),
      '. Sorted by points, then average duel score. Fully deterministic — ',
      'this table is identical on every load.',
    ]),
    h('p', null, [
      'Current champion: ', h('b', null, botDisplayName(champion)),
      ` with ${rows[0].points} points from ${rows[0].wins} wins.`,
    ]),
  ]);

  return {
    el: h('div', null, [
      h('h2', 'screen-title', 'Leaderboard — round-robin league'),
      h('div', 'screen-sub', [
        'Every pair of bots, both seat orders, fixed seeds ',
        h('b', null, LEADERBOARD_SEEDS.join(', ')),
        ` — ${duelsPlayed} duels, 3 points per win, 1 per draw.`,
      ]),
      h('div', 'two-col', [table, side]),
    ]),
    cleanup: () => {},
  };
}
