// main.ts — menyerahkan entry SILAT SENJA ke make.fun.
// Menyalin game/ dan screenshots/ dari sebelah file ini ke direktori output
// (MAKEFUN_OUTPUT_DIR, atau /output di dalam grader), lalu menulis
// dossier.json dari buildDossier vendor/makefun-game.ts.
// Node 22 stdlib saja; tanpa network; deterministik (dua run = byte sama).

import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  process.stderr.write(`main.ts: ${message}\n`);
  process.exit(1);
}

function main(): void {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

  const gameSrc = join(repoRoot, 'game');
  const shotsSrc = join(repoRoot, 'screenshots');
  if (!existsSync(gameSrc)) fail(`game/ tidak ditemukan di ${gameSrc}`);
  if (!existsSync(shotsSrc)) fail(`screenshots/ tidak ditemukan di ${shotsSrc}`);

  // Output: JANGAN rmSync outDir — di dalam grader /output adalah mount
  // sandbox dan menghapusnya bisa gagal (exit 1). Ikuti pola starter:
  // mkdir + cp saja (tiap run grader memakai sandbox/output sendiri).
  mkdirSync(join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });

  // Salin kedua direktori apa adanya (file + subdirektori, tanpa symlink).
  cpSync(gameSrc, join(outDir, 'game'), { recursive: true, dereference: false });
  cpSync(shotsSrc, join(outDir, 'screenshots'), { recursive: true, dereference: false });

  // Tulis dossier.json persis seperti yang ditulis buildDossier.
  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, CAPS);
  } catch (err) {
    if (err instanceof DossierError) fail(`buildDossier gagal (${err.limit ?? 'input'}): ${err.message}`);
    throw err;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  process.stdout.write(`main.ts: wrote ${outDir} (dossier ${dossier.byteLength} bytes)\n`);
}

main();
