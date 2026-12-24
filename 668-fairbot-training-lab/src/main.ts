import { LabAudio } from './audio';
import {
  computeMetrics,
  FairBotModel,
  generateInitialDataset,
  generateTestStreet,
  SCENARIOS,
} from './ml';
import { ScatterPlotCanvas } from './scatterCanvas';
import { TestTrackCanvas } from './trackCanvas';
import type {
  ConfusionMetrics,
  DataPoint,
  GameStateSnapshot,
  PitchOption,
  SampleInteractionMode,
  ScenarioConfig,
  TestStreetObject,
} from './types';

class FairBotLabGame {
  private audio = new LabAudio();
  private model = new FairBotModel();
  private scatter: ScatterPlotCanvas;
  private track: TestTrackCanvas;

  // Core game state
  private screen: 'title' | 'playing' | 'gameover' = 'title';
  private paused = false;
  private scenarioId = 'rainy';
  private unlockedScenarios = new Set<string>(['rainy']);
  private maxCustomSamples = 4;
  private noiseCalibrationUnlocked = false;

  private stipend = 150;
  private score = 0;
  private runsCompleted = 0;
  private runIndex = 0;
  private pitchedForRun = -1;

  // Dataset & model controls
  private points: DataPoint[] = [];
  private complexity = 2;
  private mode: SampleInteractionMode = 'toggle';
  private trainAcc = 0;

  // Test street simulation state
  private testObjects: TestStreetObject[] = [];
  private runActive = false;
  private robotX = 0; // 0..1
  private robotLaneY = 0;
  private targetLaneY = 0;
  private safetyStopActive = false;
  private currentStopObj: TestStreetObject | null = null;
  private lastScannedObj: TestStreetObject | null = null;
  private autoOverride = false;
  private autoOverrideTimer = 0;

  // Timing
  private lastFrameMs = 0;

  // DOM refs
  private elTitle = document.getElementById('title-screen')!;
  private elScenarioTabs = document.getElementById('scenario-tabs')!;
  private elHudStipend = document.getElementById('hud-stipend')!;
  private elHudScore = document.getElementById('hud-score')!;
  private elBtnPitch = document.getElementById('btn-pitch') as HTMLButtonElement;
  private elBtnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private elMissionText = document.getElementById('mission-text')!;
  private elMissionDiag = document.getElementById('mission-diag')!;

  private elSampleCount = document.getElementById('sample-count-label')!;
  private elBalanceText = document.getElementById('balance-text')!;
  private elBarSunny = document.getElementById('bar-sunny')!;
  private elBarRainy = document.getElementById('bar-rainy')!;
  private elComplexitySlider = document.getElementById('complexity-slider') as HTMLInputElement;
  private elComplexityNum = document.getElementById('complexity-num')!;
  private elComplexityBadge = document.getElementById('complexity-badge')!;

  private elTrackProgress = document.getElementById('track-progress')!;
  private elWeatherPill = document.getElementById('weather-pill')!;
  private elStopBanner = document.getElementById('safety-stop-banner')!;
  private elStopTitle = document.getElementById('stop-title')!;
  private elStopDesc = document.getElementById('stop-desc')!;
  private elBtnRun = document.getElementById('btn-run-test') as HTMLButtonElement;
  private elTelemetryStatus = document.getElementById('telemetry-status')!;

  private elCmTp = document.getElementById('cm-tp')!;
  private elCmFn = document.getElementById('cm-fn')!;
  private elCmFp = document.getElementById('cm-fp')!;
  private elCmTn = document.getElementById('cm-tn')!;
  private elValPrec = document.getElementById('val-precision')!;
  private elBarPrec = document.getElementById('bar-precision')!;
  private elValRec = document.getElementById('val-recall')!;
  private elBarRec = document.getElementById('bar-recall')!;
  private elValF1 = document.getElementById('val-f1')!;
  private elBarF1 = document.getElementById('bar-f1')!;
  private elValTrainAcc = document.getElementById('val-train-acc')!;
  private elValTestAcc = document.getElementById('val-test-acc')!;

