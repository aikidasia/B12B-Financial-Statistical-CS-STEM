import Phaser from 'phaser';
import { GreenhouseScene } from './scenes/GreenhouseScene';
import { sound } from './sound';
import { GameSnapshot } from './types';
import { LabUI } from './ui';

async function bootstrap(): Promise<void> {
  // Ensure offline @font-face fonts are ready before canvas text draws
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // Kick off audio asset preloading in background
  sound.init().catch(() => {});

  const uiLayer = document.getElementById('ui-layer');
  const phaserParent = document.getElementById('phaser-container');
  if (!uiLayer || !phaserParent) return;

  const scene = new GreenhouseScene();

  const ui = new LabUI(uiLayer, {
    onStartGame: () => scene.startGame(),
    onSelectChoice: (id) => scene.selectDiagnosticChoice(id),
    onSelectTool: (tool) => scene.selectTool(tool),
    onToggleBlind: () => scene.toggleBlind(),
    onAutoBlock: () => scene.autoBlock(),
    onRandomize: () => scene.randomizePlots(),
    onRunTrial: () => scene.runTrial(),
    onActivateHeater: (row) => scene.activateHeater(row),
    onRetrySetup: () => scene.retrySetup(),
    onNextLevel: () => scene.nextLevel(),
    onEnterFestival: () => scene.enterFestival(),
    onPlayAgain: () => scene.startGame(),
    onToggleMute: () => {
      sound.toggleMute();
      ui.render(scene.getUIState(), true);
    },
  });

  scene.setStateListener((uiState, force) => {
    ui.render(uiState, force);
    syncWindowHandle();
  });

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: phaserParent,
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#d8e6de',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    render: {
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
      antialias: true,
    },
    scene: [scene],
  };

  const game = new Phaser.Game(config);

  // Handle WebGL context loss gracefully
  game.events.once('ready', () => {
    const canvas = game.canvas;
    if (canvas) {
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        scene.pauseSim();
      });
      canvas.addEventListener('webglcontextrestored', () => {
        scene.resumeSim();
      });
    }
  });

  // Convenient keyboard shortcuts for desktop & playtesting
  window.addEventListener('keydown', (e) => {
    if (scene.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      scene.startGame();
      return;
    }
    if (scene.screen === 'playing') {
      if (scene.phase === 'setup') {
        if (e.key.toLowerCase() === 'r') scene.randomizePlots();
        if (e.key.toLowerCase() === 'b') scene.toggleBlind();
        if (e.key === 'Enter') scene.runTrial();
      } else if (scene.phase === 'running' && scene.getCurrentLevel().hasFrost) {
        if (e.key === '1') scene.activateHeater(0);
        if (e.key === '2') scene.activateHeater(1);
        if (e.key === '3') scene.activateHeater(2);
      }
    }
  });

  function buildSnapshot(): GameSnapshot {
    return {
      screen: scene.screen,
      levelIndex: scene.levelIndex,
      phase: scene.phase,
      score: scene.score,
      lives: 3,
      harvestedCount: scene.harvestedCount,
      totalFestivalPlants: scene.plots.length,
      blindEnabled: scene.blindEnabled,
      trialProgress: scene.getUIState().trialProgress,
      player: {
        activeTool: scene.activeTool,
        levelCleared: scene.levelCleared,
      },
    };
  }

  function syncWindowHandle(): void {
    if (window.game) {
      window.game.state = buildSnapshot();
    }
  }

  window.game = {
    state: buildSnapshot(),
    sim(seconds: number) {
      const steps = Math.max(1, Math.ceil(seconds / 0.05));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        scene.stepSimulation(dt);
      }
      syncWindowHandle();
    },
    pause() {
      scene.pauseSim();
    },
    resume() {
      scene.resumeSim();
    },
    startGame() {
      scene.startGame();
    },
    selectDiagnostic(choiceId: string) {
      scene.selectDiagnosticChoice(choiceId);
    },
    randomizePlots() {
      scene.randomizePlots();
    },
    toggleBlind() {
      scene.toggleBlind();
    },
    autoBlock() {
      scene.autoBlock();
    },
    runTrial() {
      scene.runTrial();
    },
    activateHeater(row: number) {
      scene.activateHeater(row);
    },
    nextLevel() {
      scene.nextLevel();
    },
    enterFestival() {
      scene.enterFestival();
    },
  };
}

bootstrap();
