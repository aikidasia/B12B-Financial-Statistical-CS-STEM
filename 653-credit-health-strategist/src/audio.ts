import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class SoundController {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.24,
      sfxVolume: 0.72,
      muteStorageKey: 'chs_muted',
      defaultSfxMinGapMs: 45,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      await this.audio.load({
        bgm: 'assets/audio/bgm_terminal.mp3',
        click: 'assets/audio/sfx_click.wav',
        tick: 'assets/audio/sfx_tick.wav',
        alert: 'assets/audio/sfx_alert.wav',
        cardPaid: 'assets/audio/sfx_card_paid.wav',
        register: 'assets/audio/sfx_register.wav',
      });
    } catch {
      // Non-fatal in headless or restricted environments
    }
  }

  unlockAndStartBgm(): void {
    this.audio.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, fadeMs: 600 });
    }
  }

  playClick(): void {
    this.audio.playSfx('click', { volume: 0.55, jitter: 0.04 });
  }

  playTick(): void {
    this.audio.playSfx('tick', { volume: 0.42, jitter: 0.03, minGapMs: 65 });
  }

  playAlert(): void {
    this.audio.playSfx('alert', { volume: 0.85 });
  }

  playCardPaid(): void {
    this.audio.playSfx('cardPaid', { volume: 0.8 });
  }

  playCashRegister(): void {
    this.audio.playSfx('register', { volume: 0.92 });
  }

  toggleMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    if (!muted && !this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, fadeMs: 300 });
    }
    return muted;
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }
}
