import { asSign, bars, checkFractionOf, checkMissing, choice, dots, equalParts, fractionOf, fromPrompt, missingAmount, steps, timesWrongs, wrong } from './template';
import type { ChoiceDraft, Template } from './template';
import { add, dec, fr, int, mul, num, rat } from './rational';
import { evaluate } from './evaluate';
import { bridge } from './bridge';
import type { Rng } from './rng';
import type { Difficulty } from './types';

function pair(r: Rng, d: Difficulty): [number, number] {
  return d === 1 ? [r.int(2, 5), r.pick([6, 7, 9, 11, 12])] : [r.int(6, 12), r.pick([6, 7, 8, 9, 11, 12])];
}
function timesHelp(a: number, b: number): { hint: string; work: string } {
  if (b === 9) return { hint: `9 is one less than 10. Work out ${a} × 10, then take away ${a}.`, work: `${a} × 10 = ${a * 10}. ${a * 10} − ${a} = ${a * 9}.` };
  if (b > 10) return { hint: `Split ${b} into 10 and ${b - 10}. Multiply each part by ${a}, then add.`, work: `${a} × 10 = ${a * 10} and ${a} × ${b - 10} = ${a * (b - 10)}. ${a * 10} + ${a * (b - 10)} = ${a * b}.` };
  return { hint: `Split ${b} into 5 and ${b - 5}. Multiply each part by ${a}, then add.`, work: `${a} × 5 = ${a * 5} and ${a} × ${b - 5} = ${a * (b - 5)}. ${a * 5} + ${a * (b - 5)} = ${a * b}.` };
}
const timesDraft = (a: number, b: number, prompt: string): ChoiceDraft => {
  const h = timesHelp(a, b);
  return {
    sign: asSign(`${a} × ${b}`), prompt, answer: rat(a * b), wrongs: timesWrongs(a, b), hint: h.hint, hintVisual: dots(a, b, b > 10 ? 10 : 5),
    explanation: `${h.work} So ${a} × ${b} = ${a * b}.`, explanationVisual: equalParts(a, int(a * b), int(b)),
  };
};

const UNITS: Record<string, [string, string, string, string, number, number, number]> = {
  // from, short, to, short, factor, smallest and largest amount
  km: ['kilometres', 'km', 'metres', 'm', 1000, 2, 9],
  kg: ['kilograms', 'kg', 'grams', 'g', 1000, 2, 9],
  l: ['litres', 'l', 'millilitres', 'ml', 1000, 2, 9],
  m: ['metres', 'm', 'centimetres', 'cm', 100, 2, 12],
  h: ['hours', 'h', 'minutes', 'min', 60, 2, 6],
  min: ['minutes', 'min', 'seconds', 's', 60, 2, 6],
  wk: ['weeks', 'weeks', 'days', 'days', 7, 3, 9],
  yr: ['years', 'years', 'months', 'months', 12, 2, 6],
};

