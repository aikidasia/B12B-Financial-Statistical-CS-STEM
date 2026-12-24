import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey =
  | 'click'
  | 'branch_ok'
  | 'branch_err'
  | 'scan_whoosh'
  | 'confirm_jump'
  | 'outbreak_pulse'
  | 'star_fanfare'
  | 'timeout';

const TRACKS: Record<string, string> = {
  bgm: 'assets/audio/clinic_bgm.mp3',
  click: 'assets/audio/click.wav',
  branch_ok: 'assets/audio/branch_ok.wav',
  branch_err: 'assets/audio/branch_err.wav',
  scan_whoosh: 'assets/audio/scan_whoosh.wav',
  confirm_jump: 'assets/audio/confirm_jump.wav',
  outbreak_pulse: 'assets/audio/outbreak_pulse.wav',
  star_fanfare: 'assets/audio/star_fanfare.wav',
  timeout: 'assets/audio/timeout.wav',
};

export class ClinicAudio {
  private manager: AudioManager;
  private loaded = false;
  private loadingPromise: Promise<void> | null = null;
  private bgmStarted = false;

  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.65,
      muteStorageKey: 'base_rate_clinic_muted',
      defaultSfxMinGapMs: 45,
    });
  }

  public unlockAndStartBgm(): void {
    this.manager.unlock();
    if (!this.loadingPromise) {
      this.loadingPromise = this.manager.load(TRACKS).then(() => {
        this.loaded = true;
        if (!this.bgmStarted) {
          this.bgmStarted = true;
          this.manager.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
        }
      }).catch(() => {
        // Ignore audio load failures in headless/offline environments
      });
    } else if (this.loaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.manager.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
    }
  }

  public play(key: SfxKey, volume = 0.7): void {
    if (!this.loaded) return;
    this.manager.playSfx(key, { volume, jitter: 0.03 });
  }

  public toggleMute(): boolean {
    this.manager.unlock();
    const muted = this.manager.toggleMute();
    if (!muted && this.loaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.manager.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 400 });
    }
    return muted;
  }

  public isMuted(): boolean {
    return this.manager.isMuted();
  }
}
