// bots.js — the built-in reference bots. A bot is a plain object
// { id, name, tagline, strategy, bid(state) } where bid receives the visible
// state (order size, ceiling, own capacity left, schedule, deterministic
// random) and returns an integer bid or null to pass. All six are
// deterministic: same state, same bid, every time.

/** Clamp a target bid into the valid range, or pass when no valid bid exists. */
function clampToValidBid(target, state) {
  const { order, cost, capacityLeft } = state;
  if (capacityLeft < order.size) return null; // not enough capacity
  if (order.ceiling <= cost) return null; // no bid can beat cost under ceiling
  return Math.min(order.ceiling, Math.max(cost + 1, Math.round(target)));
}

/** Sprint: bids just above cost to win volume — many small profits. */
export function createSprintBot() {
  return {
    id: 'sprint', name: 'Sprint', version: 'v1',
    tagline: 'LOW BIDS · VOLUME',
    strategy: 'Bids low — cost + 38% of the margin — to win almost everything it can carry. Small margin, maximum volume.',
    bid(state) {
      const margin = state.order.ceiling - state.cost;
      return clampToValidBid(state.cost + Math.max(1, Math.round(margin * 0.38)), state);
    },
  };
}

/** Marge: bids for margin — near the ceiling, passes on thin orders. */
export function createMargeBot() {
  return {
    id: 'marge', name: 'Marge', version: 'v1',
    tagline: 'HIGH MARGIN · PATIENT',
    strategy: 'Only plays when the ceiling leaves real margin, then bids cost + 60% of that margin. Wins rarely, earns a lot per win.',
    bid(state) {
      const margin = state.order.ceiling - state.cost;
      if (margin < 6) return null; // not worth the capacity
      return clampToValidBid(state.cost + Math.round(margin * 0.6), state);
    },
  };
}

/**
 * Taktik v1: adapts to remaining capacity and orders left. When capacity is
 * plentiful relative to orders left it bids low; when capacity is scarce it
 * demands more margin and passes on low-value orders.
 */
export function createTaktikV1Bot() {
  return {
    id: 'taktik-v1', name: 'Taktik', version: 'v1',
    tagline: 'ADAPTIVE · CAPACITY-AWARE',
    strategy: 'Compares capacity left with orders left: bids low while capacity is plentiful, raises its price and passes on thin orders as capacity gets scarce.',
    bid(state) {
      const { order, cost, capacityLeft, ordersLeft } = state;
      const density = (order.ceiling - cost) / order.size; // max profit per unit
      const scarcity = capacityLeft / Math.max(1, ordersLeft); // units per order left
      if (scarcity < 0.8 && density < 2.2) return null; // save scarce capacity
      const margin = order.ceiling - cost;
      const share = scarcity > 1.6 ? 0.3 : scarcity > 1 ? 0.42 : 0.55;
      return clampToValidBid(cost + Math.max(1, Math.round(margin * share)), state);
    },
  };
}

/**
 * Taktik v2: the improved version. Same capacity-aware skeleton as v1, but
 * every margin share is raised by 10 points (opponents pass or run out of
 * capacity often, so a higher winning bid earns more), and it refuses
 * very low-density orders early instead of burning capacity on them.
 */
export function createTaktikV2Bot() {
  return {
    id: 'taktik-v2', name: 'Taktik', version: 'v2',
    tagline: 'ADAPTIVE+ · HIGHER SHARES',
    strategy: 'v2 raises every margin share by 10 points over v1 and refuses low-density orders early. Compare the two versions on the Compare screen.',
    bid(state) {
      const { order, cost, capacityLeft, ordersLeft } = state;
      const density = (order.ceiling - cost) / order.size; // max profit per unit
      const scarcity = capacityLeft / Math.max(1, ordersLeft);
      if (scarcity < 0.8 && density < 2.2) return null; // save scarce capacity
      if (ordersLeft > 10 && density < 1.0) return null; // poor use of capacity
      const margin = order.ceiling - cost;
      const share = (scarcity > 1.6 ? 0.3 : scarcity > 1 ? 0.42 : 0.55) + 0.1;
      return clampToValidBid(cost + Math.max(1, Math.round(margin * share)), state);
    },
  };
}

/** Zufall-fix: seeded pseudo-random bids — deterministic chaos. */
export function createZufallFixBot() {
  return {
    id: 'zufall-fix', name: 'Zufall-fix', version: 'v1',
    tagline: 'SEEDED RANDOM · UNPREDICTABLE',
    strategy: 'Bids a pseudo-random amount between cost+1 and the ceiling (sometimes passes), driven by the deterministic state.random — same seed, same chaos.',
    bid(state) {
      const { order, cost } = state;
      if (state.random < 0.15) return null;
      const span = order.ceiling - cost;
      if (span <= 0) return null;
      return clampToValidBid(cost + 1 + Math.floor(state.random * span), state);
    },
  };
}

/** Sniper: only small orders with a high ceiling, bid low, bank the margin. */
export function createSniperBot() {
  return {
    id: 'sniper', name: 'Sniper', version: 'v1',
    tagline: 'SMALL ORDERS · HIGH CEILING',
    strategy: 'Ignores everything except size ≤ 2 orders with ceiling ≥ 17, then bids cost + 25% of the margin. Very few wins, excellent profit per capacity unit.',
    bid(state) {
      const { order, cost } = state;
      if (order.size > 2 || order.ceiling < 16) return null;
      const margin = order.ceiling - cost;
      return clampToValidBid(cost + Math.max(1, Math.round(margin * 0.25)), state);
    },
  };
}

/** All built-in bots, in registry order (leaderboard fields all six). */
export const BOT_REGISTRY = [
  createSprintBot(),
  createMargeBot(),
  createTaktikV1Bot(),
  createTaktikV2Bot(),
  createZufallFixBot(),
  createSniperBot(),
];

/** Look a built-in bot up by id (falls back to the first bot). */
export function botById(id) {
  return BOT_REGISTRY.find((b) => b.id === id) ?? BOT_REGISTRY[0];
}

/** Display name with version, e.g. "Taktik v2". */
export function botDisplayName(bot) {
  return `${bot.name} ${bot.version}`;
}
