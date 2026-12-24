import Phaser from 'phaser';
import { createAudio } from '@pillowfort/web-kit/audio';
import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { LogisticsScene } from './scenes/LogisticsScene';
import { SupplyChainSim, TOTAL_WEEKS } from './sim';
import { UIController } from './ui';
import type { GameHandle, RationingMode, SavedRecords, TierId } from './types';

const DEFAULT_RECORDS: SavedRecords = {
  bestCost: null,
  bestFulfillment: 0,
  runsCompleted: 0,
  runsPassed: 0,
};

async function bootstrap(): Promise<void> {
  // Wait for bundled OFL fonts before rendering canvas text
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const sim = new SupplyChainSim();
  const ui = new UIController();
  const audio = createAudio({
    bgmVolume: 0.32,
    sfxVolume: 0.65,
    muteStorageKey: 'bullwhip_muted',
  });

  let records: SavedRecords = await loadState<SavedRecords>('bullwhip_records', DEFAULT_RECORDS);
  if (!records || typeof records !== 'object') {
    records = { ...DEFAULT_RECORDS };
  }

  let screen: 'title' | 'playing' | 'gameover' = 'title';
  let isPlaying = false;
  let speed: 1 | 2 = 1;
  let selectedTier: TierId | 'all' = 'all';
  let stepAccumulator = 0;
  let audioLoaded = false;

  const scene = new LogisticsScene();

  const startAudioOnce = async () => {
    audio.unlock();
    if (!audioLoaded) {
      audioLoaded = true;
      await audio.load({
        bgm: 'assets/audio/bgm_logistics.mp3',
        tick: 'assets/audio/sfx_tick.wav',
        dispatch: 'assets/audio/sfx_dispatch.wav',
        toggle: 'assets/audio/sfx_toggle.wav',
        amber: 'assets/audio/sfx_amber.wav',
        alert: 'assets/audio/sfx_alert.wav',
        victory: 'assets/audio/sfx_victory.wav',
        fail: 'assets/audio/sfx_fail.wav',
      });
    }
    audio.playBgm('bgm', { loop: true, volume: 0.3, fadeMs: 600 });
  };

  const syncWindowGame = () => {
    if (!window.game) return;
    window.game.state = {
      screen,
      week: sim.week,
      maxWeeks: TOTAL_WEEKS,
      score: Math.max(0, Math.round(sim.baseline.totalCost - sim.totalCost)),
      lives: sim.tiers.filter((t) => t.alert !== 'stockout').length,
      totalCost: sim.totalCost,
      targetCost: sim.baseline.targetCost,
      fulfillmentRate: Math.round(sim.getFulfillmentRate() * 10) / 10,
      bullwhipIndex: sim.getBullwhipIndex(),
      posSharing: sim.settings.posSharing,
      maWindow: sim.settings.maWindow,
      rationing: sim.settings.rationing,
      isPlaying,
      player: { x: 640, y: 360 },
    };
  };

  const advanceOneWeek = () => {
    if (sim.isComplete()) return;
    const snap = sim.stepWeek();
    ui.updateTelemetry(sim);
    scene.triggerWeekVisuals(snap);

    // Trigger contextual audio feedback
    const hasStockout = sim.tiers.some((t) => t.alert === 'stockout');
    const hasOverstock = sim.tiers.some((t) => t.alert === 'overstock');
    if (hasStockout) {
      audio.playSfx('alert', { volume: 0.55, minGapMs: 250 });
    } else if (hasOverstock) {
      audio.playSfx('amber', { volume: 0.45, minGapMs: 250 });
    } else {
      audio.playSfx('tick', { volume: 0.4, minGapMs: 120 });
    }

    if (sim.isComplete()) {
      isPlaying = false;
      screen = 'gameover';
      ui.syncPlayback(isPlaying, speed);
      const result = sim.evaluateRun();
      audio.playSfx(result.passed ? 'victory' : 'fail', { volume: 0.75 });
      ui.showSummary(result);

      // Persist best run stats
      records.runsCompleted += 1;
      if (result.passed) {
        records.runsPassed += 1;
        if (records.bestCost === null || result.totalCost < records.bestCost) {
          records.bestCost = result.totalCost;
        }
      }
      records.bestFulfillment = Math.max(records.bestFulfillment, result.fulfillmentRate);
      void saveState('bullwhip_records', records);
      ui.setTitleBaseline(sim, records);
    }

    syncWindowGame();
  };

  const startRun = () => {
    void startAudioOnce();
    audio.playSfx('toggle', { volume: 0.6 });
    screen = 'playing';
    isPlaying = true;
    stepAccumulator = 0;
    ui.showTitle(false);
    ui.hideSummary();
    ui.syncPlayback(isPlaying, speed);
    ui.resizeChart();
    ui.updateTelemetry(sim);
    syncWindowGame();
  };

  const resetRun = () => {
    audio.playSfx('toggle', { volume: 0.5 });
    sim.reset(true);
    scene.clearTransits();
    screen = 'playing';
    isPlaying = false;
    stepAccumulator = 0;
    ui.hideSummary();
    ui.syncPlayback(isPlaying, speed);
    ui.syncControls(sim);
    ui.updateTelemetry(sim);
    syncWindowGame();
  };

  const selectTier = (tier: TierId | 'all') => {
    selectedTier = tier;
    scene.setSelectedTier(tier);
    ui.setSelectedTier(tier, sim);
    audio.playSfx('tick', { volume: 0.35, minGapMs: 60 });
  };

  scene.bind(
    sim,
    (tierId) => selectTier(tierId),
    () => {
      ui.setTitleBaseline(sim, records);
      ui.syncControls(sim);
      ui.syncPlayback(isPlaying, speed);
      ui.syncMute(audio.isMuted());
      ui.resizeChart();
      ui.updateTelemetry(sim);
      syncWindowGame();
    }
  );

  // Wire UI Events
  ui.on('start', startRun);
  ui.on('togglePlay', () => {
    void startAudioOnce();
    if (screen === 'title') {
      startRun();
      return;
    }
    if (sim.isComplete()) {
      resetRun();
      isPlaying = true;
      ui.syncPlayback(isPlaying, speed);
      syncWindowGame();
      return;
    }
    isPlaying = !isPlaying;
    audio.playSfx('toggle', { volume: 0.45 });
    ui.syncPlayback(isPlaying, speed);
    syncWindowGame();
  });

  ui.on('step', () => {
    void startAudioOnce();
    if (screen === 'title') {
      screen = 'playing';
      ui.showTitle(false);
    }
    isPlaying = false;
    ui.syncPlayback(isPlaying, speed);
    advanceOneWeek();
  });

  ui.on('toggleSpeed', () => {
    speed = speed === 1 ? 2 : 1;
    audio.playSfx('tick', { volume: 0.4 });
    ui.syncPlayback(isPlaying, speed);
  });

  ui.on('reset', resetRun);

  ui.on('toggleMute', () => {
    void startAudioOnce();
    audio.toggleMute();
    ui.syncMute(audio.isMuted());
  });

  ui.on('togglePos', () => {
    void startAudioOnce();
    sim.settings.posSharing = !sim.settings.posSharing;
    audio.playSfx('toggle', { volume: 0.65 });
    ui.syncControls(sim);
    syncWindowGame();
  });

  ui.on('setMa', (ma) => {
    void startAudioOnce();
    sim.settings.maWindow = ma;
    audio.playSfx('tick', { volume: 0.45 });
    ui.syncControls(sim);
    syncWindowGame();
  });

  ui.on('setRationing', (mode) => {
    void startAudioOnce();
    sim.settings.rationing = mode;
    audio.playSfx('toggle', { volume: 0.5 });
    ui.syncControls(sim);
    syncWindowGame();
  });

  ui.on('selectTier', (tier) => selectTier(tier));

  ui.on('setRop', (val) => {
    if (selectedTier === 'all') {
      for (const t of sim.settings.tiers) t.reorderPoint = val;
    } else {
      sim.settings.tiers[selectedTier].reorderPoint = val;
    }
    syncWindowGame();
  });

  ui.on('setSafetyStock', (val) => {
    if (selectedTier === 'all') {
      for (const t of sim.settings.tiers) t.safetyStock = val;
    } else {
      sim.settings.tiers[selectedTier].safetyStock = val;
    }
    syncWindowGame();
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (ev) => {
    if (ev.target instanceof HTMLInputElement) return;
    if (ev.code === 'Space') {
      ev.preventDefault();
      ui.emit('togglePlay');
    } else if (ev.code === 'ArrowRight') {
      ev.preventDefault();
      ui.emit('step');
    } else if (ev.code === 'KeyP') {
      ui.emit('togglePos');
    } else if (ev.code === 'KeyM') {
      ui.emit('toggleMute');
    }
  });

  // Boot Phaser 4 Game
  const phaserGame = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    backgroundColor: '#0b1320',
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: window.innerWidth,
      height: window.innerHeight,
    },
    render: {
      antialias: true,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    },
    scene: [scene],
  });

  // Handle WebGL context loss gracefully
  phaserGame.canvas?.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    isPlaying = false;
    ui.syncPlayback(isPlaying, speed);
  });

  // Weekly simulation loop driven by Phaser step delta
  const tickSimulation = (dtSeconds: number) => {
    if (screen !== 'playing' || !isPlaying || sim.isComplete()) return;
    const weekInterval = speed === 2 ? 0.6 : 1.15;
    stepAccumulator += dtSeconds;
    while (stepAccumulator >= weekInterval && !sim.isComplete()) {
      stepAccumulator -= weekInterval;
      advanceOneWeek();
    }
  };

  phaserGame.events.on('step', (_time: number, delta: number) => {
    tickSimulation(Math.min(0.1, delta / 1000));
  });

  // Expose deterministic window.game handle for pf-inspect / pf-playtest
  const handle: GameHandle = {
    state: {
      screen,
      week: sim.week,
      maxWeeks: TOTAL_WEEKS,
      score: 0,
      lives: 4,
      totalCost: sim.totalCost,
      targetCost: sim.baseline.targetCost,
      fulfillmentRate: 100,
      bullwhipIndex: 1.0,
      posSharing: sim.settings.posSharing,
      maWindow: sim.settings.maWindow,
      rationing: sim.settings.rationing,
      isPlaying,
      player: { x: 640, y: 360 },
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.ceil(seconds / 0.1));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        tickSimulation(dt);
      }
      syncWindowGame();
    },
    stepWeek() {
      advanceOneWeek();
    },
    pause() {
      isPlaying = false;
      ui.syncPlayback(isPlaying, speed);
      syncWindowGame();
    },
    resume() {
      isPlaying = true;
      ui.syncPlayback(isPlaying, speed);
      syncWindowGame();
    },
    setPosSharing(enabled: boolean) {
      sim.settings.posSharing = enabled;
      ui.syncControls(sim);
      syncWindowGame();
    },
    setMaWindow(win: 1 | 2 | 4 | 8) {
      sim.settings.maWindow = win;
      ui.syncControls(sim);
      syncWindowGame();
    },
    setRationing(mode: RationingMode) {
      sim.settings.rationing = mode;
      ui.syncControls(sim);
      syncWindowGame();
    },
    startRun,
    resetRun,
  };

  window.game = handle;
  syncWindowGame();
}

void bootstrap();
