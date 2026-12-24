import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey =
  | 'scanner_beep'
  | 'scale_tip'
  | 'cha_ching'
  | 'trap_buzzer'
  | 'coupon_snip'
  | 'ui_click';

const TRACKS: Record<string, string> = {
  bgm: 'assets/audio/bgm_market.mp3',
  scanner_beep: 'assets/audio/scanner_beep.wav',
  scale_tip: 'assets/audio/scale_tip.wav',
  cha_ching: 'assets/audio/cha_ching.wav',
  trap_buzzer: 'assets/audio/trap_buzzer.wav',
  coupon_snip: 'assets/audio/coupon_snip.wav',
  ui_click: 'assets/audio/ui_click.wav',
};

export class MarketAudio {
  private mgr: AudioManager;
  private loaded = false;
  private loadingPromise: Promise<void> | null = null;
  private bgmStarted = false;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.72,
      muteStorageKey: 'shrinkflation_audit_muted',
      defaultSfxMinGapMs: 40,
    });
  }

  public async unlockAndLoad(): Promise<void> {
    this.mgr.unlock();
    if (this.loaded) return;
    if (!this.loadingPromise) {
      this.loadingPromise = this.mgr.load(TRACKS).then(() => {
        this.loaded = true;
        if (!this.bgmStarted) {
          this.bgmStarted = true;
          this.mgr.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
        }
      });
    }
    return this.loadingPromise;
  }

  public startBgm(): void {
    this.mgr.unlock();
    if (this.loaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 500 });
    } else if (!this.loaded) {
      void this.unlockAndLoad();
    }
  }

  public play(key: SfxKey, rate = 1.0): void {
    this.mgr.unlock();
    if (!this.loaded) {
      void this.unlockAndLoad();
      return;
    }
    this.mgr.playSfx(key, { rate, jitter: 0.04 });
  }

  public toggleMute(): boolean {
    const muted = this.mgr.toggleMute();
    return muted;
  }

  public isMuted(): boolean {
    return this.mgr.isMuted();
  }
}
