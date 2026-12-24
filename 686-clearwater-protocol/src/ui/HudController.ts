import type { AudioController } from '../audio';
import { getIndicatorColorCss, round2 } from '../chemistry';
import { bus } from '../events';
import type { PlantSimulation } from '../simulation';
import type { PlantSnapshot, StageId } from '../types';

export class HudController {
  private sim: PlantSimulation;
  private audio: AudioController;
  private latestState: PlantSnapshot;
  private renderedStage: StageId | null = null;
  private renderedWave = 0;

  // Per-stage keypad draft values
  private inputDrafts: Record<'coagulation' | 'ph' | 'chlorination', string> = {
    coagulation: '10',
    ph: '10',
    chlorination: '6',
  };

  // DOM references
  private hudTop = document.getElementById('hud-top')!;
  private hudBottom = document.getElementById('hud-bottom')!;
  private surgeBanner = document.getElementById('surge-banner')!;
  private labPanel = document.getElementById('lab-panel')!;
  private labStageTag = document.getElementById('lab-stage-tag')!;
  private labTitle = document.getElementById('lab-title')!;
  private labBody = document.getElementById('lab-body')!;
  private titleOverlay = document.getElementById('title-overlay')!;
  private helpOverlay = document.getElementById('help-overlay')!;
  private gameoverOverlay = document.getElementById('gameover-overlay')!;
  private toastContainer = document.getElementById('toast-container')!;

  constructor(sim: PlantSimulation, audio: AudioController) {
    this.sim = sim;
    this.audio = audio;
    this.latestState = sim.getSnapshot();

    this.bindStaticControls();

    bus.on('state:changed', (snap: PlantSnapshot) => {
      this.latestState = snap;
      this.render(snap);
    });

    bus.on('toast', ({ text, tone }) => {
      this.showToast(text, tone);
    });

    this.render(this.latestState);
  }

  private bindStaticControls(): void {
    const startBtn = document.getElementById('btn-start')!;
    const restartBtn = document.getElementById('btn-restart')!;
    const pauseBtn = document.getElementById('btn-pause')!;
    const muteBtn = document.getElementById('btn-mute')!;
    const helpBtn = document.getElementById('btn-help')!;
    const helpClose = document.getElementById('btn-help-close')!;
    const helpOk = document.getElementById('btn-help-ok')!;
    const labClose = document.getElementById('btn-lab-close')!;
    const quickRelease = document.getElementById('btn-quick-release')!;

    startBtn.addEventListener('click', () => {
      void this.audio.initOnGesture();
      this.sim.startNewShift();
    });

    restartBtn.addEventListener('click', () => {
      void this.audio.initOnGesture();
      this.sim.startNewShift();
    });

    pauseBtn.addEventListener('click', () => {
      void this.audio.initOnGesture();
      this.sim.togglePaused();
    });

    muteBtn.addEventListener('click', () => {
      void this.audio.initOnGesture();
      const muted = this.audio.toggleMute();
      document.getElementById('btn-mute-label')!.textContent = muted ? 'MUTED' : 'SFX ON';
      muteBtn.classList.toggle('active', muted);
    });

    const openHelp = () => {
      void this.audio.initOnGesture();
      this.helpOverlay.classList.remove('hidden');
      this.sim.setPaused(true);
    };
    const closeHelp = () => {
      this.helpOverlay.classList.add('hidden');
      this.sim.setPaused(false);
    };

    helpBtn.addEventListener('click', openHelp);
    helpClose.addEventListener('click', closeHelp);
    helpOk.addEventListener('click', closeHelp);

    labClose.addEventListener('click', () => {
      this.sim.selectStage(null);
    });

    quickRelease.addEventListener('click', () => {
      void this.audio.initOnGesture();
      if (this.latestState.compliance.allSafe) {
        this.sim.releaseToGrid();
      } else {
        this.sim.selectStage('release');
      }
    });

    // Bottom sensor cards jump straight to the relevant stage
    document.querySelectorAll<HTMLButtonElement>('.sensor-card[data-stage]').forEach((card) => {
      card.addEventListener('click', () => {
        void this.audio.initOnGesture();
        const st = card.dataset.stage as StageId | undefined;
        if (st) this.sim.selectStage(st);
      });
    });

    // Keyboard shortcuts (Space = Pause, Escape = close lab drawer, 1-6 = select stages)
    window.addEventListener('keydown', (ev) => {
      if (this.latestState.screen === 'title' && (ev.key === 'Enter' || ev.key === ' ')) {
        ev.preventDefault();
        void this.audio.initOnGesture();
        this.sim.startNewShift();
        return;
      }
      if (this.latestState.screen !== 'playing') return;
      if (ev.key === 'Escape') {
        if (!this.helpOverlay.classList.contains('hidden')) {
          closeHelp();
        } else {
          this.sim.selectStage(null);
        }
      } else if (ev.key === 'p' || ev.key === 'P') {
        this.sim.togglePaused();
      } else if (ev.key >= '1' && ev.key <= '6') {
        const stages: StageId[] = [
          'intake',
          'coagulation',
          'filtration',
          'ph',
          'chlorination',
          'release',
        ];
        this.sim.selectStage(stages[Number(ev.key) - 1]);
      }
    });
  }

