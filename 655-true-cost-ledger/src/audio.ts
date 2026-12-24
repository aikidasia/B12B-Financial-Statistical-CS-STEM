import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class LedgerAudio {
  private audio: AudioManager;
  private loaded = false;
  private startedBgm = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.65,
      muteStorageKey: 'true_cost_ledger_muted',
      defaultSfxMinGapMs: 35,
    });
  }

  public async unlockAndStart(): Promise<void> {
    this.audio.unlock();
    if (!this.loaded) {
      this.loaded = true;
      await this.audio.load({
        bgm: 'assets/audio/ledger_bgm.mp3',
        tick: 'assets/audio/tick.wav',
        click: 'assets/audio/click.wav',
        alert: 'assets/audio/alert.wav',
        fund_use: 'assets/audio/fund_use.wav',
        stamp: 'assets/audio/stamp.wav',
        warn: 'assets/audio/warn.wav',
      });
    }
    if (!this.startedBgm) {
      this.startedBgm = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
    }
  }

  public playTick(): void {
    if (!this.loaded) return;
    this.audio.playSfx('tick', { volume: 0.45, jitter: 0.06, minGapMs: 45 });
  }

  public playClick(): void {
    if (!this.loaded) return;
    this.audio.playSfx('click', { volume: 0.55, jitter: 0.04, minGapMs: 40 });
  }

  public playAlert(): void {
    if (!this.loaded) return;
    this.audio.playSfx('alert', { volume: 0.72, minGapMs: 120 });
  }

  public playFundUse(): void {
    if (!this.loaded) return;
    this.audio.playSfx('fund_use', { volume: 0.68, minGapMs: 100 });
  }

  public playStamp(): void {
    if (!this.loaded) return;
    this.audio.playSfx('stamp', { volume: 0.85, minGapMs: 200 });
  }

  public playWarn(): void {
    if (!this.loaded) return;
    this.audio.playSfx('warn', { volume: 0.55, minGapMs: 140 });
  }

  public toggleMute(): boolean {
    this.audio.toggleMute();
    return this.audio.isMuted();
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }
}
