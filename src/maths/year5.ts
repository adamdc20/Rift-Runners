import { asSign, bars, checkMissing, checkPercentOf, choice, fromPrompt, missingAmount, percentOf, steps, wrong } from './template';
import type { Template, Wrong } from './template';
import { add, cmp, dec, div, fr, int, mixed, mul, num, pct, rat, sub } from './rational';
import { bridge } from './bridge';
import type { Rational } from './types';

const isPrime = (n: number): boolean => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return n > 1; };
const smallFactor = (n: number): number => { let i = 2; while (n % i) i++; return i; };
/** Why n is not prime, using a times table the child has learnt where there is one. */
const known = (n: number): string => {
  const t = [5, 3, 9, 7, 11].find((i) => n % i === 0 && n / i <= 12 && n / i > 1), f = smallFactor(n);
  return t ? `it is in the ${t} times table` : `${f} × ${n / f} = ${n}`;
};

export const year5: Template[] = [
  choice('y5-mental', 'paths', (r, d) => {
    const minus = r.bool(), op = minus ? '−' : '+';
    let x: number, y: number, slip: number, tip: string, work: string;
    if (d === 3) {
      // Nearly a round number: adjust.
      const round = r.pick([1000, 2000, 3000, 4000]), off = r.int(1, 3);
      x = r.int(610, 980) * 10; y = round - off; slip = off;
      const near = minus ? x - round : x + round;
      tip = `${int(y)} is close to ${int(round)}. Use ${int(round)} first, then adjust.`;
      work = `${int(x)} ${op} ${int(round)} = ${int(near)}. ${int(y)} is ${off} less than ${int(round)}, so ${minus ? 'add' : 'take away'} ${off}. The answer is ${int(minus ? near + off : near - off)}.`;
    } else {
      slip = d === 1 ? 100 : 1000;
      x = d === 1 ? r.int(41, 78) * 100 : r.int(1201, 2989) * 10;
      y = d === 1 ? r.int(12, 29) * 100 : r.int(23, 78) * 100;
      if (y % 1000 === 0) return null;
      const th = Math.floor(y / 1000) * 1000, mid = minus ? x - th : x + th;
      tip = `Split ${int(y)} into ${int(th)} and ${y - th}. ${minus ? 'Take away' : 'Add'} one part at a time.`;
      work = `${int(x)} ${op} ${int(th)} = ${int(mid)}. Then ${int(mid)} ${op} ${y - th} = ${int(minus ? mid - (y - th) : mid + (y - th))}.`;
    }
    const ans = minus ? x - y : x + y;
    const place = 'Close! Check the thousands, hundreds, tens and ones one at a time.';
    return {
      sign: asSign(`${int(x)} ${op} ${int(y)}`), prompt: `What is ${int(x)} ${op} ${int(y)}?`, answer: rat(ans),
      wrongs: [
        wrong(d === 3 ? (minus ? ans - 2 * slip : ans + 2 * slip) : ans + slip, d === 3 ? 'Adjusted the wrong way' : 'Place value slip', d === 3 ? 'You used a round number. Check which way to adjust it.' : place),
        wrong(ans - (d === 3 ? 100 : slip), 'Place value slip', place),
        wrong(minus ? x + y : x - y, 'Used the wrong operation', 'Check the sign. Are you adding or taking away?'),
        ...(d === 3 ? [wrong(minus ? ans - slip : ans + slip, 'Did not adjust after using a round number', 'You used a round number. It was not quite the number in the question, so now adjust.')] : [wrong(minus ? x - y / 10 : x + y / 10, 'Lined up the digits in the wrong columns', 'Line up the digits. Put thousands with thousands and hundreds with hundreds.')]),
      ],
      hint: tip, hintVisual: { kind: 'numberLine', min: Math.min(x, ans), max: Math.max(x, ans), marks: [{ at: x, label: int(x) }, { at: ans, label: '?' }], jumps: [{ from: x, to: ans, label: `${op}${int(y)}` }] },
      explanation: work, explanationVisual: { kind: 'numberLine', min: Math.min(x, ans), max: Math.max(x, ans), marks: [{ at: x, label: int(x) }, { at: ans, label: int(ans) }], jumps: [{ from: x, to: ans, label: `${op}${int(y)}` }] },
    };
  }, fromPrompt(([x, y], q) => (q.prompt.includes('−') ? sub(x, y) : add(x, y)))),
  choice('y5-mental', 'gate', (r, d) => {
    if (d === 1) { const need = r.int(5, 9) * 1000, gap = r.int(12, 38) * 100; return gap % 1000 === 0 ? null : missingAmount(need - gap, need, 100); }
    if (d === 2) { const need = r.int(10, 20) * 1000, gap = r.int(45, 175) * 50; return gap % 1000 === 0 ? null : missingAmount(need - gap, need, 100); }
    const need = r.int(41, 99) * 500; return missingAmount(need - r.int(51, 170) * 50, need, 1000);
  }, checkMissing),

  choice('y5-powers-of-ten', 'paths', (r, d) => {
    const by = r.pick(d === 1 ? [10, 100] : d === 2 ? [10, 100] : [100, 1000]);
    const over = d === 2 || (d === 3 && r.bool());
    const x = d === 1 ? rat(r.int(12, 99), r.pick([1, 10])) : over ? rat(r.int(d === 2 ? 12 : 102, d === 2 ? 940 : 980)) : rat(r.int(12, 980), 100);
    if (x.n % 10 === 0 || (over && by === 100 && d === 3 && x.n < 200)) return null;
    const ans = over ? div(x, rat(by)) : mul(x, rat(by));
    const op = over ? '÷' : '×', places = by === 10 ? '1 place' : by === 100 ? '2 places' : '3 places', way = over ? 'right' : 'left';
    const slip = (v: Rational): Wrong => {
      const past = cmp(v, x) * (over ? -1 : 1), far = cmp(v, ans) * (over ? -1 : 1) > 0;
      const doing = over ? 'Dividing' : 'Multiplying', size = over ? 'smaller' : 'bigger';
      return past > 0
        ? wrong(v, `Moved the digits too ${far ? 'many' : 'few'} places`, `${doing} by ${int(by)} does make it ${size}, but the digits ${far ? 'moved too far' : 'did not move far enough'}. How many zeros are in ${int(by)}?`)
        : wrong(v, past ? 'Moved the digits the wrong way' : 'Did not move the digits', `${past ? `That is ${over ? 'bigger' : 'smaller'} than ${dec(x)}.` : 'That is the number you started with.'} ${doing} by ${int(by)} makes it ${size}. Which way should the digits move?`);
    };
    return {
      sign: asSign(`${dec(x)} ${op} ${int(by)}`), prompt: `What is ${dec(x)} ${op} ${int(by)}?`, answer: ans, show: dec,
      wrongs: [
        ...(1000 % div(ans, rat(10)).d === 0 ? [slip(div(ans, rat(10)))] : []),
        ...(1000 % div(ans, rat(100)).d === 0 ? [slip(div(ans, rat(100)))] : []),
        slip(mul(ans, rat(100))),
        slip(mul(ans, rat(10))),
        ...(by === 10 && !over && x.d === 10 ? [wrong(rat(Math.floor(num(x)) * 100 + (x.n % 10), 10), 'Put a zero in the wrong place', 'Don\'t just write a zero. Move every digit to the left.')] : []),
      ],
      hint: `${over ? 'Dividing' : 'Multiplying'} by ${int(by)} moves every digit ${places} to the ${way}.`,
      hintVisual: steps(`Start with ${dec(x)}`, `Move every digit ${places} ${way}`, `Is the answer ${over ? 'smaller' : 'bigger'}?`),
      explanation: `Move every digit ${places} to the ${way}. So ${dec(x)} ${op} ${int(by)} = ${dec(ans)}.`,
      explanationVisual: steps(`${dec(x)} ${op} ${int(by)}`, `Digits move ${places} ${way}`, `= ${dec(ans)}`),
    };
  }, fromPrompt(([x, y], q) => (q.prompt.includes('÷') ? div(x, y) : mul(x, y)))),

  choice('y5-special-numbers', 'paths', (r, d) => {
    if (d === 1 || (d === 3 && r.bool())) {
      const cube = d === 3, n = cube ? r.pick([2, 3, 4, 5, 10]) : r.int(3, 12), ans = cube ? n ** 3 : n ** 2;
      const times = cube ? `${n} × ${n} × ${n}` : `${n} × ${n}`, k = cube ? 3 : 2, small = cube ? '³' : '²';
      return {
        sign: `${n}${small} = ?`, prompt: `What is ${n} ${cube ? 'cubed' : 'squared'}? We write it as ${n}${small}.`, answer: rat(ans),
        wrongs: [
          wrong(n * k, `Multiplied by ${k} instead of using the power`, `${n}${small} does not mean ${n} × ${k}. The small ${k} tells you how many ${n}s to multiply together.`),
          ...(cube ? [wrong(n * n, 'Squared instead of cubed', `That is ${n} squared. For cubed, multiply by ${n} one more time.`), wrong(ans + n * n, 'Multiplication slip', 'Work it out in two steps. Check each step.')]
            : [wrong(n * n + n, 'Next table fact', `Close! Check your ${n} times table.`), wrong((n - 1) ** 2, 'Neighbouring square number', 'That is a square number, but not the right one. Check which number to multiply.')]),
        ],
        hint: cube ? 'Cubed means multiply three of the same number together.' : 'Squared means multiply the number by itself.',
        hintVisual: cube ? steps(`${n} × ${n} = ?`, `? × ${n} = ?`) : { kind: 'array', rows: n, cols: n },
        explanation: cube ? `${n}³ = ${times}. ${n} × ${n} = ${n * n}, and ${n * n} × ${n} = ${int(ans)}.` : `${n}² = ${times} = ${ans}.`,
        explanationVisual: cube ? steps(`${n} × ${n} = ${n * n}`, `${n * n} × ${n} = ${int(ans)}`) : { kind: 'array', rows: n, cols: n },
      };
    }
    const range = Array.from({ length: d === 2 ? 40 : 48 }, (_, i) => i + (d === 2 ? 11 : 50));
    const p = r.pick(range.filter(isPrime));
    const others = r.shuffle(range.filter((n) => !isPrime(n) && n % 2 && (d === 2 || n % 5))).slice(0, 2);
    return {
      sign: 'Which is prime?', prompt: 'Which of these numbers is a prime number?', answer: rat(p),
      wrongs: others.map((n) => wrong(n, 'Thought an odd number must be prime', `${n} is odd, but ${known(n)}. A prime has only two factors.`)),
      hint: 'A prime number has only two factors: 1 and itself. Test each number. Is it in the 3, 5 or 7 times table?',
      hintVisual: steps('Is it in the 3 times table?', 'Is it in the 5 times table?', 'Is it in the 7 times table?'),
      explanation: `The only factors of ${p} are 1 and ${p}, so it is prime. ${others.map((n) => `${n} = ${smallFactor(n)} × ${n / smallFactor(n)}`).join(' and ')}.`,
      explanationVisual: steps(...others.map((n) => `${n} = ${smallFactor(n)} × ${n / smallFactor(n)}`), `${p} = 1 × ${p} only`),
    };
  }, (q) => (/prime/.test(q.prompt) ? (v) => v.d === 1 && isPrime(v.n) : fromPrompt(([n]) => (/cubed/.test(q.prompt) ? mul(n, mul(n, n)) : mul(n, n)))(q))),

  choice('y5-fraction-add', 'paths', (r, d) => {
    const [b, k] = r.pick(d === 1 ? [[2, 2], [2, 3], [3, 2], [2, 4], [4, 2], [5, 2]] : d === 2 ? [[3, 3], [3, 4], [4, 2], [4, 3], [5, 2], [5, 3], [6, 2]] : [[2, 4], [3, 2], [4, 2], [5, 2], [3, 3], [6, 2]]);
    const c = b * k, minus = d === 2 && r.bool();
    const x = d === 1 ? 1 : r.int(1, b - 1), y = d === 1 ? r.int(1, k) : r.int(1, c - 1), X = x * k;
    if (rat(y, c).d !== c || rat(x, b).d !== b) return null;
    const top = minus ? X - y : X + y;
    if (top <= 0 || top === c || (d === 3 ? top < c : top > c)) return null;
    const over = (n: number, bottom = c): string => `${n >= bottom ? Math.floor(n / bottom) : ''}${n % bottom ? fr(n % bottom, bottom) : ''}`;
    const op = minus ? '−' : '+', f = fr(x, b), g = fr(y, c);
    const show = (v: Rational): string => (c % v.d === 0 ? over(v.n * (c / v.d)) : mixed(v));
    const same = `Make the bottom numbers match first. Change ${f} into ${b === 2 ? 'an equal fraction' : 'a fraction'} with ${c} on the bottom.`;
    const wrongs: Wrong[] = [
      ...(minus ? [] : [wrong(rat(x + y, b + c), 'Added the numerators and the denominators', 'You added the bottom numbers too. The bottom number shows the size of the parts.', fr(x + y, b + c))]),
      ...(minus ? (x > y ? [wrong(rat(x - y, c), 'Did not convert before subtracting', same)] : []) : [wrong(rat(x + y, c), 'Did not convert before adding', same)]),
      wrong(rat(top + 1, c), 'Numerator slip', 'Close! Check the top numbers once the bottom numbers match.'),
      ...(d === 3 ? [wrong(rat(top - c, c), 'Dropped the whole', 'Is the total more than 1 whole? Check that you kept it.')]
        : top > 1 ? [wrong(rat(top - 1, c), 'Numerator slip', 'Close! Check the top numbers once the bottom numbers match.')] : []),
    ].filter((w) => w.v.n !== w.v.d);
    return {
      sign: asSign(`${f} ${op} ${g}`), prompt: `What is ${f} ${op} ${g}?`, answer: rat(top, c), show, wrongs,
      hint: `Make the bottom numbers the same. Change ${f} so that it has ${c} on the bottom.`, hintVisual: bars([x, b, f], [y, c, g]),
      explanation: `${f} is the same as ${fr(X, c)}. ${fr(X, c)} ${op} ${g} = ${fr(top, c)}.${top > c ? ` ${fr(c, c)} is 1 whole, so the answer is ${over(top)}.` : ''}`,
      explanationVisual: bars([X, c, `${f} = ${fr(X, c)}`], [y, c, g], ...(top < c ? [[top, c, fr(top, c)] as [number, number, string]] : [[c, c, '1 whole'] as [number, number, string], [top - c, c, fr(top - c, c)] as [number, number, string]])),
    };
  }, fromPrompt(([x, y], q) => (q.prompt.includes('−') ? sub(x, y) : add(x, y)))),

  choice('y5-percentages', 'paths', (r, d) => {
    const parts = 'Per cent means out of 100.';
    if (d === 1) {
      const p = r.int(1, 99), v = rat(p, 100), toDecimal = r.bool();
      if (p % 10 === 0 && !toDecimal) return null;
      const f = (n: number, b: number): string => (toDecimal ? dec(rat(n, b)) : fr(n, b));
      return {
        sign: `${p}% = ?`, prompt: `Which ${toDecimal ? 'decimal' : 'fraction'} is equal to ${p}%?`, answer: v, answerLabel: f(p, 100),
        wrongs: [
          ...(toDecimal || p < 10 ? [wrong(rat(p, 10), 'Treated the percentage as tenths', `That is out of 10. ${parts}`, f(p, 10))] : []),
          wrong(rat(p, 1000), 'Treated the percentage as thousandths', `That is out of 1,000. ${parts}`, f(p, 1000)),
          ...(p !== 50 ? [wrong(rat(100 - p, 100), 'Used the rest of the whole', 'That is the part left over. Look at the number before the % sign.', f(100 - p, 100))] : []),
          ...(!toDecimal && p > 1 ? [wrong(rat(1, p), 'Put the percentage on the bottom', `${parts} So what goes on the bottom?`, fr(1, p))] : []),
        ],
        hint: `${parts} ${toDecimal ? 'How many hundredths is that?' : 'What number goes on the bottom?'}`,
        hintVisual: toDecimal ? steps(`${p}% means ${p} out of 100`, 'Ones . tenths hundredths') : steps('% means out of 100'),
        explanation: `${parts} ${p}% is ${p} ${p === 1 ? 'hundredth' : 'hundredths'}, which is ${toDecimal ? dec(v) : fr(p, 100)}.`,
        explanationVisual: { kind: 'barModel', whole: '100%', parts: [{ weight: p, label: `${p}%` }, { weight: 100 - p, label: `${100 - p}%` }] },
      };
    }
    const [n, b] = r.pick(d === 2 ? [[1, 2], [1, 4], [1, 5], [2, 5], [4, 5], [3, 10], [7, 10], [9, 10], [1, 10]] : [[3, 20], [7, 20], [9, 20], [11, 20], [13, 20], [3, 25], [4, 25], [7, 25], [11, 25], [17, 50], [21, 50], [9, 50], [13, 50]]);
    const k = 100 / b, v = rat(n, b), f = fr(n, b), glued = n * (b >= 10 ? 1 : 10) + (b >= 10 ? 0 : b);
    const start = 'Change it so there is 100 on the bottom.';
    return {
      sign: `${f} = ?%`, prompt: `Which percentage is equal to ${f}?`, answer: v, show: pct,
      wrongs: [
        wrong(rat(b, 100), 'Used the denominator as the percentage', `The ${b} tells you how many equal parts there are. ${start}`),
        wrong(rat(glued, 100), b >= 10 ? 'Used the numerator as the percentage' : 'Wrote the digits side by side', `Don't just copy the digits. ${start}`),
        wrong(rat((n - 1) * k, 100), 'Counted one part too few', `Each part is worth the same percentage. Check how many parts you have.`),
        wrong(rat((n + 1) * k, 100), 'Counted one part too many', `Each part is worth the same percentage. Check how many parts you have.`),
        ...(b !== 2 && 2 * n !== b ? [wrong(rat(100 - n * k, 100), 'Found the rest of the whole', 'That is the part left over. Look at the top number.')] : []),
      ].filter((w) => w.v.n < w.v.d),
      hint: `Per cent means out of 100. What do you multiply ${b} by to make 100?`, hintVisual: steps(`${b} × ? = 100`, 'Do the same to the top number'),
      explanation: `${b} × ${k} = 100 and ${n} × ${k} = ${n * k}. So ${f} = ${fr(n * k, 100)} = ${n * k}%.`,
      explanationVisual: b <= 10 ? bars([n, b, `${f} = ${n * k}%`]) : steps(`${f} = ${fr(n * k, 100)}`, `= ${n * k}%`),
    };
  }, fromPrompt(([v]) => v)),
  choice('y5-percentages', 'gate', (r, d) =>
    percentOf(r.pick(d === 1 ? [50, 25, 10] : d === 2 ? [20, 40, 75, 30, 60] : [10, 20, 25, 40, 60, 75, 80]), r.int(2, d === 1 ? 10 : 15) * 20, d === 3), checkPercentOf),

  choice('y5-decimals', 'gate', (r, d) => {
    if (d === 1) { const n = r.int(13, 89); if (n % 10 === 0) return null; const whole = r.int(1, 3); return missingAmount((whole - 1) * 100 + n, whole * 100, 10, 100, dec); }
    if (d === 2) { const need = r.int(31, 95) * 10; const has = need - r.int(112, 268); if (has % 10 === 0) return null; return missingAmount(has, need, 10, 100, dec); }
    const need = r.int(4, 9) * 500; const has = need - r.int(65, 280) * 5; if (has % 10 === 0) return null; return missingAmount(has, need, 100, 1000, dec);
  }, checkMissing),

  bridge('y5-fraction-add', {
    1: { sets: [['{1/4}', '{1/2}', '1'], ['{1/4}', '{1/2}', '{3/4}']], target: [1.25, 3], pieces: [2, 4], tip: '{1/2} is the same as {2/4}.' },
    2: { sets: [['{1/6}', '{1/3}', '{5/6}'], ['{1/3}', '{1/6}', '{2/3}']], target: [1.3, 2.5], pieces: [3, 5], tip: 'Change thirds into sixths.' },
    3: { sets: [['{1/4}', '{3/8}', '{1/2}', '{7/8}'], ['{3/8}', '{1/2}', '{3/4}', '1{1/4}'], ['{1/8}', '{1/2}', '{5/8}', '{3/4}']], target: [1.5, 3], pieces: [3, 4], mustUse: true, tip: 'Change them all into eighths.' },
  }),
  bridge('y5-decimals', {
    1: { sets: [['0.25', '0.5', '1'], ['0.25', '0.5', '0.75'], ['0.5', '0.75', '1.5']], target: [1.5, 3.5], pieces: [2, 4] },
    2: { sets: [['0.35', '0.6', '0.95'], ['0.45', '0.7', '1.15'], ['0.25', '0.4', '0.65', '1.3']], target: [2, 4.5], pieces: [3, 5], tip: 'Line up the decimal points.' },
    3: { sets: [['0.125', '0.25', '0.5', '1.75'], ['0.375', '0.5', '0.75', '1.125'], ['0.45', '0.8', '1.15', '1.6']], target: [2, 5], pieces: [3, 4], mustUse: true, tip: 'Line up the decimal points.' },
  }),
];