  private render(s: PlantSnapshot): void {
    // Screen overlays
    this.titleOverlay.classList.toggle('hidden', s.screen !== 'title');
    this.gameoverOverlay.classList.toggle('hidden', s.screen !== 'gameover');
    this.hudTop.classList.toggle('hidden', s.screen !== 'playing');
    this.hudBottom.classList.toggle('hidden', s.screen !== 'playing');

    if (s.screen === 'title') {
      document.getElementById('title-best')!.textContent =
        `BEST FUNDING: $${s.bestFunding.toLocaleString()} // BEST VOLUME: ${s.bestTreatedKL} kL`;
      this.labPanel.classList.add('hidden');
      this.surgeBanner.classList.add('hidden');
      return;
    }

    if (s.screen === 'gameover') {
      document.getElementById('gameover-reason')!.textContent = s.gameOverReason;
      document.getElementById('go-funding')!.textContent = `$${s.funding.toLocaleString()}`;
      document.getElementById('go-treated')!.textContent = `${s.waterTreatedKL} kL`;
      document.getElementById('go-waves')!.textContent = `${Math.max(0, s.waveNumber - 1)}`;
      document.getElementById('go-streak')!.textContent = `${s.bestStreak}×`;
      this.labPanel.classList.add('hidden');
      this.surgeBanner.classList.add('hidden');
      return;
    }

    // Reset draft suggestions on new wave
    if (this.renderedWave !== s.waveNumber) {
      this.renderedWave = s.waveNumber;
      this.inputDrafts.coagulation = '0';
      this.inputDrafts.ph = '0';
      this.inputDrafts.chlorination = '0';
    }

    // Top telemetry
    document.getElementById('hud-funding')!.textContent = `$${s.funding.toLocaleString()}`;
    document.getElementById('hud-treated')!.textContent = `${s.waterTreatedKL} kL`;
    document.getElementById('hud-wave')!.textContent = `${s.waveNumber}`;
    document.getElementById('hud-streak')!.textContent = `${s.streak}×`;
    document.getElementById('hud-permits')!.textContent =
      '●'.repeat(s.permits) + '○'.repeat(Math.max(0, s.maxPermits - s.permits));
    document.getElementById('hud-objective-text')!.textContent = s.objectiveText;

    const pauseBtn = document.getElementById('btn-pause')!;
    document.getElementById('btn-pause-label')!.textContent = s.paused ? 'RESUME' : 'PAUSE';
    pauseBtn.classList.toggle('active', s.paused);

    // Surge banner
    const showSurge = s.isSurge && !s.diversionOpen && s.bufferFill < 95;
    this.surgeBanner.classList.toggle('hidden', !showSurge);

    // Bottom live sensor gauges
    this.updateSensorGauges(s);

    // Lab panel drawer
    if (s.selectedStage === null) {
      this.labPanel.classList.add('hidden');
      this.renderedStage = null;
    } else {
      this.labPanel.classList.remove('hidden');
      if (this.renderedStage !== s.selectedStage) {
        this.renderedStage = s.selectedStage;
        this.mountLabStage(s);
      } else {
        this.updateLiveLabFields(s);
      }
    }
  }

