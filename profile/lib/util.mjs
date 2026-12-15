// Small shared helpers: escaping, colour maths, seeded randomness, hashing.
import { createHash } from 'node:crypto';

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const round = (n, p = 2) => Number(n.toFixed(p));

const hexToRgb = (h) => {
  const v = h.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
};
const rgbToHex = (rgb) => '#' + rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('').toUpperCase();

export const mix = (a, b, t) => {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(A.map((c, i) => c + (B[i] - c) * t));
};

// Spread `n` colours evenly along the polyline through `stops`.
export const ramp = (stops, n) => {
  if (n === 1) return [stops[stops.length - 1]];
  const out = [];
  for (let i = 0; i < n; i++) {
    const pos = (i / (n - 1)) * (stops.length - 1);
    const k = Math.min(Math.floor(pos), stops.length - 2);
    out.push(mix(stops[k], stops[k + 1], pos - k));
  }
  return out;
};

export const hashString = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
};

// Deterministic PRNG so renders only change when inputs change.
export const rng = (seed) => {
  let a = typeof seed === 'number' ? seed : hashString(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const shortHash = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 7);

// JetBrains Mono advance width is 600/1000 em.
export const textWidth = (s, size) => String(s).length * size * 0.6;

export const wrap = (text, maxChars, maxLines = Infinity) => {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? line + ' ' + w : w;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > maxChars - 1) last = last.slice(0, -1);
    kept[maxLines - 1] = last.replace(/[\s,.;:]+$/, '') + '…';
    return kept;
  }
  return lines;
};

export const fmt = (n) => Number(n).toLocaleString('en-US');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (i) => MONTHS[i];
export const fmtDate = (iso) => {
  const d = new Date(iso + 'T00:00:00Z');
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
};
export const fmtShort = (iso) => {
  const d = new Date(iso + 'T00:00:00Z');
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
};

// WCAG contrast ratio between two hex colours.
const relLum = (h) => {
  const v = h.replace('#', '');
  const ch = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
};
export const contrast = (a, b) => {
  const [x, y] = [relLum(a), relLum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// Keep a brand colour's hue but nudge it lighter or darker until it stands out on `bg`.
export const legible = (color, bg, min = 2.4) => {
  const toward = relLum(bg) > 0.4 ? '#000000' : '#FFFFFF';
  let c = color;
  for (let t = 0.1; contrast(c, bg) < min && t <= 1; t += 0.1) c = mix(color, toward, t);
  return c;
};
