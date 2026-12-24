/**
 * Short interface and movement sounds, synthesised on the device. Effects only: no music or melodies.
 * Never essential; every sound has a visual equivalent. Starts only after a tap, as iOS requires.
 */
type Name = 'tap' | 'jump' | 'land' | 'crystal' | 'spring' | 'right' | 'wrong' | 'bump' | 'checkpoint' | 'glide' | 'portal';
export class Sfx {
  enabled = true;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  unlock(): void {
    if (!this.enabled) return;
    try {
      if (!this.ctx) { this.ctx = new AudioContext(); this.master = this.ctx.createGain(); this.master.gain.value = 0.32; this.master.connect(this.ctx.destination); }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch { this.ctx = null; }
  }
  suspend(): void { void this.ctx?.suspend().catch(() => {}); }
  private tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine', delay = 0): void {
    const c = this.ctx!, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!); o.start(t); o.stop(t + dur + 0.02);
  }
  private puff(dur: number, vol: number, freq: number): void {
    const c = this.ctx!, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(this.master!); s.start();
  }
  play(n: Name): void {
    if (!this.enabled || this.ctx?.state !== 'running') return;
    if (n === 'tap') this.tone(520, 640, 0.07, 0.35, 'triangle');
    else if (n === 'jump') { this.tone(260, 520, 0.16, 0.4, 'sine'); this.puff(0.08, 0.2, 1200); }
    else if (n === 'land') this.puff(0.11, 0.55, 420);
    else if (n === 'crystal') this.tone(1250, 1900, 0.16, 0.28, 'sine');
    else if (n === 'spring') this.tone(200, 900, 0.32, 0.4, 'triangle');
    else if (n === 'right') { this.tone(700, 1400, 0.4, 0.4, 'triangle'); this.puff(0.35, 0.14, 5000); }
    else if (n === 'wrong') this.tone(330, 250, 0.26, 0.3, 'sine');
    else if (n === 'bump') this.tone(190, 120, 0.18, 0.5, 'triangle');
    else if (n === 'checkpoint') this.tone(600, 900, 0.25, 0.25, 'sine');
    else if (n === 'glide') this.puff(0.4, 0.22, 900);
    else this.tone(260, 1500, 0.9, 0.35, 'triangle');
  }
}