  private elPitchModal = document.getElementById('pitch-modal')!;
  private elPitchSummary = document.getElementById('pitch-summary')!;
  private elPitchOptions = document.getElementById('pitch-options')!;
  private elPitchFeedback = document.getElementById('pitch-feedback')!;
  private elUpgradeGrid = document.getElementById('upgrade-grid')!;
  private elGuideModal = document.getElementById('guide-modal')!;

  constructor() {
    const scatterCanvas = document.getElementById('scatter-canvas') as HTMLCanvasElement;
    const trackCanvas = document.getElementById('track-canvas') as HTMLCanvasElement;

    this.scatter = new ScatterPlotCanvas(scatterCanvas, {
      onTogglePoint: (id) => this.togglePoint(id),
      onAddPoint: (x, y) => this.addCustomPoint(x, y),
    });
    this.track = new TestTrackCanvas(trackCanvas);

    this.loadScenario('rainy', true);
    this.bindUI();
    this.registerWindowHandle();

    window.addEventListener('resize', () => this.handleResize());
    document.fonts?.ready.then(() => this.handleResize());

    this.lastFrameMs = performance.now();
    requestAnimationFrame((now) => this.loop(now));
  }

  private handleResize(): void {
    this.scatter.resize();
    this.track.resize();
  }

  private getCurrentScenario(): ScenarioConfig {
    return SCENARIOS.find((s) => s.id === this.scenarioId) ?? SCENARIOS[0];
  }

  private loadScenario(id: string, resetPoints: boolean): void {
    this.scenarioId = id;
    if (resetPoints) {
      this.points = generateInitialDataset(id);
      this.complexity = 2;
      this.elComplexitySlider.value = '2';
    }
    this.resetTestRun();
    this.retrainModel();
    this.renderScenarioTabs();
    this.updateHUD();
  }

  private retrainModel(): void {
    this.model.train(this.points, this.complexity);
    this.trainAcc = this.model.evaluateTrainAccuracy(this.points);
    this.scatter.markBoundaryDirty();
    this.updateDatasetStats();
    this.updateComplexityUI();
    this.updateMissionBanner();
  }

  private togglePoint(id: string): void {
    const pt = this.points.find((p) => p.id === id);
    if (!pt) return;
    pt.active = !pt.active;
    this.audio.play('click');
    this.retrainModel();
  }

  private addCustomPoint(x: number, y: number): void {
    const customCount = this.points.filter((p) => p.isCustom).length;
    if (customCount >= this.maxCustomSamples) {
      this.elMissionDiag.textContent = `Custom slot cap (${this.maxCustomSamples}) reached! Unlock more at Pitch Board.`;
      this.audio.play('alert');
      return;
    }
    const label = this.mode === 'add-hazard' ? 1 : 0;
    this.points.push({
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x,
      y,
      label,
      weather: x < 0.5 ? 'rainy' : 'sunny',
      active: true,
      isCustom: true,
    });
    this.audio.play('click');
    this.retrainModel();
  }

  private balanceRainyData(): void {
    for (const p of this.points) {
      if (p.weather === 'rainy' && !p.isNoise) {
        p.active = true;
      }
      if (p.isNoise && p.weather === 'rainy') {
        // Keep 1 rainy noise sample active to demonstrate overfitting when complexity is cranked up!
        p.active = p.id === 'noise-2';
      }
    }
    this.audio.play('click');
    this.retrainModel();
  }

  private resetBiasedData(): void {
    this.points = generateInitialDataset(this.scenarioId);
    this.complexity = 2;
    this.elComplexitySlider.value = '2';
    this.audio.play('click');
    this.retrainModel();
  }

  private setMode(mode: SampleInteractionMode): void {
    this.mode = mode;
    document.getElementById('btn-mode-toggle')!.classList.toggle('active-mode', mode === 'toggle');
    document.getElementById('btn-mode-safe')!.classList.toggle('active-mode', mode === 'add-safe');
    document.getElementById('btn-mode-hazard')!.classList.toggle('active-mode', mode === 'add-hazard');
    this.audio.play('tick');
  }

  private startTestRun(): void {
    this.runIndex++;
    this.testObjects = generateTestStreet(this.scenarioId, this.runIndex);
    this.runActive = true;
    this.robotX = 0;
    this.robotLaneY = 0;
    this.targetLaneY = 0;
    this.safetyStopActive = false;
    this.currentStopObj = null;
    this.lastScannedObj = null;
    this.elStopBanner.classList.remove('visible');
    this.elBtnRun.disabled = true;
    this.elTelemetryStatus.textContent = 'Live Scan Active...';
    this.audio.play('motor');
    this.updateMetricsUI();
  }

