import { describe, expect, it } from 'vitest';
import { awardMission, defaultSave, parseSave, serialiseSave } from '../../src/progress';
import type { ChoiceQuestion } from '../../src/maths/types';
import { solveBridge } from '../../src/maths';
import type { BridgeQuestion } from '../../src/maths/types';
import { Mission, newMission } from '../../src/sim/mission';

const start = (seed = 3) => new Mission(newMission(defaultSave(), `m${seed}`, seed), () => {});
const reload = (m: Mission) => new Mission(parseSave(serialiseSave(m.save)), () => {});
const good = (m: Mission) => (m.current!.question as ChoiceQuestion).options.findIndex((o) => o.correct);
const first = (m: Mission) => m.world.level.stations[0];

describe('mission rules', () => {
  it('leaving and returning asks the same question and cannot turn a miss, a hint or coaching into a first try', () => {
    for (const how of ['miss', 'hint', 'coach'] as const) {
      const m = start(); const q = m.ask(first(m)).question.id;
      if (how === 'hint') m.hint(); else m.answer((good(m) + 1) % 3);
      if (how === 'coach') expect(m.answer((good(m) + 2) % 3).kind).toBe('coach');
      if (how === 'coach') { const id = m.afterCoaching().question.id; expect(reload(m).ask(first(m)).question.id).toBe(id); }
      const n = reload(m); if (how !== 'coach') expect(n.ask(first(n)).question.id).toBe(q); else n.ask(first(n));
      const r = n.answer(good(n)); expect(r.kind === 'correct' && r.outcome).toBe(how === 'coach' ? 'coached' : 'hinted');
    }
  });
  it('the long way round stays open after leaving, or after accepting easier platforms', () => {
    const m = start(5), s = m.world.level.stations.find((q) => q.mechanic === 'gate')!; m.ask(s); m.answer((good(m) + 1) % 3); m.answer((good(m) + 2) % 3); m.afterCoaching();
    for (const assist of [false, true]) { const save = parseSave(serialiseSave(m.save)); save.settings.assist = assist; const n = new Mission(save, () => {}); expect(n.world.states[s.id].detour).toBe(true); expect(n.world.sealed(n.world.level.stations[s.id])).toBe(false); expect(n.world.level.solids[s.detourIds[0]].on).toBe(true); }
  });
  it('after coaching the new question has different numbers and still finishes the puzzle', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const m = start(seed), a = m.ask(first(m)).question; m.answer((good(m) + 1) % 3); m.answer((good(m) + 2) % 3);
      const b = m.afterCoaching(); expect(b.question.prompt + b.question.sign + b.question.id).not.toBe(a.prompt + a.sign + a.id);
      const r = m.answer(good(m)); expect(r.kind === 'correct' && r.outcome).toBe('coached');
    }
  });
  /** Answers every question; each one is missed until coached, then the gentler retry is solved. */
  const coachedMission = (save: ReturnType<typeof defaultSave>, id: string, seed: number, after: (m: Mission) => void) => {
    const m = new Mission(newMission(save, id, seed), () => {});
    for (const s of m.world.level.stations) while (!m.save.mission!.resolved[s.encounter]) {
      m.ask(s);
      for (let kind = ''; kind !== 'coach';) {
        if (s.mechanic === 'bridge') { m.current!.pieces = [(m.current!.question as BridgeQuestion).modules[0].id]; kind = m.testBridge().kind; } else kind = m.answer((good(m) + 1) % 3).kind;
      }
      m.afterCoaching();
      if (s.mechanic === 'bridge') { m.current!.pieces = solveBridge(m.current!.question as BridgeQuestion)[0]; m.testBridge(); } else m.answer(good(m));
      after(m);
    }
    return awardMission(m.save, 0).save;
  };
  it('one coached result leaves a new topic at its level; five lower it', () => {
    let save = defaultSave(), lowered = 0, single = 0;
    for (let i = 1; i <= 6; i++) save = coachedMission(save, `c${i}`, i, (m) => {
      const r = m.save.mission!.results.at(-1)!, rec = m.save.skills[r.topic];
      expect(r).toMatchObject({ outcome: 'coached', difficulty: rec.attempts <= 5 ? 2 : 1 });
      if (rec.attempts === 1) single++;
      if (rec.attempts === 5) lowered++;
      expect(rec.level, `${r.topic} after ${rec.attempts}`).toBe(rec.attempts < 5 ? 2 : 1);
    });
    expect(single).toBeGreaterThan(0); expect(lowered).toBeGreaterThan(0);
  });
  it('the first bridge miss asks for the gap and the second gives it', () => {
    const m = start(), s = m.world.level.stations.find((x) => x.mechanic === 'bridge')!; m.ask(s);
    m.current!.pieces = [(m.current!.question as BridgeQuestion).modules[0].id];
    const say = () => { const r = m.testBridge(); return r.kind === 'wrong' ? r.feedback : ''; };
    expect(say()).toContain('How much more do you need?'); expect(say()).toMatch(/It needs .* more to reach/);
  });
  it('a full mission records every question once and is rewarded once, for every year', () => {
    for (const year of [3, 4, 5, 6] as const) for (let seed = 1; seed <= 25; seed++) {
      const d = defaultSave(); d.settings.year = year; let m = new Mission(newMission(d, `y${year}s${seed}`, seed), () => {});
      for (const id of m.world.level.stations.map((s) => s.id)) for (;;) {
        const s = m.world.level.stations[id]; if (m.save.mission!.resolved[s.encounter]) break;
        m.ask(s); if (s.mechanic === 'bridge') { m.current!.pieces = solveBridge(m.current!.question as BridgeQuestion)[0]; m.testBridge(); } else m.answer(good(m));
        if (seed % 2) m = reload(m); // carry on after closing the game between any two answers
      }
      const n = m.world.level.stations.reduce((t, s) => t + s.rounds, 0); expect(m.save.mission!.results).toHaveLength(n);
      const a = awardMission(m.save, 0); expect(a.reward.xpGained).toBeGreaterThanOrEqual(50 + 10 * n);
      expect(awardMission(a.save, 0).save.xp).toBe(a.save.xp);
    }
  });
  it('going past a puzzle is recorded as coached only if a worked example was shown', () => {
    const m = start(), s = first(m); m.ask(s); m.passed(s.id); expect(m.save.mission!.results).toHaveLength(0); expect(Object.keys(m.save.skills)).toHaveLength(0);
    const n = start(), t = first(n); n.ask(t); n.answer((good(n) + 1) % 3); n.answer((good(n) + 2) % 3); n.afterCoaching(); n.passed(t.id); expect(n.save.mission!.results.map((r) => r.outcome)).toEqual(['coached']);
  });
  it('the puzzle after a worked example is one step easier, without lowering the level it is judged by', () => {
    const m = start(5), s = first(m); m.ask(s); for (const k of [1, 2]) m.answer((good(m) + k) % 3); m.afterCoaching(); m.answer(good(m));
    const next = m.world.level.stations.find((q) => q.encounter === 1)!, c = m.ask(next); expect(m.save.mission!.asked[c.key].difficulty).toBe(1);
    m.answer(good(m)); expect(m.save.skills[c.question.topic].level).toBe(2);
    const again = m.ask(next).key; expect(m.save.mission!.asked[again].difficulty).toBe(2);
  });
  it('guessing earns clearly less than working it out', () => {
    const total = (pick: (m: Mission, n: number) => number) => { let save = parseSave(null), n = 0; for (let k = 0; k < 10; k++) { const m = new Mission(newMission(save, `m${k}`, k + 1), () => {});
      for (const s of m.world.level.stations) while (m.world.states[s.id].phase !== 'solved') { m.ask(s); if (s.mechanic === 'bridge') { if (n++ % 2 === 0 || pick === good2) m.current!.pieces = solveBridge(m.current!.question as BridgeQuestion)[0]; const r = m.testBridge(); if (r.kind === 'coach') m.afterCoaching(); continue; } let o = pick(m, n++); while (m.world.states[s.id].tried[o]) o = (o + 1) % 3; if (m.answer(o).kind === 'coach') m.afterCoaching(); }
      save = awardMission(m.save, 0).save; } return save.xp; };
    const good2 = (m: Mission) => good(m); expect(total((_m, n) => (n * 7 + (n >> 2)) % 3)).toBeLessThan(total(good2) * 0.85);
  });
});
