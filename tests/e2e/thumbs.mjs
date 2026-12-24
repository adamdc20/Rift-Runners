// Faults found by the independent mobile review: a second thumb on buttons, double taps, and interruptions during the bridge view.
import { open, click, touchDriver, checker } from './lib.mjs';
const g = await open('phone'), { p, st, shot, log } = g, c = checker('Second thumb, double taps and interruptions');
const modal = async () => (await st()).modal, wait = (n) => p.waitForTimeout(n);
const at = (cp, f, r) => p.evaluate(([cp, f, r]) => { window.__rr.warp(cp); const w = window.__rr.app.mission.world, k = w.level.checkpoints[cp], a = k.a; w.player.x = k.x + Math.sin(a) * f + Math.cos(a) * r; w.player.z = k.z - Math.cos(a) * f + Math.sin(a) * r; }, [cp, f, r]);
try {
  await click(p, 'play'); await click(p, 'challenge-gentle'); await click(p, 'back'); await wait(400);
  const b = await (await p.$('[data-id=play]')).boundingBox(); for (let i = 0; i < 2; i++) { await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await wait(90); }
  let s = await st(); c.check('double tap on PLAY changes nothing on the next screen', s.screen === 'missions' && s.save.settings.challenge === 'gentle' && !s.save.mission, s.screen);
  await click(p, 'start'); await p.waitForFunction(() => window.__rr.state().screen === 'play'); const d = await touchDriver(p);
  await at(4, 6, 0); await wait(900); await d.tapWhileSteering('[data-id=hint]'); await wait(80); c.check('Hint works with a thumb on the stick', (await modal()) === 'hint');
  await d.release(); await p.keyboard.press('Escape'); c.check('Escape closes the hint', (await modal()) === null);
  await d.tapWhileSteering('[data-id=pause]'); await wait(80); c.check('Pause works with a thumb on the stick', (await modal()) === 'pause'); await d.release(); await click(p, 'resume');
  await at(4, 7, 0); await wait(900); await d.tapWhileSteering('#action'); await wait(80); s = await st();
  c.check('Choose works with a thumb on the stick, once only', s.question === null || s.question.misses === 1, `misses ${s.question?.misses ?? 'solved'}`); await d.release();
  await at(4, 7, 0); await wait(900); for (let i = 0; i < 6 && (await modal()) !== 'coach'; i++) { const w = await p.evaluate(() => { const r = window.__rr, m = r.app.mission, q = m.current.question, k = q.options.findIndex((o, i) => !o.correct && !m.world.states[m.current.station.id].tried[i]), s = m.current.station.spots[k]; m.world.player.x = s.x; m.world.player.z = s.z + 0.9; return k; }); await wait(500); await p.tap('#action'); await wait(300); }
  const key = (await st()).question?.id, k = await (await p.$('[data-id=coach-ok]')).boundingBox(); await wait(400); for (let i = 0; i < 2; i++) { await p.touchscreen.tap(k.x + k.width / 2, k.y + k.height / 2); await wait(90); }
  await wait(300); s = await st(); c.check('double tap on Try a new one does not answer the next question', s.question && s.question.id !== key && s.question.misses === 0 && s.modal === null, `misses ${s.question?.misses}`);
  const bridge = await p.evaluate(() => { const L = window.__rr.app.mission.world.level; return L.stations.find((q) => q.mechanic === 'bridge').exitCheckpoint - 1; });
  await at(bridge, 4, 2); await wait(900); await p.tap('#action'); const q = (await st()).question; for (const m of q.solution) await click(p, `module-${m}`); await click(p, 'test'); await wait(300);
  c.check('bridge is shown being tested', (await modal()) === 'testing'); await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await wait(3200); c.check('losing focus then still leads to the pause menu', (await modal()) === 'pause'); await click(p, 'resume');
  await p.evaluate(() => { window.__rr.warp(1); }); for (let i = 0; i < 3; i++) { await p.evaluate(() => { const q = window.__rr.app.mission.world.player; q.x += 60; q.grounded = false; }); await p.waitForFunction(() => window.__rr.state().player.rescue > 0); await p.waitForFunction(() => window.__rr.state().player.rescue <= 0); }
  await wait(500); c.check('three falls in one place offer help', (await modal()) === 'help'); await shot('phone-21-help'); const cp = (await st()).checkpoint; await click(p, 'help-yes'); await wait(500); s = await st();
  c.check('accepting help keeps the place and turns help on', s.checkpoint === cp && s.save.settings.assist && s.save.settings.autoJump && s.modal === null);
  c.check('no errors in the console', !log.errors.length, log.errors.slice(0, 2).join(' | '));
} catch (e) { c.check('script finished', false, String(e.stack).slice(0, 600)); await shot('thumbs-crash').catch(() => {}); }
c.end(); await g.close();