export const year4: Template[] = [
  choice('y4-times-tables', 'paths', (r, d) => {
    if (d < 3) {
      const [a, b] = pair(r, d);
      return timesDraft(a, b, r.bool() ? `What is ${a} × ${b}?` : `There are ${a} rows of ${b} crystals. How many crystals are there altogether?`);
    }
    if (r.bool()) {
      const a = r.int(6, 12), q = r.int(4, 12), n = a * q;
      return {
        sign: `${a} × ? = ${n}`, prompt: `${a} multiplied by a number equals ${n}. What is the number?`, answer: rat(q),
        wrongs: [
          wrong(q + 1, 'Next table fact', `Check it. Multiply ${a} by your number. Do you get ${n}?`),
          wrong(q - 1, 'Previous table fact', `Check it. Multiply ${a} by your number. Do you get ${n}?`),
          wrong(q + 2, 'Miscounted the multiples', `Count up in ${a}s. Keep track of how many you count.`),
          ...(q > 5 ? [wrong(q - 2, 'Miscounted the multiples', `Count up in ${a}s. Keep track of how many you count.`)] : []),
        ],
        hint: `Use division. How many ${a}s make ${n}?`,
        hintVisual: { kind: 'barModel', whole: int(n), parts: [{ weight: 1, label: int(a) }, { weight: 1, label: int(a) }, { weight: 3, label: '?' }] },
        explanation: `Dividing undoes multiplying. ${n} ÷ ${a} = ${q}, so ${a} × ${q} = ${n}.`, explanationVisual: equalParts(q, int(n), int(a)),
      };
    }
    const [a, b] = r.pick([[2, 3], [2, 4], [2, 5], [3, 3], [2, 6], [3, 4], [5, 2], [4, 3]]), c = r.int(4, 12), n = a * b * c;
    return {
      sign: asSign(`${a} × ${b} × ${c}`), prompt: `What is ${a} × ${b} × ${c}?`, answer: rat(n),
      wrongs: [
        wrong(a * b + c, 'Multiplied two numbers then added', 'It looks like you added the last number. Every sign here is ×.'),
        wrong(a * b * (c + 1), 'Next table fact', `You need ${c} groups of ${a * b}. Check how many you counted.`),
        wrong(a * b * (c - 1), 'Previous table fact', `You need ${c} groups of ${a * b}. Check how many you counted.`),
        wrong((a + b) * c, 'Added the first two numbers', `Check the first step. ${a} × ${b} is not the same as ${a} + ${b}.`),
      ],
      hint: `Multiply two numbers first. Then multiply by the number that is left.`, hintVisual: steps(`${a} × ${b} = ?`, `? × ${c} = ?`),
      explanation: `${a} × ${b} = ${a * b}. Then ${a * b} × ${c} = ${n}.`, explanationVisual: steps(`${a} × ${b} = ${a * b}`, `${a * b} × ${c} = ${n}`),
    };
  }, fromPrompt((n, q) => (/multiplied by a number/.test(q.prompt) ? rat(num(n[1]), num(n[0])) : n.reduce(mul)))),
  choice('y4-times-tables', 'gate', (r, d) => {
    if (d < 3) {
      const [a, b] = pair(r, d);
      return timesDraft(a, b, r.bool()
        ? `The robot has ${a} lights. Each light needs ${b} units of energy. How much energy does the robot need?`
        : `The robot needs ${a} packs of energy. Each pack holds ${b} units. How many units is that altogether?`);
    }
    const a = r.int(4, 9), b = r.pick([6, 7, 8, 9, 11, 12]), c = r.int(5, 20), n = a * b + c;
    return {
      sign: asSign(`${a} × ${b} + ${c}`), prompt: `The robot has ${a} lights that need ${b} units of energy each. Its motor needs ${c} units. How much energy does it need altogether?`, answer: rat(n),
      wrongs: [
        wrong(a * b, 'Stopped after one step', 'You found the energy for the lights. What else needs energy?'),
        wrong(a * (b + c), 'Added before multiplying', `Only the lights are in groups of ${a}. The motor needs ${c} units once.`),
        wrong(n + b, 'Counted one light too many', `Check the energy for the lights. There are ${a} lights.`),
        wrong(n - b, 'Counted one light too few', `Check the energy for the lights. There are ${a} lights.`),
      ],
      hint: `There are two steps. Find the energy for the lights first. Then add the motor.`, hintVisual: steps(`Lights: ${a} × ${b} = ?`, `Add the motor: ? + ${c} = ?`),
      explanation: `Lights: ${a} × ${b} = ${a * b}. Add the motor: ${a * b} + ${c} = ${n}.`, explanationVisual: steps(`Lights: ${a} × ${b} = ${a * b}`, `Add the motor: ${a * b} + ${c} = ${n}`),
    };
  }, fromPrompt(([a, b, c]) => add(mul(a, b), c ?? rat(0)))),

  choice('y4-equivalent-fractions', 'paths', (r, d) => {
    const base = r.pick(d === 1 ? [[1, 2], [1, 3], [1, 4]] : [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [3, 8]]);
    const [n, b] = base, k = d === 1 ? r.int(2, 4) : r.int(2, b > 5 ? 2 : 4);
    const small: [number, number] = [n, b], big: [number, number] = [n * k, b * k];
    const [from, to] = d === 3 ? [big, small] : [small, big];
    const f = fr(...from), t = fr(...to), same = `Multiply or divide the top and bottom by the same number.`;
    const near: [number, number, string, string][] = d === 3
      ? [[n * k - b * (k - 1), b, 'Took the same number from top and bottom', `Taking away changes the size of the fraction. ${same}`],
         [n * k, b, 'Divided only the denominator', 'You changed the bottom number. The top number must change in the same way.'],
         [n - 1, b, 'Division fact slip', `Check both numbers. ${same}`],
         [n, b * k, 'Divided only the numerator', 'You changed the top number. The bottom number must change in the same way.'],
         [n, b + 1, 'Division fact slip', `Check both numbers. ${same}`],
         [n + 1, b, 'Division fact slip', `Check both numbers. ${same}`]]
      : [[n, b * k, 'Multiplied only the denominator', 'You changed the bottom number. The top number must change in the same way.'],
         [n + b * (k - 1), b * k, 'Added the same number to top and bottom', `Adding changes the size of the fraction. ${same}`],
         [n * k + 1, b * k, 'Multiplication slip', `Check the top number. ${same}`],
         [n * k - 1, b * k, 'Multiplication slip', `Check the top number. ${same}`],
         [n * k, b * k + b, 'Used different multipliers', `Check both numbers. ${same}`]];
    const say = `${b * k} ÷ ${k} = ${b} and ${n * k} ÷ ${k} = ${n}`;
    return {
      sign: `${f} = ?`, prompt: `Which fraction is equal to ${f}?`, answer: rat(n, b), answerLabel: t,
      wrongs: near.filter(([x, y]) => x > 0 && x < y).map(([x, y, why, s]) => wrong(rat(x, y), why, s, fr(x, y))),
      hint: d === 3 ? `Find a number that divides into both ${from[0]} and ${from[1]}.` : 'Multiply the top and the bottom by the same number.',
      hintVisual: bars([from[0], from[1], f]),
      explanation: d === 3 ? `Divide the top and bottom by ${k}. ${say}. So ${f} = ${t}.` : `Multiply the top and bottom by ${k}. ${n} × ${k} = ${n * k} and ${b} × ${k} = ${b * k}. So ${f} = ${t}.`,
      explanationVisual: bars([from[0], from[1], f], [to[0], to[1], t]),
    };
  }, fromPrompt(([f]) => f)),

  choice('y4-decimals', 'paths', (r, d) => {
    if (d === 3) {
      const by = r.pick([10, 100]), n = by === 10 ? r.int(11, 99) : r.int(2, 99);
      if (n % 10 === 0) return null;
      const ans = rat(n, by), places = by === 10 ? '1 place' : '2 places';
      return {
        sign: `${n} ÷ ${by} = ?`, prompt: `What is ${n} ÷ ${by}?`, answer: ans, show: dec,
        wrongs: [
          wrong(rat(n * 10, by), 'Moved the digits one place too few', `Check how many places the digits move. You are dividing by ${by}.`),
          ...(by === 10 ? [wrong(rat(n, 100), 'Moved the digits one place too many', `Check how many places the digits move. You are dividing by ${by}.`)] : []),
          ...(by === 10 ? [wrong(n * by, 'Multiplied instead of divided', 'That number got bigger. Should dividing make it bigger or smaller?')]
            : [wrong(n, 'Did not move the digits', 'That is the number you started with. Dividing makes it smaller.')]),
          ...(by === 100 && n > 10 ? [wrong(rat(Math.floor(n / 10), 100), 'Lost a digit', 'Both digits move. Check that you have kept them both.')] : []),
          ...(by === 10 ? [wrong(rat(n % 10, 10), 'Lost a digit', 'Both digits move. Check that you have kept them both.')] : []),
          ...(by === 100 && n > 10 ? [wrong(rat((n % 10) * 10 + Math.floor(n / 10), 100), 'Swapped the digits', 'Check the order of the digits. They stay in the same order when they move.')] : []),
        ],
        hint: `Dividing by ${by} makes each digit ${by} times smaller. Move each digit ${places} to the right.`,
        hintVisual: steps(`Start with ${n}`, `Move each digit ${places} to the right`, 'Use 0 to fill an empty ones or tenths place'),
        explanation: `Move each digit ${places} to the right. So ${n} ÷ ${by} = ${dec(ans)}.`,
        explanationVisual: steps(`${n} ÷ ${by}`, `Each digit moves ${places} right`, `= ${dec(ans)}`),
      };
    }
    const quarter = d === 2 && r.int(1, 4) === 1;
    if (quarter) {
      const [n, b, v, slips] = r.pick<[number, number, string, string[]]>([[1, 4, '0.25', ['1.4', '0.4', '0.14']], [3, 4, '0.75', ['3.4', '0.34', '0.3']], [1, 2, '0.5', ['1.2', '0.12', '0.2']]]);
      const h = (100 / b) * n;
      return {
        sign: `${fr(n, b)} = ?`, prompt: `Which decimal is equal to ${fr(n, b)}?`, answer: rat(n, b), show: dec,
        wrongs: slips.map((l) => wrong(evaluate(l)!, 'Used the digits of the fraction as decimal places', `Don't copy the digits. Think of the whole as 100 parts. How many parts is ${fr(n, b)}?`)),
        hint: `Think of one whole as 100 equal parts. Share them into ${b} equal groups.`,
        hintVisual: bars([n, b, fr(n, b)]),
        explanation: `100 ÷ ${b} = ${100 / b}. So ${fr(n, b)} = ${fr(h, 100)} = ${v}.`, explanationVisual: bars([n, b, `${fr(n, b)} = ${v}`]),
      };
    }
    const parts = d === 1 ? 10 : 100, n = d === 1 ? r.int(2, 9) : r.int(1, 99), w = d === 1 && r.bool() ? r.int(1, 9) : 0;
    if (n % 10 === 0) return null;
    const v = rat(w * parts + n, parts), f = `${w || ''}${fr(n, parts)}`, name = d === 1 ? 'tenths' : 'hundredths';
    const place = d === 1 ? 'The first place after the point is for tenths.' : 'The first place after the point is tenths. The second is hundredths.';
    return {
      sign: `${f} = ?`, prompt: `Which decimal is equal to ${f}?`, answer: v, show: dec,
      wrongs: [
        ...(d === 1 ? [wrong(rat(w * 100 + n, 100), 'Put tenths in the hundredths place', `Check the place after the point. ${place}`)] : [wrong(rat(n, 10), 'Read hundredths as tenths', 'That shows tenths. This fraction is in hundredths.')]),
        wrong(w ? rat(w * 10 + n) : rat(n), 'Ignored the size of the parts', w ? `Look for the whole number. The fraction part is less than 1.` : 'That is a whole number. Is this fraction more than 1 or less than 1?'),
        ...(w ? [wrong(rat(n, 10), 'Left out the whole number', 'Look at the big number in front. Where are the wholes?'), wrong(rat(n * 10 + w, 10), 'Swapped the whole number and the tenths', 'Look at the big number first. That tells you how many wholes there are.')] : []),
        ...(d === 2 && n > 10 ? [wrong(rat(Number([...String(n)].reverse().join('')), 100), 'Swapped the digits', 'Check the order of the digits after the point.')] : []),
        ...(d === 2 && n < 10 ? [wrong(rat(n * 10 + 1, 100), 'Lost the zero place holder', 'How many tenths are there? Use 0 to hold an empty place.')] : []),
      ],
      hint: `Say it out loud: ${w ? `${w} and ` : ''}${n} ${n === 1 ? name.slice(0, -1) : name}. ${place}`,
      hintVisual: d === 1 ? bars([n, 10, fr(n, 10)]) : steps('Ones . tenths hundredths', `${n} ${n === 1 ? 'hundredth' : 'hundredths'}: which places do you fill?`),
      explanation: d === 1 ? `${w ? `There ${w === 1 ? 'is 1 whole' : `are ${w} wholes`}. ` : ''}${n} tenths go in the first place after the point. So ${f} = ${dec(v)}.`
        : `${n > 9 ? `${n} hundredths is ${Math.floor(n / 10)} ${n < 20 ? 'tenth' : 'tenths'} and ${n % 10} ${n % 10 === 1 ? 'hundredth' : 'hundredths'}` : `There are 0 tenths and ${n} ${n === 1 ? 'hundredth' : 'hundredths'}`}. So ${f} = ${dec(v)}.`,
      explanationVisual: d === 1 ? bars([n, 10, `${fr(n, 10)} = ${dec(rat(n, 10))}`]) : steps(`${f}`, `${Math.floor(n / 10)} tenths, ${n % 10} hundredths`, `= ${dec(v)}`),
    };
  }, fromPrompt(([a, b], q) => (q.prompt.includes('÷') ? rat(num(a), num(b)) : a))),

  choice('y4-rounding', 'paths', (r, d) => {
    if (d === 3 && r.bool()) {
      const t = r.int(111, 989);
      if (t % 10 === 0) return null;
      const lo = Math.floor(t / 10), up = t % 10 >= 5, ans = up ? lo + 1 : lo, x = dec(rat(t, 10));
      return {
        sign: `Round ${x}`, prompt: `Round ${x} to the nearest whole number.`, answer: rat(ans),
        wrongs: [
          wrong(up ? lo : lo + 1, 'Rounded the wrong way', 'Look at the tenths digit. Does it round up or down?'),
          wrong(Math.round(t / 100) * 10, 'Rounded to the nearest 10', 'You rounded to the nearest 10. The question asks for the nearest whole number.'),
          wrong(ans + (up ? 1 : -1), 'Changed the ones digit too far', 'Which two whole numbers is it between?'),
        ],
        hint: 'Look at the digit after the point. 5 or more rounds up. 4 or less rounds down.', hintVisual: steps('0, 1, 2, 3, 4: round down', '5, 6, 7, 8, 9: round up'),
        explanation: `${x} is between ${lo} and ${lo + 1}. The tenths digit is ${t % 10}, so round ${up ? 'up' : 'down'} to ${ans}.`,
        explanationVisual: { kind: 'numberLine', min: lo, max: lo + 1, marks: [{ at: lo, label: int(lo) }, { at: t / 10, label: x }, { at: lo + 1, label: int(lo + 1) }], jumps: [{ from: t / 10, to: ans, label: up ? 'up' : 'down' }] },
      };
    }
    const p = d === 1 ? 10 : d === 2 ? 100 : 1000;
    const x = d === 1 ? r.int(111, 989) : d === 2 ? r.int(1111, 9889) : r.int(1111, 9499);
    if (x % p === 0 || x % 10 === 0) return null;
    const look = d === 1 ? 'ones' : d === 2 ? 'tens' : 'hundreds';
    const lo = Math.floor(x / p) * p, digit = Math.floor((x % p) / (p / 10)), up = digit >= 5, ans = up ? lo + p : lo;
    return {
      sign: `Round ${int(x)}`, prompt: `Round ${int(x)} to the nearest ${int(p)}.`, answer: rat(ans),
      wrongs: [
        wrong(up ? lo : lo + p, 'Rounded the wrong way', `Look at the ${look} digit. Does it round up or down?`),
        wrong(p === 10 ? Math.round(x / 100) * 100 : Math.round(x / (p / 10)) * (p / 10), 'Rounded to a different place value', `Check which place to round to. The question says the nearest ${int(p)}.`),
        wrong(up ? ans - 2 * p : ans + 2 * p, 'Used the wrong pair of numbers', `Find the two multiples of ${int(p)} on each side of ${int(x)}.`),
        wrong(p === 1000 ? Math.round(x / 10) * 10 : ans + (up ? p : -p), 'Used the wrong pair of numbers', `Find the two multiples of ${int(p)} on each side of ${int(x)}.`),
      ],
      hint: `Look at the ${look} digit. 5 or more rounds up. 4 or less rounds down.`, hintVisual: steps('0, 1, 2, 3, 4: round down', '5, 6, 7, 8, 9: round up'),
      explanation: `${int(x)} is between ${int(lo)} and ${int(lo + p)}. The ${look} digit is ${digit}, so round ${up ? 'up' : 'down'} to ${int(ans)}.`,
      explanationVisual: { kind: 'numberLine', min: lo, max: lo + p, marks: [{ at: lo, label: int(lo) }, { at: x, label: int(x) }, { at: lo + p, label: int(lo + p) }], jumps: [{ from: x, to: ans, label: up ? 'up' : 'down' }] },
    };
  }, fromPrompt(([x, p]) => { const u = p ? num(p) : 1; return Math.floor((2 * x.n + u * x.d) / (2 * u * x.d)) * u; })),

  choice('y4-units', 'paths', (r, d) => {
    const [from, fs, to, ts, k, lo, hi] = UNITS[r.pick(d === 1 ? ['km', 'kg', 'l', 'm'] : d === 2 ? ['h', 'min', 'wk', 'yr'] : ['km', 'kg', 'l', 'm', 'h', 'min'])];
    const a = r.int(lo, hi), extra = d === 3 ? (k === 60 ? r.int(1, 11) * 5 : k === 100 ? r.int(11, 95) : r.int(1, 9) * 100) : 0;
    const n = a * k + extra, one = (s: string): string => s.slice(0, -1);
    const pictured = k < 100 || a < 7;
    const amount = extra ? `${a} ${from} and ${extra} ${to}` : `${a} ${from}`;
    const short = `${a} ${fs}${extra ? ` ${extra} ${ts}` : ''}`, full = `${short} = ? ${ts}`;
    const sizes = k === 60 || k === 100 || k === 1000 ? [10, 100, 1000] : [10];
    return {
      sign: full.length <= 16 ? full : short, prompt: `How many ${to} are the same as ${amount}?`, answer: rat(n),
      wrongs: [
        ...(extra ? [wrong(a * k, 'Forgot the extra part', `You changed the ${from}. Now add the extra ${to}.`),
                     wrong(a + extra, 'Added without converting', `Change the ${from} into ${to} first. 1 ${one(from)} is ${int(k)} ${to}.`)] : []),
        ...sizes.filter((s) => s !== k).map((s) => wrong(a * s + extra, 'Used the wrong conversion fact', `Check the fact. How many ${to} are in 1 ${one(from)}?`)),
        ...(a > 2 ? [wrong(n - k, 'Counted one group too few', `There are ${a} ${from}. Check how many lots of ${int(k)} you counted.`)] : []),
        wrong(n + k, 'Counted one group too many', `There are ${a} ${from}. Check how many lots of ${int(k)} you counted.`),
      ],
      hint: `1 ${one(from)} is the same as ${int(k)} ${to}. ${extra ? `Change the ${from} first, then add the rest.` : `How many ${to} are in ${a} ${from}?`}`,
      hintVisual: extra ? steps(`${a} × ${int(k)} = ?`, `? + ${extra} = ?`) : pictured ? equalParts(a, '?', int(k)) : steps(`${a} × ${int(k)} = ?`),
      explanation: `1 ${one(from)} = ${int(k)} ${to}. ${a} × ${int(k)} = ${int(a * k)}.${extra ? ` ${int(a * k)} + ${extra} = ${int(n)}.` : ''} So the answer is ${int(n)} ${to}.`,
      explanationVisual: extra ? steps(`${a} × ${int(k)} = ${int(a * k)}`, `${int(a * k)} + ${extra} = ${int(n)}`) : pictured ? equalParts(a, int(n), int(k)) : steps(`${a} × ${int(k)} = ${int(n)}`),
    };
  }, fromPrompt(([a, extra], q) => {
    const m = /How many (\w+) are the same as \d+ (\w+)/.exec(q.prompt)!;
    const size: Record<string, number> = { 'kilometres>metres': 1000, 'kilograms>grams': 1000, 'litres>millilitres': 1000, 'metres>centimetres': 100, 'hours>minutes': 60, 'minutes>seconds': 60, 'weeks>days': 7, 'years>months': 12 };
    return add(mul(a, rat(size[`${m[2]}>${m[1]}`])), extra ?? rat(0));
  })),

  choice('y4-add-subtract', 'gate', (r, d) => {
    if (d === 1) { const need = r.int(4, 9) * 100; return missingAmount(need - r.int(11, 28) * 10, need, 10); }
    if (d === 2) { const need = r.int(1, 4) * 1000; return missingAmount(need - r.int(23, 77) * 10, need, 100); }
    const need = r.int(210, 940) * 10; return missingAmount(need - r.int(125, 180) * 10, need, 100);
  }, checkMissing),

  choice('y4-fraction-of', 'gate', (r, d) => {
    const [n, b] = d === 1 ? r.pick([[1, 5], [1, 6], [1, 8], [2, 3], [3, 4]]) : d === 2 ? r.pick([[2, 5], [3, 5], [4, 5], [5, 6], [3, 8], [5, 8], [7, 10], [4, 9]]) : r.pick([[2, 5], [3, 8], [2, 7], [4, 9], [3, 10], [5, 12], [1, 6]]);
    return fractionOf(n, b, b * r.int(4, 12), d === 3);
  }, checkFractionOf),

  bridge('y4-decimal-lengths', {
    1: { sets: [['0.5', '1', '1.5'], ['0.5', '1', '2'], ['0.5', '1.5', '2'], ['0.2', '0.5', '1']], target: [2.1, 4], pieces: [2, 4] },
    2: { sets: [['0.4', '0.6', '1.2'], ['0.3', '0.5', '0.8'], ['0.5', '0.7', '1.2'], ['0.6', '0.8', '1.4']], target: [2.2, 4.5], pieces: [3, 5] },
    3: { sets: [['0.6', '0.9', '1.2', '1.8'], ['0.7', '0.8', '1.3', '1.5'], ['0.25', '0.5', '0.75', '1.25'], ['0.4', '0.7', '1.1', '1.6']], target: [3, 5.5], pieces: [3, 4], mustUse: true, tip: 'Line up the decimal points.' },
  }),
];
