import type { BridgeModule, BridgeRules, ChoiceQuestion, Difficulty, Mechanic, Rational, Scaffold, Year } from './types';
import { cmp, eq, fr, int, rat, sub } from './rational';
import { numbersIn } from './evaluate';
import type { Rng } from './rng';
import type { TopicKey } from './topics';

/** A wrong answer that models a real mistake. */
export interface Wrong { v: Rational; why: string; say: string; label?: string }
export const wrong = (v: number | Rational, why: string, say: string, label?: string): Wrong =>
  ({ v: typeof v === 'number' ? rat(v) : v, why, say, label });

interface DraftText {
  sign: string; prompt: string; hint: string; hintVisual?: Scaffold; explanation: string; explanationVisual?: Scaffold;
}
export interface ChoiceDraft extends DraftText {
  answer: Rational;
  /** How values are written on options; default is a whole number. */
  show?: (r: Rational) => string;
  answerLabel?: string;
  /** Two are chosen at random after unusable ones are dropped. */
  wrongs: Wrong[];
  battery?: ChoiceQuestion['battery'];
}
export interface BridgeDraft extends DraftText {
  target: Rational; targetLabel: string; modules: BridgeModule[]; rules: BridgeRules; example: string[];
}
interface Common { id: string; year: Year; topic: TopicKey }
export interface ChoiceTemplate extends Common {
  mechanic: 'paths' | 'gate';
  /** Returns null when the seed makes an unsuitable item; the next derived seed is tried. */
  build(r: Rng, d: Difficulty): ChoiceDraft | null;
  /** Works the answer out again from the visible question only. */
  check(q: ChoiceQuestion): (v: Rational) => boolean;
}
export interface BridgeTemplate extends Common { mechanic: 'bridge'; build(r: Rng, d: Difficulty): BridgeDraft | null }
export type Template = ChoiceTemplate | BridgeTemplate;

export const choice = (topic: TopicKey, mechanic: Exclude<Mechanic, 'bridge'>, build: ChoiceTemplate['build'], check: ChoiceTemplate['check']): ChoiceTemplate =>
  ({ id: `${topic}.${mechanic}`, year: Number(topic[1]) as Year, topic, mechanic, build, check });

/** Check helper: recompute from the numbers in the prompt, in reading order. */
export const fromPrompt = (f: (n: Rational[], q: ChoiceQuestion) => Rational | number): ChoiceTemplate['check'] => (q) => {
  const got = f(numbersIn(q.prompt), q);
  const want = typeof got === 'number' ? rat(got) : got;
  return (v) => eq(v, want);
};
/** Check helper: the option must be strictly the largest (or smallest) of those shown. */
export const extreme: ChoiceTemplate['check'] = (q) => {
  const dir = /smallest/.test(q.prompt) ? -1 : 1;
  return (v) => q.options.filter((o) => cmp(v, o.value) * dir > 0).length === q.options.length - 1;
};

/** Adds " = ?" when the sign has room for it. */
export const asSign = (expr: string): string => (expr.replace(/[{}]/g, '').length + 4 <= 16 ? `${expr} = ?` : expr);
export const steps = (...lines: string[]): Scaffold => ({ kind: 'steps', lines });
export const equalParts = (n: number, whole: string, label: string): Scaffold =>
  ({ kind: 'barModel', whole, parts: Array.from({ length: n }, () => ({ weight: 1, label })) });
export const bars = (...b: [number, number, string][]): Scaffold =>
  ({ kind: 'fractionBars', bars: b.map(([shaded, parts, label]) => ({ parts, shaded, label })) });
/** `at` = where the hint says to split; the picture must show the same split as the words. */
export const dots = (rows: number, cols: number, at = 5): Scaffold =>
  cols > at ? { kind: 'array', rows, cols, splitAfterCol: at } : { kind: 'array', rows, cols };

/** Round-number stops when counting up: 27 -> 30 -> 40. */
export function stopsBetween(from: number, to: number): number[] {
  const out = [from];
  for (let p = 10; p <= to; p *= 10) {
    const next = Math.ceil(out[out.length - 1] / p) * p;
    if (next > out[out.length - 1] && next < to) out.push(next);
  }
  return [...out, to];
}
/**
 * "Has some, needs more" item. Amounts are whole counts of 1/scale, so 0.37 is 37 with scale 100.
 * slip = the place value a child is likely to miscount by.
 */