  private updateSensorGauges(s: PlantSnapshot): void {
    const c = s.compliance;
    const w = s.water;

    // Turbidity
    const turbVal = document.getElementById('gauge-turb-val')!;
    const turbStatus = document.getElementById('gauge-turb-status')!;
    const turbFill = document.getElementById('gauge-turb-fill')!;
    turbVal.textContent = `${w.turbidity.toFixed(2)} NTU`;
    turbStatus.textContent = c.turbidityOk ? 'SAFE' : 'HIGH';
    turbStatus.className = `status-tag ${c.turbidityOk ? 'tag-ok' : 'tag-warn'}`;
    turbFill.style.width = `${Math.min(100, (w.turbidity / 25) * 100)}%`;
    turbFill.style.backgroundColor = c.turbidityOk ? '#10b981' : '#f59e0b';
    turbVal.closest('.sensor-card')!.classList.toggle('spec-ok', c.turbidityOk);
    turbVal.closest('.sensor-card')!.classList.toggle('spec-bad', !c.turbidityOk);

    // pH
    const phVal = document.getElementById('gauge-ph-val')!;
    const phStatus = document.getElementById('gauge-ph-status')!;
    const phMarker = document.getElementById('gauge-ph-marker')!;
    phVal.textContent = `${w.ph.toFixed(2)} pH`;
    phStatus.textContent = c.phOk ? 'SAFE' : w.ph < 6.5 ? 'ACID' : 'BASE';
    phStatus.className = `status-tag ${c.phOk ? 'tag-ok' : 'tag-warn'}`;
    phMarker.style.left = `${Math.min(98, Math.max(2, (w.ph / 14) * 100))}%`;
    phVal.closest('.sensor-card')!.classList.toggle('spec-ok', c.phOk);
    phVal.closest('.sensor-card')!.classList.toggle('spec-bad', !c.phOk);

    // Dissolved Oxygen
    const doVal = document.getElementById('gauge-do-val')!;
    const doStatus = document.getElementById('gauge-do-status')!;
    const doFill = document.getElementById('gauge-do-fill')!;
    doVal.textContent = `${w.dissolvedOxygen.toFixed(1)} mg/L`;
    doStatus.textContent = c.doOk ? 'SAFE' : 'LOW';
    doStatus.className = `status-tag ${c.doOk ? 'tag-ok' : 'tag-warn'}`;
    doFill.style.width = `${Math.min(100, (w.dissolvedOxygen / 10) * 100)}%`;
    doFill.style.backgroundColor = c.doOk ? '#10b981' : '#38bdf8';
    doVal.closest('.sensor-card')!.classList.toggle('spec-ok', c.doOk);
    doVal.closest('.sensor-card')!.classList.toggle('spec-bad', !c.doOk);

    // Chlorine Residual
    const clVal = document.getElementById('gauge-cl-val')!;
    const clStatus = document.getElementById('gauge-cl-status')!;
    const clFill = document.getElementById('gauge-cl-fill')!;
    clVal.textContent = `${w.chlorine.toFixed(2)} mg/L`;
    clStatus.textContent = c.chlorineOk ? 'SAFE' : w.chlorine < 0.5 ? 'LOW' : 'HIGH';
    clStatus.className = `status-tag ${c.chlorineOk ? 'tag-ok' : w.chlorine > 2.0 ? 'tag-bad' : 'tag-warn'}`;
    clFill.style.width = `${Math.min(100, (w.chlorine / 3.0) * 100)}%`;
    clFill.style.backgroundColor = c.chlorineOk
      ? '#10b981'
      : w.chlorine > 2.0
        ? '#ef4444'
        : '#f59e0b';
    clVal.closest('.sensor-card')!.classList.toggle('spec-ok', c.chlorineOk);
    clVal.closest('.sensor-card')!.classList.toggle('spec-bad', !c.chlorineOk);

    // Quick Release CTA
    const releaseBtn = document.getElementById('btn-quick-release')!;
    const releaseSub = document.getElementById('btn-quick-release-sub')!;
    releaseBtn.classList.toggle('ready', c.allSafe);
    releaseSub.textContent = c.allSafe ? 'RELEASE NOW' : 'TREAT FIRST';
  }

