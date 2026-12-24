// Wardrobe, settings, grown-ups' page and deletion, on phone and tablet, starting from a made-up save.
import { open, click, checker } from './lib.mjs';
const sk = (topic, topicName, year, o) => [topic, { topic, topicName, year, level: 2, window: [], attempts: 0, independent: 0, hinted: 0, coached: 0, strongMissions: [], revisit: false, independentStreak: 0, ...o }];
const save = JSON.stringify({ version: 1, settings: { year: 4, challenge: 'auto', assist: false, autoJump: false, reducedMotion: false, sound: true, leftHanded: false, quality: 'auto' }, xp: 230, outfit: 'explorer', missionsCompleted: 2, bestCrystals: 30, mission: null, awarded: ['a', 'b'], seenIntro: true,
  skills: Object.fromEntries([sk('y3-times-tables', '3, 4 and 8 times tables', 3, { attempts: 4, independent: 3, hinted: 1 }), sk('y4-bridge-decimals', 'Adding decimals', 4, { attempts: 2, independent: 0, hinted: 1, coached: 1, revisit: true })]) });
const g = await open('phone', { save }), { p, st, shot, log } = g, c = checker('Menus, wardrobe and settings');
try {
  await click(p, 'wardrobe'); await p.waitForTimeout(500); await shot('phone-14-wardrobe'); await click(p, 'outfit-riftRanger'); await p.waitForTimeout(300); await shot('phone-15-wardrobe-locked');
  c.check('locked outfit cannot be worn', await p.$eval('[data-id=equip]', (b) => b.disabled));
  await click(p, 'outfit-skyScout'); await click(p, 'equip'); await p.reload(); await p.waitForSelector('body.ready'); c.check('earned outfit persists', (await st()).save.outfit === 'skyScout'); await shot('phone-16-home-scout');
  await click(p, 'settings'); await shot('phone-17-settings'); await click(p, 'tab-adults'); await shot('phone-18-adults');
  await p.click('summary:has-text("Open-source")'); await p.waitForFunction(() => document.querySelector('.notices')?.textContent.includes('three.js')); c.check('open-source notices can be read in the game', true);
  const tab2 = await g.ctx.newPage(); await tab2.addInitScript(() => sessionStorage.setItem('seeded', '1')); await tab2.goto(g.srv.url); await tab2.waitForSelector('body.ready'); const xp2 = () => tab2.evaluate(() => window.__rr.state().save.xp); const before = await xp2();
  await p.bringToFront(); await click(p, 'erase'); await click(p, 'confirm-erase'); const z = await st();
  c.check('delete removes everything', z.save.xp === 0 && Object.keys(z.save.skills).length === 0 && !(await p.evaluate(() => localStorage.getItem('riftrunners.save.v1')))?.includes('"xp":1'));
  await tab2.waitForTimeout(400); const after = await xp2(); await tab2.close({ runBeforeUnload: true }); await p.waitForTimeout(300);
  c.check('a second tab forgets deleted progress and does not bring it back', before === 230 && after === 0 && !(await p.evaluate(() => localStorage.getItem('riftrunners.save.v1')) ?? '').includes('"xp":230'), `${before} then ${after}`);
  await click(p, 'back'); await p.waitForTimeout(200); c.check('no errors in the console', log.errors.length === 0, log.errors.slice(0, 3).join(' | '));
} catch (e) { c.check('script finished', false, String(e.stack).slice(0, 700)); }
await g.close();
const t = await open('tablet', { save }); await t.shot('tablet-01-home'); await click(t.p, 'play'); await t.shot('tablet-02-missions'); await click(t.p, 'start'); await t.p.waitForFunction(() => window.__rr.state().screen === 'play');
for (const cp of [1, 4, 6]) { await t.p.evaluate((n) => window.__rr.warp(n), cp); await t.p.waitForTimeout(1500); await t.shot(`tablet-03-area-${cp}`); }
await t.p.evaluate(() => window.__rr.app.exitMission()); await click(t.p, 'wardrobe'); await t.p.waitForTimeout(400); await t.shot('tablet-04-wardrobe'); await click(t.p, 'back'); await click(t.p, 'settings'); await click(t.p, 'tab-adults'); await t.shot('tablet-05-adults');
c.check('tablet screens open without errors', !t.log.errors.length, t.log.errors.slice(0, 2).join(' | ')); await t.close(); c.end();
