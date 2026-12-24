import type { BridgeCheck, BridgeModule, BridgeQuestion, BridgeRules, Difficulty, Rational, Year } from './types';
import { cmp, dec, decimalOrNull, mixed, num, sub, sum } from './rational';
import { parseNumber } from './evaluate';
import type { BridgeTemplate } from './template';
import type { TopicKey } from './topics';

/** Bridge building: lengths made from reusable pieces. Every arrangement that fits the rules is right. */
interface Level {
  sets: string[][];
  /** Inclusive range for the bridge length. */
  target: [number, number];
  pieces: [number, number]; mustUse?: boolean;
  /** Extra wording for the hint, e.g. how to line up fractions. */
  tip?: string;
}
type Solvable = Pick<BridgeQuestion, 'target' | 'modules' | 'rules'>;

export function solveBridge(q: Solvable): string[][] {
  const out: string[][] = [];
  const walk = (i: number, left: Rational, used: string[]): void => {
    if (left.n === 0) {
      if (used.length >= q.rules.minPieces && (!q.rules.mustUse || used.includes(q.rules.mustUse))) out.push(used);
      return;
    }
    if (i === q.modules.length || left.n < 0 || used.length === q.rules.maxPieces) return;
    walk(i, sub(left, q.modules[i].value), [...used, q.modules[i].id]);
    walk(i + 1, left, used);
  };
  walk(0, q.target, []);
  return out;
}

export function rulesTextFor(rules: BridgeRules, modules: BridgeModule[]): string {
  const n = rules.minPieces === rules.maxPieces ? `exactly ${rules.minPieces}` : `${rules.minPieces} ${rules.maxPieces === rules.minPieces + 1 ? 'or' : 'to'} ${rules.maxPieces}`;
  const must = modules.find((m) => m.id === rules.mustUse);
  return `Use ${n} pieces.${must ? ` Use at least one ${must.label} piece.` : ''} You can use a piece more than once.`;
}

/** Whole metres and decimals stay decimal; an all-fraction puzzle uses fractions. */
function lengthText(q: Pick<BridgeQuestion, 'modules'>, v: Rational): string {
  const labels = q.modules.map((m) => m.label);
  const fractions = labels.some((l) => l.includes('{')) && !labels.some((l) => l.includes('.'));
  return `${fractions || decimalOrNull(v) === null ? mixed(v) : dec(v)} m`;
}
const article = (length: string): string => (/^(8|11(?!\d)|18(?!\d))/.test(length) ? 'an' : 'a');
const bare = (label: string): string => label.replace(/ m$/, '');

/** `misses` is how many tries came before this one. The first miss asks for the gap; later ones give it. */
export function checkBridge(q: BridgeQuestion, moduleIds: string[], misses = 0): BridgeCheck {
  const used = moduleIds.map((id) => q.modules.find((m) => m.id === id)).filter((m): m is BridgeModule => !!m);
  const total = sum(used.map((m) => m.value));
  const totalLabel = lengthText(q, total);
  const { minPieces, maxPieces, mustUse } = q.rules;
  const done = (reason: BridgeCheck['reason'], message: string): BridgeCheck =>
    ({ ok: !reason, ...(reason ? { reason } : {}), total, totalLabel, ratio: num(total) / num(q.target), message });
  if (!used.length) return done('empty', `Choose a piece to start. The bridge needs to be ${q.targetLabel} long.`);
  const adds = used.length > 1 ? `${used.map((m) => bare(m.label)).join(' + ')} = ${totalLabel}.` : `Your bridge is ${totalLabel} long.`;
  const by = lengthText(q, cmp(total, q.target) < 0 ? sub(q.target, total) : sub(total, q.target));
  if (cmp(total, q.target) < 0) {
    const gap = misses > 0 ? `It needs ${by} more to reach ${q.targetLabel}.` : `The bridge needs to be ${q.targetLabel}. How much more do you need?`;
    return done('short', `${adds} ${gap}${used.length >= maxPieces ? ` ${maxPieces} pieces is the most you can use, so swap one for a longer piece.` : ''}`);
  }
  if (cmp(total, q.target) > 0) {
    const gap = misses > 0 ? `That is ${by} too long.` : `The bridge needs to be ${q.targetLabel}. How much too long is yours?`;
    return done('long', `${adds} ${gap} Take a piece away or swap one for a shorter piece.`);
  }
  if (used.length < minPieces) return done('tooFew', `${adds} The length is right! Now use at least ${minPieces} pieces. Swap a long piece for shorter ones.`);
  if (used.length > maxPieces) return done('tooMany', `${adds} The length is right! Now use no more than ${maxPieces} pieces. Swap short pieces for a longer one.`);
  if (mustUse && !used.some((m) => m.id === mustUse)) {
    return done('mustUse', `${adds} The length is right! Now make it with at least one ${q.modules.find((m) => m.id === mustUse)?.label} piece.`);
  }
  return done(undefined, `${adds} That fits perfectly!`);
}

export function bridge(topic: TopicKey, levels: Record<Difficulty, Level>, id = `${topic}.bridge`): BridgeTemplate {
  return {
    id, topic, year: Number(topic[1]) as Year, mechanic: 'bridge',
    build(r, d) {
      const L = levels[d];
      const labels = r.pick(L.sets);
      const modules = labels.map((l, i) => ({ id: `m${i + 1}`, label: `${l} m`, value: parseNumber(l)! }));
      const rules: BridgeRules = { minPieces: L.pieces[0], maxPieces: L.pieces[1], ...(L.mustUse ? { mustUse: r.pick(modules).id } : {}) };
      // Lay some pieces down first, so the length can always be made.
      const laid = Array.from({ length: r.int(...L.pieces) }, (_, i) => (i === 0 && rules.mustUse ? modules.find((m) => m.id === rules.mustUse)! : r.pick(modules)));
      const target = sum(laid.map((m) => m.value));
      if (num(target) < L.target[0] || num(target) > L.target[1]) return null;
      const base = { target, modules, rules };
      const all = solveBridge(base);
      // At least two ways, so there is a real choice to make.
      if (all.length < 2 || modules.some((m) => cmp(m.value, target) >= 0)) return null;
      const text = (v: Rational): string => lengthText(base, v);
      const value = (m: string): Rational => modules.find((x) => x.id === m)!.value;
      const label = (m: string): string => bare(modules.find((x) => x.id === m)!.label);
      // Longest first, matching the hint.
      const example = [...r.pick(all)].sort((a, b) => cmp(value(b), value(a)));
      const start = rules.mustUse ?? example[0];
      const left = sub(target, value(start));
      const targetLabel = text(target);
      const must = rules.mustUse ? `Put in the ${label(start)} m piece first.` : `Try ${article(label(start))} ${label(start)} m piece first.`;
      return {
        ...base, targetLabel, example,
        sign: `Build ${targetLabel}`,
        prompt: `Build a bridge that is exactly ${targetLabel} long. Choose pieces that add up to ${targetLabel}.`,
        hint: `${must} Then work out how much is still missing.${L.tip ? ` ${L.tip}` : ''}`,
        hintVisual: { kind: 'barModel', whole: targetLabel, parts: [{ weight: num(value(start)), label: `${label(start)} m` }, { weight: num(left), label: '?' }] },
        explanation: `One way is ${example.map(label).join(' + ')} = ${targetLabel}. There are other ways too.`,
        explanationVisual: { kind: 'barModel', whole: targetLabel, parts: example.map((m) => ({ weight: num(value(m)), label: `${label(m)} m` })) },
      };
    },
  };
}
