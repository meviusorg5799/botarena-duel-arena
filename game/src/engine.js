// engine.js — the BotArena duel engine: sealed-bid delivery duels, exactly
// as specified. 30 orders, size 1-5, ceiling 8-28, 24 capacity per bot per
// playing, hidden integer bid or pass, valid only if bid > cost (3/unit),
// bid <= ceiling and capacity suffices. Lowest valid bid wins; on equal
// bids SEAT A has priority (fixed, both playings — the seats swap for the
// second playing, so each bot holds the tie priority once). The winner
// spends the capacity and earns bid - cost. No valid bid: order to nobody.
// The sequence is played twice with seats swapped; higher total wins the
// duel, equal totals are a draw. Pure and deterministic: no DOM, no clock,
// no Math.random.

import { generateOrders, decisionRandom } from './prng.js';
import { duelLogHash } from './hash.js';

export const ORDERS_PER_PLAYING = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const TIE_PRIORITY_SEAT = 'A'; // fixed seat priority on equal bids

/** Cost in points of delivering an order: 3 points per capacity unit. */
export function orderCost(order) {
  return COST_PER_UNIT * order.size;
}

/**
 * Judge one submitted bid. Returns { bid, valid, reason } where reason is
 * 'ok' | 'pass' | 'not-integer' | 'at-or-below-cost' | 'over-ceiling' |
 * 'no-capacity'. A bid is valid only if it is an integer above cost, not
 * above the ceiling, and the bot has enough capacity left.
 */
export function judgeBid(rawBid, order, capacityLeft) {
  if (rawBid === null || rawBid === undefined || rawBid === 'pass') {
    return { bid: null, valid: false, reason: 'pass' };
  }
  const bid = typeof rawBid === 'object' ? rawBid.bid : rawBid;
  if (bid === null || bid === undefined || bid === 'pass') {
    return { bid: null, valid: false, reason: 'pass' };
  }
  if (!Number.isInteger(bid)) return { bid, valid: false, reason: 'not-integer' };
  if (capacityLeft < order.size) return { bid, valid: false, reason: 'no-capacity' };
  if (bid <= orderCost(order)) return { bid, valid: false, reason: 'at-or-below-cost' };
  if (bid > order.ceiling) return { bid, valid: false, reason: 'over-ceiling' };
  return { bid, valid: true, reason: 'ok' };
}

/** Plain-words reason a bid did not count (for the replay explanation). */
export function bidReasonText(reason, order) {
  switch (reason) {
    case 'ok': return 'valid bid';
    case 'pass': return 'passed';
    case 'not-integer': return 'invalid: not an integer';
    case 'at-or-below-cost': return `invalid: at or below cost ${orderCost(order)}`;
    case 'over-ceiling': return `invalid: over ceiling ${order.ceiling}`;
    case 'no-capacity': return 'invalid: not enough capacity left';
    default: return reason;
  }
}

/**
 * Decide one order from the two judged bids. Lowest valid bid wins; equal
 * valid bids go to the fixed tie-priority seat (seat A). No valid bid means
 * the order goes to nobody. Returns 'A' | 'B' | null.
 */
export function decideOrder(seatA, seatB) {
  if (seatA.valid && seatB.valid) {
    if (seatA.bid < seatB.bid) return 'A';
    if (seatB.bid < seatA.bid) return 'B';
    return TIE_PRIORITY_SEAT; // equal bids: fixed seat priority
  }
  if (seatA.valid) return 'A';
  if (seatB.valid) return 'B';
  return null; // nobody
}

/** Why an order ended the way it did, in one sentence, with bot names. */
export function explainOrder(entry, nameOf) {
  const a = entry.seatA, b = entry.seatB;
  const nameA = nameOf(a.botId), nameB = nameOf(b.botId);
  if (entry.winnerSeat === null) {
    return `Nobody wins order ${entry.index + 1}: ${nameA} ${bidReasonText(a.reason, entry.order)}, ` +
      `${nameB} ${bidReasonText(b.reason, entry.order)} — no valid bid, order goes to nobody.`;
  }
  const w = entry.winnerSeat === 'A' ? a : b;
  const l = entry.winnerSeat === 'A' ? b : a;
  const wName = nameOf(w.botId), lName = nameOf(l.botId);
  const earn = `${wName} earns ${w.bid} − cost ${orderCost(entry.order)} = +${entry.profit} and spends ${entry.order.size} capacity.`;
  if (l.valid && l.bid === w.bid) {
    return `Tie at ${w.bid}: seat ${entry.winnerSeat} has fixed tie priority, so ${wName} wins. ${earn}`;
  }
  if (l.valid) {
    return `${wName} bid ${w.bid} < ${lName} bid ${l.bid} — lowest valid bid wins. ${earn}`;
  }
  return `${wName} bid ${w.bid} is the only valid bid (${lName} ${bidReasonText(l.reason, entry.order)}). ${earn}`;
}

