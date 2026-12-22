// ui.js — shared building blocks for the five BotArena screens: element
// helper, seed+hash banner, bot duel cards, capacity bars, order strips.

import { BOT_REGISTRY, botDisplayName } from './bots.js';
import { START_CAPACITY, orderCost, bidReasonText } from './engine.js';

/** Create an element: h('div', 'class-name', 'text' | [children]). */
export function h(tag, className, content) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  const add = (child) => {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) { child.forEach(add); return; }
    el.append(child);
  };
  add(content);
  return el;
}

/** Display name for a bot id, tolerating imported logs with unknown bots. */
export function nameOfBotId(botId) {
  const bot = BOT_REGISTRY.find((b) => b.id === botId);
  return bot ? botDisplayName(bot) : botId;
}

/** Strategy tagline for a bot id ('' for unknown imported bots). */
export function tagOfBotId(botId) {
  return BOT_REGISTRY.find((b) => b.id === botId)?.tagline ?? 'IMPORTED BOT';
}

/** A <select> of all built-in bots with one preselected. */
export function botSelect(selectedId, onChange) {
  const sel = h('select');
  for (const bot of BOT_REGISTRY) {
    const opt = h('option', null, botDisplayName(bot));
    opt.value = bot.id;
    if (bot.id === selectedId) opt.selected = true;
    sel.append(opt);
  }
  if (onChange) sel.addEventListener('change', () => onChange(sel.value));
  return sel;
}

/**
 * The big SEED + LOG HASH banner. Set in ~46px type so the seed and the
 * duel-log hash stay readable even in a small screenshot.
 */
export function seedHashBanner(duel, verifyResult) {
  const left = h('div', 'seedhash', [
    h('span', 'lbl', 'SEED '),
    h('span', 'seed', String(duel.seed)),
    h('span', 'lbl', '  LOG HASH '),
    h('span', 'hash', `#${duel.hash}`),
  ]);
  const right = h('div', 'verify');
  if (verifyResult) {
    right.append(
      h('div', 'ok', verifyResult.ok ? '✓ DETERMINISM VERIFIED' : '✗ HASH MISMATCH'),
      h('div', 'sub', `re-ran seed ${duel.seed}: hash #${verifyResult.hash} ${verifyResult.ok ? 'identical' : 'differs'}`),
    );
  } else {
    right.append(
      h('div', 'ok', 'DETERMINISTIC REPLAY'),
      h('div', 'sub', 'same seed + same bots = same duel log, every run'),
    );
  }
  return h('div', 'banner', [left, right]);
}

/** Capacity bar with numeric "left / 24" label. */
export function capacityBar(capacityLeft) {
  const pct = Math.max(0, Math.min(100, (capacityLeft / START_CAPACITY) * 100));
  const fill = h('div', 'cap-fill');
  fill.style.width = `${pct}%`;
  return h('div', 'cap-row', [
    h('span', 'cap-lbl', 'CAPACITY'),
    h('div', 'cap-bar', fill),
    h('span', 'cap-num', `${capacityLeft} / ${START_CAPACITY}`),
  ]);
}

/** Validity chips for one bid: above cost? under ceiling? capacity? */
export function validityChips(seatLog, order) {
  const cost = orderCost(order);
  if (seatLog.bid === null) return h('div', null, h('span', 'chip no', 'PASS — no bid'));
  const chips = [
    h('span', `chip ${seatLog.bid > cost ? 'ok' : 'no'}`,
      `${seatLog.bid > cost ? '✓' : '✗'} bid ${seatLog.bid} > cost ${cost}`),
    h('span', `chip ${seatLog.bid <= order.ceiling ? 'ok' : 'no'}`,
      `${seatLog.bid <= order.ceiling ? '✓' : '✗'} ≤ ceiling ${order.ceiling}`),
    h('span', `chip ${seatLog.capacityBefore >= order.size ? 'ok' : 'no'}`,
      `${seatLog.capacityBefore >= order.size ? '✓' : '✗'} cap ${seatLog.capacityBefore} ≥ size ${order.size}`),
  ];
  if (!seatLog.valid) chips.push(h('span', 'chip no', bidReasonText(seatLog.reason, order)));
  return h('div', null, chips);
}

/**
 * One bot's card for a single order: seat, huge name, huge revealed bid,
 * validity chips, capacity bar, running score. Winner gets a badge + glow.
 */
