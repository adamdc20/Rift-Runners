import { asSign, bars, checkPercentOf, choice, extreme, fromPrompt, percentOf, steps, wrong } from './template';
import type { Template, Wrong } from './template';
import { add, cmp, dec, div, eq, fr, gcd, int, lcm, mixed, mul, num, pct, rat, sub } from './rational';
import { evaluate } from './evaluate';
import { bridge } from './bridge';
import type { Rational, Scaffold } from './types';

const FAMILIAR: [number, number][] = [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [3, 10], [7, 10], [9, 10]];
const PROPER: [number, number][] = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [3, 8], [5, 8]];
const ratioBar = (a: number, b: number, whole: string, la: string, lb: string): Scaffold =>
  ({ kind: 'barModel', whole, parts: [{ weight: a, label: la }, { weight: b, label: lb }] });

export const year6: Template[] = [
  choice('y6-order', 'paths', (r, d) => {
    let text: string, first: string, ltr: number, other: number, work: string[], slip: number;
    const b = r.int(2, 9), c = r.int(2, 9);
    const rule = 'Do multiplying and dividing before adding and taking away.';
    let hint = rule;
    if (d === 1) {
      if (r.bool()) {
        const a = r.int(3, 20);
        [text, first, ltr, other, slip] = [`${a} + ${b} × ${c}`, `${b} × ${c} = ${b * c}`, (a + b) * c, a + b + c, b];
        work = [first, `${a} + ${b * c} = ${a + b * c}`];
      } else {
        const a = b * c + r.int(3, 20);
        [text, first, ltr, other, slip] = [`${a} − ${b} × ${c}`, `${b} × ${c} = ${b * c}`, (a - b) * c, a - b - c, b];
        work = [first, `${a} − ${b * c} = ${a - b * c}`];
      }
    } else if (d === 2) {
      if (r.bool()) {
        const plus = r.bool(), a = plus ? r.int(3, 12) : b + r.int(3, 9), in1 = plus ? a + b : a - b, o = plus ? '+' : '−';
        [text, first, ltr, other, slip] = [`(${a} ${o} ${b}) × ${c}`, `${a} ${o} ${b} = ${in1}`, plus ? a + b * c : a - b * c, plus ? a * c + b : a * c - b, c];
        work = [first, `${in1} × ${c} = ${in1 * c}`];
        hint = 'Brackets come first. Work out the part inside the brackets.';
      } else {
        const plus = r.bool(), n = b * c, m = r.int(1, 5), a = plus ? (m * c - (n % c)) + c * r.int(0, 2) : n + c * r.int(1, 4), o = plus ? '+' : '−';
        [text, first, ltr, other, slip] = [`${a} ${o} ${n} ÷ ${c}`, `${n} ÷ ${c} = ${b}`, (plus ? a + n : a - n) / c, plus ? a + n - c : a - n + c, 1];
        work = [first, `${a} ${o} ${b} = ${plus ? a + b : a - b}`];
      }
    } else if (r.bool()) {
      const a = r.int(3, 9), q = r.int(2, 6), n = q * c;
      if (a * b <= q + 2) return null;
      [text, first, ltr, other, slip] = [`${a} × ${b} − ${n} ÷ ${c}`, `${a} × ${b} = ${a * b} and ${n} ÷ ${c} = ${q}`, (a * b - n) / c, a * b + q, 1];
      work = [`${a} × ${b} = ${a * b}`, `${n} ÷ ${c} = ${q}`, `${a * b} − ${q} = ${a * b - q}`];
    } else {
      const a = r.int(3, 15), x = c + r.int(2, 7), diff = x - c;
      [text, first, ltr, other, slip] = [`${a} + ${b} × (${x} − ${c})`, `${x} − ${c} = ${diff}`, (a + b) * diff, a + b * x - c, b];
      work = [first, `${b} × ${diff} = ${b * diff}`, `${a} + ${b * diff} = ${a + b * diff}`];
      hint = 'Brackets come first. Then multiply. Add last.';
    }
    const ans = evaluate(text)!;
    const bracket = text.includes('('), nudge = bracket ? 'Which part is inside the brackets? Do that first.' : 'Don\'t just work from left to right. Which part comes first?';
    if (ltr === other) return null; // Two different mistakes, so no single message would fit.
    const wrongs: Wrong[] = [];
    if (Number.isInteger(ltr)) wrongs.push(bracket && d === 3
      ? wrong(ltr, 'Did the brackets, then worked from left to right', 'You did the brackets. What comes next, + or ×?')
      : wrong(ltr, bracket ? 'Ignored the brackets' : 'Worked from left to right', nudge));
    if (Number.isInteger(other)) wrongs.push(wrong(other, 'Mixed up an operation or its order', `Check each sign, one step at a time. ${bracket ? 'Start inside the brackets.' : 'Look for × and ÷ first.'}`));
    for (const v of [num(ans) + slip, num(ans) - slip]) if (v !== ltr && v !== other) wrongs.push(wrong(v, 'Calculation slip', 'Close! Check each step of your working.'));
    return {
      sign: asSign(text), prompt: `What is ${text}?`, answer: ans, wrongs, hint,
      hintVisual: steps(...(bracket ? ['1. Brackets ( )', '2. × and ÷', '3. + and −'] : ['1. × and ÷', '2. + and −'])),
      explanation: `${work.join('. Then ')}.`, explanationVisual: steps(...work),
    };
  }, (q) => { const want = evaluate(q.prompt.replace(/^What is |\?$/g, '')); return (v) => !!want && eq(v, want); }),

  choice('y6-equivalents', 'paths', (r, d) => {
    if (d === 3) {
      // Three different ways of writing close values.
      const base = r.int(6, 17) * 5;
      const f = r.pick(([...FAMILIAR, [3, 8], [5, 8], [7, 8], [7, 20], [9, 20], [11, 20], [13, 20], [17, 20]] as [number, number][]).filter(([n, b]) => Math.abs(100 * n / b - base) <= 15));
      if (!f) return null;
      const all = [rat(...f), rat(base + r.pick([-8, -6, -4, 2, 3, 7]), 100), rat(base + r.pick([-7, -5, -3, 1, 4, 6, 8]), 100)];
      const labels = [fr(...f), dec(all[1]), pct(all[2])];
      if (all.some((v) => cmp(v, rat(1)) >= 0)) return null;
      const small = r.bool(), order = [0, 1, 2].sort((x, y) => cmp(all[x], all[y]) * (small ? 1 : -1));
      const say = ['Change the fraction into a decimal before you compare.', 'Try changing them all into decimals. Then compare the tenths first.', 'Per cent means out of 100. Change it into a decimal to compare.'];
      const shown = `${labels[0]} = ${dec(all[0])} and ${labels[2]} = ${dec(all[2])}`;
      return {
        sign: small ? 'Smallest one?' : 'Largest one?', prompt: `Which of these is the ${small ? 'smallest' : 'largest'}?`,
        answer: all[order[0]], show: (v) => labels[all.findIndex((x) => eq(x, v))],
        wrongs: [1, 2].map((i) => wrong(all[order[i]], 'Compared the digits without converting', say[order[i]])),
        hint: 'They are written in different ways. Change them all into decimals, then compare.', hintVisual: steps('Fraction: top ÷ bottom', 'Percentage: divide by 100', 'Now compare the tenths'),
        explanation: `${shown}. In order: ${order.map((i) => dec(all[i])).join(small ? ' < ' : ' > ')}. The ${small ? 'smallest' : 'largest'} is ${labels[order[0]]}.`,
        explanationVisual: steps(...order.map((i) => (i === 1 ? dec(all[i]) : `${labels[i]} = ${dec(all[i])}`))),
      };
    }
    const [n, b] = r.pick(d === 1 ? FAMILIAR : [[1, 8], [3, 8], [5, 8], [7, 8], [3, 20], [7, 20], [9, 20], [11, 20], [3, 25], [8, 25], [12, 25]]);
    const v = rat(n, b), percent = d === 1 ? r.bool() : b !== 8 && r.bool(), f = fr(n, b), show = percent ? pct : dec;
    const small = 1000 % b === 0 && b !== 8 ? 100 : 1000, k = small / b;
    const glue = evaluate(percent ? `${b > 10 ? n + b : n * (b === 10 ? 1 : 10) + (b === 10 ? 0 : b)}%` : `0.${n}${b}`)!;
    return {
      sign: percent ? `${f} = ?%` : `${f} = ?`, prompt: `Which ${percent ? 'percentage' : 'decimal'} is equal to ${f}?`, answer: v, show,
      wrongs: [
        wrong(glue, 'Copied the digits of the fraction', `Don't just copy the digits. ${f} means ${n} ÷ ${b}.`),
        wrong(percent ? rat(b, 100) : rat(b, b > 9 ? 100 : 10), 'Used the denominator as the answer', `The ${b} is the number of equal parts. ${f} means ${n} ÷ ${b}.`),
        wrong(rat(b - n, b), 'Found the rest of the whole', 'That is the part left over. Look at the top number.'),
        wrong(rat(n - 1, b), 'Counted one part too few', 'Close! Find the value of one part, then check how many parts you need.'),
        wrong(rat(n + 1, b), 'Counted one part too many', 'Close! Find the value of one part, then check how many parts you need.'),
      ].filter((w) => w.v.n < w.v.d),
      hint: small === 1000 ? `You know {1/4} is 0.25. {1/8} is half of {1/4}.${n > 1 ? ' Find {1/8} first, then multiply.' : ''}` : `Find an equal fraction with 100 on the bottom. What do you multiply ${b} by?`,
      hintVisual: small === 1000 ? steps(`Half of {1/4} is {1/8}`, `{1/4} = 0.25, so {1/8} = ?`) : steps(`${b} × ? = 100`, 'Do the same to the top number'),
      explanation: small === 1000 ? `{1/8} is half of 0.25, which is 0.125. ${n === 1 ? '' : `${n} × 0.125 = ${dec(v)}. `}So ${f} = ${dec(v)}.`
        : `Multiply the top and bottom by ${k}. ${f} = ${fr(n * k, 100)} = ${show(v)}.`,
      explanationVisual: b <= 10 ? bars([n, b, `${f} = ${show(v)}`]) : steps(`${f} = ${fr(n * k, 100)}`, `= ${show(v)}`),
    };
  }, (q) => (/Which of these/.test(q.prompt) ? extreme(q) : fromPrompt(([v]) => v)(q))),

  choice('y6-fraction-add', 'paths', (r, d) => {
    const [p, q]: [number, number][] = d === 1
      ? r.shuffle([2, 3, 4, 5]).slice(0, 2).map((b): [number, number] => [1, b])
      : r.shuffle(PROPER).slice(0, 2);
    if (p[1] % q[1] === 0 || q[1] % p[1] === 0) return null;
    const minus = r.bool(), c = lcm(p[1], q[1]);
    if (c > 24) return null;
    const w1 = d === 3 ? r.int(minus ? 2 : 1, 4) : 0, w2 = d === 3 ? r.int(1, minus ? w1 - 1 : 2) : 0;
    const A = p[0] * (c / p[1]), B = q[0] * (c / q[1]), top = minus ? A - B : A + B;
    if (top <= 0 || top === c || (d < 3 && top > c)) return null;
    const x = add(rat(w1), rat(...p)), y = add(rat(w2), rat(...q)), ans = minus ? sub(x, y) : add(x, y);
    const op = minus ? '−' : '+', f = mixed(x), g = mixed(y), W = rat(minus ? w1 - w2 : w1 + w2), simple = mixed(ans);
    const naive = minus ? null : add(W, rat(p[0] + q[0], p[1] + q[1]));
    // Options keep the common denominator, so feedback about the bottom number matches what the child sees.
    const show = (v: Rational): string => {
      const whole = Math.floor(num(v)), rest = sub(v, rat(whole));
      return rest.n && c % v.d === 0 ? `${whole || ''}${fr(rest.n * (c / v.d), c)}` : mixed(v);
    };
    const shown = show(ans);
    const wrongs: Wrong[] = [
      ...(naive ? [wrong(naive, 'Added the numerators and the denominators', 'You added the bottom numbers. The parts must be the same size before you add.', `${W.n || ''}${fr(p[0] + q[0], p[1] + q[1])}`)]
        : p[0] - q[0] > 0 ? [wrong(add(W, rat(p[0] - q[0], c)), 'Did not convert the numerators', 'When the bottom number changes, the top number must change too.')] : []),
      wrong(add(W, rat(p[0] + q[0], c)), minus ? 'Added without converting' : 'Did not convert the numerators', minus ? 'Check the sign. Then make the bottom numbers match.' : 'When the bottom number changes, the top number must change too.'),
      wrong(add(ans, rat(1, c)), 'Numerator slip', `Close! Check each top number when you change to ${c} on the bottom.`),
      ...(top > 1 ? [wrong(sub(ans, rat(1, c)), 'Numerator slip', `Close! Check each top number when you change to ${c} on the bottom.`)] : []),
      ...(d === 3 && !minus && top > c ? [wrong(sub(ans, rat(1)), 'Dropped the extra whole', 'The fraction parts make more than 1 whole. Did you add it on?')] : []),
    ].filter((w) => (d === 3 ? w.v.d > 1 || w.why === 'Dropped the extra whole' : w.v.n < w.v.d));
    return {
      sign: asSign(`${f} ${op} ${g}`), prompt: `What is ${f} ${op} ${g}?`, answer: ans, show, wrongs,
      hint: `${w1 ? `${minus ? 'Take away' : 'Add'} the wholes first. For the fractions, find` : 'Find'} a number that is in both the ${p[1]} and ${q[1]} times tables. Use it for the bottom.`,
      hintVisual: bars([p[0], p[1], fr(...p)], [q[0], q[1], fr(...q)]),
      explanation: `${fr(...p)} = ${fr(A, c)} and ${fr(...q)} = ${fr(B, c)}. ${fr(A, c)} ${op} ${fr(B, c)} = ${fr(top, c)}.${w1 ? ` Wholes: ${w1} ${op} ${w2} = ${W.n}.` : ''}${w1 || top > c ? ` The answer is ${shown}.` : ''}${shown !== simple ? ` That is the same as ${simple}.` : ''}`,
      explanationVisual: bars([A, c, `${fr(...p)} = ${fr(A, c)}`], [B, c, `${fr(...q)} = ${fr(B, c)}`]),
    };
  }, fromPrompt(([x, y], q) => (q.prompt.includes('−') ? sub(x, y) : add(x, y)))),

  choice('y6-fraction-multiply', 'paths', (r, d) => {
    if (d === 2) {
      const [p, q] = r.shuffle(PROPER).slice(0, 2);
      if (p[1] * q[1] > 40) return null;
      const ans = mul(rat(...p), rat(...q)), raw: [number, number] = [p[0] * q[0], p[1] * q[1]], same = raw[1] === ans.d;
      return {
        sign: asSign(`${fr(...p)} × ${fr(...q)}`), prompt: `What is ${fr(...p)} × ${fr(...q)}? Give the answer in its simplest form.`, answer: ans, show: mixed,
        wrongs: [
          wrong(rat(p[0] + q[0], p[1] + q[1]), 'Added instead of multiplied', 'Check the sign. Are you adding or multiplying?'),
          ...(raw[0] > 1 ? [wrong(rat(1, raw[1]), 'Multiplied only the denominators', 'Check the top numbers. They need multiplying too.')] : []),
          wrong(rat(raw[0], p[1] + q[1]), 'Added the denominators', 'You multiplied the top numbers. What should you do with the bottom numbers?'),
          wrong(div(rat(...p), rat(...q)), 'Divided instead of multiplied', 'Multiplying by a fraction less than 1 makes the answer smaller. Is yours smaller?'),
        ].filter((w) => w.v.n < w.v.d && w.v.d <= 40),
        hint: 'Multiply the top numbers. Multiply the bottom numbers. Then simplify if you can.', hintVisual: steps('top × top', 'bottom × bottom', 'Simplify if you can'),
        explanation: `${p[0]} × ${q[0]} = ${raw[0]} and ${p[1]} × ${q[1]} = ${raw[1]}. That makes ${fr(...raw)}.${same ? '' : ` Divide the top and bottom by ${gcd(...raw)} to get ${mixed(ans)}.`}`,
        explanationVisual: steps(`${fr(...p)} × ${fr(...q)} = ${fr(...raw)}`, ...(same ? [] : [`${fr(...raw)} = ${mixed(ans)}`])),
      };
    }
    const [n, b] = d === 1 ? r.pick([[1, 2], [1, 3], [1, 4], [1, 5], [1, 6]]) : r.pick([[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [3, 8], [6, 7]]), k = r.int(2, d === 1 ? 5 : 6);
    if (b * k > 42) return null;
    const ans = rat(n, b * k), f = fr(n, b), g = gcd(n, b * k);
    return {
      sign: asSign(`${f} ÷ ${k}`), prompt: `What is ${f} ÷ ${k}?${n > 1 ? ' Give the answer in its simplest form.' : ''}`, answer: ans, show: mixed,
      wrongs: [
        wrong(rat(n * k, b), 'Multiplied the numerator', 'You made the fraction bigger. Dividing should make it smaller.'),
        wrong(rat(n, b + k), 'Added to the denominator', `Imagine cutting each part into ${k} smaller parts. How many parts would the whole have?`),
        wrong(rat(n, b * (k + 1)), 'Times table slip', `Close! Check how many small parts make one whole.`),
        wrong(rat(n, b * (k + 2)), 'Times table slip', `Close! Check how many small parts make one whole.`),
        ...(k > 2 ? [wrong(rat(n, b * (k - 1)), 'Times table slip', 'Close! Check how many small parts make one whole.')] : []),
      ].filter((w) => w.v.n < w.v.d),
      hint: `Imagine cutting each part into ${k} equal pieces. How many pieces would make one whole?`, hintVisual: bars([n, b, f]),
      explanation: `Cut each part into ${k}. ${b} × ${k} = ${b * k}, so the whole has ${b * k} parts. ${f} ÷ ${k} = ${fr(n, b * k)}.${g > 1 ? ` In its simplest form that is ${mixed(ans)}.` : ''}`,
      explanationVisual: bars([n, b, f], [n, b * k, `${f} ÷ ${k} = ${fr(n, b * k)}`]),
    };
  }, fromPrompt(([x, y], q) => (q.prompt.includes('÷') ? div(x, y) : mul(x, y)))),

  ...(['paths', 'gate'] as const).map((mechanic) => choice('y6-ratio', mechanic, (r, d) => {
    let [a, b] = r.pick(d === 1 ? [[2, 1], [3, 1], [4, 1], [2, 3], [3, 2], [2, 5]] : [[2, 3], [3, 4], [3, 5], [4, 5], [5, 2], [5, 3], [4, 3]]);
    if (r.bool() && d > 1) [a, b] = [b, a];
    const k = r.int(d === 1 ? 2 : 3, d === 1 ? 6 : 9), have = a * k, ans = b * k, total = have + ans, gate = mechanic === 'gate';
    const [one, two] = gate ? ['sun power', 'wind power'] : ['teal crystals', 'amber crystals'];
    const share = d === 3;
    const units = (n: number, t: string): string => (gate ? `${n} ${n === 1 ? 'unit' : 'units'} of ${t}` : `${n} ${n === 1 ? t.slice(0, -1) : t}`);
    const prompt = share
      ? gate ? `The robot needs ${total} units of energy. It mixes ${one} and ${two} in the ratio ${a}:${b}. How many units of ${two} does it need?`
        : `There are ${total} crystals. The ratio of teal to amber is ${a}:${b}. How many crystals are amber?`
      : gate ? `The robot needs ${units(b, two)} for every ${units(a, one)}. It has ${units(have, one)}. How many units of ${two} does it need?`
        : `For every ${units(a, one)} there ${b === 1 ? 'is' : 'are'} ${units(b, two)}. There are ${units(have, one)}. How many ${two} are there?`;
    const wrongs: Wrong[] = share
      ? [
          wrong(have, 'Found the other share', `That is the share for ${one}. The question asks about ${two}.`),
          ...(total % b === 0 ? [wrong(total / b, 'Divided by one part of the ratio', `Add the ratio numbers to find how many equal parts there are.`)] : []),
          wrong(k, 'Found one part only', `That is one equal part. How many parts are for ${two}?`),
          wrong(ans + k, 'Used one part too many', `Check the ratio again. How many parts are for ${two}?`),
          ...(total % 2 === 0 ? [wrong(total / 2, 'Shared equally', 'The two shares are not the same size. Use the ratio.')] : []),
        ]
      : [
          wrong(have + b - a, 'Added the difference instead of scaling', `Ratios grow by multiplying, not adding. How many groups of ${a} are in ${have}?`),
          wrong(have, 'Used the same amount for both', `The two amounts are not equal. Look at the ratio again.`),
          wrong(ans + b, 'Used one group too many', `Check how many groups of ${a} are in ${have}.`),
          wrong(ans - b, 'Used one group too few', `Check how many groups of ${a} are in ${have}.`),
          ...(d === 2 ? [wrong(total, 'Gave the total', `That is both amounts together. How ${gate ? 'much is wind power' : 'many are amber'}?`)] : []),
        ];
    return {
      sign: share ? `${total} in ratio ${a}:${b}` : `${a} : ${b} = ${have} : ?`, prompt, answer: rat(ans), wrongs,
      hint: share ? `Add the ratio numbers to find how many equal parts there are. Then find the size of one part.` : `How many groups of ${a} make ${have}? You need the same number of groups of ${b}.`,
      hintVisual: share ? ratioBar(a, b, int(total), `${a} parts`, `${b} parts`) : steps(`${a} × ? = ${have}`, `${b} × the same number = ?`),
      explanation: share ? `${a} + ${b} = ${a + b} equal parts. ${total} ÷ ${a + b} = ${k}, so one part is ${k}. ${b} × ${k} = ${ans}.` : `${have} ÷ ${a} = ${k}, so there are ${k} groups. ${b} × ${k} = ${ans}.`,
      explanationVisual: share ? ratioBar(a, b, int(total), int(have), int(ans)) : steps(`${a} × ${k} = ${have}`, `${b} × ${k} = ${ans}`),
    };
  }, fromPrompt((n, q) => {
    const [x, y, z] = n.map(num);
    if (/ratio/.test(q.prompt)) return (x / (y + z)) * z;
    return /^The robot needs/.test(q.prompt) ? (z / y) * x : (z / x) * y;
  }))),

  choice('y6-percent-of', 'gate', (r, d) =>
    percentOf(r.pick(d === 1 ? [20, 25, 30, 40, 60, 75] : d === 2 ? [5, 15, 35, 45, 55, 65] : [15, 35, 45, 55, 65, 85]), r.int(d === 1 ? 5 : 6, d === 1 ? 20 : 25) * 20, d === 3), checkPercentOf),

  choice('y6-multi-step', 'gate', (r, d) => {
    if (d === 3) {
      const robots = r.int(3, 9), share = r.int(12, 45) * 5, used = r.int(6, 40) * 10, all = robots * share + used;
      return {
        sign: `(${int(all)} − ${used}) ÷ ${robots}`, prompt: `An energy store has ${int(all)} units of energy. ${used} units are used up. The rest is shared equally between ${robots} robots. How many units does this robot get?`, answer: rat(share),
        wrongs: [
          ...(all % robots === 0 ? [wrong(all / robots, 'Skipped the subtraction', `Some energy is used up before sharing. What should you do first?`)] : []),
          wrong(all - used, 'Stopped after one step', `That is all the energy left. Now share it between ${robots} robots.`),
          wrong(share - 20, 'Division slip', `Close! Multiply your answer by ${robots} to check it.`),
          wrong(share + 10, 'Division slip', `Close! Multiply your answer by ${robots} to check it.`),
          wrong(share - 10, 'Division slip', `Close! Multiply your answer by ${robots} to check it.`),
        ],
        hint: 'There are two steps. First find how much energy is left. Then share it.', hintVisual: steps(`${int(all)} − ${used} = ?`, `? ÷ ${robots} = ?`),
        explanation: `${int(all)} − ${used} = ${int(all - used)}. Then ${int(all - used)} ÷ ${robots} = ${share}.`, explanationVisual: steps(`${int(all)} − ${used} = ${int(all - used)}`, `${int(all - used)} ÷ ${robots} = ${share}`),
      };
    }
    const k = d === 1 ? r.int(3, 6) : r.pick([11, 12, 15, 20, 25]), m = d === 1 ? r.int(4, 15) * 10 : r.int(5, 15) * 5;
    const has = k * m, step = d === 1 ? 100 : 500, need = (Math.ceil(has / step) + r.int(0, 1)) * step, ans = need - has;
    if (ans < 20) return null;
    return {
      sign: asSign(`${int(need)} − ${k} × ${m}`), prompt: `The robot needs ${int(need)} units of energy. It already has ${k} cells with ${m} units in each. How many more units does it need?`, answer: rat(ans),
      wrongs: [
        wrong(has, 'Stopped after one step', 'That is how much energy it already has. How much more does it need?'),
        wrong(need - m, 'Used only one cell', `You took away one cell. The robot has ${k} cells.`),
        wrong(ans + m, 'Counted one cell too few', `Check how much energy is in all ${k} cells.`),
        wrong(ans - m, 'Counted one cell too many', `Check how much energy is in all ${k} cells.`),
        wrong(ans + step / 10, 'Subtraction slip', 'Close! Check your last step. Try counting up.'),
      ],
      hint: 'There are two steps. First find how much energy is in the cells it has.', hintVisual: steps(`${k} × ${m} = ?`, `${int(need)} − ? = ?`),
      explanation: `The cells hold ${k} × ${m} = ${int(has)} units. ${int(need)} − ${int(has)} = ${ans}, so it needs ${ans} more units.`, explanationVisual: steps(`${k} × ${m} = ${int(has)}`, `${int(need)} − ${int(has)} = ${ans}`),
    };
  }, fromPrompt((n, q) => { const [x, y, z] = n.map(num); return /store/.test(q.prompt) ? (x - y) / z : x - y * z; })),

  bridge('y6-fraction-add', {
    1: { sets: [['{1/6}', '{1/3}', '{1/2}'], ['{1/3}', '{1/2}', '{2/3}']], target: [1.1, 2.5], pieces: [2, 4], tip: 'Change them all into sixths.' },
    2: { sets: [['{1/4}', '{1/3}', '{1/2}'], ['{1/3}', '{1/2}', '{3/4}'], ['{1/4}', '{2/3}', '{5/6}']], target: [1.4, 3], pieces: [3, 5], tip: 'Change them all into twelfths.' },
    3: { sets: [['{1/3}', '{1/2}', '{3/4}', '1{1/6}'], ['{1/4}', '{2/3}', '{5/6}', '1{1/2}'], ['{1/3}', '{5/12}', '{3/4}', '1{1/4}']], target: [2, 4], pieces: [3, 4], mustUse: true, tip: 'Change them all into twelfths.' },
  }),
  bridge('y6-equivalents', {
    1: { sets: [['0.25', '{1/2}', '0.75'], ['{1/4}', '0.5', '1'], ['{1/2}', '0.75', '1.5']], target: [1.5, 3.5], pieces: [2, 4], tip: 'Change the fractions into decimals.' },
    2: { sets: [['0.3', '{2/5}', '0.7'], ['{1/5}', '0.45', '{3/4}'], ['0.35', '{3/5}', '0.95']], target: [1.6, 3.5], pieces: [3, 5], tip: 'Change the fractions into decimals.' },
    3: { sets: [['0.25', '{3/8}', '0.5', '1{1/8}'], ['{1/8}', '0.5', '{3/4}', '1.125'], ['{1/4}', '0.4', '{13/20}', '1.3']], target: [2, 4.5], pieces: [3, 4], mustUse: true, tip: 'Change the fractions into decimals.' },
  }),
];
