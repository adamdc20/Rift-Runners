/** Test build only (vite --mode test). Lets browser tests read state and ask which way to walk. */
import type { App } from './app';
import { Bot } from './sim/bot';
import type { ChoiceQuestion, BridgeQuestion } from './maths/types';
import { solveBridge } from './maths';
import type { World } from './sim/world';

export function install(app: App): void {
  let bot: Bot | null = null, forWorld: World | null = null;
  const api = {
    app,
    state() {
      const m = app.mission, w = m?.world, c = m?.current;
      return {
        screen: app.screen, paused: app.paused, modal: app.modalName, time: w?.time ?? 0, finished: w?.finished ?? false, checkpoint: w?.checkpoint ?? -1,
        plan: w?.level.plan, player: w ? { ...w.player } : null, crystals: w?.got.size ?? 0, node: w?.nodeIndex, camYaw: app.stage.camYaw,
        question: c ? { id: c.question.id, key: c.key, mechanic: c.question.mechanic, sign: c.question.sign, prompt: c.question.prompt, misses: c.misses, correct: c.question.mechanic === 'bridge' ? -1 : (c.question as ChoiceQuestion).options.findIndex((o) => o.correct), solution: c.question.mechanic === 'bridge' ? solveBridge(c.question as BridgeQuestion)[0] : [] } : null,
        painted: c && c.question.mechanic !== 'bridge' ? { ...app.stage.painted(c.station.id)!, spots: c.station.spots.map((q) => ({ x: q.x, z: q.z })) } : null,
        save: app.save, info: { calls: app.stage.renderer.info.render.calls, tris: app.stage.renderer.info.render.triangles, geos: app.stage.renderer.info.memory.geometries, tex: app.stage.renderer.info.memory.textures }, frameMs: app.stage.frameMs,
      };
    },
    /** Stick direction (-1..1, camera relative) and jump that a sensible player would use now. */
    advise(want: 'right' | 'wrong' = 'right') {
      const m = app.mission!, w = m.world;
      if (forWorld !== w) { bot = new Bot(w, 1); forWorld = w; }
      let goal: { x: number; z: number } | undefined, act = false;
      const s = w.activeStation(), c = m.current;
      if (s && c && w.states[s.id].phase === 'open') {
        const st = w.states[s.id];
        if (s.mechanic === 'bridge') { goal = s.spots[0]; act = w.reachable(s) === 0; }
        else {
          const good = (c.question as ChoiceQuestion).options.findIndex((o) => o.correct);
          const bad = [0, 1, 2].find((i) => i !== good && !st.tried[i])!;
          const pick = want === 'wrong' ? bad : good;
          if (w.player.y < s.y - 2) goal = w.level.solids.filter((q) => q.look === 'spring' && Math.abs(q.y - w.player.y) < 2).sort((a, b) => Math.hypot(a.x - w.player.x, a.z - w.player.z) - Math.hypot(b.x - w.player.x, b.z - w.player.z))[0];
          else { goal = s.spots[pick]; act = w.reachable(s) === pick; }
        }
      }
      const i = bot!.think(goal), a = app.stage.viewYaw;
      return { act, jump: i.jumpPressed, hold: i.jumpHeld, x: i.x * Math.cos(a) + i.z * Math.sin(a), y: i.x * Math.sin(a) - i.z * Math.cos(a) };
    },
    /** Jump to a checkpoint for screenshots; earlier puzzles are marked solved. */
    warp(cp: number) { app.warp(cp); bot = null; forWorld = null; },
    fast(n: number) { app.speedup = n; },
  };
  (window as unknown as { __rr: typeof api }).__rr = api;
}
