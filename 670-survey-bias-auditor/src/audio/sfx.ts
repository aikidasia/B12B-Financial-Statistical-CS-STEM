import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

const TRACKS: Record<string, string> = {
  bgm: 'assets/audio/newsroom_bgm.mp3',
  dot_tick: 'assets/audio/dot_tick.wav',
  draw_complete: 'assets/audio/draw_complete.wav',
  phrase_swap: 'assets/audio/phrase_swap.wav',
  stamp_thud: 'assets/audio/stamp_thud.wav',
  press_chime: 'assets/audio/press_chime.wav',
  retraction_buzz: 'assets/audio/retraction_buzz.wav',
  timer_tick: 'assets/audio/timer_tick.wav',
  probation_alert: 'assets/audio/probation_alert.wav',
};

export class SfxManager {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.65,
      muteStorageKey: 'survey_bias_auditor_muted',
      defaultSfxMinGapMs: 22,
    });
  }

  public async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.audio.load(TRACKS);
  }

  public unlockAndStartBgm(): void {
    this.audio.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      void this.preload().then(() => {
        this.audio.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
      });
    }
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    this.audio.toggleMute();
    return this.audio.isMuted();
  }

  public playDotTick(stepIndex = 0): void {
    const rate = 0.92 + (stepIndex % 8) * 0.035;
    this.audio.playSfx('dot_tick', { volume: 0.32, rate, minGapMs: 24 });
  }

  public playDrawComplete(): void {
    this.audio.playSfx('draw_complete', { volume: 0.55 });
  }

  public playPhraseSwap(): void {
    this.audio.playSfx('phrase_swap', { volume: 0.6, jitter: 0.06 });
  }

  public playStamp(): void {
    this.audio.playSfx('stamp_thud', { volume: 0.72 });
  }

  public playPressChime(): void {
    this.audio.playSfx('press_chime', { volume: 0.65 });
  }

  public playRetraction(): void {
    this.audio.playSfx('retraction_buzz', { volume: 0.65 });
  }

  public playTimerTick(): void {
    this.audio.playSfx('timer_tick', { volume: 0.35, minGapMs: 700 });
  }

  public playProbationAlert(): void {
    this.audio.playSfx('probation_alert', { volume: 0.65 });
  }
}
