import Phaser from 'phaser';
import { createAudio } from '@pillowfort/web-kit/audio';
import { MapScene } from './scenes/MapScene';
import { HudController } from './ui';
import type { GameHandle } from './types';

async function bootstrap(): Promise<void> {
  // Wait for local OFL fonts so Canvas/WebGL text renders cleanly
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts if browser font promise rejects
    }
  }

  const audio = createAudio({
    bgmVolume: 0.38,
    sfxVolume: 0.72,
    muteStorageKey: 'ridgeway_graph_courier_mute',
  });

  // Preload BGM and layered SFX asynchronously
  void audio.load({
    bgm: 'assets/audio/bgm_ridgeway.mp3',
    select: 'assets/audio/sfx_select.wav',
    relax: 'assets/audio/sfx_relax.wav',
    error: 'assets/audio/sfx_error.wav',
    wind_clear: 'assets/audio/sfx_wind_clear.wav',
    drone_fly: 'assets/audio/sfx_drone_fly.wav',
    bridge_cross: 'assets/audio/sfx_bridge_cross.wav',
    phase_clear: 'assets/audio/sfx_phase_clear.wav',
    signal_loss: 'assets/audio/sfx_signal_loss.wav',
  });

  const scene = new MapScene();

  const hud = new HudController({
    onStart: () => scene.startNewCampaign(),
    onRestart: () => scene.restartCurrentLevel(),
    onToggleMute: () => {
      audio.unlock();
      const muted = audio.toggleMute();
      hud.setMuted(muted);
    },
    onEulerVerdict: (possible) => scene.submitEulerVerdict(possible),
    onResetTour: () => scene.resetEulerTour(),
    onNextLevel: () => scene.nextLevel(),
    onReplayCampaign: () => scene.startNewCampaign(),
  });

  hud.setMuted(audio.isMuted());
  scene.setServices(audio, hud);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#07111c',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    render: {
      antialias: true,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    },
    scene: [scene],
  });

  // Handle WebGL context loss gracefully
  game.events.once(Phaser.Core.Events.READY, () => {
    const canvas = game.canvas;
    if (canvas) {
      canvas.addEventListener('webglcontextlost', (ev) => {
        ev.preventDefault();
      });
    }
  });

  const handle: GameHandle = {
    get state() {
      return scene.getStateSnapshot();
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds / (1 / 60)));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        scene.stepSimulation(dt);
      }
    },
    pause() {
      game.scene.pause('MapScene');
    },
    resume() {
      game.scene.resume('MapScene');
    },
    startGame() {
      scene.startNewCampaign();
    },
    startLevel(index: number) {
      scene.startLevel(index);
    },
  };

  window.game = handle;
}

void bootstrap();
