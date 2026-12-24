/**
 * Draws maths text and picture hints. Text is always set with textContent, never innerHTML.
 *
 * Classes you may style (nothing depends on outside CSS; the layout below is set inline):
 *   mt-text                    wrapper returned by mathsText
 *   mt-frac, mt-num, mt-den    stacked fraction, its top and its bottom (the line is mt-den's border-top)
 *   mt-scaffold, mt-<kind>     the <svg> returned by renderScaffold; it fills its container's width
 *                              and keeps its own shape, so limit it with max-width / max-height
 * Drawn for a dark panel (#173044) and readable from about 300 CSS px wide.
 */
import type { Scaffold } from '../maths/types';

const NS = 'http://www.w3.org/2000/svg';
const TEAL = '#23C7B1', AMBER = '#F6B749', VIOLET = '#8D72DA', WHITE = '#F8F9FC', INK = '#173044';
const W = 600;
const PARTS: Record<number, [string, string]> = {
  2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['quarter', 'quarters'], 5: ['fifth', 'fifths'], 6: ['sixth', 'sixths'], 7: ['seventh', 'sevenths'],
  8: ['eighth', 'eighths'], 9: ['ninth', 'ninths'], 10: ['tenth', 'tenths'], 12: ['twelfth', 'twelfths'], 100: ['hundredth', 'hundredths'], 1000: ['thousandth', 'thousandths'],
};
/** "3 quarters", or "3 over 14" where there is no everyday name. */
export function sayFraction(n: number, d: number): string {
  const p = PARTS[d];
  return p ? `${n} ${p[n === 1 ? 0 : 1]}` : `${n} over ${d}`;
}
/** Whole text as it would be read aloud. */
export function sayMaths(text: string): string {
  return text.replace(/(\d)?\{(\d+)\/(\d+)\}/g, (_, whole: string | undefined, n: string, d: string) => `${whole ? `${whole} and ` : ''}${sayFraction(Number(n), Number(d))}`)
    .replace(/−/g, ' minus ').replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/\s+/g, ' ').trim();
}

type Piece = { text: string } | { n: string; d: string; mixed: boolean };
function split(text: string): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const m of text.matchAll(/\{(\d+)\/(\d+)\}/g)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ n: m[1], d: m[2], mixed: /\d/.test(text[m.index - 1] ?? '') });
    at = m.index + m[0].length;
  }
  if (at < text.length || !out.length) out.push({ text: text.slice(at) });
  return out;
}

export function mathsText(text: string): HTMLElement {
  const root = document.createElement('span');
  root.className = 'mt-text';
  for (const p of split(text)) {
    const el = document.createElement('span');
    if ('text' in p) { el.textContent = p.text; root.appendChild(el); continue; }
    el.className = 'mt-frac';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', `${p.mixed ? 'and ' : ''}${sayFraction(Number(p.n), Number(p.d))}`);
    el.setAttribute('style', 'display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;font-size:.78em;line-height:1.1;margin:0 .15em');
    const top = document.createElement('span'), bottom = document.createElement('span');
    top.className = 'mt-num'; bottom.className = 'mt-den';
    top.setAttribute('style', 'padding:0 .15em');
    bottom.setAttribute('style', 'padding:0 .15em;border-top:.09em solid currentColor');
    top.textContent = p.n; bottom.textContent = p.d;
    el.appendChild(top); el.appendChild(bottom);
    root.appendChild(el);
  }
  return root;
}

