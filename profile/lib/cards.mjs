// The nine cards. Each takes (ctx, theme) and returns a Card ready to render.
// ctx = { config, data, face }
import { Card } from './card.mjs';
import { pixelText } from './pixelfont.mjs';
import { drawIcon } from './icons.mjs';
import { streaks, languageSquares } from './data.mjs';
import { esc, fmt, fmtDate, fmtShort, monthName, ramp, rng, round, shortHash, textWidth, wrap } from './util.mjs';

const FULL = 1280;
const HALF = 630;

// ---------------------------------------------------------------- 1. Header
export const header = (ctx, t) => {
  const { config, face } = ctx;
  const c = new Card({ w: FULL, h: 420, theme: t, title: `${config.fullName}: ${config.role}` });
  c.add(c.frame());

  // Photo as a 40x40 grid. Light mode: darker photo = deeper red. Dark mode: lighter photo = brighter red.
  const n = face.length;
  const pitch = 9;
  const cell = 7.4;
  const ox = 34;
  const oy = 30;
  const lightRamp = ramp([t.sq[1], t.sq[2], t.sq[3], t.sq[4], '#5C0508'], 7);
  const darkRamp = ramp(['#3A0E11', t.sq[1], t.sq[2], t.sq[3], t.sq[4], '#FF9C99'], 7);
  const rand = rng('face:' + config.username);
  const cells = [];
  for (let r = 0; r < n; r++)
    for (let col = 0; col < n; col++) {
      const f = face[r][col];
      const x = round(ox + col * pitch);
      const y = round(oy + r * pitch);
      if (!f.fg) {
        cells.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="1.6" fill="${t.sq[0]}"/>`);
        continue;
      }
      const fill = t.mode === 'light' ? lightRamp[6 - f.level] : darkRamp[f.level];
      const dist = Math.hypot(col - n / 2, r - n * 0.45) / (n * 0.7);
      const delay = 0.1 + dist * 1.6 + rand() * 0.25;
      cells.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="1.6" fill="${fill}" class="${c.a('pop', delay)}"/>`);
    }
  c.add(`<g>${cells.join('')}</g>`);

  // Name: a random contribution graph whose squares give way to the name, left to right.
  const m = pixelText(config.name);
  const cols = m[0].length + 2;
  const rows = 9;
  const areaX = 444;
  const areaW = FULL - areaX - 40;
  const p = Math.min(22, Math.floor(areaW / cols));
  const s = p - 4;
  const gx = areaX;
  const gy = 40;
  const rr = rng('name:' + config.username);
  const base = [];
  const over = [];
  const clip = [];
  const levelOf = () => {
    const v = rr();
    return v < 0.34 ? 0 : v < 0.58 ? 1 : v < 0.78 ? 2 : v < 0.92 ? 3 : 4;
  };
  for (let r = 0; r < rows; r++)
    for (let col = 0; col < cols; col++) {
      const on = r >= 1 && r <= 7 && col >= 1 && col <= cols - 2 && m[r - 1][col - 1];
      const x = gx + col * p;
      const y = gy + r * p;
      base.push(`<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="3" fill="${on ? t.hi : t.sq[0]}"/>`);
      const delay = 0.5 + (col / cols) * 1.8 + rr() * 0.12;
      over.push(`<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="3" fill="${t.sq[levelOf()]}" opacity="0" class="${c.a('unveil', delay)}"/>`);
      if (on) clip.push(`<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="3"/>`);
    }
  const gw = cols * p;
  const gh = rows * p;
  c.kind('sweep', {
    css:
      `@keyframes k-sweep{0%,24%{transform:translateX(0)}38%,100%{transform:translateX(${gw + 420}px)}}` +
      `.sweep{animation:k-sweep ${c.period}s cubic-bezier(.45,0,.25,1) infinite}`,
  });
  c.add(
    `<defs><clipPath id="nameclip">${clip.join('')}</clipPath>` +
      `<linearGradient id="shine" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${t.shine}" stop-opacity="0"/><stop offset=".5" stop-color="${t.shine}" stop-opacity=".75"/><stop offset="1" stop-color="${t.shine}" stop-opacity="0"/></linearGradient></defs>`,
    `<g>${base.join('')}</g><g>${over.join('')}</g>`,
    `<g clip-path="url(#nameclip)"><rect class="sweep motion" x="${gx - 300}" y="${gy}" width="220" height="${gh}" fill="url(#shine)"/></g>`,
  );

  // Role, location, highlights.
  const tx = gx + 4;
  let y = gy + gh + 52;
  const roleLines = wrap(config.role, Math.floor(areaW / (26 * 0.6)), 2);
  roleLines.forEach((line, i) => {
    c.add(c.text(tx, y, line, { size: 26, weight: 700, cls: c.a('rise', 2.5 + i * 0.12) }));
    y += 34;
  });
  const loc = [config.location, '@' + config.username].filter(Boolean).join('  ·  ');
  c.add(
    `<g class="${c.a('rise', 2.75)}"><rect x="${tx}" y="${y - 13}" width="12" height="12" rx="3" fill="${t.hi}"/>` +
      c.text(tx + 22, y - 2, loc, { size: 18, fill: t.muted }) +
      '</g>',
  );
  y += 26;
  let px = tx;
  (config.highlights ?? []).forEach((h, i) => {
    const w = textWidth(h, 14) + 24;
    if (px + w > FULL - 40) return;
    const last = i === config.highlights.length - 1;
    c.add(
      `<g class="${c.a('pop', 3 + i * 0.15)}"><rect x="${round(px)}" y="${y}" width="${round(w)}" height="28" rx="7" fill="${t.sq[0]}" stroke="${last ? t.hi : t.border}"/>` +
        c.text(px + w / 2, y + 19, h, { size: 14, fill: last ? t.hi : t.text, anchor: 'middle' }) +
        '</g>',
    );
    px += w + 10;
  });
  return c;
};

