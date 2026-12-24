import { createAudio, AudioManager } from '@pillowfort/web-kit/audio';

export class LabAudio {
  private mgr: AudioManager;
  private loaded = false;
  private bgmStarted = false;
  private motorOsc: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private motorFilter: BiquadFilterNode | null = null;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.62,
      muteStorageKey: 'pid_bench_muted',
      defaultSfxMinGapMs: 32,
    });
  }

  async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      await this.mgr.load({
        bgm: 'assets/audio/lab_bgm.mp3',
        tick: 'assets/audio/sfx_tick.wav',
        fine: 'assets/audio/sfx_fine_toggle.wav',
        settled: 'assets/audio/sfx_settled.wav',
        warn: 'assets/audio/sfx_osc_warn.wav',
        reset: 'assets/audio/sfx_reset.wav',
        slip: 'assets/audio/sfx_slip.wav',
      });
    } catch {
      // Audio decode can safely fail in headless/offline environments
    }
  }

  unlockAndStartBgm(): void {
    this.mgr.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
    }
    this.ensureMotorSynth();
  }

  private ensureMotorSynth(): void {
    if (this.motorOsc || !this.mgr.context || !this.mgr.sfxGain) return;
    try {
      const ctx = this.mgr.context;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.value = 92;

      filter.type = 'lowpass';
      filter.frequency.value = 260;

      gain.gain.value = 0.0;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.mgr.sfxGain);
      osc.start();

      this.motorOsc = osc;
      this.motorFilter = filter;
      this.motorGain = gain;
    } catch {
      // Ignore WebAudio node creation errors
    }
  }

  updateMotorHum(absError: number, absVy: number, oscEnergy: number, active: boolean): void {
    if (!this.motorOsc || !this.motorGain || !this.motorFilter || !this.mgr.context) return;
    const now = this.mgr.context.currentTime;
    if (!active || this.mgr.isMuted()) {
      this.motorGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const load = Math.min(1, absVy / 220 + oscEnergy * 0.55);
    const freq = 82 + load * 115 + Math.min(40, absError * 0.4);
    const vol = 0.018 + load * 0.045;
    this.motorOsc.frequency.setTargetAtTime(freq, now, 0.05);
    this.motorFilter.frequency.setTargetAtTime(220 + load * 520, now, 0.06);
    this.motorGain.gain.setTargetAtTime(vol, now, 0.06);
  }

  playTick(pitch = 1.0): void {
    this.mgr.playSfx('tick', { volume: 0.42, rate: pitch, jitter: 0.03, minGapMs: 36 });
  }

  playFineToggle(enabled: boolean): void {
    this.mgr.playSfx('fine', { volume: 0.55, rate: enabled ? 1.15 : 0.88, minGapMs: 60 });
  }

  playSettled(): void {
    this.mgr.playSfx('settled', { volume: 0.72, minGapMs: 300 });
  }

  playOscWarn(): void {
    this.mgr.playSfx('warn', { volume: 0.32, minGapMs: 550 });
  }

  playReset(): void {
    this.mgr.playSfx('reset', { volume: 0.52, minGapMs: 120 });
  }

  playSlip(): void {
    this.mgr.playSfx('slip', { volume: 0.45, minGapMs: 420 });
  }

  toggleMute(): boolean {
    return this.mgr.toggleMute();
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }

  dispose(): void {
    try {
      this.motorOsc?.stop();
      this.motorOsc?.disconnect();
      this.motorFilter?.disconnect();
      this.motorGain?.disconnect();
    } catch {
      // ignore
    }
    this.motorOsc = null;
    this.motorFilter = null;
    this.motorGain = null;
    this.mgr.dispose();
  }
}