export function botDuelCard(entry, seat /* 'A' | 'B' */, duel) {
  const log = seat === 'A' ? entry.seatA : entry.seatB;
  const isWinner = entry.winnerSeat === seat;
  const card = h('section', `bot-card seat-${seat.toLowerCase()}${isWinner ? ' winner' : ''}`);
  card.append(
    h('div', 'seat', `SEAT ${seat}${seat === 'A' ? ' · TIE PRIORITY' : ''} · ${tagOfBotId(log.botId).split('·')[0].trim()}`),
    h('div', 'name', nameOfBotId(log.botId)),
    h('div', 'bid-row', [
      h('span', 'bid-lbl', 'BID'),
      log.bid === null
        ? h('span', 'bid pass', 'PASS')
        : h('span', 'bid', String(log.bid)),
      h('div', 'chips-col', validityChips(log, entry.order)),
    ]),
    capacityBar(log.capacityAfter),
    h('div', 'score-row', [
      h('span', 'score-lbl', 'SCORE'),
      h('span', 'score', String(log.scoreAfter)),
      h('span', 'score-sub', `duel total ${duel.totals[log.botId]}`),
      isWinner ? h('span', 'win-badge', `WINS ORDER +${entry.profit}`) : null,
    ]),
  );
  return card;
}

/** The centre order card: playing, order number, size pips, ceiling, cost. */
export function orderCard(entry) {
  const { order } = entry;
  const verdict = entry.winnerSeat === null
    ? h('div', 'verdict nobody', 'NO VALID BID —\nORDER TO NOBODY')
    : h('div', 'verdict', `${nameOfBotId(entry.winnerBotId).toUpperCase()} WINS\n+${entry.profit} POINTS`);
  verdict.style.whiteSpace = 'pre-line';
  return h('section', 'order-card', [
    h('div', 'playing', entry.playing === 1 ? 'PLAYING 1/2 · SEATS AS CHOSEN' : 'PLAYING 2/2 · SEATS SWAPPED'),
    h('div', 'order-no', `ORDER ${entry.index + 1} / 30`),
    h('div', 'pips', '●'.repeat(order.size) + '○'.repeat(5 - order.size)),
    h('div', 'fact', [`size `, h('b', null, String(order.size)), ` capacity units`]),
    h('div', 'fact', [`ceiling `, h('b', null, String(order.ceiling)), ` · cost `, h('b', null, String(orderCost(order)))]),
    verdict,
  ]);
}

/**
 * Two strips of 30 cells (one per playing) coloured by order winner;
 * clicking a cell jumps to that order. step is 0..59.
 */
export function orderStrip(duel, step, onPick) {
  const wrap = h('div');
  for (const playing of [1, 2]) {
    wrap.append(h('div', 'strip-lbl',
      playing === 1 ? 'PLAYING 1 ORDERS — CYAN SEAT A WON · AMBER SEAT B WON · GREY NOBODY'
        : 'PLAYING 2 ORDERS — SEATS SWAPPED, SAME 30 ORDERS'));
    const strip = h('div', 'order-strip');
    for (let i = 0; i < 30; i++) {
      const idx = (playing - 1) * 30 + i;
      const e = duel.entries[idx];
      const cls = e.winnerSeat === 'A' ? 'won-a' : e.winnerSeat === 'B' ? 'won-b' : 'nobody';
      const cell = h('button', `cell ${cls}${idx === step ? ' current' : ''}`, String(i + 1));
      cell.title = `Playing ${playing}, order ${i + 1}: ${e.winnerSeat ? `${nameOfBotId(e.winnerBotId)} +${e.profit}` : 'nobody'}`;
      cell.addEventListener('click', () => onPick(idx));
      strip.append(cell);
    }
    wrap.append(strip);
  }
  return wrap;
}

/** Transport controls: start / back / play-pause / forward / end + label. */
export function transportControls({ step, total, playing, onStep, onTogglePlay, speed, onSpeed }) {
  const btn = (label, fn, title) => {
    const b = h('button', null, label);
    b.title = title;
    b.addEventListener('click', fn);
    return b;
  };
  const wrap = h('div', 'transport', [
    btn('⏮', () => onStep(0), 'First order'),
    btn('◀', () => onStep(Math.max(0, step - 1)), 'Step back'),
    btn(playing ? '⏸' : '▶', onTogglePlay, playing ? 'Pause' : 'Play'),
    btn('▶|', () => onStep(Math.min(total - 1, step + 1)), 'Step forward'),
    btn('⏭', () => onStep(total - 1), 'Last order'),
    h('span', 'step-lbl', `order ${step + 1} / ${total}`),
  ]);
  if (onSpeed) {
    const sel = h('select');
    for (const [v, label] of [[1600, '0.5× speed'], [800, '1× speed'], [350, '2× speed'], [140, '4× speed']]) {
      const o = h('option', null, label);
      o.value = String(v);
      if (v === speed) o.selected = true;
      sel.append(o);
    }
    sel.addEventListener('change', () => onSpeed(Number(sel.value)));
    wrap.append(h('span', 'cap-lbl', 'SPEED'), sel);
  }
  return wrap;
}
