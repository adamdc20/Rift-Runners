import { describe, expect, it } from 'vitest';
import type { Difficulty, TopicInfo } from '../../src/maths/types';
import {
  awardMission, confidence, CONTENT_VERSION, defaultSave, equip, isUnlocked, levelFor, levelInfo, OUTFITS, parseSave, pickTopic,
  recordResult, serialiseSave,
} from '../../src/progress/index';
import type { MissionSnapshot, Outcome, QuestionResult, SaveData, SkillRecord } from '../../src/progress/types';

const T = 'y3-times-tables';
const I: Outcome = 'independent';
const H: Outcome = 'hinted';
const C: Outcome = 'coached';

const mission = (missionId = 'm1'): MissionSnapshot => ({
  missionId, contentVersion: CONTENT_VERSION, seed: 42, year: 3, checkpoint: 0, resolved: [false, false, false, false, false], results: [], crystals: [], asked: {},
});
const started = (id = 'm1'): SaveData => ({ ...defaultSave(), mission: mission(id) });
const result = (key: string, outcome: Outcome, difficulty: Difficulty = 2, over: Partial<QuestionResult> = {}): QuestionResult =>
  ({ key, topic: T, topicName: 'Times tables', difficulty, outcome, revisit: false, ...over });

let serial = 0;
/** Plays outcomes at whatever difficulty the game would ask. */
const play = (s: SaveData, outcomes: Outcome[], topic = T): SaveData =>
  outcomes.reduce((acc, o) => recordResult(acc, result(`k${serial++}`, o, levelFor(acc, topic), { topic }), 3), s);
const nextMission = (s: SaveData, id: string): SaveData => ({ ...awardMission(s, 0).save, mission: mission(id) });
const topic = (t: string): TopicInfo => ({ topic: t, topicName: t, year: 3, objective: '', mechanics: ['paths'] });

