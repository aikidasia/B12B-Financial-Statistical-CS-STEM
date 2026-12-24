import { DeskAudio } from './audio';
import { DashboardCharts } from './charts';
import { ClimateSim } from './sim';
import type { GameHandle, LeverId } from './types';
import { DeskUI } from './ui';

function init(): void {
  const audio = new DeskAudio();

  const sim = new ClimateSim({
    onCrisis: (type) => {
      audio.playCrisisAlert(type);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(25);
      }
    },
    onStabilized: () => {
      audio.playStabilizedChime();
    },
    onGameOver: (summary) => {
      if (summary.victory) {
        audio.playStabilizedChime();
      } else {
        audio.playCrisisAlert('budget_cut');
      }
    },
  });

  const charts = new DashboardCharts({
    energyCanvas: document.getElementById('energy-chart-canvas') as HTMLCanvasElement,
    tempCanvas: document.getElementById('temp-chart-canvas') as HTMLCanvasElement,
    tempDialCanvas: document.getElementById('temp-dial-canvas') as HTMLCanvasElement,
    costGaugeCanvas: document.getElementById('cost-gauge-canvas') as HTMLCanvasElement,
    budgetGaugeCanvas: document.getElementById('budget-gauge-canvas') as HTMLCanvasElement,
  });

  const ui = new DeskUI({
    onStart: () => {
      void audio.unlockAndStart();
      audio.playClick();
      sim.start();
      syncAll(0.016);
    },
    onToggleRun: () => {
      void audio.unlockAndStart();
      audio.playClick();
      sim.toggleRunning();
      syncAll(0.016);
    },
    onStep: () => {
      void audio.unlockAndStart();
      audio.playClick();
      sim.stepYears(5);
      syncAll(0.016);
    },
    onReset: () => {
      void audio.unlockAndStart();
      audio.playClick();
      sim.reset(true);
      syncAll(0.016);
    },
    onPreset: (preset) => {
      void audio.unlockAndStart();
      audio.playClick();
      if (sim.screen === 'title') sim.start();
      sim.applyPreset(preset);
      syncAll(0.016);
    },
    onToggleMute: () => {
      const muted = audio.toggleMute();
      ui.syncMute(muted);
    },
    onLeverChange: (id: LeverId, value: number) => {
      void audio.unlockAndStart();
      if (sim.screen === 'title') sim.start();
      sim.setLever(id, value);
      audio.playSliderTick(value / 100);
      syncAll(0.016);
    },
  });

  ui.syncMute(audio.isMuted());

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.code === 'Space') {
      e.preventDefault();
      void audio.unlockAndStart();
      if (sim.screen === 'title') {
        sim.start();
      } else {
        sim.toggleRunning();
      }
      audio.playClick();
      syncAll(0.016);
    } else if (e.key === 'r' || e.key === 'R') {
      sim.reset(true);
      audio.playClick();
      syncAll(0.016);
    } else if (e.key === 'm' || e.key === 'M') {
      ui.syncMute(audio.toggleMute());
    }
  });

  // Expose deterministic window.game handle for pf-playtest and inspection
  const gameHandle: GameHandle = {
    state: {
      screen: sim.screen,
      score: sim.getScore(),
      lives: 3,
      player: {
        year: sim.year,
        projectedTemp2100: sim.projectedTemp2100,
        householdCost: sim.householdCost,
        budgetReserve: sim.budgetReserve,
        under2C: sim.projectedTemp2100 < 2.0,
      },
      levers: { ...sim.levers },
      crisisCount: sim.crisisCount,
      running: sim.running,
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.ceil(seconds / 0.05));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        sim.update(dt);
      }
      syncAll(0.05);
    },
    pause() {
      sim.running = false;
      syncAll(0.016);
    },
    resume() {
      if (sim.screen === 'title') sim.start();
      else sim.running = true;
      syncAll(0.016);
    },
    start() {
      sim.start();
      syncAll(0.016);
    },
    reset() {
      sim.reset(true);
      syncAll(0.016);
    },
    setLever(id: LeverId, value: number) {
      sim.setLever(id, value);
      syncAll(0.016);
    },
  };
  window.game = gameHandle;

  function updateHandle(): void {
    const snap = sim.getSnapshot();
    gameHandle.state.screen = snap.screen;
    gameHandle.state.score = snap.score;
    gameHandle.state.lives = snap.lives;
    gameHandle.state.player = {
      year: Math.round(snap.year * 10) / 10,
      projectedTemp2100: Number(snap.projectedTemp2100.toFixed(2)),
      householdCost: snap.householdCost,
      budgetReserve: Math.round(snap.budgetReserve),
      under2C: snap.under2C,
    };
    gameHandle.state.levers = { ...snap.levers };
    gameHandle.state.crisisCount = snap.crisisCount;
    gameHandle.state.running = snap.running;
  }

  function syncAll(dt: number): void {
    const snap = sim.getSnapshot();
    ui.sync(snap);
    charts.render(snap, dt);
    updateHandle();
  }

  // Main 60fps animation & simulation loop
  let lastTs = performance.now();
  function frame(ts: number): void {
    const dt = Math.min(0.1, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    sim.update(dt);
    syncAll(dt);
    requestAnimationFrame(frame);
  }

  // Wait for bundled OFL fonts before first canvas draw so canvas text uses SpaceMono & ChakraPetch
  const ready = document.fonts ? document.fonts.ready : Promise.resolve();
  ready.then(() => {
    syncAll(0.016);
    requestAnimationFrame(frame);
  });

  window.addEventListener('resize', () => {
    syncAll(0.016);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
