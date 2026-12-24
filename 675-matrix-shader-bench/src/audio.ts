import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class StudioAudio {
  private mgr: AudioManager;
  private bgmStarted = false;
  private loaded = false;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.65,
      muteStorageKey: 'matrix_shader_bench_muted',
      defaultSfxMinGapMs: 35,
    });
  }

  async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.mgr.load({ bgm: 'assets/audio/bgm_studio.mp3' });
  }

  unlockAndStartBgm(): void {
    void this.mgr.unlock().then(() => {
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        void this.preload().then(() => {
          this.mgr.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
        });
      }
    });
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }

  toggleMute(): boolean {
    const next = this.mgr.toggleMute();
    if (!next && !this.bgmStarted) {
      this.unlockAndStartBgm();
    }
    return next;
  }

  playClick(): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playEditTick(val: number): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;

    const now = ctx.currentTime;
    const clamped = Math.max(-4, Math.min(4, val));
    const freq = 360 + (clamped + 4) * 55;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.04);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playPresetSnap(): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;

    const now = ctx.currentTime;
    const notes = [440, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.04;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.16, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.13);
    });
  }

  playOrderSwap(): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;

    const now = ctx.currentTime;
    // Filtered synth sweep whoosh for AB <-> BA swap
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.26);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + 0.13);
    filter.frequency.exponentialRampToValueAtTime(600, now + 0.26);
    filter.Q.value = 3.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playCompileSuccess(): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;

    const now = ctx.currentTime;
    // Bright Cmaj9 compile chime arpeggio
    const freqs = [523.25, 659.25, 783.99, 987.77, 1174.66];
    freqs.forEach((f, idx) => {
      const t0 = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t0);

      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.2, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.44);
    });
  }
}
