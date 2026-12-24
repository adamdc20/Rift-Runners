import { describe, expect, it } from 'vitest';
import { World } from '../../src/sim/world';
import { play } from '../helpers/play';
import { BRIDGE_SPAN } from '../../src/sim/level';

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
});

describe('level rules', () => {
  it('is deterministic and always has five encounters covering all three mechanics', () => {
    for (let seed = 0; seed < 200; seed++) {
      const a = new World(seed, { assist: false, autoJump: false }).level, b = new World(seed, { assist: false, autoJump: false }).level;
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
      expect(a.stations.length).toBe(5);
      expect(new Set(a.stations.map((s) => s.mechanic)).size).toBe(3);
      expect(a.stations.map((s) => s.encounter)).toEqual([0, 1, 2, 3, 4]);
    }
  });
  it('cannot be passed by jumping and gliding without answering', () => {
    for (let seed = 1; seed <= 12; seed++) {
      for (let i = 0; i < 5; i++) {
        const w = new World(seed, { assist: true, autoJump: false });
        const s = w.level.stations[i];
        w.checkpoint = s.exitCheckpoint - 1; w.place();
        for (const lane of [-0.35, -0.15, 0, 0.15, 0.35]) {
          w.place();
          for (let k = 0; k < 500; k++) {
            const g = w.player.grounded;
            const edge = !w.groundAt(w.player.x + Math.sin(s.a + lane) * 0.4, w.player.z - Math.cos(s.a + lane) * 0.4, w.player.y + 0.4, 0);
            w.step({ x: Math.sin(s.a + lane), z: -Math.cos(s.a + lane), jumpPressed: g && (edge || k % 40 === 39), jumpHeld: true });
            expect(w.states[i].phase, `seed ${seed} station ${i} ${s.mechanic}`).not.toBe('passed');
          }
        }
      }
    }
  });
  it('falling returns the explorer to the checkpoint with crystals kept', () => {
    const w = new World(3, { assist: false, autoJump: false });
    w.got.add(1); w.got.add(2);
    w.player.x += 60; w.player.grounded = false;
    for (let i = 0; i < 400; i++) w.step({ x: 0, z: 0, jumpPressed: false, jumpHeld: false });
    expect(w.player.grounded).toBe(true);
    expect(w.got.size).toBe(2);
    expect(Math.hypot(w.player.x - w.level.start.x, w.player.z - w.level.start.z)).toBeLessThan(1);
  });
  it('resumes at a checkpoint but never beyond an unsolved puzzle', () => {
    const w = new World(9, { assist: false, autoJump: false }, { checkpoint: 99, resolved: [true, true, false, false, false], crystals: [0, 1, 9999] });
    expect(w.checkpoint).toBe(w.level.stations[2].exitCheckpoint - 1);
    expect(w.got.size).toBe(2);
    expect(BRIDGE_SPAN).toBeGreaterThan(12);
  });
});
