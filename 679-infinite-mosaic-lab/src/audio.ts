import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

// D major pentatonic frequencies for luminous ascending crystalline chimes
const CHIME_SCALE = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.0,  // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0,  // A5
  987.77, // B5
  1174.66, // D6
  1318.51, // E6
  1479.98, // F#6
];

export class StudioAudio {
  private manager: AudioManager;
  private bgmLoaded = false;
  private bgmStarted = false;
  private unlocked = false;

  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.65,
      muteStorageKey: 'infinite_mosaic_lab_muted',
      defaultSfxMinGapMs: 28,
    });
  }

  public async preload(): Promise<void> {
    try {
      const res = await this.manager.load({
        studio_bgm: 'assets/audio/studio_bgm.mp3',
      });
      this.bgmLoaded = res.loaded.includes('studio_bgm');
    } catch {
      this.bgmLoaded = false;
    }
  }

  public unlockAndStartBgm(): void {
    if (!this.unlocked) {
      this.manager.unlock();
      this.unlocked = true;
    }
    if (!this.bgmStarted && this.bgmLoaded && !this.manager.isMuted()) {
      this.bgmStarted = true;
      this.manager.playBgm('studio_bgm', { loop: true, volume: 0.34, fadeMs: 900 });
    }
  }

  public isMuted(): boolean {
    return this.manager.isMuted();
  }

  public toggleMute(): boolean {
    this.manager.unlock();
    this.unlocked = true;
    const muted = this.manager.toggleMute();
    if (!muted && !this.bgmStarted && this.bgmLoaded) {
      this.bgmStarted = true;
      this.manager.playBgm('studio_bgm', { loop: true, volume: 0.34, fadeMs: 600 });
    }
    return muted;
  }

  public playClick(high = false): void {
    const ctx = this.manager.context;
    const dest = this.manager.sfxGain;
    if (!ctx || !dest || this.manager.isMuted()) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(high ? 920 : 640, now);
    osc.frequency.exponentialRampToValueAtTime(high ? 520 : 340, now + 0.045);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playTileChime(termIndex: number, isNegative = false): void {
    const ctx = this.manager.context;
    const dest = this.manager.sfxGain;
    if (!ctx || !dest || this.manager.isMuted()) return;

    const now = ctx.currentTime;
    const noteIdx = Math.min(CHIME_SCALE.length - 1, Math.max(0, termIndex - 1));
    const baseFreq = CHIME_SCALE[noteIdx] * (isNegative ? 0.94387 : 1.0); // subtle semitone tint for negative terms

    // Primary crystalline sine
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(baseFreq, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(baseFreq * 2, now);

    const amp = Math.max(0.055, 0.16 - termIndex * 0.006);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    const g2 = ctx.createGain();
    g2.gain.value = 0.22;

    osc1.connect(gain);
    osc2.connect(g2);
    g2.connect(gain);
    gain.connect(dest);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.38);
    osc2.stop(now + 0.38);
  }

  public playConvergeChord(): void {
    const ctx = this.manager.context;
    const dest = this.manager.sfxGain;
    if (!ctx || !dest || this.manager.isMuted()) return;

    const now = ctx.currentTime;
    // Warm D major 9th chord (D4, F#4, A4, C#5, E5)
    const freqs = [293.66, 369.99, 440.0, 554.37, 659.25];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      const start = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.25);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 1.3);
    });
  }

  public playExplosion(): void {
    const ctx = this.manager.context;
    const dest = this.manager.sfxGain;
    if (!ctx || !dest || this.manager.isMuted()) return;

    const now = ctx.currentTime;

    // 1. Sub-bass impact rumble
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.65);

    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(280, now);

    subGain.gain.setValueAtTime(0.28, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

    sub.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(dest);
    sub.start(now);
    sub.stop(now + 0.75);

    // 2. Crystalline glass shatter noise burst
    const bufLen = Math.floor(ctx.sampleRate * 0.55);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.14));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(2200, now);
    band.Q.value = 1.4;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.26, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    noise.connect(band);
    band.connect(nGain);
    nGain.connect(dest);
    noise.start(now);

    // 3. Dissonant metallic shard pings
    [1380, 1790, 2310, 995].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const t0 = now + i * 0.03;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.78, t0 + 0.22);
      g.gain.setValueAtTime(0.075, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    });
  }
}