  private resetTestRun(): void {
    this.testObjects = generateTestStreet(this.scenarioId, this.runIndex);
    this.runActive = false;
    this.robotX = 0;
    this.robotLaneY = 0;
    this.targetLaneY = 0;
    this.safetyStopActive = false;
    this.currentStopObj = null;
    this.lastScannedObj = null;
    this.elStopBanner.classList.remove('visible');
    this.elBtnRun.disabled = false;
    this.elTrackProgress.textContent = `Ready — ${this.testObjects.length} Unseen Objects`;
    this.elWeatherPill.textContent = '☀ SUNNY';
    this.elWeatherPill.classList.remove('rainy');
    this.elTelemetryStatus.textContent = 'Awaiting Test Run';
    this.updateMetricsUI();
  }

  private executeManualOverride(): void {
    if (!this.safetyStopActive) return;
    this.safetyStopActive = false;
    this.currentStopObj = null;
    this.elStopBanner.classList.remove('visible');
    this.audio.play('override');
  }

  private stepSimulation(dt: number): void {
    if (this.paused || this.screen !== 'playing') return;

    if (this.runActive) {
      if (this.safetyStopActive) {
        if (this.autoOverride) {
          this.autoOverrideTimer -= dt;
          if (this.autoOverrideTimer <= 0) {
            this.executeManualOverride();
          }
        }
        return;
      }

      // Move FairBot forward smoothly
      this.robotX += dt * 0.145;
      this.robotLaneY += (this.targetLaneY - this.robotLaneY) * Math.min(1, dt * 6);

      // Update weather badge based on robot position
      const scenario = this.getCurrentScenario();
      if (this.robotX >= 0.31) {
        this.elWeatherPill.textContent = `🌧 ${scenario.weatherLabel}`;
        this.elWeatherPill.classList.add('rainy');
      } else {
        this.elWeatherPill.textContent = '☀ SUNNY';
        this.elWeatherPill.classList.remove('rainy');
      }

      // Check next unscanned object ahead of FairBot
      for (const obj of this.testObjects) {
        if (obj.scanned) continue;
        if (this.robotX + 0.055 >= obj.xPos) {
          obj.scanned = true;
          const pred = this.model.predict(obj.featureX, obj.featureY);
          obj.predicted = pred;
          if (obj.actual === 1 && pred === 1) obj.outcome = 'TP';
          else if (obj.actual === 0 && pred === 1) obj.outcome = 'FP';
          else if (obj.actual === 0 && pred === 0) obj.outcome = 'TN';
          else obj.outcome = 'FN';

          this.lastScannedObj = obj;
          const scannedCount = this.testObjects.filter((o) => o.scanned).length;
          this.elTrackProgress.textContent = `Scanned ${scannedCount} / ${this.testObjects.length}`;

          if (obj.outcome === 'TP' || obj.outcome === 'TN') {
            // Smooth swerve around detected hazard, straight through safe path
            this.targetLaneY = obj.outcome === 'TP' ? (obj.laneOffset > 0 ? -0.65 : 0.65) : 0;
            this.audio.play('correct');
            this.flashMatrixCell(obj.outcome);
          } else {
            // Misclassification -> SAFETY STOP!
            this.safetyStopActive = true;
            this.currentStopObj = obj;
            this.autoOverrideTimer = 0.75;
            this.audio.play('alert');
            this.flashMatrixCell(obj.outcome);
            this.showSafetyStopBanner(obj);
          }

          this.updateMetricsUI();
          break;
        }
      }

      // Return toward center lane between objects
      if (!this.safetyStopActive && Math.abs(this.targetLaneY) > 0.01) {
        this.targetLaneY *= Math.max(0, 1 - dt * 1.4);
      }

      // Complete run
      if (this.robotX >= 1.0) {
        this.robotX = 1.0;
        this.runActive = false;
        this.runsCompleted++;
        this.elBtnRun.disabled = false;
        const m = computeMetrics(this.testObjects);
        const f1Pct = Math.round((m.f1 ?? 0) * 100);
        const runScore = Math.round((m.accuracy ?? 0) * 100 + f1Pct);
        this.score += runScore;
        this.elTelemetryStatus.textContent = `Run Complete — F1: ${f1Pct}%`;
        this.elBtnPitch.classList.add('pulse');
        this.updateHUD();
        this.updateMissionBanner();
        if (f1Pct >= 80) {
          this.audio.play('fanfare');
        }
      }
    }
  }

