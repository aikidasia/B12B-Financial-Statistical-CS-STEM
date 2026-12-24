import Phaser from 'phaser';
import { CommandDeckScene } from './scenes/CommandDeckScene';
import { MissionState } from './state/missionState';
import { SoundManager } from './audio/soundManager';
import { HudController } from './ui/hudController';
import { StationId } from './types';

async function bootstrap(): Promise<void> {
  // Ensure offline OFL fonts are ready before Phaser renders canvas text
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed gracefully if font API rejects
    }
  }

  const mission = new MissionState();
  const soundMgr = new SoundManager();
  void soundMgr.init();

  const hud = new HudController(mission, soundMgr);

  const deckScene = new CommandDeckScene(mission, soundMgr);

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#070d19',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    render: {
      antialias: true,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    },
    scene: [deckScene],
  };

  const phaserGame = new Phaser.Game(config);

  phaserGame.events.on('deck-ready', () => {
    hud.markDeckReady();
  });

  // Handle WebGL context loss gracefully
  phaserGame.canvas?.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
  });

  // Expose deterministic window.game handle for playtesting & state inspection
  const syncStateHandle = () => {
    const snap = mission.snapshot;
    return {
      screen: snap.screen,
      score: snap.score,
      lives: Math.max(1, 5 - snap.mistakes),
      funds: snap.funds,
      carbonCredits: snap.carbonCredits,
      activeStation: snap.activeStation,
      completedCount: snap.completedStations.length,
      focusedStation: snap.focusedStation,
      player: { x: Math.round(window.innerWidth / 2), y: Math.round(window.innerHeight / 2) },
    };
  };

  window.game = {
    get state() {
      return syncStateHandle();
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      const scene = phaserGame.scene.getScene('CommandDeckScene') as CommandDeckScene | undefined;
      if (scene && scene.scene.isActive()) {
        for (let i = 0; i < steps; i++) {
          scene.stepSimulation(dt);
        }
      }
    },
    pause() {
      phaserGame.scene.pause('CommandDeckScene');
    },
    resume() {
      phaserGame.scene.resume('CommandDeckScene');
    },
    openStation(id: StationId) {
      mission.focusStation(id);
    },
    closeStation() {
      mission.focusStation(null);
    },
  };
}

void bootstrap();
