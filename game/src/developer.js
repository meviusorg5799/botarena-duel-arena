// developer.js — Screen 5, Developer page: the bot interface (a bot is a
// JavaScript function that receives the visible state and returns an
// integer bid or null to pass), how to add your own bot, and JSON export /
// import of a full duel log. An imported log replays on the Replay screen.

import { duelLogHash } from './hash.js';
import { BOT_REGISTRY, botDisplayName } from './bots.js';
import { ensureSharedDuel } from './arena.js';
import { h } from './ui.js';

/** The bot interface, as shown on the Developer page. */
export const BOT_INTERFACE_EXAMPLE = `// A bot is a JavaScript function. The engine calls bid(state)
// once per order with ONLY the visible state, and the bot returns
// an integer bid — or null to pass. No opponent bid, capacity or
// score is ever visible. Bots must be deterministic.

const myBot = {
  id: 'my-bot', name: 'MyBot', version: 'v1',
  tagline: 'MY STRATEGY',
  strategy: 'What this bot tries to do, in one sentence.',
  bid(state) {
    // state.order.size      1..5 capacity units needed
    // state.order.ceiling   8..28, the most it can pay
    // state.cost            3 * size (your delivery cost)
    // state.capacityLeft    your remaining capacity (of 24)
    // state.orderIndex      0..29, state.ordersLeft 30..1
    // state.playing         1 or 2, state.seat 'A' or 'B'
    // state.random          deterministic value in [0, 1)
    const margin = state.order.ceiling - state.cost;
    if (margin < 4) return null;          // pass: too thin
    return state.cost + Math.round(margin * 0.4);
  },
};
// A bid counts only if: integer, bid > cost, bid <= ceiling,
// and capacityLeft >= size. Lowest valid bid wins the order;
// equal bids go to seat A; no valid bid = order to nobody.`;

/** Export a full duel log as pretty JSON (seed, orders, all 60 entries). */
export function exportDuelLogJson(duel) {
  return JSON.stringify(duel, null, 2);
}

/**
 * Import and validate a duel log JSON. Checks the format tag, the 30 orders
 * and 60 entries, the shape of every entry, and that the embedded hash
 * matches the log contents, so a tampered, truncated or hand-edited log is
 * rejected with a specific reason instead of crashing the Replay screen or
 * being replayed as if it were real. The hash is the determinism proof:
 * same seed + same two bots always re-exports a log with the same hash.
 */
export function importDuelLogJson(text) {
  let duel;
  try {
    duel = JSON.parse(text);
  } catch (err) {
    throw new Error(`not valid JSON (${err.message})`);
  }
  if (!duel || typeof duel !== 'object' || duel.format !== 'botarena-duel/v1') {
    throw new Error('missing format tag "botarena-duel/v1"');
  }
  if (!duel.botAId || !duel.botBId || duel.seed === undefined) {
    throw new Error('log is missing bot ids or seed');
  }
  if (!Array.isArray(duel.orders) || duel.orders.length !== 30) {
    throw new Error(`expected 30 orders, got ${duel.orders?.length ?? 'none'}`);
  }
  if (!Array.isArray(duel.entries) || duel.entries.length !== 60) {
    throw new Error(`expected 60 order entries (30 orders x 2 playings), got ${duel.entries?.length ?? 'none'}`);
  }
  for (const [i, e] of duel.entries.entries()) {
    const seatOk = (s) => s && typeof s.botId === 'string'
      && (s.bid === null || Number.isInteger(s.bid))
      && typeof s.valid === 'boolean'
      && Number.isFinite(s.capacityAfter) && Number.isFinite(s.scoreAfter);
    if (!e || !e.order || !Number.isInteger(e.order.size) || !Number.isInteger(e.order.ceiling)
        || !seatOk(e.seatA) || !seatOk(e.seatB)
        || ![1, 2].includes(e.playing) || !Number.isInteger(e.index)) {
      throw new Error(`entry ${i + 1} is malformed (order, seats, playing or index)`);
    }
  }
  if (!duel.totals || !Number.isFinite(duel.totals[duel.botAId])
      || !Number.isFinite(duel.totals[duel.botBId])) {
    throw new Error('log totals are missing or not numbers for both bots');
  }
  if (typeof duel.hash !== 'string' || !/^[0-9a-f]{8}$/.test(duel.hash)) {
    throw new Error('log hash is missing or not 8 hex digits');
  }
  const recomputed = duelLogHash(duel);
  if (duel.hash !== recomputed) {
    throw new Error(`hash mismatch: log says #${duel.hash}, contents hash to #${recomputed} — the log was edited after export`);
  }
  return duel;
}

