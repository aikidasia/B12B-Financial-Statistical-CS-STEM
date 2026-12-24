import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';
import { bus } from './events';

const SFX_TRACKS: Record<string, string> = {
  bgm: 'assets/audio/bgm_plant.mp3',
  ui_click: 'assets/audio/ui_click.wav',
  valve_toggle: 'assets/audio/valve_toggle.wav',
  drop_pipette: 'assets/audio/drop_pipette.wav',
  dose_apply: 'assets/audio/dose_apply.wav',
  backwash: 'assets/audio/backwash.wav',
  release_success: 'assets/audio/release_success.wav',
  alert_chime: 'assets/audio/alert_chime.wav',
  compliance_fail: 'assets/audio/compliance_fail.wav',
};

export class AudioController {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.32,
      sfxVolume: 0.72,
      muteStorageKey: 'clearwater_protocol_muted',
      defaultSfxMinGapMs: 40,
    });

    bus.on('sfx', (key: string) => {
      this.playSfx(key);
    });
  }

  async initOnGesture(): Promise<void> {
    this.audio.unlock();
    if (!this.loaded) {
      this.loaded = true;
      await this.audio.load(SFX_TRACKS);
    }
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.32, fadeMs: 600 });
    }
  }

  playSfx(key: string): void {
    if (!this.loaded) return;
    this.audio.playSfx(key, { jitter: 0.04 });
  }

  toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    return muted;
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  dispose(): void {
    this.audio.dispose();
  }
}
