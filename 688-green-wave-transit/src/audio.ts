import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class AudioController {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.65,
      muteStorageKey: 'green_wave_transit_muted',
      defaultSfxMinGapMs: 60
    });
  }

  public async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      await this.audio.load({
        bgm: 'assets/audio/bgm_transit.mp3',
        click: 'assets/audio/sfx_click.wav',
        tick: 'assets/audio/sfx_phase_tick.wav',
        bus: 'assets/audio/sfx_bus_chime.wav',
        upgrade: 'assets/audio/sfx_upgrade.wav',
        gridlock: 'assets/audio/sfx_gridlock.wav',
        clear: 'assets/audio/sfx_clear.wav'
      });
    } catch {
      // Safe fallback in headless environments
    }
  }

  public unlockAndStartBgm(): void {
    this.audio.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 600 });
    }
  }

  public playClick(): void {
    this.audio.playSfx('click', { volume: 0.55, jitter: 0.04, minGapMs: 45 });
  }

  public playPhaseTick(): void {
    this.audio.playSfx('tick', { volume: 0.22, minGapMs: 180 });
  }

  public playBusChime(): void {
    this.audio.playSfx('bus', { volume: 0.38, jitter: 0.03, minGapMs: 450 });
  }

  public playUpgrade(): void {
    this.audio.playSfx('upgrade', { volume: 0.6, minGapMs: 120 });
  }

  public playGridlock(): void {
    this.audio.playSfx('gridlock', { volume: 0.65, minGapMs: 1600 });
  }

  public playClear(): void {
    this.audio.playSfx('clear', { volume: 0.72, minGapMs: 500 });
  }

  public toggleMute(): boolean {
    return this.audio.toggleMute();
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public dispose(): void {
    this.audio.dispose();
  }
}
