/**
 * Optional procedural Web Audio API environmental soundscape.
 * Disabled by default (Section 20). Zero external audio files / zero copyrighted assets.
 * Synthesizes gentle filtered atmospheric wind and subtle harmonic natural resonance.
 */
export class EnvironmentalSoundController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private active = false;
  private volume = 0.25;

  public start(): boolean {
    if (this.active) return true;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(Math.max(0.01, this.volume), ctx.currentTime + 1.2);
      master.connect(ctx.destination);
      this.masterGain = master;

      // Soft pink-ish noise buffer for atmospheric wind
      const bufferSize = ctx.sampleRate * 3;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.035;
      }

      const windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(340, ctx.currentTime);
      filter.Q.setValueAtTime(1.1, ctx.currentTime);
      this.windFilter = filter;

      windSource.connect(filter);
      filter.connect(master);
      windSource.start();

      // Subtle warm harmonic drone (D2 + A2 natural fifth)
      const droneGain = ctx.createGain();
      droneGain.gain.setValueAtTime(0.06, ctx.currentTime);
      droneGain.connect(master);
      this.droneGain = droneGain;

      const freqs = [110, 164.81];
      for (const f of freqs) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, ctx.currentTime);
        osc.connect(droneGain);
        osc.start();
      }

      this.active = true;
      return true;
    } catch {
      return false;
    }
  }

  public updateByTimeline(progress: number): void {
    if (!this.active || !this.ctx || !this.windFilter || !this.droneGain) return;
    const now = this.ctx.currentTime;
    // Wind opens softly at origin, focuses during layers, becomes calmer at future
    const freq = 280 + Math.sin(progress * Math.PI) * 240;
    this.windFilter.frequency.setTargetAtTime(freq, now, 0.25);
    const droneLevel = 0.04 + (progress > 0.45 && progress < 0.85 ? 0.04 : 0.01);
    this.droneGain.gain.setTargetAtTime(droneLevel, now, 0.3);
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.masterGain && this.active) {
      this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.volume), this.ctx.currentTime, 0.15);
    }
  }

  public stop(): void {
    if (!this.active || !this.ctx) return;
    try {
      this.ctx.close();
    } catch {
      // Ignore close error
    }
    this.ctx = null;
    this.masterGain = null;
    this.windFilter = null;
    this.droneGain = null;
    this.active = false;
  }
}
