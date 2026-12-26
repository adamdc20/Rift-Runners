/** All menus, the heads-up display and maths panels, as ordinary accessible HTML. */
import type { App, Screen } from '../app';
import type { BridgeQuestion } from '../maths/types';
import { topicsFor } from '../maths';
import { confidence, isUnlocked, levelInfo, OUTFITS } from '../progress';
import type { Outcome, OutfitId, Settings } from '../progress/types';
import type { Asked } from '../sim/mission';
import { btn, h, icon, tap } from './dom';
import { mathsText, renderScaffold } from './scaffold';

const YEARS = [3, 4, 5, 6] as const;
const AGES = { 3: 'ages 7–8', 4: 'ages 8–9', 5: 'ages 9–10', 6: 'ages 10–11' } as const;

export class UI {
  readonly pad = h('div', { id: 'pad', 'aria-hidden': 'true' });
  readonly knob = h('div', { class: 'knob' });
  readonly jump = h('div', { id: 'jump', role: 'button', 'aria-label': 'Jump' }, icon('jump'));
  pictures: Record<string, string> = {};
  private screenEl = h('div', { id: 'screen' });
  private hudEl!: HTMLElement;
  private modalEl = h('div', { id: 'modal' });
  private cover = h('div', { id: 'cover' });
  private card = h('section', { id: 'question', 'aria-live': 'polite' });
  private action = h('button', { id: 'action', type: 'button' });
  private tip = h('div', { id: 'tip', role: 'status' });
  private prog = h('div', { class: 'pips', role: 'img' }, ...[0, 1, 2, 3, 4].map(() => h('i'))); private gems = h('span');
  private hintBtn!: HTMLButtonElement; private world = false;
  private was = '';
  private wardrobePick: OutfitId | null = null;

