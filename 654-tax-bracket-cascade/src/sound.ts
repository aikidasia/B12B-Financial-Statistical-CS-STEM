import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class SoundController {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;
  private lastPourTickMs = 0;

  constructor(initialMuted = false) {
    this.audio = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.72,
      muted: initialMuted,
      muteStorageKey: 'tax_bracket_cascade_muted',
      defaultSfxMinGapMs: 45,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    try {
      await this.audio.load({
        bgm: 'assets/audio/bgm_cascade.mp3',
        pour_tick: 'assets/audio/sfx_pour_tick.wav',
        bracket_chime: 'assets/audio/sfx_bracket_chime.wav',
        ripple_whoosh: 'assets/audio/sfx_ripple_whoosh.wav',
        puzzle_win: 'assets/audio/sfx_puzzle_win.wav',
        puzzle_miss: 'assets/audio/sfx_puzzle_miss.wav',
        bonus_drop: 'assets/audio/sfx_bonus_drop.wav',
        ui_click: 'assets/audio/sfx_ui_click.wav',
        helper_activate: 'assets/audio/sfx_helper_activate.wav',
      });
      this.loaded = true;
    } catch {
      // Keep running gracefully even if audio decode is deferred
    }
  }

  unlockAndStartBgm(): void {
    this.audio.unlock();
    if (!this.bgmStarted && this.loaded) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
    } else if (!this.bgmStarted) {
      void this.init().then(() => {
        if (!this.bgmStarted) {
          this.bgmStarted = true;
          this.audio.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
        }
      });
    }
  }

  toggleMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    if (!muted && !this.bgmStarted) {
      this.unlockAndStartBgm();
    }
    return muted;
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  playUiClick(): void {
    if (!this.loaded) return;
    this.audio.playSfx('ui_click', { volume: 0.55, jitter: 0.05 });
  }

  playPourBubble(fillRatio: number, tierIndex: number): void {
    if (!this.loaded) return;
    const now = performance.now();
    if (now - this.lastPourTickMs < 75) return;
    this.lastPourTickMs = now;
    const rate = 0.78 + tierIndex * 0.1 + fillRatio * 0.28;
    this.audio.playSfx('pour_tick', { volume: 0.36, rate, jitter: 0.04, minGapMs: 65 });
  }

  playBracketChime(tierIndex: number): void {
    if (!this.loaded) return;
    // Ascending pentatonic-ish pitch steps per tax tier
    const rates = [0.84, 0.94, 1.05, 1.18, 1.32, 1.5];
    const rate = rates[Math.min(tierIndex, rates.length - 1)] ?? 1.0;
    this.audio.playSfx('bracket_chime', { volume: 0.72, rate, minGapMs: 90 });
  }

  playRippleWhoosh(): void {
    if (!this.loaded) return;
    this.audio.playSfx('ripple_whoosh', { volume: 0.8 });
  }

  playPuzzleWin(): void {
    if (!this.loaded) return;
    this.audio.playSfx('puzzle_win', { volume: 0.85 });
  }

  playPuzzleMiss(): void {
    if (!this.loaded) return;
    this.audio.playSfx('puzzle_miss', { volume: 0.7 });
  }

  playBonusDrop(): void {
    if (!this.loaded) return;
    this.audio.playSfx('bonus_drop', { volume: 0.88 });
  }

  playHelperActivate(): void {
    if (!this.loaded) return;
    this.audio.playSfx('helper_activate', { volume: 0.8 });
  }

  dispose(): void {
    this.audio.dispose();
  }
}
