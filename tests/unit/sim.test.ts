import { describe, expect, it } from 'vitest';
import { play } from '../helpers/play';

describe('Sky Ruins can be completed', () => {
  it('for 60 seeds with ordinary controls', () => {
    const stuck: string[] = [];
    let falls = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const r = play(seed);
      falls += r.falls;
      if (!r.w.finished) stuck.push(`${seed}@node${r.w.nodeIndex} ${r.w.level.plan.join()} pos ${r.w.player.x.toFixed(1)},${r.w.player.y.toFixed(1)},${r.w.player.z.toFixed(1)} falls ${r.falls}`);
    }
    if (process.env.VERBOSE) console.log('falls', falls);
    expect(stuck).toEqual([]);
  });
  it('for 30 seeds with a wrong answer everywhere, returning from the retry garden', () => {
    const stuck: string[] = [];
    for (let seed = 1; seed <= 30; seed++) { const r = play(seed, undefined, true); if (!r.w.finished) stuck.push(`${seed}@${r.w.nodeIndex} ${r.w.level.plan.join()} y${r.w.player.y}`); }
    expect(stuck).toEqual([]);
  });
  it('for 30 seeds with movement assist and automatic jumping', () => {
    const stuck: number[] = [];
    for (let seed = 1; seed <= 30; seed++) if (!play(seed, { assist: true, autoJump: true }).w.finished) stuck.push(seed);
    expect(stuck).toEqual([]);
  });
  it('for a player who reacts a sixth of a second late, without repeated falls in any one stretch', () => {
    for (let seed = 1; seed <= 24; seed++) {
      const r = play(seed, { assist: false, autoJump: false }, false, 420, 10);
      expect(r.w.finished, `seed ${seed}`).toBe(true);
      expect(Math.max(0, ...Object.values(r.fallsBy)), `seed ${seed} ${JSON.stringify(r.fallsBy)}`).toBeLessThanOrEqual(4);
    }
  });
});
