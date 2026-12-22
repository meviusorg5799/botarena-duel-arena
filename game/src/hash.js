// hash.js — the short duel-log hash shown on the Arena and Replay screens.
// FNV-1a (32-bit) over a canonical text form of the whole duel log, printed
// as 8 hex digits. Same seed + same bots => same log => same hash.

/** FNV-1a 32-bit hash of a string, as 8 lowercase hex digits. */
export function fnv1aHex(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i) & 0xff;
    h = Math.imul(h, 0x01000193);
    h ^= text.charCodeAt(i) >> 8;
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Canonical one-line-per-order text of a duel log (the hash input). */
export function canonicalDuelLogText(duel) {
  const lines = [
    `botarena-duel seed=${duel.seed} a=${duel.botAId} b=${duel.botBId}`,
  ];
  for (const e of duel.entries) {
    lines.push(
      [
        e.playing, e.index, e.order.size, e.order.ceiling,
        e.seatA.botId, e.seatA.bid ?? 'pass', e.seatA.valid ? 1 : 0,
        e.seatB.botId, e.seatB.bid ?? 'pass', e.seatB.valid ? 1 : 0,
        e.winnerSeat ?? 'nobody', e.profit,
        e.seatA.capacityAfter, e.seatB.capacityAfter,
        e.seatA.scoreAfter, e.seatB.scoreAfter,
      ].join(','),
    );
  }
  lines.push(`totals a=${duel.totals[duel.botAId]} b=${duel.totals[duel.botBId]} winner=${duel.winnerBotId ?? 'draw'}`);
  return lines.join('\n');
}

/** Short hash of a full duel log, e.g. "9f3ac21e". */
export function duelLogHash(duel) {
  return fnv1aHex(canonicalDuelLogText(duel));
}