// ---------------------------------------------------------------- 2. About (git log)
export const about = (ctx, t) => {
  const { config } = ctx;
  const items = config.about ?? [];
  const step = 46;
  const y0 = 104;
  const h = y0 + (items.length - 1) * step + 84;
  const c = new Card({ w: FULL, h, theme: t, title: 'About: ' + items.map((i) => i.message).join('; ') });
  c.add(c.frame({ title: 'git log --graph', hint: '~/' + config.username.toLowerCase() }));
  const gx = 50;
  const per = 0.5;
  items.forEach((it, i) => {
    const y = y0 + i * step;
    const d = 0.4 + i * per;
    if (i < items.length - 1)
      c.add(`<rect x="${gx - 1.5}" y="${y}" width="3" height="${step}" fill="${t.sq[2]}" class="${c.a('grow', d + 0.15)}"/>`);
    c.add(`<rect x="${gx - 8}" y="${y - 8}" width="16" height="16" rx="4" fill="${i === 0 ? t.hi : t.sq[3]}" class="${c.a('pop', d)}"/>`);
    const hash = shortHash(it.message + '|' + it.date);
    let x = 80;
    const parts = [c.text(x, y + 6, hash, { size: 17, weight: 700, fill: t.hi })];
    x += textWidth(hash + ' ', 17);
    if (i === 0) {
      const head = '(HEAD -> main)';
      parts.push(c.text(x, y + 6, head, { size: 17, weight: 700, fill: t.text }));
      x += textWidth(head + ' ', 17);
    }
    const date = it.date ?? '';
    const room = Math.floor((FULL - 40 - textWidth(date, 15) - 24 - x) / (17 * 0.6));
    const msg = it.message.length > room ? it.message.slice(0, room - 1) + '…' : it.message;
    parts.push(c.text(x, y + 6, msg, { size: 17 }));
    parts.push(c.text(FULL - 40, y + 6, date, { size: 15, fill: t.muted, anchor: 'end' }));
    c.add(`<g class="${c.a('slide', d + 0.05)}">${parts.join('')}</g>`);
  });
  // A prompt with a blinking square cursor.
  const py = y0 + (items.length - 1) * step + 50;
  const prompt = `${config.username.toLowerCase()}@github:~$`;
  c.kind('blink', { css: `@keyframes k-blink{0%,49%{opacity:1}50%,100%{opacity:0}}.blink{animation:k-blink 1.1s steps(1) infinite}` });
  c.add(
    `<g class="${c.a('fade', 0.4 + items.length * per)}">` +
      c.text(36, py + 6, prompt, { size: 17, fill: t.muted }) +
      `<rect x="${round(36 + textWidth(prompt + ' ', 17))}" y="${py - 9}" width="11" height="19" rx="2" fill="${t.hi}" class="blink"/></g>`,
  );
  return c;
};

