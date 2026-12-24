import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey = 'snap' | 'join' | 'filter' | 'error' | 'undo' | 'stamp' | 'click';

export class SoundController {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.72,
      muteStorageKey: 'ecoquery_muted_v1',
      defaultSfxMinGapMs: 45,
    });
  }

  async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.audio.load({
      bgm: 'assets/audio/bgm_pipeline.mp3',
      snap: 'assets/audio/sfx_snap.wav',
      join: 'assets/audio/sfx_join.wav',
      filter: 'assets/audio/sfx_filter.wav',
      error: 'assets/audio/sfx_error.wav',
      undo: 'assets/audio/sfx_undo.wav',
      stamp: 'assets/audio/sfx_stamp.wav',
      click: 'assets/audio/sfx_click.wav',
    });
  }

  unlockAndStartBgm(): void {
    this.audio.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
    }
  }

  play(key: SfxKey): void {
    this.audio.unlock();
    const rateJitter = key === 'snap' || key === 'filter' || key === 'click' ? 0.04 : 0;
    this.audio.playSfx(key, { jitter: rateJitter });
  }

  toggleMute(): boolean {
    this.audio.unlock();
    const nextMuted = this.audio.toggleMute();
    if (!nextMuted && !this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 400 });
    }
    return nextMuted;
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  dispose(): void {
    this.audio.dispose();
  }
}