  private mountLabStage(s: PlantSnapshot): void {
    const stage = s.selectedStage;
    if (!stage) return;

    const meta: Record<StageId, [string, string]> = {
      intake: ['STAGE 01 // FLOW CONTROL', 'Intake & Surge Buffer'],
      coagulation: ['STAGE 02 // M₁V₁ = M₂V₂', 'Coagulation Basin'],
      filtration: ['STAGE 03 // HOLLOW-FIBER', 'Microfiltration Rack'],
      ph: ['STAGE 04 // TITRATION', 'pH Neutralization'],
      chlorination: ['STAGE 05 // DISINFECTION', 'Aeration & Chlorination'],
      release: ['STAGE 06 // COMPLIANCE', 'Municipal Grid Valve'],
    };

    this.labStageTag.textContent = meta[stage][0];
    this.labTitle.textContent = meta[stage][1];

    if (stage === 'intake') {
      this.labBody.innerHTML = `
        <div class="lab-card">
          <div class="lab-card-title">INCOMING RUNOFF: ${s.waveName.toUpperCase()}</div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">MAIN BASIN LEVEL</span><span id="live-basin-fill" class="kv-v">${Math.round(s.basinFill)}%</span></div>
            <div class="kv-item"><span class="kv-k">BUFFER TANK</span><span id="live-buffer-fill" class="kv-v">${Math.round(s.bufferFill)}%</span></div>
          </div>
          <div class="progress-track"><div id="live-basin-bar" class="progress-fill"></div></div>
          <div class="btn-row" style="margin-top:6px;">
            <button id="btn-divert" class="action-btn" type="button"></button>
            <button id="btn-drain" class="action-btn btn-amber" type="button"></button>
          </div>
        </div>
        <div class="lab-card">
          <div class="lab-card-title">OPERATOR PROTOCOL</div>
          <div class="formula-box">
            Open the <strong>Diversion Valve</strong> during Storm Surges to route 78% of excess runoff into the Surge Buffer Tank before main basins hit 100% overflow.
          </div>
        </div>
      `;
      document.getElementById('btn-divert')!.addEventListener('click', () => {
        this.sim.toggleDiversion();
      });
      document.getElementById('btn-drain')!.addEventListener('click', () => {
        this.sim.toggleDrainBuffer();
      });
    } else if (stage === 'coagulation') {
      const c = s.coag;
      this.labBody.innerHTML = `
        <div class="lab-card">
          <div class="lab-card-title">ALUM DILUTION FORMULA</div>
          <div class="formula-box">
            <div class="formula-eq">M₁ × V₁ = M₂ × V₂  ⇒  V₁ = (M₂ × V₂) ÷ M₁</div>
            Calculate exact stock Alum volume <strong>V₁ (L)</strong> to flocculate suspended silt.
          </div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">STOCK ALUM (M₁)</span><span class="kv-v">${c.stockMolarity} M</span></div>
            <div class="kv-item"><span class="kv-k">TARGET CONC (M₂)</span><span class="kv-v">${c.targetMolarity} M</span></div>
            <div class="kv-item"><span class="kv-k">BASIN VOLUME (V₂)</span><span class="kv-v">${c.basinVolumeL} L</span></div>
            <div class="kv-item"><span class="kv-k">LIVE TURBIDITY</span><span id="live-coag-turb" class="kv-v">${s.water.turbidity.toFixed(2)} NTU</span></div>
          </div>
        </div>
        ${this.buildDoseCalculatorMarkup('coagulation', 'DOSE ALUM (V₁)', 0, 35, 0.5)}
      `;
      this.bindDoseCalculator('coagulation', 35, (val) => this.sim.applyCoagulationDose(val));
    } else if (stage === 'filtration') {
      this.labBody.innerHTML = `
        <div class="lab-card">
          <div class="lab-card-title">HOLLOW-FIBER MEMBRANE CARTRIDGES</div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">MEMBRANE FOULING</span><span id="live-foul-pct" class="kv-v">${Math.round(s.filterFouling)}%</span></div>
            <div class="kv-item"><span class="kv-k">OUTLET TURBIDITY</span><span id="live-foul-turb" class="kv-v">${s.water.turbidity.toFixed(2)} NTU</span></div>
          </div>
          <div class="progress-track"><div id="live-foul-bar" class="progress-fill"></div></div>
          <div class="formula-box" style="margin-top:4px;">
            Microfiltration polishes settled water below <strong>1.0 NTU</strong> automatically while fouling stays under <strong>75%</strong>. Run pressurized Backwash to clear clogged fibers.
          </div>
          <button id="btn-backwash" class="action-btn btn-emerald" type="button" style="margin-top:4px;">RUN BACKWASH FLUSH</button>
        </div>
      `;
      document.getElementById('btn-backwash')!.addEventListener('click', () => {
        this.sim.startBackwash();
      });
    } else if (stage === 'ph') {
      const p = s.ph;
      this.labBody.innerHTML = `
        <div class="lab-card">
          <div class="lab-card-title">1. INDICATOR TITRATION DROP TEST</div>
          <div class="titration-row">
            <div class="flask-visual">
              <div id="live-flask-liquid" class="flask-liquid"></div>
            </div>
            <div class="flask-meta">
              <div>Reagent: <strong>${p.reagentName}</strong></div>
              <div>Drops Added: <strong id="live-drops">${p.currentDrops}</strong></div>
              <div id="live-flask-hint" style="color:#8cb2c7;">Add drops until sample turns Neutral Green</div>
            </div>
          </div>
          <div class="btn-row">
            <button id="btn-drop-1" class="action-btn" type="button">+1 DROP</button>
            <button id="btn-drop-reset" class="action-btn btn-amber" type="button">RESET FLASK</button>
          </div>
        </div>
        <div class="lab-card">
          <div class="lab-card-title">2. BULK NEUTRALIZATION (M₁V₁ = M₂V₂)</div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">STOCK ${p.reagentName.split(' ')[0]} (M₁)</span><span class="kv-v">${p.stockMolarity} M</span></div>
            <div class="kv-item"><span class="kv-k">SAMPLE CONC (M₂)</span><span id="live-ph-m2" class="kv-v">${p.titrationDone ? `${p.sampleMolarity} M` : 'RUN DROP TEST'}</span></div>
            <div class="kv-item"><span class="kv-k">BASIN VOLUME (V₂)</span><span class="kv-v">${p.basinVolumeL} L</span></div>
            <div class="kv-item"><span class="kv-k">LIVE BASIN pH</span><span id="live-ph-val" class="kv-v">${s.water.ph.toFixed(2)}</span></div>
          </div>
        </div>
        ${this.buildDoseCalculatorMarkup('ph', `DOSE ${p.reagentName.split(' ')[0]} (V₁)`, 0, 35, 0.5)}
      `;
      document.getElementById('btn-drop-1')!.addEventListener('click', () => {
        this.sim.addTitrationDrops(1);
      });
      document.getElementById('btn-drop-reset')!.addEventListener('click', () => {
        this.sim.resetTitration();
      });
      this.bindDoseCalculator('ph', 35, (val) => this.sim.applyPhDose(val));
    } else if (stage === 'chlorination') {
      const cl = s.chlor;
      this.labBody.innerHTML = `
        <div class="lab-card">
          <div class="lab-card-title">1. DISSOLVED OXYGEN AERATION</div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">DISSOLVED O₂</span><span id="live-do-val" class="kv-v">${s.water.dissolvedOxygen.toFixed(1)} mg/L</span></div>
            <div class="kv-item"><span class="kv-k">SAFE THRESHOLD</span><span class="kv-v">≥ 6.5 mg/L</span></div>
          </div>
          <button id="btn-aeration" class="action-btn" type="button"></button>
        </div>
        <div class="lab-card">
          <div class="lab-card-title">2. CHLORINATION DILUTION (C₁V₁ = C₂V₂)</div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">STOCK NaOCl (C₁)</span><span class="kv-v">${cl.stockConcMgL} mg/L</span></div>
            <div class="kv-item"><span class="kv-k">TARGET Cl₂ (C₂)</span><span class="kv-v">${cl.targetConcMgL} mg/L</span></div>
            <div class="kv-item"><span class="kv-k">BASIN VOLUME (V₂)</span><span class="kv-v">${cl.basinVolumeL} L</span></div>
            <div class="kv-item"><span class="kv-k">LIVE Cl₂</span><span id="live-cl-val" class="kv-v">${s.water.chlorine.toFixed(2)} mg/L</span></div>
          </div>
        </div>
        ${this.buildDoseCalculatorMarkup('chlorination', 'DOSE NaOCl (V₁)', 0, 20, 0.5)}
      `;
      document.getElementById('btn-aeration')!.addEventListener('click', () => {
        this.sim.toggleAeration();
      });
      this.bindDoseCalculator('chlorination', 20, (val) => this.sim.applyChlorineDose(val));
    } else if (stage === 'release') {
      this.labBody.innerHTML = `
        <div class="lab-card">
          <div class="lab-card-title">DRINKING WATER COMPLIANCE CHECK</div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">TURBIDITY (≤ 1.0)</span><span id="rel-turb" class="kv-v">--</span></div>
            <div class="kv-item"><span class="kv-k">pH (6.5 – 8.5)</span><span id="rel-ph" class="kv-v">--</span></div>
            <div class="kv-item"><span class="kv-k">DISSOLVED O₂ (≥ 6.5)</span><span id="rel-do" class="kv-v">--</span></div>
            <div class="kv-item"><span class="kv-k">Cl₂ (0.5 – 2.0)</span><span id="rel-cl" class="kv-v">--</span></div>
          </div>
          <div class="formula-box" id="rel-summary" style="margin-top:4px;"></div>
          <button id="btn-release-valve" class="action-btn btn-emerald" type="button" style="margin-top:6px;">OPEN MUNICIPAL RELEASE VALVE</button>
        </div>
      `;
      document.getElementById('btn-release-valve')!.addEventListener('click', () => {
        this.sim.releaseToGrid();
      });
    }

    this.updateLiveLabFields(s);
  }

