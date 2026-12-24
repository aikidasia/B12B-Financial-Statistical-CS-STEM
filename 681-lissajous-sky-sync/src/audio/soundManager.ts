import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey =
  | 'ui_click'
  | 'sparkle'
  | 'checkpoint'
  | 'collision'
  | 'wind'
  | 'victory'
  | 'launch';

export class SoundManager {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor(initialMuted = false) {
    this.audio = createAudio({
      bgmVolume: 0.36,
      sfxVolume: 0.72,
      muted: initialMuted,
      muteStorageKey: 'lissajous_sky_sync_muted',
      defaultSfxMinGapMs: 45,
    });
  }

  async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      await this.audio.load({
        bgm: 'assets/audio/bgm_sky_sync.mp3',
        ui_click: 'assets/audio/sfx_ui_click.wav',
        sparkle: 'assets/audio/sfx_sparkle.wav',
        checkpoint: 'assets/audio/sfx_checkpoint.wav',
        collision: 'assets/audio/sfx_collision.wav',
        wind: 'assets/audio/sfx_wind.wav',
        victory: 'assets/audio/sfx_victory.wav',
        launch: 'assets/audio/sfx_launch.wav',
      });
    } catch {
      // Non-fatal if audio decode fails in headless environments
    }
  }

  unlockAndStartBgm(): void {
    this.audio.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.36, fadeMs: 600 });
    }
  }

  playSfx(key: SfxKey, opts?: { volume?: number; rate?: number; jitter?: number }): void {
    this.audio.unlock();
    this.audio.playSfx(key, opts);
  }

  toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    if (!muted && !this.bgmStarted) {
      this.unlockAndStartBgm();
    }
    return muted;
  }

  setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  dispose(): void {
    this.audio.dispose();
  }
}