  constructor(root: HTMLElement, private app: App) {
    this.pad.append(h('div', { class: 'ring' }, ...['up', 'down', 'left', 'right'].map((d) => h('i', { class: d }))), this.knob);
    for (const [n, f] of Object.entries(tap(() => app.act()))) this.action.addEventListener(n, f);
    this.hudEl = h('div', { id: 'hud' },
      this.pad, this.jump,
      h('div', { class: 'stat' }, this.prog, h('div', { role: 'img', 'aria-label': 'Crystals' }, icon('gem'), this.gems)),
      h('div', { class: 'hud-right' }, this.hintBtn = btn('btn-hint', 'Hint', 'bulb', () => app.hint(), { id: 'hint' }), btn('btn-square', 'Pause', 'pause', () => app.pause(), { iconOnly: true, id: 'pause' })),
      this.card, this.tip, this.action);
    root.append(this.hudEl, this.screenEl, this.modalEl, this.cover);
    root.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('button') && (e.target as HTMLElement).closest('button') !== this.action) app.sfx.play('tap'); });
  }

  // ------------------------------------------------------------------ screens
  show(s: Screen): void {
    if (document.body.dataset.screen !== s) this.settle();
    document.body.dataset.screen = s; this.closeModal(); this.screenEl.replaceChildren();
    this.was = ''; this.question(null); this.action.classList.remove('on'); this.tip.classList.remove('on');
    if (s === 'play') return;
    this.screenEl.append({ home: () => this.home(), missions: () => this.missions(), results: () => this.results(), wardrobe: () => this.wardrobe(), settings: () => this.settings() }[s]());
    this.screenEl.scrollTop = 0;
  }
  /** Ignore the second half of a double tap, which would land on whatever has just appeared. */
  private settle(): void { document.body.classList.add('settling'); clearTimeout(this.settling); this.settling = window.setTimeout(() => document.body.classList.remove('settling'), 350); }
  private settling = 0;
  private title(text: string, back = true): HTMLElement {
    return h('header', { class: 'bar' }, back ? btn('btn-square', 'Back', 'back', () => this.app.go('home'), { iconOnly: true, id: 'back' }) : null, h('h1', { class: 'plate' }, text));
  }
  private home(): HTMLElement {
    const m = this.app.save.mission;
    return h('main', { class: 'home' },
      h('h1', { class: 'logo', 'aria-label': 'Rift Runners' }, h('span', { 'aria-hidden': 'true' }, 'RIFT'), h('span', { 'aria-hidden': 'true' }, 'RUNNERS')),
      h('nav', { class: 'home-nav' },
        btn('btn-main btn-xl', 'PLAY', 'next', () => this.app.go('missions'), { iconAfter: true, id: 'play' }),
        m ? h('p', { class: 'home-note' }, `Mission saved: ${m.resolved.filter(Boolean).length} of 5 puzzles solved`) : null,
        h('div', { class: 'row' }, btn('btn-dark', 'Wardrobe', 'hanger', () => { this.wardrobePick = null; this.app.go('wardrobe'); }, { id: 'wardrobe' }), btn('btn-dark', 'Settings', 'sliders', () => this.app.go('settings'), { id: 'settings' }))));
  }
  private missions(): HTMLElement {
    const { app } = this, s = app.save, m = s.mission;
    const redraw = () => { const id = (document.activeElement as HTMLElement | null)?.dataset.id; this.show('missions'); if (id) this.screenEl.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus(); };
    const choice = <K extends keyof Settings>(key: K, v: Settings[K], label: string, sub?: string) => {
      const b = btn(`seg ${s.settings[key] === v ? 'on' : ''}`, label, null, () => { app.change({ [key]: v } as Partial<Settings>); redraw(); }, { pressed: s.settings[key] === v, id: `${key}-${v}` });
      if (sub) b.append(h('small', {}, sub)); return b;
    };
    return h('main', { class: 'missions' }, this.title('Choose your mission'),
      h('div', { class: 'mission-grid' },
        h('section', { class: 'arena' },
          h('img', { src: this.pictures.arena, alt: 'The Sky Ruins: floating stone islands, arches and gardens' }),
          h('div', { class: 'arena-text' }, h('h2', {}, 'Sky Ruins'), h('ul', {}, h('li', {}, icon('flag'), 'Solve 5 rift puzzles'), h('li', {}, icon('gem'), 'Collect crystals on the way'), h('li', {}, icon('star'), 'Bring back the portal’s energy')))),
        h('section', { class: 'panel options' },
          h('h2', {}, 'Maths year'),
          h('div', { class: 'segs' }, ...YEARS.map((y) => choice('year', y, `Year ${y}`, AGES[y]))),
          h('h2', {}, 'Challenge'),
          h('div', { class: 'segs' }, choice('challenge', 'gentle', 'Gentle'), choice('challenge', 'auto', 'Just right'), choice('challenge', 'stretch', 'Stretch')),
          h('div', { class: 'row go' },
            m ? btn('btn-main', `Continue (${m.resolved.filter(Boolean).length}/5)`, 'play', () => void app.begin(false), { id: 'continue' }) : null,
            btn(m ? 'btn-dark' : 'btn-main', m ? 'New mission' : 'Start mission', m ? 'again' : 'next', () => { if (m) this.confirmNew(); else void app.begin(true); }, { id: 'start', iconAfter: !m })),
          m && m.year !== s.settings.year ? h('p', { class: 'fine' }, `Your saved mission uses Year ${m.year} maths. The new year starts with a new mission.`) : null)),
      h('p', { class: 'later' }, 'More worlds are planned: Frost Vault, Overgrowth and Neon District.'));
  }
  private confirmNew(): void {
    this.modal('small', h('h2', {}, 'Start a new mission?'), h('p', {}, 'Your saved mission will be replaced. You keep all your XP and outfits.'),
      h('div', { class: 'row' }, btn('btn-dark', 'Keep it', 'back', () => this.closeModal(), { id: 'keep' }), btn('btn-main', 'New mission', 'next', () => void this.app.begin(true), { id: 'confirm-new', iconAfter: true })));
  }
  private results(): HTMLElement {
    const { app } = this, r = app.reward!, f = app.finishedMission!, n = f.results.length, solo = f.results.filter((q) => q.outcome === 'independent').length;
    const again = [...new Set(f.results.filter((q) => q.outcome !== 'independent').map((q) => q.topicName))].slice(0, 2);
    const pct = (l: { into: number; span: number }) => Math.round((l.into / l.span) * 100);
    const fill = h('i', { style: `width:${r.after.level > r.before.level ? 0 : pct(r.before)}%` });
    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = `${pct(r.after)}%`; }));
    return h('main', { class: 'results' },
      h('section', { class: 'panel result-card' },
        h('h1', { class: 'plate plate-gold' }, h('small', {}, 'Mission'), 'Complete!'),
        h('div', { class: 'stats' },
          h('div', {}, icon('flag'), h('b', {}, '5/5'), h('span', {}, 'puzzles')),
          h('div', { 'data-id': 'first-try' }, icon('target'), h('b', {}, `${solo}/${n}`), h('span', {}, 'solved first try')),
          h('div', {}, icon('gem'), h('b', {}, `${f.crystals}/${f.total}`), h('span', {}, f.best && f.crystals ? 'your best yet!' : 'crystals'))),
        h('div', { class: 'xp' }, h('b', { class: 'xp-gain' }, `+${r.xpGained} XP`), h('span', { class: 'lv' }, `Level ${r.after.level}`), h('div', { class: 'meter', role: 'img', 'aria-label': `${r.after.into} of ${r.after.span} XP towards level ${r.after.level + 1}` }, fill), h('span', { class: 'lv' }, `${r.after.level + 1}`)),
        r.unlocked.length ? h('p', { class: 'unlock' }, icon('star'), `New outfit: ${r.unlocked.map((u) => OUTFITS.find((o) => o.id === u)!.name).join(' and ')}!`) : null,
        h('p', { class: 'practise' }, again.length ? h('b', {}, 'Good to practise again: ') : null, again.length ? again.join(' · ') : solo < 5 ? 'You brought the portal back to life!' : 'You solved every puzzle on your own. Brilliant thinking!'),
        h('div', { class: 'row' }, btn('btn-main', 'Play again', 'again', () => void app.begin(true), { id: 'again' }), btn('btn-main btn-alt', 'Exit', 'exit', () => app.exitResults(), { id: 'exit' }))));
  }
  private wardrobe(): HTMLElement {
    const { app } = this, lv = levelInfo(app.save.xp), pick = this.wardrobePick ?? app.save.outfit;
    app.stage.hero.dress(pick);
    const open = isUnlocked(app.save, pick), worn = app.save.outfit === pick;
    return h('main', { class: 'wardrobe' }, this.title('Wardrobe'),
      h('section', { class: 'panel' },
        h('div', { class: 'outfits' }, ...OUTFITS.map((o) => {
          const un = isUnlocked(app.save, o.id);
          const b = btn(`outfit ${pick === o.id ? 'on' : ''} ${un ? '' : 'locked'}`, o.name, null, () => { this.wardrobePick = o.id; this.show('wardrobe'); this.screenEl.querySelector<HTMLElement>(`[data-id="outfit-${o.id}"]`)?.focus(); }, { id: `outfit-${o.id}`, pressed: pick === o.id });
          b.prepend(h('img', { src: this.pictures[o.id], alt: '' }));
          b.append(h('small', {}, app.save.outfit === o.id ? icon('tick') : un ? null : icon('lock'), app.save.outfit === o.id ? 'Wearing' : un ? 'Ready' : `Reach level ${o.unlockLevel}`));
          return b;
        })),
        h('p', { class: 'fine' }, `You are level ${lv.level}. Earn ${lv.span - lv.into} more XP in missions to reach level ${lv.level + 1}.`),
        worn ? h('p', { class: 'worn' }, icon('tick'), 'You are wearing this') : btn('btn-main', open ? 'Wear this' : `Unlocks at level ${OUTFITS.find((o) => o.id === pick)!.unlockLevel}`, open ? 'tick' : 'lock', () => { app.wear(pick); this.show('wardrobe'); }, { id: 'equip', disabled: !open })));
  }
  private tab: 'game' | 'adults' = 'game';
  private gameSettings(redraw: (id: string) => void): HTMLElement {
    const { app } = this, s = app.save.settings;
    const toggle = (key: 'assist' | 'autoJump' | 'reducedMotion' | 'sound' | 'leftHanded', name: string, sub: string) =>
      h('button', { type: 'button', class: 'toggle', role: 'switch', 'aria-checked': String(s[key]), 'data-id': key, on: { click: () => { app.change({ [key]: !s[key] }); redraw(key); } } }, h('span', {}, h('b', {}, name), h('small', {}, sub)), h('i', { class: 'sw' }, icon(s[key] ? 'tick' : 'close')));
    const seg = <K extends 'quality'>(key: K, v: Settings[K], label: string) => btn(`seg ${s[key] === v ? 'on' : ''}`, label, null, () => { app.change({ [key]: v } as Partial<Settings>); redraw(`${key}-${v}`); }, { pressed: s[key] === v, id: `${key}-${v}` });
    return h('div', { class: 'cols' },
      toggle('assist', 'Easier platforms', 'Wider and slower. Starts with your next mission.'), toggle('autoJump', 'Automatic jumping', 'Jump and glide just by running'),
      toggle('reducedMotion', 'Less movement', 'Calmer camera and effects'), toggle('sound', 'Sound effects', 'You never need sound to play'),
      toggle('leftHanded', 'Swap sides', 'Put the jump button on the left'),
      h('div', { class: 'field' }, h('b', {}, 'Picture quality'), h('div', { class: 'segs' }, seg('quality', 'auto', 'Auto'), seg('quality', 'low', 'Faster'), seg('quality', 'high', 'Best'))),
      h('p', { class: 'fine wide' }, 'These choices never change your XP or the maths.'));
  }
  private settings(): HTMLElement {
    const { app } = this, s = app.save.settings;
    const redraw = (id?: string) => { const y = this.screenEl.querySelector('.scroll')?.scrollTop ?? 0; this.show('settings'); const e = this.screenEl.querySelector('.scroll'); if (e) e.scrollTop = y; if (id) this.screenEl.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus(); };
    const seg = <K extends 'challenge' | 'quality' | 'year'>(key: K, v: Settings[K], label: string) => btn(`seg ${s[key] === v ? 'on' : ''}`, label, null, () => { app.change({ [key]: v } as Partial<Settings>); redraw(`${key}-${v}`); }, { pressed: s[key] === v, id: `${key}-${v}` });
    const tabs = h('div', { class: 'segs tabs' }, ...(['game', 'adults'] as const).map((t) => btn(`seg ${this.tab === t ? 'on' : ''}`, t === 'game' ? 'Game' : 'For grown-ups', null, () => { this.tab = t; redraw(`tab-${t}`); }, { pressed: this.tab === t, id: `tab-${t}` })));
    const game = this.gameSettings(redraw);
    const known = Object.values(app.save.skills).filter((k) => k.attempts > 0).sort((a, b) => a.year - b.year || a.topicName.localeCompare(b.topicName));
    const words = { new: 'Just started', practising: 'Practising', growing: 'Growing', confident: 'Confident here' } as const;
    const adults = h('div', { class: 'adults' },
      h('div', { class: 'field' }, h('b', {}, 'Maths year'), h('div', { class: 'segs' }, ...YEARS.map((y) => seg('year', y, `Year ${y}`)))),
      h('div', { class: 'field' }, h('b', {}, 'Challenge'), h('div', { class: 'segs' }, seg('challenge', 'gentle', 'Gentle'), seg('challenge', 'auto', 'Adapts'), seg('challenge', 'stretch', 'Stretch'))),
      h('h2', {}, 'Practice so far'),
      known.length ? h('table', {}, h('thead', {}, h('tr', {}, ...['Topic', 'On their own', 'With help', 'Level', 'In this game'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, ...known.map((k) => h('tr', {}, h('th', { scope: 'row' }, `Y${k.year} `, k.topicName), h('td', {}, `${k.independent}/${k.attempts}`), h('td', {}, String(k.hinted + k.coached)), h('td', {}, String(k.level)), h('td', {}, words[confidence(k)], k.revisit ? h('small', {}, ' · will come back') : null))))) : h('p', { class: 'fine' }, 'Nothing yet. Results appear here after the first puzzle.'),
      h('details', {}, h('summary', {}, `What Year ${s.year} covers in this game`), h('ul', {}, ...topicsFor(s.year).map((t) => h('li', {}, h('b', {}, t.topicName), ` – ${t.objective}`)))),
      h('p', { class: 'fine' }, 'This is a small selection of the England Key Stage 2 curriculum. It shows practice in this game; it is not a school assessment.'),
      h('h2', {}, 'Privacy'),
      h('p', { class: 'fine' }, `Progress is saved only in this browser on this device. No names, accounts, adverts or tracking, and nothing is sent anywhere. Clearing browser data also deletes it, and Safari may clear it if the game is not opened for a while.${app.platform.storagePersistent ? '' : ' Saving is switched off in this browser, so progress will be lost when the page closes.'}`),
      h('details', { on: { toggle: (e: Event) => { const p = (e.target as HTMLElement).querySelector('pre')!; const own = document.getElementById('licences')?.textContent; if (!p.textContent) (own ? Promise.resolve(own) : fetch('./licences.txt').then((r) => r.text())).then((t) => { p.textContent = t; }, () => { p.textContent = 'The notices could not be opened. They are in the file licences.txt.'; }); } } }, h('summary', {}, 'Open-source notices'), h('pre', { class: 'notices' })),
      btn('btn-dark btn-danger', 'Delete all progress', 'close', () => this.confirmErase(), { id: 'erase' }));
    return h('main', { class: 'settings' }, this.title('Settings'), h('section', { class: 'panel' }, tabs, h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': this.tab === 'game' ? 'Game settings' : 'For grown-ups' }, this.tab === 'game' ? game : adults)));
  }
  private confirmErase(): void {
    this.modal('small', h('h2', {}, 'Delete all progress?'), h('p', {}, 'This removes XP, outfits, the saved mission and all practice results from this device. It cannot be undone.'),
      h('div', { class: 'row' }, btn('btn-main', 'Keep progress', 'back', () => this.closeModal(), { id: 'keep' }), btn('btn-dark btn-danger', 'Delete', 'close', () => { this.app.eraseAll(); this.app.go('settings'); }, { id: 'confirm-erase' })));
  }

  // ------------------------------------------------------------------ play
  hud(done: number, gems: number, action: string | null, tip: string | null): void {
    const key = `${done}|${gems}|${action}|${tip}`; if (key === this.was) return; this.was = key;
    this.prog.setAttribute('aria-label', `${done} of 5 puzzles solved`); [...this.prog.children].forEach((e, i) => e.classList.toggle('on', i < done)); this.gems.textContent = String(gems);
    this.action.classList.toggle('on', !!action);
    if (action) this.action.replaceChildren(icon(action.startsWith('Build') ? 'hammer' : 'next'), mathsText(action));
    this.tip.classList.toggle('on', !!tip); if (tip) this.tip.textContent = tip;
  }
  /** The sum alone is the whole question; no wording to repeat. */
  private saysItAll(q: Asked['question']): boolean { return /^What is /.test(q.prompt) && q.prompt.replace(/^What is |\?$/g, '') === q.sign.replace(' = ?', ''); }
  question(a: Asked | null): void {
    this.hintBtn.classList.toggle('on', !!a);
    if (!a) { this.card.classList.remove('on', 'solved', 'world'); return; }
    const q = a.question, bare = this.saysItAll(q);
    this.card.classList.remove('solved'); this.card.classList.add('on'); this.card.classList.toggle('missed', !!a.feedback); this.card.classList.toggle('sum', q.mechanic === 'bridge' || /\d.* = /.test(q.sign));
    this.card.classList.toggle('arch', q.mechanic === 'paths'); this.card.classList.toggle('bare', bare && !a.feedback); this.card.classList.toggle('world', this.world);
    this.card.replaceChildren(
      h('div', { class: 'q-main' }, h('div', { class: 'q-sign' }, mathsText(q.sign)), bare ? null : h('p', { class: 'q-prompt' }, mathsText(q.prompt))),
      a.feedback ? h('p', { class: 'q-feedback' }, icon('again'), mathsText(a.feedback)) : '');
  }
  questionVisible(on: boolean): void { this.card.classList.toggle('on', on); this.hintBtn.classList.toggle('on', on && !this.card.classList.contains('solved')); }
  /** How far down the picture the strip reaches when it is not repeating the sum, 0..1. Nothing when it would be empty. */
  stripDepth(): number { const c = this.card; return c.classList.contains('on') && !c.classList.contains('bare') ? (c.offsetTop + c.offsetHeight - (c.classList.contains('world') ? 0 : (c.querySelector<HTMLElement>('.q-sign')?.offsetHeight ?? 0))) / Math.max(1, innerHeight) : 0; }
  /** The sum can be read on the arch itself, so the strip at the top need not repeat it. */
  /** Down in the garden the way back up matters most, so the strip keeps to the sum and the feedback. The wording returns at the top. */
  below(on: boolean): void { this.card.classList.toggle('below', on); }
  get sumOnArch(): boolean { return this.world; }
  sumInWorld(on: boolean): void { if (on === this.world) return; this.world = on; this.card.classList.toggle('world', on && !this.card.classList.contains('solved')); }
  solved(a: Asked, o: Outcome): void {
    const praise = o === 'independent' ? 'Yes! You worked it out.' : o === 'hinted' ? (a.usedHint ? 'Yes! You used the clue well.' : 'Yes! You kept going and got it.') : 'Yes! You stuck with it.';
    this.hintBtn.classList.remove('on'); this.card.classList.remove('missed', 'world', 'bare'); this.card.classList.add('on', 'solved');
    const q = a.question; // for bridges, show the child's own sum rather than a model answer
    const why = q.mechanic === 'bridge' ? `${a.pieces.map((id) => q.modules.find((m) => m.id === id)!.label.replace(/ m$/, '')).join(' + ')} = ${q.targetLabel}. A perfect fit!` : q.explanation;
    this.card.replaceChildren(h('div', { class: 'q-main' }, h('p', { class: 'q-praise' }, icon('tick'), praise), h('p', { class: 'q-prompt' }, mathsText(why))));
  }

  // ------------------------------------------------------------------ dialogs
  private modal(cls: string, ...kids: Node[]): void {
    if (!this.modalEl.classList.contains(cls)) this.settle();
    // The buttons stay in view; only the words and pictures scroll on very short screens.
    const last = kids[kids.length - 1] as HTMLElement, foot = last.classList.contains('row') ? kids.pop()! : null;
    const box = h('div', { class: `dialog ${cls}`, role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'dialog-body' }, ...kids.filter(Boolean)), foot), t = box.querySelector('h2');
    if (t) { t.id = 'dlg-title'; box.setAttribute('aria-labelledby', 'dlg-title'); }
    this.modalEl.className = `on ${cls}`; this.modalEl.replaceChildren(box);
    const body = box.firstElementChild as HTMLElement, cue = () => body.classList.toggle('more', body.scrollHeight - body.scrollTop - body.clientHeight > 6); body.addEventListener('scroll', cue); requestAnimationFrame(cue);
    this.screenEl.inert = true; this.hudEl.inert = true;
    (box.querySelector('.btn-main') as HTMLElement | null ?? box.querySelector('button'))?.focus({ preventScroll: true });
  }
  closeModal(): void { if (this.modalEl.classList.contains('on')) this.settle(); this.modalEl.className = ''; this.modalEl.replaceChildren(); this.screenEl.inert = false; this.hudEl.inert = false; (document.activeElement as HTMLElement | null)?.blur?.(); }
  pauseMenu(): void {
    this.settingsOpen = false; const { app } = this, saves = app.platform.storagePersistent;
    this.modal('small pause', h('h2', {}, 'Paused'), saves ? null as unknown as Node : h('p', {}, 'This browser is not saving, so progress is only kept while the page is open.'),
      h('div', { class: 'row' }, btn('btn-main', 'Resume', 'play', () => app.resume(), { id: 'resume' }), btn('btn-dark', 'Settings', 'sliders', () => this.quickSettings(), { id: 'pause-settings' }), btn('btn-dark', saves ? 'Save and exit' : 'Exit', 'exit', () => app.exitMission(), { id: 'save-exit' })));
  }
  /** The same game settings as on the Settings screen, without leaving the mission. */
  settingsOpen = false;
  private quickSettings(): void {
    this.settingsOpen = true; this.modal('quick', h('h2', {}, 'Settings'), this.gameSettings((id) => { const y = this.modalEl.querySelector('.dialog-body')!.scrollTop; this.quickSettings(); this.modalEl.querySelector('.dialog-body')!.scrollTop = y; this.modalEl.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus({ preventScroll: true }); }),
      h('div', { class: 'row' }, btn('btn-main', 'Done', 'tick', () => this.pauseMenu(), { id: 'settings-done' })));
  }
  help(): void {
    this.modal('small', h('h2', {}, 'This part is tricky!'), h('p', {}, 'Would you like wider, slower platforms and automatic jumping? You keep everything you have found, and your XP stays the same. You can change this in Settings.'),
      h('div', { class: 'row' }, btn('btn-main', 'Yes please', 'tick', () => this.app.acceptHelp(), { id: 'help-yes' }), btn('btn-dark', 'Keep trying', 'next', () => this.app.resume(), { id: 'help-no' })));
  }
  hint(a: Asked, toBridge: boolean): void {
    const q = a.question;
    this.modal('coach', h('h2', {}, icon('bulb'), 'Here is a clue'), h('div', { class: 'coach-body' }, h('div', {}, h('p', { class: 'big-sign' }, mathsText(q.sign)), this.saysItAll(q) ? null : h('p', { class: 'q-prompt' }, mathsText(q.prompt)), h('p', {}, mathsText(q.hint))), q.hintVisual ? h('div', { class: 'visual' }, renderScaffold(q.hintVisual)) : null as unknown as Node),
      h('div', { class: 'row' }, btn('btn-main', 'Try it', 'next', () => this.app.closeHint(toBridge), { id: 'hint-ok', iconAfter: true })));
  }
  coach(a: Asked, feedback: string): void {
    const q = a.question, gate = q.mechanic === 'gate';
    this.modal('coach', h('h2', {}, "Let's work it out together"),
      h('div', { class: 'coach-body' }, h('div', {}, h('p', { class: 'q-prompt' }, mathsText(q.prompt)), h('p', { class: 'soft' }, mathsText(feedback)), h('p', {}, mathsText(q.explanation))), q.explanationVisual ? h('div', { class: 'visual' }, renderScaffold(q.explanationVisual)) : null as unknown as Node),
      h('div', { class: 'row' }, gate ? h('p', { class: 'fine' }, 'The long way round is open too, on the left.') : null, btn('btn-main', 'Try a new one', 'next', () => this.app.coached(), { id: 'coach-ok', iconAfter: true })));
  }
  bridge(a: Asked, feedback = ''): void {
    const q = a.question as BridgeQuestion;
    const chips = h('div', { class: 'pieces', 'aria-live': 'polite' });
    const draw = () => {
      chips.replaceChildren(...(a.pieces.length ? a.pieces.flatMap((id, i) => [i ? h('span', { class: 'plus' }, '+') : null, h('button', { type: 'button', class: 'piece', 'aria-label': `Remove piece ${i + 1}`, on: { click: () => { a.pieces.splice(i, 1); draw(); } } }, mathsText(q.modules.find((m) => m.id === id)!.label))]).filter(Boolean) as Node[] : [h('span', { class: 'fine' }, 'Tap pieces to add them')]));
      const m = this.modalEl;
      (m.querySelector('[data-id="test"]') as HTMLButtonElement).disabled = !a.pieces.length;
      (m.querySelector('[data-id="undo"]') as HTMLButtonElement).disabled = !a.pieces.length;
      m.querySelectorAll<HTMLButtonElement>('.module').forEach((b) => { b.disabled = a.pieces.length >= Math.min(8, q.rules.maxPieces); });
    };
    const box = h('div', { class: `builder${feedback ? ' missed' : ''}` },
      h('div', { class: 'b-head' }, h('h2', {}, 'Build a bridge ', mathsText(q.targetLabel), ' long'), h('p', {}, mathsText(q.rulesText))),
      feedback ? h('p', { class: 'q-feedback' }, icon('again'), mathsText(feedback)) : null,
      chips,
      h('div', { class: 'modules' }, ...q.modules.map((m) => { const b = btn('module', '', null, () => { a.pieces.push(m.id); draw(); }, { id: `module-${m.id}` }); b.setAttribute('aria-label', `Add ${m.label}`); b.replaceChildren(mathsText(m.label)); return b; })));
    const foot = h('div', { class: 'row' }, btn('btn-square', 'Close', 'close', () => this.app.resume(), { iconOnly: true, id: 'b-close' }), btn('btn-hint', 'Hint', 'bulb', () => this.app.hint(), { id: 'b-hint' }), btn('btn-dark', 'Undo', 'undo', () => { a.pieces.pop(); draw(); }, { id: 'undo' }), btn('btn-main', 'Test bridge', 'hammer', () => this.app.testBridge(), { id: 'test' }));
    this.card.classList.remove('on'); this.modal('bridge', box, foot); draw();
  }
  async loading(on: boolean): Promise<void> {
    this.cover.className = on ? 'on' : ''; this.cover.replaceChildren(on ? h('p', {}, 'Opening the rift…') : '');
    if (on) await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 40)));
  }
  restoring(on: boolean, stuck = false): void {
    this.cover.className = on ? 'on' : '';
    this.cover.replaceChildren(on ? h('div', {}, h('p', {}, stuck ? 'The picture could not be restored. Reload to continue from your last save.' : 'Restoring the picture…'), stuck ? btn('btn-main', 'Reload game', 'again', () => location.reload()) : null) : '');
  }
  turnPrompt(on: boolean): void {
    document.body.classList.toggle('portrait', on);
    if (on) { this.cover.className = 'on turn'; this.cover.replaceChildren(h('div', {}, h('div', { class: 'phone', 'aria-hidden': 'true' }), h('p', {}, 'Turn your device sideways to play'))); } else if (this.cover.classList.contains('turn')) { this.cover.className = ''; this.cover.replaceChildren(); }
  }
}
