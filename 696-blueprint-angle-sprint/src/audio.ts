import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

const BGM_KEY = 'bgm_blueprint';
const BGM_URL = 'assets/audio/bgm_blueprint.mp3';

// Pentatonic frequencies (C5, D5, E5, G5, A5, C6, D6, E6, G6, A6) for rising combo chimes
const COMBO_SCALE = [
  523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
];

export class BlueprintAudio {
  private manager: AudioManager;
  private bgmLoaded = false;
  private bgmPlaying = false;

  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.65,
      muteStorageKey: 'blueprint_angle_sprint_muted',
      defaultSfxMinGapMs: 25,
    });
  }

  public isMuted(): boolean {
    return this.manager.isMuted();
  }

  public toggleMute(): boolean {
    const muted = this.manager.toggleMute();
    if (!muted && this.bgmLoaded && !this.bgmPlaying) {
      this.startBgm();
    }
    return muted;
  }

  public async unlockAndStartBgm(): Promise<void> {
    this.manager.unlock();
    if (!this.bgmLoaded) {
      try {
        const res = await this.manager.load({ [BGM_KEY]: BGM_URL });
        this.bgmLoaded = res.loaded.includes(BGM_KEY);
      } catch {
        this.bgmLoaded = false;
      }
    }
    if (this.bgmLoaded && !this.bgmPlaying) {
      this.startBgm();
    }
  }

  private startBgm(): void {
    if (!this.bgmLoaded) return;
    this.bgmPlaying = true;
    this.manager.playBgm(BGM_KEY, { loop: true, volume: 0.28, fadeMs: 600 });
  }

  private getSynthTarget(): { ctx: AudioContext; out: GainNode } | null {
    if (this.manager.isMuted()) return null;
    this.manager.unlock();
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || ctx.state === 'suspended') return null;
    return { ctx, out };
  }

  /** Crisp digital blip for selecting a node or button */
  public playBlip(): void {
    const target = this.getSynthTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Rising sci-fi crystalline chime scaled by active combo */
  public playCorrect(combo: number): void {
    const target = this.getSynthTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;

    const idx = Math.min(Math.max(0, combo - 1), COMBO_SCALE.length - 1);
    const baseFreq = COMBO_SCALE[idx];

    // Primary crystalline tone
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(baseFreq, now);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 1.006, now + 0.18);

    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.linearRampToValueAtTime(0.24, now + 0.008);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc1.connect(gain1);
    gain1.connect(out);
    osc1.start(now);
    osc1.stop(now + 0.25);

    // Shimmer harmonic fifth / octave
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(baseFreq * 1.5, now + 0.035);

    gain2.gain.setValueAtTime(0.001, now + 0.035);
    gain2.gain.linearRampToValueAtTime(0.16, now + 0.045);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc2.connect(gain2);
    gain2.connect(out);
    osc2.start(now + 0.035);
    osc2.stop(now + 0.29);
  }

  /** Subtle cyan energy sweep when a chained node unlocks */
  public playChainUnlock(): void {
    const target = this.getSynthTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.22);

    gain.gain.setValueAtTime(0.001, now + 0.04);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now + 0.04);
    osc.stop(now + 0.25);
  }

  /** Crisp arpeggio chord when an entire diagram is cleared */
  public playDiagramClear(): void {
    const target = this.getSynthTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;

    const notes = [659.25, 880.0, 1318.51];
    notes.forEach((freq, i) => {
      const t = now + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  /** Low error buzz when wrong click wipes combo */
  public playWrong(): void {
    const target = this.getSynthTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(98, now + 0.19);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  /** Subtle warning pulse in the final 10 seconds */
  public playTick(urgent = false): void {
    const target = this.getSynthTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 1240 : 880, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(urgent ? 0.11 : 0.07, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Sprint completion fanfare */
  public playFinish(): void {
    const target = this.getSynthTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }
}