// ---------------------------------------------------------------- 3. Stack
export const stack = (ctx, t) => {
  const { config } = ctx;
  const tools = (config.stack ?? []).slice(0, 16);
  const per = 8;
  const gap = 16;
  const tile = (FULL - 80 - gap * (per - 1)) / per;
  const y0 = 80;
  const rows = Math.ceil(tools.length / per);
  const h = y0 + rows * tile + (rows - 1) * gap + 36;
  const c = new Card({ w: FULL, h, theme: t, title: 'Stack: ' + tools.map((x) => x.name).join(', ') });
  c.add(c.frame({ title: 'Stack', hint: `${tools.length} tools` }));
  tools.forEach((tool, i) => {
    const x = 40 + (i % per) * (tile + gap);
    const y = y0 + Math.floor(i / per) * (tile + gap);
    const size = tool.name.length > 12 ? 13 : 15;
    c.add(
      `<g transform="translate(${round(x)} ${y})"><g class="${c.a('flip', 0.3 + i * 0.13)}">` +
        `<rect width="${round(tile)}" height="${round(tile)}" rx="12" fill="${t.sq[0]}" stroke="${t.border}"/>` +
        drawIcon(tool, round((tile - 52) / 2), 24, 52, t.hi) +
        c.text(tile / 2, tile - 22, tool.name, { size, anchor: 'middle' }) +
        '</g></g>',
    );
  });
  return c;
};

// ---------------------------------------------------------------- 4. Stats
export const stats = (ctx, t) => {
  const { data } = ctx;
  const s = data.stats;
  const items = [
    ['Commits', s.commits],
    ['PRs', s.prs],
    ['Issues', s.issues],
    ['Stars', s.stars],
    ['Repos', s.repos],
  ];
  const c = new Card({ w: HALF, h: 400, theme: t, title: 'GitHub stats: ' + items.map(([k, v]) => `${v} ${k}`).join(', ') });
  c.add(c.frame({ title: 'Stats', hint: 'all time', sample: data.sample }));
  const maxV = Math.max(1, ...items.map(([, v]) => v));
  const rowsFor = (v) => (v <= 0 ? 0 : Math.max(1, Math.round((10 * Math.log10(v + 1)) / Math.log10(maxV + 1))));
  const slot = (HALF - 72) / items.length;
  const baseY = 330;
  const bp = 18;
  const bs = 15;
  c.add(`<rect x="36" y="${baseY + 6}" width="${HALF - 72}" height="2" rx="1" fill="${t.border}"/>`);
  items.forEach(([label, v], i) => {
    const cx = 36 + slot * (i + 0.5);
    const rows = rowsFor(v);
    const d0 = 0.3 + i * 0.3;
    for (let r = 0; r < rows; r++) {
      const lv = 1 + Math.min(3, Math.floor((r / 10) * 4));
      const y = baseY - (r + 1) * bp + 3;
      const blocks = [0, 1, 2].map((k) => `<rect x="${round(cx - 25.5 + k * bp)}" y="${y}" width="${bs}" height="${bs}" rx="3" fill="${t.sq[lv]}"/>`);
      c.add(`<g class="${c.a('drop', d0 + r * 0.08)}">${blocks.join('')}</g>`);
    }
    const top = baseY - rows * bp - 12;
    c.add(c.text(cx, top, fmt(v), { size: 22, weight: 700, anchor: 'middle', cls: c.a('rise', d0 + rows * 0.08 + 0.2) }));
    c.add(c.text(cx, baseY + 34, label, { size: 15, fill: t.muted, anchor: 'middle', cls: c.a('fade', d0) }));
  });
  return c;
};

// ---------------------------------------------------------------- 5. Languages
const langColors = (t) =>
  t.mode === 'light'
    ? ['#9A0B10', '#E1141A', '#F08A80', '#F7C6BF', '#7A5E5A', '#D7C2BC']
    : ['#FF5A5E', '#E1141A', '#9A1218', '#5A0D12', '#A98F8B', '#4E3B39'];

