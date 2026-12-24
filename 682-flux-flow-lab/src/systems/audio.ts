import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 256;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const k = Math.max(1, amount);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

export class LabAudio {
  private manager: AudioManager;
  private unlocked = false;
  private bgmLoaded = false;

  // Continuous hydraulics & clog rumble nodes
  private flowGain: GainNode | null = null;
  private flowFilter: BiquadFilterNode | null = null;
  private rumbleGain: GainNode | null = null;
  private rumbleOsc1: OscillatorNode | null = null;
  private rumbleOsc2: OscillatorNode | null = null;
  private rumbleShaper: WaveShaperNode | null = null;
  private rumbleFilter: BiquadFilterNode | null = null;
  private lastValveClickAt = 0;
  private lastSparkAt = 0;

  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.72,
      muteStorageKey: 'flux_flow_lab_mute',
      defaultSfxMinGapMs: 40,
    });
  }

  public async unlockAndStart(): Promise<void> {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      await this.manager.unlock();
      if (!this.bgmLoaded) {
        this.bgmLoaded = true;
        const res = await this.manager.load({ bgm: 'assets/audio/lab_bgm.mp3' });
        if (res.loaded.includes('bgm')) {
          this.manager.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 600 });
        }
      }
      this.initContinuousSynths();
    } catch {
      // Ignore autoplay errors before gesture
    }
  }

  private initContinuousSynths(): void {
    const ctx = this.manager.context;
    const sfxBus = this.manager.sfxGain;
    if (!ctx || !sfxBus || this.flowGain) return;

    // 1. Continuous water flow noise bed
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.12) * 0.45;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    this.flowFilter = ctx.createBiquadFilter();
    this.flowFilter.type = 'bandpass';
    this.flowFilter.frequency.value = 520;
    this.flowFilter.Q.value = 1.4;

    this.flowGain = ctx.createGain();
    this.flowGain.gain.value = 0.0001;

    noiseSrc.connect(this.flowFilter);
    this.flowFilter.connect(this.flowGain);
    this.flowGain.connect(sfxBus);
    noiseSrc.start();

    // 2. Deep distorted bass rumble for pipe clogs & pressure spikes
    this.rumbleOsc1 = ctx.createOscillator();
    this.rumbleOsc1.type = 'sine';
    this.rumbleOsc1.frequency.value = 42;

    this.rumbleOsc2 = ctx.createOscillator();
    this.rumbleOsc2.type = 'sawtooth';
    this.rumbleOsc2.frequency.value = 56;

    this.rumbleShaper = ctx.createWaveShaper();
    this.rumbleShaper.curve = makeDistortionCurve(28);
    this.rumbleShaper.oversample = '2x';

    this.rumbleFilter = ctx.createBiquadFilter();
    this.rumbleFilter.type = 'lowpass';
    this.rumbleFilter.frequency.value = 135;
    this.rumbleFilter.Q.value = 4.2;

    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0.0001;

    this.rumbleOsc1.connect(this.rumbleShaper);
    this.rumbleOsc2.connect(this.rumbleShaper);
    this.rumbleShaper.connect(this.rumbleFilter);
    this.rumbleFilter.connect(this.rumbleGain);
    this.rumbleGain.connect(sfxBus);

    this.rumbleOsc1.start();
    this.rumbleOsc2.start();
  }

  public updateContinuous(
    isRunning: boolean,
    normalizedFlow: number,
    pressurePct: number,
    clogActive: boolean
  ): void {
    const ctx = this.manager.context;
    if (!ctx || !this.flowGain || !this.flowFilter || !this.rumbleGain || !this.rumbleFilter) return;

    const now = ctx.currentTime;
    const targetFlowGain = isRunning && normalizedFlow > 0.02 ? 0.03 + normalizedFlow * 0.11 : 0.0001;
    const targetFlowFreq = 320 + normalizedFlow * 680;
    this.flowGain.gain.setTargetAtTime(targetFlowGain, now, 0.08);
    this.flowFilter.frequency.setTargetAtTime(targetFlowFreq, now, 0.08);

    // Deep bass rumble rises & distorts during clogs / high pressure
    const pressureNorm = Math.max(0, Math.min(1, pressurePct / 100));
    const clogBoost = clogActive ? 1 : 0.35;
    const rumbleLevel =
      isRunning && (clogActive || pressureNorm > 0.45)
        ? Math.min(0.42, (0.04 + pressureNorm * pressureNorm * 0.38) * clogBoost)
        : 0.0001;

    this.rumbleGain.gain.setTargetAtTime(rumbleLevel, now, 0.07);
    this.rumbleFilter.frequency.setTargetAtTime(95 + pressureNorm * 240, now, 0.07);

    if (this.rumbleOsc1 && this.rumbleOsc2) {
      this.rumbleOsc1.frequency.setTargetAtTime(38 + pressureNorm * 18, now, 0.08);
      this.rumbleOsc2.frequency.setTargetAtTime(52 + pressureNorm * 26, now, 0.08);
    }
    if (this.rumbleShaper && clogActive && pressureNorm > 0.65) {
      this.rumbleShaper.curve = makeDistortionCurve(30 + pressureNorm * 90);
    }
  }

  public playValveClick(pitchRatio = 0.5): void {
    const ctx = this.manager.context;
    const sfx = this.manager.sfxGain;
    if (!ctx || !sfx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastValveClickAt < 45) return;
    this.lastValveClickAt = nowMs;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380 + pitchRatio * 340, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.045);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(sfx);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playSpark(): void {
    const ctx = this.manager.context;
    const sfx = this.manager.sfxGain;
    if (!ctx || !sfx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastSparkAt < 110) return;
    this.lastSparkAt = nowMs;

    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2600;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    src.connect(hp);
    hp.connect(g);
    g.connect(sfx);
    src.start(now);
  }

  public playClogAlert(): void {
    const ctx = this.manager.context;
    const sfx = this.manager.sfxGain;
    if (!ctx || !sfx) return;
    const now = ctx.currentTime;
    [0, 0.16].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now + offset);
      osc.frequency.linearRampToValueAtTime(155, now + offset + 0.13);
      gain.gain.setValueAtTime(0.18, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(gain);
      gain.connect(sfx);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    });
  }

  public playPurgeHiss(): void {
    const ctx = this.manager.context;
    const sfx = this.manager.sfxGain;
    if (!ctx || !sfx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.32);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.4));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    src.connect(bp);
    bp.connect(g);
    g.connect(sfx);
    src.start(now);
  }

  public playPredictionChime(tier: 'exact' | 'close' | 'miss'): void {
    const ctx = this.manager.context;
    const sfx = this.manager.sfxGain;
    if (!ctx || !sfx) return;
    const now = ctx.currentTime;

    const notes =
      tier === 'exact'
        ? [523.25, 659.25, 783.99, 1046.5]
        : tier === 'close'
          ? [440, 554.37, 659.25]
          : [220, 174.61];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = tier === 'miss' ? 'sawtooth' : 'sine';
      const t0 = now + idx * 0.075;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(tier === 'miss' ? 0.14 : 0.18, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + (tier === 'miss' ? 0.24 : 0.32));
      osc.connect(g);
      g.connect(sfx);
      osc.start(t0);
      osc.stop(t0 + 0.35);
    });
  }

  public playStepSelect(correct: boolean): void {
    const ctx = this.manager.context;
    const sfx = this.manager.sfxGain;
    if (!ctx || !sfx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = correct ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(correct ? 620 : 210, now);
    if (correct) osc.frequency.exponentialRampToValueAtTime(880, now + 0.11);
    else osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(sfx);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playBlowout(): void {
    const ctx = this.manager.context;
    const sfx = this.manager.sfxGain;
    if (!ctx || !sfx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(g);
    g.connect(sfx);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  public toggleMute(): boolean {
    return this.manager.toggleMute();
  }

  public isMuted(): boolean {
    return this.manager.isMuted();
  }
}
