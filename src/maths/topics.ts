import type { Mechanic, Year } from './types';

/**
 * A limited subset of the England KS2 programmes of study (statutory points, closely paraphrased).
 * Source checked 24 December 2026: www.gov.uk "National curriculum in England: mathematics programmes of study".
 */
export const TOPICS = {
  'y3-times-tables': [3, '3, 4 and 8 times tables', 'Year 3, multiplication and division: recall and use multiplication and division facts for the 3, 4 and 8 multiplication tables; two-digit numbers times one-digit numbers'],
  'y3-division': [3, 'Dividing by 3, 4 and 8', 'Year 3, multiplication and division: recall and use division facts for the 3, 4 and 8 multiplication tables; solve missing number problems'],
  'y3-add-subtract': [3, 'Adding and subtracting', 'Year 3, addition and subtraction: add and subtract a three-digit number and 1s, 10s or 100s mentally; solve missing number problems'],
  'y3-fraction-compare': [3, 'Comparing fractions', 'Year 3, fractions: compare and order unit fractions, and fractions with the same denominators'],
  'y3-fraction-add': [3, 'Adding and subtracting fractions', 'Year 3, fractions: add and subtract fractions with the same denominator within one whole'],
  'y3-fraction-of': [3, 'Fractions of amounts', 'Year 3, fractions: recognise, find and write fractions of a discrete set of objects: unit fractions and non-unit fractions with small denominators'],
  'y3-lengths': [3, 'Adding lengths', 'Year 3, measurement: measure, compare, add and subtract lengths (m/cm/mm)'],

  'y4-times-tables': [4, 'Times tables to 12 × 12', 'Year 4, multiplication and division: recall facts for multiplication tables up to 12 × 12; multiply together 3 numbers; solve problems involving multiplying and adding'],
  'y4-equivalent-fractions': [4, 'Equal fractions', 'Year 4, fractions: recognise and show, using diagrams, families of common equivalent fractions'],
  'y4-decimals': [4, 'Tenths and hundredths', 'Year 4, fractions and decimals: write decimal equivalents of tenths, hundredths, 1/4, 1/2 and 3/4; find the effect of dividing a one- or two-digit number by 10 and 100'],
  'y4-rounding': [4, 'Rounding numbers', 'Year 4, number and place value: round any number to the nearest 10, 100 or 1,000; round decimals with 1 decimal place to the nearest whole number'],
  'y4-units': [4, 'Changing units', 'Year 4, measurement: convert between different units of measure (for example, kilometre to metre; hour to minute)'],
  'y4-add-subtract': [4, 'Working with bigger numbers', 'Year 4, addition and subtraction: add and subtract numbers with up to 4 digits; estimate and use inverse operations to check answers'],
  'y4-fraction-of': [4, 'Fractions of amounts', 'Year 4, fractions: solve problems involving increasingly harder fractions to calculate quantities, including non-unit fractions where the answer is a whole number'],
  'y4-decimal-lengths': [4, 'Adding decimal lengths', 'Year 4, fractions and decimals: solve simple measure problems involving decimals to 2 decimal places'],

  'y5-mental': [5, 'Big number sums', 'Year 5, addition and subtraction: add and subtract numbers mentally with increasingly large numbers'],
  'y5-powers-of-ten': [5, 'Times and divide by 10, 100 and 1,000', 'Year 5, multiplication and division: multiply and divide whole numbers and those involving decimals by 10, 100 and 1,000'],
  'y5-special-numbers': [5, 'Square, cube and prime numbers', 'Year 5, multiplication and division: recognise and use square and cube numbers and their notation; establish whether a number up to 100 is prime'],
  'y5-fraction-add': [5, 'Adding and subtracting fractions', 'Year 5, fractions: add and subtract fractions with the same denominator, and denominators that are multiples of the same number'],
  'y5-percentages': [5, 'Percentages', 'Year 5, fractions, decimals and percentages: write percentages as fractions and decimals; solve problems using percentage and decimal equivalents of 1/2, 1/4, 1/5, 2/5, 4/5 and fractions with a denominator of a multiple of 10 or 25'],
  'y5-decimals': [5, 'Adding and subtracting decimals', 'Year 5, fractions, decimals and percentages: solve problems involving number up to 3 decimal places'],

  'y6-order': [6, 'Order of operations', 'Year 6, four operations: use knowledge of the order of operations to carry out calculations involving the 4 operations'],
  'y6-equivalents': [6, 'Fractions, decimals and percentages', 'Year 6, fractions, decimals and percentages: recall and use equivalences between simple fractions, decimals and percentages; calculate decimal fraction equivalents'],
  'y6-fraction-add': [6, 'Adding and subtracting fractions', 'Year 6, fractions: add and subtract fractions with different denominators and mixed numbers, using the concept of equivalent fractions'],
  'y6-fraction-multiply': [6, 'Multiplying and dividing fractions', 'Year 6, fractions: multiply simple pairs of proper fractions, writing the answer in its simplest form; divide proper fractions by whole numbers'],
  'y6-ratio': [6, 'Ratio', 'Year 6, ratio and proportion: solve problems involving the relative sizes of 2 quantities, and unequal sharing and grouping'],
  'y6-percent-of': [6, 'Percentages of amounts', 'Year 6, ratio and proportion: solve problems involving the calculation of percentages (for example, 15% of 360)'],
  'y6-multi-step': [6, 'Problems with more than one step', 'Year 6, four operations: solve problems involving addition, subtraction, multiplication and division, deciding which operations to use'],
} as const satisfies Record<string, readonly [Year, string, string]>;
export type TopicKey = keyof typeof TOPICS;
export type { Mechanic };
