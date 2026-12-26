/** The first maths challenge, pause menu and in-mission settings, as a phone and a tablet player see them. */
import { open, click, checker } from './lib.mjs';
const c = checker('First challenge, pause and settings');
const stand = async (p, f, r) => { await p.evaluate(([f, r]) => { window.__rr.warp(1); const w = window.__rr.app.mission.world, k = w.level.checkpoints[1], a = k.a; w.player.x = k.x + Math.sin(a) * f + Math.cos(a) * r; w.player.z = k.z - Math.cos(a) * f + Math.sin(a) * r; }, [f, r]); await p.waitForFunction(() => window.__rr.state().question); await p.waitForTimeout(2200); };
/** Whatever the strip and the arch are doing, the sum must be readable in exactly one of them, and the whole question somewhere. */
const reading = (p) => p.evaluate(() => { const card = document.querySelector('#question'), q = window.__rr.state().question, on = card.classList.contains('on'), world = card.classList.contains('world'), s = card.querySelector('.q-sign')?.getBoundingClientRect();
  const st = window.__rr.app.stage, arch = [...st.signs.values()][0].q.mesh; return { world, arch: arch.visible && arch.material.opacity > 0.9, strip: on && !!s && s.width > 20, bare: card.classList.contains('bare'), prompt: !!card.querySelector('.q-prompt'), sign: q.sign, inside: (() => { const r = card.getBoundingClientRect(), h = document.querySelector('[data-id="hint"]').getBoundingClientRect(), l = document.querySelector('.stat').getBoundingClientRect(); return r.right <= h.left + 1 && r.left >= l.right - 1; })() }; });
