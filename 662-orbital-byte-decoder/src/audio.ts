import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

const TRACKS: Record<string, string> = {
  bgm: 'assets/audio/station_bgm.mp3',
  toggle_on: 'assets/audio/sfx_toggle_on.wav',
  toggle_off: 'assets/audio/sfx_toggle_off.wav',
  ui: 'assets/audio/sfx_ui.wav',
  submit: 'assets/audio/sfx_submit.wav',
  success: 'assets/audio/sfx_success.wav',
  error: 'assets/audio/sfx_error.wav',
  mission_clear: 'assets/audio/sfx_mission_clear.wav',
  gameover: 'assets/audio/sfx_gameover.wav',
};

export class StationAudio {
  private mgr: AudioManager;
  private loaded = false;
  private loadingPromise: Promise<void> | null = null;
  private bgmStarted = false;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.72,
      muteStorageKey: 'orbital_byte_decoder_muted',
      defaultSfxMinGapMs: 28,
    });
  }

  public unlockAndStartBgm(): void {
    this.mgr.unlock();
    if (!this.loadingPromise) {
      this.loadingPromise = this.mgr.load(TRACKS).then(() => {
        this.loaded = true;
        if (!this.bgmStarted) {
          this.bgmStarted = true;
          this.mgr.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 600 });
        }
      });
    } else if (this.loaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 400 });
    }
  }

  public playToggle(isOn: boolean, bitIndex: number): void {
    this.unlockAndStartBgm();
    // Subtle pitch scaling across bit positions (MSB deeper, LSB brighter)
    const rate = 0.85 + bitIndex * 0.045;
    this.mgr.playSfx(isOn ? 'toggle_on' : 'toggle_off', { rate, volume: 0.7 });
  }

  public playUi(): void {
    this.unlockAndStartBgm();
    this.mgr.playSfx('ui', { volume: 0.55 });
  }

  public playSubmit(): void {
    this.unlockAndStartBgm();
    this.mgr.playSfx('submit', { volume: 0.6 });
  }

  public playSuccess(): void {
    this.unlockAndStartBgm();
    this.mgr.playSfx('success', { volume: 0.78 });
  }

  public playError(): void {
    this.unlockAndStartBgm();
    this.mgr.playSfx('error', { volume: 0.8 });
  }

  public playMissionClear(): void {
    this.unlockAndStartBgm();
    this.mgr.playSfx('mission_clear', { volume: 0.85 });
  }

  public playGameOver(): void {
    this.unlockAndStartBgm();
    this.mgr.playSfx('gameover', { volume: 0.8 });
  }

  public toggleMute(): boolean {
    this.mgr.unlock();
    const muted = this.mgr.toggleMute();
    if (!muted && this.loaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 300 });
    }
    return muted;
  }

  public isMuted(): boolean {
    return this.mgr.isMuted();
  }
}
