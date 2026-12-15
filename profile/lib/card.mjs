// A Card collects SVG markup, the letters it uses and the animation classes it needs,
// then writes one self-contained SVG: no scripts, no outside files.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import { esc, round } from './util.mjs';

const require = createRequire(import.meta.url);
const FONT_FILES = {
  400: require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
  700: require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'),
};
const fontCache = {};
const loadFont = async (w) => (fontCache[w] ??= await readFile(FONT_FILES[w]));

// Every card loops: build, hold, clear, build again.
// Elements are hidden while they wait for their delay (fill-mode: both),
// and the resting state, with no animation at all, is the finished card.
const HOLD_END = 0.9;

const KINDS = {
  pop: { from: 'opacity:0;transform:scale(.15)', to: 'opacity:1;transform:scale(1)', dur: 0.45, ease: 'cubic-bezier(.2,.9,.3,1.35)' },
  fade: { from: 'opacity:0', to: 'opacity:1', dur: 0.5, ease: 'ease-out' },
  rise: { from: 'opacity:0;transform:translateY(16px)', to: 'opacity:1;transform:translateY(0)', dur: 0.55, ease: 'cubic-bezier(.2,.8,.2,1)' },
  slide: { from: 'opacity:0;transform:translateX(-18px)', to: 'opacity:1;transform:translateX(0)', dur: 0.5, ease: 'cubic-bezier(.2,.8,.2,1)' },
  drop: { from: 'opacity:0;transform:translateY(-120px)', to: 'opacity:1;transform:translateY(0)', dur: 0.55, ease: 'cubic-bezier(.3,1.35,.5,1)' },
  flip: { from: 'opacity:0;transform:scaleX(0)', to: 'opacity:1;transform:scaleX(1)', dur: 0.5, ease: 'cubic-bezier(.3,1.3,.5,1)' },
  grow: { from: 'transform:scaleY(0)', to: 'transform:scaleY(1)', dur: 0.4, ease: 'ease-out', origin: '50% 0%' },
  growx: { from: 'transform:scaleX(0)', to: 'transform:scaleX(1)', dur: 0.6, ease: 'ease-out', origin: '0% 50%' },
  unveil: { from: 'opacity:1', to: 'opacity:0', dur: 0.5, ease: 'ease-in-out' },
  glow: { from: 'opacity:0;transform:scale(1.9)', to: 'opacity:1;transform:scale(1)', dur: 0.35, ease: 'cubic-bezier(.2,.9,.3,1.2)' },
};

export class Card {
  constructor({ w, h, theme, period = 12, title = '' }) {
    Object.assign(this, { w, h, th: theme, period, title });
    this.parts = [];
    this.chars = { 400: new Set(' '), 700: new Set(' ') };
    this.kinds = new Map();
    this.delays = new Map();
    this.css = [];
  }

  add(...s) {
    this.parts.push(...s);
    return this;
  }

  // Register a custom animation kind (for typing, sweeps and the like).
  kind(name, spec) {
    this.kinds.set(name, spec);
  }

  // Class names for an animated element: kind + delay.
  a(kind, delay = 0) {
    if (!this.kinds.has(kind)) this.kinds.set(kind, KINDS[kind]);
    const k = Math.max(0, Math.round(delay * 50));
    const name = `d${k}`;
    this.delays.set(name, round(k / 50));
    return `${kind} ${name}`;
  }

  text(x, y, str, o = {}) {
    const { size = 16, weight = 400, fill = this.th.text, anchor, cls, opacity, ls } = o;
    for (const ch of String(str)) this.chars[weight].add(ch);
    const attrs = [
      `x="${round(x)}"`,
      `y="${round(y)}"`,
      `font-size="${size}"`,
      weight === 700 ? 'font-weight="700"' : '',
      `fill="${fill}"`,
      anchor ? `text-anchor="${anchor}"` : '',
      cls ? `class="${cls}"` : '',
      opacity != null ? `opacity="${opacity}"` : '',
      ls ? `letter-spacing="${ls}"` : '',
    ].filter(Boolean);
    return `<text ${attrs.join(' ')}>${esc(str)}</text>`;
  }

  // The standard frame and heading every card shares.
  frame({ title, hint, sample = false, x = 36, y = 54 } = {}) {
    const t = this.th;
    const out = [`<rect x="0.5" y="0.5" width="${this.w - 1}" height="${this.h - 1}" rx="14" fill="${t.bg}" stroke="${t.border}"/>`];
    if (title) {
      // three little squares, like a tiny contribution graph, before each heading
      const sq = [t.sq[2], t.sq[3], t.sq[4]];
      sq.forEach((c, i) => out.push(`<rect x="${x + i * 12}" y="${y - 15}" width="9" height="9" rx="2" fill="${c}" class="${this.a('pop', 0.05 * i)}"/>`));
      out.push(this.text(x + 44, y - 6, title, { size: 20, weight: 700, cls: this.a('fade', 0.1) }));
    }
    if (sample) out.push(this.sampleBadge(this.w - x, y - 22));
    else if (hint) out.push(this.text(this.w - x, y - 6, hint, { size: 14, fill: t.muted, anchor: 'end', cls: this.a('fade', 0.2) }));
    return out.join('');
  }

  sampleBadge(right, top) {
    const label = 'Sample data';
    const w = label.length * 12 * 0.6 + 20;
    const t = this.th;
    return (
      `<g class="${this.a('fade', 0.2)}"><rect x="${round(right - w)}" y="${top}" width="${round(w)}" height="22" rx="6" fill="none" stroke="${t.hi}" stroke-dasharray="3 3"/>` +
      this.text(right - w / 2, top + 15, label, { size: 12, fill: t.hi, anchor: 'middle' }) +
      '</g>'
    );
  }

  async fontFaces() {
    const faces = [];
    for (const w of [400, 700]) {
      const text = [...this.chars[w]].join('');
      if (text.trim().length === 0) continue;
      const buf = await subsetFont(await loadFont(w), text, { targetFormat: 'woff2' });
      faces.push(`@font-face{font-family:'JBM';font-weight:${w};src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2')}`);
    }
    return faces.join('');
  }

  animCss() {
    const T = this.period;
    const css = [];
    for (const [name, k] of this.kinds) {
      if (k.css) {
        css.push(k.css);
        continue;
      }
      const p = round(((k.dur ?? 0.5) / T) * 100);
      const h = round(HOLD_END * 100);
      css.push(`@keyframes k-${name}{0%{${k.from}}${p}%{${k.to}}${h}%{${k.to}}${round(h + p)}%{${k.from}}100%{${k.from}}}`);
      css.push(
        `.${name}{animation:k-${name} ${T}s ${k.ease ?? 'ease-out'} infinite both;transform-box:fill-box;transform-origin:${k.origin ?? '50% 50%'}}`,
      );
    }
    // delay classes must come after the kinds so they win over the shorthand
    for (const [name, d] of [...this.delays].sort((a, b) => a[1] - b[1])) css.push(`.${name}{animation-delay:${d}s}`);
    return css.join('');
  }

  async render() {
    const style = [
      await this.fontFaces(),
      `text{font-family:'JBM',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;dominant-baseline:auto}`,
      this.animCss(),
      ...this.css,
      `@media (prefers-reduced-motion:reduce){*{animation:none!important}.motion{display:none}}`,
    ].join('');
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}" role="img" aria-label="${esc(this.title)}">` +
      `<title>${esc(this.title)}</title><style>${style}</style>` +
      this.parts.join('') +
      `</svg>\n`
    );
  }
}
