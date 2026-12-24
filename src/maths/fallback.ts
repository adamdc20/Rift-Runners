import type { Year } from './types';
import { rat } from './rational';
import { bars, dots, equalParts, steps, wrong } from './template';
import type { BridgeDraft, ChoiceDraft } from './template';
import type { TopicKey } from './topics';
import { dec } from './rational';
import { parseNumber } from './evaluate';

/** One fixed, hand-checked question for each year and mechanic, used only if every generated item is rejected. */
type Fixed<T> = T & { topic: TopicKey };
const span = (target: string, modules: string[], topic: TopicKey, first: string, rest: string[], hint: string): Fixed<BridgeDraft> => {
  const v = (s: string) => parseNumber(s)!, val = (s: string): number => v(s).n / v(s).d;
  const example = [first, ...rest];
  return {
    topic, target: v(target), targetLabel: `${target} m`, modules: modules.map((l, i) => ({ id: `m${i + 1}`, label: `${l} m`, value: v(l) })),
    rules: { minPieces: 2, maxPieces: 4 }, example: example.map((l) => `m${modules.indexOf(l) + 1}`),
    sign: `Build ${target} m`, prompt: `Build a bridge that is exactly ${target} m long. Choose pieces that add up to ${target} m.`, hint,
    hintVisual: { kind: 'barModel', whole: `${target} m`, parts: [{ weight: val(first), label: `${first} m` }, { weight: val(target) - val(first), label: '?' }] },
    explanation: `One way is ${example.join(' + ')} = ${target} m. There are other ways too.`,
    explanationVisual: { kind: 'barModel', whole: `${target} m`, parts: example.map((l) => ({ weight: val(l), label: `${l} m` })) },
  };
};
const longest = 'Try the longest piece first. Then work out how much is still missing.';

