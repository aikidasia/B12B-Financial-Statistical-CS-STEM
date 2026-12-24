import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class LabAudio {
  private mgr: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.65,
      muteStorageKey: 'fairbot_lab_muted',
      defaultSfxMinGapMs: 40,
    });
  }

  async initAndUnlock(): Promise<void> {
    this.mgr.unlock();
    if (!this.loaded) {
      this.loaded = true;
      await this.mgr.load({
        bgm: 'assets/audio/bgm_lab.mp3',
        click: 'assets/audio/sfx_click.wav',
        tick: 'assets/audio/sfx_tick.wav',
        motor: 'assets/audio/sfx_motor.wav',
        correct: 'assets/audio/sfx_correct.wav',
        alert: 'assets/audio/sfx_alert.wav',
        override: 'assets/audio/sfx_override.wav',
        fanfare: 'assets/audio/sfx_fanfare.wav',
      });
    }
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 600 });
    }
  }

  play(key: 'click' | 'tick' | 'motor' | 'correct' | 'alert' | 'override' | 'fanfare'): void {
    this.mgr.unlock();
    this.mgr.playSfx(key, { jitter: key === 'click' || key === 'tick' ? 0.06 : 0 });
  }

  toggleMute(): boolean {
    this.mgr.toggleMute();
    return this.mgr.isMuted();
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }
}