export function missingAmount(has: number, need: number, slip: number, scale = 1, show: (r: Rational) => string = (r) => int(r.n)): ChoiceDraft {
  const s = (n: number): string => show(rat(n, scale));
  const ans = need - has;
  const stops = stopsBetween(has, need);
  const gaps = stops.slice(1).map((x, i) => x - stops[i]);
  const digitwise = [...String(need)].reverse().reduce((t, c, i) => t + Math.abs(Number(c) - (Math.floor(has / 10 ** i) % 10)) * 10 ** i, 0);
  const line = (labels: string[]): Scaffold => ({
    kind: 'numberLine', min: has / scale, max: need / scale,
    marks: stops.map((x) => ({ at: x / scale, label: s(x) })),
    jumps: gaps.map((_, i) => ({ from: stops[i] / scale, to: stops[i + 1] / scale, label: labels[i] })),
  });
  const full = `${s(has)} + ? = ${s(need)}`;
  const check = `Add your answer to ${s(has)} to check it. Does it make ${s(need)}?`;
  const w = (n: number, why: string, say: string): Wrong => wrong(rat(n, scale), why, say);
  return {
    sign: full.length <= 16 ? full : `${s(need)} − ${s(has)}`,
    prompt: `The robot needs ${s(need)} ${need === scale ? 'unit' : 'units'} of energy. It has ${s(has)} ${has === scale ? 'unit' : 'units'}. How many more units does it need?`,
    answer: rat(ans, scale), show,
    battery: { need: s(need), held: s(has), unit: 'units', fill: has / need },
    wrongs: [
      w(ans + slip, 'Counted one step too many when bridging', `Close! Check each jump again. ${check}`),
      ...(ans > slip ? [w(ans - slip, 'Counted one step too few when bridging', `Close! Check each jump again. ${check}`)] : []),
      // When this matches another mistake, that mistake is the likelier one.
      ...(![ans, need + has, has].includes(digitwise) ? [w(digitwise, 'Took the smaller digit from the larger in each column', `Try counting up instead of taking away each digit. ${check}`)] : []),
      ...(gaps.length > 1 ? [w(ans - gaps[0], 'Left out the first jump', `Did you count every jump? The first jump is from ${s(has)} to ${s(stops[1])}.`)] : []),
      w(need + has, 'Added the two amounts', `You added the two amounts. The robot already has ${s(has)}. Find what is missing.`),
      ...(Math.abs(has - ans) > slip ? [w(has, 'Gave the amount already held', 'That is how much the robot has now. Find how much is missing.')] : []),
    ],
    hint: stops.length > 2
      ? `Start at ${s(has)}. Jump to ${s(stops[1])}, then keep jumping until you reach ${s(need)}.`
      : `Start at ${s(has)}. Count up until you reach ${s(need)}.`,
    hintVisual: line(gaps.map(() => '?')),
    explanation: `Count up from ${s(has)} to ${s(need)}. ${gaps.length > 1 ? `The jumps are ${gaps.map(s).join(' + ')} = ${s(ans)}. ` : ''}So ${s(has)} + ${s(ans)} = ${s(need)}.`,
    explanationVisual: line(gaps.map((g) => `+${s(g)}`)),
  };
}
export const checkMissing = fromPrompt(([need, has]) => sub(need, has));

