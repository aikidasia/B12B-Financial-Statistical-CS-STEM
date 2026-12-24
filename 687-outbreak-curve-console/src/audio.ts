import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

const TRACKS = {
  bgm: 'assets/audio/bgm_console.mp3',
  click: 'assets/audio/sfx_click.wav',
  toggleOn: 'assets/audio/sfx_toggle_on.wav',
  toggleOff: 'assets/audio/sfx_toggle_off.wav',
  alert: 'assets/audio/sfx_alert.wav',
  warning: 'assets/audio/sfx_warning.wav',
  success: 'assets/audio/sfx_success.wav',
  gameover: 'assets/audio/sfx_gameover.wav',
} as const;

export class ConsoleAudio {
  private mgr: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.55,
      muteStorageKey: 'outbreak_console_muted',
      defaultSfxMinGapMs: 55,
    });
  }

  public async unlockAndStart(): Promise<void> {
    this.mgr.unlock();
    if (!this.loaded) {
      this.loaded = true;
      await this.mgr.load(TRACKS);
    }
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
    }
  }

  public isMuted(): boolean {
    return this.mgr.isMuted();
  }

  public toggleMute(): boolean {
    this.mgr.unlock();
    const muted = this.mgr.toggleMute();
    if (!muted && !this.bgmStarted) {
      void this.unlockAndStart();
    }
    return muted;
  }

  public playClick(): void {
    this.mgr.playSfx('click', { volume: 0.5, jitter: 0.04 });
  }

  public playToggle(up: boolean): void {
    this.mgr.playSfx(up ? 'toggleOn' : 'toggleOff', { volume: 0.55, jitter: 0.03 });
  }

  public playAlert(): void {
    this.mgr.playSfx('alert', { volume: 0.65 });
  }

  public playWarning(): void {
    this.mgr.playSfx('warning', { volume: 0.65 });
  }

  public playEnd(victory: boolean): void {
    this.mgr.playSfx(victory ? 'success' : 'gameover', { volume: 0.7 });
  }
}
