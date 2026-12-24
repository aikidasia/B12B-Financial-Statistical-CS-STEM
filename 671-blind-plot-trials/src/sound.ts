import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey =
  | 'click'
  | 'assign'
  | 'shuffle'
  | 'blind'
  | 'grow'
  | 'frost'
  | 'heater'
  | 'success'
  | 'error'
  | 'harvest'
  | 'fanfare';

class SoundController {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.36,
      sfxVolume: 0.65,
      muteStorageKey: 'blind_plot_trials_muted',
      defaultSfxMinGapMs: 45,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.audio.load({
      bgm: 'assets/audio/bgm_lab.mp3',
      click: 'assets/audio/sfx_click.wav',
      assign: 'assets/audio/sfx_assign.wav',
      shuffle: 'assets/audio/sfx_shuffle.wav',
      blind: 'assets/audio/sfx_blind.wav',
      grow: 'assets/audio/sfx_grow.wav',
      frost: 'assets/audio/sfx_frost.wav',
      heater: 'assets/audio/sfx_heater.wav',
      success: 'assets/audio/sfx_success.wav',
      error: 'assets/audio/sfx_error.wav',
      harvest: 'assets/audio/sfx_harvest.wav',
      fanfare: 'assets/audio/sfx_fanfare.wav',
    });
  }

  unlockAndStartBgm(): void {
    this.audio.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 400 });
    }
  }

  play(key: SfxKey, rate = 1.0): void {
    this.audio.playSfx(key, { rate, jitter: 0.04 });
  }

  toggleMute(): boolean {
    this.audio.toggleMute();
    return this.audio.isMuted();
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }
}

export const sound = new SoundController();
