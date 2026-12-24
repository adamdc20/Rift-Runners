/**
 * Local progress: adaptation, rewards and the save format.
 * Everything here is pure. Storage lives in src/platform. No personal details, times or movement data.
 */
import type { Difficulty, TopicInfo, Year } from '../maths/types';
import type {
  Confidence, MissionReward, MissionSnapshot, Outcome, OutfitId, QuestionResult, SaveData, Settings, SkillRecord,
} from './types';

export type * from './types';

/** Raise when level or question content changes in a way that makes saved `asked` entries wrong. */
export const CONTENT_VERSION = 1;

const WINDOW = 5;
const STRONG = 4; // 4-5 independent of 5
const WEAK = 2; //   0-2 independent of 5
const REVISIT_CLEAR = 2;
/**
 * New topics start at 2, "expected" for the chosen year. A change needs five answers on one topic,
 * which can span several missions, so starting at 1 would leave most children under-challenged for a
 * long time. Hints and worked examples support anyone who finds it hard, and `gentle` starts at 1.
 */
const START_LEVEL: Difficulty = 2;

const XP_PER_LEVEL = 100;
const XP_MISSION = 50;
// Thinking first must clearly beat guessing: a wrong guess is worth less than asking for nothing and working it out.
const XP_OUTCOME: Record<Outcome, number> = { independent: 10, hinted: 5, coached: 2 };
const XP_REVISIT = 5;

// Bounds shared by the updaters and parseSave, so a save we write always reads back unchanged.
const MAX_COUNT = 1_000_000;
const MAX_ID = 64;
const MAX_NAME = 80;
const MAX_SKILLS = 100;
const MAX_RESULTS = 60;
const MAX_CRYSTALS = 500;
const MAX_AWARDED = 20;
const MAX_STRONG = 10;
const ENCOUNTERS = 5;

export const OUTFITS: { id: OutfitId; name: string; unlockLevel: number }[] = [
  { id: 'explorer', name: 'Explorer', unlockLevel: 1 },
  { id: 'skyScout', name: 'Sky Scout', unlockLevel: 2 },
  { id: 'riftRanger', name: 'Rift Ranger', unlockLevel: 5 },
];

export function defaultSave(): SaveData {
  return {
    version: 1,
    settings: {
      year: 3, challenge: 'auto', assist: false, autoJump: false,
      reducedMotion: false, sound: true, leftHanded: false, quality: 'auto',
    },
    xp: 0,
    outfit: 'explorer',
    missionsCompleted: 0,
    bestCrystals: 0,
    skills: {},
    mission: null,
    awarded: [],
    seenIntro: false,
  };
}

// ---------------------------------------------------------------- validation

type Obj = Record<string, unknown>;
const YEARS: readonly Year[] = [3, 4, 5, 6];
const LEVELS: readonly Difficulty[] = [1, 2, 3];
const OUTCOMES: readonly Outcome[] = ['independent', 'hinted', 'coached'];

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T>(v: unknown, allowed: readonly T[]): v is T => (allowed as readonly unknown[]).includes(v);
const pick = <T>(v: unknown, allowed: readonly T[], fallback: T): T => (oneOf(v, allowed) ? v : fallback);
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
/** Whole number from 0 to MAX_COUNT; anything that is not a finite number becomes 0. */
const count = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(MAX_COUNT, Math.max(0, Math.floor(v))) : 0;
const isIndex = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
const isId = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= MAX_ID &&
  v !== '__proto__' && v !== 'constructor' && v !== 'prototype';
const own = <T>(o: Record<string, T>, k: string): T | undefined =>
  Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;

function parseSettings(v: unknown): Settings {
  const d = defaultSave().settings;
  if (!isObj(v)) return d;
  return {
    year: pick(v.year, YEARS, d.year),
    challenge: pick(v.challenge, ['gentle', 'auto', 'stretch'] as const, d.challenge),
    assist: bool(v.assist, d.assist),
    autoJump: bool(v.autoJump, d.autoJump),
    reducedMotion: bool(v.reducedMotion, d.reducedMotion),
    sound: bool(v.sound, d.sound),
    leftHanded: bool(v.leftHanded, d.leftHanded),
    quality: pick(v.quality, ['auto', 'low', 'high'] as const, d.quality),
  };
}