export const languages = (ctx, t) => {
  const { data, config } = ctx;
  const langs = languageSquares(data.languages ?? [], config.languages ?? {});
  const c = new Card({ w: HALF, h: 400, theme: t, title: 'Languages: ' + langs.map((l) => `${l.name} ${l.squares}%`).join(', ') });
  c.add(c.frame({ title: 'Languages', hint: 'by bytes of code', sample: data.sample }));
  const colors = langColors(t);
  const pitch = 26;
  const x0 = 36;
  const y0 = 86;
  if (!langs.length) {
    c.add(c.text(36, 200, 'No language data yet.', { size: 16, fill: t.muted }));
    return c;
  }
  let k = 0;
  langs.forEach((l, j) => {
    for (let q = 0; q < l.squares; q++, k++) {
      const x = x0 + (k % 10) * pitch;
      const y = y0 + Math.floor(k / 10) * pitch;
      c.add(`<rect x="${x}" y="${y}" width="22" height="22" rx="4" fill="${colors[j % colors.length]}" class="${c.a('pop', 0.3 + k * 0.025)}"/>`);
    }
  });
  let start = 0;
  langs.forEach((l, j) => {
    const y = 100 + j * 38;
    c.add(
      `<g class="${c.a('slide', 0.3 + start * 0.025)}"><rect x="330" y="${y}" width="16" height="16" rx="4" fill="${colors[j % colors.length]}"/>` +
        c.text(356, y + 13, l.name, { size: 16 }) +
        c.text(HALF - 36, y + 13, `${l.squares}%`, { size: 16, weight: 700, fill: t.muted, anchor: 'end' }) +
        '</g>',
    );
    start += l.squares;
  });
  c.add(c.text(330, 348, '1 square = 1%', { size: 13, fill: t.muted, cls: c.a('fade', 2.8) }));
  return c;
};

// ---------------------------------------------------------------- 6. Streak
export const streak = (ctx, t) => {
  const { data } = ctx;
  const days = data.calendar.days;
  const { longest, current } = streaks(days);
  const total = data.calendar.total ?? days.reduce((s, d) => s + d.count, 0);
  const c = new Card({
    w: FULL,
    h: 300,
    theme: t,
    title: `${fmt(total)} contributions in the past year. Longest streak ${longest.len} ${longest.len === 1 ? 'day' : 'days'}, current streak ${current.len} ${current.len === 1 ? 'day' : 'days'}.`,
  });
  c.add(c.frame({ title: 'Contributions', hint: 'past year', sample: data.sample }));
  const pitch = 15;
  const cell = 12;
  const x0 = 40;
  const y0 = 104;
  const first = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
  const pos = (i) => ({ col: Math.floor((i + first) / 7), row: (i + first) % 7 });

  // Month labels.
  let lastCol = -10;
  let lastMonth = -1;
  days.forEach((d, i) => {
    const { col, row } = pos(i);
    const month = new Date(d.date + 'T00:00:00Z').getUTCMonth();
    if (row === 0 || i === 0) {
      if (month !== lastMonth && col - lastCol >= 3) {
        c.add(c.text(x0 + col * pitch, y0 - 10, monthName(month), { size: 12, fill: t.muted, cls: c.a('fade', 0.2) }));
        lastCol = col;
      }
      lastMonth = month;
    }
  });
  const cells = days.map((d, i) => {
    const { col, row } = pos(i);
    return `<rect x="${x0 + col * pitch}" y="${y0 + row * pitch}" width="${cell}" height="${cell}" rx="2.5" fill="${t.sq[d.level]}" class="${c.a('pop', 0.2 + col * 0.022 + row * 0.01)}"/>`;
  });
  c.add(`<g>${cells.join('')}</g>`);

  // The longest streak lights up one day at a time.
  if (longest.len > 0) {
    const stepT = Math.min(0.12, 2.6 / longest.len);
    const ring = t.mode === 'dark' ? '#FFD2CF' : '#5C0508';
    const glow = [];
    for (let k = 0; k < longest.len; k++) {
      const { col, row } = pos(longest.from + k);
      glow.push(
        `<rect x="${x0 + col * pitch}" y="${y0 + row * pitch}" width="${cell}" height="${cell}" rx="2.5" fill="${t.hi}" stroke="${ring}" stroke-width="1.2" class="${c.a('glow', 1.6 + k * stepT)}"/>`,
      );
    }
    c.add(`<g>${glow.join('')}</g>`);
  }

  // Legend.
  const cols = pos(days.length - 1).col + 1;
  const right = x0 + cols * pitch - 3;
  const ly = y0 + 7 * pitch + 22;
  c.add(`<g class="${c.a('fade', 1.4)}">`);
  c.add(c.text(right - 5 * pitch - 10, ly + 10, 'Less', { size: 12, fill: t.muted, anchor: 'end' }));
  t.sq.forEach((col, i) => c.add(`<rect x="${right - (5 - i) * pitch + 3}" y="${ly}" width="${cell}" height="${cell}" rx="2.5" fill="${col}"/>`));
  c.add(c.text(right + 8, ly + 10, 'More', { size: 12, fill: t.muted }));
  c.add(`<rect x="${x0}" y="${ly}" width="${cell}" height="${cell}" rx="2.5" fill="${t.hi}" stroke="${t.mode === 'dark' ? '#FFD2CF' : '#5C0508'}" stroke-width="1.2"/>`);
  c.add(c.text(x0 + 20, ly + 10, 'longest streak', { size: 12, fill: t.muted }));
  c.add('</g>');

  // Numbers on the right.
  const sx = right + 72;
  const range = (a, b) => (a ? (a === b ? fmtDate(a) : `${fmtShort(a)} – ${fmtDate(b)}`) : 'No streak right now');
  const blocks = [
    [fmt(total), 'contributions', `${fmtDate(days[0].date)} – ${fmtDate(days[days.length - 1].date)}`],
    [String(current.len), current.len === 1 ? 'day, current streak' : 'days, current streak', range(current.start, current.end)],
    [String(longest.len), longest.len === 1 ? 'day, longest streak' : 'days, longest streak', range(longest.start, longest.end)],
  ];
  blocks.forEach(([num, label, sub], i) => {
    const y = 96 + i * 66;
    c.add(
      `<g class="${c.a('rise', 1.2 + i * 0.25)}">` +
        c.text(sx, y + 26, num, { size: 30, weight: 700, fill: i === 2 ? t.hi : t.text }) +
        c.text(sx + textWidth(num, 30) + 12, y + 24, label, { size: 15, fill: t.text }) +
        c.text(sx, y + 48, sub, { size: 13, fill: t.muted }) +
        '</g>',
    );
  });
  return c;
};

