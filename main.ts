// Sunset Grand Prix — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with the vendored make.fun library, exactly as the
// gate re-derives it. The program runs twice in the grader and both runs
// must write the same bytes, so it does nothing time- or order-dependent.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's own caps: only text_max_bytes shapes the dossier's bytes; the
// rest refuse an entry the scorer would refuse anyway, so a local run fails
// here with a readable list instead of silently handing in a bad entry.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of localRefusals(out, caps)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// A small local pre-flight: walk game/ and screenshots/ the way the gate
// does and list every problem, so the first failure is not the only one seen.
function localRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, rel: string) => {
    for (const e of readdirSync(path, { withFileTypes: true })) {
      const p = rel === '' ? e.name : `${rel}/${e.name}`;
      entries += 1;
      if (Buffer.byteLength(p) > GAME_PATH_MAX_BYTES) {
        found.push(`dossier cap: game/${p} is over ${GAME_PATH_MAX_BYTES} bytes as a path`);
      }
      const full = join(path, e.name);
      if (e.isDirectory()) {
        walk(full, p);
      } else {
        const size = statSync(full).size;
        bytes += size;
        if (p === 'index.html' && size > INDEX_HTML_MAX_BYTES) {
          found.push(`dossier cap: game/index.html is ${size} bytes, over ${INDEX_HTML_MAX_BYTES}`);
        }
      }
    }
  };
  if (!existsSync(gameDir)) {
    found.push('missing game/ directory');
  } else {
    walk(gameDir, '');
  }
  if (entries > (caps.game_max_files ?? 993)) {
    found.push(`dossier cap: game/ has ${entries} entries, over ${caps.game_max_files ?? 993}`);
  }
  if (bytes > (caps.game_max_bytes ?? 50331648)) {
    found.push(`dossier cap: game/ is ${bytes} bytes, over ${caps.game_max_bytes ?? 50331648}`);
  }

  const shotsDir = join(dir, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > (caps.screenshots?.max ?? DOSSIER_MAX_IMAGES)) {
      found.push(`dossier cap: screenshots/ has ${shots.length} images, need 3 to ${caps.screenshots?.max ?? DOSSIER_MAX_IMAGES}`);
    }
    for (const name of shots) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > (caps.screenshots?.max_bytes ?? 262144)) {
        found.push(`dossier cap: screenshots/${name} is ${size} bytes, over ${caps.screenshots?.max_bytes ?? 262144}`);
      }
    }
  } else {
    found.push('missing screenshots/ directory');
  }

  const dossierPath = join(dir, 'dossier.json');
  if (existsSync(dossierPath) && statSync(dossierPath).size > DOSSIER_MAX_BYTES) {
    found.push(`dossier cap: dossier.json is over ${DOSSIER_MAX_BYTES} bytes`);
  }
  return found;
}
