import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { allTemplates, generate } from '../../src/maths';
import type { Scaffold } from '../../src/maths';
import { mathsText, renderScaffold, sayFraction, sayMaths } from '../../src/ui/scaffold';

/** Just enough DOM to build trees. It has no innerHTML, so using it would not go unnoticed. */
class Node {
  attrs: Record<string, string> = {}; children: Node[] = []; className = ''; private own = '';
  constructor(public tag: string) {}
  setAttribute(k: string, v: string): void { this.attrs[k] = v; }
  appendChild(n: Node): Node { this.children.push(n); return n; }
  set textContent(t: string) { this.own = t; }
  get textContent(): string { return this.own + this.children.map((c) => c.textContent).join(''); }
  set innerHTML(_: string) { throw new Error('innerHTML must not be used'); }
  all(): Node[] { return [this, ...this.children.flatMap((c) => c.all())]; }
}
const g = globalThis as { document?: unknown };
const before = g.document;
beforeAll(() => { g.document = { createElement: (t: string) => new Node(t), createElementNS: (_: string, t: string) => new Node(t) }; });
afterAll(() => { g.document = before; });
const text = (t: string): Node => mathsText(t) as unknown as Node;
const draw = (s: Scaffold): Node => renderScaffold(s) as unknown as Node;

describe('mathsText', () => {
  it('stacks fractions with spoken names', () => {
    const frac = text('What is {3/4} of 24?').all().find((n) => n.className === 'mt-frac')!;
    expect(frac.attrs['aria-label']).toBe('3 quarters');
    expect(frac.children.map((c) => [c.className, c.textContent])).toEqual([['mt-num', '3'], ['mt-den', '4']]);
    expect(text('1{1/2} m').all().find((n) => n.className === 'mt-frac')!.attrs['aria-label']).toBe('and 1 half');
    expect(sayFraction(3, 14)).toBe('3 over 14');
    expect(sayMaths('1{1/2} − {1/4}')).toBe('1 and 1 half minus 1 quarter');
  });
  it('treats markup as plain text', () => {
    const el = text('<img src=x onerror=1> {1/2}');
    expect(el.all().map((n) => n.tag)).not.toContain('img');
    expect(el.textContent).toContain('<img src=x onerror=1>');
  });
});

describe('renderScaffold', () => {
  it('draws every hint and explanation picture inside its frame, with a spoken label', () => {
    for (const t of allTemplates()) for (const difficulty of [1, 2, 3] as const) for (let seed = 0; seed < 25; seed++) {
      const q = generate({ year: t.year, mechanic: t.mechanic, topic: t.topic, difficulty, seed });
      for (const s of [q.hintVisual, q.explanationVisual]) if (s) {
        const svg = draw(s), [, , w, h] = svg.attrs.viewBox.split(' ').map(Number);
        expect(svg.attrs.role).toBe('img'); expect(svg.attrs['aria-label'].length).toBeGreaterThan(5);
        expect(svg.attrs['aria-label']).not.toMatch(/[{}]/);
        for (const n of svg.all().slice(1)) {
          for (const v of Object.values(n.attrs)) expect(v).not.toMatch(/NaN|undefined|Infinity/);
          for (const k of ['x', 'cx', 'x1', 'x2']) if (n.attrs[k]) { expect(+n.attrs[k]).toBeGreaterThanOrEqual(0); expect(+n.attrs[k]).toBeLessThanOrEqual(w); }
          for (const k of ['y', 'cy', 'y1', 'y2']) if (n.attrs[k]) { expect(+n.attrs[k]).toBeGreaterThanOrEqual(0); expect(+n.attrs[k]).toBeLessThanOrEqual(h); }
          // 22 of 600 units is 11 CSS px when the picture is 300 px wide.
          if (n.tag === 'text') { expect(+n.attrs['font-size'], `${q.id} ${n.textContent}`).toBeGreaterThanOrEqual(19); expect(n.textContent).not.toMatch(/[{}]/); }
        }
      }
    }
  });
  it('splits the dots where the hint says to split', () => {
    let seen = 0;
    for (const t of allTemplates()) for (const difficulty of [1, 2, 3] as const) for (let seed = 0; seed < 60; seed++) {
      const q = generate({ year: t.year, mechanic: t.mechanic, topic: t.topic, difficulty, seed }), said = /Split \d+ into (\d+)/.exec(q.hint);
      if (said && q.hintVisual?.kind === 'array') { seen++; expect(q.hintVisual.splitAfterCol, q.id).toBe(+said[1]); }
    }
    expect(seen).toBeGreaterThan(20);
  });
  it('draws the right number of dots and shaded parts', () => {
    expect(draw({ kind: 'array', rows: 4, cols: 7, splitAfterCol: 5 }).all().filter((n) => n.tag === 'circle')).toHaveLength(28);
    const parts = draw({ kind: 'fractionBars', bars: [{ parts: 8, shaded: 3, label: '{3/8}' }] }).all().filter((n) => n.tag === 'rect' && n.attrs.fill !== 'none');
    expect(parts).toHaveLength(8);
    expect(parts.filter((n) => n.attrs.fill === '#F6B749')).toHaveLength(3);
  });
});
