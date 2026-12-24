import { bars, asSign, checkFractionOf, checkMissing, choice, dots, equalParts, extreme, fractionOf, fromPrompt, missingAmount, timesWrongs, wrong } from './template';
import type { Template } from './template';
import { add, eq, fr, int, mul, num, rat, sub } from './rational';
import { bridge } from './bridge';
import type { Rng } from './rng';
import type { Difficulty, Rational } from './types';

/** Step 1: 3s and 4s. Step 2: all of 3s, 4s, 8s. Step 3: use known facts with tens or a teen number. */
function factors(r: Rng, d: Difficulty): [number, number] {
  if (d === 1) return [r.pick([3, 4]), r.int(2, 6)];
  if (d === 2) { const a = r.pick([3, 4, 8, 8]); return [a, a === 8 ? r.int(2, 12) : r.int(6, 12)]; }
  return r.bool() ? [r.pick([3, 4, 8]), r.int(2, 9) * 10] : [r.pick([3, 4]), r.int(13, 19)];
}
function timesHelp(a: number, b: number): { hint: string; work: string } {
  const p = int(a * b);
  if (b >= 20) return { hint: `Use a fact you know. ${b} is ${b / 10} tens. Work out ${a} × ${b / 10} first.`, work: `${a} × ${b / 10} = ${a * b / 10}. ${b} is ${b / 10} tens, so ${a} × ${b} = ${a * b / 10} tens = ${p}.` };
  if (b > 12) return { hint: `Split ${b} into 10 and ${b - 10}. Multiply each part by ${a}, then add.`, work: `${a} × 10 = ${a * 10} and ${a} × ${b - 10} = ${a * (b - 10)}. ${a * 10} + ${a * (b - 10)} = ${p}.` };
  if (a === 3) return { hint: `Double ${b}, then add one more ${b}.`, work: `Double ${b} is ${2 * b}. ${2 * b} + ${b} = ${p}. So 3 × ${b} = ${p}.` };
  if (a === 4) return { hint: `To multiply by 4, double ${b}. Then double again.`, work: `Double ${b} is ${2 * b}. Double ${2 * b} is ${p}. So 4 × ${b} = ${p}.` };
  return { hint: `To multiply by 8, double ${b}. Double again, then double once more.`, work: `Double ${b} is ${2 * b}. Double ${2 * b} is ${4 * b}. Double ${4 * b} is ${p}. So 8 × ${b} = ${p}.` };
}
const timesDraft = (a: number, b: number, prompt: string) => {
  // 3 × 3 and 4 × 2: one group too few is also a + b, so the feedback could not tell which mistake was made.
  if ((a - 1) * b === a + b) return null;
  const h = timesHelp(a, b);
  return {
    sign: asSign(`${a} × ${b}`), prompt, answer: rat(a * b),
    wrongs: b >= 20
      ? [wrong(a * b / 10, 'Forgot the number was tens', `Think about place value. ${b} is ${b / 10} tens, not ${b / 10} ones.`), ...timesWrongs(a, b).slice(1)]
      : timesWrongs(a, b),
    hint: h.hint, hintVisual: b <= 12 ? dots(a, b) : equalParts(a, '?', int(b)),
    explanation: h.work, explanationVisual: equalParts(a, int(a * b), int(b)),
  };
};
const divideDraft = (n: number, a: number, prompt: string) => {
  const q = n / a, tens = n > 96;
  // 6 ÷ 3 and 8 ÷ 4: a small slip is also n − a, so the feedback could not tell which mistake was made.
  if (Math.abs(n - a - q) <= 2) return null;
  return {
    sign: asSign(`${n} ÷ ${a}`), prompt, answer: rat(q),
    wrongs: [
      wrong(q + (tens ? 10 : 1), 'Division fact slip, one group too many', `Check it by multiplying. ${a} equal groups should make ${n}.`),
      wrong(q + (tens ? 20 : 2), 'Division fact slip', `Check it by multiplying. ${a} equal groups should make ${n}.`),
      ...(!tens && q > 4 ? [wrong(q - 2, 'Division fact slip', `Check it by multiplying. ${a} equal groups should make ${n}.`)] : []),
      ...(q > 2 ? [wrong(q - (tens ? 10 : 1), 'Division fact slip, one group too few', `Check it by multiplying. ${a} equal groups should make ${n}.`)] : []),
      ...(tens ? [wrong(q / 10, 'Forgot the number was tens', `Think about place value. ${n} is ${n / 10} tens.`)]
        : n <= 40 ? [wrong(n - a, 'Subtracted instead of divided', `It looks like you took away ${a}. ÷ means share into ${a} equal groups.`)] : []),
    ],
    hint: tens ? `${n} is ${n / 10} tens. Share the tens into ${a} equal groups.` : `Count up in ${a}s until you reach ${n}. How many ${a}s did you count?`,
    hintVisual: equalParts(a, int(n), '?'),
    explanation: tens ? `${n / 10} ÷ ${a} = ${q / 10}. So ${n / 10} tens ÷ ${a} = ${q / 10} tens. ${n} ÷ ${a} = ${q}.` : `${a} × ${q} = ${n}, so ${n} ÷ ${a} = ${q}.`,
    explanationVisual: equalParts(a, int(n), int(q)),
  };
};

