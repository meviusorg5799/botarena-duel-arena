// prng.js — deterministic pseudo-random generation for BotArena.
// Every order sequence comes from a seed through mulberry32, a small
// well-known 32-bit PRNG. No Math.random anywhere: the same seed always
// produces the same 30 orders, on every machine, forever.

/** Turn any seed (number or string) into a 32-bit unsigned integer. */
export function seedToUint32(seed) {
  const text = String(seed);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a seeded PRNG returning floats in [0, 1). */
export function mulberry32(seed) {
  let a = seedToUint32(seed);
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The 30 delivery orders of a duel, generated deterministically from the seed.
 * Each order needs size 1-5 capacity units and pays at most ceiling 8-28.
 */
export function generateOrders(seed, count = 30) {
  const rand = mulberry32(`botarena-orders:${seed}`);
  const orders = [];
  for (let i = 0; i < count; i++) {
    orders.push({
      size: 1 + Math.floor(rand() * 5), // 1..5 capacity units
      ceiling: 8 + Math.floor(rand() * 21), // 8..28 points
    });
  }
  return orders;
}

/**
 * One deterministic random value in [0, 1) for a single bot decision.
 * Zufall-fix uses this so it stays a pure function of the visible state:
 * the engine hands it state.random, derived from seed + playing + order + seat.
 */
export function decisionRandom(seed, playing, orderIndex, seat) {
  return mulberry32(`botarena-decision:${seed}:${playing}:${orderIndex}:${seat}`)();
}
