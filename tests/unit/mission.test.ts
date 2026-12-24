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
      const n = reload(m); expect(n.ask(first(n)).question.id).toBe(q);
      const r = n.answer(good(n)); expect(r.kind === 'correct' && r.outcome).toBe(how === 'coach' ? 'coached' : 'hinted');
    }
  });
  it('after coaching the new question has different numbers and still finishes the puzzle', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const m = start(seed), a = m.ask(first(m)).question; m.answer((good(m) + 1) % 3); m.answer((good(m) + 2) % 3);
      const b = m.afterCoaching(); expect(b.question.prompt + b.question.sign + b.question.id).not.toBe(a.prompt + a.sign + a.id);
      const r = m.answer(good(m)); expect(r.kind === 'correct' && r.outcome).toBe('coached');
    }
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
});
