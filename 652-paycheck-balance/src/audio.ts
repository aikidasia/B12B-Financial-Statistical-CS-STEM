import { createAudio } from '@pillowfort/web-kit/audio';

const audio = createAudio({
  bgmVolume: 0.28,
  sfxVolume: 0.65,
  muteStorageKey: 'paycheck_balance_muted',
  defaultSfxMinGapMs: 35,
});

let loaded = false;
let unlocked = false;

export async function initAudio(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    await audio.load({
      bgm: 'assets/audio/bgm_lofi.mp3',
      tick: 'assets/audio/slider_tick.wav',
      click: 'assets/audio/ui_click.wav',
      coin: 'assets/audio/coin_chime.wav',
      alert: 'assets/audio/alert_bill.wav',
      monthDone: 'assets/audio/month_complete.wav',
      win: 'assets/audio/fanfare_win.wav',
      fail: 'assets/audio/overdraft_fail.wav',
    });
  } catch {
    // Graceful fallback if audio assets fail to decode in headless env
  }
}

export function unlockAndStartBgm(): void {
  if (!unlocked) {
    unlocked = true;
    audio.unlock();
    audio.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 600 });
  }
}

export function isMuted(): boolean {
  return audio.isMuted();
}

export function toggleMute(): boolean {
  unlockAndStartBgm();
  const next = !audio.isMuted();
  audio.setMuted(next);
  return next;
}

export function playTick(): void {
  if (!unlocked) return;
  audio.playSfx('tick', { volume: 0.35, rate: 1.0, jitter: 0.06, minGapMs: 45 });
}

export function playClick(): void {
  if (!unlocked) return;
  audio.playSfx('click', { volume: 0.55, jitter: 0.04 });
}

export function playCoin(): void {
  if (!unlocked) return;
  audio.playSfx('coin', { volume: 0.72 });
}

export function playAlert(): void {
  if (!unlocked) return;
  audio.playSfx('alert', { volume: 0.75 });
}

export function playMonthDone(): void {
  if (!unlocked) return;
  audio.playSfx('monthDone', { volume: 0.68 });
}

export function playWin(): void {
  if (!unlocked) return;
  audio.playSfx('win', { volume: 0.8 });
}

export function playFail(): void {
  if (!unlocked) return;
  audio.playSfx('fail', { volume: 0.72 });
}