  private buildDoseCalculatorMarkup(
    key: 'coagulation' | 'ph' | 'chlorination',
    applyLabel: string,
    min: number,
    max: number,
    step: number
  ): string {
    const val = this.inputDrafts[key] || '0';
    return `
      <div class="lab-card">
        <div class="lab-card-title">LAB MIXER DOSING CONTROLLER</div>
        <div class="dose-display">
          <span class="dose-unit">V₁ VOLUME</span>
          <span><span id="dose-val-${key}" class="dose-val">${val}</span> <span class="dose-unit">L</span></span>
        </div>
        <input id="dose-slider-${key}" class="dose-slider" type="range" min="${min}" max="${max}" step="${step}" value="${Number(val) || 0}" />
        <div class="keypad" id="keypad-${key}">
          <button class="key-btn" data-k="7" type="button">7</button>
          <button class="key-btn" data-k="8" type="button">8</button>
          <button class="key-btn" data-k="9" type="button">9</button>
          <button class="key-btn key-fn" data-k="CLR" type="button">CLR</button>
          <button class="key-btn" data-k="4" type="button">4</button>
          <button class="key-btn" data-k="5" type="button">5</button>
          <button class="key-btn" data-k="6" type="button">6</button>
          <button class="key-btn key-fn" data-k="BKSP" type="button">⌫</button>
          <button class="key-btn" data-k="1" type="button">1</button>
          <button class="key-btn" data-k="2" type="button">2</button>
          <button class="key-btn" data-k="3" type="button">3</button>
          <button class="key-btn" data-k="." type="button">.</button>
          <button class="key-btn" data-k="0" type="button">0</button>
          <button class="key-btn key-fn" data-k="HINT" type="button" style="grid-column: span 3;">SHOW FORMULA STEP</button>
        </div>
        <div id="dose-hint-${key}" class="formula-box hidden" style="font-size:12px;"></div>
        <button id="btn-apply-${key}" class="action-btn btn-emerald" type="button">${applyLabel}</button>
      </div>
    `;
  }

