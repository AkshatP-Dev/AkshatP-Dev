// Checks every card: valid SVG that a browser can draw, and nothing GitHub would block.
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, 'cards');
const files = (await readdir(dir)).filter((f) => f.endsWith('.svg')).sort();
const problems = [];
for (const f of files) {
  const svg = await readFile(join(dir, f), 'utf8');
  const markup = svg.replace(/url\(data:[^)]*\)/g, 'url(data:)'); // ignore embedded font bytes
  if (/<script|\son\w+\s*=|<foreignObject/i.test(markup)) problems.push(`${f}: has script or event handlers`);
  if (/(href|src)="(?!#|data:)/i.test(markup) || /url\((?!#|data:)/i.test(markup)) problems.push(`${f}: refers to an outside file`);
  if (!svg.includes('@font-face')) problems.push(`${f}: font not embedded`);
  if (svg.length > 1_000_000) problems.push(`${f}: larger than 1 MB`);
  try {
    await sharp(Buffer.from(svg)).png().toBuffer(); // librsvg parses strictly: bad XML fails here
  } catch (e) {
    problems.push(`${f}: not a valid SVG (${e.message})`);
  }
}
const readme = await readFile(join(here, '..', 'README.md'), 'utf8');
for (const m of readme.matchAll(/(?:src|srcset)="([^"]+)"/g))
  if (!files.includes(m[1].replace('profile/cards/', ''))) problems.push(`README.md: missing ${m[1]}`);
for (const m of readme.matchAll(/<img [^>]*>/g)) if (!/alt="[^"]+"/.test(m[0])) problems.push('README.md: image without alt text');

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`All ${files.length} cards are valid SVGs, self-contained, and every README image has alt text.`);
