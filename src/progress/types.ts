import type { Difficulty, Year } from '../maths/types';

/** Outcome of one maths question. Never includes time taken or movement skill. */
export type Outcome =
  | 'independent' // right first try, no hint
  | 'hinted'      // solved after a hint and/or a retry
  | 'coached';    // worked explanation was shown, then solved a new one or took the long way round

export interface QuestionResult {
  /** Stable within a mission, e.g. "e2r1". Recording the same key twice is a no-op. */
  key: string;
  topic: string;
  topicName: string;
  difficulty: Difficulty;
  outcome: Outcome;
  /** True if this topic was in the "revisit" list when it was asked. */
  revisit: boolean;
}

export interface SkillRecord {
  topic: string;
  topicName: string;
  year: Year;
  level: Difficulty;
  /** Most recent outcomes at the current level, newest last, max 5. Cleared when level changes. */
  window: Outcome[];
  attempts: number;
  independent: number;
  hinted: number;
  coached: number;
  /** Mission counter values in which a strong window (4+ of 5) was achieved at level 2 or 3. Cleared when the level drops. */
  strongMissions: number[];
  /** Answers at the current level given in missions after the last strong one, max 5. A further strong window needs 5. */
  fresh: number;
  /** Needs another look: set on a non-independent outcome, cleared after 2 independent successes in a row. */
  revisit: boolean;
  independentStreak: number;
}
export type Confidence = 'new' | 'practising' | 'growing' | 'confident';

export type OutfitId = 'explorer' | 'skyScout' | 'riftRanger';

export interface Settings {
  year: Year;
  /** Adult/child override: gentle -> level 1 cap, auto -> adaptive, stretch -> minimum level 2. */
  challenge: 'gentle' | 'auto' | 'stretch';
  /** Wider platforms, slower movers. Independent of maths. */
  assist: boolean;
  /** Jumps at edges automatically. */
  autoJump: boolean;
  reducedMotion: boolean;
  sound: boolean;
  /** Mirror touch controls. */
  leftHanded: boolean;
  quality: 'auto' | 'low' | 'high';
}

/** Enough to rebuild an unfinished mission: level and questions regenerate from the seed. */
export interface MissionSnapshot {
  missionId: string;
  /** CONTENT_VERSION when written. On a mismatch, parseSave keeps the mission but clears `asked`. */
  contentVersion: number;
  seed: number;
  year: Year;
  checkpoint: number;
  /** Encounter index 0..4 -> resolved */
  resolved: boolean[];
  results: QuestionResult[];
  crystals: number[]; // collected crystal ids
  /** Topic + difficulty chosen for each question key when first asked, so resume asks the same thing. */
  asked: Record<string, { topic: string; difficulty: Difficulty; seed: number; revisit: boolean; help?: 'hinted' | 'coached' }>;
}

export interface SaveData {
  version: 1;
  settings: Settings;
  xp: number;
  outfit: OutfitId;
  missionsCompleted: number;
  bestCrystals: number;
  skills: Record<string, SkillRecord>;
  mission: MissionSnapshot | null;
  /** Ids of missions already rewarded (last 20). Makes awards idempotent. */
  awarded: string[];
  /** Has the player seen the movement coaching? */
  seenIntro: boolean;
}

export interface MissionReward {
  alreadyAwarded: boolean;
  lines: { label: string; xp: number }[];
  xpGained: number;
  before: { level: number; into: number; span: number };
  after: { level: number; into: number; span: number };
  unlocked: OutfitId[];
}
/*
 * src/progress/index.ts must export (all pure; return new objects, never mutate input):
 *   CONTENT_VERSION = 1   // raise when level or question content changes so that old `asked` entries no longer apply
 *   defaultSave(): SaveData
 *   parseSave(raw: string | null): SaveData      // validates field by field, never throws, repairs/clamps, rejects __proto__ keys, unknown version -> default
 *   serialiseSave(s: SaveData): string
 *   recordResult(s, r: QuestionResult, year: Year): SaveData   // updates skills + mission.results; idempotent on r.key within the mission
 *   levelFor(s, topic: string): Difficulty       // applies settings.challenge
 *   pickTopic(s, topics: TopicInfo[], alreadyThisMission: string[], rnd: () => number): { topic: string; revisit: boolean }
 *   confidence(rec: SkillRecord | undefined): Confidence   // 'confident' needs strongMissions in >= 2 different missions
 *   levelInfo(xp: number): { level: number; into: number; span: number }   // 100 XP per level, start level 1
 *   awardMission(s, crystals: number): { save: SaveData; reward: MissionReward }  // needs s.mission; idempotent by missionId; clears nothing else
 *   OUTFITS: { id: OutfitId; name: string; unlockLevel: number }[]   // Explorer 1, Sky Scout 2, Rift Ranger 5
 *   isUnlocked(s, id): boolean;  equip(s, id): SaveData (ignored if locked)
 * XP: mission 50; independent +10; hinted +8; coached +5; extra +5 when revisit topic solved independently or hinted.
 *
 * src/platform/index.ts must export an interface Platform and createPlatform():
 *   storage: { init(): Promise<void>; load(): string | null; save(s: string): boolean; clear(): void; flush(): Promise<boolean> }
 *     // key 'riftrunners.save.v1'; in-memory fallback; never throws. Await init() before load().
 *     // load() copies an unreadable/unknown-version save once to 'riftrunners.save.backup'; clear() removes both.
 *   storagePersistent: boolean
 *   onSuspend(cb): () => void    // visibilitychange hidden, pagehide: save
 *   onResume(cb): () => void     // visible again after a suspend
 *   onBlur(cb): () => void       // focus lost but maybe still visible: clear inputs, pause
 *   newId(): string              // random, for mission ids; never a persistent identifier
 *   prefersReducedMotion(): boolean
 *   requestLandscape(): void     // best effort, never throws
 */
