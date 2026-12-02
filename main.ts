// Hand-in program: copies game/ and screenshots/ to MAKEFUN_OUTPUT_DIR (default /output) and writes dossier.json.
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Every refusal buildDossier would make for `dir`, one line each (buildDossier itself stops at the first). */
function refusals(dir: string): string[] {
  const lines: string[] = [];
  const gameDir = join(dir, 'game');
  let gameOk = false;
  try {
    gameOk = lstatSync(gameDir).isDirectory();
  } catch {
    gameOk = false;
  }
  if (!gameOk) {
    lines.push('game/: missing or not a directory');
  } else {
    let entries = 0;
    let bytes = 0;
    const walk = (rel: string): void => {
      for (const e of readdirSync(join(gameDir, rel), { withFileTypes: true })) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        entries++;
        const pathBytes = Buffer.byteLength(path, 'utf8');
        if (pathBytes > (CAPS.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
          lines.push(`game/${path}: path is ${pathBytes} bytes, over the ${CAPS.game_path_max_bytes} allowed`);
        }
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) walk(path);
        else if (st.isFile()) bytes += st.size;
        else lines.push(`game/${path}: symbolic link or special file`);
      }
    };
    walk('');
    if (entries > (CAPS.game_max_files ?? Infinity)) lines.push(`game/: ${entries} entries, over the ${CAPS.game_max_files} allowed`);
    if (bytes > (CAPS.game_max_bytes ?? Infinity)) lines.push(`game/: ${bytes} bytes, over the ${CAPS.game_max_bytes} allowed`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) lines.push('game/index.html: missing');
    else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) lines.push(`game/index.html: over ${INDEX_HTML_MAX_BYTES} bytes`);
  }

  const shotsDir = join(dir, 'screenshots');
  let names: string[] = [];
  try {
    names = readdirSync(shotsDir, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => e.name).sort();
  } catch {
    lines.push('screenshots/: missing');
    return lines;
  }
  const maxImages = Math.min(CAPS.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxBytes = Math.min(CAPS.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (names.length === 0) lines.push('screenshots/: holds no image');
  if (names.length > maxImages) lines.push(`screenshots/: ${names.length} files, over the ${maxImages} allowed`);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) lines.push(`screenshots/${name}: bad name`);
    const file = join(shotsDir, name);
    const size = lstatSync(file).size;
    if (size > maxBytes) lines.push(`screenshots/${name}: ${size} bytes, over the ${maxBytes} allowed`);
    const head = readFileSync(file).subarray(0, 8);
    const png = head.length >= 8 && head.every((b, i) => b === [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a][i]);
    const jpeg = head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!png && !jpeg) lines.push(`screenshots/${name}: neither PNG nor JPEG`);
  }
  return lines;
}

try {
  mkdirSync(out, { recursive: true });
  for (const part of ['game', 'screenshots']) {
    const from = join(here, part);
    const to = join(out, part);
    rmSync(to, { recursive: true, force: true });
    if (existsSync(from)) cpSync(from, to, { recursive: true, dereference: false });
  }
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  // The scorer requires dossier.json to equal exactly what buildDossier writes from the copied game/ + screenshots/.
  const dossier = buildDossier(out, CAPS);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`wrote ${join(out, 'dossier.json')} (${dossier.length} of ${DOSSIER_MAX_BYTES} bytes allowed)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = refusals(out);
  for (const line of found.length > 0 ? found : [err.message]) console.error(line);
  process.exit(1);
}
