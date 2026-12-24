import type { BridgeQuestion, ChoiceQuestion, Question, Rational, Scaffold } from './types';
import { cmp, eq, gcd, num, rat, sum } from './rational';
import { evaluate, numberTokens, numbersIn, parseNumber, signHolds, visibleLength } from './evaluate';
import { rulesTextFor, solveBridge } from './bridge';
import { TOPICS } from './topics';
import type { ChoiceTemplate, Template } from './template';

const normal = (r: Rational): boolean => Number.isSafeInteger(r.n) && Number.isSafeInteger(r.d) && r.d > 0 && gcd(r.n, r.d) === 1;
export function visualText(s?: Scaffold): string[] {
  if (!s) return [];
  switch (s.kind) {
    case 'numberLine': return [...s.marks, ...s.jumps].map((x) => x.label);
    case 'fractionBars': return s.bars.map((b) => b.label);
    case 'barModel': return [s.whole, ...s.parts.map((p) => p.label)];
    case 'steps': return s.lines;
    case 'array': return [];
  }
}
/**
 * True if the text gives the answer away. A number the child can already see in the question
 * (e.g. the 3/4 in "which decimal equals 3/4?") only counts if it is written just like the answer.
 */
export function leaks(q: ChoiceQuestion, text: string): boolean {
  const best = q.options.find((o) => o.correct);
  if (!best) return false;
  const seen = numbersIn(`${q.prompt} ${q.sign}`).some((v) => eq(v, best.value));
  return numberTokens(text).some((t) => t.text === best.label || (!seen && eq(t.value, best.value)));
}
function checkVisual(s: Scaffold | undefined, name: string): string[] {
  if (!s) return [];
  const bad: string[] = [];
  const no = (ok: boolean, why: string): void => { if (!ok) bad.push(`${name}: ${why}`); };
  if (s.kind === 'numberLine') {
    no(s.max > s.min, 'empty range');
    const inside = (x: number): boolean => x >= s.min - 1e-9 && x <= s.max + 1e-9;
    no([...s.marks.map((m) => m.at), ...s.jumps.flatMap((j) => [j.from, j.to])].every(inside), 'outside range');
    for (const m of s.marks) { const v = parseNumber(m.label); no(!v || Math.abs(num(v) - m.at) < 1e-9, `mark ${m.label} misplaced`); }
    for (const j of s.jumps) { const v = parseNumber(j.label.replace(/^[+−]/, '')); no(!v || Math.abs(num(v) - Math.abs(j.to - j.from)) < 1e-9, `jump ${j.label} wrong size`); }
  } else if (s.kind === 'fractionBars') {
    for (const b of s.bars) {
      no(b.parts > 0 && b.shaded >= 0 && b.shaded <= b.parts, 'impossible bar');
      const v = evaluate(b.label);
      no(!v || eq(v, rat(b.shaded, b.parts)), `bar label ${b.label} does not match`);
    }
  } else if (s.kind === 'barModel') {
    no(s.parts.length > 0 && s.parts.every((p) => p.weight > 0), 'bad weights');
    const read = (t: string): Rational | null => parseNumber(t.replace(/ m$/, '').replace(/ \(100%\)$/, ''));
    const whole = read(s.whole), parts = s.parts.map((p) => read(p.label));
    if (whole && parts.every((p) => p)) {
      no(eq(sum(parts as Rational[]), whole), 'parts do not make the whole');
      const total = s.parts.reduce((t, p) => t + p.weight, 0);
      no(s.parts.every((p, i) => Math.abs(p.weight / total - num(parts[i]!) / num(whole)) < 1e-9), 'parts drawn out of proportion');
    }
  } else if (s.kind === 'array') no(s.rows > 0 && s.cols > 0 && s.rows * s.cols <= 150, 'bad array');
  else {
    no(s.lines.length > 0, 'no steps');
    for (const l of s.lines) {
      if (l.includes('?') || l.split('=').length !== 2) continue;
      const [a, b] = l.replace(/^[^:=]*: /, '').split('=').map(evaluate);
      no(!a || !b || eq(a, b), `step "${l}" is false`);
    }
  }
  return bad;
}