/**
 * The visible state a bot receives. Per the rules a bot sees the order size,
 * the price ceiling and its own remaining capacity — never the opponent's
 * bid, capacity or score. orderIndex/ordersLeft/playing are the public
 * schedule; random is a deterministic value in [0,1) for seeded bots.
 */
export function visibleStateForBot({ seed, playing, index, seat, order, capacityLeft }) {
  return {
    order: { size: order.size, ceiling: order.ceiling },
    cost: orderCost(order),
    capacityLeft,
    orderIndex: index,
    ordersLeft: ORDERS_PER_PLAYING - index,
    playing,
    seat,
    random: decisionRandom(seed, playing, index, seat),
  };
}

/**
 * Play one playing (30 orders) with botSeatA in seat A and botSeatB in seat
 * B. Both bots start with 24 capacity. Returns the 30 log entries.
 */
export function runPlaying({ seed, playing, orders, botSeatA, botSeatB }) {
  const seats = [
    { seat: 'A', bot: botSeatA, capacity: START_CAPACITY, score: 0 },
    { seat: 'B', bot: botSeatB, capacity: START_CAPACITY, score: 0 },
  ];
  const entries = [];
  for (let index = 0; index < orders.length; index++) {
    const order = orders[index];
    // Sealed bids: both bots decide from visible state only, then reveal.
    const judged = seats.map((s) => {
      const state = visibleStateForBot({ seed, playing, index, seat: s.seat, order, capacityLeft: s.capacity });
      let raw = null;
      try { raw = s.bot.bid(state); } catch { raw = null; }
      return { ...judgeBid(raw, order, s.capacity), capacityBefore: s.capacity, scoreBefore: s.score };
    });
    const winnerSeat = decideOrder(judged[0], judged[1]);
    let profit = 0;
    if (winnerSeat !== null) {
      const w = seats[winnerSeat === 'A' ? 0 : 1];
      profit = judged[winnerSeat === 'A' ? 0 : 1].bid - orderCost(order);
      w.capacity -= order.size;
      w.score += profit;
    }
    const seatLog = (i) => ({
      botId: seats[i].bot.id,
      bid: judged[i].bid,
      valid: judged[i].valid,
      reason: judged[i].reason,
      capacityBefore: judged[i].capacityBefore,
      capacityAfter: seats[i].capacity,
      scoreBefore: judged[i].scoreBefore,
      scoreAfter: seats[i].score,
    });
    entries.push({
      playing, index, order: { ...order },
      seatA: seatLog(0), seatB: seatLog(1),
      winnerSeat,
      winnerBotId: winnerSeat === null ? null : seats[winnerSeat === 'A' ? 0 : 1].bot.id,
      profit,
    });
  }
  return entries;
}

/**
 * Run a full duel: the seed's 30 orders played twice, seats swapped for the
 * second playing (capacity resets to 24 each playing). Higher total score
 * wins; equal totals are a draw. Returns the complete duel log + its hash.
 */
export function runDuel(botA, botB, seed) {
  const orders = generateOrders(seed, ORDERS_PER_PLAYING);
  const entries = [
    ...runPlaying({ seed, playing: 1, orders, botSeatA: botA, botSeatB: botB }),
    ...runPlaying({ seed, playing: 2, orders, botSeatA: botB, botSeatB: botA }),
  ];
  const totals = { [botA.id]: 0, [botB.id]: 0 };
  const playingTotals = [{}, {}];
  for (const e of entries) {
    if (e.winnerBotId !== null) {
      totals[e.winnerBotId] += e.profit;
      playingTotals[e.playing - 1][e.winnerBotId] =
        (playingTotals[e.playing - 1][e.winnerBotId] ?? 0) + e.profit;
    }
  }
  for (const p of playingTotals) { p[botA.id] ??= 0; p[botB.id] ??= 0; }
  const duel = {
    format: 'botarena-duel/v1',
    seed: String(seed),
    botAId: botA.id,
    botBId: botB.id,
    orders,
    entries,
    playingTotals,
    totals,
    winnerBotId: totals[botA.id] === totals[botB.id] ? null
      : totals[botA.id] > totals[botB.id] ? botA.id : botB.id,
  };
  duel.hash = duelLogHash(duel);
  return duel;
}

/** Re-run a duel from its seed and check the log hash is identical. */
export function verifyDeterminism(botA, botB, seed, expectedHash) {
  const rerun = runDuel(botA, botB, seed);
  return { ok: rerun.hash === expectedHash, hash: rerun.hash, expectedHash };
}

/**
 * Leaderboard: round-robin of all bots. Each pair meets on every seed in
 * both seat orders (A-vs-B and B-vs-A; each duel itself swaps seats for its
 * second playing). Wins/draws/losses, league points 3 per win and 1 per
 * draw, average duel score. Sorted by points, then average score.
 */