function parseSkills(v: unknown, year: Year, missionsCompleted: number): Record<string, SkillRecord> {
  const out: Record<string, SkillRecord> = {};
  if (!isObj(v)) return out;
  let n = 0;
  for (const topic of Object.keys(v)) {
    const r = v[topic];
    if (!isId(topic) || !isObj(r)) continue;
    if (++n > MAX_SKILLS) break;
    const independent = count(r.independent);
    const hinted = count(r.hinted);
    const coached = count(r.coached);
    const level = pick(r.level, LEVELS, START_LEVEL);
    // Level 1 is never strong evidence; older saves may have recorded it.
    const strong = level > 1 && Array.isArray(r.strongMissions) ? r.strongMissions : [];
    out[topic] = {
      topic,
      topicName: typeof r.topicName === 'string' && r.topicName ? r.topicName.slice(0, MAX_NAME) : topic,
      year: pick(r.year, YEARS, year),
      level,
      window: (Array.isArray(r.window) ? r.window : [])
        .filter((o): o is Outcome => oneOf(o, OUTCOMES)).slice(-WINDOW),
      attempts: independent + hinted + coached,
      independent,
      hinted,
      coached,
      // A mission that has not been reached yet cannot be evidence.
      strongMissions: [...new Set(strong)]
        .filter((m): m is number => isIndex(m, missionsCompleted + 1) && m > 0).slice(-MAX_STRONG),
      fresh: Math.min(WINDOW, count(r.fresh)),
      revisit: bool(r.revisit, false),
      independentStreak: count(r.independentStreak),
    };
  }
  return out;
}

/** All or nothing: a half-repaired mission could trap the player, so any fault drops it. */
function parseMission(v: unknown): MissionSnapshot | null {
  if (!isObj(v)) return null;
  const { missionId, seed, year, checkpoint, resolved, results, crystals, asked } = v;
  if (!isId(missionId) || !Number.isSafeInteger(seed) || !oneOf(year, YEARS) || !isIndex(checkpoint, 99)) return null;
  if (!Array.isArray(resolved) || resolved.length > ENCOUNTERS || !resolved.every((b) => typeof b === 'boolean')) return null;
  if (!Array.isArray(crystals) || crystals.length > MAX_CRYSTALS || !crystals.every((c) => isIndex(c, 9999))) return null;
  if (!Array.isArray(results) || results.length > MAX_RESULTS) return null;

  const cleanResults: QuestionResult[] = [];
  const seen = new Set<string>();
  for (const r of results as unknown[]) {
    if (!isObj(r) || !isId(r.key) || seen.has(r.key) || !isId(r.topic) || typeof r.topicName !== 'string' ||
      !oneOf(r.difficulty, LEVELS) || !oneOf(r.outcome, OUTCOMES) || typeof r.revisit !== 'boolean') return null;
    seen.add(r.key);
    cleanResults.push({
      key: r.key, topic: r.topic, topicName: r.topicName.slice(0, MAX_NAME),
      difficulty: r.difficulty, outcome: r.outcome, revisit: r.revisit,
    });
  }

  // Questions chosen by different content cannot be rebuilt, so they are asked afresh; progress is kept.
  const currentAsked = v.contentVersion === CONTENT_VERSION ? asked : {};
  if (!isObj(currentAsked)) return null;
  const keys = Object.keys(currentAsked);
  if (keys.length > MAX_RESULTS) return null;
  const cleanAsked: MissionSnapshot['asked'] = {};
  for (const k of keys) {
    const a = currentAsked[k];
    if (!isId(k) || !isObj(a) || !isId(a.topic) || !oneOf(a.difficulty, LEVELS) ||
      !Number.isSafeInteger(a.seed) || typeof a.revisit !== 'boolean' || !oneOf(a.help, [undefined, 'hinted', 'coached'] as const)) return null;
    cleanAsked[k] = { topic: a.topic, difficulty: a.difficulty, seed: a.seed as number, revisit: a.revisit, ...(a.help ? { help: a.help } : {}) };
  }

  return {
    missionId, contentVersion: CONTENT_VERSION, seed: seed as number, year, checkpoint,
    resolved: Array.from({ length: ENCOUNTERS }, (_, i) => resolved[i] === true),
    results: cleanResults,
    crystals: [...new Set(crystals as number[])],
    asked: cleanAsked,
  };
}

