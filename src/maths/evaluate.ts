import type { Rational } from './types';
import { add, div, eq, mul, rat, sub } from './rational';

/**
 * Reads maths back out of the text a child sees. Validation uses this rather than the
 * template's own variables, so a wrong sign or prompt is caught, not just a wrong sum.
 */
const NUMBER = /(?:(\d+)?\{(\d+)\/(\d+)\}|(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?)(%?)/;

export function parseNumber(text: string): Rational | null {
  const m = new RegExp(`^${NUMBER.source}$`).exec(text);
  if (!m) return null;
  let v: Rational;
  if (m[2]) {
    if (Number(m[3]) === 0) return null;
    v = add(rat(Number(m[1] ?? 0)), rat(Number(m[2]), Number(m[3])));
  } else {
    const places = m[5]?.length ?? 0;
    v = rat(Number(m[4].replace(/,/g, '') + (m[5] ?? '')), 10 ** places);
  }
  return m[6] ? div(v, rat(100)) : v;
}
/** Every number written in the text, in order, with its exact wording. */
export function numberTokens(text: string): { text: string; value: Rational }[] {
  return [...text.matchAll(new RegExp(NUMBER.source, 'g'))]
    .map((m) => ({ text: m[0], value: parseNumber(m[0]) }))
    .filter((t): t is { text: string; value: Rational } => t.value !== null);
}
export const numbersIn = (text: string): Rational[] => numberTokens(text).map((t) => t.value);

/** Counts a stacked fraction as "n/d", the widest way it could be shown. */
export const visibleLength = (text: string): number => [...text.replace(/[{}]/g, '')].length;

type Tok = Rational | string;
function tokenise(text: string): Tok[] | null {
  const out: Tok[] = [];
  let rest = text.trim();
  while (rest) {
    const m = new RegExp(`^(?:${NUMBER.source}|of\\b|[+−×÷:()²³])`).exec(rest);
    if (!m) return null;
    out.push(parseNumber(m[0]) ?? m[0]);
    rest = rest.slice(m[0].length).trimStart();
  }
  return out;
}
/** Usual order of operations. Null if the text is not a plain calculation. */
export function evaluate(text: string): Rational | null {
  const toks = tokenise(text);
  if (!toks || !toks.length) return null;
  let i = 0;
  const factor = (): Rational => {
    const t = toks[i++];
    let v: Rational;
    if (t === '(') { v = expr(); if (toks[i++] !== ')') throw new Error('bracket'); }
    else if (typeof t === 'object') v = t;
    else throw new Error('number expected');
    if (toks[i] === '²') { i++; return mul(v, v); }
    if (toks[i] === '³') { i++; return mul(v, mul(v, v)); }
    return v;
  };
  const term = (): Rational => {
    let v = factor();
    for (;;) {
      const op = toks[i];
      if (op === '×' || op === 'of') { i++; v = mul(v, factor()); }
      else if (op === '÷' || op === ':') { i++; v = div(v, factor()); }
      else return v;
    }
  };
  const expr = (): Rational => {
    let v = term();
    for (;;) {
      if (toks[i] === '+') { i++; v = add(v, term()); }
      else if (toks[i] === '−') { i++; v = sub(v, term()); }
      else return v;
    }
  };
  try { const v = expr(); return i === toks.length ? v : null; } catch { return null; }
}
/** Does putting this answer in place of "?" make the sign true? Null if the sign is words, not a calculation. */
export function signHolds(sign: string, answer: string, value: Rational): boolean | null {
  if (!sign.includes('=')) {
    const v = evaluate(sign);
    return v && !/^\s*\S+\s*$/.test(sign) ? eq(v, value) : null;
  }
  const sides = sign.split('=');
  if (sides.length !== 2 || sign.split('?').length !== 2) return null;
  const [l, r] = sides.map((s) => evaluate(s.replace(/\?%?/, answer)));
  return l && r ? eq(l, r) : null;
}
