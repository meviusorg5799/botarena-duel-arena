// BotArena entry program (Node 22, standard library only).
//
// The app is this directory's game/ folder: plain static files (index.html
// plus ES modules under game/src/) that a desktop browser opens offline with
// no network request and no build step. This program hands the entry in: it
// copies game/ and screenshots/ from beside this file to /output (or to
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from the vendored make.fun library, unchanged.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the app: any static server over game/, e.g. `npx serve game`
// (ES modules do not load from a file:// double-click in Chrome).

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Preflight: fail loudly and early, before writing anything, if the entry
// beside this file is incomplete. Without this a missing game/index.html or
// a short screenshots/ folder would only surface as an opaque dossier
// refusal (or worse, a silently empty screenshots/ in /output). The gate
// wants exactly game/index.html plus 3-4 screenshots; check both here so a
// local run tells the developer precisely what to fix.
function preflightEntry(): string[] {
  const problems: string[] = [];
  if (!existsSync(join(here, 'game', 'index.html'))) {
    problems.push('game/index.html is missing (the app must open from game/)');
  }
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ must hold 3-4 PNG/JPEG images, found ${shots.length}`);
  }
  return problems;
}

const problems = preflightEntry();
if (problems.length > 0) {
  for (const problem of problems) console.error(`BotArena: ${problem}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The gate's caps: only text_max_bytes shapes the dossier bytes; the rest
// refuse an entry the gate would refuse (screenshot count/size, game tree).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`BotArena: wrote game/, screenshots/ and dossier.json to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`BotArena: buildDossier refused this entry: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
