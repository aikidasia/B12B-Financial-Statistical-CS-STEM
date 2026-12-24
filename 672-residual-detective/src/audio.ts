import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class LabAudio {
  private mgr: AudioManager;
  private bgmLoaded = false;
  private bgmStarted = false;
  private lastDragTickMs = 0;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.6,
      muteStorageKey: 'residual_detective_muted',
      defaultSfxMinGapMs: 35,
    });
  }

  async init(): Promise<void> {
    try {
      const res = await this.mgr.load({ bgm: 'assets/audio/lab_bgm.mp3' });
      this.bgmLoaded = res.loaded.includes('bgm');
    } catch {
      this.bgmLoaded = false;
    }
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

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    freqEnd?: number,
    delay = 0,
  ): void {
    if (this.mgr.isMuted()) return;
    const ctx = this.mgr.context;
    const dest = this.mgr.sfxGain;
    if (!ctx || !dest) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDragTick(fitPct: number): void {
    const now = performance.now();
    if (now - this.lastDragTickMs < 55) return;
    this.lastDragTickMs = now;
    // Pitch rises smoothly as fit quality improves toward 100%
    const t = Math.max(0, Math.min(1, fitPct / 100));
    const freq = 220 + t * 440;
    this.playTone(freq, 0.045, 'triangle', 0.06, freq * 1.04);
  }

  playOptimalPulse(): void {
    // Energetic emerald harmonic chord arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.34, 'sine', 0.14, f * 1.01, idx * 0.055);
    });
    this.playTone(261.63, 0.45, 'triangle', 0.11, 261.63, 0);
  }

  playClick(): void {
    this.playTone(620, 0.055, 'sine', 0.09, 480);
  }

  playOutlierToggle(active: boolean): void {
    if (active) {
      this.playTone(300, 0.12, 'sawtooth', 0.08, 460);
    } else {
      this.playTone(480, 0.14, 'triangle', 0.09, 260);
    }
  }

  playDroughtAlert(): void {
    // Radar sonar ping
    this.playTone(880, 0.22, 'sine', 0.12, 880, 0);
    this.playTone(660, 0.26, 'sine', 0.11, 660, 0.14);
  }

  playCorrect(): void {
    this.playTone(587.33, 0.14, 'sine', 0.14, 587.33, 0);
    this.playTone(880, 0.28, 'sine', 0.16, 880, 0.09);
  }

  playIncorrect(): void {
    this.playTone(210, 0.18, 'sawtooth', 0.11, 155, 0);
    this.playTone(155, 0.24, 'sawtooth', 0.11, 125, 0.12);
  }

  playCaseComplete(): void {
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((f, i) => {
      this.playTone(f, 0.38, 'triangle', 0.12, f, i * 0.07);
    });
  }
}
