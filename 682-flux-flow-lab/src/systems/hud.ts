import { SCENARIOS } from '../scenarios';
import type { GameStateSnapshot, PredictionResult, ScenarioId } from '../types';
import type { LabAudio } from './audio';
import type { LabSimulation } from './simulation';

export class LabHud {
  private sim: LabSimulation;
  private audio: LabAudio;
  private toastTimeout: number | null = null;
  private labPanelCollapsed = false;

  // Cached DOM references
  private titleOverlay = document.getElementById('title-overlay')!;
  private gameoverOverlay = document.getElementById('gameover-overlay')!;
  private btnStart = document.getElementById('btn-start-lab')!;
  private btnRestart = document.getElementById('btn-restart-lab')!;
  private hudScore = document.getElementById('hud-score')!;
  private hudStreak = document.getElementById('hud-streak')!;
  private shieldPips = [
    document.getElementById('shield-0')!,
    document.getElementById('shield-1')!,
    document.getElementById('shield-2')!,
  ];
  private btnToggleLab = document.getElementById('btn-toggle-lab')!;
  private btnMute = document.getElementById('btn-mute')!;
  private labPanel = document.getElementById('lab-panel')!;
  private btnFreezeSnap = document.getElementById('btn-freeze-snap')!;
  private snapshotVals = document.getElementById('snapshot-vals')!;
  private step1Card = document.getElementById('step-1-card')!;
  private step1Badge = document.getElementById('step-1-badge')!;
  private step1Options = document.getElementById('step-1-options')!;
  private step2Card = document.getElementById('step-2-card')!;
  private step2Badge = document.getElementById('step-2-badge')!;
  private step2Options = document.getElementById('step-2-options')!;
  private step3Title = document.getElementById('step-3-title')!;
  private predictInput = document.getElementById('predict-input') as HTMLInputElement;
  private predictUnit = document.getElementById('predict-unit')!;
  private hintBox = document.getElementById('hint-box')!;
  private btnHint = document.getElementById('btn-hint')!;
  private btnVerify = document.getElementById('btn-verify')!;
  private btnPlayPause = document.getElementById('btn-play-pause')!;
  private btnReset = document.getElementById('btn-reset')!;
  private valveLabel = document.getElementById('valve-label')!;
  private valveSlider = document.getElementById('valve-slider') as HTMLInputElement;
  private valveReadout = document.getElementById('valve-readout')!;
  private btnPurge = document.getElementById('btn-purge')!;
  private btnTriggerClog = document.getElementById('btn-trigger-clog')!;
  private clogBanner = document.getElementById('clog-banner')!;
  private feedbackToast = document.getElementById('feedback-toast')!;
  private feedbackTitle = document.getElementById('feedback-title')!;
  private feedbackBody = document.getElementById('feedback-body')!;
  private goScore = document.getElementById('go-score')!;
  private goPredictions = document.getElementById('go-predictions')!;
  private goClogs = document.getElementById('go-clogs')!;
  private scenarioButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('.scenario-tab')
  );

  constructor(sim: LabSimulation, audio: LabAudio) {
    this.sim = sim;
    this.audio = audio;

    // Auto-collapse lab panel on narrow mobile screens so tank is uncluttered
    if (window.innerWidth <= 760 || window.innerHeight <= 460) {
      this.labPanelCollapsed = true;
      this.labPanel.classList.add('collapsed');
      this.btnToggleLab.classList.remove('active');
    }

    this.bindEvents();
    this.renderScenarioOptions(sim.scenario);
    this.syncState(sim.getSnapshot());
  }

  public isLabPanelOpen(): boolean {
    return !this.labPanelCollapsed && window.innerWidth > 760;
  }

  private bindEvents(): void {
    const startHandler = () => {
      void this.audio.unlockAndStart();
      this.sim.startGame();
    };

    this.btnStart.addEventListener('click', startHandler);
    this.btnRestart.addEventListener('click', () => {
      void this.audio.unlockAndStart();
      this.sim.restartGame();
    });

    // Scenario tabs
    this.scenarioButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        void this.audio.unlockAndStart();
        const id = btn.dataset.scenario as ScenarioId;
        if (id) {
          this.audio.playValveClick(0.6);
          this.sim.selectScenario(id);
        }
      });
    });

    // Lab panel toggle
    this.btnToggleLab.addEventListener('click', () => {
      this.labPanelCollapsed = !this.labPanelCollapsed;
      this.labPanel.classList.toggle('collapsed', this.labPanelCollapsed);
      this.btnToggleLab.classList.toggle('active', !this.labPanelCollapsed);
      this.audio.playValveClick(0.75);
    });

    // Mute toggle
    this.btnMute.addEventListener('click', () => {
      void this.audio.unlockAndStart();
      const muted = this.audio.toggleMute();
      this.btnMute.textContent = muted ? 'SFX Off' : 'SFX On';
    });

    // Freeze Snapshot
    this.btnFreezeSnap.addEventListener('click', () => {
      void this.audio.unlockAndStart();
      this.sim.setPaused(true);
      this.hintBox.classList.remove('visible');
      this.predictInput.focus();
      this.audio.playValveClick(0.8);
    });

    // Play / Pause
    this.btnPlayPause.addEventListener('click', () => {
      void this.audio.unlockAndStart();
      this.sim.togglePause();
      this.audio.playValveClick(0.5);
    });

    // Reset
    this.btnReset.addEventListener('click', () => {
      void this.audio.unlockAndStart();
      this.sim.resetScenarioState(this.sim.scenario);
      this.renderScenarioOptions(this.sim.scenario);
      this.hintBox.classList.remove('visible');
      this.predictInput.value = '';
      this.audio.playPurgeHiss();
    });

    // Valve slider
    this.valveSlider.addEventListener('input', () => {
      void this.audio.unlockAndStart();
      const val = parseFloat(this.valveSlider.value);
      const def = SCENARIOS[this.sim.scenario];
      this.sim.setFlowRate(val);
      this.audio.playValveClick(val / Math.max(1, def.maxInputRate));
    });

    // Purge Clog
    this.btnPurge.addEventListener('click', () => {
      void this.audio.unlockAndStart();
      this.audio.playPurgeHiss();
      const cleared = this.sim.purgeClog();
      if (!cleared && this.sim.clogActive) {
        this.showToast(
          'warn',
          'Pressure Partially Vented',
          'Lower the intake valve flow below 45% to flush the clog completely!'
        );
      }
    });

    // Test Clog
    this.btnTriggerClog.addEventListener('click', () => {
      void this.audio.unlockAndStart();
      if (this.sim.paused) this.sim.setPaused(false);
      this.sim.triggerClog();
    });

    // Hint button
    this.btnHint.addEventListener('click', () => {
      void this.audio.unlockAndStart();
      const def = SCENARIOS[this.sim.scenario];
      this.hintBox.textContent = def.formatHint(this.sim.metrics);
      this.hintBox.classList.toggle('visible');
      this.audio.playValveClick(0.65);
    });

    // Verify & Unpause
    const verify = () => {
      void this.audio.unlockAndStart();
      const raw = parseFloat(this.predictInput.value);
      if (Number.isNaN(raw)) {
        this.showToast('warn', 'Enter a Prediction', 'Type your calculated instantaneous rate before verifying.');
        this.predictInput.focus();
        return;
      }
      const res = this.sim.verifyPrediction(raw);
      this.audio.playPredictionChime(res.tier);
      this.hintBox.classList.remove('visible');
    };

    this.btnVerify.addEventListener('click', verify);
    this.predictInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        verify();
      }
    });

    // Subscribe to simulation events
    this.sim.on('stateChange', (snap) => this.syncState(snap));
    this.sim.on('scenarioChange', (id) => {
      this.renderScenarioOptions(id);
      this.hintBox.classList.remove('visible');
      this.predictInput.value = '';
    });
    this.sim.on('clogStarted', () => {
      this.audio.playClogAlert();
    });
    this.sim.on('clogCleared', (bonus) => {
      this.audio.playPredictionChime('close');
      this.showToast('success', `Pipe Clog Cleared! (+${bonus})`, 'Manifold pressure stabilized safely.');
    });
    this.sim.on('pipeBlowout', (livesLeft) => {
      this.audio.playBlowout();
      this.showToast(
        'miss',
        'MANIFOLD PRESSURE BLOWOUT!',
        livesLeft > 0
          ? `Backup line engaged. ${livesLeft} pipe integrity shield${livesLeft === 1 ? '' : 's'} remaining.`
          : 'All hydraulic lines ruptured!'
      );
    });
    this.sim.on('predictionChecked', (res: PredictionResult) => {
      const sign = res.actual < 0 ? '' : '';
      if (res.tier === 'exact') {
        this.showToast(
          'success',
          `EXACT PREDICTION! (+${res.pointsAwarded} pts)`,
          `Predicted: ${res.predicted.toFixed(3)} | Actual: ${sign}${res.actual.toFixed(3)} (${res.percentError.toFixed(1)}% err)`
        );
      } else if (res.tier === 'close') {
        this.showToast(
          'warn',
          `CLOSE ESTIMATE! (+${res.pointsAwarded} pts)`,
          `Predicted: ${res.predicted.toFixed(3)} | Actual: ${sign}${res.actual.toFixed(3)} (${res.percentError.toFixed(1)}% err)`
        );
      } else {
        this.showToast(
          'miss',
          'RATE MISMATCH — Check Formula',
          `Predicted: ${res.predicted.toFixed(3)} | Actual: ${sign}${res.actual.toFixed(3)} | ${res.formulaSummary}`
        );
      }
    });
  }

  private renderScenarioOptions(id: ScenarioId): void {
    const def = SCENARIOS[id];

    // Update slider bounds
    this.valveLabel.textContent = def.inputLabel;
    this.valveSlider.min = String(def.minInputRate);
    this.valveSlider.max = String(def.maxInputRate);
    this.valveSlider.step = String(def.inputStep);
    this.valveSlider.value = String(this.sim.flowRate);

    this.step3Title.textContent = `3. Predict Instantaneous ${def.outputLabel}`;
    this.predictUnit.textContent = def.outputUnit;

    // Reset step cards
    this.step1Card.classList.remove('solved');
    this.step1Badge.textContent = 'Select';
    this.step2Card.classList.remove('solved');
    this.step2Badge.textContent = 'Select';

    // Render Step 1 options
    this.step1Options.innerHTML = '';
    def.step1Options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.className = 'eq-btn';
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        void this.audio.unlockAndStart();
        if (opt.isCorrect) {
          this.sim.step1Solved = true;
          this.step1Card.classList.add('solved');
          this.step1Badge.textContent = 'Linked';
          Array.from(this.step1Options.children).forEach((c) => c.classList.remove('wrong'));
          btn.classList.add('correct');
          this.audio.playStepSelect(true);
        } else {
          btn.classList.add('wrong');
          this.audio.playStepSelect(false);
        }
      });
      this.step1Options.appendChild(btn);
    });

    // Render Step 2 options
    this.step2Options.innerHTML = '';
    def.step2Options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.className = 'eq-btn';
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        void this.audio.unlockAndStart();
        if (opt.isCorrect) {
          this.sim.step2Solved = true;
          this.step2Card.classList.add('solved');
          this.step2Badge.textContent = 'Ready';
          Array.from(this.step2Options.children).forEach((c) => c.classList.remove('wrong'));
          btn.classList.add('correct');
          this.audio.playStepSelect(true);
        } else {
          btn.classList.add('wrong');
          this.audio.playStepSelect(false);
        }
      });
      this.step2Options.appendChild(btn);
    });
  }

  public syncState(snap: GameStateSnapshot): void {
    // Overlays
    this.titleOverlay.classList.toggle('hidden', snap.screen !== 'title');
    this.gameoverOverlay.classList.toggle('hidden', snap.screen !== 'gameover');

    if (snap.screen === 'gameover') {
      this.goScore.textContent = String(snap.score);
      this.goPredictions.textContent = String(snap.predictionsCorrect);
      this.goClogs.textContent = String(snap.clogsCleared);
    }

    // Active tab
    this.scenarioButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.scenario === snap.scenario);
    });

    // Stats
    this.hudScore.textContent = String(snap.score);
    this.hudStreak.textContent = String(snap.streak);
    this.shieldPips.forEach((pip, idx) => {
      pip.classList.toggle('lost', idx >= snap.lives);
    });

    // Play/Pause
    this.btnPlayPause.textContent = snap.paused ? 'Resume' : 'Pause';
    this.btnFreezeSnap.textContent = snap.paused ? 'Snapshot Frozen' : 'Freeze Snapshot';

    // Valve readout
    const def = SCENARIOS[snap.scenario];
    this.valveSlider.value = String(snap.flowRate);
    this.valveReadout.textContent = `${snap.flowRate.toFixed(1)} ${def.inputUnit}`;

    // Snapshot strip
    this.snapshotVals.innerHTML = def.formatSnapshot(snap.metrics);

    // Clog alerts
    this.clogBanner.classList.toggle('visible', snap.clogActive && snap.screen === 'playing');
    this.btnPurge.classList.toggle('urgent', snap.clogActive && snap.screen === 'playing');
  }

  public tickLiveReadouts(): void {
    const snap = this.sim.getSnapshot();
    const def = SCENARIOS[snap.scenario];
    this.snapshotVals.innerHTML = def.formatSnapshot(snap.metrics);
    this.clogBanner.classList.toggle('visible', snap.clogActive && snap.screen === 'playing');
    this.btnPurge.classList.toggle('urgent', snap.clogActive && snap.screen === 'playing');
    if (this.hintBox.classList.contains('visible')) {
      this.hintBox.textContent = def.formatHint(snap.metrics);
    }
  }

  private showToast(type: 'success' | 'warn' | 'miss', title: string, body: string): void {
    this.feedbackToast.className = `feedback-toast visible ${type}`;
    this.feedbackTitle.textContent = title;
    this.feedbackBody.textContent = body;
    if (this.toastTimeout !== null) {
      window.clearTimeout(this.toastTimeout);
    }
    this.toastTimeout = window.setTimeout(() => {
      this.feedbackToast.classList.remove('visible');
    }, 5200);
  }
}
