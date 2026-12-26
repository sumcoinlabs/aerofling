export class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private stretchOsc: OscillatorNode | null = null;
  private stretchGain: GainNode | null = null;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stopStretch();
  }

  isMuted(): boolean {
    return this.muted;
  }

  unlock(): void {
    const ctx = this.ensure();
    if (ctx.state === "suspended") void ctx.resume();
  }

  stretch(amount: number): void {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!this.stretchOsc || !this.stretchGain) {
      this.stretchOsc = ctx.createOscillator();
      this.stretchGain = ctx.createGain();
      this.stretchOsc.type = "sawtooth";
      this.stretchOsc.connect(this.stretchGain);
      this.stretchGain.connect(ctx.destination);
      this.stretchGain.gain.value = 0.0001;
      this.stretchOsc.start();
    }
    const t = ctx.currentTime;
    this.stretchOsc.frequency.setTargetAtTime(140 + amount * 220, t, 0.05);
    this.stretchGain.gain.setTargetAtTime(0.03 + amount * 0.05, t, 0.04);
  }

  stopStretch(): void {
    if (!this.stretchGain || !this.ctx) return;
    this.stretchGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
  }

  launch(): void {
    this.stopStretch();
    this.blip(180, 0.12, "square", 0.08);
    this.noise(0.16, 0.07, 900);
  }

  whoosh(): void {
    this.noise(0.28, 0.06, 1400);
    this.blip(420, 0.18, "sine", 0.04);
  }

  coin(): void {
    this.blip(880, 0.08, "triangle", 0.06);
    this.blip(1320, 0.1, "triangle", 0.04, 0.05);
  }

  pop(): void {
    this.noise(0.12, 0.08, 600);
    this.blip(240, 0.1, "square", 0.05);
  }

  upgrade(): void {
    this.blip(523, 0.09, "triangle", 0.06);
    this.blip(659, 0.1, "triangle", 0.05, 0.08);
    this.blip(784, 0.14, "triangle", 0.05, 0.16);
  }

  crash(): void {
    this.noise(0.3, 0.1, 280);
    this.blip(90, 0.22, "sawtooth", 0.05);
  }

  finish(): void {
    this.blip(392, 0.1, "triangle", 0.06);
    this.blip(523, 0.12, "triangle", 0.06, 0.1);
    this.blip(784, 0.18, "triangle", 0.06, 0.2);
  }

  private ensure(): AudioContext {
    if (!this.ctx) this.ctx = new AudioContext();
    return this.ctx;
  }

  private blip(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    delay = 0,
  ): void {
    if (this.muted) return;
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = 0.0001;
    osc.connect(g);
    g.connect(ctx.destination);
    const t = ctx.currentTime + delay;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, gain: number, cutoff: number): void {
    if (this.muted) return;
    const ctx = this.ensure();
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start();
  }
}
