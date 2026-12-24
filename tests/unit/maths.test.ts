import { describe, expect, it } from 'vitest';
import { allTemplates, checkBridge, generate, solveBridge, topicsFor, validateQuestion } from '../../src/maths';
import type { BridgeQuestion, ChoiceQuestion, Difficulty, Mechanic, Question, Rational, Year } from '../../src/maths';
import { generateFrom, templatesForTesting } from '../../src/maths';
import { assemble } from '../../src/maths/assemble';
import { FALLBACKS } from '../../src/maths/fallback';
import { makeRng } from '../../src/maths/rng';
import { validate, visualText } from '../../src/maths/validate';

const SEEDS = 300;
const YEARS: Year[] = [3, 4, 5, 6];
const LEVELS: Difficulty[] = [1, 2, 3];
const MECHANICS: Mechanic[] = ['paths', 'gate', 'bridge'];
const val = (r: Rational): number => r.n / r.d;
const sample = (t: { year: Year; mechanic: Mechanic; topic: string }, difficulty: Difficulty): Question[] =>
  Array.from({ length: SEEDS }, (_, seed) => generate({ year: t.year, mechanic: t.mechanic, topic: t.topic, difficulty, seed }));

/** Deliberately separate from src/maths/evaluate.ts: floats and the JavaScript parser. */
function jsEvaluate(text: string): number | null {
  const js = text.replace(/(\d+)\{(\d+)\/(\d+)\}/g, '($1+$2/$3)').replace(/\{(\d+)\/(\d+)\}/g, '($1/$2)').replace(/(\d),(?=\d{3})/g, '$1')
    .replace(/([\d.]+)%/g, '($1/100)').replace(/²/g, '**2').replace(/³/g, '**3').replace(/×|\bof\b/g, '*').replace(/÷|:/g, '/').replace(/−/g, '-');
  if (!/^[\d\s.()+\-*/]+$/.test(js)) return null;
  return Function(`"use strict";return (${js})`)() as number;
}
function jsSignHolds(sign: string, answer: string): boolean | null {
  const [l, r] = sign.includes('=') ? sign.split('=') : [sign, '?'];
  if (!sign.includes('=') && !/\d.*[+−×÷].*\d/.test(sign)) return null;
  const [a, b] = [l, r].map((s) => jsEvaluate(s.replace(/\?%?/, answer)));
  return a === null || b === null ? null : Math.abs(a - b) < 1e-9;
}
/** Every multiset by counting, not by the solver's search. */
function bruteForce(q: BridgeQuestion): string[] {
  const out: string[] = [], n = q.modules.length, max = q.rules.maxPieces;
  for (let code = 0; code < (max + 1) ** n; code++) {
    const counts = q.modules.map((_, i) => Math.floor(code / (max + 1) ** i) % (max + 1));
    const pieces = counts.reduce((a, b) => a + b, 0);
    if (pieces < q.rules.minPieces || pieces > max) continue;
    if (q.rules.mustUse && !counts[q.modules.findIndex((m) => m.id === q.rules.mustUse)]) continue;
    if (Math.abs(counts.reduce((t, c, i) => t + c * val(q.modules[i].value), 0) - val(q.target)) > 1e-9) continue;
    out.push(counts.join());
  }
  return out.sort();
}

