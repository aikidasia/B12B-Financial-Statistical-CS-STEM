import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey =
  | 'select'
  | 'scale'
  | 'cash'
  | 'alert'
  | 'shield'
  | 'strain'
  | 'complete';

export class SoundController {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.65,
      muteStorageKey: 'premium_peril_muted',
      defaultSfxMinGapMs: 45,
    });
  }

  async initAndUnlock(): Promise<void> {
    this.audio.unlock();
    if (!this.loaded) {
      this.loaded = true;
      await this.audio.load({
        bgm: 'assets/audio/bgm_actuarial.mp3',
        select: 'assets/audio/sfx_select.wav',
        scale: 'assets/audio/sfx_scale.wav',
        cash: 'assets/audio/sfx_cash.wav',
        alert: 'assets/audio/sfx_alert.wav',
        shield: 'assets/audio/sfx_shield.wav',
        strain: 'assets/audio/sfx_strain.wav',
        complete: 'assets/audio/sfx_complete.wav',
      });
    }
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 600 });
    }
  }

  play(key: SfxKey, opts?: { rate?: number; jitter?: number; volume?: number }): void {
    if (!this.loaded) return;
    this.audio.playSfx(key, opts);
  }

  toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    return muted;
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }
}