function freeze<V>(v: V): V {
  if (typeof v === 'object' && v !== null && !Object.isFrozen(v)) {
    Object.freeze(v);
    Object.values(v).forEach(freeze);
  }
  return v;
}
function lcg(seed: number): () => number {
  let x = seed >>> 0;
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

describe('adaptation', () => {
  it('starts new topics at the expected level', () => {
    expect(levelFor(defaultSave(), T)).toBe(2);
    expect(levelFor(defaultSave(), 'toString')).toBe(2);
  });

  it.each([
    [[I, I, I, I, I], 3, 0],
    [[I, I, H, I, I], 3, 0],
    [[I, H, I, C, I], 2, 5],
    [[I, H, I, C, H], 1, 0],
    [[C, C, C, C, C], 1, 0],
    [[H, H, H, H, H], 1, 0],
  ] as [Outcome[], number, number][])('five answers %j move level 2 to %i', (outcomes, level, windowLength) => {
    const rec = play(started(), outcomes).skills[T];
    expect(rec.level).toBe(level);
    expect(rec.window).toHaveLength(windowLength);
    expect(rec.attempts).toBe(5);
  });

  it('never moves on fewer than five answers', () => {
    expect(play(started(), [I, I, I, I]).skills[T].level).toBe(2);
    expect(play(started(), [C, C, C, C]).skills[T].level).toBe(2);
  });

  it('slides after a hold', () => {
    const held = play(started(), [H, I, H, I, I]);
    expect(held.skills[T].level).toBe(2);
    expect(play(held, [I]).skills[T].level).toBe(3);
  });

  it('moves one step at a time and keeps sliding at each end', () => {
    const top = play(started(), Array(12).fill(I));
    expect(top.skills[T].level).toBe(3);
    expect(top.skills[T].window).toHaveLength(5);
    const bottom = play(started(), Array(12).fill(C));
    expect(bottom.skills[T].level).toBe(1);
    expect(bottom.skills[T].window).toHaveLength(5);
    expect(play(bottom, [I, I, I, I]).skills[T].level).toBe(2);
  });

  it('gentle always asks level 1 and keeps the earned level', () => {
    let s = play(started(), Array(5).fill(I));
    s = { ...s, settings: { ...s.settings, challenge: 'gentle' } };
    expect(levelFor(s, T)).toBe(1);
    s = play(s, Array(8).fill(I));
    expect(s.skills[T]).toMatchObject({ level: 3, window: [], attempts: 13 });
  });

  it('stretch asks at least level 2 and can still reach 3', () => {
    let s = play(started(), Array(5).fill(C));
    expect(levelFor(s, T)).toBe(1);
    s = { ...s, settings: { ...s.settings, challenge: 'stretch' } };
    expect(levelFor(s, T)).toBe(2);
    s = play(s, Array(5).fill(I));
    expect(levelFor(s, T)).toBe(3);
  });

  it('ignores a repeated question key', () => {
    const once = recordResult(started(), result('e1r1', I), 3);
    expect(recordResult(once, result('e1r1', C), 3)).toEqual(once);
    expect(once.mission?.results).toHaveLength(1);
  });

  it('never mutates its input', () => {
    const s = freeze(play(started(), [I, H, I, I]));
    expect(() => {
      recordResult(s, result('x', I), 3);
      awardMission(s, 3);
      equip(s, 'explorer');
      pickTopic(s, [topic(T)], [], () => 0);
    }).not.toThrow();
  });

  it('sets revisit on a miss and clears it after two independent in a row', () => {
    let s = play(started(), [H]);
    expect(s.skills[T].revisit).toBe(true);
    s = play(s, [I]);
    expect(s.skills[T].revisit).toBe(true);
    s = play(s, [H, I]);
    expect(s.skills[T]).toMatchObject({ revisit: true, independentStreak: 1 });
    s = play(s, [I]);
    expect(s.skills[T]).toMatchObject({ revisit: false, independentStreak: 2 });
  });
});

describe('confidence', () => {
  it('needs strong windows in two different missions', () => {
    expect(confidence(undefined)).toBe('new');
    let s = play(started(), [I]);
    expect(confidence(s.skills[T])).toBe('practising');
    s = play(s, Array(15).fill(I));
    expect(s.skills[T].strongMissions).toEqual([1]);
    expect(confidence(s.skills[T])).toBe('growing');
    s = play(nextMission(s, 'm2'), Array(5).fill(I));
    expect(s.skills[T].strongMissions).toEqual([1, 2]);
    expect(confidence(s.skills[T])).toBe('confident');
    expect(confidence(play(s, [C]).skills[T])).toBe('growing');
  });

  it('is withheld at level 1', () => {
    const rec: SkillRecord = { ...play(started(), [I]).skills[T], level: 1, strongMissions: [1, 2] };
    expect(confidence(rec)).toBe('growing');
  });

  it('needs five fresh answers for the second strong window, not one added to an old window', () => {
    let s = play(started(), Array(10).fill(I));
    expect(s.skills[T]).toMatchObject({ level: 3, strongMissions: [1] });
    s = play(nextMission(s, 'm2'), Array(4).fill(I));
    expect(s.skills[T].window).toHaveLength(5);
    expect(s.skills[T].strongMissions).toEqual([1]);
    expect(confidence(s.skills[T])).toBe('growing');
    // Fresh answers may be spread over several later missions, and survive a reload.
    s = play(nextMission(parseSave(serialiseSave(s)), 'm3'), [I]);
    expect(s.skills[T].strongMissions).toEqual([1, 3]);
    expect(confidence(s.skills[T])).toBe('confident');
  });

  it('does not count strong windows at level 1', () => {
    const s = play(play(started(), Array(5).fill(C)), Array(5).fill(I));
    expect(s.skills[T]).toMatchObject({ level: 2, strongMissions: [] });
    expect(confidence(s.skills[T])).toBe('practising');
  });

  it('starts again when the level drops', () => {
    let s = play(started(), Array(5).fill(I));
    expect(s.skills[T].strongMissions).toEqual([1]);
    s = play(nextMission(s, 'm2'), Array(5).fill(H));
    expect(s.skills[T]).toMatchObject({ level: 2, strongMissions: [], fresh: 0 });
    s = play(nextMission(s, 'm3'), Array(5).fill(I));
    expect(s.skills[T].strongMissions).toEqual([3]);
    expect(confidence(s.skills[T])).toBe('growing');
  });

  it('reads older saves without the fresh count, dropping level 1 evidence', () => {
    const s = play(started(), Array(5).fill(I));
    const old = (level: number) => {
      const { fresh: _, ...rec } = s.skills[T];
      return parseSave(JSON.stringify({ ...s, skills: { [T]: { ...rec, level } } })).skills[T];
    };
    expect(old(3)).toMatchObject({ strongMissions: [1], fresh: 0 });
    expect(old(1).strongMissions).toEqual([]);
  });

  it('counts an answer recorded after the award as the same mission', () => {
    const s = awardMission(play(started(), Array(9).fill(I)), 0).save;
    expect(play(s, [I]).skills[T].strongMissions).toEqual([1]);
  });
});

describe('pickTopic', () => {
  const topics = ['a', 'b', 'c'].map(topic);

  it('prefers a revisit topic, unless used this mission', () => {
    const s = play(play(started(), [I, H], 'a'), [I], 'b');
    expect(pickTopic(s, topics, [], () => 0.5)).toEqual({ topic: 'a', revisit: true });
    expect(pickTopic(s, topics, ['a'], () => 0.5)).toEqual({ topic: 'c', revisit: false });
    expect(pickTopic(s, topics, ['a', 'c'], () => 0.5)).toEqual({ topic: 'b', revisit: false });
  });

  it('when all are used, takes the least used and not the last', () => {
    expect(pickTopic(started(), topics, ['a', 'b', 'c', 'a'], () => 0).topic).toBe('b');
    expect(pickTopic(started(), topics, ['a', 'b', 'c'], () => 0.99).topic).toBe('b');
    expect(pickTopic(started(), [topics[0]], ['a'], () => 0).topic).toBe('a');
  });

  it('is repeatable for a seed, reaches every tied topic and tolerates rnd() of 1', () => {
    const run = () => { const r = lcg(7); return Array.from({ length: 40 }, () => pickTopic(started(), topics, [], r).topic); };
    expect(run()).toEqual(run());
    expect(new Set(run()).size).toBe(3);
    expect(pickTopic(started(), topics, [], () => 1).topic).toBe('c');
  });
});

describe('rewards', () => {
  it('turns XP into levels', () => {
    expect(levelInfo(0)).toEqual({ level: 1, into: 0, span: 100 });
    expect(levelInfo(99).level).toBe(1);
    expect(levelInfo(250)).toEqual({ level: 3, into: 50, span: 100 });
    expect(levelInfo(NaN).level).toBe(1);
  });

  it('awards the documented XP once per mission', () => {
    let s = started();
    s = recordResult(s, result('1', I), 3);
    s = recordResult(s, result('2', I, 2, { revisit: true }), 3);
    s = recordResult(s, result('3', H, 2, { revisit: true }), 3);
    s = recordResult(s, result('4', C, 2, { revisit: true }), 3);
    const first = awardMission(s, 7);
    expect(first.reward.xpGained).toBe(50 + 20 + 8 + 5 + 10);
    expect(first.reward.lines.reduce((n, l) => n + l.xp, 0)).toBe(first.reward.xpGained);
    expect(first.save).toMatchObject({ xp: 93, missionsCompleted: 1, bestCrystals: 7, awarded: ['m1'] });
    expect(first.save.mission).toEqual(s.mission);

    // Also after a save and reload.
    const again = awardMission(parseSave(serialiseSave(first.save)), 20);
    expect(again.reward).toMatchObject({ alreadyAwarded: true, xpGained: 0 });
    expect(again.save).toEqual(first.save);
  });

  it('awards nothing without a mission', () => {
    expect(awardMission(defaultSave(), 5).save).toEqual(defaultSave());
  });

  it('keeps the best crystal count and the last 20 mission ids', () => {
    let s = awardMission(started('m0'), 9).save;
    for (let i = 1; i < 25; i++) s = awardMission({ ...s, mission: mission(`m${i}`) }, 2).save;
    expect(s.bestCrystals).toBe(9);
    expect(s.awarded).toHaveLength(20);
    expect(s.awarded[19]).toBe('m24');
  });

  it('unlocks outfits at fixed levels and only equips unlocked ones', () => {
    expect(OUTFITS.map((o) => o.unlockLevel)).toEqual([1, 2, 5]);
    const s = { ...started(), xp: 60 };
    expect(equip(s, 'skyScout').outfit).toBe('explorer');
    const { save, reward } = awardMission(s, 0);
    expect(reward.unlocked).toEqual(['skyScout']);
    expect(equip(save, 'skyScout').outfit).toBe('skyScout');
    expect(isUnlocked({ ...s, xp: 399 }, 'riftRanger')).toBe(false);
    expect(isUnlocked({ ...s, xp: 400 }, 'riftRanger')).toBe(true);
  });
});

/** A realistic, well-filled save. */
function rich(): SaveData {
  let s = play(started(), [I, I, H, I, I, I]);
  s = play(s, [C, H], 'y3-fractions');
  s = nextMission({ ...s, xp: 420 }, 'm2');
  s = play(s, [I, C]);
  s.mission = {
    ...s.mission!, checkpoint: 2, resolved: [true, true, false, false, false], crystals: [1, 4, 9],
    asked: { e1r1: { topic: T, difficulty: 2, seed: 99, revisit: true } },
  };
  return { ...equip(s, 'riftRanger'), seenIntro: true, settings: { ...s.settings, year: 5, assist: true, quality: 'low' } };
}

function expectValid(s: SaveData): void {
  const int = (n: number, min: number, max: number) => {
    expect(Number.isInteger(n) && n >= min && n <= max).toBe(true);
  };
  const base = defaultSave();
  expect(Object.keys(s).sort()).toEqual(Object.keys(base).sort());
  expect(Object.getPrototypeOf(s)).toBe(Object.prototype);
  expect(s.version).toBe(1);
  expect([3, 4, 5, 6]).toContain(s.settings.year);
  expect(['gentle', 'auto', 'stretch']).toContain(s.settings.challenge);
  expect(['auto', 'low', 'high']).toContain(s.settings.quality);
  for (const k of ['assist', 'autoJump', 'reducedMotion', 'sound', 'leftHanded'] as const) expect(typeof s.settings[k]).toBe('boolean');
  expect(Object.keys(s.settings)).toHaveLength(8);
  int(s.xp, 0, 1e6);
  int(s.missionsCompleted, 0, 1e6);
  int(s.bestCrystals, 0, 500);
  expect(isUnlocked(s, s.outfit)).toBe(true);
  expect(typeof s.seenIntro).toBe('boolean');
  expect(s.awarded.length).toBeLessThanOrEqual(20);
  for (const a of s.awarded) expect(typeof a === 'string' && a.length <= 64).toBe(true);
  expect(Object.keys(s.skills).length).toBeLessThanOrEqual(100);
  for (const [k, r] of Object.entries(s.skills)) {
    expect(Object.getPrototypeOf(r)).toBe(Object.prototype);
    expect(r.topic).toBe(k);
    expect(typeof r.topicName === 'string' && r.topicName.length <= 80).toBe(true);
    expect([3, 4, 5, 6]).toContain(r.year);
    int(r.level, 1, 3);
    expect(r.window.length).toBeLessThanOrEqual(5);
    for (const o of r.window) expect([I, H, C]).toContain(o);
    for (const n of [r.independent, r.hinted, r.coached, r.independentStreak]) int(n, 0, 1e6);
    expect(r.attempts).toBe(r.independent + r.hinted + r.coached);
    expect(r.strongMissions.length).toBeLessThanOrEqual(10);
    for (const m of r.strongMissions) int(m, 1, s.missionsCompleted + 1);
    expect(typeof r.revisit).toBe('boolean');
  }
  const m = s.mission;
  if (m) {
    expect(m.resolved).toHaveLength(5);
    expect(m.contentVersion).toBe(CONTENT_VERSION);
    expect([3, 4, 5, 6]).toContain(m.year);
    int(m.checkpoint, 0, 99);
    expect(Number.isSafeInteger(m.seed)).toBe(true);
    expect(m.results.length).toBeLessThanOrEqual(60);
    expect(new Set(m.results.map((r) => r.key)).size).toBe(m.results.length);
    expect(m.crystals.length).toBeLessThanOrEqual(500);
    for (const c of m.crystals) int(c, 0, 9999);
    for (const a of Object.values(m.asked)) int(a.difficulty, 1, 3);
  }
  // Stable, and usable by the rest of the module.
  expect(parseSave(serialiseSave(s))).toEqual(s);
  awardMission(play(s, [I]), 1);
}

describe('save format', () => {
  it('round trips', () => {
    expect(parseSave(serialiseSave(defaultSave()))).toEqual(defaultSave());
    const s = rich();
    expect(s.outfit).toBe('riftRanger');
    expect(parseSave(serialiseSave(s))).toEqual(s);
    expectValid(s);
  });

  it('gives a fresh default each time, so a reset cannot leak old progress', () => {
    const a = defaultSave();
    a.skills.x = {} as SkillRecord;
    a.settings.year = 6;
    expect(defaultSave().skills).toEqual({});
    expect(parseSave(null)).toEqual(defaultSave());
    expect(parseSave(null).settings.year).toBe(3);
  });

  it.each(['', '{', 'null', '[]', '7', '"x"', '{}', '{"version":2,"xp":500}', '{"version":"1"}', '['.repeat(200000)])(
    'falls back to the default for unusable input (case %#)', (raw) => {
      expect(parseSave(raw)).toEqual(defaultSave());
    });

  it('drops only the mission when the mission is malformed', () => {
    const s = rich();
    const bad: Record<string, unknown>[] = [
      { seed: 1.5 }, { seed: null }, { year: 9 }, { checkpoint: -1 }, { resolved: 'yes' }, { resolved: Array(6).fill(true) },
      { crystals: [1, 'a'] }, { crystals: Array(501).fill(1) }, { missionId: '' }, { missionId: 'x'.repeat(65) },
      { results: [{}] }, { results: [result('a', I), result('a', I)] }, { asked: [] }, { asked: { q: { topic: T } } },
    ];
    for (const patch of bad) {
      const out = parseSave(JSON.stringify({ ...s, mission: { ...s.mission, ...patch } }));
      expect(out, JSON.stringify(patch).slice(0, 60)).toEqual({ ...s, mission: null });
    }
  });

  it.each([0, 2, 'x', undefined])('content version %s keeps the mission but asks questions afresh', (contentVersion) => {
    const s = rich();
    const out = parseSave(JSON.stringify({ ...s, mission: { ...s.mission, contentVersion } }));
    expect(s.mission?.results.length).toBeGreaterThan(0);
    expect(out).toEqual({ ...s, mission: { ...s.mission, asked: {} } });
    // Now current, so questions asked from here on survive the next reload.
    out.mission!.asked = s.mission!.asked;
    expect(parseSave(serialiseSave(out))).toEqual(s);
  });

  it('unequips a locked outfit', () => {
    expect(parseSave(JSON.stringify({ ...rich(), xp: 150 })).outfit).toBe('explorer');
  });

  it('rejects prototype pollution', () => {
    const evil = '{"polluted":true,"level":3}';
    const raw = `{"version":1,"__proto__":${evil},"settings":{"__proto__":${evil}},"skills":{"__proto__":${evil},"constructor":${evil},"ok":{"__proto__":${evil}}}}`;
    const s = parseSave(raw);
    expect(Object.keys(s.skills)).toEqual(['ok']);
    expect(s.skills.ok.level).toBe(2);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect((s as unknown as Record<string, unknown>).polluted).toBeUndefined();
    expectValid(s);
    expect(recordResult(started(), result('k', I, 2, { topic: '__proto__' }), 3).skills).toEqual({});
  });

  it('bounds huge collections and strings', () => {
    const s = rich();
    const skills = Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`t${i}`, { ...s.skills[T], topicName: 'n'.repeat(9999) }]));
    const out = parseSave(JSON.stringify({ ...s, skills, awarded: Array.from({ length: 50000 }, (_, i) => `m${i}`) }));
    expect(Object.keys(out.skills)).toHaveLength(100);
    expectValid(out);
  });

  it('survives 600 seeded random corruptions', () => {
    const rnd = lcg(20240601);
    const junk: unknown[] = [
      null, true, -1, 0, 1.5, 1e308, '', 'x'.repeat(5000), 'explorer', '__proto__', [], {}, [null, {}, 'a', 3],
      Array(3000).fill(1), Array(3000).fill('independent'), { length: 5 }, { a: { b: [] } }, 3, 'independent',
    ];
    const choose = <V>(a: V[]): V => a[Math.floor(rnd() * a.length)];
    let kept = 0;
    for (let i = 0; i < 600; i++) {
      const data = JSON.parse(serialiseSave(rich())) as Record<string, unknown>;
      for (let n = 1 + Math.floor(rnd() * 4); n > 0; n--) {
        let node = data;
        let key = choose(Object.keys(node));
        while (typeof node[key] === 'object' && node[key] !== null && Object.keys(node[key] as object).length > 0 && rnd() < 0.8) {
          node = node[key] as Record<string, unknown>;
          key = choose(Object.keys(node));
        }
        if (rnd() < 0.2) delete node[key];
        else node[key] = structuredClone(choose(junk)); // a copy, so later edits cannot make a loop
        if (Object.keys(data).length === 0) break;
      }
      let raw = JSON.stringify(data);
      const at = Math.floor(rnd() * raw.length);
      if (i % 6 === 0) raw = raw.slice(0, at);
      else if (i % 6 === 1) raw = raw.slice(0, at) + choose(['}', '"', '0', ',', 'NaN']) + raw.slice(at + 1);
      const out = parseSave(raw);
      expectValid(out);
      if (out.xp > 0) kept++;
    }
    expect(kept).toBeGreaterThan(200); // corruption is repaired, not just reset
  });
});
