import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class SoundManager {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.65,
      muteStorageKey: 'civic_grid_command_muted',
      defaultSfxMinGapMs: 40,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.audio.load({
      bgm: 'assets/audio/bgm_command.mp3',
      click: 'assets/audio/sfx_click.wav',
      open: 'assets/audio/sfx_open.wav',
      verify: 'assets/audio/sfx_verify.wav',
      error: 'assets/audio/sfx_error.wav',
      conduit: 'assets/audio/sfx_conduit.wav',
      fanfare: 'assets/audio/sfx_fanfare.wav',
    });
  }

  unlockAndStartBgm(): void {
    this.audio.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
    }
  }

  playClick(): void {
    this.audio.unlock();
    this.audio.playSfx('click', { volume: 0.55, jitter: 0.05 });
  }

  playOpen(): void {
    this.audio.unlock();
    this.audio.playSfx('open', { volume: 0.55 });
  }

  playVerify(): void {
    this.audio.unlock();
    this.audio.playSfx('verify', { volume: 0.72 });
  }

  playError(): void {
    this.audio.unlock();
    this.audio.playSfx('error', { volume: 0.68 });
  }

  playConduit(): void {
    this.audio.unlock();
    this.audio.playSfx('conduit', { volume: 0.5 });
  }

  playFanfare(): void {
    this.audio.unlock();
    this.audio.playSfx('fanfare', { volume: 0.85 });
  }

  toggleMute(): boolean {
    this.audio.toggleMute();
    return this.audio.isMuted();
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  dispose(): void {
    this.audio.dispose();
  }
}
