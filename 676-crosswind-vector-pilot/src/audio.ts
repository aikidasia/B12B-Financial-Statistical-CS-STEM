import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

/**
 * Aviation radar audio controller:
 * - Loads generated ambient BGM (`assets/audio/radar_ambient.mp3`)
 * - Synthesizes crisp cockpit/radar SFX directly onto `audio.sfxGain`
 *   so mute persistence, volume buses, and iOS gesture unlock work seamlessly.
 */
export class RadarAudio {
  private readonly mgr: AudioManager;
  private bgmLoaded = false;
  private bgmStarted = false;
  private lastTickTime = 0;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.42,
      sfxVolume: 0.72,
      muteStorageKey: 'crosswind_vector_pilot_muted',
      defaultSfxMinGapMs: 40,
    });
  }

  async preload(): Promise<void> {
    try {
      const res = await this.mgr.load({
        bgm: 'assets/audio/radar_ambient.mp3',
      });
      this.bgmLoaded = res.loaded.includes('bgm');
    } catch {
      this.bgmLoaded = false;
    }
  }

  unlockAndStartBgm(): void {
    this.mgr.unlock();
    if (this.bgmLoaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.42, fadeMs: 600 });
    }
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }

  toggleMute(): boolean {
    this.mgr.unlock();
    return this.mgr.toggleMute();
  }

  private getNodes(): { ctx: AudioContext; out: GainNode } | null {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return null;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return { ctx, out };
  }

  /** Subtle radar sonar ping */
  playRadarPing(): void {
    const n = this.getNodes();
    if (!n) return;
    const { ctx, out } = n;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.22);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  /** Crisp tactical vector dial tick while aiming */
  playVectorTick(alignment: number): void {
    const nowMs = performance.now();
    if (nowMs - this.lastTickTime < 65) return;
    this.lastTickTime = nowMs;

    const n = this.getNodes();
    if (!n) return;
    const { ctx, out } = n;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 520 + Math.max(-1, Math.min(1, alignment)) * 180;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.15, now + 0.035);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** Engine thrust engage whoosh + lock chime */
  playLaunch(isFerry: boolean): void {
    const n = this.getNodes();
    if (!n) return;
    const { ctx, out } = n;
    const now = ctx.currentTime;

    // Low engine spool
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isFerry ? 'sawtooth' : 'triangle';
    const startHz = isFerry ? 82 : 135;
    const endHz = isFerry ? 148 : 290;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + 0.32);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(650, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.45);

    // Crisp vector-lock chirp
    const chirp = ctx.createOscillator();
    const cGain = ctx.createGain();
    chirp.type = 'sine';
    chirp.frequency.setValueAtTime(660, now);
    chirp.frequency.setValueAtTime(990, now + 0.06);
    cGain.gain.setValueAtTime(0.001, now);
    cGain.gain.linearRampToValueAtTime(0.12, now + 0.015);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    chirp.connect(cGain);
    cGain.connect(out);
    chirp.start(now);
    chirp.stop(now + 0.2);
  }

  /** Wind shear amber/red warning double-beep */
  playShearWarning(): void {
    const n = this.getNodes();
    if (!n) return;
    const { ctx, out } = n;
    const now = ctx.currentTime;

    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(840, t);
      osc.frequency.setValueAtTime(620, t + 0.07);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.15, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.14);
    }
  }

  /** Gust impact whoosh when wind shear shifts */
  playGustShift(): void {
    const n = this.getNodes();
    if (!n) return;
    const { ctx, out } = n;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.18);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.35);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);
  }

  /** Clean precision touchdown harmonic chord */
  playTouchdown(precisionPct: number): void {
    const n = this.getNodes();
    if (!n) return;
    const { ctx, out } = n;
    const now = ctx.currentTime;

    const notes = precisionPct >= 85 ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  /** Off-course / ridge collision alarm */
  playFail(): void {
    const n = this.getNodes();
    if (!n) return;
    const { ctx, out } = n;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.38);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  dispose(): void {
    this.mgr.dispose();
  }
}
