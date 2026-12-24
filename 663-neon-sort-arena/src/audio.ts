import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

const SFX_TRACKS: Record<string, string> = {
  bgm: 'assets/audio/bgm_arena.mp3',
  compare: 'assets/audio/sfx_compare.wav',
  swap: 'assets/audio/sfx_swap.wav',
  split: 'assets/audio/sfx_split.wav',
  pivot: 'assets/audio/sfx_pivot.wav',
  turbo: 'assets/audio/sfx_turbo.wav',
  overtime: 'assets/audio/sfx_overtime.wav',
  complete: 'assets/audio/sfx_complete.wav',
  error: 'assets/audio/sfx_error.wav',
  click: 'assets/audio/sfx_click.wav',
};

export class ArenaAudio {
  private mgr: AudioManager;
  private loaded = false;
  private loadingPromise: Promise<void> | null = null;
  private bgmStarted = false;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.65,
      muteStorageKey: 'neon_sort_arena_muted',
      defaultSfxMinGapMs: 28,
    });
  }

  public unlockAndStartBgm(): void {
    this.mgr.unlock();
    if (!this.loadingPromise) {
      this.loadingPromise = this.mgr.load(SFX_TRACKS).then(() => {
        this.loaded = true;
        if (!this.bgmStarted) {
          this.bgmStarted = true;
          this.mgr.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 450 });
        }
      });
    } else if (this.loaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 300 });
    }
  }

  public isMuted(): boolean {
    return this.mgr.isMuted();
  }

  public toggleMute(): boolean {
    this.unlockAndStartBgm();
    const muted = this.mgr.toggleMute();
    if (!muted) {
      this.playClick();
    }
    return muted;
  }

  public playCompare(normalizedVal = 0.5): void {
    if (!this.loaded) return;
    const rate = 0.72 + Math.max(0, Math.min(1, normalizedVal)) * 0.75;
    this.mgr.playSfx('compare', { volume: 0.32, rate, minGapMs: 35 });
  }

  public playSwap(normalizedVal = 0.5): void {
    if (!this.loaded) return;
    const rate = 0.8 + Math.max(0, Math.min(1, normalizedVal)) * 0.55;
    this.mgr.playSfx('swap', { volume: 0.52, rate, minGapMs: 32 });
  }

  public playSplit(): void {
    if (!this.loaded) return;
    this.mgr.playSfx('split', { volume: 0.65, rate: 1.0, minGapMs: 40 });
  }

  public playPivot(): void {
    if (!this.loaded) return;
    this.mgr.playSfx('pivot', { volume: 0.62, rate: 1.0, minGapMs: 40 });
  }

  public playTurbo(): void {
    if (!this.loaded) return;
    this.mgr.playSfx('turbo', { volume: 0.78, rate: 1.0, minGapMs: 80 });
  }

  public playOvertime(): void {
    if (!this.loaded) return;
    this.mgr.playSfx('overtime', { volume: 0.55, rate: 1.0, minGapMs: 320 });
  }

  public playComplete(): void {
    if (!this.loaded) return;
    this.mgr.playSfx('complete', { volume: 0.75, rate: 1.0, minGapMs: 120 });
  }

  public playError(): void {
    if (!this.loaded) return;
    this.mgr.playSfx('error', { volume: 0.55, rate: 1.0, minGapMs: 80 });
  }

  public playClick(): void {
    if (!this.loaded) return;
    this.mgr.playSfx('click', { volume: 0.45, rate: 1.0, minGapMs: 25 });
  }
}
