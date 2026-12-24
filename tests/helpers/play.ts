import { World, type Intent } from '../../src/sim/world';
import { rng } from '../../src/sim/rng';
import { Bot } from '../../src/sim/bot';

/** Plays a whole mission. `script` says how many wrong answers to give at each station. */
export function play(seed: number, opt = { assist: false, autoJump: false }, wrongFirst = false, limit = 420, slow = 0) {
  const w = new World(seed, opt);
  // `slow` = reaction delay in 1/60 s steps: decisions are also made only fifteen times a second, like a real thumb.
  const bot = new Bot(w, slow ? 1 : 0.6);
  const rnd = rng(seed);
  const queue: Intent[] = []; let held: Intent = { x: 0, z: 0, jumpPressed: false, jumpHeld: false }, n = 0;
  const react = (i: Intent): Intent => {
    if (!slow) return i;
    queue.push(i); if (queue.length <= slow) return held;
    const late = queue.shift()!;
    if (queue.length > slow - 2 && rnd() < 0.05) queue.pop(); // small hiccups in timing
    held = n++ % 4 === 0 ? late : { ...held, jumpPressed: false, jumpHeld: held.jumpHeld };
    if (late.jumpPressed) held = { ...held, jumpPressed: true, jumpHeld: true };
    return held;
  };
  const fallsBy: Record<string, number> = {};
  /** Which stretch the last checkpoint leads into. */
  const where = () => { const L = w.level, e = L.stations.findIndex((q) => q.exitCheckpoint === w.checkpoint); return e >= 0 ? L.plan[2 + 2 * e] : `${w.states.some((q) => q.phase !== 'passed') && w.checkpoint > 1 ? 'puzzle' : 'arrival'}`; };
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
    w.step(act ? { x: 0, z: 0, jumpPressed: false, jumpHeld: false } : react(bot.think(goal)));
    for (const e of w.events) { if (e.type === 'fall') { falls++; const k = where(); fallsBy[k] = (fallsBy[k] ?? 0) + 1; } if (e.type === 'bump') bumps++; }
    w.events.length = 0;
  }
  return { w, falls, wrongs, bumps, fallsBy };
}

