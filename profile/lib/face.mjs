// Turns the photo into an N x N grid. Each cell is { fg, v }:
// fg = false for background, v = brightness from 0 (darkest part of the face) to 1 (lightest).
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { pixelText } from './pixelfont.mjs';

const luminance = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const clamp = (x) => Math.max(0, Math.min(1, x));

export const faceGrid = async (file, avatar = {}, n = 40) => {
  if (!file || !existsSync(file)) return null;
  const { data: oriented, info } = await sharp(file).rotate().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;

  // Crop: pixels { left, top, size } or "auto" (a centred square near the top).
  let crop = avatar.crop;
  if (!crop || crop === 'auto') {
    const size = Math.round(Math.min(W, H) * (W > H ? 0.9 : 0.75));
    crop = { left: Math.round((W - size) / 2), top: Math.round(Math.max(0, H * 0.08)), size };
  }
  const size = Math.min(crop.size, W - crop.left, H - crop.top);
  // Shrink in two steps with a sharpen in between, so eyes, brows and mouth survive at 40x40.
  const { data } = await sharp(oriented)
    .extract({ left: crop.left, top: crop.top, width: size, height: size })
    .resize(n * 6, n * 6, { kernel: 'lanczos3' })
    .sharpen({ sigma: 2.2, m1: 1.2, m2: 2.5 })
    .resize(n, n, { kernel: 'mitchell' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const lum = [];
  for (let i = 0; i < n * n; i++) lum.push(luminance(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]));

  // Which cells are face, which are background?
  const fg = new Array(n * n).fill(true);
  const mask = avatar.mask ?? { type: 'auto' };
  let type = mask.type ?? 'auto';
  if (type === 'auto') {
    const border = [];
    for (let i = 0; i < n; i++) border.push(lum[i], lum[(n - 1) * n + i], lum[i * n], lum[i * n + n - 1]);
    border.sort((a, b) => a - b);
    type = border[Math.floor(border.length / 2)] > 0.65 ? 'flood' : 'ellipse';
  }
  if (type === 'ellipse' || type === 'ellipses') {
    // One ellipse, or several joined together (say, one for the hair and a narrower one for the jaw).
    // Each is { cx, cy, rx, ry } as fractions of the crop.
    const shapes = type === 'ellipse' ? [mask] : mask.shapes;
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        fg[r * n + c] = shapes.some(({ cx = 0.5, cy = 0.5, rx = 0.4, ry = 0.48 }) => {
          const dx = ((c + 0.5) / n - cx) / rx;
          const dy = ((r + 0.5) / n - cy) / ry;
          return dx * dx + dy * dy <= 1;
        });
  } else if (type === 'flood') {
    // Flood-fill the plain, light background inward from the edges.
    const tol = mask.tolerance ?? 0.12;
    const seen = new Array(n * n).fill(false);
    const stack = [];
    for (let i = 0; i < n; i++) stack.push(i, (n - 1) * n + i, i * n, i * n + n - 1);
    const ref = [...stack].map((i) => lum[i]).sort((a, b) => a - b)[Math.floor(stack.length / 2)];
    while (stack.length) {
      const i = stack.pop();
      if (seen[i]) continue;
      seen[i] = true;
      if (Math.abs(lum[i] - ref) > tol) continue;
      fg[i] = false;
      const r = Math.floor(i / n);
      const c = i % n;
      if (r > 0) stack.push(i - n);
      if (r < n - 1) stack.push(i + n);
      if (c > 0) stack.push(i - 1);
      if (c < n - 1) stack.push(i + 1);
    }
  }

  // Stretch the face's own brightness range to 0..1 (ignoring the extreme 2%), then a soft gamma.
  const vals = lum.filter((_, i) => fg[i]).sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.02)];
  const hi = vals[Math.floor(vals.length * 0.98)];
  const gamma = avatar.gamma ?? 0.85;
  const v = lum.map((x) => Math.pow(clamp((x - lo) / Math.max(0.01, hi - lo)), gamma));

  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => ({ fg: fg[r * n + c], v: v[r * n + c] })));
};

// Without a photo: initials drawn large in the pixel font, so the header still works.
export const monogramGrid = (initials, n = 40) => {
  const m = pixelText(initials.slice(0, 2));
  const scale = Math.floor(Math.min((n - 6) / m[0].length, (n - 10) / 7));
  const w = m[0].length * scale;
  const h = 7 * scale;
  const ox = Math.floor((n - w) / 2);
  const oy = Math.floor((n - h) / 2);
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => {
      const mr = Math.floor((r - oy) / scale);
      const mc = Math.floor((c - ox) / scale);
      const on = mr >= 0 && mr < 7 && mc >= 0 && mc < m[0].length && m[mr][mc];
      const d = Math.hypot(r - n / 2, c - n / 2) / (n * 0.7);
      return on ? { fg: true, v: 0 } : { fg: d < 0.62, v: clamp(1 - d) };
    }),
  );
};