export function parseSave(raw: string | null): SaveData {
  const base = defaultSave();
  if (typeof raw !== 'string') return base;
  try {
    const v: unknown = JSON.parse(raw);
    if (!isObj(v) || v.version !== 1) return base;
    const settings = parseSettings(v.settings);
    const missionsCompleted = count(v.missionsCompleted);
    const save: SaveData = {
      version: 1,
      settings,
      xp: count(v.xp),
      outfit: 'explorer',
      missionsCompleted,
      bestCrystals: Math.min(MAX_CRYSTALS, count(v.bestCrystals)),
      skills: parseSkills(v.skills, settings.year, missionsCompleted),
      mission: parseMission(v.mission),
      awarded: (Array.isArray(v.awarded) ? v.awarded : []).filter(isId).slice(-MAX_AWARDED),
      seenIntro: bool(v.seenIntro, false),
    };
    return equip(save, v.outfit as OutfitId); // ignored if unknown or still locked
  } catch {
    return base;
  }
}

export function serialiseSave(s: SaveData): string {
  return JSON.stringify(s);
}

// ---------------------------------------------------------------- adaptation

/**
 * Records one answer. Only answers at the topic's own level count towards moving it:
 * - easier than the level (`gentle` cap): counts and revisit update, the level is left alone;
 * - harder than the level (`stretch` floor): the record moves up to what was asked and starts a new window.
 */
export function recordResult(s: SaveData, r: QuestionResult, year: Year): SaveData {
  if (!isId(r.key) || !isId(r.topic)) return s;
  const mission = s.mission;
  if (mission && (mission.results.length >= MAX_RESULTS || mission.results.some((x) => x.key === r.key))) return s;

  const topicName = r.topicName.slice(0, MAX_NAME);
  const out: SaveData = {
    ...s,
    mission: mission && { ...mission, results: [...mission.results, { ...r, topicName }] },
  };
  const old = own(s.skills, r.topic);
  if (!old && Object.keys(s.skills).length >= MAX_SKILLS) return out;

  const rec: SkillRecord = old
    ? { ...old, topicName, year }
    : {
        topic: r.topic, topicName, year, level: Math.max(r.difficulty, levelFor(s, r.topic)) as Difficulty, window: [], attempts: 0,
        independent: 0, hinted: 0, coached: 0, strongMissions: [], fresh: 0, revisit: false, independentStreak: 0,
      };

  rec[r.outcome] = count(rec[r.outcome] + 1);
  rec.attempts = rec.independent + rec.hinted + rec.coached;
  if (r.outcome === 'independent') {
    rec.independentStreak = count(rec.independentStreak + 1);
    if (rec.independentStreak >= REVISIT_CLEAR) rec.revisit = false;
  } else {
    rec.independentStreak = 0;
    rec.revisit = true;
  }

  if (r.difficulty > rec.level) {
    rec.level = r.difficulty;
    rec.window = [];
  }
  if (r.difficulty === rec.level) {
    rec.window = [...rec.window, r.outcome].slice(-WINDOW);
    // An answer recorded after the award still belongs to the mission just finished.
    const missionNo = s.missionsCompleted + (mission && s.awarded.includes(mission.missionId) ? 0 : 1);
    const counted = rec.strongMissions.includes(missionNo);
    rec.fresh = counted ? 0 : Math.min(WINDOW, rec.fresh + 1);
    if (rec.window.length === WINDOW) {
      const right = rec.window.filter((o) => o === 'independent').length;
      // After the first strong window, every answer in the next must come from a later mission.
      if (right >= STRONG && rec.level >= 2 && !counted && (rec.strongMissions.length === 0 || rec.fresh === WINDOW)) {
        rec.strongMissions = [...rec.strongMissions, missionNo].slice(-MAX_STRONG);
        rec.fresh = 0;
      }
      const next = right >= STRONG ? Math.min(3, rec.level + 1) : right <= WEAK ? Math.max(1, rec.level - 1) : rec.level;
      if (next < rec.level) {
        rec.strongMissions = [];
        rec.fresh = 0;
      }
      if (next !== rec.level) {
        rec.level = next as Difficulty;
        rec.window = [];
      }
    }
  }
  out.skills = { ...s.skills, [r.topic]: rec };
  return out;
}

export function levelFor(s: SaveData, topic: string): Difficulty {
  const level = own(s.skills, topic)?.level ?? START_LEVEL;
  if (s.settings.challenge === 'gentle') return 1;
  if (s.settings.challenge === 'stretch') return level === 3 ? 3 : 2;
  return level;
}

