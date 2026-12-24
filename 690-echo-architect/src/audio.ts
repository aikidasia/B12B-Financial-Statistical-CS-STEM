import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

const TRACKS: Record<string, string> = {
  bgm: 'assets/audio/bgm_studio.mp3',
  pulse: 'assets/audio/sfx_pulse.wav',
  place: 'assets/audio/sfx_place.wav',
  rotate: 'assets/audio/sfx_rotate.wav',
  remove: 'assets/audio/sfx_remove.wav',
  click: 'assets/audio/sfx_click.wav',
  clear: 'assets/audio/sfx_clear.wav',
  echoWarn: 'assets/audio/sfx_echo_warn.wav',
};

class SoundController {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.62,
      muteStorageKey: 'echo_architect_muted',
      defaultSfxMinGapMs: 45,
    });
  }

  async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.audio.load(TRACKS);
  }

  unlockAndStartBgm(): void {
    this.audio.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
    }
  }

  playPulse(): void {
    this.audio.playSfx('pulse', { volume: 0.65, jitter: 0.04, minGapMs: 120 });
  }

  playPlace(): void {
    this.audio.playSfx('place', { volume: 0.72, jitter: 0.06, minGapMs: 40 });
  }

  playRotate(): void {
    this.audio.playSfx('rotate', { volume: 0.45, jitter: 0.05, minGapMs: 35 });
  }

  playRemove(): void {
    this.audio.playSfx('remove', { volume: 0.58, jitter: 0.05, minGapMs: 40 });
  }

  playClick(): void {
    this.audio.playSfx('click', { volume: 0.48, jitter: 0.03, minGapMs: 30 });
  }

  playClear(): void {
    this.audio.playSfx('clear', { volume: 0.75, minGapMs: 250 });
  }

  playEchoWarn(): void {
    this.audio.playSfx('echoWarn', { volume: 0.45, minGapMs: 450 });
  }

  toggleMute(): boolean {
    return this.audio.toggleMute();
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }
}

export const sound = new SoundController();
