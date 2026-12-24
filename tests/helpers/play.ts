import { World } from '../../src/sim/world';
import { Bot } from '../../src/sim/bot';

/** Plays a whole mission. `script` says how many wrong answers to give at each station. */
export function play(seed: number, opt = { assist: false, autoJump: false }, wrongFirst = false, limit = 420) {
  const w = new World(seed, opt);
  const bot = new Bot(w);
  let falls = 0, wrongs = 0, bumps = 0;
  const mistakes = new Set<number>();
  while (!w.finished && w.time < limit) {
    const s = w.activeStation();
    let goal: { x: number; z: number } | undefined;
    let act = false;
    if (s) {
      w.openQuestion(s.id);
      const st = w.states[s.id];
      const right = (s.id + 1) % 3;
      const pick = wrongFirst && !mistakes.has(s.id) ? (right + 1) % 3 : right;
      const below = w.player.y < s.y - 2;
      const spot = s.mechanic === 'bridge' ? 0 : pick;
      if (below) {
        const pads = w.level.solids.filter((q) => q.look === 'spring' && Math.abs(q.y - (w.player.y)) < 2);
        pads.sort((a, b) => Math.hypot(a.x - w.player.x, a.z - w.player.z) - Math.hypot(b.x - w.player.x, b.z - w.player.z));
        goal = pads[0];
      } else goal = s.spots[spot];
      if (st.phase === 'open' && w.reachable(s) === spot && w.player.launch <= 0) {
        act = true;
        if (s.mechanic !== 'bridge' && pick !== right) { w.wrong(s.id, pick); mistakes.add(s.id); wrongs++; }
        else if (st.round + 1 < s.rounds) w.freshQuestion(s.id, true);
        else { w.solve(s.id, right); bot.resync(); }
      }
    }
    w.step(act ? { x: 0, z: 0, jumpPressed: false, jumpHeld: false } : bot.think(goal));
    for (const e of w.events) { if (e.type === 'fall') falls++; if (e.type === 'bump') bumps++; }
    w.events.length = 0;
  }
  return { w, falls, wrongs, bumps };
}

