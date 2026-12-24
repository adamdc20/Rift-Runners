import type { Rational } from './types';

/** Exact fractions and the ways we write them for children. */
export function gcd(a: number, b: number): number {
  a = Math.abs(a); b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
export const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;

export function rat(n: number, d = 1): Rational {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) throw new Error(`bad rational ${n}/${d}`);
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1;
  return { n: n / g, d: d / g };
}
export const add = (a: Rational, b: Rational): Rational => rat(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Rational, b: Rational): Rational => rat(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Rational, b: Rational): Rational => rat(a.n * b.n, a.d * b.d);
export const div = (a: Rational, b: Rational): Rational => rat(a.n * b.d, a.d * b.n);
export const cmp = (a: Rational, b: Rational): number => a.n * b.d - b.n * a.d;
export const eq = (a: Rational, b: Rational): boolean => cmp(a, b) === 0;
export const num = (a: Rational): number => a.n / a.d;
export const sum = (xs: Rational[]): Rational => xs.reduce(add, rat(0));

/** 12345 -> "12,345" */
export const int = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** Exact decimal text, or null if it would recur or need more than 3 places. */
export function decimalOrNull(r: Rational): string | null {
  if (1000 % r.d !== 0) return null;
  const t = Math.abs(r.n) * (1000 / r.d);
  const frac = String(t % 1000).padStart(3, '0').replace(/0+$/, '');
  return (r.n < 0 ? '−' : '') + int(Math.floor(t / 1000)) + (frac ? `.${frac}` : '');
}
export function dec(r: Rational): string {
  const s = decimalOrNull(r);
  if (s === null) throw new Error(`no short decimal for ${r.n}/${r.d}`);
  return s;
}
/** Fraction token exactly as given, not simplified. */
export const fr = (n: number, d: number): string => `{${n}/${d}}`;
/** Whole, proper fraction or mixed number, simplified: "3", "{3/4}", "1{3/4}". */
export function mixed(r: Rational): string {
  if (r.d === 1) return int(r.n);
  const w = Math.floor(r.n / r.d);
  return (w ? int(w) : '') + fr(r.n - w * r.d, r.d);
}
export const pct = (r: Rational): string => `${dec(mul(r, rat(100)))}%`;
