import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class VaultAudio {
  private mgr: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.72,
      muteStorageKey: 'cipher_wheel_vault_muted',
      defaultSfxMinGapMs: 28,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.mgr.load({
      bgm: 'assets/audio/bgm_cipher_lab.mp3',
      click: 'assets/audio/sfx_click.wav',
      snap: 'assets/audio/sfx_snap.wav',
      error: 'assets/audio/sfx_error.wav',
      shuffle: 'assets/audio/sfx_shuffle.wav',
      mix: 'assets/audio/sfx_mix.wav',
      ui: 'assets/audio/sfx_ui.wav',
    });
  }

  unlockAndStartBgm(): void {
    this.mgr.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 650 });
    }
  }

  playClick(): void {
    this.mgr.playSfx('click', { volume: 0.65, jitter: 0.06, minGapMs: 22 });
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(8);
      } catch {
        // ignore
      }
    }
  }

  playSnap(): void {
    this.mgr.playSfx('snap', { volume: 0.88, minGapMs: 80 });
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate([18, 24, 30]);
      } catch {
        // ignore
      }
    }
  }

  playError(): void {
    this.mgr.playSfx('error', { volume: 0.75, minGapMs: 100 });
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(35);
      } catch {
        // ignore
      }
    }
  }

  playShuffle(): void {
    this.mgr.playSfx('shuffle', { volume: 0.72, minGapMs: 120 });
  }

  playMix(): void {
    this.mgr.playSfx('mix', { volume: 0.78, minGapMs: 100 });
  }

  playUi(): void {
    this.mgr.playSfx('ui', { volume: 0.55, minGapMs: 40 });
  }

  toggleMute(): boolean {
    this.mgr.toggleMute();
    return this.mgr.isMuted();
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }

  dispose(): void {
    this.mgr.dispose();
  }
}
