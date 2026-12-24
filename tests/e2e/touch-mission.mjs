// Whole mission on an emulated phone using two real touch points, with mistakes, a hint, coaching and pause on the way.
import { open, click, touchDriver, playThrough, checker } from './lib.mjs';
const g = await open('phone'), { p, st, shot, log } = g, c = checker('Phone touch: full mission with mistakes');
try {
  await shot('phone-01-home'); await click(p, 'play'); await shot('phone-02-missions');
  await click(p, 'start'); await p.waitForFunction(() => window.__rr.state().screen === 'play');
  await p.waitForTimeout(700); await shot('phone-03-arrival');
  const d = await touchDriver(p); let xpBefore = 0, paused = false, fell = 0;
  // Two wrong answers at the first question (coaching), hint at the second station, one wrong bridge.
  const wrong = { e0r0: 2, e2r0: 1 }; const shots = new Set(); const once = async (n) => { if (!shots.has(n)) { shots.add(n); await shot(n); } };
  const plan = (q) => (q.key === 'e1r0' ? 'hint' : q.misses < (wrong[q.key] ?? 0) && !(q.key === 'e0r0' && shots.has('phone-06-coach')) ? 'wrong' : 'right');
  const r = await playThrough(g, d, { plan, limit: 170, onEvent: async (e, q) => {
    if (e === 'question') { await p.waitForTimeout(350); await once(`phone-04-question-${q.mechanic}`); }
    if (e === 'acted' && q?.key === 'e0r0' && q.misses === 0) { await p.waitForTimeout(700); await once('phone-05-wrong-answer'); }
    if (e === 'coach') await once('phone-06-coach'); if (e === 'hint') await once('phone-07-hint');
    if (e === 'bridge') await once('phone-08-bridge-builder'); if (e === 'bridge-wrong') { await p.waitForTimeout(500); await once('phone-09-bridge-short'); } if (e === 'bridge-built') { await p.waitForTimeout(700); await once('phone-10-bridge-built'); }
    if (e === 'acted' && q?.key === 'e1r1') { await p.waitForTimeout(900); await once('phone-11-guardian-happy'); }
    if (e === 'question' && q.key === 'e1r0' && !paused) {
      paused = true; await d.release(); await click(p, 'pause'); await shot('phone-12-pause'); const t = (await st()).time; await p.waitForTimeout(500);
      c.check('pause stops the game', (await st()).time === t); await click(p, 'save-exit'); const s = await st();
      c.check('exit keeps the mission', s.screen === 'home' && s.save.mission?.resolved[0] === true);
      await p.reload(); await p.waitForSelector('body.ready'); await click(p, 'play'); await click(p, 'continue'); await p.waitForFunction(() => window.__rr.state().screen === 'play');
      const n = await st(); c.check('resumes after reload at the same puzzle', n.checkpoint === s.save.mission.checkpoint && n.save.mission.results.length === 1, `checkpoint ${n.checkpoint}`);
    }
  } });
  c.check('mission completed with touch only', r.ok, r.ok ? `${r.seconds.toFixed(0)} s of automated play` : JSON.stringify(r.state).slice(0, 600));
  c.check('ran and jumped with two fingers at once', d.multi > 5, `${d.multi} times`);
  await p.waitForTimeout(1600); await shot('phone-13-results');
  const s = await st(), rs = s.save.skills, tot = Object.values(rs).reduce((a, k) => a + k.attempts, 0), ind = Object.values(rs).reduce((a, k) => a + k.independent, 0);
  c.check('coached, hinted and solved outcomes recorded', Object.values(rs).some((k) => k.coached) && Object.values(rs).some((k) => k.hinted));
  c.check('results screen matches the record', (await p.textContent('[data-id=first-try]')).startsWith(`${ind}/${tot}`), `${ind}/${tot}`);
  c.check('XP awarded once', s.save.xp > 50 && s.save.xp < 200 && s.save.missionsCompleted === 1, `${s.save.xp} XP`);
  xpBefore = s.save.xp; const oldQ = s.save.awarded.length;
  await p.reload(); await p.waitForSelector('body.ready'); c.check('XP unchanged after reload', (await st()).save.xp === xpBefore && oldQ === 1);
  await click(p, 'wardrobe'); await p.waitForTimeout(500); await shot('phone-14-wardrobe'); await click(p, 'outfit-riftRanger'); await p.waitForTimeout(300); await shot('phone-15-wardrobe-locked');
  c.check('locked outfit cannot be worn', await p.$eval('[data-id=equip]', (b) => b.disabled));
  if (xpBefore >= 100) { await click(p, 'outfit-skyScout'); await click(p, 'equip'); await p.reload(); await p.waitForSelector('body.ready'); c.check('earned outfit persists', (await st()).save.outfit === 'skyScout'); await shot('phone-16-home-scout'); }
  await click(p, 'settings'); await shot('phone-17-settings'); await click(p, 'tab-adults'); await shot('phone-18-adults');
  await click(p, 'erase'); await click(p, 'confirm-erase'); const z = await st();
  c.check('delete removes everything', z.save.xp === 0 && Object.keys(z.save.skills).length === 0 && !(await p.evaluate(() => localStorage.getItem('riftrunners.save.v1')))?.includes('"xp":1'));
  c.check('no errors in the console', log.errors.length === 0, log.errors.slice(0, 3).join(' | '));
  const ext = log.requests.filter((u) => !u.startsWith(g.srv.url)); c.check('no requests left the device', ext.length === 0, `${log.requests.length} local requests ${ext.join()}`);
} catch (e) { c.check('script finished', false, String(e.stack).slice(0, 700)); await shot('phone-crash').catch(() => {}); }
c.end(); await g.close();
