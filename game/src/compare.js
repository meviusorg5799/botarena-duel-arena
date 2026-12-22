// compare.js — Screen 4, Version comparison: bot version X and version Y
// face the same three opponents on the same seeds, in both seat orders.
// Shows the summary difference and lists every individual order whose
// result changed between the two versions.

import { compareBotVersions } from './engine.js';
import { botById, botDisplayName } from './bots.js';
import { h, botSelect, nameOfBotId } from './ui.js';

/** Fixed opponents and seed set for a fair version comparison. */
export const COMPARE_OPPONENT_IDS = ['sprint', 'marge', 'sniper'];
export const COMPARE_SEEDS = [101, 202, 303, 404];

function outcomeText(outcome, profit, bid) {
  const bidText = bid === null ? 'pass' : `bid ${bid}`;
  if (outcome === 'won') return `WON +${profit} (${bidText})`;
  if (outcome === 'lost') return `lost (${bidText})`;
  return `nobody (${bidText})`;
}

/** Screen 4: compare two bot versions on identical tasks. */
export function renderCompareScreen(ctx) {
  const state = {
    xId: ctx.query.get('x') || 'taktik-v1',
    yId: ctx.query.get('y') || 'taktik-v2',
  };
  const root = h('div');

  function render() {
    const botX = botById(state.xId);
    const botY = botById(state.yId);
    const opponents = COMPARE_OPPONENT_IDS.map(botById);
    const result = compareBotVersions(botX, botY, opponents, COMPARE_SEEDS);
    const deltaPoints = result.y.summary.points - result.x.summary.points;
    const deltaAvg = result.y.summary.avgScore - result.x.summary.avgScore;

    const versionCard = (bot, side, cls, label) => h('section', `version-card ${cls}`, [
      h('div', 'seat', label),
      h('div', 'vname', botDisplayName(bot)),
      h('div', 'vstats', [
        h('div', null, [`record `, h('b', null, `${side.summary.wins}W ${side.summary.draws}D ${side.summary.losses}L`),
          ` in ${side.summary.played} duels`]),
        h('div', null, [`league points `, h('b', null, String(side.summary.points))]),
        h('div', null, [`average score `, h('b', null, side.summary.avgScore.toFixed(1)),
          ` · total `, h('b', null, String(side.summary.scoreFor))]),
      ]),
    ]);

    const oppRows = opponents.map((opp, i) => {
      const xo = result.x.perOpponent[i];
      const yo = result.y.perOpponent[i];
      return h('tr', null, [
        h('td', 'bot', `vs ${botDisplayName(opp)}`),
        h('td', null, `${xo.wins}W ${xo.draws}D ${xo.losses}L`),
        h('td', null, `${xo.scoreFor}–${xo.scoreAgainst}`),
        h('td', null, `${yo.wins}W ${yo.draws}D ${yo.losses}L`),
        h('td', null, `${yo.scoreFor}–${yo.scoreAgainst}`),
      ]);
    });
    const oppTable = h('table', 'league', [
      h('thead', null, h('tr', null, [
        h('th', null, 'OPPONENT'),
        h('th', null, `${botDisplayName(botX).toUpperCase()} RECORD`),
        h('th', null, 'SCORE'),
        h('th', null, `${botDisplayName(botY).toUpperCase()} RECORD`),
        h('th', null, 'SCORE'),
      ])),
      h('tbody', null, oppRows),
    ]);

    const changedRows = result.changedOrders.slice(0, 60).map((c) => h('div', 'changed-row', [
      h('span', 'where',
        `vs ${nameOfBotId(c.opponentId)} · seed ${c.seed} · ${c.seatOrder === 'asA' ? 'as seat A' : 'as seat B'} · playing ${c.playing} order ${c.index + 1} (size ${c.order.size}, ceiling ${c.order.ceiling})`),
      h('span', 'from', outcomeText(c.xOutcome, c.xProfit, c.xBid)),
      h('span', 'arrow', '→'),
      h('span', 'to', outcomeText(c.yOutcome, c.yProfit, c.yBid)),
    ]));

    root.replaceChildren(
      h('h2', 'screen-title', 'Version comparison — same tasks, two bots'),
      h('div', 'screen-sub', [
        'Same three opponents (',
        h('b', null, opponents.map(botDisplayName).join(', ')),
        '), same seeds (',
        h('b', null, COMPARE_SEEDS.join(', ')),
        '), both seat orders — only the version changes.',
      ]),
      h('div', 'controls', [
        h('label', null, 'Version X'),
        botSelect(state.xId, (id) => { state.xId = id; render(); }),
        h('label', null, 'Version Y'),
        botSelect(state.yId, (id) => { state.yId = id; render(); }),
        h('span', 'spacer'),
        h('span', 'rules-strip', [
          h('b', null, `${result.changedOrders.length}`),
          ` of ${result.totalOrdersCompared} orders changed result`,
        ]),
      ]),
      h('div', 'compare-grid', [
        versionCard(botX, result.x, 'x', 'VERSION X'),
        h('div', 'delta-card', [
          h('div', 'delta', `${deltaPoints >= 0 ? '+' : ''}${deltaPoints}`),
          h('div', 'delta-lbl', 'LEAGUE POINTS Y − X'),
          h('div', 'delta-lbl', `avg score ${deltaAvg >= 0 ? '+' : ''}${deltaAvg.toFixed(1)}`),
        ]),
        versionCard(botY, result.y, 'y', 'VERSION Y'),
      ]),
      oppTable,
      h('div', 'strip-lbl', `ORDERS WHERE THE RESULT CHANGED (${result.changedOrders.length}) — X RESULT → Y RESULT`),
      h('div', 'changed-list', changedRows.length
        ? changedRows
        : [h('div', 'changed-row', 'No order changed — the two versions play identically on these tasks.')]),
    );
  }

  render();
  return { el: root, cleanup: () => {} };
}
