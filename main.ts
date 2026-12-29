// Nine Lives Curling Club — entry hand-in program.
//
// Copies game/ and screenshots/ from this repository to the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and
// writes dossier.json there with the kit's buildDossier, held to this
// competition's caps. Standard library only, no network, deterministic:
// the same repository always produces the same bytes.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

if (outputDir === repoDir) {
  throw new Error('output directory must not be the repository itself');
}

// Caps from the competition rules: dossier text, screenshots, game tree.
const caps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const dossier = buildDossier(repoDir, caps);

mkdirSync(outputDir, { recursive: true });
for (const name of ['game', 'screenshots']) {
  const destination = join(outputDir, name);
  rmSync(destination, { recursive: true, force: true });
  cpSync(join(repoDir, name), destination, { recursive: true });
}
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log(
  `Nine Lives Curling Club: game/ and screenshots/ copied, ` +
    `dossier.json written (${dossier.length} bytes) to ${outputDir}`,
);