/** Download text as a file (export button). */
function downloadTextFile(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = h('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Screen 5: bot interface docs, add-a-bot guide, duel-log export/import. */
export function renderDeveloperScreen(ctx) {
  const duel = ensureSharedDuel(ctx);
  const status = h('div', 'status-line');
  const textarea = h('textarea', 'log');
  textarea.placeholder = 'Duel log JSON appears here on export — or paste a log here and import it.';
  textarea.setAttribute('aria-label', 'Duel log JSON');

  const setStatus = (msg, ok) => {
    status.textContent = msg;
    status.className = `status-line ${ok ? 'ok' : 'err'}`;
  };

  const exportBtn = h('button', 'act primary', 'Export current duel log (JSON)');
  exportBtn.addEventListener('click', () => {
    const current = ensureSharedDuel(ctx);
    const json = exportDuelLogJson(current);
    textarea.value = json;
    downloadTextFile(`botarena-duel-seed-${current.seed}-${current.hash}.json`, json);
    setStatus(`Exported seed ${current.seed}, log hash #${current.hash} (${json.length} bytes).`, true);
  });

  const doImport = (text) => {
    try {
      const imported = importDuelLogJson(text);
      ctx.shared.duel = imported;
      ctx.shared.botAId = imported.botAId;
      ctx.shared.botBId = imported.botBId;
      ctx.shared.seed = imported.seed;
      ctx.shared.step = 0;
      ctx.shared.source = 'import';
      setStatus(`Imported seed ${imported.seed}, hash #${imported.hash} — opening Replay…`, true);
      ctx.navigate('replay');
    } catch (err) {
      setStatus(`Import failed: ${err.message}`, false);
    }
  };

  const importBtn = h('button', 'act', 'Import pasted log → Replay');
  importBtn.addEventListener('click', () => doImport(textarea.value));

  const fileInput = h('input');
  fileInput.type = 'file';
  fileInput.accept = '.json,application/json';
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (file) doImport(await file.text());
  });

  const strategyCards = BOT_REGISTRY.map((bot) => h('article', 'strategy-card', [
    h('div', 'sname', botDisplayName(bot)),
    h('div', 'stag', bot.tagline),
    h('p', null, bot.strategy),
  ]));

  return {
    el: h('div', null, [
      h('h2', 'screen-title', 'Developer — write your own bot'),
      h('div', 'screen-sub', [
        'A bot is one JavaScript function: ',
        h('b', null, 'visible state in, integer bid or pass out'),
        '. Add it to ', h('b', null, 'game/src/bots.js'),
        ' and to BOT_REGISTRY, and it appears in every picker, the league and comparisons.',
      ]),
      h('div', 'dev-grid', [
        h('section', null, [
          h('div', 'strip-lbl', 'THE BOT INTERFACE'),
          h('pre', 'code', BOT_INTERFACE_EXAMPLE),
        ]),
        h('section', null, [
          h('div', 'strip-lbl', `DUEL LOG EXPORT / IMPORT — CURRENT: SEED ${duel.seed} · #${duel.hash}`),
          textarea,
          h('div', 'controls', [exportBtn, importBtn]),
          h('div', 'controls', [h('label', null, '…or import from file'), fileInput]),
          status,
          h('div', 'side-panel', [
            h('h3', null, 'DETERMINISM'),
            h('p', null, [
              'Orders come from the seed via a seeded PRNG (mulberry32); bots see a deterministic ',
              h('b', null, 'state.random'),
              '. The log hash is FNV-1a over the canonical log text. Same seed + same bots = ',
              h('b', null, 'byte-identical log and hash'),
              ', verified by the button on the Arena and Replay screens and by the import hash check.',
            ]),
          ]),
        ]),
      ]),
      h('div', 'strip-lbl', 'BUILT-IN REFERENCE BOTS'),
      h('div', 'bot-cards', strategyCards),
    ]),
    cleanup: () => {},
  };
}
