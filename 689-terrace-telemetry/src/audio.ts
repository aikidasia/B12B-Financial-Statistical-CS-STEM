import { createAudio } from '@pillowfort/web-kit/audio';

const audio = createAudio({
  bgmVolume: 0.38,
  sfxVolume: 0.65,
  muteStorageKey: 'terrace_telemetry_muted',
  defaultSfxMinGapMs: 45,
});

let loaded = false;
let bgmStarted = false;

export async function preloadAudio(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    await audio.load({
      bgm: 'assets/audio/bgm_terrace.mp3',
      click: 'assets/audio/sfx_click.wav',
      ping: 'assets/audio/sfx_ping.wav',
      drip: 'assets/audio/sfx_drip.wav',
      plant: 'assets/audio/sfx_plant.wav',
      pump: 'assets/audio/sfx_pump.wav',
      harvest: 'assets/audio/sfx_harvest.wav',
      alert: 'assets/audio/sfx_alert.wav',
    });
  } catch {
    // Non-fatal in headless environments
  }
}

export function unlockAndStartBgm(): void {
  audio.unlock();
  if (!bgmStarted) {
    bgmStarted = true;
    audio.playBgm('bgm', { loop: true, volume: 0.36, fadeMs: 900 });
  }
}

export function toggleAudioMute(): boolean {
  audio.unlock();
  return audio.toggleMute();
}

export function isAudioMuted(): boolean {
  return audio.isMuted();
}

export const sfx = {
  click: () => audio.playSfx('click', { volume: 0.55, jitter: 0.04 }),
  ping: () => audio.playSfx('ping', { volume: 0.5, jitter: 0.03 }),
  drip: () => audio.playSfx('drip', { volume: 0.5, jitter: 0.06, minGapMs: 80 }),
  plant: () => audio.playSfx('plant', { volume: 0.6, jitter: 0.05 }),
  pump: () => audio.playSfx('pump', { volume: 0.7 }),
  harvest: () => audio.playSfx('harvest', { volume: 0.72 }),
  alert: () => audio.playSfx('alert', { volume: 0.75 }),
};
