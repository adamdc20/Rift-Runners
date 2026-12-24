/**
 * Touch, mouse and keyboard, merged into one simple state. Pointer ids are tracked individually so a
 * thumb on the stick, a thumb on jump and a finger dragging the view never interfere.
 */
export interface ControlState { x: number; y: number; jumpHeld: boolean }

const KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const STICK_RADIUS = 52;

export class Controls {
  enabled = false;
  touchSeen = false;
  onAction: () => void = () => {};
  onPause: () => void = () => {};
  onHint: () => void = () => {};
  private keys = new Set<string>();
  private stick: { id: number; ox: number; oy: number } | null = null;
  private jumpPointers = new Set<number>();
  private look: { id: number; x: number; y: number } | null = null;
  private sx = 0; private sy = 0;
  private jumpQueued = false;
  private lookX = 0; private lookY = 0;

  constructor(surface: HTMLElement, private pad: HTMLElement, private knob: HTMLElement, private jumpBtn: HTMLElement) {
    addEventListener('keydown', (e) => this.key(e, true));
    addEventListener('keyup', (e) => this.key(e, false));
    pad.addEventListener('pointerdown', (e) => this.stickDown(e));
    jumpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); if (!this.enabled) return;
      this.touchSeen ||= e.pointerType === 'touch';
      this.capture(jumpBtn, e);
      this.jumpPointers.add(e.pointerId); this.jumpQueued = true; jumpBtn.classList.add('down');
    });
    surface.addEventListener('pointerdown', (e) => {
      if (!this.enabled || this.look) return;
      this.touchSeen ||= e.pointerType === 'touch';
      this.capture(surface, e);
      this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel'] as const) addEventListener(t, (e) => this.up(e.pointerId));
    for (const el of [surface, pad, jumpBtn]) el.addEventListener('lostpointercapture', (e) => this.up((e as PointerEvent).pointerId));
    // Stop Safari scrolling, zooming and call-outs over the game.
    for (const el of [surface, pad, jumpBtn]) {
      el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
      el.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    document.addEventListener('gesturestart', (e) => e.preventDefault());
  }

  private capture(el: HTMLElement, e: PointerEvent): void { try { el.setPointerCapture(e.pointerId); } catch { /* already gone */ } }

  private key(e: KeyboardEvent, down: boolean): void {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (down && !e.repeat) this.onPause(); return; }
    if (!down) this.keys.delete(e.code);
    if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
    const button = (e.target as HTMLElement | null)?.closest?.('button');
    if (KEYS[e.code]) { e.preventDefault(); if (down) this.keys.add(e.code); }
    else if (e.code === 'Space') {
      if (button) (button as HTMLElement).blur();
      e.preventDefault(); if (down && !e.repeat) this.jumpQueued = true; if (down) this.keys.add('Space');
    } else if (down && !e.repeat && (e.code === 'KeyE' || (e.code === 'Enter' && !button))) this.onAction();
    else if (down && !e.repeat && e.code === 'KeyH') this.onHint();
  }

  private stickDown(e: PointerEvent): void {
    e.preventDefault();
    if (!this.enabled || this.stick) return;
    this.touchSeen ||= e.pointerType === 'touch';
    this.capture(this.pad, e);
    // The stick centres itself under the thumb, wherever it lands in the zone.
    this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY };
    const r = this.pad.getBoundingClientRect();
    this.pad.style.setProperty('--ox', `${e.clientX - r.left}px`);
    this.pad.style.setProperty('--oy', `${e.clientY - r.top}px`);
    this.pad.classList.add('active');
    this.setStick(0, 0);
  }
  private setStick(dx: number, dy: number): void {
    const l = Math.hypot(dx, dy), k = l > STICK_RADIUS ? STICK_RADIUS / l : 1;
    dx *= k; dy *= k;
    this.knob.style.transform = `translate(-50%, -50%) translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    const m = Math.min(1, l / STICK_RADIUS), out = m < 0.14 ? 0 : Math.min(1, (m - 0.14) / 0.6);
    this.sx = l ? (dx / Math.min(l, STICK_RADIUS)) * out : 0;
    this.sy = l ? (-dy / Math.min(l, STICK_RADIUS)) * out : 0;
  }
  private move(e: PointerEvent): void {
    if (this.stick?.id === e.pointerId) this.setStick(e.clientX - this.stick.ox, e.clientY - this.stick.oy);
    else if (this.look?.id === e.pointerId) {
      this.lookX += e.clientX - this.look.x; this.lookY += e.clientY - this.look.y;
      this.look.x = e.clientX; this.look.y = e.clientY;
    }
  }
  private up(id: number): void {
    if (this.stick?.id === id) { this.stick = null; this.setStick(0, 0); this.pad.classList.remove('active'); }
    if (this.look?.id === id) this.look = null;
    if (this.jumpPointers.delete(id) && !this.jumpPointers.size) this.jumpBtn.classList.remove('down');
  }

  /** Forget everything held: pause, lost focus, rotation, backgrounding. */
  clear(): void {
    this.keys.clear(); this.stick = null; this.look = null; this.jumpPointers.clear(); this.jumpQueued = false;
    this.lookX = this.lookY = 0; this.setStick(0, 0);
    this.pad.classList.remove('active'); this.jumpBtn.classList.remove('down');
  }
  setEnabled(on: boolean): void { if (on !== this.enabled) { this.enabled = on; this.clear(); } }

  read(): ControlState {
    let x = this.sx, y = this.sy;
    for (const k of this.keys) { const d = KEYS[k]; if (d) { x += d[0]; y += d[1]; } }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y, jumpHeld: this.keys.has('Space') || this.jumpPointers.size > 0 };
  }
  /** True once per press, however many simulation steps run. */
  takeJump(): boolean { const j = this.jumpQueued; this.jumpQueued = false; return j; }
  takeLook(): { x: number; y: number } { const l = { x: this.lookX, y: this.lookY }; this.lookX = this.lookY = 0; return l; }
}
