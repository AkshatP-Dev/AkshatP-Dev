// Turns the photo into an N x N grid of brightness levels.
// Each cell is { fg: boolean, level: 0..levels-1 } where level 0 is the darkest
// part of the face and levels-1 the lightest. Background cells have fg = false.
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { pixelText } from './pixelfont.mjs';

const luminance = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

export const faceGrid = async (file, avatar = {}, n = 40, levels = 7) => {
  if (!file || !existsSync(file)) return null;
  const { data: oriented, info } = await sharp(file).rotate().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;

  // Crop: pixels { left, top, size } or "auto" (a centred square from the top third).
  let crop = avatar.crop;
  if (!crop || crop === 'auto') {
    const size = Math.round(Math.min(W, H) * (W > H ? 0.9 : 0.75));
    crop = { left: Math.round((W - size) / 2), top: Math.round(Math.max(0, H * 0.08)), size };
  }
  const size = Math.min(crop.size, W - crop.left, H - crop.top);
  const { data } = await sharp(oriented)
    .extract({ left: crop.left, top: crop.top, width: size, height: size })
    .resize(n, n, { kernel: 'lanczos3' })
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
  if (type === 'ellipse') {
    const { cx = 0.5, cy = 0.5, rx = 0.4, ry = 0.48 } = mask;
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        const dx = ((c + 0.5) / n - cx) / rx;
        const dy = ((r + 0.5) / n - cy) / ry;
        fg[r * n + c] = dx * dx + dy * dy <= 1;
      }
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

  // Equalise the face's brightness into `levels` even groups so it always has contrast.
  const idx = [...lum.keys()].filter((i) => fg[i]).sort((a, b) => lum[a] - lum[b]);
  const level = new Array(n * n).fill(0);
  idx.forEach((i, rank) => (level[i] = Math.min(levels - 1, Math.floor((rank / idx.length) * levels))));

  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => ({ fg: fg[r * n + c], level: level[r * n + c] })));
};

// Without a photo: initials drawn large in the pixel font, so the header still works.
export const monogramGrid = (initials, n = 40, levels = 7) => {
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
      return on ? { fg: true, level: 0 } : { fg: d < 0.62, level: levels - 1 - Math.min(levels - 2, Math.floor(d * levels)) };
    }),
  );
};