export const FALLBACKS: Record<Year, { paths: Fixed<ChoiceDraft>; gate: Fixed<ChoiceDraft>; bridge: Fixed<BridgeDraft> }> = {
  3: {
    paths: {
      topic: 'y3-times-tables', sign: '4 × 6 = ?', prompt: 'What is 4 × 6?', answer: rat(24),
      wrongs: [wrong(10, 'Added instead of multiplied', 'It looks like you added. × means equal groups: 4 groups of 6.'), wrong(28, 'Next multiple of 4', 'Check the size of each group. Each group has 6.')],
      hint: 'To multiply by 4, double 6. Then double again.', hintVisual: dots(4, 6),
      explanation: 'Double 6 is 12. Double 12 is 24. So 4 × 6 = 24.', explanationVisual: equalParts(4, '24', '6'),
    },
    gate: {
      topic: 'y3-add-subtract', sign: '27 + ? = 40', prompt: 'The robot needs 40 units of energy. It has 27 units. How many more units does it need?', answer: rat(13),
      battery: { need: '40', held: '27', unit: 'units', fill: 27 / 40 },
      wrongs: [wrong(23, 'Counted one ten too many', 'Close! Add your answer to 27 to check it. Does it make 40?'), wrong(67, 'Added the two amounts', 'You added the two amounts. The robot already has 27. Find what is missing.')],
      hint: 'Start at 27. Jump to 30, then keep jumping until you reach 40.',
      explanation: 'From 27 to 30 is 3. From 30 to 40 is 10. 3 + 10 = 13. So 27 + 13 = 40.',
    },
    bridge: span('12', ['2', '4', '6'], 'y3-lengths', '6', ['4', '2'], longest),
  },
  4: {
    paths: {
      topic: 'y4-times-tables', sign: '7 × 8 = ?', prompt: 'What is 7 × 8?', answer: rat(56),
      wrongs: [wrong(54, 'Mixed up with 6 × 9', 'Close! Think of 7 equal groups of 8.'), wrong(15, 'Added instead of multiplied', 'It looks like you added. × means equal groups: 7 groups of 8.')],
      hint: 'Split 8 into 5 and 3. Multiply each part by 7, then add.', hintVisual: dots(7, 8),
      explanation: '7 × 5 = 35 and 7 × 3 = 21. 35 + 21 = 56. So 7 × 8 = 56.', explanationVisual: equalParts(7, '56', '8'),
    },
    gate: {
      topic: 'y4-add-subtract', sign: '340 + ? = 500', prompt: 'The robot needs 500 units of energy. It has 340 units. How many more units does it need?', answer: rat(160),
      battery: { need: '500', held: '340', unit: 'units', fill: 0.68 },
      wrongs: [wrong(260, 'Counted one hundred too many', 'Close! Add your answer to 340 to check it. Does it make 500?'), wrong(840, 'Added the two amounts', 'You added the two amounts. The robot already has 340. Find what is missing.')],
      hint: 'Start at 340. Jump to 400, then keep jumping until you reach 500.',
      explanation: 'From 340 to 400 is 60. From 400 to 500 is 100. 60 + 100 = 160. So 340 + 160 = 500.',
    },
    bridge: span('3', ['0.5', '1', '1.5'], 'y4-decimal-lengths', '1.5', ['1', '0.5'], longest),
  },
  5: {
    paths: {
      topic: 'y5-percentages', sign: '{2/5} = ?%', prompt: 'Which percentage is equal to {2/5}?', answer: rat(2, 5), answerLabel: '40%',
      wrongs: [wrong(rat(25, 100), 'Wrote the digits side by side', 'Don\'t just copy the digits. Change it so there is 100 on the bottom.', '25%'), wrong(rat(60, 100), 'Found the rest of the whole', 'That is the part left over. Look at the top number.', '60%')],
      hint: 'Per cent means out of 100. What do you multiply 5 by to make 100?', hintVisual: steps('5 × ? = 100', 'Do the same to the top number'),
      explanation: '5 × 20 = 100 and 2 × 20 = 40. So {2/5} = {40/100} = 40%.', explanationVisual: bars([2, 5, '{2/5} = 40%']),
    },
    gate: {
      topic: 'y5-decimals', sign: '3.6 + ? = 5', prompt: 'The robot needs 5 units of energy. It has 3.6 units. How many more units does it need?', answer: rat(14, 10), show: dec,
      battery: { need: '5', held: '3.6', unit: 'units', fill: 0.72 },
      wrongs: [wrong(rat(24, 10), 'Counted one whole too many', 'Close! Add your answer to 3.6 to check it. Does it make 5?'), wrong(rat(86, 10), 'Added the two amounts', 'You added the two amounts. The robot already has 3.6. Find what is missing.')],
      hint: 'Start at 3.6. Jump to 4, then keep jumping until you reach 5.',
      explanation: 'From 3.6 to 4 is 0.4. From 4 to 5 is 1. 0.4 + 1 = 1.4. So 3.6 + 1.4 = 5.',
    },
    bridge: span('2', ['{1/4}', '{1/2}', '{3/4}'], 'y5-fraction-add', '{3/4}', ['{3/4}', '{1/2}'], `${longest} {1/2} is the same as {2/4}.`),
  },
  6: {
    paths: {
      topic: 'y6-order', sign: '3 + 4 × 5 = ?', prompt: 'What is 3 + 4 × 5?', answer: rat(23),
      wrongs: [wrong(35, 'Worked from left to right', 'Don\'t just work from left to right. Which part comes first?'), wrong(12, 'Added every number', 'Check each sign. One of them is ×.')],
      hint: 'Do multiplying and dividing before adding and taking away.', hintVisual: steps('1. × and ÷', '2. + and −'),
      explanation: '4 × 5 = 20. Then 3 + 20 = 23.', explanationVisual: steps('4 × 5 = 20', '3 + 20 = 23'),
    },
    gate: {
      topic: 'y6-percent-of', sign: '15% of 360 = ?', prompt: 'A full battery holds 360 units. The robot needs 15% of a full battery. How many units is that?', answer: rat(54),
      wrongs: [wrong(24, 'Divided by the percentage', '15% does not mean divide by 15. Try finding 10% first.'), wrong(345, 'Took the percentage away as if it were units', '15% is not 15 units. It means 15 parts out of every 100.')],
      hint: 'Find 10% first. Halve it to get 5%. Then put them together.',
      explanation: '10% is 36 and 5% is 18. 36 + 18 = 54.', explanationVisual: steps('10% of 360 = 36', '5% of 360 = 18', '36 + 18 = 54'),
    },
    bridge: span('1{1/2}', ['{1/6}', '{1/3}', '{1/2}'], 'y6-fraction-add', '{1/2}', ['{1/2}', '{1/3}', '{1/6}'], `${longest} Change them all into sixths.`),
  },
};
