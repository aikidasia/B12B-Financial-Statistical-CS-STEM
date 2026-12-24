import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

const TRACKS: Record<string, string> = {
  bgm: 'assets/audio/bgm_lab_focus.mp3',
  tap_blue: 'assets/audio/tap_blue.wav',
  correct: 'assets/audio/confirm_correct.wav',
  wrong: 'assets/audio/confirm_wrong.wav',
  timeout: 'assets/audio/timeout_penalty.wav',
  tick: 'assets/audio/timer_tick.wav',
  next: 'assets/audio/dossier_next.wav',
  complete: 'assets/audio/sprint_complete.wav',
};

export class LabAudio {
  private audio: AudioManager;
  private loaded = false;
  private loadingPromise: Promise<void> | null = null;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.24,
      sfxVolume: 0.72,
      muteStorageKey: 'graph_trace_sprint_muted',
      defaultSfxMinGapMs: 40,
    });
  }

  public unlockAndStart(): void {
    this.audio.unlock();
    if (!this.loadingPromise) {
      this.loadingPromise = this.audio.load(TRACKS).then(() => {
        this.loaded = true;
        if (!this.bgmStarted) {
          this.bgmStarted = true;
          this.audio.playBgm('bgm', { loop: true, volume: 0.26, fadeMs: 600 });
        }
      }).catch(() => {
        // Ignore audio decode errors in headless environments
      });
    } else if (this.loaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.26, fadeMs: 400 });
    }
  }

  public playTapBlue(): void {
    this.audio.playSfx('tap_blue', { volume: 0.75, jitter: 0.03 });
  }

  public playCorrect(): void {
    this.audio.playSfx('correct', { volume: 0.78 });
  }

  public playWrong(): void {
    this.audio.playSfx('wrong', { volume: 0.72 });
  }

  public playTimeout(): void {
    this.audio.playSfx('timeout', { volume: 0.78 });
  }

  public playTick(): void {
    this.audio.playSfx('tick', { volume: 0.48, minGapMs: 180 });
  }

  public playNext(): void {
    this.audio.playSfx('next', { volume: 0.45 });
  }

  public playComplete(): void {
    this.audio.playSfx('complete', { volume: 0.8 });
  }

  public toggleMute(): boolean {
    return this.audio.toggleMute();
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }
}
