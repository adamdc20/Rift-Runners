/** The first maths challenge, pause menu and in-mission settings, as a phone and a tablet player see them. */
import { open, click, checker } from './lib.mjs';
const c = checker('First challenge, pause and settings');
const stand = async (p, f, r) => { await p.evaluate(([f, r]) => { window.__rr.warp(1); const w = window.__rr.app.mission.world, k = w.level.checkpoints[1], a = k.a; w.player.x = k.x + Math.sin(a) * f + Math.cos(a) * r; w.player.z = k.z - Math.cos(a) * f + Math.sin(a) * r; }, [f, r]); await p.waitForFunction(() => window.__rr.state().question); await p.waitForTimeout(2200); };
/** Whatever the strip and the arch are doing, the sum must be readable in exactly one of them, and the whole question somewhere. */
const reading = (p) => p.evaluate(() => { const card = document.querySelector('#question'), q = window.__rr.state().question, on = card.classList.contains('on'), world = card.classList.contains('world'), s = card.querySelector('.q-sign')?.getBoundingClientRect();
  const st = window.__rr.app.stage, arch = [...st.signs.values()][0].q.mesh; return { world, arch: arch.visible && arch.material.opacity > 0.9, strip: on && !!s && s.width > 20, bare: card.classList.contains('bare'), prompt: !!card.querySelector('.q-prompt'), sign: q.sign, inside: (() => { const r = card.getBoundingClientRect(), h = document.querySelector('[data-id="hint"]').getBoundingClientRect(), l = document.querySelector('.stat').getBoundingClientRect(); return r.right <= h.left + 1 && r.left >= l.right - 1; })() }; });
for (const [device, year] of [['phone', 3], ['phone', 6], ['tablet', 4]].filter(([d, y]) => !process.argv[2] || process.argv[2] === `${d}${y}`)) {
  const g = await open(device, { seed: 4 + year }), { p } = g;
  await click(p, 'play'); await click(p, `year-${year}`); await click(p, 'start'); await p.waitForFunction(() => window.__rr.state().screen === 'play');
  const seen = [];
  for (const [f, r] of [[2.2, 0], [11.4, -5.6], [11.4, 0], [11.4, 5.6]]) { await stand(p, f, r); seen.push(await reading(p)); }
  c.check(`${device} Year ${year}: the sum is readable once, on the arch or in the strip, everywhere a child stands`, seen.every((s) => (s.world ? s.arch && !s.strip : s.strip) && (s.bare || s.prompt)), JSON.stringify(seen.map((s) => (s.world ? 'arch' : 'strip'))));
  c.check(`${device} Year ${year}: the strip clears the other buttons`, seen.every((s) => s.bare || s.inside));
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
    await click(p, 'settings-done'); await p.waitForTimeout(400); await click(p, 'resume'); await p.waitForTimeout(300); c.check('Resume carries on', await p.evaluate(() => window.__rr.app.playing));
  }
  c.check(`${device} Year ${year}: no errors in the console`, g.log.errors.length === 0, g.log.errors.join().slice(0, 200)); await g.close();
}
c.end();