  private bindDoseCalculator(
    key: 'coagulation' | 'ph' | 'chlorination',
    maxVal: number,
    onApply: (val: number) => void
  ): void {
    const valEl = document.getElementById(`dose-val-${key}`)!;
    const slider = document.getElementById(`dose-slider-${key}`) as HTMLInputElement;
    const keypad = document.getElementById(`keypad-${key}`)!;
    const hintBox = document.getElementById(`dose-hint-${key}`)!;
    const applyBtn = document.getElementById(`btn-apply-${key}`)!;

    const syncDisplay = (str: string) => {
      this.inputDrafts[key] = str;
      valEl.textContent = str;
      const num = Number.parseFloat(str);
      if (Number.isFinite(num)) {
        slider.value = String(Math.min(maxVal, Math.max(0, num)));
      }
    };

    slider.addEventListener('input', () => {
      syncDisplay(slider.value);
    });

    keypad.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('.key-btn');
      if (!btn) return;
      const k = btn.dataset.k!;
      this.audio.playSfx('ui_click');

      if (k === 'CLR') {
        syncDisplay('0');
      } else if (k === 'BKSP') {
        const cur = this.inputDrafts[key];
        syncDisplay(cur.length <= 1 ? '0' : cur.slice(0, -1));
      } else if (k === 'HINT') {
        const s = this.latestState;
        hintBox.classList.remove('hidden');
        if (key === 'coagulation') {
          hintBox.innerHTML = `V₁ = (${s.coag.targetMolarity} × ${s.coag.basinVolumeL}) ÷ ${s.coag.stockMolarity} = <strong>${round2(s.coag.targetMolarity * s.coag.basinVolumeL)} ÷ ${s.coag.stockMolarity}</strong>`;
        } else if (key === 'ph') {
          hintBox.innerHTML = s.ph.titrationDone
            ? `V₁ = (${s.ph.sampleMolarity} × ${s.ph.basinVolumeL}) ÷ ${s.ph.stockMolarity} = <strong>${round2(s.ph.sampleMolarity * s.ph.basinVolumeL)} ÷ ${s.ph.stockMolarity}</strong>`
            : `Run the <strong>+1 DROP</strong> titration above first to reveal sample M₂!`;
        } else {
          hintBox.innerHTML = `V₁ = (${s.chlor.targetConcMgL} × ${s.chlor.basinVolumeL}) ÷ ${s.chlor.stockConcMgL} = <strong>${round2(s.chlor.targetConcMgL * s.chlor.basinVolumeL)} ÷ ${s.chlor.stockConcMgL}</strong>`;
        }
      } else if (k === '.') {
        if (!this.inputDrafts[key].includes('.')) {
          syncDisplay(`${this.inputDrafts[key]}.`);
        }
      } else {
        const cur = this.inputDrafts[key];
        const next = cur === '0' ? k : (cur + k).slice(0, 6);
        syncDisplay(next);
      }
    });

    applyBtn.addEventListener('click', () => {
      const num = Number.parseFloat(this.inputDrafts[key]);
      if (Number.isFinite(num) && num >= 0) {
        onApply(num);
      }
    });
  }

  private updateLiveLabFields(s: PlantSnapshot): void {
    const stage = s.selectedStage;
    if (stage === 'intake') {
      const basinEl = document.getElementById('live-basin-fill');
      const bufEl = document.getElementById('live-buffer-fill');
      const bar = document.getElementById('live-basin-bar');
      const divertBtn = document.getElementById('btn-divert');
      const drainBtn = document.getElementById('btn-drain') as HTMLButtonElement | null;
      if (basinEl) basinEl.textContent = `${Math.round(s.basinFill)}%`;
      if (bufEl) bufEl.textContent = `${Math.round(s.bufferFill)}%`;
      if (bar) {
        bar.style.width = `${Math.min(100, s.basinFill)}%`;
        bar.style.backgroundColor = s.basinFill > 80 ? '#ef4444' : s.basinFill > 60 ? '#f59e0b' : '#38bdf8';
      }
      if (divertBtn) {
        divertBtn.textContent = s.diversionOpen ? 'CLOSE DIVERSION' : 'OPEN DIVERSION';
        divertBtn.className = `action-btn ${s.diversionOpen ? 'btn-emerald' : ''}`;
      }
      if (drainBtn) {
        drainBtn.disabled = s.bufferFill <= 1;
        drainBtn.textContent = s.drainingBuffer ? 'STOP DRAIN' : 'DRAIN BUFFER';
      }
    } else if (stage === 'coagulation') {
      const t = document.getElementById('live-coag-turb');
      if (t) t.textContent = `${s.water.turbidity.toFixed(2)} NTU`;
    } else if (stage === 'filtration') {
      const f = document.getElementById('live-foul-pct');
      const t = document.getElementById('live-foul-turb');
      const bar = document.getElementById('live-foul-bar');
      const btn = document.getElementById('btn-backwash') as HTMLButtonElement | null;
      if (f) f.textContent = `${Math.round(s.filterFouling)}%`;
      if (t) t.textContent = `${s.water.turbidity.toFixed(2)} NTU`;
      if (bar) {
        bar.style.width = `${Math.min(100, s.filterFouling)}%`;
        bar.style.backgroundColor = s.filterFouling >= 75 ? '#ef4444' : s.filterFouling >= 45 ? '#f59e0b' : '#10b981';
      }
      if (btn) {
        btn.disabled = s.backwashing;
        btn.textContent = s.backwashing
          ? `BACKWASHING ${Math.round(s.backwashProgress * 100)}%...`
          : 'RUN BACKWASH FLUSH';
      }
    } else if (stage === 'ph') {
      const p = s.ph;
      const dropsEl = document.getElementById('live-drops');
      const liquidEl = document.getElementById('live-flask-liquid');
      const hintEl = document.getElementById('live-flask-hint');
      const m2El = document.getElementById('live-ph-m2');
      const phValEl = document.getElementById('live-ph-val');

      // Simulated sample flask pH based on drops added
      const frac = p.currentDrops / Math.max(1, p.targetDrops);
      const startPh = p.isAcidic ? 4.8 : 10.0;
      const samplePh = startPh + (7.2 - startPh) * frac;

      if (dropsEl) dropsEl.textContent = `${p.currentDrops}`;
      if (liquidEl) liquidEl.style.backgroundColor = getIndicatorColorCss(samplePh);
      if (hintEl) {
        if (Math.abs(p.currentDrops - p.targetDrops) <= 1) {
          hintEl.textContent = 'NEUTRAL GREEN! Endpoint reached.';
          hintEl.style.color = '#34d399';
        } else if (p.currentDrops > p.targetDrops + 1) {
          hintEl.textContent = 'OVERSHOT! Click Reset Flask.';
          hintEl.style.color = '#f87171';
        } else {
          hintEl.textContent = 'Add drops until indicator shifts to Green.';
          hintEl.style.color = '#8cb2c7';
        }
      }
      if (m2El) {
        m2El.textContent = p.titrationDone ? `${p.sampleMolarity} M` : 'RUN DROP TEST';
        m2El.style.color = p.titrationDone ? '#34d399' : '#fbbf24';
      }
      if (phValEl) phValEl.textContent = s.water.ph.toFixed(2);
    } else if (stage === 'chlorination') {
      const doEl = document.getElementById('live-do-val');
      const clEl = document.getElementById('live-cl-val');
      const aerBtn = document.getElementById('btn-aeration');
      if (doEl) doEl.textContent = `${s.water.dissolvedOxygen.toFixed(1)} mg/L`;
      if (clEl) clEl.textContent = `${s.water.chlorine.toFixed(2)} mg/L`;
      if (aerBtn) {
        aerBtn.textContent = s.aerationOn ? 'AERATION BLOWERS: ON' : 'START AERATION BLOWERS';
        aerBtn.className = `action-btn ${s.aerationOn ? 'btn-emerald' : ''}`;
      }
    } else if (stage === 'release') {
      const c = s.compliance;
      const w = s.water;
      const setItem = (id: string, text: string, ok: boolean) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = text;
        el.style.color = ok ? '#34d399' : '#fbbf24';
      };
      setItem('rel-turb', `${w.turbidity.toFixed(2)} NTU`, c.turbidityOk);
      setItem('rel-ph', `${w.ph.toFixed(2)} pH`, c.phOk);
      setItem('rel-do', `${w.dissolvedOxygen.toFixed(1)} mg/L`, c.doOk);
      setItem('rel-cl', `${w.chlorine.toFixed(2)} mg/L`, c.chlorineOk);

      const summary = document.getElementById('rel-summary');
      const btn = document.getElementById('btn-release-valve');
      if (summary) {
        summary.innerHTML = c.allSafe
          ? '<strong>ALL 4 PARAMETERS COMPLIANT!</strong> Safe to release into the municipal drinking-water grid for funding bonus.'
          : '<strong>WARNING:</strong> One or more parameters are out of spec. Releasing now will trigger a <strong>-$600 Compliance Penalty</strong> and cost 1 Permit.';
      }
      if (btn) {
        btn.className = `action-btn ${c.allSafe ? 'btn-emerald' : 'btn-danger'}`;
        btn.textContent = c.allSafe
          ? 'RELEASE PURIFIED WATER TO GRID'
          : 'FORCE RELEASE (OUT OF SPEC)';
      }
    }
  }

  private showToast(text: string, tone: 'info' | 'ok' | 'warn' | 'bad'): void {
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.textContent = text;
    this.toastContainer.appendChild(el);
    window.setTimeout(() => {
      el.remove();
    }, 3200);
  }
}
