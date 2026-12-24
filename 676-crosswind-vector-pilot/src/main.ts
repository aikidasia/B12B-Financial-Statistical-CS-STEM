import Phaser from 'phaser';
import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { RadarAudio } from './audio';
import { RadarScene } from './scenes/RadarScene';
import { RadarUI } from './ui';
import type { GameHandle, SaveData } from './types';

const SAVE_KEY = 'crosswind_vector_pilot_v1';

async function boot(): Promise<void> {
  // Ensure curated offline fonts are ready before Phaser renders canvas text
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if font readiness rejects
    }
  }

  const saved = await loadState<SaveData>(SAVE_KEY, { bestScore: 0, highestSector: 1 });
  const audio = new RadarAudio();
  void audio.preload();

  const scene = new RadarScene();

  const ui = new RadarUI({
    onStart: () => scene.startNewCampaign(),
    onEngage: () => scene.launchFlight(),
    onRetry: () => scene.retryCurrentMission(),
    onDebriefPrimary: () => scene.advanceOrFinish(),
    onDebriefSecondary: () => scene.retryCurrentMission(),
    onToggleMute: () => audio.toggleMute(),
  });
  ui.setMutedLabel(audio.isMuted());

  scene.configure({
    audio,
    ui,
    bestScore: saved.bestScore,
    onSaveBest: (bestScore, highestSector) => {
      ui.updateBestScore(bestScore);
      void saveState<SaveData>(SAVE_KEY, {
        bestScore,
        highestSector: Math.max(saved.highestSector, highestSector),
      });
    },
  });

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game-root',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#050d18',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    render: {
      antialias: true,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    },
    scene: [scene],
  };

  const phaserGame = new Phaser.Game(config);

  // Handle WebGL context loss gracefully
  phaserGame.events.once('ready', () => {
    const canvas = phaserGame.canvas;
    if (canvas) {
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        scene.setPaused(true);
      });
      canvas.addEventListener('webglcontextrestored', () => {
        scene.setPaused(false);
      });
    }
  });

  // Expose deterministic handle for automated verification & tuning
  const handle: GameHandle = {
    get state() {
      return scene.getStateSnapshot();
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        scene.stepSimulation(dt);
      }
    },
    pause() {
      scene.setPaused(true);
    },
    resume() {
      scene.setPaused(false);
    },
    startGame() {
      scene.startNewCampaign();
    },
    launchFlight() {
      scene.launchFlight();
    },
    retryMission() {
      scene.retryCurrentMission();
    },
    nextMission() {
      scene.advanceOrFinish();
    },
  };
  window.game = handle;
}

void boot();
