// Whole mission on a desktop with the keyboard, all answers right first time, then an immediate replay.
import { open, click, keyDriver, playThrough, checker } from './lib.mjs';
const g = await open('desktop', { seed: 8 }), { p, st, shot, log } = g, c = checker('Desktop keyboard: full mission');
try {
  await shot('desktop-01-home'); await click(p, 'play'); await click(p, 'year-5'); await click(p, 'start'); await p.waitForFunction(() => window.__rr.state().screen === 'play');
  const d = keyDriver(p), ids = []; let n = 0;
  const r = await playThrough(g, d, { limit: 170, onEvent: async (e, q) => { if (e === 'question') { ids.push(q.id); await p.waitForTimeout(400); await shot(`desktop-02-q${++n}-${q.mechanic}`); } } });
  c.check('mission completed with keyboard', r.ok, r.ok ? `${r.seconds.toFixed(0)} s` : JSON.stringify(r.state).slice(0, 600));
  c.check('signs, button and platforms agree with the sum on screen', r.ok && r.signs.solved >= 3 && !r.signs.wrong.length, `${r.signs?.checked} checked, ${r.signs?.solved} worked out from the signs ${r.signs?.wrong.join('; ')}`);
  await p.waitForTimeout(1500); await shot('desktop-03-results'); const s = await st();
  c.check('questions are Year 5', Object.values(s.save.skills).every((k) => k.year === 5)); c.check('all first try', Object.values(s.save.skills).every((k) => k.independent === k.attempts));
  const xp = s.save.xp; await p.evaluate(() => { window.__seed = 77; }); await click(p, 'again'); await p.waitForFunction(() => window.__rr.state().screen === 'play');
  const s2 = await st(); c.check('replay is a different mission', s2.save.mission.seed !== 8 && s2.save.mission.results.length === 0 && s2.save.xp === xp, s2.plan.join(' > '));
  c.check('no errors in the console', log.errors.length === 0, log.errors.slice(0, 3).join(' | '));
} catch (e) { c.check('script finished', false, String(e.stack).slice(0, 700)); await shot('desktop-crash').catch(() => {}); }
c.end(); await g.close();
