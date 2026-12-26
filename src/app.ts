/** Ties simulation, drawing, sound, menus and saving together. The only module that knows about all of them. */
import { Sfx } from './audio/sfx';
import { Controls } from './input/controls';
import type { Question } from './maths/types';
import type { Platform } from './platform';
import { awardMission, defaultSave, equip, OUTFITS, parseSave, serialiseSave } from './progress';
import type { MissionReward, OutfitId, SaveData, Settings } from './progress/types';
import { Stage, type View } from './render/stage';
import { Mission, newMission, type AnswerResult, type Asked } from './sim/mission';
import type { Station } from './sim/level';
import { STEP, World } from './sim/world';
import { UI } from './ui/ui';

export type Screen = 'home' | 'missions' | 'play' | 'results' | 'wardrobe' | 'settings';
const HOME_SEED = 7;

export class App {
  readonly stage: Stage;
  readonly sfx = new Sfx();
  readonly ui: UI;
  readonly controls: Controls;
  save: SaveData = defaultSave();
  mission: Mission | null = null;
  screen: Screen = 'home';
  /** Results of the mission just finished (kept because awards are given only once). */
  reward: MissionReward | null = null;
  finishedMission: { results: NonNullable<SaveData['mission']>['results']; crystals: number; total: number; best: boolean } | null = null;
  modalName: string | null = null;
  portrait = false;
  speedup = 1;
  private userPaused = false;
  private last = 0; private acc = 0; private raf = 0; private hidden = false;
  private backdrop!: World;
  private building: Station | null = null;
  private endTimer = 0;
  private solvedNote = 0; private praise: (() => void) | null = null;
  /** Pause was asked for while the bridge was being shown. */
  private pauseAfter = false;
  private falls = { at: -1, n: 0, asked: false };
  private hintOverBridge = false;
  private idle = 0;

  constructor(private canvas: HTMLCanvasElement, root: HTMLElement, readonly platform: Platform) {
    this.save = this.stored = parseSave(this.platform.storage.load());
    const q = this.save.settings.quality;
    this.stage = new Stage(canvas, q === 'low' ? 'low' : 'high');
    this.ui = new UI(root, this);
    this.controls = new Controls(canvas, this.ui.pad, this.ui.knob, this.ui.jump);
    this.controls.onAction = () => this.act();
    this.controls.onPause = () => { if (this.screen === 'play') { if (this.modalName === 'pause') { if (this.ui.settingsOpen) this.ui.pauseMenu(); else this.resume(); } else if (this.modalName === 'hint') this.closeHint(this.hintOverBridge); else this.pause(); } };
    this.controls.onHint = () => this.hint();
  }

