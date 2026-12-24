import Phaser from 'phaser';
import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { isAudioMuted, preloadAudio, sfx, toggleAudioMute, unlockAndStartBgm } from './audio';
import { FarmScene } from './scenes/FarmScene';
import {
  advanceToNextSeason,
  createInitialState,
  installDrip,
  selectTerrace,
  setCrop,
  setFertilizerRate,
  setIrrigationRate,
  startSeasonSimulation,
  stepSimulation,
  tapEmergencyTank,
} from './simulation';
import type { GameState } from './types';
import { UIController } from './ui';

interface SavedRecords {
  bestScore: number;
  bestYield: number;
}

const STORAGE_KEY = 'terrace_telemetry_records_v1';

async function bootstrap(): Promise<void> {
  // Wait briefly for offline OFL fonts to register before Phaser text draws
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 600)),
    ]);
  } catch {
    // Non-fatal
  }

  const saved = await loadState<SavedRecords>(STORAGE_KEY, { bestScore: 0, bestYield: 0 });
  let state: GameState = createInitialState(
    Number.isFinite(saved?.bestScore) ? saved.bestScore : 0,
    Number.isFinite(saved?.bestYield) ? saved.bestYield : 0
  );

  void preloadAudio();

  let farmScene: FarmScene | null = null;
  let ui!: UIController;

  const persistRecords = () => {
    void saveState<SavedRecords>(STORAGE_KEY, {
      bestScore: state.bestScore,
      bestYield: state.bestYield,
    });
  };

  const simCallbacks = {
    onFlashDrought: () => {
      sfx.alert();
      farmScene?.spawnWorldToast('FLASH DROUGHT!', '#ff8b7b');
      ui.sync(state, isAudioMuted());
    },
    onTerraceWilt: (terrace: { id: number; name: string }) => {
      sfx.alert();
      farmScene?.spawnWorldToast(`${terrace.name}: WILT LOSS -25%`, '#ff6e6b', terrace.id);
      ui.sync(state, isAudioMuted());
    },
    onSeasonComplete: (report: { yieldTonnes: number }) => {
      sfx.harvest();
      farmScene?.spawnWorldToast(`HARVEST: ${report.yieldTonnes.toFixed(1)} t`, '#f6cc68');
      ui.sync(state, isAudioMuted());
    },
    onGameOver: () => {
      persistRecords();
      ui.sync(state, isAudioMuted());
    },
  };

  const handleStartNewGame = () => {
    unlockAndStartBgm();
    sfx.ping();
    state = createInitialState(state.bestScore, state.bestYield);
    state.screen = 'playing';
    syncWindowState();
    ui.sync(state, isAudioMuted());
    farmScene?.refreshVisuals();
  };

  const handleTapTank = (): boolean => {
    unlockAndStartBgm();
    if (tapEmergencyTank(state)) {
      sfx.pump();
      farmScene?.spawnWorldToast('+100 m³ GROUNDWATER', '#58b8f5');
      ui.sync(state, isAudioMuted());
      farmScene?.refreshVisuals();
      return true;
    }
    sfx.alert();
    return false;
  };

  const handleSelectTerrace = (id: number) => {
    unlockAndStartBgm();
    selectTerrace(state, id);
    sfx.click();
    ui.sync(state, isAudioMuted());
    farmScene?.refreshVisuals();
  };

  const handleRunSeason = () => {
    unlockAndStartBgm();
    if (startSeasonSimulation(state)) {
      sfx.ping();
      ui.sync(state, isAudioMuted());
    }
  };

  ui = new UIController({
    onStartGame: handleStartNewGame,
    onSelectTerrace: handleSelectTerrace,
    onSetCrop: (terraceId, crop) => {
      unlockAndStartBgm();
      if (setCrop(state, terraceId, crop)) {
        sfx.plant();
        farmScene?.spawnWorldToast(crop.toUpperCase(), '#6ad97b', terraceId);
        ui.sync(state, isAudioMuted());
        farmScene?.refreshVisuals();
      }
    },
    onSetIrrigation: (terraceId, rate) => {
      unlockAndStartBgm();
      setIrrigationRate(state, terraceId, rate);
      sfx.drip();
      ui.sync(state, isAudioMuted());
    },
    onSetFertilizer: (terraceId, kgPerHa) => {
      unlockAndStartBgm();
      if (setFertilizerRate(state, terraceId, kgPerHa)) {
        sfx.click();
        ui.sync(state, isAudioMuted());
      }
    },
    onInstallDrip: (terraceId) => {
      unlockAndStartBgm();
      if (installDrip(state, terraceId)) {
        sfx.ping();
        farmScene?.spawnWorldToast('DRIP INSTALLED (92%)', '#4ad6b8', terraceId);
        ui.sync(state, isAudioMuted());
        farmScene?.refreshVisuals();
      }
    },
    onTapEmergencyTank: handleTapTank,
    onRunSeason: handleRunSeason,
    onToggleSpeed: () => {
      state.simSpeed = state.simSpeed === 1 ? 2 : 1;
      sfx.click();
      ui.sync(state, isAudioMuted());
    },
    onNextSeason: () => {
      if (advanceToNextSeason(state)) {
        sfx.ping();
        ui.sync(state, isAudioMuted());
        farmScene?.refreshVisuals();
      }
    },
    onPlayAgain: handleStartNewGame,
    onToggleMute: () => toggleAudioMute(),
  });

  let uiSyncAccum = 0;

  farmScene = new FarmScene({
    getState: () => state,
    onSelectTerrace: handleSelectTerrace,
    onTapTank: handleTapTank,
    onStep: (dtSeconds) => {
      if (state.phase === 'simulating') {
        stepSimulation(state, dtSeconds, simCallbacks);
        uiSyncAccum += dtSeconds;
        if (uiSyncAccum >= 0.12 || state.phase !== 'simulating') {
          uiSyncAccum = 0;
          ui.sync(state, isAudioMuted());
        }
      }
    },
  });

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#1d2b21',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    render: {
      antialias: true,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    },
    scene: [farmScene],
  });

  // Handle WebGL context loss gracefully
  game.canvas?.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  const syncWindowState = () => {
    if (window.game) {
      window.game.state = state;
    }
  };

  window.game = {
    state,
    sim(seconds: number) {
      const steps = Math.max(1, Math.ceil(seconds / 0.05));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        stepSimulation(state, dt, simCallbacks);
      }
      ui.sync(state, isAudioMuted());
      farmScene?.refreshVisuals();
    },
    pause() {
      state.paused = true;
    },
    resume() {
      state.paused = false;
    },
    startNewGame: handleStartNewGame,
    runSeason: handleRunSeason,
    selectTerrace: handleSelectTerrace,
    tapEmergencyTank: handleTapTank,
  };

  ui.sync(state, isAudioMuted());
}

void bootstrap();
