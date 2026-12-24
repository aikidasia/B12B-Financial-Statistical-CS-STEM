import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey =
  | 'click'
  | 'filter'
  | 'scan'
  | 'correct'
  | 'error'
  | 'flare'
  | 'signal_lock'
  | 'mission_complete';

export class StationAudio {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.38,
      sfxVolume: 0.72,
      muteStorageKey: 'sfw_muted',
      defaultSfxMinGapMs: 45,
    });
  }

  async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.audio.load({
      bgm: 'assets/audio/orbital_bgm.mp3',
      click: 'assets/audio/sfx_click.wav',
      filter: 'assets/audio/sfx_filter.wav',
      scan: 'assets/audio/sfx_scan.wav',
      correct: 'assets/audio/sfx_correct.wav',
      error: 'assets/audio/sfx_error.wav',
      flare: 'assets/audio/sfx_flare.wav',
      signal_lock: 'assets/audio/sfx_signal_lock.wav',
      mission_complete: 'assets/audio/sfx_mission_complete.wav',
    });
  }

  unlockAndStartBgm(): void {
    this.audio.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.36, fadeMs: 900 });
    }
  }

  play(key: SfxKey, opts?: { volume?: number; rate?: number }): void {
    this.audio.unlock();
    this.audio.playSfx(key, opts);
  }

  toggleMute(): boolean {
    const next = this.audio.toggleMute();
    return next;
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }
}