/** Fraction of an amount, or (fill) what is left to reach the whole amount. */
export function fractionOf(n: number, d: number, whole: number, fill = false): ChoiceDraft {
  const unit = whole / d;
  const part = unit * n;
  const ans = fill ? whole - part : part;
  const f = fr(n, d);
  const parts = (known: string): Scaffold => ({
    kind: 'barModel', whole: int(whole), parts: Array.from({ length: d }, () => ({ weight: 1, label: known })),
  });
  const wrongs: Wrong[] = fill
    ? [
        wrong(part, 'Found the filled part, not the missing part', 'That is how much energy it has now. How much is still missing?'),
        wrong(unit, 'Found one part only', `That is one part out of ${d}. How many parts are empty?`),
        ...(ans + unit < whole ? [wrong(ans + unit, 'Counted one empty part too many', `The bar has ${d} equal parts. Check how many are empty.`)] : []),
        wrong(whole - d, 'Took away the bottom number', `The ${d} means ${d} equal parts. Share ${int(whole)} into ${d} equal parts first.`),
      ]
    : [
        wrong(whole - d, 'Took away the denominator', `The ${d} means ${d} equal parts. Try dividing instead of taking away.`),
        wrong(part + unit, 'Used one part too many', part + unit === whole ? `That is the full battery. The robot only needs ${f} of it.` : `The bottom number is ${d}. Share ${int(whole)} into ${d} equal parts, then check how many parts you need.`),
        ...(n > 1
          ? [wrong(unit, 'Forgot to multiply by the numerator', `That is just one part. The top number says you need ${n} parts.`),
             wrong(whole / d * (d - n), 'Found the other part of the whole', `Check the top number. It tells you how many parts to use.`)]
          : [wrong(unit + 2, 'Division fact slip', `Check your sharing. ${d} equal parts should make ${int(whole)}.`),
             ...(unit > 4 ? [wrong(unit - 2, 'Division fact slip', `Check your sharing. ${d} equal parts should make ${int(whole)}.`)] : []),
             ...(unit > 3 ? [wrong(unit - 1, 'Division fact slip', `Check your sharing. ${d} equal parts should make ${int(whole)}.`)] : [])]),
      ];
  const divide = `${int(whole)} ÷ ${d} = ${int(unit)}`;
  return {
    sign: asSign(fill ? `${int(whole)} − ${f} of ${int(whole)}` : `${f} of ${int(whole)}`),
    prompt: fill
      ? `A full battery holds ${int(whole)} units. The robot's battery is ${f} full. How many more units will fill it up?`
      : `A full battery holds ${int(whole)} units. The robot needs ${f} of a full battery. How many units is that?`,
    answer: rat(ans), wrongs,
    hint: fill
      ? `Share ${int(whole)} into ${d} equal parts. Then count the empty parts.`
      : n === 1 ? `Share ${int(whole)} into ${d} equal parts. How big is one part?`
        : `Share ${int(whole)} into ${d} equal parts. Then find how much ${n} of the parts make.`,
    hintVisual: parts('?'),
    explanation: fill
      ? `${divide}, so each part is ${int(unit)}. ${d - n === 1 ? '1 part is empty. The robot needs' : `${d - n} parts are empty. ${d - n} × ${int(unit)} =`} ${int(ans)}${d - n === 1 ? ' units' : ''}.`
      : n === 1 ? `Share ${int(whole)} into ${d} equal parts. ${divide}.`
        : `First find one part: ${divide}. Then find ${n} parts: ${n} × ${int(unit)} = ${int(part)}.`,
    explanationVisual: parts(int(unit)),
  };
}
export const checkFractionOf = fromPrompt(([whole, f], q) => {
  const part = (whole.n * f.n) / f.d;
  return /more units/.test(q.prompt) ? whole.n - part : part;
});

