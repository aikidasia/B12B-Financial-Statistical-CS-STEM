import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';
import type { CrisisType } from './types';

export class DeskAudio {
  private mgr: AudioManager;
  private loaded = false;
  private bgmStarted = false;
  private lastTickTime = 0;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.32,
      sfxVolume: 0.65,
      muteStorageKey: 'carbon_budget_desk_muted',
    });
  }

  public async unlockAndStart(): Promise<void> {
    this.mgr.unlock();
    if (!this.loaded) {
      this.loaded = true;
      await this.mgr.load({
        ambient: 'assets/audio/ambient_desk.mp3',
      });
    }
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('ambient', { loop: true, volume: 0.34, fadeMs: 900 });
    }
  }

  public isMuted(): boolean {
    return this.mgr.isMuted();
  }

  public toggleMute(): boolean {
    this.mgr.unlock();
    const muted = this.mgr.toggleMute();
    if (!muted && !this.bgmStarted) {
      void this.unlockAndStart();
    }
    return muted;
  }

  public playSliderTick(normalizedValue: number): void {
    const now = performance.now();
    if (now - this.lastTickTime < 42) return;
    this.lastTickTime = now;
    const ctx = this.mgr.context;
    const dest = this.mgr.sfxGain;
    if (!ctx || !dest || this.mgr.isMuted()) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const freq = 320 + normalizedValue * 420;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.032);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + 0.048);
  }

  public playClick(): void {
    const ctx = this.mgr.context;
    const dest = this.mgr.sfxGain;
    if (!ctx || !dest || this.mgr.isMuted()) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.055);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  public playStabilizedChime(): void {
    const ctx = this.mgr.context;
    const dest = this.mgr.sfxGain;
    if (!ctx || !dest || this.mgr.isMuted()) return;

    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const start = t + idx * 0.065;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }

  public playCrisisAlert(type: CrisisType): void {
    const ctx = this.mgr.context;
    const dest = this.mgr.sfxGain;
    if (!ctx || !dest || this.mgr.isMuted()) return;

    const t = ctx.currentTime;
    if (type === 'protest') {
      // Urgent dual-pulse warning tone
      [0, 0.16].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1100, t + offset);
        osc.frequency.setValueAtTime(440, t + offset);
        osc.frequency.linearRampToValueAtTime(310, t + offset + 0.12);
        gain.gain.setValueAtTime(0.0001, t + offset);
        gain.gain.linearRampToValueAtTime(0.14, t + offset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.14);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        osc.start(t + offset);
        osc.stop(t + offset + 0.15);
      });
    } else if (type === 'budget_cut') {
      // Descending fiscal power-down tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(115, t + 0.34);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.38);
    } else {
      // Wildfire: filtered noise crackle + low warning chime
      const bufferSize = Math.floor(ctx.sampleRate * 0.32);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(950, t);
      filter.Q.setValueAtTime(1.4, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      noise.start(t);

      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.linearRampToValueAtTime(195, t + 0.28);
      og.gain.setValueAtTime(0.13, t);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(og);
      og.connect(dest);
      osc.start(t);
      osc.stop(t + 0.32);
    }
  }
}
