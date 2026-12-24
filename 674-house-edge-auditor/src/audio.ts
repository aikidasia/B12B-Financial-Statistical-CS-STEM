import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

// Original upbeat carnival organ calliope melody (MIDI note numbers, 0 = rest)
const MELODY_NOTES: number[] = [
  72, 76, 79, 84, 81, 79, 76, 74,
  72, 74, 76, 79, 76, 0,  79, 0,
  77, 81, 84, 81, 79, 76, 72, 76,
  74, 79, 77, 74, 72, 0,  67, 0,
  76, 79, 84, 83, 81, 79, 76, 72,
  74, 77, 81, 79, 77, 74, 71, 0,
  72, 76, 79, 84, 86, 84, 79, 76,
  74, 79, 83, 84, 84, 0,  0,  0,
];

// Oom-pah bass & chord root accompaniment (MIDI note numbers)
const BASS_NOTES: number[] = [
  48, 60, 55, 60, 48, 60, 55, 60,
  48, 60, 55, 60, 52, 60, 55, 60,
  53, 65, 57, 65, 48, 60, 55, 60,
  55, 67, 59, 67, 48, 60, 55, 60,
  48, 60, 52, 60, 53, 65, 57, 65,
  50, 62, 53, 65, 55, 67, 59, 67,
  48, 60, 52, 60, 53, 65, 55, 67,
  55, 67, 59, 67, 48, 60, 48, 0,
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class CarnivalAudio {
  private manager: AudioManager;
  private calliopeTimer: number | null = null;
  private stepIndex = 0;
  private tempoMultiplier = 1.0;
  private bgmPlaying = false;
  private lastTickAt = 0;

  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.26,
      sfxVolume: 0.55,
      muteStorageKey: 'house-edge-auditor-muted',
      defaultSfxMinGapMs: 35,
    });
  }

  public unlock(): void {
    this.manager.unlock();
    if (!this.bgmPlaying) {
      this.startCalliope();
    }
  }

  public isMuted(): boolean {
    return this.manager.isMuted();
  }

  public toggleMute(): boolean {
    this.manager.unlock();
    const muted = this.manager.toggleMute();
    if (!muted && !this.bgmPlaying) {
      this.startCalliope();
    }
    return muted;
  }

  public setTempoMultiplier(mult: number): void {
    this.tempoMultiplier = Math.max(0.85, Math.min(2.1, mult));
  }

  public startCalliope(): void {
    if (this.bgmPlaying) return;
    this.bgmPlaying = true;
    this.scheduleNextStep();
  }

  public stopCalliope(): void {
    this.bgmPlaying = false;
    if (this.calliopeTimer !== null) {
      window.clearTimeout(this.calliopeTimer);
      this.calliopeTimer = null;
    }
  }

  private scheduleNextStep(): void {
    if (!this.bgmPlaying) return;
    const baseStepMs = 215; // ~140 BPM eighth-note bouncy carnival march
    const stepMs = Math.max(92, Math.round(baseStepMs / this.tempoMultiplier));

    this.playCalliopeStep(this.stepIndex, stepMs / 1000);
    this.stepIndex = (this.stepIndex + 1) % MELODY_NOTES.length;

    this.calliopeTimer = window.setTimeout(() => {
      this.scheduleNextStep();
    }, stepMs);
  }

  private playCalliopeStep(idx: number, stepSec: number): void {
    const ctx = this.manager.context;
    const bgmGain = this.manager.bgmGain;
    if (!ctx || !bgmGain || ctx.state !== 'running' || this.manager.isMuted()) {
      return;
    }

    const now = ctx.currentTime;
    const melody = MELODY_NOTES[idx];
    const bass = BASS_NOTES[idx];

    if (melody > 0) {
      this.playPipeNote(ctx, bgmGain, midiToFreq(melody), now, stepSec * 0.88, 0.16, true);
    }
    if (bass > 0) {
      const isOom = idx % 2 === 0;
      this.playPipeNote(
        ctx,
        bgmGain,
        midiToFreq(bass),
        now,
        stepSec * (isOom ? 0.72 : 0.45),
        isOom ? 0.14 : 0.08,
        false
      );
    }
  }

  private playPipeNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    startTime: number,
    dur: number,
    peakGain: number,
    isLead: boolean
  ): void {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc1.type = isLead ? 'triangle' : 'sawtooth';
    osc2.type = isLead ? 'sine' : 'triangle';

    osc1.frequency.setValueAtTime(freq, startTime);
    // Slight steam-pipe detune & octave shimmer for authentic calliope character
    osc2.frequency.setValueAtTime(isLead ? freq * 2.003 : freq * 1.004, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isLead ? 2600 : 850, startTime);
    filter.Q.setValueAtTime(1.2, startTime);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(isLead ? 0.28 : 0.35, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.014);
    env.gain.exponentialRampToValueAtTime(peakGain * 0.65, startTime + dur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(env);
    env.connect(dest);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + dur + 0.02);
    osc2.stop(startTime + dur + 0.02);
  }

  public playClick(): void {
    const ctx = this.manager.context;
    const sfxGain = this.manager.sfxGain;
    if (!ctx || !sfxGain || this.manager.isMuted()) return;
    if (ctx.state === 'suspended') void ctx.resume();

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playTick(pitchFactor = 1.0): void {
    const perfNow = performance.now();
    if (perfNow - this.lastTickAt < 42) return;
    this.lastTickAt = perfNow;

    const ctx = this.manager.context;
    const sfxGain = this.manager.sfxGain;
    if (!ctx || !sfxGain || this.manager.isMuted()) return;
    if (ctx.state === 'suspended') void ctx.resume();

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(780 * pitchFactor, now);
    osc.frequency.exponentialRampToValueAtTime(340 * pitchFactor, now + 0.022);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public playRowExact(): void {
    const ctx = this.manager.context;
    const sfxGain = this.manager.sfxGain;
    if (!ctx || !sfxGain || this.manager.isMuted()) return;
    if (ctx.state === 'suspended') void ctx.resume();

    const now = ctx.currentTime;
    const notes = [880, 1174.66];
    notes.forEach((f, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playError(): void {
    const ctx = this.manager.context;
    const sfxGain = this.manager.sfxGain;
    if (!ctx || !sfxGain || this.manager.isMuted()) return;
    if (ctx.state === 'suspended') void ctx.resume();

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.linearRampToValueAtTime(145, now + 0.16);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playCelebrate(): void {
    const ctx = this.manager.context;
    const sfxGain = this.manager.sfxGain;
    if (!ctx || !sfxGain || this.manager.isMuted()) return;
    if (ctx.state === 'suspended') void ctx.resume();

    const now = ctx.currentTime;
    // Sparkling calliope celebration fanfare (C5 - E5 - G5 - C6 - E6)
    const freqs = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    freqs.forEach((f, i) => {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc2.frequency.setValueAtTime(f * 2, t);

      const dur = i === freqs.length - 1 ? 0.55 : 0.22;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(sfxGain);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + dur + 0.03);
      osc2.stop(t + dur + 0.03);
    });
  }

  public playAlarm(): void {
    const ctx = this.manager.context;
    const sfxGain = this.manager.sfxGain;
    if (!ctx || !sfxGain || this.manager.isMuted()) return;
    if (ctx.state === 'suspended') void ctx.resume();

    const now = ctx.currentTime;
    // Dramatic carnival brass klaxon double-blast for Hidden Weight Shift!
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.17;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(i % 2 === 0 ? 587.33 : 440, t);
      osc.frequency.linearRampToValueAtTime(i % 2 === 0 ? 520 : 390, t + 0.13);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, t);
      filter.Q.setValueAtTime(2.5, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.32, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(sfxGain);
      osc.start(t);
      osc.stop(t + 0.16);
    }
  }

  public playAuditComplete(): void {
    const ctx = this.manager.context;
    const sfxGain = this.manager.sfxGain;
    if (!ctx || !sfxGain || this.manager.isMuted()) return;
    if (ctx.state === 'suspended') void ctx.resume();

    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      const t = now + idx * 0.04;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(t);
      osc.stop(t + 0.78);
    });
  }

  public dispose(): void {
    this.stopCalliope();
    this.manager.dispose();
  }
}
