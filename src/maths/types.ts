/**
 * Contract for the maths engine. Pure data: no DOM, renderer, clock or storage.
 * Text fields may contain the token {n/d}, e.g. "{3/4}", which the UI draws as a stacked fraction.
 */
export type Year = 3 | 4 | 5 | 6;
/** 1 = scaffolded/gentle, 2 = expected, 3 = stretch, all within the chosen year. */
export type Difficulty = 1 | 2 | 3;
export type Mechanic = 'paths' | 'gate' | 'bridge';

/** Exact rational; always normalised, d > 0. Never compare answers as floats or strings. */
export interface Rational { n: number; d: number }

/** Visual scaffolds the UI knows how to draw. */
export type Scaffold =
  /** Jumps along a line. Labels are display strings; values are plain numbers used for positioning only. */
  | { kind: 'numberLine'; min: number; max: number; marks: { at: number; label: string }[]; jumps: { from: number; to: number; label: string }[] }
  /** Dot array for multiplication / division. */
  | { kind: 'array'; rows: number; cols: number; splitAfterCol?: number }
  /** One or more equal-width bars cut into `parts`, `shaded` filled. */
  | { kind: 'fractionBars'; bars: { parts: number; shaded: number; label: string }[] }
  /** Bar model: a whole and its parts (parts drawn in proportion to weight). label '?' marks the unknown. */
  | { kind: 'barModel'; whole: string; parts: { weight: number; label: string }[] }
  /** Ordered worked steps, each a short line. */
  | { kind: 'steps'; lines: string[] };

export interface Option {
  id: string;
  label: string;
  value: Rational;
  correct: boolean;
  /** For wrong options: the misconception this models, e.g. "added instead of multiplied". Internal/adult-facing. */
  rationale?: string;
  /** For wrong options: kind, child-facing, error-specific nudge that does NOT reveal the answer. */
  feedback?: string;
}

interface QuestionBase {
  /** `${templateId}#${difficulty}#${seed}` — regenerates the same question. */
  id: string;
  templateId: string;
  seed: number;
  year: Year;
  /** Stable key used for skill records, e.g. 'y3-times-tables'. */
  topic: string;
  /** Child-friendly topic name, e.g. "3, 4 and 8 times tables". */
  topicName: string;
  /** England KS2 programme-of-study objective, paraphrased closely, with year/strand. */
  objective: string;
  difficulty: Difficulty;
  /** Very short maths shown big on the in-world sign (<= 16 visible characters), e.g. "8 × 4 = ?". */
  sign: string;
  /** One or two short child-friendly sentences giving the full question. Must be unambiguous on its own. */
  prompt: string;
  /** First hint: a strategy; does not state the answer. */
  hint: string;
  hintVisual?: Scaffold;
  /** Worked explanation shown after coaching/correct answer; states the answer. */
  explanation: string;
  explanationVisual?: Scaffold;
}

/** Three options, exactly one correct, no two equal in value, order shuffled by seed. */
export interface ChoiceQuestion extends QuestionBase {
  mechanic: 'paths' | 'gate';
  options: Option[];
  /** Gate only: what the battery shows. answer completes held -> need where `held` is defined. */
  battery?: { need: string; held: string; unit: string; fill: number /* 0..1 held/need */ };
}

export interface BridgeModule { id: string; label: string; value: Rational }
export interface BridgeRules {
  /** Fewest / most pieces allowed in the bridge (inclusive). */
  minPieces: number;
  maxPieces: number;
  /** If set, at least one of this module id must be used. */
  mustUse?: string;
}
export interface BridgeQuestion extends QuestionBase {
  mechanic: 'bridge';
  target: Rational;
  targetLabel: string; // "12 m"
  /** 3 or 4 module sizes, each reusable. */
  modules: BridgeModule[];
  rules: BridgeRules;
  /** Short child-facing statement of every rule, e.g. "Use 2 to 4 pieces. You can use a piece more than once." */
  rulesText: string;
  /** One valid arrangement (module ids) for coaching. */
  example: string[];
}
export type Question = ChoiceQuestion | BridgeQuestion;

export interface BridgeCheck {
  ok: boolean;
  /** Why it failed; first applicable. */
  reason?: 'empty' | 'short' | 'long' | 'tooFew' | 'tooMany' | 'mustUse';
  total: Rational;
  totalLabel: string;
  /** total / target as plain number for drawing only. */
  ratio: number;
  /** Kind child-facing feedback (for ok too), including the running total and the difference as maths. */
  message: string;
}

export interface TopicInfo { topic: string; topicName: string; year: Year; objective: string; mechanics: Mechanic[] }

/*
 * src/maths/index.ts must export:
 *   topicsFor(year: Year, mechanic?: Mechanic): TopicInfo[]
 *   generate(req: { year: Year; mechanic: Mechanic; difficulty: Difficulty; seed: number; topic?: string }): Question
 *     - deterministic; validates its result; on an invalid item tries further derived seeds, then a hand-checked fallback.
 *   validateQuestion(q: Question): string[]            // problems; empty = valid
 *   checkBridge(q: BridgeQuestion, moduleIds: string[], misses = 0): BridgeCheck   // the exact gap is given only when misses > 0
 *   solveBridge(q: BridgeQuestion): string[][]         // every valid multiset arrangement
 *   allTemplates(): { id: string; year: Year; topic: string; mechanic: Mechanic }[]
 */
