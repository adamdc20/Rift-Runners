import type { Difficulty, Mechanic, Question, TopicInfo, Year } from './types';
import { makeRng } from './rng';
import { TOPICS } from './topics';
import type { TopicKey } from './topics';
import { assemble } from './assemble';
import type { Id } from './assemble';
import type { Template } from './template';
import { year3 } from './year3';
import { year4 } from './year4';
import { year5 } from './year5';
import { year6 } from './year6';
import { checkBridge, solveBridge } from './bridge';
import { validate } from './validate';
import { FALLBACKS } from './fallback';

export type * from './types';
export { checkBridge, solveBridge };

const TEMPLATES: Template[] = [...year3, ...year4, ...year5, ...year6];
const MECHANICS: Mechanic[] = ['paths', 'gate', 'bridge'];
const TRIES = 400;

export interface GenerateRequest {
  year: Year; mechanic: Mechanic; difficulty: Difficulty; seed: number;
  /** A topic that does not offer this mechanic is ignored and one is chosen from the seed. */
  topic?: string;
}

export const allTemplates = (): { id: string; year: Year; topic: string; mechanic: Mechanic }[] =>
  TEMPLATES.map(({ id, year, topic, mechanic }) => ({ id, year, topic, mechanic }));

export function topicsFor(year: Year, mechanic?: Mechanic): TopicInfo[] {
  return (Object.keys(TOPICS) as TopicKey[]).filter((k) => TOPICS[k][0] === year).map((topic) => ({
    topic, year, topicName: TOPICS[topic][1], objective: TOPICS[topic][2],
    mechanics: MECHANICS.filter((m) => TEMPLATES.some((t) => t.topic === topic && t.mechanic === m)),
  })).filter((t) => !mechanic || t.mechanics.includes(mechanic));
}

export const validateQuestion = (q: Question): string[] => validate(q, TEMPLATES);

/** Same as generate, with the template list passed in so tests can force failures. */
export function generateFrom(templates: Template[], req: GenerateRequest): Question {
  const { year, mechanic, difficulty } = req;
  const seed = Number.isFinite(req.seed) ? Math.trunc(req.seed) >>> 0 : 0;
  const offered = templates.filter((t) => t.year === year && t.mechanic === mechanic);
  const wanted = offered.filter((t) => t.topic === req.topic);
  const pool = wanted.length ? wanted : offered;
  if (pool.length) {
    const t = makeRng(`choose:${year}:${mechanic}:${seed}`).pick(pool);
    const at: Id = { templateId: t.id, topic: t.topic, difficulty, seed };
    for (let i = 0; i < TRIES; i++) {
      const r = makeRng(`${t.id}:${difficulty}:${seed}:${i}`);
      try {
        const draft = t.build(r, difficulty);
        const q = draft && assemble(draft, mechanic, at, r);
        if (q && validate(q, templates).length === 0) return q;
      } catch { /* An unsuitable set of numbers: try the next derived seed. */ }
    }
  }
  const { topic, ...draft } = FALLBACKS[year][mechanic];
  return assemble(draft, mechanic, { templateId: `fallback.y${year}.${mechanic}`, topic, difficulty, seed }, makeRng(`fallback:${seed}`))!;
}
export const generate = (req: GenerateRequest): Question => generateFrom(TEMPLATES, req);
/** For tests and content review only. */
export const templatesForTesting = (): Template[] => TEMPLATES;