// ---------------------------------------------------------------- 7. Projects
export const projectsHeading = (ctx, t) => {
  const n = (ctx.config.projects ?? []).length;
  const c = new Card({ w: FULL, h: 84, theme: t, title: 'Projects' });
  c.add(c.frame({ title: 'Projects', hint: `${n} repos  ·  click a card to open it`, y: 50 }));
  return c;
};

export const project = (p, i) => (ctx, t) => {
  const c = new Card({ w: HALF, h: 210, theme: t, title: `${p.name}: ${p.description}` });
  c.add(c.frame());
  c.add(`<g class="${c.a('pop', 0.2)}">${drawIcon({ icon: 'repo' }, 30, 30, 26, t.hi)}</g>`);
  c.add(c.text(68, 51, p.name, { size: 22, weight: 700, cls: c.a('slide', 0.3) }));
  if (p.status) {
    const w = textWidth(p.status, 12) + 20;
    c.add(
      `<g class="${c.a('fade', 0.5)}"><rect x="${round(HALF - 30 - w)}" y="32" width="${round(w)}" height="22" rx="6" fill="none" stroke="${t.hi}" stroke-dasharray="3 3"/>` +
        c.text(HALF - 30 - w / 2, 47, p.status, { size: 12, fill: t.hi, anchor: 'middle' }) +
        '</g>',
    );
  } else {
    // a small "open" arrow made of squares
    const ax = HALF - 52;
    c.add(
      `<g class="${c.a('pop', 0.5)}" fill="${t.sq[3]}">` +
        [
          [1, 0],
          [2, 0],
          [3, 0],
          [3, 1],
          [3, 2],
          [2, 1],
          [1, 2],
          [0, 3],
        ]
          .map(([cx, cy]) => `<rect x="${ax + cx * 6}" y="${32 + cy * 6}" width="5" height="5" rx="1"/>`)
          .join('') +
        '</g>',
    );
  }
  wrap(p.description, Math.floor((HALF - 64) / (15.5 * 0.6)), 3).forEach((line, k) =>
    c.add(c.text(32, 92 + k * 24, line, { size: 15.5, fill: t.muted, cls: c.a('rise', 0.45 + k * 0.1) })),
  );
  let x = 32;
  const y = 166;
  c.add(`<g class="${c.a('fade', 0.8)}"><rect x="${x}" y="${y + 6}" width="12" height="12" rx="3" fill="${t.hi}"/>`);
  c.add(c.text(x + 20, y + 17, p.language, { size: 14 }) + '</g>');
  x += 20 + textWidth(p.language, 14) + 18;
  (p.tags ?? []).forEach((tag, k) => {
    const w = textWidth(tag, 13) + 18;
    if (x + w > HALF - 30) return;
    c.add(
      `<g class="${c.a('pop', 0.9 + k * 0.1)}"><rect x="${round(x)}" y="${y}" width="${round(w)}" height="24" rx="6" fill="${t.sq[0]}" stroke="${t.border}"/>` +
        c.text(x + w / 2, y + 17, tag, { size: 13, fill: t.muted, anchor: 'middle' }) +
        '</g>',
    );
    x += w + 8;
  });
  return c;
};

