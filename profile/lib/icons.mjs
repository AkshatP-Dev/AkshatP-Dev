// Logos from simple-icons, with simple line icons for anything it doesn't have.
import * as si from 'simple-icons';

// Line icons drawn on a 24x24 grid, stroked rather than filled.
const LINE = {
  cloud: 'M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.3 4.5 4.5 0 0 0 7 18z',
  shield: 'M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6zM8.5 12l2.5 2.5 4.5-5',
  eye: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  globe: 'M12 21.5a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19zM2.5 12h19M12 2.5c2.6 2.6 3.8 5.8 3.8 9.5s-1.2 6.9-3.8 9.5c-2.6-2.6-3.8-5.8-3.8-9.5S9.4 5.1 12 2.5z',
  mail: 'M3 5.5h18v13H3zM3.5 6l8.5 7 8.5-7',
  linkedin: 'M3.5 3.5h17v17h-17zM8 10.5V17M8 7.2v.1M11.5 17v-6.5M11.5 13.5c0-2 1.2-3 2.7-3s2.3 1 2.3 3V17',
  box: 'M12 2.5 3.5 7v10l8.5 4.5 8.5-4.5V7zM3.5 7l8.5 4.5L20.5 7M12 11.5v10',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15',
  repo: 'M5 3.5h12.5v14H7a2 2 0 0 0-2 2zM5 19.5a2 2 0 0 0 2 2h10.5v-4',
  terminal: 'M3 4.5h18v15H3zM7 9l3 3-3 3M12 15h5',
};

const slugKey = (slug) => 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);

// Returns { kind: 'fill'|'line', path, hex } for a 24x24 viewBox. `hex` is the brand colour, if known.
export const iconFor = ({ icon, fallback, color }) => {
  const s = icon && si[slugKey(icon)];
  if (s) return { kind: 'fill', path: s.path, hex: color ?? '#' + s.hex };
  if (icon && LINE[icon]) return { kind: 'line', path: LINE[icon], hex: color };
  return { kind: 'line', path: LINE[fallback] ?? LINE.code, hex: color };
};

export const brandColor = (spec) => iconFor(spec).hex;

// Draw the icon at (x, y) with the given size and colour.
export const drawIcon = (spec, x, y, size, color) => {
  const s = size / 24;
  const ic = iconFor(spec);
  const t = `translate(${x} ${y}) scale(${Number(s.toFixed(4))})`;
  if (ic.kind === 'fill') return `<path transform="${t}" d="${ic.path}" fill="${color}"/>`;
  return `<path transform="${t}" d="${ic.path}" fill="none" stroke="${color}" stroke-width="${Number((1.8).toFixed(2))}" stroke-linecap="round" stroke-linejoin="round"/>`;
};

// Full-colour logos (from devicon, MIT) live in profile/logos/<icon>.svg, 128x128.
// A few have near-black parts that vanish on a dark tile; those get swapped to white in dark mode.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const LOGO_DIR = fileURLToPath(new URL('../logos/', import.meta.url));
const DARK_SWAP = {
  amazonwebservices: { '#252f3e': '#FFFFFF' },
  flask: { '#010101': '#E6F8FC' },
  docker: { '#3a4d54': '#9FB7C2' },
};

export const hasLogo = ({ icon }) => !!icon && existsSync(LOGO_DIR + icon + '.svg');

export const drawLogo = ({ icon }, x, y, size, mode) => {
  const src = readFileSync(LOGO_DIR + icon + '.svg', 'utf8');
  const viewBox = (src.match(/viewBox="([^"]+)"/) ?? [, '0 0 128 128'])[1];
  let body = src.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  // Keep ids unique inside the card.
  body = body.replace(/id="([^"]+)"/g, `id="lg-${icon}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#lg-${icon}-$1)`);
  if (mode === 'dark')
    for (const [from, to] of Object.entries(DARK_SWAP[icon] ?? {})) body = body.replace(new RegExp(from, 'gi'), to);
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${viewBox}">${body.trim()}</svg>`;
};
