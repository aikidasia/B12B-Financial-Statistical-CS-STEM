import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey = 'click' | 'tick' | 'cash' | 'loss' | 'alert' | 'deal' | 'win';

class CafeAudio {
  private manager: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.65,
      muteStorageKey: 'smoothie_breakeven_muted',
      defaultSfxMinGapMs: 35,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      await this.manager.load({
        bgm: 'assets/audio/bgm_cafe.mp3',
        click: 'assets/audio/sfx_click.wav',
        tick: 'assets/audio/sfx_tick.wav',
        cash: 'assets/audio/sfx_cash.wav',
        loss: 'assets/audio/sfx_loss.wav',
        alert: 'assets/audio/sfx_alert.wav',
        deal: 'assets/audio/sfx_deal.wav',
        win: 'assets/audio/sfx_win.wav',
      });
    } catch {
      // Audio failure must never block gameplay
    }
  }

  unlockAndStartBgm(): void {
    this.manager.unlock();
    if (!this.loaded) {
      void this.init().then(() => {
        if (!this.bgmStarted) {
          this.bgmStarted = true;
          this.manager.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 600 });
        }
      });
      return;
    }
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
    const muted = this.manager.toggleMute();
    if (!muted && !this.bgmStarted) {
      this.unlockAndStartBgm();
    }
    return muted;
  }

  isMuted(): boolean {
    return this.manager.isMuted();
  }
}

export const cafeAudio = new CafeAudio();
