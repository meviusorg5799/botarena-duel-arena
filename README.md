# BOTARENA — Sealed-Bid Delivery Duels

[![make.fun](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/meviusorg5799/botarena-duel-arena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/meviusorg5799/botarena-duel-arena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

BotArena is a replayable duel arena for autonomous bots. Developers watch a
duel order by order, replay a loss move by move with a why-won/lost
explanation for every order, run a round-robin league of the built-in bots,
and compare two versions of their own bot on identical tasks.

## How to open

The app is plain static files under `game/` — no build step, no network
requests, no external fonts or scripts. Serve the folder with any static
HTTP server and open it in desktop Chrome (ES modules do not load from a
`file://` double-click):

```sh
cd game && python3 -m http.server 8080   # then open http://localhost:8080
```

Deep links: `?screen=arena|replay|leaderboard|compare|developer`,
`&botA=<id>&botB=<id>&seed=<seed>&step=<0..59>`, `&x=<id>&y=<id>` for Compare.

The make.fun entry program is `main.ts` (Node 22, standard library only): it
copies `game/` and `screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and
writes `dossier.json` with the vendored `vendor/makefun-game.ts`.

## Duel rules (sealed-bid delivery orders)

- A duel has exactly **30 delivery orders**. Each order needs **1–5 capacity
  units** and pays at most a **ceiling of 8–28 points**.
- Each bot starts each playing with **24 capacity units**.
- On every order both bots see the order size, the price ceiling and their
  own remaining capacity. Each submits one hidden **integer bid, or passes**.
- A bid is valid only if it is **above the bot's cost (3 points per capacity
  unit)**, **not above the ceiling**, and the bot has **enough capacity**.
- The **lowest valid bid wins**. On equal bids, **seat A has fixed priority**
  (shown in the UI; seats swap for the second playing, so each bot holds the
  tie priority once).
- The winner spends the capacity and earns **its bid minus its cost**.
- An order with no valid bid goes to **nobody**.
- The order sequence is played **twice with the seats swapped** (capacity
  resets to 24). Higher total score wins the duel; equal totals are a draw.

## Built-in bots

Six deterministic reference bots ship with the app (`game/src/bots.js`):
**Sprint** (low bids, volume), **Marge** (bids for margin), **Taktik v1**
(adapts to remaining capacity and orders left), **Taktik v2** (higher margin
shares, refuses low-density orders early), **Zufall-fix** (seeded
pseudo-random) and **Sniper** (only small, high-ceiling orders).

## Screens

1. **Arena / live duel** — pick bot A, bot B and a seed; play order by order
   with both bids revealed, winner highlighted, capacity bars, running
   score; play / pause / step forward / step back / speed.
2. **Replay** — open any finished duel from its seed and step through all 60
   orders; every step explains why the order was won or lost (lower bid, tie
   seat priority, invalid bid, pass, nobody).
3. **Leaderboard** — round-robin of all built-in bots, each pair in both
   seat orders on fixed seeds 101/202/303, with W/D/L, league points
   (3 per win, 1 per draw) and average score.
4. **Version comparison** — version X vs version Y (Taktik v1 vs v2 by
   default) against the same three opponents on the same seeds, with the
   summary difference and the list of orders where the result changed.
5. **Developer page** — the bot interface, how to add a bot, and JSON
   export/import of a full duel log (download, paste, or file; imported
   logs are hash-checked and replay on the Replay screen).

## Bot interface

A bot is a JavaScript function that receives the visible state and returns an
integer bid, or `null` to pass:

```js
const myBot = {
  id: 'my-bot', name: 'MyBot', version: 'v1',
  tagline: 'MY STRATEGY',
  strategy: 'What this bot tries to do, in one sentence.',
  bid(state) {
    // state.order.size     1..5 capacity units needed
    // state.order.ceiling  8..28, the most it can pay
    // state.cost           3 * size (your delivery cost)
    // state.capacityLeft   your remaining capacity (of 24)
    // state.orderIndex     0..29, state.ordersLeft 30..1
    // state.playing        1 or 2, state.seat 'A' or 'B'
    // state.random         deterministic value in [0, 1)
    const margin = state.order.ceiling - state.cost;
    if (margin < 4) return null; // pass: too thin
    return state.cost + Math.round(margin * 0.4);
  },
};
```

A bot never sees the opponent's bid, capacity or score, and must be
deterministic (use `state.random`, never `Math.random`).

## How to add a bot

1. Write your bot object in `game/src/bots.js` (copy a reference bot).
2. Add it to the `BOT_REGISTRY` array.
3. Reload — it appears in every bot picker, the leaderboard and comparisons.

## Determinism and the duel-log hash

Orders are generated from the seed with a seeded PRNG (mulberry32,
`game/src/prng.js`); each bot decision also receives a deterministic
`state.random`. The same seed and the same two bots therefore always produce
exactly the same duel log. The Arena and Replay screens show the **seed** and
a short **FNV-1a hash of the duel log** in large type, with a
*Verify determinism* button that re-runs the duel and compares hashes.
Exported duel logs carry the hash, and import rejects a log whose contents
do not hash to it. Import also validates the log's shape before replaying
it — format tag, exactly 30 orders and 60 entries (30 orders × 2 playings),
well-formed seats/bids, numeric totals and an 8-hex-digit hash — and names
the specific problem (for example which entry is malformed, or that the
contents no longer hash to the embedded hash because the log was edited
after export). To check determinism by hand: export a duel, re-run the same
seed and bots on the Arena screen, and press *Verify determinism*; the
re-run must report the identical hash, and re-importing the exported JSON
must land on the same replay.

## Source layout

- `game/index.html` — page shell and styles
- `game/src/main.js` — screen routing, shared duel state
- `game/src/engine.js` — duel rules, leaderboard, version comparison
- `game/src/bots.js` — the six reference bots and the registry
- `game/src/prng.js` — seeded PRNG and order generation
- `game/src/hash.js` — duel-log hash (FNV-1a)
- `game/src/arena.js` / `replay.js` / `leaderboard.js` / `compare.js` /
  `developer.js` — the five screens (developer.js also holds duel-log
  export/import)
- `game/src/ui.js` — shared cards, banner, capacity bars, order strips

## License

MIT — see `LICENSE` (SPDX-License-Identifier: MIT). No third-party libraries;
`vendor/makefun-game.ts` is make.fun's entry library, copied unchanged.
