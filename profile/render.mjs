// Draws every card in light and dark into profile/cards/, then writes README.md.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { themes } from './lib/theme.mjs';
import { loadData } from './lib/data.mjs';
import { faceGrid, monogramGrid } from './lib/face.mjs';
import { cardList, readme } from './lib/layout.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const data = loadData(join(here, 'data', 'github.json'), config);
const face =
  (await faceGrid(join(here, config.avatar?.file ?? 'avatar.jpg'), config.avatar, config.avatar?.grid ?? 40)) ??
  monogramGrid(config.fullName.split(/\s+/).map((w) => w[0]).join(''));

if (data.sample) console.log('No profile/data/github.json yet: rendering with labelled sample data.');

const ctx = { config, data, face };
const T = themes(config.colors);
const rows = cardList(config);
const outDir = join(here, 'cards');
await mkdir(outDir, { recursive: true });

const written = new Set();
let bytes = 0;
for (const row of rows)
  for (const card of row)
    for (const mode of ['light', 'dark']) {
      const svg = await card.fn(ctx, T[mode]).render();
      const file = `${card.id}-${mode}.svg`;
      await writeFile(join(outDir, file), svg);
      written.add(file);
      bytes += svg.length;
    }

// Remove cards that no longer exist (a removed project or link, say).
for (const f of await readdir(outDir)) if (f.endsWith('.svg') && !written.has(f)) await rm(join(outDir, f));

await writeFile(join(root, 'README.md'), readme(rows, config));
console.log(`Rendered ${written.size} cards (${(bytes / 1024).toFixed(0)} KB) and README.md`);
