import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey =
  | 'switch_on'
  | 'switch_off'
  | 'storage_mode'
  | 'storm_alert'
  | 'warning'
  | 'upgrade'
  | 'victory'
  | 'blackout';

export class GridAudio {
  private readonly manager: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.7,
      muteStorageKey: 'gridpulse24_muted',
      defaultSfxMinGapMs: 70,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      await this.manager.load({
        bgm: 'assets/audio/bgm_control_room.mp3',
        switch_on: 'assets/audio/sfx_switch_on.wav',
        switch_off: 'assets/audio/sfx_switch_off.wav',
        storage_mode: 'assets/audio/sfx_storage_mode.wav',
        storm_alert: 'assets/audio/sfx_storm_alert.wav',
        warning: 'assets/audio/sfx_warning.wav',
        upgrade: 'assets/audio/sfx_upgrade.wav',
        victory: 'assets/audio/sfx_victory.wav',
        blackout: 'assets/audio/sfx_blackout.wav',
      });
    } catch {
      // Non-fatal in headless or restricted audio environments
    }
  }

  unlockAndPlayBgm(): void {
    this.manager.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.manager.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 600 });
    }
  }

  play(key: SfxKey, opts?: { volume?: number; rate?: number; minGapMs?: number }): void {
    this.manager.playSfx(key, opts);
  }

  toggleMute(): boolean {
    this.manager.toggleMute();
    return this.manager.isMuted();
  }

  isMuted(): boolean {
    return this.manager.isMuted();
  }
}