/**
 * Unused topics first: those needing another look, then the least practised, ties broken by `rnd`.
 * If every topic has been used, takes the one used least this mission, avoiding an immediate repeat.
 */
export function pickTopic(
  s: SaveData, topics: TopicInfo[], alreadyThisMission: string[], rnd: () => number,
): { topic: string; revisit: boolean } {
  if (topics.length === 0) throw new Error('pickTopic needs at least one topic');
  const needsRevisit = (t: TopicInfo) => own(s.skills, t.topic)?.revisit ?? false;
  const lowest = (list: TopicInfo[], score: (t: TopicInfo) => number) => {
    const min = Math.min(...list.map(score));
    return list.filter((t) => score(t) === min);
  };

  let pool = topics.filter((t) => !alreadyThisMission.includes(t.topic));
  if (pool.length > 0) {
    const flagged = pool.filter(needsRevisit);
    if (flagged.length > 0) pool = flagged;
  } else {
    const last = alreadyThisMission[alreadyThisMission.length - 1];
    const notLast = topics.filter((t) => t.topic !== last);
    pool = lowest(notLast.length > 0 ? notLast : topics,
      (t) => alreadyThisMission.filter((u) => u === t.topic).length);
  }
  pool = lowest(pool, (t) => own(s.skills, t.topic)?.attempts ?? 0);
  const chosen = pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
  return { topic: chosen.topic, revisit: needsRevisit(chosen) };
}

/** Describes practice in this game only; not an assessment. A topic flagged for revisiting is never 'confident'. */
export function confidence(rec: SkillRecord | undefined): Confidence {
  if (!rec || rec.attempts === 0) return 'new';
  if (new Set(rec.strongMissions).size >= 2 && rec.level >= 2 && !rec.revisit) return 'confident';
  return rec.strongMissions.length > 0 ? 'growing' : 'practising';
}

// ---------------------------------------------------------------- rewards

export function levelInfo(xp: number): { level: number; into: number; span: number } {
  const x = count(xp);
  return { level: Math.floor(x / XP_PER_LEVEL) + 1, into: x % XP_PER_LEVEL, span: XP_PER_LEVEL };
}

/** With no mission, or one already rewarded, returns the save unchanged and an empty reward. */
export function awardMission(s: SaveData, crystals: number): { save: SaveData; reward: MissionReward } {
  const before = levelInfo(s.xp);
  const mission = s.mission;
  if (!mission || s.awarded.includes(mission.missionId)) {
    return { save: s, reward: { alreadyAwarded: true, lines: [], xpGained: 0, before, after: before, unlocked: [] } };
  }

  const lines = [{ label: 'Mission complete', xp: XP_MISSION }];
  const add = (label: string, n: number, each: number) => {
    if (n > 0) lines.push({ label: `${label} × ${n}`, xp: n * each });
  };
  const having = (o: Outcome) => mission.results.filter((r) => r.outcome === o).length;
  add('Solved on your own', having('independent'), XP_OUTCOME.independent);
  add('Solved using a hint', having('hinted'), XP_OUTCOME.hinted);
  add('Kept going and learned how', having('coached'), XP_OUTCOME.coached);
  add('Came back to a tricky topic', mission.results.filter((r) => r.revisit && r.outcome === 'independent').length, XP_REVISIT);

  const xpGained = lines.reduce((sum, l) => sum + l.xp, 0);
  const save: SaveData = {
    ...s,
    xp: count(s.xp + xpGained),
    missionsCompleted: count(s.missionsCompleted + 1),
    bestCrystals: Math.max(s.bestCrystals, Math.min(MAX_CRYSTALS, count(crystals))),
    awarded: [...s.awarded, mission.missionId].slice(-MAX_AWARDED),
  };
  const unlocked = OUTFITS.filter((o) => !isUnlocked(s, o.id) && isUnlocked(save, o.id)).map((o) => o.id);
  return { save, reward: { alreadyAwarded: false, lines, xpGained, before, after: levelInfo(save.xp), unlocked } };
}

export function isUnlocked(s: SaveData, id: OutfitId): boolean {
  const outfit = OUTFITS.find((o) => o.id === id);
  return outfit !== undefined && levelInfo(s.xp).level >= outfit.unlockLevel;
}

export function equip(s: SaveData, id: OutfitId): SaveData {
  return isUnlocked(s, id) ? { ...s, outfit: id } : s;
}
