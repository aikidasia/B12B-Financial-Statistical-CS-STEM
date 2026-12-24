import { ConsoleAudio } from './audio';
import { DashboardChartRenderer } from './render/chartCanvas';
import { SirSimulation } from './sim/sirModel';
import { DashboardUI } from './ui/dashboardUI';
import type { GameHandle, InterventionId } from './types';

function bootstrap(): void {
  const canvas = document.getElementById('sim-canvas') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('Missing #sim-canvas');

  const audio = new ConsoleAudio();
  const chart = new DashboardChartRenderer(canvas);

  let ui: DashboardUI;

  const sim = new SirSimulation({
    onShockStart: (shock) => {
      audio.playAlert();
      ui.showBanner(shock.shortLabel, `${shock.name}: ${shock.description}`, 'warn');
    },
    onIcuBreach: (icu) => {
      audio.playWarning();
      ui.showBanner(
        'ICU OVERLOAD',
        `ICU demand hit ${Math.round(icu)}/160 beds! Rolling economic restrictions (-35% stipend) active.`,
        'danger'
      );
    },
    onBudgetTrim: (msg) => {
      audio.playWarning();
      ui.showBanner('BUDGET', msg, 'info');
    },
    onSeasonEnd: (report) => {
      audio.playEnd(report.outcome !== 'collapsed');
    },
  });

  const handleStart = () => {
    void audio.unlockAndStart();
    audio.playClick();
    sim.start();
    syncUI();
  };

  const handleReset = () => {
    void audio.unlockAndStart();
    audio.playClick();
    sim.reset('playing');
    syncUI();
  };

  ui = new DashboardUI({
    onStart: handleStart,
    onPlayToggle: () => {
      void audio.unlockAndStart();
      audio.playClick();
      sim.togglePaused();
      syncUI();
    },
    onStepWeek: () => {
      void audio.unlockAndStart();
      audio.playClick();
      sim.stepOneWeek();
      syncUI();
    },
    onSpeedChange: (spd) => {
      void audio.unlockAndStart();
      audio.playClick();
      sim.setSpeed(spd);
      syncUI();
    },
    onReset: handleReset,
    onToggleMute: () => {
      const muted = audio.toggleMute();
      ui.setMutedLabel(muted);
    },
    onSetIntervention: (id: InterventionId, level: number) => {
      void audio.unlockAndStart();
      const prev = sim.getSnapshot().interventions[id];
      if (sim.setIntervention(id, level)) {
        audio.playToggle(level > prev);
        syncUI();
      }
    },
  });

  ui.setMutedLabel(audio.isMuted());

  // First-gesture audio unlock safety net
  const unlockOnce = () => {
    void audio.unlockAndStart();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce, { passive: true });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const snap = sim.getSnapshot();
    if (snap.screen === 'title' && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      handleStart();
      return;
    }
    if (e.code === 'Space' && snap.screen === 'playing') {
      e.preventDefault();
      audio.playClick();
      sim.togglePaused();
      syncUI();
    } else if (e.code === 'KeyN' && snap.screen === 'playing') {
      audio.playClick();
      sim.stepOneWeek();
      syncUI();
    } else if (e.code === 'Digit1') {
      sim.setSpeed(1);
      syncUI();
    } else if (e.code === 'Digit2') {
      sim.setSpeed(2);
      syncUI();
    } else if (e.code === 'Digit3' || e.code === 'Digit4') {
      sim.setSpeed(4);
      syncUI();
    } else if (e.code === 'KeyR' && snap.screen !== 'title') {
      handleReset();
    } else if (e.code === 'KeyM') {
      const muted = audio.toggleMute();
      ui.setMutedLabel(muted);
    }
  });

  // Basic hardware gamepad polling (A = Play/Pause or Start, X = +1 Week, LB/RB = Speed)
  let prevGpButtons: boolean[] = [];
  function pollGamepad(): void {
    const pads = navigator.getGamepads?.();
    if (!pads) return;
    const gp = pads[0];
    if (!gp) return;
    const pressed = (idx: number) => Boolean(gp.buttons[idx]?.pressed && !prevGpButtons[idx]);
    const snap = sim.getSnapshot();
    if (pressed(0)) {
      if (snap.screen === 'title') handleStart();
      else if (snap.screen === 'gameover') handleReset();
      else {
        sim.togglePaused();
        syncUI();
      }
    }
    if (pressed(2) && snap.screen === 'playing') {
      sim.stepOneWeek();
      syncUI();
    }
    if (pressed(4)) {
      sim.setSpeed(snap.speed === 4 ? 2 : 1);
      syncUI();
    }
    if (pressed(5)) {
      sim.setSpeed(snap.speed === 1 ? 2 : 4);
      syncUI();
    }
    prevGpButtons = gp.buttons.map((b) => b.pressed);
  }

  // Expose deterministic window.game handle for playtesting & debugging
  const gameHandle: GameHandle = {
    state: {
      screen: 'title',
      score: 100,
      lives: 3,
      week: 0,
      rt: 2.2,
      icu: 4,
      budget: 75,
      panic: 8,
      paused: false,
      player: { x: 0, y: 0 },
    },
    sim(seconds: number) {
      sim.update(seconds);
      syncUI();
    },
    pause() {
      sim.setPaused(true);
      syncUI();
    },
    resume() {
      sim.setPaused(false);
      syncUI();
    },
    stepWeek() {
      sim.stepOneWeek();
      syncUI();
    },
    setIntervention(id: InterventionId, level: number) {
      sim.setIntervention(id, level);
      syncUI();
    },
    start: handleStart,
    reset: handleReset,
  };
  window.game = gameHandle;

  function syncStateHandle(): void {
    const s = sim.getSnapshot();
    gameHandle.state.screen = s.screen;
    gameHandle.state.score = s.score;
    gameHandle.state.lives = Math.max(0, Math.ceil((100 - s.panic) / 34));
    gameHandle.state.week = Number(s.week.toFixed(2));
    gameHandle.state.rt = Number(s.rt.toFixed(2));
    gameHandle.state.icu = Math.round(s.icu);
    gameHandle.state.budget = Math.round(s.budget);
    gameHandle.state.panic = Math.round(s.panic);
    gameHandle.state.paused = s.paused;
  }

  function syncUI(): void {
    const snap = sim.getSnapshot();
    ui.render(snap);
    syncStateHandle();
  }

  // Responsive resize
  const onResize = () => {
    chart.resize();
    chart.render(sim.getSnapshot(), 0);
  };
  window.addEventListener('resize', onResize);

  // Wait for fonts to load for crisp canvas labels, then run initial resize
  chart.resize();
  syncUI();
  document.fonts?.ready.then(() => {
    chart.resize();
    chart.render(sim.getSnapshot(), 0);
  });

  // Main animation loop
  let lastTs = performance.now();
  let uiAccum = 0;

  function frame(ts: number): void {
    const rawDt = (ts - lastTs) / 1000;
    lastTs = ts;
    const dt = Math.min(0.1, Math.max(0, rawDt));

    pollGamepad();
    sim.update(dt);

    const snap = sim.getSnapshot();
    chart.render(snap, dt);

    uiAccum += dt;
    if (uiAccum >= 0.08 || snap.screen === 'gameover') {
      uiAccum = 0;
      ui.render(snap);
      syncStateHandle();
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