function checkChoice(q: ChoiceQuestion, t?: ChoiceTemplate): string[] {
  const bad: string[] = [];
  const no = (ok: boolean, why: string): void => { if (!ok) bad.push(why); };
  const os = q.options;
  no(os.length === 3, 'needs three options');
  no(new Set(os.map((o) => o.id)).size === os.length, 'repeated option id');
  no(new Set(os.map((o) => o.label)).size === os.length, 'repeated option label');
  no(os.every((a, i) => os.every((b, j) => i === j || !eq(a.value, b.value))), 'equal-valued options');
  no(os.every((o) => normal(o.value) && o.value.n > 0), 'option not a positive normalised value');
  no(os.every((o) => { const v = parseNumber(o.label); return !!v && eq(v, o.value); }), 'option label does not match its value');
  const right = os.filter((o) => o.correct);
  no(right.length === 1, 'needs exactly one correct option');
  if (bad.length) return bad;
  const ans = right[0];
  no(os.every((o) => cmp(o.value, rat(ans.value.n, ans.value.d * 200)) > 0 && cmp(o.value, rat(ans.value.n * 200, ans.value.d)) < 0), 'implausible option');

  // Two separate routes to the answer: the sign as a calculation, and the words of the prompt.
  const bySign = os.map((o) => signHolds(q.sign, o.label, o.value));
  no(bySign.every((h, i) => h === null || h === os[i].correct), 'sign disagrees with marked answer');
  if (t) { const ok = t.check(q); no(os.every((o) => ok(o.value) === o.correct), 'prompt disagrees with marked answer'); }
  else no(bySign.every((h) => h !== null), 'no independent check for this item');

  for (const o of os) if (!o.correct) {
    no(!!o.rationale && !!o.feedback, `option ${o.label} lacks feedback`);
    no(!leaks(q, o.feedback ?? ''), `feedback for ${o.label} reveals the answer`);
  }
  no(!leaks(q, q.hint), 'hint reveals the answer');
  no(!visualText(q.hintVisual).some((x) => leaks(q, x)), 'hint picture reveals the answer');
  no(numberTokens(q.explanation).some((x) => eq(x.value, ans.value)), 'explanation does not state the answer');
  if (q.battery) {
    const [need, held] = [parseNumber(q.battery.need), parseNumber(q.battery.held)];
    no(q.mechanic === 'gate' && !!need && !!held && eq(sum([held, ans.value]), need), 'battery does not add up');
    if (need && held) no(Math.abs(q.battery.fill - num(held) / num(need)) < 1e-9, 'battery fill wrong');
  }
  return bad;
}

function checkBridgeItem(q: BridgeQuestion): string[] {
  const bad: string[] = [];
  const no = (ok: boolean, why: string): void => { if (!ok) bad.push(why); };
  const { minPieces: lo, maxPieces: hi, mustUse } = q.rules, ms = q.modules;
  no(normal(q.target) && q.target.n > 0, 'bad target');
  no(ms.length === 3 || ms.length === 4, 'needs 3 or 4 modules');
  no(new Set(ms.map((m) => m.id)).size === ms.length, 'repeated module id');
  no(ms.every((a, i) => ms.every((b, j) => i === j || !eq(a.value, b.value))), 'equal-length modules');
  no(ms.every((m) => normal(m.value) && m.value.n > 0 && cmp(m.value, q.target) < 0), 'module must be shorter than the bridge');
  const read = (l: string): Rational | null => (l.endsWith(' m') ? parseNumber(l.slice(0, -2)) : null);
  const same = (l: string, v: Rational): boolean => { const x = read(l); return !!x && eq(x, v); };
  no(same(q.targetLabel, q.target) && ms.every((m) => same(m.label, m.value)), 'label does not match its length');
  no(q.prompt.includes(q.targetLabel) && q.sign.includes(q.targetLabel), 'target not stated');
  no(Number.isInteger(lo) && Number.isInteger(hi) && lo >= 2 && hi >= lo && hi <= 6, 'bad piece limits');
  no(!mustUse || ms.some((m) => m.id === mustUse), 'unknown required piece');
  no(q.rulesText === rulesTextFor(q.rules, ms), 'rules text does not match the rules');
  if (bad.length) return bad;
  const key = (a: string[]): string => [...a].sort().join();
  const all = solveBridge(q).map(key);
  no(all.length > 0, 'no valid arrangement');
  no(all.includes(key(q.example)), 'example is not a valid arrangement');
  return bad;
}

export function validate(q: Question, templates: Template[]): string[] {
  try {
    const bad: string[] = [];
    const no = (ok: boolean, why: string): void => { if (!ok) bad.push(why); };
    const topic = (TOPICS as Record<string, readonly [number, string, string]>)[q.topic];
    no(!!topic && topic[0] === q.year && topic[1] === q.topicName && !!q.objective, 'unknown topic for this year');
    no([1, 2, 3].includes(q.difficulty), 'bad difficulty');
    const texts = [q.sign, q.prompt, q.hint, q.explanation, ...visualText(q.hintVisual), ...visualText(q.explanationVisual),
      ...(q.mechanic === 'bridge' ? [q.rulesText] : q.options.flatMap((o) => [o.label, ...(o.correct ? [] : [o.feedback ?? ''])]))];
    no(texts.every((x) => x.trim().length > 0), 'empty text');
    no(!texts.some((x) => /undefined|NaN|null|Infinity|[*\/]\s*\d|\d\s*[-x*]\s*\d|  /.test(x.replace(/\{\d+\/[1-9]\d*\}/g, 'F'))), 'badly written maths');
    no(visibleLength(q.sign) <= 16, 'sign too long');
    no(visibleLength(q.prompt) <= 170 && visibleLength(q.hint) <= 170 && visibleLength(q.explanation) <= 230, 'text too long');
    bad.push(...checkVisual(q.hintVisual, 'hint picture'), ...checkVisual(q.explanationVisual, 'explanation picture'));
    if (q.mechanic === 'bridge') bad.push(...checkBridgeItem(q));
    else {
      const t = templates.find((x): x is ChoiceTemplate => x.id === q.templateId && x.mechanic !== 'bridge');
      bad.push(...checkChoice(q, t));
    }
    return bad;
  } catch (e) { return [`could not be checked: ${String(e)}`]; }
}
