import { createAudio, AudioManager } from '@pillowfort/web-kit/audio';

export class LabAudio {
  private mgr: AudioManager;
  private bgmLoaded = false;
  private bgmStarted = false;
  private lastTickTime = 0;
  private lastDriftBeep = 0;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.72,
      muteStorageKey: 'decade_scale_lab_muted',
    });
  }

  async init(): Promise<void> {
    const res = await this.mgr.load({ bgm: 'assets/audio/bgm_lab.mp3' });
    this.bgmLoaded = res.loaded.includes('bgm');
  }

  unlockAndStartBgm(): void {
    this.mgr.unlock();
    if (this.bgmLoaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
    }
  }

  toggleMute(): boolean {
    this.mgr.unlock();
    const muted = this.mgr.toggleMute();
    if (!muted && this.bgmLoaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 400 });
    }
    return muted;
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }

  /** Crisp detent click whose pitch scales smoothly with the decade step. */
  playSliderTick(step: number, maxStep: number): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;
    const now = ctx.currentTime;
    if (now - this.lastTickTime < 0.03) return;
    this.lastTickTime = now;

    const frac = Math.max(0, Math.min(1, step / Math.max(1, maxStep)));
    const freq = 320 + frac * 540;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.038);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  /** Mechanical latch + crystalline chime on correct lock-in. */
  playSuccess(multiplier: number): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;
    const now = ctx.currentTime;

    const baseNotes = multiplier >= 3 ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    baseNotes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  /** Low telemetry buzz on incorrect lock-in. */
  playError(): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(125, now + 0.22);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /** Electric static zap when a power surge hits. */
  playPowerSurge(): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;
    const now = ctx.currentTime;

    // Short filtered noise burst
    const len = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(out);
    noise.start(now);

    // Descending electric pitch sweep
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.18);
    og.gain.setValueAtTime(0.12, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(og);
    og.connect(out);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  /** Clean discharge ping when player stabilizes a power surge. */
  playStabilize(): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(960, now + 0.14);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  /** Subtle amber warning pulse when dial is slipping back. */
  playDriftPulse(): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;
    const now = ctx.currentTime;
    if (now - this.lastDriftBeep < 0.35) return;
    this.lastDriftBeep = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.linearRampToValueAtTime(240, now + 0.08);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playUiClick(): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.04);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.05);
  }
}