const product = fromPrompt(([a, b]) => mul(a, b));
const quotient = fromPrompt(([n, a]) => rat(num(n), num(a)));
const COLUMN: Record<number, [string, string]> = { 1: ['one', 'ones'], 10: ['ten', 'tens'], 100: ['hundred', 'hundreds'] };
const count = (k: number, u: number): string => `${k} ${COLUMN[u][k === 1 ? 0 : 1]}`;

export const year3: Template[] = [
  choice('y3-times-tables', 'paths', (r, d) => {
    const [a, b] = factors(r, d);
    return timesDraft(a, b, r.bool() ? `What is ${a} × ${b}?` : `There are ${a} rows of ${b} crystals. How many crystals are there altogether?`);
  }, product),
  choice('y3-times-tables', 'gate', (r, d) => {
    const [a, b] = factors(r, d);
    return timesDraft(a, b, r.bool()
      ? `The robot has ${a} lights. Each light needs ${b} units of energy. How much energy does the robot need?`
      : `The robot needs ${a} packs of energy. Each pack holds ${b} units. How many units is that altogether?`);
  }, product),

  choice('y3-division', 'paths', (r, d) => {
    const a = r.pick(d === 1 ? [3, 4] : [3, 4, 8]);
    const q = d === 1 ? r.int(2, 8) : d === 2 ? r.int(a === 8 ? 2 : 6, 12) : r.int(4, 12);
    const n = a * q;
    if (d < 3) return divideDraft(n, a, r.bool() ? `What is ${n} ÷ ${a}?` : `${n} crystals are shared equally between ${a} bags. How many crystals go in each bag?`);
    return {
      sign: `? ÷ ${a} = ${q}`, prompt: `A number divided by ${a} equals ${q}. What is the number?`, answer: rat(n),
      wrongs: [
        wrong(q + a, 'Added the two numbers', `It looks like you added. If you share your number into ${a} groups, does each group have ${q}?`),
        wrong(n + a, 'Next multiple', `Check it. Divide your number by ${a}. Do you get ${q}?`),
        wrong(n + q, 'One group too many', `The number makes ${a} groups of ${q}. Check how many groups you counted.`),
        wrong(n - a, 'Previous multiple', `Check it. Divide your number by ${a}. Do you get ${q}?`),
      ],
      hint: `Work backwards. The number makes ${a} equal groups of ${q}.`, hintVisual: equalParts(a, '?', int(q)),
      explanation: `Multiplying undoes dividing. ${a} × ${q} = ${n}, so ${n} ÷ ${a} = ${q}.`, explanationVisual: equalParts(a, int(n), int(q)),
    };
  }, fromPrompt(([x, y], q) => (/A number divided/.test(q.prompt) ? mul(x, y) : rat(num(x), num(y))))),
  choice('y3-division', 'gate', (r, d) => {
    const a = r.pick(d === 1 ? [3, 4] : [3, 4, 8]);
    const q = d === 1 ? r.int(2, 8) : d === 2 ? r.int(a === 8 ? 2 : 6, 12) : r.int(4, 9) * 10;
    return divideDraft(a * q, a, `${a * q} units of energy are shared equally between ${a} robots. How many units does this robot need for its share?`);
  }, quotient),

  choice('y3-add-subtract', 'paths', (r, d) => {
    const u = d === 2 ? r.pick([1, 10, 100]) : r.pick([1, 10]);
    let x = r.int(112, 889);
    const k = r.int(2, 9), y = k * u, digit = Math.floor(x / u) % 10;
    if (d === 3 && r.bool()) {
      const total = x + y;
      return {
        sign: `? + ${y} = ${total}`, prompt: `A number plus ${y} equals ${total}. What is the number?`, answer: rat(x),
        wrongs: [
          wrong(total + y, 'Added instead of using the inverse', `Check it. Add ${y} to your number. Do you get ${total}?`),
          wrong(x + 10, 'Miscounted a ten', `Close! Check the tens. Then add ${y} to see if you get ${total}.`),
          wrong(x - 10, 'Miscounted a ten', `Close! Check the tens. Then add ${y} to see if you get ${total}.`),
          ...(u === 1 ? [wrong(x + 1, 'Counted one too many', `Close! Count back carefully from ${total}.`)] : []),
        ],
        hint: `Work backwards. Start at ${total} and take away ${y}.`,
        hintVisual: { kind: 'barModel', whole: int(total), parts: [{ weight: 3, label: '?' }, { weight: 1, label: int(y) }] },
        explanation: `Taking away undoes adding. ${total} − ${y} = ${x}. Check: ${x} + ${y} = ${total}.`,
        explanationVisual: { kind: 'barModel', whole: int(total), parts: [{ weight: x, label: int(x) }, { weight: y, label: int(y) }] },
      };
    }
    const minus = d === 3 || r.bool();
    const crosses = minus ? digit < k : digit + k > 9;
    if (u === 100 ? (minus ? x - y < 100 : x + y > 999) : crosses !== (d > 1)) return null;
    const ans = minus ? x - y : x + y;
    if (ans > 999 || ans < 20) return null;
    const op = minus ? '−' : '+';
    const start = Math.floor(x / u), end = Math.floor(ans / u);
    let work = `${count(start, u)} ${op} ${count(k, u)} = ${count(end, u)}. So ${x} ${op} ${y} = ${ans}.`;
    if (u === 1 && crosses) {
      const stop = minus ? x - digit : x + 10 - digit;
      const rest = Math.abs(ans - stop);
      work = rest === 0 ? `${x} ${op} ${y} = ${ans}.` : `${x} ${op} ${Math.abs(stop - x)} = ${stop}. Then ${stop} ${op} ${rest} = ${ans}.`;
    } else if (u < 100 && !crosses) {
      work = `Only the ${COLUMN[u][1]} change. ${count(digit, u)} ${op} ${count(k, u)} = ${count(minus ? digit - k : digit + k, u)}. So ${x} ${op} ${y} = ${ans}.`;
    } else if (u === 100) work = `Only the hundreds change. ${work}`;
    const other = u === 100 ? 10 : u * 10;
    return {
      sign: asSign(`${x} ${op} ${y}`), prompt: `What is ${x} ${op} ${y}?`, answer: rat(ans),
      wrongs: [
        wrong(minus ? x + y : x - y, 'Used the wrong operation', `Check the sign. Are you adding or taking away?`),
        wrong(minus ? x - k * other : x + k * other, 'Changed the wrong column', `Check place value. Is ${y} made of ones, tens or hundreds?`),
        wrong(ans + other, crosses ? 'Exchange error' : 'Changed another column', `Close! Which digits should change? Check the ${COLUMN[other][1]} again.`),
        wrong(ans - other, crosses ? 'Exchange error' : 'Changed another column', `Close! Which digits should change? Check the ${COLUMN[other][1]} again.`),
      ],
      hint: u === 1 ? (crosses ? `Jump to the nearest ten first. Then do the rest of the ${y}.` : `Only the ones change. The hundreds and tens stay the same.`)
        : u === 10 ? `Think of ${x} as ${start} tens and ${count(x % 10, 1)}. Now ${minus ? 'take away' : 'add'} ${k} tens.` : `Only the hundreds digit changes. ${y} is ${k} hundreds.`,
      hintVisual: { kind: 'numberLine', min: Math.min(x, ans), max: Math.max(x, ans), marks: [{ at: x, label: int(x) }, { at: ans, label: '?' }], jumps: [{ from: x, to: ans, label: `${op}${y}` }] },
      explanation: work,
      explanationVisual: { kind: 'numberLine', min: Math.min(x, ans), max: Math.max(x, ans), marks: [{ at: x, label: int(x) }, { at: ans, label: int(ans) }], jumps: [{ from: x, to: ans, label: `${op}${y}` }] },
    };
  }, fromPrompt(([x, y], q) => (/A number plus/.test(q.prompt) ? sub(y, x) : q.prompt.includes('−') ? sub(x, y) : add(x, y)))),
  choice('y3-add-subtract', 'gate', (r, d) => {
    if (d === 1) { const need = r.int(3, 6) * 10; return missingAmount(need - r.int(7, 24), need, 10); }
    if (d === 2) { const need = r.pick([80, 90, 100, 100]); return missingAmount(need - r.int(22, 68), need, 10); }
    const need = r.int(24, 60) * 10; return missingAmount(need - r.int(35, 180), need, 10);
  }, checkMissing),

  choice('y3-fraction-compare', 'paths', (r, d) => {
    let set: [number, number][], small = false, sameBottom = false;
    if (d === 1) {
      const b = r.pick([5, 6, 8, 10]);
      sameBottom = true;
      set = r.shuffle(Array.from({ length: b - 1 }, (_, i) => i + 1)).slice(0, 3).map((n) => [n, b]);
    } else if (d === 2) {
      set = r.shuffle([2, 3, 4, 5, 6, 8, 10]).slice(0, 3).map((b) => [1, b]);
    } else {
      // Needs both ideas: same bottom number, and unit fractions.
      const [a, b] = r.shuffle([4, 5, 6, 8, 10]).slice(0, 2);
      const k = r.int(2, a - 1);
      small = b < a || r.bool();
      if (rat(k, a).d !== a) return null;
      set = [[1, a], [k, a], [1, b]];
    }
    const word = small ? 'smallest' : 'largest';
    const order = [...set].sort((x, y) => (x[0] / x[1] - y[0] / y[1]) * (small ? 1 : -1));
    const [best, ...rest] = order;
    const say = ([n, b]: [number, number]): string => (d === 1 ? `Every part is the same size. Compare how many parts each fraction has.`
      : n === 1 && best[0] === 1 ? 'A bigger bottom number means more parts. So is each part bigger or smaller?'
        : n === 1 && b === best[1] ? 'Look at the top numbers. They tell you how many parts there are.' : 'Look at the size of the parts and how many parts there are.');
    const line = `${order.map(([n, b]) => fr(n, b)).join(small ? ' < ' : ' > ')}`;
    const demo = [2, 3, 4, 5, 6, 8].filter((x) => !set.some((s) => s[1] === x));
    return {
      sign: small ? 'Smallest one?' : 'Largest one?', prompt: `Which of these fractions is the ${word}?`,
      answer: rat(...best), show: (v: Rational) => fr(...set.find(([n, b]) => eq(rat(n, b), v))!),
      wrongs: rest.map((x) => wrong(rat(...x), sameBottom ? 'Compared the wrong way round' : 'Thought a larger denominator means a larger fraction', say(x))),
      hint: d === 1 ? 'The parts are all the same size. Compare the top numbers.'
        : d === 2 ? 'Think of sharing one cake. More people sharing means smaller slices.'
          : 'Compare two fractions at a time. More parts in the whole means smaller parts.',
      hintVisual: d === 1 ? bars([1, 3, '{1/3}'], [2, 3, '{2/3}']) : bars([1, demo[0], fr(1, demo[0])], [1, demo[demo.length - 1], fr(1, demo[demo.length - 1])]),
      explanation: `${d === 1 ? `All the parts are ${['', '', '', '', '', 'fifths', 'sixths', '', 'eighths', '', 'tenths'][best[1]]}, so compare the top numbers.` : d === 2 ? 'When you cut a whole into more parts, each part is smaller.' : 'Compare the size of the parts, then how many there are.'} ${line}. The ${word} is ${fr(...best)}.`,
      explanationVisual: bars(...order.map(([n, b]): [number, number, string] => [n, b, fr(n, b)])),
    };
  }, extreme),

  choice('y3-fraction-add', 'paths', (r, d) => {
    const b = r.pick(d === 1 ? [4, 5, 6, 8] : [5, 6, 7, 8, 9, 10]);
    const show = (v: Rational): string => (b % v.d === 0 ? fr(v.n * (b / v.d), b) : fr(v.n, v.d));
    if (d === 3) {
      const x = r.int(2, b - 2), whole = r.bool(), t = whole ? b : r.int(x + 1, b - 1), ans = t - x;
      const start = whole ? '1' : fr(t, b);
      return {
        sign: `${fr(x, b)} + ? = ${start}`, prompt: `What do you add to ${fr(x, b)} to make ${start}?`, answer: rat(ans, b), show,
        wrongs: [
          wrong(rat(x, b), 'Repeated the fraction given', `Count the parts. ${fr(x, b)} and ${fr(x, b)} do not make ${start}.`),
          wrong(rat(ans + 1, b), 'Counted one part too many', `Count on from ${fr(x, b)} one part at a time.`),
          ...(ans > 1 ? [wrong(rat(ans - 1, b), 'Counted one part too few', `Count on from ${fr(x, b)} one part at a time.`)] : []),
          ...(!whole && x + t <= b ? [wrong(rat(x + t, b), 'Added instead of finding the difference', `You added the fractions. Find the gap between them.`)] : []),
        ].filter((w) => w.v.n < w.v.d),
        hint: `${whole ? `One whole is the same as ${fr(b, b)}. ` : ''}Count on from ${fr(x, b)}. How many more parts do you need?`,
        hintVisual: bars([x, b, fr(x, b)], [t, b, whole ? '1 whole' : start]),
        explanation: `${whole ? `One whole is ${fr(b, b)}. ` : ''}${t} parts − ${x} parts = ${ans} ${ans === 1 ? 'part' : 'parts'}. So ${fr(x, b)} + ${fr(ans, b)} = ${start}.`,
        explanationVisual: bars([x, b, fr(x, b)], [ans, b, fr(ans, b)], [t, b, whole ? '1 whole' : start]),
      };
    }
    const minus = d === 2 && r.bool();
    const x = r.int(minus ? 3 : 1, b - 1), y = r.int(1, minus ? x - 1 : b - 1), ans = minus ? x - y : x + y;
    if (ans >= b || (d === 2 && y < 2)) return null;
    const op = minus ? '−' : '+';
    return {
      sign: asSign(`${fr(x, b)} ${op} ${fr(y, b)}`), prompt: `What is ${fr(x, b)} ${op} ${fr(y, b)}?`, answer: rat(ans, b), show,
      wrongs: [
        ...(minus ? [] : [wrong(rat(ans, 2 * b), 'Added the denominators as well', 'The bottom number tells you the size of each part. Does that size change?', fr(ans, 2 * b))]),
        wrong(rat(minus ? x + y : Math.abs(x - y), b), 'Used the wrong operation', 'Check the sign. Are you adding or taking away?'),
        wrong(rat(ans + 1, b), 'Miscounted the parts', 'Close! Count the parts again.'),
        ...(ans > 1 ? [wrong(rat(ans - 1, b), 'Miscounted the parts', 'Close! Count the parts again.')] : []),
      ].filter((w) => w.v.n < w.v.d),
      hint: `The parts are all the same size. ${minus ? 'Take away' : 'Add'} the top numbers. Keep the bottom number the same.`,
      hintVisual: bars([x, b, fr(x, b)], [y, b, fr(y, b)]),
      explanation: `${x} ${x === 1 ? 'part' : 'parts'} ${op} ${y} ${y === 1 ? 'part' : 'parts'} = ${ans} ${ans === 1 ? 'part' : 'parts'}. The parts stay the same size. So ${fr(x, b)} ${op} ${fr(y, b)} = ${fr(ans, b)}.`,
      explanationVisual: bars([x, b, fr(x, b)], [y, b, fr(y, b)], [ans, b, fr(ans, b)]),
    };
  }, fromPrompt(([x, y], q) => (/add to/.test(q.prompt) ? sub(y, x) : q.prompt.includes('−') ? sub(x, y) : add(x, y)))),

  choice('y3-fraction-of', 'gate', (r, d) => {
    const [n, b] = d === 1 ? r.pick([[1, 2], [1, 3], [1, 4]]) : d === 2 ? r.pick([[1, 3], [1, 4], [1, 5], [1, 8], [1, 10]]) : r.pick([[2, 3], [3, 4], [2, 5], [3, 5], [3, 8], [3, 10]]);
    return fractionOf(n, b, b * r.int(d === 1 ? 3 : 4, d === 1 ? 6 : b > 5 ? 8 : 10));
  }, checkFractionOf),

  bridge('y3-lengths', {
    1: { sets: [['2', '4', '6'], ['1', '2', '5'], ['2', '3', '5']], target: [8, 14], pieces: [2, 4] },
    2: { sets: [['3', '4', '8'], ['2', '5', '8'], ['3', '5', '6', '10'], ['2', '4', '7', '10']], target: [15, 26], pieces: [3, 5] },
    3: { sets: [['4', '6', '9'], ['3', '6', '8', '11'], ['4', '5', '8', '12'], ['5', '7', '9', '12']], target: [24, 40], pieces: [3, 4], mustUse: true },
  }),
];
