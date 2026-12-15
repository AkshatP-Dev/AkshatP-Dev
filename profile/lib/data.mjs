// Loads profile/data/github.json, or builds clearly-labelled sample data when it is missing.
import { existsSync, readFileSync } from 'node:fs';
import { rng } from './util.mjs';

const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

export const loadData = (file, config) => {
  if (existsSync(file)) {
    const d = JSON.parse(readFileSync(file, 'utf8'));
    d.calendar.days = d.calendar.days.map((x) => ({ ...x, level: typeof x.level === 'number' ? x.level : LEVELS[x.level] ?? 0 }));
    return { ...d, sample: false };
  }
  return sampleData(config);
};

const isoDay = (d) => d.toISOString().slice(0, 10);

const sampleData = (config) => {
  const rand = rng('sample:' + config.username);
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  // GitHub's graph: 53 weeks ending on today's weekday, starting on a Sunday.
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 364 - start.getUTCDay());
  const days = [];
  for (let d = new Date(start), i = 0; d <= end; d.setUTCDate(d.getUTCDate() + 1), i++) {
    const weekday = d.getUTCDay();
    const busy = 0.45 + 0.35 * Math.sin(i / 23) + (weekday === 0 || weekday === 6 ? -0.25 : 0.1);
    let count = rand() < busy ? Math.floor(rand() * 9) + 1 : 0;
    if (i > 180 && i < 214) count = Math.max(count, 1 + Math.floor(rand() * 6)); // a sample streak
    days.push({ date: isoDay(d), count, level: 0 });
  }
  const max = Math.max(...days.map((d) => d.count));
  for (const d of days) d.level = d.count === 0 ? 0 : Math.min(4, Math.ceil((d.count / max) * 4));
  const total = days.reduce((s, d) => s + d.count, 0);
  return {
    sample: true,
    login: config.username,
    stats: { commits: 486, prs: 37, issues: 12, stars: 24, repos: 9, followers: 18 },
    languages: [
      { name: 'Python', size: 412000 },
      { name: 'HCL', size: 96000 },
      { name: 'JavaScript', size: 81000 },
      { name: 'HTML', size: 54000 },
      { name: 'CSS', size: 31000 },
      { name: 'Shell', size: 9000 },
    ],
    calendar: { total, days },
  };
};

// Longest and current streaks from the calendar days.
export const streaks = (days) => {
  let best = { len: 0, start: null, end: null, from: -1 };
  let runStart = -1;
  days.forEach((d, i) => {
    if (d.count > 0) {
      if (runStart < 0) runStart = i;
      const len = i - runStart + 1;
      if (len > best.len) best = { len, start: days[runStart].date, end: d.date, from: runStart };
    } else runStart = -1;
  });
  // Current streak: ending today, or yesterday if today has nothing yet.
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let j = i;
  while (j >= 0 && days[j].count > 0) j--;
  const current = i >= 0 && i > j ? { len: i - j, start: days[j + 1].date, end: days[i].date } : { len: 0, start: null, end: null };
  return { longest: best, current };
};

// Percentages that add up to exactly 100 squares (largest remainder).
export const languageSquares = (languages, { top = 5, exclude = [] } = {}) => {
  const list = languages.filter((l) => !exclude.includes(l.name)).sort((a, b) => b.size - a.size);
  const total = list.reduce((s, l) => s + l.size, 0);
  if (!total) return [];
  let shown = list.slice(0, top);
  const rest = list.slice(top).reduce((s, l) => s + l.size, 0);
  if (rest > 0) shown = [...shown, { name: 'Other', size: rest }];
  const raw = shown.map((l) => ({ ...l, exact: (l.size / total) * 100 }));
  raw.forEach((l) => (l.squares = Math.floor(l.exact)));
  let left = 100 - raw.reduce((s, l) => s + l.squares, 0);
  [...raw].sort((a, b) => (b.exact % 1) - (a.exact % 1)).forEach((l) => left-- > 0 && l.squares++);
  return raw.filter((l) => l.squares > 0);
};
