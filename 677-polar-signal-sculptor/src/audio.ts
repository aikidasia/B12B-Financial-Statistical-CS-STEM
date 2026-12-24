import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class ConsoleAudio {
  private audio: AudioManager;
  private bgmLoaded = false;
  private bgmStarted = false;
  private lastPingTime = 0;
  private lastShieldTime = 0;
  private lastStaticTime = 0;
  private lastTickTime = 0;
  private lastDecayTime = 0;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.72,
      muteStorageKey: 'polar_signal_sculptor_muted',
      defaultSfxMinGapMs: 40,
    });
  }

  async preload(): Promise<void> {
    try {
      const res = await this.audio.load({
        bgm: 'assets/audio/bgm_sonar.mp3',
      });
      this.bgmLoaded = res.loaded.includes('bgm');
    } catch {
      this.bgmLoaded = false;
    }
  }

  unlockAndStartBgm(): void {
    this.audio.unlock();
    if (this.bgmLoaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 900 });
    }
  }

  toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    if (!muted && this.bgmLoaded && !this.bgmStarted) {
      this.unlockAndStartBgm();
    }
    return muted;
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  private getCtxAndBus(): { ctx: AudioContext; bus: GainNode } | null {
    if (this.audio.isMuted()) return null;
    const ctx = this.audio.context;
    const bus = this.audio.sfxGain;
    if (!ctx || !bus || ctx.state !== 'running') return null;
    return { ctx, bus };
  }

  /**
   * Subtle sonar radar ping when the sweep arm crosses a target signal.
   */
  playSweepPing(radiusNorm: number, locked: boolean): void {
    const nowMs = performance.now();
    if (nowMs - this.lastPingTime < 130) return;
    this.lastPingTime = nowMs;

    const nodes = this.getCtxAndBus();
    if (!nodes) return;
    const { ctx, bus } = nodes;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const baseFreq = locked ? 880 + (1 - radiusNorm) * 320 : 540 + (1 - radiusNorm) * 180;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.03, t + 0.14);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(locked ? 0.14 : 0.075, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  /**
   * Crisp ascending harmonic lock-on chime when a target reaches 100% capture.
   */
  playLockChime(comboCount = 1): void {
    const nodes = this.getCtxAndBus();
    if (!nodes) return;
    const { ctx, bus } = nodes;
    const t = ctx.currentTime;
    const pitchBoost = Math.min(comboCount - 1, 4) * 55;

    const freqs = [587.33 + pitchBoost, 880 + pitchBoost, 1174.66 + pitchBoost];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = t + idx * 0.055;
      osc.type = idx === 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(idx === 2 ? 0.16 : 0.13, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);

      osc.connect(gain);
      gain.connect(bus);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  /**
   * Warm resonant shield hum + low-frequency chime confirming clean squall block.
   */
  playShieldBlock(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastShieldTime < 900) return;
    this.lastShieldTime = nowMs;

    const nodes = this.getCtxAndBus();
    if (!nodes) return;
    const { ctx, bus } = nodes;
    const t = ctx.currentTime;

    // Low resonant hum
    const hum = ctx.createOscillator();
    const humGain = ctx.createGain();
    hum.type = 'triangle';
    hum.frequency.setValueAtTime(110, t);
    hum.frequency.exponentialRampToValueAtTime(146.83, t + 0.28);

    humGain.gain.setValueAtTime(0.0001, t);
    humGain.gain.linearRampToValueAtTime(0.14, t + 0.04);
    humGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);

    hum.connect(humGain);
    humGain.connect(bus);
    hum.start(t);
    hum.stop(t + 0.45);

    // Low-frequency crystalline chime fifth
    const chime = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(220, t + 0.04);
    chime.frequency.exponentialRampToValueAtTime(329.63, t + 0.16);

    chimeGain.gain.setValueAtTime(0.0001, t + 0.04);
    chimeGain.gain.linearRampToValueAtTime(0.11, t + 0.06);
    chimeGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);

    chime.connect(chimeGain);
    chimeGain.connect(bus);
    chime.start(t + 0.04);
    chime.stop(t + 0.48);
  }

  /**
   * Band-passed interference buzz when a squall overlaps the sculpted lobe.
   */
  playInterferenceBuzz(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastStaticTime < 380) return;
    this.lastStaticTime = nowMs;

    const nodes = this.getCtxAndBus();
    if (!nodes) return;
    const { ctx, bus } = nodes;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.linearRampToValueAtTime(74, t + 0.16);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, t);
    filter.Q.setValueAtTime(2.5, t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.1, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  /**
   * Subtle descending pulse when a signal fades out.
   */
  playSignalLost(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastDecayTime < 300) return;
    this.lastDecayTime = nowMs;

    const nodes = this.getCtxAndBus();
    if (!nodes) return;
    const { ctx, bus } = nodes;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.28);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);

    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  /**
   * Tactile soft tick for slider detents & curve toggles.
   */
  playUiTick(pitch = 680): void {
    const nowMs = performance.now();
    if (nowMs - this.lastTickTime < 45) return;
    this.lastTickTime = nowMs;

    const nodes = this.getCtxAndBus();
    if (!nodes) return;
    const { ctx, bus } = nodes;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.72, t + 0.035);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.06, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);

    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  /**
   * Sleek harmonic swell for upgrades and sector completion.
   */
  playUpgradeFanfare(isSectorClear = false): void {
    const nodes = this.getCtxAndBus();
    if (!nodes) return;
    const { ctx, bus } = nodes;
    const t = ctx.currentTime;

    const notes = isSectorClear ? [440, 554.37, 659.25, 880] : [440, 659.25, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const st = t + i * 0.065;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, st);

      gain.gain.setValueAtTime(0.0001, st);
      gain.gain.linearRampToValueAtTime(0.13, st + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, st + 0.42);

      osc.connect(gain);
      gain.connect(bus);
      osc.start(st);
      osc.stop(st + 0.45);
    });
  }

  dispose(): void {
    this.audio.dispose();
  }
}