type Attrs = Record<string, string | number>;
function make(tag: string, attrs: Attrs): SVGElement {
  const el = document.createElementNS(NS, tag) as SVGElement;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, typeof v === 'number' ? String(Math.round(v * 100) / 100) : v);
  return el;
}
/** Generous estimate, because the real font is not known here. */
const charW = (c: string): number => (/[.,:;'!|il ]/.test(c) ? 0.32 : /[mwMW%]/.test(c) ? 0.95 : 0.62);
const textW = (t: string): number => [...t].reduce((w, c) => w + charW(c), 0);
const pieceW = (p: Piece): number => ('text' in p ? textW(p.text) : Math.max(textW(p.n), textW(p.d)) * 0.8 + 0.25);
const width = (t: string): number => split(t).reduce((w, p) => w + pieceW(p), 0);

/** Text centred on (x, y), shrunk to fit max. Fractions are stacked. */
function label(svg: SVGElement, text: string, x: number, y: number, size: number, max: number, fill = WHITE, anchor: 'middle' | 'start' = 'middle'): void {
  const s = Math.min(size, max / width(text));
  let left = anchor === 'middle' ? x - (width(text) * s) / 2 : x;
  const put = (t: string, cx: number, cy: number, fs: number): void => {
    const el = make('text', { x: cx, y: cy + fs * 0.36, 'font-size': fs, 'font-weight': 700, fill, 'text-anchor': 'middle' });
    el.textContent = t;
    svg.appendChild(el);
  };
  const pieces = split(text);
  if (pieces.length === 1 && 'text' in pieces[0] && anchor === 'start') {
    const el = make('text', { x, y: y + s * 0.36, 'font-size': s, 'font-weight': 700, fill });
    el.textContent = text;
    svg.appendChild(el);
    return;
  }
  for (const p of pieces) {
    const w = pieceW(p) * s, mid = left + w / 2;
    if ('text' in p) put(p.text.trim(), mid, y, s);
    else {
      put(p.n, mid, y - s * 0.5, s * 0.8);
      put(p.d, mid, y + s * 0.5, s * 0.8);
      svg.appendChild(make('line', { x1: left + s * 0.06, x2: left + w - s * 0.06, y1: y, y2: y, stroke: fill, 'stroke-width': Math.max(2.5, s * 0.08), 'stroke-linecap': 'round' }));
    }
    left += w;
  }
}
/** Breaks a long line at spaces. */
function wrap(text: string, size: number, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && width(next) * size > max) { out.push(line); line = word; } else line = next;
  }
  return [...out, line];
}
function canvas(kind: string, height: number, say: string): SVGElement {
  const svg = make('svg', { viewBox: `0 0 ${W} ${Math.ceil(height)}`, width: '100%', role: 'img', 'aria-label': say, class: `mt-scaffold mt-${kind}`, preserveAspectRatio: 'xMidYMid meet', style: 'display:block;font-family:inherit' });
  return svg;
}
const spoken = (t: string): string => (t === '?' ? 'unknown' : sayMaths(t));

