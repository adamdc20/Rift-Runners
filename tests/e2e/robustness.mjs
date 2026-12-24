// Interruptions, odd inputs and damaged saves. Short checks only; the full missions live in the other scripts.
import { open, click, touchDriver, checker, DEVICES } from './lib.mjs';
const c = checker('Interruptions and recovery');
const play = async (g) => { await click(g.p, 'play'); await click(g.p, (await g.p.$('[data-id=start]')) ? 'start' : 'continue'); await g.p.waitForFunction(() => window.__rr.state().screen === 'play'); await g.p.waitForTimeout(400); };
const speed = async (g) => { const s = (await g.st()).player; return Math.hypot(s.vx, s.vz); };
async function run(name, f, ...a) { const g = await open(...a); try { await f(g); } catch (e) { c.check(`${name}: finished`, false, String(e.stack).slice(0, 400)); } c.check(`${name}: no console errors`, !g.log.errors.length, g.log.errors.slice(0, 2).join(' | ')); await g.close(); }
await Promise.all([
  run('touch', async (g) => {
    const { p, st } = g; await play(g); const d = await touchDriver(p);
    await d.drive({ x: 0, y: 1 }); await p.waitForTimeout(700); c.check('stick moves the explorer', (await speed(g)) > 3);
    await d.cancel(); await p.waitForTimeout(700); c.check('cancelled touch stops the explorer', (await speed(g)) < 0.5);
    await d.drive({ x: 0, y: -1 }); await p.waitForTimeout(300); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
    c.check('portrait shows the turn message and pauses', (await st()).paused && await p.isVisible('.turn')); await d.cancel();
    await g.shot('phone-20-portrait'); await p.setViewportSize(DEVICES.phone.viewport); await p.waitForTimeout(500);
    c.check('turning back leaves a pause menu, nothing stuck', (await st()).modal === 'pause' && !(await p.isVisible('.turn'))); await click(p, 'resume'); await p.waitForTimeout(500); c.check('no stuck movement after rotation', (await speed(g)) < 0.5);
    c.check('page does not scroll', await p.evaluate(() => scrollY === 0 && document.documentElement.scrollHeight <= innerHeight + 1));
    const small = await p.evaluate(() => [...document.querySelectorAll('#hud button, #hud [role=button]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.width < 44 || r.height < 44); }).length); c.check('game controls are at least 44 px', small === 0);
  }, 'phone'),
  run('focus', async (g) => {
    const { p, st } = g; await play(g); await p.keyboard.down('KeyW'); await p.waitForTimeout(400);
    await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await p.waitForTimeout(200); c.check('losing focus pauses', (await st()).modal === 'pause');
    await click(p, 'resume'); await p.waitForTimeout(600); c.check('held key is forgotten after focus loss', (await speed(g)) < 0.5); await p.keyboard.up('KeyW');
    await p.keyboard.press('Escape'); c.check('Escape pauses', (await st()).modal === 'pause'); await p.keyboard.press('Escape'); c.check('Escape resumes', !(await st()).modal);
    await p.evaluate(() => { const e = document.getElementById('view').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__lose = e; e.loseContext(); }); await p.waitForTimeout(400); c.check('graphics loss pauses with a message', (await st()).paused && await p.isVisible('#cover.on'));
    await p.evaluate(() => window.__lose.restoreContext()); await p.waitForTimeout(900); c.check('graphics come back', !(await p.isVisible('#cover.on')) && !(await p.evaluate(() => window.__rr.app.stage.lost))); await click(p, 'resume'); await p.waitForTimeout(300); await g.shot('desktop-10-after-restore');
    g.log.errors = g.log.errors.filter((e) => !/Context Lost|Context Restored|context lost/i.test(e));
  }, 'desktop'),
  run('damaged save', async (g) => { const { p, st } = g; const s = await st(); c.check('damaged save starts cleanly', s.screen === 'home' && s.save.xp === 0); await play(g); c.check('and can play', (await st()).screen === 'play'); }, 'smallPhone', { save: '{"version":1,"xp":"lots","settings":{"year":99},"mission":{"seed":' }),
]);
c.end();
