// arena.js — Screen 1, Arena / live duel: choose bot A, bot B and a seed,
// then play the duel order by order with both sealed bids revealed, the
// winner highlighted, capacity bars and running scores. Play / pause /
// step forward / step back / speed. Also exports the shared duel viewer
// that the Replay screen reuses with its why-won/lost explanation.

import { runDuel, verifyDeterminism, explainOrder } from './engine.js';
import { botById } from './bots.js';
import {
  h, botSelect, seedHashBanner, botDuelCard, orderCard, orderStrip,
  transportControls, nameOfBotId,
} from './ui.js';

/** Make sure ctx.shared holds the duel for the chosen bots + seed. */
export function ensureSharedDuel(ctx) {
  const s = ctx.shared;
  if (!s.duel || s.duel.botAId !== s.botAId || s.duel.botBId !== s.botBId
      || String(s.duel.seed) !== String(s.seed)) {
    s.duel = runDuel(botById(s.botAId), botById(s.botBId), s.seed);
    s.source = 'seed';
  }
  return s.duel;
}

/**
 * The order-by-order duel viewer shared by Arena and Replay.
 * mode 'arena': bot/seed pickers + playback. mode 'replay': open-from-seed
 * controls + a why-won/lost explanation for every order.
 */
export function createDuelViewer(ctx, mode) {
  const s = ctx.shared;
  let duel = ensureSharedDuel(ctx);
  let step = Math.max(0, Math.min(59, s.step ?? 0));
  let playing = false;
  let speed = 800;
  let timer = null;
  let verifyResult = null;
  const root = h('div');

  const stopTimer = () => { if (timer) { clearInterval(timer); timer = null; } playing = false; };
  const startTimer = () => {
    stopTimer();
    playing = true;
    timer = setInterval(() => {
      if (step >= 59) { stopTimer(); render(); return; }
      step++; s.step = step; render();
    }, speed);
  };

  function rebuildDuel() {
    s.duel = null;
    duel = ensureSharedDuel(ctx);
    step = 0; s.step = 0; verifyResult = null;
    stopTimer();
    render();
  }

  function controls() {
    const seedInput = h('input', 'seed');
    seedInput.type = 'text';
    seedInput.value = String(s.seed);
    seedInput.setAttribute('aria-label', 'Duel seed');
    const applySeed = () => {
      const v = seedInput.value.trim();
      if (v !== '') { s.seed = v; rebuildDuel(); }
    };
    seedInput.addEventListener('change', applySeed);
    const openBtn = h('button', 'act primary', mode === 'replay' ? 'Open replay' : 'New duel');
    openBtn.addEventListener('click', applySeed);
    const nextSeed = h('button', 'act', 'Next seed →');
    nextSeed.addEventListener('click', () => {
      const n = Number.parseInt(String(s.seed), 10);
      s.seed = String(Number.isNaN(n) ? 1 : n + 1);
      rebuildDuel();
    });
    const verifyBtn = h('button', 'act', 'Verify determinism');
    verifyBtn.addEventListener('click', () => {
      verifyResult = verifyDeterminism(botById(duel.botAId), botById(duel.botBId), duel.seed, duel.hash);
      render();
    });
    return h('div', 'controls', [
      h('label', null, mode === 'replay' ? 'Replay bot A' : 'Bot A'),
      botSelect(s.botAId, (id) => { s.botAId = id; rebuildDuel(); }),
      h('label', null, 'vs Bot B'),
      botSelect(s.botBId, (id) => { s.botBId = id; rebuildDuel(); }),
      h('label', null, 'Seed'),
      seedInput, openBtn, nextSeed,
      h('span', 'spacer'),
      verifyBtn,
    ]);
  }

  function render() {
    const entry = duel.entries[step];
    const final = step === 59;
    const resultLine = duel.winnerBotId === null
      ? `DUEL DRAW ${duel.totals[duel.botAId]} – ${duel.totals[duel.botBId]}`
      : `${nameOfBotId(duel.winnerBotId).toUpperCase()} WINS THE DUEL ${duel.totals[duel.botAId]} – ${duel.totals[duel.botBId]}`;
    root.replaceChildren(
      seedHashBanner(duel, verifyResult),
      controls(),
      h('div', 'duel-grid', [
        botDuelCard(entry, 'A', duel),
        orderCard(entry),
        botDuelCard(entry, 'B', duel),
      ]),
      h('div', 'why', [
        h('span', 'why-lbl', mode === 'replay'
          ? `WHY — PLAYING ${entry.playing}, ORDER ${entry.index + 1} OF 30`
          : 'SEALED BIDS REVEALED'),
        document.createTextNode(
          (mode === 'replay' ? explainOrder(entry, nameOfBotId) : explainOrder(entry, nameOfBotId))
          + (final ? `  ${resultLine}.` : '')),
      ]),
      transportControls({
        step, total: 60, playing, speed,
        onStep: (n) => { stopTimer(); step = n; s.step = n; render(); },
        onTogglePlay: () => { if (playing) { stopTimer(); render(); } else { if (step >= 59) step = 0; startTimer(); render(); } },
        onSpeed: (v) => { speed = v; if (playing) startTimer(); render(); },
      }),
      orderStrip(duel, step, (n) => { stopTimer(); step = n; s.step = n; render(); }),
    );
  }

  render();
  return { el: root, cleanup: stopTimer };
}

/** Screen 1: Arena / live duel. */
export function renderArenaScreen(ctx) {
  const viewer = createDuelViewer(ctx, 'arena');
  const wrap = h('div', null, [
    h('h2', 'screen-title', 'Arena — live duel'),
    viewer.el,
  ]);
  return { el: wrap, cleanup: viewer.cleanup };
}