function numberLine(s: Extract<Scaffold, { kind: 'numberLine' }>): SVGElement {
  // Not strictly to scale: every gap keeps a minimum width so labels stay readable, as on a sketched number line.
  const stops = [...new Set([s.min, s.max, ...s.marks.map((m) => m.at), ...s.jumps.flatMap((j) => [j.from, j.to])])].sort((a, b) => a - b);
  const left = 60, span = W - 2 * left, gaps = stops.length - 1, least = Math.min(105, (span / Math.max(1, gaps)) * 0.8);
  const x = new Map<number, number>();
  let at = left;
  stops.forEach((v, i) => {
    if (i) at += least + (span - least * gaps) * ((v - stops[i - 1]) / (s.max - s.min));
    x.set(v, at);
  });
  const px = (v: number): number => x.get(v)!;
  const size = 32, y = 150;
  const crowded = s.marks.some((m, i) => i > 0 && (width(m.label) + width(s.marks[i - 1].label)) / 2 * size + 8 > Math.abs(px(m.at) - px(s.marks[i - 1].at)));
  const svg = canvas('numberLine', crowded ? 240 : 205, `Number line from ${sayMaths(String(s.min))} to ${sayMaths(String(s.max))}. Marks: ${s.marks.map((m) => spoken(m.label)).join(', ')}.${s.jumps.length ? ` Jumps: ${s.jumps.map((j) => spoken(j.label)).join(', ')}.` : ''}`);
  svg.appendChild(make('line', { x1: 24, x2: W - 24, y1: y, y2: y, stroke: WHITE, 'stroke-width': 5, 'stroke-linecap': 'round' }));
  for (const j of s.jumps) {
    const a = px(j.from), b = px(j.to), w = Math.abs(b - a), h = Math.min(72, 34 + w * 0.16), dir = Math.sign(b - a) || 1;
    svg.appendChild(make('path', { d: `M ${a} ${y - 8} C ${a + (b - a) * 0.2} ${y - 8 - h * 1.25} ${a + (b - a) * 0.8} ${y - 8 - h * 1.25} ${b} ${y - 12}`, fill: 'none', stroke: TEAL, 'stroke-width': 6, 'stroke-linecap': 'round' }));
    svg.appendChild(make('polygon', { points: `${b},${y - 4} ${b - dir * 20},${y - 18} ${b - dir * 1},${y - 29}`, fill: TEAL }));
    label(svg, j.label, (a + b) / 2, y - 8 - h - 20, 34, Math.max(w - 4, 60), AMBER);
  }
  s.marks.forEach((m, i) => {
    const down = crowded && i % 2 === 1;
    svg.appendChild(make('line', { x1: px(m.at), x2: px(m.at), y1: y - 12, y2: y + (down ? 48 : 14), stroke: WHITE, 'stroke-width': 5, 'stroke-linecap': 'round' }));
    const half = (width(m.label) * size) / 2 + 4;
    label(svg, m.label, Math.min(W - half, Math.max(half, px(m.at))), y + (down ? 70 : 36), size, 190);
  });
  return svg;
}

function array(s: Extract<Scaffold, { kind: 'array' }>): SVGElement {
  const cut = s.splitAfterCol && s.splitAfterCol < s.cols ? s.splitAfterCol : 0;
  const step = Math.min(560 / (s.cols + (cut ? 0.6 : 0)), 380 / s.rows, 62);
  const wide = step * (s.cols + (cut ? 0.6 : 0)), left = (W - wide) / 2;
  const svg = canvas('array', step * s.rows + 24, `${s.rows} rows of ${s.cols} dots${cut ? `, split into ${cut} and ${s.cols - cut}` : ''}`);
  for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
    const after = cut > 0 && c >= cut;
    svg.appendChild(make('circle', { cx: left + step * (c + 0.5 + (after ? 0.6 : 0)), cy: 12 + step * (r + 0.5), r: step * 0.37, fill: after ? AMBER : TEAL }));
  }
  if (cut) svg.appendChild(make('line', { x1: left + step * (cut + 0.3), x2: left + step * (cut + 0.3), y1: 8, y2: step * s.rows + 16, stroke: WHITE, 'stroke-width': 3, 'stroke-dasharray': '10 8' }));
  return svg;
}

function fractionBars(s: Extract<Scaffold, { kind: 'fractionBars' }>): SVGElement {
  const beside = s.bars.every((b) => width(b.label) * 34 <= 120);
  const bar = 58, row = beside ? 84 : 146, x0 = beside ? 138 : 12, long = W - 12 - x0;
  const svg = canvas('fractionBars', row * s.bars.length + 8, s.bars.map((b) => `${sayMaths(b.label)}: bar cut into ${b.parts}, ${b.shaded} shaded`).join('. '));
  s.bars.forEach((b, i) => {
    const top = 8 + row * i + (beside ? 10 : 78);
    if (beside) label(svg, b.label, 66, top + bar / 2, 36, 122); else label(svg, b.label, W / 2, top - 42, 36, W - 30);
    const w = long / b.parts;
    for (let p = 0; p < b.parts; p++) {
      svg.appendChild(make('rect', { x: x0 + w * p, y: top, width: w, height: bar, fill: p < b.shaded ? [AMBER, TEAL, VIOLET][i % 3] : '#254862', stroke: p < b.shaded ? INK : '#7F9BB0', 'stroke-width': b.parts > 24 ? 1.5 : 3 }));
    }
    svg.appendChild(make('rect', { x: x0, y: top, width: long, height: bar, rx: 4, fill: 'none', stroke: WHITE, 'stroke-width': 4 }));
  });
  return svg;
}

