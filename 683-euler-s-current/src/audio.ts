import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey =
  | 'buoy_drop'
  | 'euler_step'
  | 'step_size'
  | 'eq_correct'
  | 'eq_wrong'
  | 'error_warn'
  | 'reboot'
  | 'laser_sweep'
  | 'ui_click';

const AUDIO_TRACKS: Record<string, string> = {
  bgm: 'assets/audio/bgm_ocean_lab.mp3',
  buoy_drop: 'assets/audio/sfx_buoy_drop.wav',
  euler_step: 'assets/audio/sfx_euler_step.wav',
  step_size: 'assets/audio/sfx_step_size.wav',
  eq_correct: 'assets/audio/sfx_eq_correct.wav',
  eq_wrong: 'assets/audio/sfx_eq_wrong.wav',
  error_warn: 'assets/audio/sfx_error_warn.wav',
  reboot: 'assets/audio/sfx_reboot.wav',
  laser_sweep: 'assets/audio/sfx_laser_sweep.wav',
  ui_click: 'assets/audio/sfx_ui_click.wav',
};

export class SoundController {
  private manager: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.65,
      muteStorageKey: 'eulers_current_muted',
      defaultSfxMinGapMs: 45,
    });
  }

  async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      await this.manager.load(AUDIO_TRACKS);
    } catch {
      // Non-fatal if audio decoding fails in headless environment
    }
  }

  unlockAndStartBgm(): void {
    this.manager.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.manager.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 600 });
    }
  }

  play(key: SfxKey, opts?: { volume?: number; rate?: number; jitter?: number }): void {
    this.manager.unlock();
    this.manager.playSfx(key, opts);
  }

  toggleMute(): boolean {
    this.manager.unlock();
    return this.manager.toggleMute();
  }

  isMuted(): boolean {
    return this.manager.isMuted();
  }

  dispose(): void {
    this.manager.dispose();
  }
}