describe('coverage', () => {
  it('offers enough topics for each year and mechanic', () => {
    for (const y of YEARS) {
      expect(topicsFor(y, 'paths').length).toBeGreaterThanOrEqual(4);
      expect(topicsFor(y, 'gate').length).toBeGreaterThanOrEqual(3);
      expect(topicsFor(y, 'bridge').length).toBeGreaterThanOrEqual(1);
      for (const t of topicsFor(y)) { expect(t.mechanics.length).toBeGreaterThan(0); expect(t.objective).toContain(`Year ${y}`); }
    }
  });
  it('has unique template ids', () => {
    const ids = allTemplates().map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

for (const t of allTemplates()) for (const d of LEVELS) {
  describe(`${t.id} level ${d}`, () => {
    const qs = sample(t, d);

    it('gives valid questions from the template, never the fallback', () => {
      for (const q of qs) {
        expect(validateQuestion(q), q.id).toEqual([]);
        expect(q.templateId).toBe(t.id);
        expect(q.id).toBe(`${t.id}#${d}#${q.seed}`);
        expect(q.topic).toBe(t.topic);
      }
    });
    it('is deterministic', () => { expect(sample(t, d)).toEqual(qs); });
    it('keeps signs short and text in our house style', () => {
      for (const q of qs) {
        expect([...q.sign.replace(/[{}]/g, '')].length, q.sign).toBeLessThanOrEqual(16);
        const text = [q.sign, q.prompt, q.hint, q.explanation].join(' ').replace(/\{\d+\/\d+\}/g, '');
        expect(text).not.toMatch(/[*/]|\d x \d|\d ?- ?\d|undefined|NaN|(?<![\d.,])1 (units|parts|tens|ones|hundreds)\b/);
      }
    });
    it('has some variety', () => {
      const key = (q: Question): string => q.sign + q.prompt + (q.mechanic === 'bridge' ? q.modules.map((m) => m.label).join() + q.rulesText : q.options.map((o) => o.label).sort().join());
      expect(new Set(qs.map(key)).size).toBeGreaterThanOrEqual(12);
    });

    if (t.mechanic === 'bridge') {
      it('has several answers, and the solver finds exactly the brute-force set', () => {
        for (const q of qs as BridgeQuestion[]) {
          const solved = solveBridge(q);
          expect(solved.map((s) => q.modules.map((m) => s.filter((x) => x === m.id).length).join()).sort()).toEqual(bruteForce(q));
          expect(solved.length).toBeGreaterThanOrEqual(2);
          expect(q.rules.minPieces).toBeGreaterThanOrEqual(2);
          for (const m of q.modules) expect(val(m.value)).toBeLessThan(val(q.target));
          for (const s of solved) expect(checkBridge(q, s).ok).toBe(true);
          expect(checkBridge(q, q.example).ok).toBe(true);
          expect(q.hint).not.toContain(q.example.map((id) => q.modules.find((m) => m.id === id)!.label.replace(' m', '')).join(' + '));
        }
      });
      it('accepts random arrangements exactly when the stated rules are met', () => {
        const r = makeRng(t.id + d);
        for (const q of qs as BridgeQuestion[]) for (let i = 0; i < 10; i++) {
          const pick = Array.from({ length: r.int(1, 6) }, () => r.pick(q.modules));
          const fits = Math.abs(pick.reduce((s, m) => s + val(m.value), 0) - val(q.target)) < 1e-9 && pick.length >= q.rules.minPieces && pick.length <= q.rules.maxPieces
            && (!q.rules.mustUse || pick.some((m) => m.id === q.rules.mustUse));
          expect(checkBridge(q, pick.map((m) => m.id)).ok).toBe(fits);
        }
      });
      return;
    }

    const cs = qs as ChoiceQuestion[];
    it('has three different options and one right answer', () => {
      for (const q of cs) {
        expect(q.options).toHaveLength(3);
        expect(new Set(q.options.map((o) => val(o.value).toFixed(9))).size, q.id).toBe(3);
        expect(q.options.filter((o) => o.correct)).toHaveLength(1);
        for (const o of q.options) if (!o.correct) { expect(o.feedback).toBeTruthy(); expect(o.rationale).toBeTruthy(); }
      }
    });
    it('agrees with a separate evaluator wherever the sign is a calculation', () => {
      for (const q of cs) for (const o of q.options) {
        const holds = jsSignHolds(q.sign, o.label);
        if (holds !== null) expect(holds, `${q.sign} with ${o.label}`).toBe(o.correct);
      }
    });
    it('does not write the answer in the hint, hint picture or feedback', () => {
      for (const q of cs) {
        const answer = q.options.find((o) => o.correct)!.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const alone = new RegExp(`(?<![\\d.,/{])${answer}(?![\\d%{]|[.,]\\d)`);
        for (const s of [q.hint, ...visualText(q.hintVisual), ...q.options.map((o) => o.feedback ?? '')]) expect(s, q.id).not.toMatch(alone);
      }
    });
    it('puts the answer in each position about equally', () => {
      const at = [0, 0, 0];
      for (const q of cs) at[q.options.findIndex((o) => o.correct)]++;
      for (const n of at) expect(n / SEEDS).toBeGreaterThan(0.22);
    });
    it('uses numbers that suit the year', () => {
      const cap = { 3: 1000, 4: 10000, 5: 1000000, 6: 10000 }[t.year], maxBottom = { 3: 20, 4: 40, 5: 1000, 6: 60 }[t.year];
      for (const q of cs) for (const o of q.options) {
        expect(val(o.value)).toBeGreaterThan(0);
        expect(val(o.value), q.id).toBeLessThanOrEqual(cap);
        const bottom = /\/(\d+)\}/.exec(o.label);
        if (bottom) expect(Number(bottom[1]), q.id).toBeLessThanOrEqual(maxBottom);
        const places = (/\.(\d+)/.exec(o.label)?.[1] ?? '').length;
        expect(places).toBeLessThanOrEqual({ 3: 0, 4: 2, 5: 3, 6: 3 }[t.year]);
        if (t.year < 5) expect(o.label).not.toContain('%');
      }
    });
    if (t.mechanic === 'gate') it('makes sense as energy for the robot', () => {
      for (const q of cs) {
        expect(q.prompt).toMatch(/robot/); expect(q.prompt).toMatch(/energy|battery|units/);
        if (q.battery) expect(jsEvaluate(q.battery.held)! + val(q.options.find((o) => o.correct)!.value)).toBeCloseTo(jsEvaluate(q.battery.need)!, 9);
      }
    });
    // Comparing fractions is left out: the question itself asks for the largest or smallest.
    if (t.topic !== 'y3-fraction-compare') it('cannot be beaten by always choosing the middle, smallest or largest', () => {
      const rank = [0, 0, 0];
      for (const q of cs) { const v = val(q.options.find((o) => o.correct)!.value); rank[q.options.filter((o) => val(o.value) < v).length]++; }
      for (const n of rank) expect(n / SEEDS).toBeLessThan(0.86);
    });
  });
}

describe('templates before filtering', () => {
  it('never mark a wrong option as right, even in items that are thrown away', () => {
    const templates = templatesForTesting();
    for (const t of templates) for (const d of LEVELS) for (let seed = 0; seed < 200; seed++) {
      const r = makeRng(`raw:${t.id}:${d}:${seed}`);
      let q: Question | null = null;
      try { const draft = t.build(r, d); q = draft && assemble(draft, t.mechanic, { templateId: t.id, topic: t.topic, difficulty: d, seed }, r); } catch { continue; }
      if (q) expect(validate(q, templates).filter((p) => /disagree|add up|picture:|does not match|does not state|badly written/.test(p)), `${t.id} ${d} ${seed} ${q.prompt}`).toEqual([]);
    }
  });
});

describe('fallback', () => {
  it('is hand-checked and used when every generated item fails', () => {
    for (const year of YEARS) for (const mechanic of MECHANICS) for (let seed = 0; seed < 20; seed++) {
      const broken = templatesForTesting().map((t) => ({ ...t, build: () => { if (seed % 2) throw new Error('broken'); return null; } })) as ReturnType<typeof templatesForTesting>;
      const q = generateFrom(broken, { year, mechanic, difficulty: 2, seed });
      expect(q.templateId).toBe(`fallback.y${year}.${mechanic}`);
      expect(q.mechanic).toBe(mechanic);
      expect(validateQuestion(q)).toEqual([]);
      if (q.mechanic === 'bridge') expect(bruteForce(q).length).toBeGreaterThan(1);
      else for (const o of q.options) expect(jsSignHolds(q.sign, o.label)).toBe(o.correct);
      expect(topicsFor(year, mechanic).map((t) => t.topic)).toContain(q.topic);
    }
  });
  it('has one for every year and mechanic', () => { for (const y of YEARS) expect(Object.keys(FALLBACKS[y]).sort()).toEqual(['bridge', 'gate', 'paths']); });
});

describe('generate requests', () => {
  it('copes with odd seeds and unsuitable topics', () => {
    for (const seed of [-1, 0, 1.5, 2 ** 31, 2 ** 40, NaN, Infinity]) expect(validateQuestion(generate({ year: 4, mechanic: 'paths', difficulty: 1, seed }))).toEqual([]);
    const q = generate({ year: 3, mechanic: 'bridge', difficulty: 1, seed: 9, topic: 'y6-ratio' });
    expect([q.year, q.mechanic]).toEqual([3, 'bridge']);
  });
  it('reaches every topic when none is named', () => {
    for (const year of YEARS) for (const mechanic of MECHANICS) {
      const seen = new Set(Array.from({ length: 200 }, (_, seed) => generate({ year, mechanic, difficulty: 1, seed }).topic));
      expect(seen).toEqual(new Set(topicsFor(year, mechanic).map((t) => t.topic)));
    }
  });
});

describe('validateQuestion catches mistakes', () => {
  const good = (): ChoiceQuestion => structuredClone(generate({ year: 3, mechanic: 'paths', topic: 'y3-times-tables', difficulty: 1, seed: 4 })) as ChoiceQuestion;
  const spoil = (f: (q: ChoiceQuestion) => void): string[] => { const q = good(); f(q); return validateQuestion(q); };
  it.each<[string, (q: ChoiceQuestion) => void]>([
    ['wrong option marked right', (q) => q.options.forEach((o, i, all) => { o.correct = i === (all.findIndex((x) => x.rationale) ); o.rationale ??= 'x'; o.feedback ??= 'x'; })],
    ['equal options', (q) => { q.options[1].value = q.options[0].value; }],
    ['label and value differ', (q) => { q.options[0].label = '999'; }],
    ['prompt changed', (q) => { q.prompt = 'What is 9 × 9?'; }],
    ['sign changed', (q) => { q.sign = '9 × 9 = ?'; }],
    ['long sign', (q) => { q.sign = 'This is far too long'; }],
    ['answer in hint', (q) => { q.hint = `It is ${q.options.find((o) => o.correct)!.label}.`; }],
    ['answer in feedback', (q) => { q.options.find((o) => !o.correct)!.feedback = `Try ${q.options.find((o) => o.correct)!.label}.`; }],
    ['zero denominator', (q) => { q.prompt += ' {1/0}'; }],
    ['wrong picture', (q) => { q.explanationVisual = { kind: 'fractionBars', bars: [{ parts: 4, shaded: 1, label: '{1/2}' }] }; }],
    ['false step', (q) => { q.explanationVisual = { kind: 'steps', lines: ['2 + 2 = 5'] }; }],
    ['wrong year', (q) => { q.year = 6; }],
    ['not a question', (q) => { (q as unknown as { options: null }).options = null; }],
  ])('%s', (_, f) => { expect(spoil(f)).not.toEqual([]); });

  it('checks bridge rules text, example and one-piece answers', () => {
    const q = generate({ year: 3, mechanic: 'bridge', difficulty: 2, seed: 3 }) as BridgeQuestion;
    expect(validateQuestion({ ...q, rulesText: 'Use any pieces.' })).not.toEqual([]);
    expect(validateQuestion({ ...q, example: [q.modules[0].id] })).not.toEqual([]);
    expect(validateQuestion({ ...q, modules: [...q.modules.slice(0, 2), { id: 'm9', label: q.targetLabel, value: q.target }] })).not.toEqual([]);
  });
});

describe('checkBridge messages', () => {
  const base: BridgeQuestion = {
    ...(generate({ year: 3, mechanic: 'bridge', difficulty: 1, seed: 1 }) as BridgeQuestion),
    target: { n: 12, d: 1 }, targetLabel: '12 m', rules: { minPieces: 3, maxPieces: 4, mustUse: 'c' },
    modules: ['2', '4', '6', '8'].map((l, i) => ({ id: 'abcd'[i], label: `${l} m`, value: { n: Number(l), d: 1 } })),
  };
  it.each([
    [[], 'empty'], [['a', 'b'], 'short'], [['d', 'd'], 'long'], [['c', 'c'], 'tooFew'], [['a', 'a', 'a', 'a', 'a', 'a'], 'tooMany'], [['b', 'b', 'b'], 'mustUse'], [['c', 'b', 'a'], undefined],
  ])('%j gives %s', (ids, reason) => {
    const c = checkBridge(base, ids as string[]);
    expect(c.reason).toBe(reason); expect(c.ok).toBe(!reason);
  });
  it('shows the running total and the difference', () => {
    expect(checkBridge(base, ['a', 'b']).message).toBe('2 + 4 = 6 m. It needs 6 m more to reach 12 m.');
    expect(checkBridge(base, ['d', 'd']).message).toContain('4 m too long');
    expect(checkBridge(base, ['a', 'a', 'a', 'a']).message).toContain('swap one for a longer piece');
    expect(checkBridge(base, ['a', 'b'])).toMatchObject({ total: { n: 6, d: 1 }, totalLabel: '6 m', ratio: 0.5 });
    expect(checkBridge(base, ['nonsense']).reason).toBe('empty');
  });
});