// ---------------------------------------------------------------- 8. Links
export const link = (l, i) => (ctx, t) => {
  const c = new Card({ w: 300, h: 90, theme: t, title: `${l.label}: ${l.handle ?? l.url}` });
  c.add(c.frame());
  c.add(`<g class="${c.a('pop', 0.2 + i * 0.15)}">${drawIcon(l, 22, 27, 36, t.hi)}</g>`);
  c.add(c.text(74, 42, l.label, { size: 20, weight: 700, cls: c.a('slide', 0.35 + i * 0.15) }));
  if (l.handle) c.add(c.text(74, 64, l.handle, { size: 13, fill: t.muted, cls: c.a('slide', 0.45 + i * 0.15) }));
  return c;
};

// ---------------------------------------------------------------- 9. Footer
export const footer = (ctx, t) => {
  const c = new Card({ w: FULL, h: 176, theme: t, title: 'git push origin main: Everything up-to-date' });
  c.add(c.frame());
  const cmd = 'git push origin main';
  const x = 40;
  const sx = x + textWidth('$ ', 18);
  c.add(c.text(x, 58, '$', { size: 18, weight: 700, fill: t.hi }));
  c.add(c.text(sx, 58, cmd, { size: 18 }));
  const T = c.period;
  const pc = (s) => round((s / T) * 100);
  c.kind('type', {
    css:
      `@keyframes k-type{0%,${pc(0.3)}%{transform:scaleX(1)}${pc(1.6)}%,90%{transform:scaleX(0)}${pc(T * 0.9 + 0.3)}%,100%{transform:scaleX(1)}}` +
      `.type{animation:k-type ${T}s steps(${cmd.length},end) infinite;transform-box:fill-box;transform-origin:100% 50%}`,
  });
  c.add(`<rect class="type" x="${sx - 2}" y="38" width="${round(textWidth(cmd, 18) + 8)}" height="28" fill="${t.bg}"/>`);

  const y2 = 102;
  c.add(c.text(x, y2, 'Writing objects:', { size: 16, fill: t.muted, cls: c.a('fade', 1.8) }));
  const bx = x + textWidth('Writing objects: ', 16) + 6;
  const nSq = 48;
  const bp = 15;
  const empties = [];
  const fills = [];
  for (let k = 0; k < nSq; k++) {
    empties.push(`<rect x="${bx + k * bp}" y="${y2 - 13}" width="12" height="12" rx="2.5" fill="${t.sq[0]}"/>`);
    const lv = k < nSq * 0.25 ? 2 : k < nSq * 0.75 ? 3 : 4;
    fills.push(`<rect x="${bx + k * bp}" y="${y2 - 13}" width="12" height="12" rx="2.5" fill="${t.sq[lv]}" class="${c.a('pop', 2 + k * 0.035)}"/>`);
  }
  c.add(`<g class="${c.a('fade', 1.8)}">${empties.join('')}</g><g>${fills.join('')}</g>`);
  const endX = bx + nSq * bp + 10;
  c.add(c.text(endX, y2, '100% (done)', { size: 16, fill: t.muted, cls: c.a('fade', 2 + nSq * 0.035) }));
  c.add(c.text(x, 144, 'Everything up-to-date', { size: 18, weight: 700, fill: t.hi, cls: c.a('rise', 3.9) }));
  c.add(c.text(FULL - 40, 144, 'thanks for scrolling', { size: 14, fill: t.muted, anchor: 'end', cls: c.a('fade', 4.3) }));
  return c;
};
