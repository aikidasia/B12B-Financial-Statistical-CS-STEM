import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey =
  | 'ratchet_click'
  | 'gear_clunk'
  | 'gear_jam'
  | 'rope_creak'
  | 'hydraulic_hiss'
  | 'success_chime'
  | 'blueprint_unlock'
  | 'reset_clank';

class WorkshopAudio {
  private manager: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.72,
      muteStorageKey: 'torque_tackle_mute_v1',
      defaultSfxMinGapMs: 45,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.manager.load({
      bgm: 'assets/audio/workshop_bgm.mp3',
      ratchet_click: 'assets/audio/ratchet_click.wav',
      gear_clunk: 'assets/audio/gear_clunk.wav',
      gear_jam: 'assets/audio/gear_jam.wav',
      rope_creak: 'assets/audio/rope_creak.wav',
      hydraulic_hiss: 'assets/audio/hydraulic_hiss.wav',
      success_chime: 'assets/audio/success_chime.wav',
      blueprint_unlock: 'assets/audio/blueprint_unlock.wav',
      reset_clank: 'assets/audio/reset_clank.wav',
    });
  }

  unlockAndStartBgm(): void {
    this.manager.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.manager.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 600 });
    }
  }

  play(key: SfxKey, rate = 1.0, volume = 0.85): void {
    this.manager.unlock();
    this.manager.playSfx(key, { rate, volume, jitter: 0.04 });
  }

  toggleMute(): boolean {
    this.manager.unlock();
    const muted = this.manager.toggleMute();
    return muted;
  }

  isMuted(): boolean {
    return this.manager.isMuted();
  }
}

export const workshopAudio = new WorkshopAudio();