function barModel(s: Extract<Scaffold, { kind: 'barModel' }>): SVGElement {
  const x0 = 10, long = W - 20, h = 78, total = s.parts.reduce((t, p) => t + p.weight, 0);
  const svg = canvas('barModel', h * 2 + 28, `Bar model. The whole is ${spoken(s.whole)}. ${s.parts.length > 1 && s.parts.every((p) => p.label === s.parts[0].label && p.weight === s.parts[0].weight) ? `It is cut into ${s.parts.length} equal parts, each ${spoken(s.parts[0].label)}` : `Its parts are ${s.parts.map((p) => spoken(p.label)).join(', ')}`}.`);
  const box = (x: number, y: number, w: number, text: string, fill: string): void => {
    const unknown = text === '?';
    svg.appendChild(make('rect', { x: x + 3, y, width: Math.max(4, w - 6), height: h, rx: 10, fill: unknown ? '#254862' : fill, stroke: unknown ? AMBER : WHITE, 'stroke-width': 4, ...(unknown ? { 'stroke-dasharray': '12 8' } : {}) }));
    label(svg, text, x + w / 2, y + h / 2, 38, w - 14, unknown ? AMBER : fill === VIOLET ? WHITE : INK);
  };
  box(x0, 8, long, s.whole, VIOLET);
  // In proportion, except that a very thin part is kept wide enough to read its label.
  const least = s.parts.map((p) => Math.min(width(p.label) * 28 + 16, long / s.parts.length));
  const small = s.parts.map((p, i) => (p.weight / total) * long < least[i]);
  const room = long - least.reduce((t, l, i) => t + (small[i] ? l : 0), 0);
  const rest = s.parts.reduce((t, p, i) => t + (small[i] ? 0 : p.weight), 0) || 1;
  let x = x0;
  s.parts.forEach((p, i) => {
    const w = small[i] ? least[i] : (p.weight / rest) * room;
    box(x, h + 20, w, p.label, i % 2 ? AMBER : TEAL);
    x += w;
  });
  return svg;
}

function stepsList(s: Extract<Scaffold, { kind: 'steps' }>): SVGElement {
  const size = 36, rows = s.lines.map((l) => { const lines = wrap(l, size, W - 90); return { lines, line: l.includes('{') ? 82 : 46 }; });
  const heights = rows.map((r) => r.lines.length * r.line + 22);
  const svg = canvas('steps', heights.reduce((a, b) => a + b + 10, 6), s.lines.map((l) => sayMaths(l.replace(/\?/g, 'what number'))).join('. '));
  let y = 8;
  rows.forEach((r, i) => {
    const colour = [TEAL, AMBER, VIOLET][i % 3];
    svg.appendChild(make('rect', { x: 8, y, width: W - 16, height: heights[i], rx: 12, fill: '#254862' }));
    svg.appendChild(make('rect', { x: 8, y, width: 14, height: heights[i], rx: 6, fill: colour }));
    r.lines.forEach((l, k) => label(svg, l, 48, y + 11 + r.line * (k + 0.5), size, W - 80, WHITE, 'start'));
    y += heights[i] + 10;
  });
  return svg;
}

export function renderScaffold(s: Scaffold): SVGElement {
  switch (s.kind) {
    case 'numberLine': return numberLine(s);
    case 'array': return array(s);
    case 'fractionBars': return fractionBars(s);
    case 'barModel': return barModel(s);
    case 'steps': return stepsList(s);
  }
}