/** p% of an amount, or (fill) the rest of it. Amounts should be multiples of 20. */
export function percentOf(p: number, whole: number, fill = false): ChoiceDraft {
  const W = int(whole);
  const at = (q: number): string => int((whole * q) / 100);
  const part = (whole * p) / 100;
  const ans = fill ? whole - part : part;
  const tens = Math.floor(p / 10);
  const [how, work] = p === 50 ? ['50% is the same as one half. Find half.', `50% is one half. ${W} ÷ 2 = ${at(50)}.`]
    : p === 25 ? ['25% is one quarter. Halve it, then halve again.', `Half of ${W} is ${at(50)}. Half of ${at(50)} is ${at(25)}, so 25% is ${at(25)}.`]
      : p === 75 ? ['Find 50% first. Then find 25% and put them together.', `50% is ${at(50)} and 25% is ${at(25)}. ${at(50)} + ${at(25)} = ${at(75)}.`]
        : p === 10 ? ['10% is one tenth. Divide by 10.', `10% is one tenth. ${W} ÷ 10 = ${at(10)}.`]
          : p === 5 ? ['Find 10% first. Then halve it.', `10% is ${at(10)}. Half of that is ${at(5)}.`]
            : p % 10 === 0 ? [`Find 10% first. ${p}% is ${tens} lots of 10%.`, `10% is ${at(10)}. ${tens} × ${at(10)} = ${at(p)}, so ${p}% is ${at(p)}.`]
              : tens === 1 ? ['Find 10% first. Halve it to get 5%. Then put them together.', `10% is ${at(10)} and 5% is ${at(5)}. ${at(10)} + ${at(5)} = ${at(p)}.`]
                : [`Find 10% and use it to make ${tens * 10}%. Then add 5%.`, `10% is ${at(10)}, so ${tens * 10}% is ${at(tens * 10)}. 5% is ${at(5)}. ${at(tens * 10)} + ${at(5)} = ${at(p)}.`];
  const bar = (a: string, b: string): Scaffold => ({ kind: 'barModel', whole: `${W} (100%)`, parts: [{ weight: p, label: a }, { weight: 100 - p, label: b }] });
  const wrongs: Wrong[] = fill
    ? [
        wrong(part, 'Found the filled part, not the missing part', 'That is how much energy it has now. How much is still missing?'),
        wrong(whole - p, 'Took the percentage away as if it were units', `${p}% is not ${p} units. Find ${p}% of ${W} first.`),
        // The missing part is always less than a full battery.
        ...(ans + whole / 10 < whole ? [wrong(ans + whole / 10, 'Subtracted 10% too little', `Check your ${p}% of ${W}. Then take it away from the full amount.`)] : []),
        ...(100 - p < whole ? [wrong(100 - p, 'Gave the missing percentage, not the units', `That is the missing percentage. How many units is that out of ${W}?`)] : []),
      ]
    : [
        // Left out when it is far too small to tempt anyone, e.g. 1 for 60% of 60.
        ...(whole % p === 0 && p !== 10 && whole / p >= part / 10 ? [wrong(whole / p, 'Divided by the percentage', `${p}% does not mean divide by ${p}. ${p === 50 ? 'Think of a half.' : p === 25 ? 'Think of a quarter.' : 'Try finding 10% first.'}`)] : []),
        wrong(whole - p, 'Took the percentage away as if it were units', `${p}% is not ${p} units. It means ${p} parts out of every 100.`),
        ...(p !== 50 ? [wrong(whole - part, 'Found the rest instead of the part', 'That is the rest of the battery. Which part does the question ask for?')] : []),
        wrong(part + whole / 10, 'Used 10% too much', p % 25 === 0 ? `Check your halving. Two halves should make ${W}.` : `Check how you made ${p}%. Did you use the right number of 10% parts?`),
        ...(part > whole / 10 ? [wrong(part - whole / 10, 'Used 10% too little', p % 25 === 0 ? `Check your halving. Two halves should make ${W}.` : `Check how you made ${p}%. Did you use the right number of 10% parts?`)] : []),
        ...(p > 10 && p !== 50 ? [wrong(whole / 10, 'Found 10% only', `That is 10%. Now use it to make ${p}%.`)] : []),
      ];
  return {
    sign: asSign(fill ? `${W} − ${p}% of ${W}` : `${p}% of ${W}`),
    prompt: fill
      ? `A full battery holds ${W} units. The robot's battery is ${p}% full. How many more units will fill it up?`
      : `A full battery holds ${W} units. The robot needs ${p}% of a full battery. How many units is that?`,
    answer: rat(ans), wrongs,
    hint: fill ? `${how} That is what the robot has. How much is missing?` : how,
    hintVisual: bar(fill ? `${p}%` : '?', fill ? '?' : 'the rest'),
    explanation: fill ? `${work} The robot has ${at(p)} units. ${W} − ${at(p)} = ${int(ans)}, so it needs ${int(ans)} more.` : work,
    explanationVisual: bar(at(p), int(whole - part)),
  };
}
export const checkPercentOf = fromPrompt(([whole, p], q) => {
  const part = (whole.n * p.n) / p.d;
  return /more units/.test(q.prompt) ? whole.n - part : part;
});

/** Usual mistakes for "a groups of b". */
export function timesWrongs(a: number, b: number): Wrong[] {
  const again = `Think of ${a} equal groups of ${int(b)}. Check how many groups you counted.`;
  return [
    wrong(a * (b + 1), 'Used the next table fact', `Check the size of each group. Each group has ${int(b)}.`),
    wrong((a + 1) * b, 'Counted one group too many', again),
    wrong((a - 1) * b, 'Counted one group too few', again),
    ...(a * b > 12 ? [wrong(a + b, 'Added instead of multiplied', `It looks like you added. × means equal groups: ${a} groups of ${int(b)}.`)] : []),
  ];
}