  private flashMatrixCell(outcome: 'TP' | 'FP' | 'TN' | 'FN'): void {
    const idMap = { TP: 'cell-tp', FP: 'cell-fp', TN: 'cell-tn', FN: 'cell-fn' };
    const el = document.getElementById(idMap[outcome]);
    if (!el) return;
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 240);
  }

  private showSafetyStopBanner(obj: TestStreetObject): void {
    const isFN = obj.outcome === 'FN';
    this.elStopTitle.textContent = isFN
      ? 'SAFETY STOP — FALSE NEGATIVE (MISSED HAZARD)'
      : 'SAFETY STOP — FALSE POSITIVE (FALSE BRAKE)';
    this.elStopTitle.classList.toggle('fp', !isFN);

    const kindLabel =
      obj.kind === 'pedestrian'
        ? 'Pedestrian'
        : obj.kind === 'cone'
          ? 'Traffic Cone'
          : obj.kind === 'puddle'
            ? 'Slick Puddle Glare'
            : 'Clear Sidewalk';

    if (isFN) {
      this.elStopDesc.textContent =
        obj.weather === 'rainy'
          ? `FairBot missed a ${kindLabel} in low-contrast rain! Balance Rainy training data to catch wet hazards.`
          : `FairBot missed a ${kindLabel}! Check if your decision boundary is underfitting or skewed by noise.`;
    } else {
      this.elStopDesc.textContent =
        obj.kind === 'puddle'
          ? `FairBot slammed the brakes on harmless ${kindLabel}! Check for overfitting or unbalanced training data.`
          : `Unnecessary emergency brake on ${kindLabel}! Smooth the decision boundary to reduce False Positives.`;
    }
    this.elStopBanner.classList.add('visible');
  }

  private updateDatasetStats(): void {
    const active = this.points.filter((p) => p.active);
    const sunny = active.filter((p) => p.weather === 'sunny').length;
    const rainy = active.filter((p) => p.weather === 'rainy').length;
    const total = Math.max(1, active.length);
    const sunnyPct = Math.round((sunny / total) * 100);
    const rainyPct = 100 - sunnyPct;

    this.elSampleCount.textContent = `${active.length} Active Samples`;
    this.elBalanceText.textContent = `☀ ${sunny} / 🌧 ${rainy}`;
    this.elBarSunny.style.width = `${sunnyPct}%`;
    this.elBarRainy.style.width = `${rainyPct}%`;
    this.elValTrainAcc.textContent = `${Math.round(this.trainAcc * 100)}%`;

    if (rainy < 5) {
      this.elMissionDiag.textContent = `Bias Warning: ${sunnyPct}% Sunny`;
      this.elMissionDiag.style.color = '#F59E0B';
    } else if (this.complexity >= 7) {
      this.elMissionDiag.textContent = `Overfit Warning: Memorizing Noise!`;
      this.elMissionDiag.style.color = '#F43F5E';
    } else if (this.complexity <= 1) {
      this.elMissionDiag.textContent = `Underfit Warning: Too Rigid`;
      this.elMissionDiag.style.color = '#F59E0B';
    } else {
      this.elMissionDiag.textContent = `Model Balanced ✓ Ready to Test`;
      this.elMissionDiag.style.color = '#10B981';
    }
  }

  private updateComplexityUI(): void {
    this.elComplexityNum.textContent = String(this.complexity);
    this.elComplexityBadge.className = 'complexity-badge';
    if (this.complexity <= 2) {
      this.elComplexityBadge.textContent = 'Linear (Simple)';
      this.elComplexityBadge.classList.add('underfit');
    } else if (this.complexity <= 5) {
      this.elComplexityBadge.textContent = 'Balanced Curve';
      this.elComplexityBadge.classList.add('balanced');
    } else {
      this.elComplexityBadge.textContent = 'Overfit (Noise!)';
      this.elComplexityBadge.classList.add('overfit');
    }
  }

  private updateMetricsUI(): void {
    const m = computeMetrics(this.testObjects);
    this.elCmTp.textContent = String(m.tp);
    this.elCmFn.textContent = String(m.fn);
    this.elCmFp.textContent = String(m.fp);
    this.elCmTn.textContent = String(m.tn);

    this.setGauge(this.elValPrec, this.elBarPrec, m.precision);
    this.setGauge(this.elValRec, this.elBarRec, m.recall);
    this.setGauge(this.elValF1, this.elBarF1, m.f1);
    this.elValTestAcc.textContent = m.accuracy !== null ? `${Math.round(m.accuracy * 100)}%` : '--%';
  }

  private setGauge(valEl: HTMLElement, barEl: HTMLElement, value: number | null): void {
    if (value === null) {
      valEl.textContent = '--%';
      barEl.style.width = '0%';
      return;
    }
    const pct = Math.round(value * 100);
    valEl.textContent = `${pct}%`;
    barEl.style.width = `${pct}%`;
    barEl.style.backgroundColor = pct >= 80 ? '#10B981' : pct >= 60 ? '#F59E0B' : '#F43F5E';
  }

  private updateHUD(): void {
    this.elHudStipend.textContent = `$${this.stipend}`;
    this.elHudScore.textContent = String(this.score);
  }

  private updateMissionBanner(): void {
    const active = this.points.filter((p) => p.active);
    const rainy = active.filter((p) => p.weather === 'rainy').length;
    const m = computeMetrics(this.testObjects);

    let msg = '';
    if (this.runsCompleted === 0 && !this.runActive) {
      msg = 'Click ▶ RUN TEST STREET with the biased Sunny-only dataset to observe how FairBot fails in rain.';
    } else if (rainy < 5) {
      msg = 'Rainy failures detected! Click "Balance Rainy" (or toggle rainy points on the plot) and set Complexity to 3–5.';
    } else if (this.complexity >= 7) {
      msg = 'High Complexity is memorizing sensor noise (Overfitting)! Lower Complexity to 3–5 and re-test.';
    } else if ((m.f1 ?? 0) >= 0.8 && this.runsCompleted > 0) {
      msg = 'Strong Precision & Recall achieved! Open PITCH BOARD to earn Research Stipends and unlock harder streets.';
    } else {
      msg = 'Re-run ▶ RUN TEST STREET to validate your updated decision boundary on unseen rainy hazards!';
    }
    this.elMissionText.innerHTML = `<span class="mission-tag">MISSION</span> ${msg}`;
  }

  private renderScenarioTabs(): void {
    this.elScenarioTabs.innerHTML = '';
    for (const sc of SCENARIOS) {
      const unlocked = this.unlockedScenarios.has(sc.id);
      const btn = document.createElement('button');
      btn.className = `scenario-btn ${sc.id === this.scenarioId ? 'active' : ''} ${unlocked ? '' : 'locked'}`;
      btn.textContent = unlocked ? sc.shortName : `🔒 ${sc.shortName}`;
      btn.title = unlocked ? sc.description : `Unlock for $${sc.cost} in Pitch Board`;
      btn.addEventListener('click', () => {
        if (unlocked) {
          this.audio.play('click');
          this.loadScenario(sc.id, false);
        } else {
          this.openPitchModal();
        }
      });
      this.elScenarioTabs.appendChild(btn);
    }
  }

  // ==================== ACADEMIC REVIEW BOARD MODAL ====================
  private openPitchModal(): void {
    this.audio.play('click');
    this.elBtnPitch.classList.remove('pulse');
    this.elPitchFeedback.className = 'pitch-feedback';
    this.elPitchFeedback.textContent = '';

    const active = this.points.filter((p) => p.active);
    const rainy = active.filter((p) => p.weather === 'rainy').length;
    const m = computeMetrics(this.testObjects);
    const f1Pct = m.f1 !== null ? Math.round(m.f1 * 100) : null;

    // Determine true diagnosis of latest state
    let trueDiagnosis: 'bias' | 'overfit' | 'underfit' | 'optimal' = 'bias';
    if (rainy < 5) {
      trueDiagnosis = 'bias';
    } else if (this.complexity >= 7) {
      trueDiagnosis = 'overfit';
    } else if (this.complexity <= 1) {
      trueDiagnosis = 'underfit';
    } else if (f1Pct !== null && f1Pct >= 75) {
      trueDiagnosis = 'optimal';
    } else {
      trueDiagnosis = 'bias';
    }

    this.elPitchSummary.textContent =
      this.runsCompleted === 0
        ? 'Run at least one Test Street first so you have Confusion Matrix evidence for the Academic Review Board!'
        : `Latest Test Evidence — TP: ${m.tp}, FN: ${m.fn}, FP: ${m.fp}, TN: ${m.tn} | F1: ${f1Pct ?? 0}% | Active Rainy Samples: ${rainy} | Complexity: ${this.complexity}.`;

    const options: PitchOption[] = [
      {
        id: 'p-bias',
        title: 'Audit Sunny-Only Dataset Bias (Fix False Negatives)',
        body: 'Request funding to collect & balance Rainy sidewalk photos so FairBot detects low-contrast wet hazards.',
        targetDiagnosis: 'bias',
      },
      {
        id: 'p-overfit',
        title: 'Reduce Model Complexity to Prevent Overfitting',
        body: 'Demonstrate high Train Acc vs. low Test Acc caused by memorizing sensor noise; propose smoother regularization.',
        targetDiagnosis: 'overfit',
      },
      {
        id: 'p-optimal',
        title: 'Certify Balanced Generalizable Model (High F1)',
        body: 'Present high Precision & Recall across unseen Sunny & Rainy streets for a full deployment Research Stipend!',
        targetDiagnosis: 'optimal',
      },
    ];

    this.elPitchOptions.innerHTML = '';
    for (const opt of options) {
      const btn = document.createElement('button');
      btn.className = 'pitch-opt';
      btn.innerHTML = `<strong>${opt.title}</strong>${opt.body}`;
      btn.addEventListener('click', () => this.submitPitch(opt, trueDiagnosis));
      this.elPitchOptions.appendChild(btn);
    }

    this.renderUpgrades();
    this.elPitchModal.classList.add('open');
  }

  private submitPitch(
    opt: PitchOption,
    trueDiagnosis: 'bias' | 'overfit' | 'underfit' | 'optimal'
  ): void {
    if (this.runsCompleted === 0) {
      this.elPitchFeedback.className = 'pitch-feedback show revise';
      this.elPitchFeedback.textContent =
        'Board Reviewers: "Please run at least one Test Street first to gather Confusion Matrix evidence!"';
      this.audio.play('alert');
      return;
    }

    if (this.pitchedForRun === this.runIndex) {
      this.elPitchFeedback.className = 'pitch-feedback show revise';
      this.elPitchFeedback.textContent =
        'Board Reviewers: "Stipend already awarded for this test run! Adjust your model and run a new Test Street to pitch again."';
      this.audio.play('tick');
      return;
    }

    const matches =
      opt.targetDiagnosis === trueDiagnosis ||
      (trueDiagnosis === 'underfit' && opt.targetDiagnosis === 'bias');

    if (matches) {
      const reward = opt.targetDiagnosis === 'optimal' ? 350 : 200;
      this.stipend += reward;
      this.score += reward;
      this.pitchedForRun = this.runIndex;
      this.audio.play('fanfare');
      this.elPitchFeedback.className = 'pitch-feedback show approved';
      this.elPitchFeedback.textContent = `STIPEND APPROVED (+$${reward})! Reviewers praised your evidence-based diagnosis. Use your stipend below to unlock harder scenarios or lab tools!`;
      this.updateHUD();
      this.renderUpgrades();
    } else {
      this.audio.play('alert');
      this.elPitchFeedback.className = 'pitch-feedback show revise';
      const hint =
        trueDiagnosis === 'bias'
          ? 'Your dataset still has too few Rainy samples — pitch Dataset Bias remediation!'
          : trueDiagnosis === 'overfit'
            ? 'Your Complexity is high (7–10) and memorizing noise — pitch Reducing Overfitting!'
            : 'Your model already achieved strong balanced F1 — pitch Certifying your Balanced Model for the top stipend!';
      this.elPitchFeedback.textContent = `Board Reviewers requested revision: ${hint}`;
    }
  }

  private renderUpgrades(): void {
    this.elUpgradeGrid.innerHTML = '';

    // Scenario unlocks
    for (const sc of SCENARIOS) {
      if (sc.cost === 0) continue;
      const owned = this.unlockedScenarios.has(sc.id);
      const card = document.createElement('div');
      card.className = 'upgrade-card';
      card.innerHTML = `
        <div>
          <h4>${sc.name}</h4>
          <p>${sc.description}</p>
        </div>
        <button class="btn-sm ${owned ? 'accent-emerald' : 'accent-cyan'}">
          ${owned ? '✓ UNLOCKED — SELECT' : `UNLOCK ($${sc.cost})`}
        </button>
      `;
      card.querySelector('button')!.addEventListener('click', () => {
        if (owned) {
          this.loadScenario(sc.id, false);
          this.elPitchModal.classList.remove('open');
          this.audio.play('click');
        } else if (this.stipend >= sc.cost) {
          this.stipend -= sc.cost;
          this.unlockedScenarios.add(sc.id);
          this.audio.play('fanfare');
          this.renderScenarioTabs();
          this.updateHUD();
          this.renderUpgrades();
        } else {
          this.audio.play('alert');
        }
      });
      this.elUpgradeGrid.appendChild(card);
    }

    // Lab Upgrade 1: Extra Sample Slots
    const slotCard = document.createElement('div');
    slotCard.className = 'upgrade-card';
    slotCard.innerHTML = `
      <div>
        <h4>+6 Custom Sample Slots</h4>
        <p>Current cap: ${this.maxCustomSamples} custom samples. Add more edge cases to the scatter plot.</p>
      </div>
      <button class="btn-sm accent-cyan">BUY ($200)</button>
    `;
    slotCard.querySelector('button')!.addEventListener('click', () => {
      if (this.stipend >= 200) {
        this.stipend -= 200;
        this.maxCustomSamples += 6;
        this.audio.play('fanfare');
        this.updateHUD();
        this.renderUpgrades();
      } else {
        this.audio.play('alert');
      }
    });
    this.elUpgradeGrid.appendChild(slotCard);

    // Lab Upgrade 2: Noise Outlier Highlighter
    const noiseCard = document.createElement('div');
    noiseCard.className = 'upgrade-card';
    noiseCard.innerHTML = `
      <div>
        <h4>Sensor Noise Inspector</h4>
        <p>Highlights mislabeled camera-glitch outliers with dashed amber rings so you can toggle them off.</p>
      </div>
      <button class="btn-sm ${this.noiseCalibrationUnlocked ? 'accent-emerald' : 'accent-cyan'}">
        ${this.noiseCalibrationUnlocked ? '✓ ACTIVE' : 'BUY ($300)'}
      </button>
    `;
    noiseCard.querySelector('button')!.addEventListener('click', () => {
      if (this.noiseCalibrationUnlocked) return;
      if (this.stipend >= 300) {
        this.stipend -= 300;
        this.noiseCalibrationUnlocked = true;
        this.audio.play('fanfare');
        this.updateHUD();
        this.renderUpgrades();
      } else {
        this.audio.play('alert');
      }
    });
    this.elUpgradeGrid.appendChild(noiseCard);
  }

  // ==================== UI BINDINGS & GAME LOOP ====================
  private bindUI(): void {
    document.getElementById('btn-start')!.addEventListener('click', () => {
      this.screen = 'playing';
      this.elTitle.classList.add('hidden');
      document.getElementById('app')!.classList.remove('hidden-app');
      this.audio.initAndUnlock();
      this.audio.play('click');
      requestAnimationFrame(() => this.handleResize());
    });

    document.getElementById('btn-balance')!.addEventListener('click', () => this.balanceRainyData());
    document.getElementById('btn-reset-bias')!.addEventListener('click', () => this.resetBiasedData());
    document.getElementById('btn-mode-toggle')!.addEventListener('click', () => this.setMode('toggle'));
    document.getElementById('btn-mode-safe')!.addEventListener('click', () => this.setMode('add-safe'));
    document.getElementById('btn-mode-hazard')!.addEventListener('click', () => this.setMode('add-hazard'));

    this.elComplexitySlider.addEventListener('input', () => {
      this.complexity = Number(this.elComplexitySlider.value);
      this.audio.play('tick');
      this.retrainModel();
    });

    this.elBtnRun.addEventListener('click', () => this.startTestRun());
    document.getElementById('btn-stop-test')!.addEventListener('click', () => {
      this.audio.play('click');
      this.resetTestRun();
    });
    document.getElementById('btn-override')!.addEventListener('click', () => this.executeManualOverride());

    (document.getElementById('chk-auto-override') as HTMLInputElement).addEventListener('change', (e) => {
      this.autoOverride = (e.target as HTMLInputElement).checked;
      this.audio.play('tick');
    });

    this.elBtnPitch.addEventListener('click', () => this.openPitchModal());
    document.getElementById('btn-close-pitch')!.addEventListener('click', () => {
      this.elPitchModal.classList.remove('open');
      this.audio.play('click');
    });

    document.getElementById('btn-guide')!.addEventListener('click', () => {
      this.elGuideModal.classList.add('open');
      this.audio.play('click');
    });
    document.getElementById('btn-close-guide')!.addEventListener('click', () => {
      this.elGuideModal.classList.remove('open');
      this.audio.play('click');
    });

    this.elBtnMute.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.elBtnMute.textContent = muted ? '🔇' : '🔊';
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        if (this.screen === 'title') {
          e.preventDefault();
          (document.getElementById('btn-start') as HTMLButtonElement).click();
        } else if (this.safetyStopActive) {
          e.preventDefault();
          this.executeManualOverride();
        } else if (!this.runActive && !this.elPitchModal.classList.contains('open') && !this.elGuideModal.classList.contains('open')) {
          e.preventDefault();
          this.startTestRun();
        }
      } else if (e.key === 'm' || e.key === 'M') {
        const muted = this.audio.toggleMute();
        this.elBtnMute.textContent = muted ? '🔇' : '🔊';
      } else if (e.key === 'Escape') {
        this.elPitchModal.classList.remove('open');
        this.elGuideModal.classList.remove('open');
      }
    });
  }

  private renderFrame(dt: number): void {
    const scenario = this.getCurrentScenario();
    const activeTarget = this.currentStopObj ?? (this.runActive ? this.lastScannedObj : null);

    this.scatter.render(
      dt,
      this.model,
      this.points,
      this.mode,
      activeTarget,
      this.noiseCalibrationUnlocked
    );
    this.track.render(
      dt,
      this.robotX,
      this.robotLaneY,
      this.testObjects,
      scenario,
      this.safetyStopActive,
      this.runActive
    );
  }

  private loop(now: number): void {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;

    this.stepSimulation(dt);
    this.renderFrame(dt);

    requestAnimationFrame((t) => this.loop(t));
  }

  private getStateSnapshot(): GameStateSnapshot {
    const active = this.points.filter((p) => p.active);
    const sunny = active.filter((p) => p.weather === 'sunny').length;
    const rainy = active.filter((p) => p.weather === 'rainy').length;
    return {
      screen: this.screen,
      score: this.score,
      lives: 3,
      player: { x: Math.round(this.robotX * 1000) / 1000, y: Math.round(this.robotLaneY * 100) / 100 },
      stipend: this.stipend,
      scenarioId: this.scenarioId,
      complexity: this.complexity,
      activeSamples: active.length,
      sunnySamples: sunny,
      rainySamples: rainy,
      trainAcc: Math.round(this.trainAcc * 100) / 100,
      testMetrics: computeMetrics(this.testObjects),
      runActive: this.runActive,
      safetyStopActive: this.safetyStopActive,
      runsCompleted: this.runsCompleted,
    };
  }

  private registerWindowHandle(): void {
    const self = this;
    window.game = {
      get state() {
        return self.getStateSnapshot();
      },
      sim(seconds: number) {
        const step = 1 / 60;
        const steps = Math.max(1, Math.round(seconds / step));
        for (let i = 0; i < steps; i++) {
          self.stepSimulation(step);
        }
        self.renderFrame(step);
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
      },
    };
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new FairBotLabGame();
});
