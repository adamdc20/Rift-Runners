import type { Difficulty, Mechanic, Question } from './types';
import { cmp, eq, int } from './rational';
import type { Rng } from './rng';
import { TOPICS } from './topics';
import type { TopicKey } from './topics';
import { rulesTextFor } from './bridge';
import type { BridgeDraft, ChoiceDraft } from './template';

export type Id = { templateId: string; topic: TopicKey; difficulty: Difficulty; seed: number };
/** Turns a draft into a full question: picks two wrong answers and shuffles the options. */
export function assemble(draft: ChoiceDraft | BridgeDraft, mechanic: Mechanic, at: Id, order: Rng): Question | null {
  const [year, topicName, objective] = TOPICS[at.topic];
  const base = {
    id: `${at.templateId}#${at.difficulty}#${at.seed}`, templateId: at.templateId, seed: at.seed, year, topic: at.topic, topicName, objective, difficulty: at.difficulty,
    sign: draft.sign, prompt: draft.prompt, hint: draft.hint, explanation: draft.explanation,
    ...(draft.hintVisual ? { hintVisual: draft.hintVisual } : {}), ...(draft.explanationVisual ? { explanationVisual: draft.explanationVisual } : {}),
  };
  if ('target' in draft) {
    return { ...base, mechanic: 'bridge', target: draft.target, targetLabel: draft.targetLabel, modules: draft.modules, rules: draft.rules, rulesText: rulesTextFor(draft.rules, draft.modules), example: draft.example };
  }
  const show = draft.show ?? ((v) => int(v.n));
  // Keep options inside the number range taught in Years 3 and 4.
  const biggest = year === 3 ? 1000 : year === 4 ? 10000 : Infinity;
  const usable: typeof draft.wrongs = [];
  for (const w of order.shuffle(draft.wrongs)) if (w.v.n > 0 && w.v.n <= biggest * w.v.d && ![draft.answer, ...usable.map((p) => p.v)].some((v) => eq(v, w.v))) usable.push(w);
  // Vary whether the answer is the smallest, middle or largest, so "always pick the middle one" does not work.
  const below = usable.filter((w) => cmp(w.v, draft.answer) < 0), above = usable.filter((w) => cmp(w.v, draft.answer) > 0);
  const lower = Math.min(below.length, Math.max(2 - above.length, order.int(0, 2)));
  const picked = [...below.slice(0, lower), ...above.slice(0, 2 - lower)];
  if (picked.length < 2 || mechanic === 'bridge') return null;
  const options = order.shuffle([
    { label: draft.answerLabel ?? show(draft.answer), value: draft.answer, correct: true },
    ...picked.map((w) => ({ label: w.label ?? show(w.v), value: w.v, correct: false, rationale: w.why, feedback: w.say })),
  ]).map((o, i) => ({ id: 'abc'[i], ...o }));
  return { ...base, mechanic, options, ...(draft.battery ? { battery: draft.battery } : {}) };
}
