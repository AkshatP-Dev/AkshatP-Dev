// Builds profile/preview/index.html: the README in light and dark, side by side at GitHub's width.
// Serves it at http://localhost:4173 (pass --no-serve to only write the file).
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cardList, readme } from './lib/layout.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const body = readme(cardList(config), config, '../cards');
// Force each column's colour scheme by pointing every <picture> at one mode.
const only = (mode) =>
  body
    .replace(/<source media="\(prefers-color-scheme: (dark|light)\)" srcset="[^"]+">/g, '')
    .replace(/-light\.svg"/g, `-${mode}.svg"`);

const html = `<!doctype html><meta charset="utf-8"><title>Profile preview</title>
<style>
body{margin:0;font-family:system-ui,sans-serif;display:flex;gap:0;flex-wrap:wrap}
.col{flex:1;min-width:900px;padding:32px 0;display:flex;justify-content:center}
.light{background:#fff;color:#1f2328}.dark{background:#0d1117;color:#e6edf3}
article{width:830px} h2{font-size:14px;font-weight:600;opacity:.6;margin:0 0 16px}
p{margin:0 0 16px}img{max-width:100%;vertical-align:middle}
</style>
<div class="col light"><article><h2>Light</h2>${only('light')}</article></div>
<div class="col dark"><article><h2>Dark</h2>${only('dark')}</article></div>`;

await mkdir(join(here, 'preview'), { recursive: true });
await writeFile(join(here, 'preview', 'index.html'), html);
console.log('Wrote profile/preview/index.html');

if (!process.argv.includes('--no-serve')) {
  const types = { '.html': 'text/html', '.svg': 'image/svg+xml' };
  const port = Number(process.env.PORT ?? 4173);
  createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x').pathname;
    const rel = url === '/' ? 'preview/index.html' : normalize(url).replace(/^[/\\]+/, '');
    if (rel.startsWith('..')) return res.writeHead(403).end();
    try {
      const buf = await readFile(join(here, rel));
      res.writeHead(200, { 'content-type': types[extname(rel)] ?? 'application/octet-stream' }).end(buf);
    } catch {
      res.writeHead(404).end('not found');
    }
  }).listen(port, () => console.log(`Preview: http://localhost:${port}/`));
}
