import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

const SFX_TRACKS = {
  bgm: 'assets/audio/cyber_bgm.mp3',
  scan: 'assets/audio/scan_blip.wav',
  quarantine: 'assets/audio/quarantine_stamp.wav',
  approve: 'assets/audio/approve_chime.wav',
  urgent: 'assets/audio/urgent_alert.wav',
  trustDrop: 'assets/audio/trust_drop.wav',
  click: 'assets/audio/ui_click.wav',
} as const;

export class SoundController {
  private manager: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.55,
      muteStorageKey: 'inbox_fraud_inspector_muted',
      defaultSfxMinGapMs: 45,
    });
  }

  async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.manager.load(SFX_TRACKS);
  }

  unlockAndStartBgm(): void {
    this.manager.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.manager.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
    }
  }

  playScan(): void {
    this.manager.playSfx('scan', { volume: 0.5, jitter: 0.06, minGapMs: 80 });
  }

  playQuarantine(): void {
    this.manager.playSfx('quarantine', { volume: 0.65, jitter: 0.03 });
  }

  playApprove(): void {
    this.manager.playSfx('approve', { volume: 0.6, jitter: 0.02 });
  }

  playUrgent(): void {
    this.manager.playSfx('urgent', { volume: 0.48, minGapMs: 350 });
  }

  playTrustDrop(): void {
    this.manager.playSfx('trustDrop', { volume: 0.62 });
  }

  playClick(): void {
    this.manager.playSfx('click', { volume: 0.42, jitter: 0.04 });
  }

  toggleMute(): boolean {
    return this.manager.toggleMute();
  }

  isMuted(): boolean {
    return this.manager.isMuted();
  }
}
