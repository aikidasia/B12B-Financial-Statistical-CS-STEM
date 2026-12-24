import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

const TRACKS: Record<string, string> = {
  bgm: 'assets/audio/bgm.mp3',
  snap: 'assets/audio/sfx_snap.wav',
  wire_start: 'assets/audio/sfx_wire_start.wav',
  wire_connect: 'assets/audio/sfx_wire_connect.wav',
  wire_remove: 'assets/audio/sfx_wire_remove.wav',
  toggle: 'assets/audio/sfx_toggle.wav',
  spark: 'assets/audio/sfx_spark.wav',
  verify_pass: 'assets/audio/sfx_verify_pass.wav',
  verify_fail: 'assets/audio/sfx_verify_fail.wav',
  win: 'assets/audio/sfx_win.wav',
  ui: 'assets/audio/sfx_ui.wav',
};

export class SoundController {
  private mgr: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.72,
      muteStorageKey: 'binary_greenhouse_muted',
      defaultSfxMinGapMs: 35,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      await this.mgr.load(TRACKS);
    } catch {
      // Non-fatal in headless environments
    }
  }

  unlockAndStartBgm(): void {
    this.mgr.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 600 });
    }
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }

  toggleMute(): boolean {
    this.mgr.unlock();
    return this.mgr.toggleMute();
  }

  playSnap(): void {
    this.mgr.playSfx('snap', { volume: 0.75, jitter: 0.04 });
  }

  playWireStart(): void {
    this.mgr.playSfx('wire_start', { volume: 0.55, jitter: 0.05 });
  }

  playWireConnect(): void {
    this.mgr.playSfx('wire_connect', { volume: 0.75, jitter: 0.04 });
  }

  playWireRemove(): void {
    this.mgr.playSfx('wire_remove', { volume: 0.65, jitter: 0.05 });
  }

  playToggle(isHigh: boolean): void {
    this.mgr.playSfx('toggle', { volume: 0.7, rate: isHigh ? 1.18 : 0.86 });
  }

  playSpark(): void {
    this.mgr.playSfx('spark', { volume: 0.8, jitter: 0.06 });
  }

  playVerifyPass(stepIndex: number): void {
    const rate = 0.92 + Math.min(stepIndex, 8) * 0.07;
    this.mgr.playSfx('verify_pass', { volume: 0.7, rate, minGapMs: 20 });
  }

  playVerifyFail(): void {
    this.mgr.playSfx('verify_fail', { volume: 0.75, minGapMs: 40 });
  }

  playWin(): void {
    this.mgr.playSfx('win', { volume: 0.85, minGapMs: 100 });
  }

  playUi(): void {
    this.mgr.playSfx('ui', { volume: 0.55, jitter: 0.03 });
  }

  dispose(): void {
    this.mgr.dispose();
  }
}