for (const [device, year] of [['phone', 3], ['phone', 6], ['tablet', 4]].filter(([d, y]) => !process.argv[2] || process.argv[2] === `${d}${y}`)) {
  const g = await open(device, { seed: year === 6 ? 4 : 4 + year }), { p } = g;
  await click(p, 'play'); await click(p, `year-${year}`); await click(p, 'start'); await p.waitForFunction(() => window.__rr.state().screen === 'play');
  const seen = [];
  for (const [f, r] of [[2.2, 0], [11.4, -5.6], [11.4, 0], [11.4, 5.6]]) { await stand(p, f, r); seen.push(await reading(p)); }
  c.check(`${device} Year ${year}: the sum is readable once, on the arch or in the strip, everywhere a child stands`, seen.every((s) => (s.world ? s.arch && !s.strip : s.strip) && (s.bare || s.prompt)), JSON.stringify(seen.map((s) => (s.world ? 'arch' : 'strip'))));
  c.check(`${device} Year ${year}: the strip clears the other buttons`, seen.every((s) => s.bare || s.inside));
  // Give each wrong answer in turn with the longest feedback, then the right one: nothing may cover what the child needs to read.
  const boxes = () => p.evaluate(() => { const a = window.__rr.app, S = a.stage, cam = S.camera, W = innerWidth, H = innerHeight, sg = [...S.signs.values()][0];
    const box = (m, w, h) => { const c = [-1, 1].flatMap((x) => [-1, 1].map((y) => { const v = m.position.clone().set(x * w, y * h, 0).applyMatrix4(m.matrixWorld).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; })); return { l: Math.min(...c.map((q) => q[0])), r: Math.max(...c.map((q) => q[0])), t: Math.min(...c.map((q) => q[1])), b: Math.max(...c.map((q) => q[1])) }; };
    const card = document.querySelector('#question'), r = card.classList.contains('on') && !(card.classList.contains('world') && card.classList.contains('bare')) ? card.getBoundingClientRect() : null, hit = (o) => !!r && o.l < r.right - 2 && o.r > r.left + 2 && o.t < r.bottom - 2 && o.b > r.top + 2;
    const inner = (g, w, h) => box(g.mesh, w * 0.4, h * 0.36); return { answers: sg.a.some((g) => hit(inner(g, 4.1, 2.25))), sum: hit(inner(sg.q, 8.4, 2.8)), arch: sg.q.mesh.material.opacity, world: card.classList.contains('world'), strip: r && Math.round(r.height), text: sg.q.text, y: +a.mission.world.player.y.toFixed(1) }; });
  await stand(p, 11.4, 0); await p.evaluate(() => { const a = window.__rr.app, m = a.mission, q = m.current.question; for (const o of q.options) o.feedback = 'Check the place value of each digit. Did every digit move the same number of places?'; const i = q.options.findIndex((o) => !o.correct); a.handle(m.current, m.answer(i), i); });
  const top = await p.evaluate(() => window.__rr.app.mission.world.level.stations[0].y); let clear = true; const trail = []; for (let i = 0; i < 6; i++) { await p.waitForTimeout(350); const b = await boxes(); trail.push([b.answers, b.sum && b.world, b.strip, b.y]); clear &&= b.y < top - 1.6 || (!b.answers && !(b.sum && b.world)); }
  const back = () => p.evaluate(() => { const w = window.__rr.app.mission.world, k = w.level.checkpoints[1]; w.player.x = k.x; w.player.z = k.z; w.player.y = k.y + 0.2; w.player.vy = 0; });
  await back(); await p.waitForTimeout(1800); { const b = await boxes(); trail.push([b.answers, b.sum && b.world, b.strip, b.y]); clear &&= !b.answers && !(b.sum && b.world); }
  c.check(`${device} Year ${year}: feedback never covers an answer or the sum on the arch`, clear, JSON.stringify(trail));
  c.check(`${device} Year ${year}: the wording is there again back at the top after a mistake`, await p.evaluate(() => { const q = document.querySelector('#question'); return q.classList.contains('world') && !q.querySelector('.q-prompt') || (q.querySelector('.q-prompt')?.offsetHeight ?? 1) > 0; }));
  await stand(p, 11.4, 0); await p.evaluate(() => { const a = window.__rr.app, m = a.mission, i = m.current.question.options.findIndex((o) => o.correct); a.handle(m.current, m.answer(i), i); });
  await p.waitForTimeout(1000); const won = await boxes(); await p.waitForTimeout(2300); const after = await boxes(), praise = await p.evaluate(() => document.querySelector('#question').classList.contains('solved'));
  c.check(`${device} Year ${year}: the finished sum is seen uncovered for a second, then praised`, !won.sum && won.arch > 0.9 && !won.text.includes('?') && praise && !after.sum, won.text);
  // Run on past the arch: its sign must never fill the picture or stand between the camera and the explorer.
  await p.evaluate(() => { window.__rr.app.stage.linger = null; }); let worst = 0;
  for (let f = 11; f < 34; f += 1.5) { await p.evaluate((f) => { const w = window.__rr.app.mission.world, k = w.level.checkpoints[1], a = k.a; w.player.x = k.x + Math.sin(a) * f; w.player.z = k.z - Math.cos(a) * f; w.player.y = k.y + 2.5; w.player.vy = 0; }, f); await p.waitForTimeout(230);
    const size = await p.evaluate(() => { const S = window.__rr.app.stage, s = [...S.signs.values()][0], q = s.q.mesh, d = q.position.distanceTo(S.camera.position); const v = q.position.clone().project(S.camera); const tall = 1.5 / d / Math.tan(S.camera.fov * Math.PI / 360); return s.board.visible && v.z < 1 && Math.abs(v.y) < 1 + tall ? tall : 0; }); worst = Math.max(worst, size); }
  c.check(`${device} Year ${year}: the solved sign lifts out of the way`, worst < 0.3, `at most ${Math.round(worst * 100)}% of the height`);
  await stand(p, 2.2, 0);
  if (year === 3) {
    const same = await p.evaluate(() => { const a = window.__rr.app, L = a.mission.world.level, st = L.stations[0], S = a.stage;
      const print = (g) => { let n = 0, sum = 0; g.traverse((o) => { const m = o.geometry; if (!m) return; for (const k of ['position', 'color']) for (const v of m.attributes[k].array) { n++; sum = (sum * 31 + Math.round(v * 1e4)) % 1000000007; } }); return `${n}:${sum}`; };
      const pads = st.answerIds.map((id) => print(S.dyn.find((d) => d.s.id === id).g)), slabs = S.signs.get(st.id).slabs.map(print); return new Set(pads).size === 1 && new Set(slabs).size === 1 && pads.length === 3 && slabs.length === 3; });
    c.check('the three answer platforms and slabs are identical apart from the number', same);
    await click(p, 'pause'); const menu = await p.evaluate(() => [...document.querySelectorAll('#modal button')].map((b) => b.textContent)), words = await p.evaluate(() => document.querySelector('#modal').innerText);
    c.check('pause offers Resume, Settings and Save and exit, with no toggles or reassurance', JSON.stringify(menu) === '["Resume","Settings","Save and exit"]' && !/take your time|safe/i.test(words), menu.join(' / '));
    await p.waitForTimeout(400); await click(p, 'pause-settings');
    const big = await p.evaluate(() => [...document.querySelectorAll('#modal button')].every((b) => b.getBoundingClientRect().height >= 44)); c.check('settings targets are at least 44 px high', big);
    await p.waitForTimeout(400); for (const k of ['autoJump', 'sound', 'reducedMotion']) await click(p, k);
    const s = await p.evaluate(() => { const a = window.__rr.app; return { auto: a.mission.world.autoJump, set: a.save.settings, calm: a.stage.reducedMotion, playing: a.playing, screen: a.screen }; });
    c.check('automatic jumping, sound and less movement change at once without leaving the mission', s.auto && !s.set.sound && s.set.reducedMotion && s.calm && s.screen === 'play' && !s.playing);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); c.check('Escape in settings goes back to the pause menu', (await p.evaluate(() => document.querySelector('#modal h2')?.textContent)) === 'Paused'); await click(p, 'pause-settings'); await p.waitForTimeout(400);
    await click(p, 'settings-done'); await p.waitForTimeout(400); await click(p, 'resume'); await p.waitForTimeout(300); c.check('Resume carries on', await p.evaluate(() => window.__rr.app.playing));
  }
  // The longest wording in the game must fit between the two top corners on every screen size.
  await p.evaluate(() => window.__rr.app.stage && window.__rr.app.resume()); await stand(p, 2.2, 0);
  for (const [w, hh] of device === 'phone' ? [[667, 375], [844, 340], [932, 430]] : [[1024, 768], [1180, 820]]) { await p.setViewportSize({ width: w, height: hh }); await p.waitForTimeout(250);
    const fit = await p.evaluate(() => { const ui = window.__rr.app.ui, a = window.__rr.app.mission.current ?? null; if (!a) return 'no question'; const q = { ...a.question, prompt: 'An energy store has 1,700 units. It fills 4 robots with 250 units each. How many units of energy are left in the store?' }; ui.hud(3, 88, null, null); ui.question({ ...a, question: q });
      const r = (s) => document.querySelector(s).getBoundingClientRect(), c = r('#question'), l = r('.stat'), t = r('[data-id="hint"]'); ui.question(a); return c.left >= l.right && c.right <= t.left ? true : `${l.right}|${c.left}-${c.right}|${t.left}`; }); c.check(`${w}x${hh}: a long question fits between the corners`, fit === true, String(fit)); }
  c.check(`${device} Year ${year}: no errors in the console`, g.log.errors.length === 0, g.log.errors.join().slice(0, 200)); await g.close();
}
c.end();