export function runLeaderboard(bots, seeds) {
  const table = new Map(bots.map((b) => [b.id, {
    botId: b.id, played: 0, wins: 0, draws: 0, losses: 0,
    points: 0, scoreFor: 0, scoreAgainst: 0,
  }]));
  let duelsPlayed = 0;
  for (let i = 0; i < bots.length; i++) {
    for (let j = i + 1; j < bots.length; j++) {
      for (const seed of seeds) {
        for (const [x, y] of [[bots[i], bots[j]], [bots[j], bots[i]]]) {
          const duel = runDuel(x, y, seed);
          duelsPlayed++;
          for (const bot of [x, y]) {
            const row = table.get(bot.id);
            const other = bot === x ? y : x;
            row.played++;
            row.scoreFor += duel.totals[bot.id];
            row.scoreAgainst += duel.totals[other.id];
            if (duel.winnerBotId === null) { row.draws++; row.points += 1; }
            else if (duel.winnerBotId === bot.id) { row.wins++; row.points += 3; }
            else row.losses++;
          }
        }
      }
    }
  }
  const rows = [...table.values()].map((r) => ({
    ...r, avgScore: r.played ? r.scoreFor / r.played : 0,
  }));
  rows.sort((p, q) => q.points - p.points || q.avgScore - p.avgScore || (p.botId < q.botId ? -1 : 1));
  return { rows, duelsPlayed, seeds: seeds.map(String) };
}

/**
 * Version comparison: bot version X and version Y each face the same three
 * opponents on the same seeds, in both seat orders. Returns per-version
 * summaries, the per-opponent breakdown, and the list of individual orders
 * whose result changed between X and Y (winner from the version bot's point
 * of view, or its profit on that order).
 */
export function compareBotVersions(botX, botY, opponents, seeds) {
  const runSide = (versionBot) => {
    const summary = { botId: versionBot.id, played: 0, wins: 0, draws: 0, losses: 0, points: 0, scoreFor: 0 };
    const perOpponent = [];
    const orderResults = new Map(); // key -> { outcome, profit, entry, opponentId, seed, seatOrder }
    for (const opponent of opponents) {
      const opp = { opponentId: opponent.id, played: 0, wins: 0, draws: 0, losses: 0, scoreFor: 0, scoreAgainst: 0 };
      for (const seed of seeds) {
        for (const seatOrder of ['asA', 'asB']) {
          const duel = seatOrder === 'asA'
            ? runDuel(versionBot, opponent, seed)
            : runDuel(opponent, versionBot, seed);
          summary.played++; opp.played++;
          summary.scoreFor += duel.totals[versionBot.id];
          opp.scoreFor += duel.totals[versionBot.id];
          opp.scoreAgainst += duel.totals[opponent.id];
          if (duel.winnerBotId === null) { summary.draws++; summary.points += 1; opp.draws++; }
          else if (duel.winnerBotId === versionBot.id) { summary.wins++; summary.points += 3; opp.wins++; }
          else { summary.losses++; opp.losses++; }
          for (const e of duel.entries) {
            const key = `${opponent.id}|${seed}|${seatOrder}|${e.playing}|${e.index}`;
            const outcome = e.winnerBotId === null ? 'nobody'
              : e.winnerBotId === versionBot.id ? 'won' : 'lost';
            orderResults.set(key, {
              key, opponentId: opponent.id, seed: String(seed), seatOrder,
              playing: e.playing, index: e.index, order: e.order,
              outcome, profit: outcome === 'won' ? e.profit : 0,
              versionBid: (e.seatA.botId === versionBot.id ? e.seatA : e.seatB).bid,
              opponentBid: (e.seatA.botId === opponent.id ? e.seatA : e.seatB).bid,
            });
          }
        }
      }
      perOpponent.push(opp);
    }
    summary.avgScore = summary.played ? summary.scoreFor / summary.played : 0;
    return { summary, perOpponent, orderResults };
  };
  const x = runSide(botX);
  const y = runSide(botY);
  const changedOrders = [];
  for (const [key, xr] of x.orderResults) {
    const yr = y.orderResults.get(key);
    if (yr && (xr.outcome !== yr.outcome || xr.profit !== yr.profit)) {
      changedOrders.push({ ...xr, xOutcome: xr.outcome, xProfit: xr.profit, xBid: xr.versionBid,
        yOutcome: yr.outcome, yProfit: yr.profit, yBid: yr.versionBid, opponentBidY: yr.opponentBid });
    }
  }
  return {
    botXId: botX.id, botYId: botY.id,
    opponentIds: opponents.map((o) => o.id),
    seeds: seeds.map(String),
    x: { summary: x.summary, perOpponent: x.perOpponent },
    y: { summary: y.summary, perOpponent: y.perOpponent },
    changedOrders,
    totalOrdersCompared: x.orderResults.size,
  };
}