  async start(): Promise<void> {
    await Promise.race([Promise.all(['800 40px Barlow', '600 20px Barlow', '500 20px Barlow', "800 40px 'Barlow Condensed'"].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
    this.applySettings();
    this.backdrop = new World(HOME_SEED, { assist: false, autoJump: false });
    this.stage.load(this.backdrop);
    this.resize();
    this.stage.hero.dress(this.save.outfit);
    this.ui.pictures = { ...this.stage.portraits(OUTFITS.map((o) => o.id)), arena: this.stage.postcard(960, 540) };
    this.go('home');

    new ResizeObserver(() => this.resize()).observe(this.canvas);
    window.visualViewport?.addEventListener('resize', () => this.resize());
    addEventListener('pointerup', () => this.sfx.unlock()); addEventListener('keydown', () => this.sfx.unlock());
    this.platform.onExternalChange(() => { this.mission = null; this.save = this.stored = parseSave(this.platform.storage.load()); this.reward = null; this.finishedMission = null; this.backdrop = new World(HOME_SEED, { assist: false, autoJump: false }); this.stage.load(this.backdrop); this.ui.closeModal(); this.applySettings(); this.go('home'); });
    this.platform.onBlur(() => { this.controls.clear(); if (this.playing || this.modalName === 'testing') this.pause(); });
    this.platform.onSuspend(() => { this.hidden = true; this.controls.clear(); if (this.playing || this.modalName === 'testing') this.pause(); this.mission?.sync(); this.store(); void this.platform.storage.flush(); this.sfx.suspend(); cancelAnimationFrame(this.raf); });
    this.platform.onResume(() => { if (!this.hidden) return; this.hidden = false; this.last = 0; this.raf = requestAnimationFrame(this.frame); });
    this.canvas.addEventListener('webglcontextlost', () => {
      this.controls.clear(); if (this.playing) this.pause(); this.mission?.sync(); this.store(); this.ui.restoring(true);
      setTimeout(() => { if (this.stage.lost) this.ui.restoring(true, true); }, 5000);
    });
    this.canvas.addEventListener('webglcontextrestored', () => { this.stage.redrawSigns(); if (this.mission?.current) this.stage.showQuestion(this.mission.current); this.ui.restoring(false); this.ui.turnPrompt(this.portrait); });
    this.raf = requestAnimationFrame(this.frame);
    document.body.classList.add('ready');
  }

  // ------------------------------------------------------------------ settings and saving
  get calm(): boolean { return this.save.settings.reducedMotion || this.platform.prefersReducedMotion(); }
  private stored: SaveData | null = null;
  store(): void { if (this.save === this.stored) return; this.stored = this.save; this.platform.storage.save(serialiseSave(this.save)); }
  private commit = (s: SaveData): void => { this.save = s; this.store(); };
  change(patch: Partial<Settings>): void {
    const s = { ...this.save, settings: { ...this.save.settings, ...patch } };
    if (this.mission) this.mission.save = s;
    this.commit(s); this.applySettings();
  }
  private applySettings(): void {
    const s = this.save.settings;
    this.sfx.enabled = s.sound; this.stage.reducedMotion = this.calm;
    document.body.classList.toggle('calm', this.calm); document.body.classList.toggle('lefty', s.leftHanded);
    if (this.mission) this.mission.world.autoJump = s.autoJump;
    const q = s.quality === 'low' ? 'low' : 'high';
    if (q !== this.stage.quality) { this.stage.forceQuality(q); this.resize(); }
  }
  eraseAll(): void {
    this.platform.storage.clear();
    this.leaveMission(); this.save = this.stored = defaultSave(); this.reward = null; this.finishedMission = null;
    this.applySettings(); this.stage.hero.dress(this.save.outfit);
  }
  wear(id: OutfitId): void { this.commit(equip(this.save, id)); if (this.mission) this.mission.save = this.save; this.stage.hero.dress(this.save.outfit); }

  // ------------------------------------------------------------------ screens
  get playing(): boolean { return this.screen === 'play' && !this.paused; }
  get paused(): boolean { return this.userPaused || this.modalName !== null || this.portrait; }

  go(screen: Screen): void {
    this.screen = screen; this.modalName = null; this.userPaused = false; this.building = null;
    const v: View = screen === 'play' ? 'play' : screen === 'results' ? 'results' : screen === 'wardrobe' ? 'wardrobe' : 'home';
    if (v !== this.stage.view) this.stage.cut();
    this.stage.view = v; this.stage.hero.celebrate = screen === 'results' && !this.calm;
    if (screen === 'home' || screen === 'wardrobe') this.stage.hero.dress(this.save.outfit);
    this.controls.setEnabled(screen === 'play');
    this.ui.show(screen);
  }

  async begin(fresh: boolean): Promise<void> {
    this.platform.requestLandscape();
    await this.ui.loading(true);
    if (fresh || !this.save.mission) this.commit(newMission(this.save, this.platform.newId(), crypto.getRandomValues(new Uint32Array(1))[0]));
    this.openMission();
    await this.ui.loading(false);
  }
  private openMission(): void {
    this.mission = new Mission(this.save, this.commit);
    this.pauseAfter = false; this.praise = null; this.solvedNote = 0; this.reward = null; this.endTimer = 0; this.falls = { at: -1, n: 0, asked: false };
    this.stage.load(this.mission.world); this.stage.settle(this.mission.world);
    if (!this.save.seenIntro) { this.commit({ ...this.save, seenIntro: true }); this.mission.save = this.save; }
    this.go('play');
  }
  private leaveMission(): void {
    if (!this.mission) return;
    this.mission = null;
    this.backdrop = new World(HOME_SEED, { assist: false, autoJump: false }); this.stage.load(this.backdrop);
  }
  pause(): void { if (this.screen === 'play' && this.modalName === 'testing') { this.pauseAfter = true; return; } if (this.screen !== 'play' || this.modalName) return; this.userPaused = true; this.modalName = 'pause'; this.controls.setEnabled(false); this.ui.pauseMenu(); }
  resume(): void { this.userPaused = false; this.modalName = null; this.building = null; this.ui.closeModal(); this.controls.setEnabled(true); }
  /** Leave with progress kept; the mission can be continued from the last checkpoint. */
  exitMission(): void { this.mission?.sync(); this.leaveMission(); this.go('home'); }
  exitResults(): void { this.leaveMission(); this.go('home'); }

  /** Several falls in the same place: offer easier movement. The maths is not changed. */
  private offerHelp(): void { this.falls.asked = true; this.falls.n = 0; this.modalName = 'help'; this.controls.setEnabled(false); this.ui.help(); }
  acceptHelp(): void {
    this.mission!.sync(); this.change({ assist: true, autoJump: true });
    this.openMission(); // same course and checkpoint, rebuilt with wider, slower platforms
    this.falls.asked = true;
  }

  // ------------------------------------------------------------------ puzzles
  act(): void {
    const m = this.mission; if (!m || !this.playing || !m.current) return;
    const s = m.current.station, spot = m.world.reachable(s);
    if (spot < 0) return;
    this.sfx.play('tap');
    if (s.mechanic === 'bridge') { this.building = s; this.modalName = 'bridge'; this.controls.setEnabled(false); this.ui.bridge(m.current); return; }
    const asked = m.current;
    this.handle(asked, m.answer(spot), spot);
  }
  hint(): void {
    const m = this.mission; if (!m?.current || (!this.playing && this.modalName !== 'bridge')) return;
    m.hint(); const back = this.hintOverBridge = this.modalName === 'bridge';
    this.modalName = 'hint'; this.controls.setEnabled(false); this.ui.hint(m.current, back);
  }
  closeHint(toBridge: boolean): void {
    if (toBridge && this.mission?.current) { this.modalName = 'bridge'; this.ui.bridge(this.mission.current); } else this.resume();
  }
  testBridge(): void {
    const m = this.mission!, asked = m.current!, r = m.testBridge();
    if (r.check && r.check.reason !== 'empty') this.stage.showBridge(asked.station, asked.question as never, asked.pieces, Math.min(1.6, r.check.ratio));
    this.handle(asked, r, 0);
  }
  private handle(asked: Asked, r: AnswerResult, option: number): void {
    const m = this.mission!, s = asked.station, w = m.world;
    if (r.kind === 'correct') {
      this.sfx.play('right');
      this.stage.markRight(s, option, solved(asked.question), r.stationDone);
      if (s.mechanic === 'bridge') this.watchBridge(() => this.resume());
      this.solvedNote = 7;
      // On the platforms the arch completes the sum first; the words follow once it has been seen.
      if (s.mechanic === 'paths' && this.ui.sumOnArch) { this.stage.admire(s); this.ui.question(null); this.praise = () => this.ui.solved(asked, r.outcome); } else { this.praise = null; this.ui.solved(asked, r.outcome); }
      return;
    }
    this.sfx.play('wrong');
    const next = () => {
      if (r.kind === 'coach') { this.modalName = 'coach'; this.controls.setEnabled(false); this.ui.coach(asked, r.feedback); }
      else if (s.mechanic === 'bridge') { this.modalName = 'bridge'; this.ui.bridge(asked, r.feedback); }
    };
    if (s.mechanic === 'bridge') {
      if (r.check?.reason === 'empty') return next();
      this.ui.question(asked); this.watchBridge(() => { if (w.states[s.id].phase === 'open') this.stage.clearBridge(s); next(); });
      return;
    }
    this.stage.markWrong(s, option);
    if (r.kind === 'coach') next(); else this.ui.question(asked);
  }
  /** Clear the panel for a moment so the pieces can be seen landing in the gap. */
  private watchBridge(then: () => void): void {
    const m = this.mission; this.ui.closeModal(); this.modalName = 'testing'; this.watching = 2.6; this.afterWatch = () => { const p = this.pauseAfter; this.pauseAfter = false; if (this.mission !== m) return; then(); if (p) this.pause(); };
  }
  private watching = 0; private afterWatch: () => void = () => {};
  /** Worked example closed: a new, gentler question of the same kind. */
  coached(): void {
    const m = this.mission!; const a = m.afterCoaching(); this.present(a);
    if (a.station.mechanic === 'bridge') { this.stage.clearBridge(a.station); this.building = a.station; this.modalName = 'bridge'; this.ui.bridge(a); } else this.resume();
    this.ui.question(a);
  }
  private present(a: Asked): void {
    if (a.question.mechanic !== 'bridge') this.stage.setLabels(a.station, a.question.options.map((o) => o.label));
    this.stage.showQuestion(a);
  }

  // ------------------------------------------------------------------ main loop
  private frame = (now: number): void => {
    if (this.hidden) return;
    this.raf = requestAnimationFrame(this.frame);
    const ms = this.last ? now - this.last : 16; this.last = now;
    const dt = Math.min(0.1, ms / 1000);
    if (this.playing) {
      this.acc = Math.min(this.acc + dt * this.speedup, 0.1 * this.speedup);
      while (this.acc >= STEP && this.playing) { this.acc -= STEP; this.tick(); }
      if (ms < 250 && this.save.settings.quality === 'auto' && this.stage.watchSpeed(ms)) this.resize();
    } else this.acc = 0;
    if (this.watching > 0 && (this.watching -= dt) <= 0) { const f = this.afterWatch; this.afterWatch = () => {}; if (this.modalName === 'testing') f(); }
    const m = this.mission, act = m && this.screen === 'play' ? m.current?.station ?? null : null, spot = act && m ? m.world.reachable(act) : -1;
    if (this.screen === 'play' && m) {
      const l = this.controls.takeLook(); this.stage.turnCamera(l.x, l.y);
      const o = m.current?.question;
      this.ui.below(!!act && m.world.player.y < act.y - 1.6); this.stage.strip = this.ui.stripDepth();
      this.ui.sumInWorld(!!act && act.mechanic === 'paths' && this.stage.sumInView(act.id));
      this.ui.hud(m.resolvedCount, m.world.got.size, spot < 0 || !o || !this.playing ? null : o.mechanic === 'bridge' ? 'Build bridge' : o.mechanic === 'gate' ? `Give ${o.options[spot].label}` : `Choose ${o.options[spot].label}`, this.tipFor(m.world));
    }
    // Save battery: nothing is drawn behind the turn-your-device screen, and still scenes run at half rate.
    this.idle += dt;
    if (this.portrait || (!this.playing && this.modalName !== 'testing' && this.modalName !== 'bridge' && this.idle < 0.03)) return;
    this.stage.update(this.playing ? dt : Math.min(0.1, this.idle), act, spot, this.building); this.idle = 0;
    this.stage.render();
  };

  private tick(): void {
    const m = this.mission!, w = m.world, c = this.controls.read(), a = this.stage.viewYaw, jump = this.controls.takeJump();
    w.step({ x: Math.cos(a) * c.x + Math.sin(a) * c.y, z: Math.sin(a) * c.x - Math.cos(a) * c.y, jumpPressed: jump, jumpHeld: c.jumpHeld });
    for (const e of w.events.splice(0)) {
      if (e.type === 'land') { this.stage.touchdown(e.speed); if (e.speed > 5) this.sfx.play('land');  }
      else if (e.type === 'crystal') { this.sfx.play('crystal'); this.stage.gemTaken(e.id); }
      else if (e.type === 'checkpoint') { m.sync(); this.sfx.play('checkpoint'); const k = w.level.checkpoints[e.id]; this.stage.burst(k.x, k.y + 0.3, k.z, 14, ['#5ff5e2', '#ffffff'], 3, 3); }
      else if (e.type === 'fall') { if (this.solvedNote > 0 && !m.current) { this.solvedNote = 0; this.praise = null; } if (this.falls.at !== w.checkpoint) { this.falls.at = w.checkpoint; this.falls.n = 0; } this.falls.n++; }
      else if (e.type === 'rescued') { this.stage.cut(); if (this.falls.n >= 3 && !this.falls.asked && !(this.save.settings.assist && this.save.settings.autoJump)) this.offerHelp(); }
      else if (e.type === 'passed') { m.passed(e.station); this.praise = null; this.ui.question(null); }
      else if (e.type === 'jump' || e.type === 'spring' || e.type === 'bump' || e.type === 'glide') this.sfx.play(e.type);
      else if (e.type === 'portal') { this.sfx.play('portal'); this.endTimer = 3.2; this.stage.burst(w.player.x, w.player.y + 1, w.player.z, 40, ['#5ff5e2', '#F6B749', '#ffffff'], 6, 3); }
    }
    if (this.solvedNote > 0) this.solvedNote -= STEP;
    if (this.praise && this.solvedNote < 5.3) { this.praise(); this.praise = null; }
    const s = w.activeStation();
    if (s) {
      // After a correct first step, let the explanation be read before the next question appears.
      if (m.current?.station.id !== s.id && this.solvedNote < 4.2) { const q = m.ask(s); this.present(q); this.ui.question(q); this.solvedNote = 0; }
      else if (m.current?.station.id === s.id) this.ui.questionVisible(true);
    } else if (m.current) this.ui.questionVisible(false);
    if (this.solvedNote <= 0 && !m.current) this.ui.question(null);
    if (this.endTimer > 0) {
      const was = this.endTimer, P = w.level.portal; this.endTimer = jump ? 0 : was - STEP; // jump skips ahead
      for (const t of [2.4, 1.5]) if (was > t && this.endTimer <= t) this.stage.burst(P.x, P.y + 3, P.z, 34, ['#5ff5e2', '#F6B749', '#ffffff', '#c3a6ff'], 6.5, 3);
      if (this.endTimer <= 0) this.finish();
    }
  }
  private finish(): void {
    const m = this.mission!; m.sync();
    const crystals = m.world.got.size, results = m.save.mission!.results, best = crystals > m.save.bestCrystals;
    const { save, reward } = awardMission(m.save, crystals);
    this.commit({ ...save, mission: null }); m.save = this.save;
    this.reward = reward; this.finishedMission = { results, crystals, total: m.world.level.crystals.length, best };
    this.go('results');
  }
  private tipFor(w: World): string | null {
    if (w.finished) return 'You did it! The energy core is glowing again.';
    const p = w.player, t = w.level.tips.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r);
    if (!t || p.rescue > 0) return null;
    const touch = this.controls.touchSeen || matchMedia('(pointer: coarse)').matches;
    const J = touch ? 'Jump' : 'Space';
    return { move: touch ? 'Slide your thumb to run' : 'Run with W A S D or the arrow keys', jump: `Press ${J} to leap across the gap`, glide: `Jump, then hold ${J} to glide!`, spring: 'Step on the purple spring pads', rift: 'Rift tiles fade in and out. Watch, then go!', mover: 'Wait for the platform, then jump', sweeper: 'Hop over the turning beam', lift: 'Ride the lift up' }[t.text];
  }
  resize(): void {
    const w = this.canvas.clientWidth || innerWidth, hh = this.canvas.clientHeight || innerHeight;
    const portrait = hh > w * 1.02 && w < 1100;
    if (portrait !== this.portrait) { this.portrait = portrait; this.controls?.clear(); this.ui.turnPrompt(portrait); if (portrait && this.screen === 'play') this.pause(); }
    this.stage.resize(w, hh, devicePixelRatio || 1); this.idle = 1; // draw straight away
  }
  /** Test build only: used by testhooks for screenshots of later areas. */
  warp(cp: number): void {
    if (import.meta.env.MODE !== 'test' || !this.save.mission) return;
    const L = this.mission!.world.level;
    this.commit({ ...this.save, mission: { ...this.save.mission, checkpoint: cp, resolved: L.stations.map((s) => s.exitCheckpoint <= cp) } });
    this.openMission();
  }
}
/** The sign once solved: "8 × 4 = ?" becomes "8 × 4 = 32". */
function solved(q: Question): string {
  if (q.mechanic === 'bridge') return `${q.targetLabel} ✓`;
  const a = q.options.find((o) => o.correct)!.label;
  return q.sign.includes('?') ? q.sign.replace('?', a) : a;
}
