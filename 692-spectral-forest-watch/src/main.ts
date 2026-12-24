import { loadState, saveState, registerAutoSave } from '@pillowfort/web-kit/platform';
import { StationAudio } from './audio';
import { FlarePuzzle } from './flarePuzzle';
import { buildMission, TOTAL_MISSIONS } from './missions';
import { RadarCanvas } from './radarCanvas';
import type {
  ClassifiableZone,
  GridCell,
  MissionConfig,
  PassYear,
  ReportValues,
  SaveData,
  ScreenState,
  SpectralBand,
} from './types';

const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  highScore: 0,
  completedMissions: [],
};

class SpectralForestWatchGame {
  private audio = new StationAudio();
  private radar: RadarCanvas;
  private flarePuzzle: FlarePuzzle;

  private screen: ScreenState = 'title';
  private paused = false;
  private simTime = 0;
  private lastRafMs = 0;

  private missionIndex = 0;
  private mission: MissionConfig = buildMission(0);
  private activeBand: SpectralBand = 'NDVI';
  private activePass: PassYear = 2;
  private diffOverlay = false;
  private selectedCoord = 'F8';
  private selectedClass: ClassifiableZone | null = null;
  private ndviInputVal = 0.5;
  private hintUsedForCell = false;

  private flareActive = false;
  private flareResolved = false;
  private flareModalOpen = false;

  private reportValues: ReportValues = { logging: 0, drought: 0, regrowth: 0 };
  private score = 0;
  private missionScore = 0;
  private highScore = 0;
  private completedMissions = new Set<string>();
  private lives = 3;

  // DOM Elements
  private titleScreen = document.getElementById('title-screen') as HTMLElement;
  private titleBestScore = document.getElementById('title-best-score') as HTMLElement;
  private hudMissionName = document.getElementById('hud-mission-name') as HTMLElement;
  private hudZones = document.getElementById('hud-zones') as HTMLElement;
  private hudFlareStatus = document.getElementById('hud-flare-status') as HTMLElement;
  private hudScore = document.getElementById('hud-score') as HTMLElement;
  private hudGridScale = document.getElementById('hud-grid-scale') as HTMLElement;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private btnDiffOverlay = document.getElementById('btn-diff-overlay') as HTMLButtonElement;
  private flareAlertBanner = document.getElementById('flare-alert-banner') as HTMLElement;

  private tabScanner = document.getElementById('tab-scanner') as HTMLButtonElement;
  private tabReport = document.getElementById('tab-report') as HTMLButtonElement;
  private reportReadyBadge = document.getElementById('report-ready-badge') as HTMLElement;
  private panelScanner = document.getElementById('panel-scanner') as HTMLElement;
  private panelReport = document.getElementById('panel-report') as HTMLElement;

  private flaggedQueue = document.getElementById('flagged-queue') as HTMLElement;
  private cellCoordEl = document.getElementById('cell-coord') as HTMLElement;
  private valRedEl = document.getElementById('val-red') as HTMLElement;
  private valNirEl = document.getElementById('val-nir') as HTMLElement;
  private formulaDisplay = document.getElementById('formula-display') as HTMLElement;
  private ndviCalcControls = document.getElementById('ndvi-calc-controls') as HTMLElement;
  private ndviSlider = document.getElementById('ndvi-slider') as HTMLInputElement;
  private ndviSliderVal = document.getElementById('ndvi-slider-val') as HTMLElement;
  private cellVerifiedBox = document.getElementById('cell-verified-box') as HTMLElement;
  private verifiedNdviEl = document.getElementById('verified-ndvi') as HTMLElement;
  private verifiedStatusEl = document.getElementById('verified-status') as HTMLElement;
  private scannerFeedback = document.getElementById('scanner-feedback') as HTMLElement;

  private reportCellAreaEl = document.getElementById('report-cell-area') as HTMLElement;
  private repLoggingEl = document.getElementById('rep-logging') as HTMLElement;
  private repDroughtEl = document.getElementById('rep-drought') as HTMLElement;
  private repRegrowthEl = document.getElementById('rep-regrowth') as HTMLElement;
  private reportFeedback = document.getElementById('report-feedback') as HTMLElement;

  private flareModal = document.getElementById('flare-modal') as HTMLElement;
  private missionModal = document.getElementById('mission-modal') as HTMLElement;
  private missionModalTitle = document.getElementById('mission-modal-title') as HTMLElement;
  private missionModalDesc = document.getElementById('mission-modal-desc') as HTMLElement;
  private sumMissionScore = document.getElementById('sum-mission-score') as HTMLElement;
  private sumTotalScore = document.getElementById('sum-total-score') as HTMLElement;
  private sumRank = document.getElementById('sum-rank') as HTMLElement;
  private btnNextMission = document.getElementById('btn-next-mission') as HTMLButtonElement;

  constructor() {
    const radarCanvas = document.getElementById('radar-canvas') as HTMLCanvasElement;
    const radarStage = document.getElementById('radar-stage') as HTMLElement;

    this.radar = new RadarCanvas(radarCanvas, radarStage, (cell) => this.handleCellSelect(cell));
    this.flarePuzzle = new FlarePuzzle(
      () => this.handleFlareSolved(),
      () => this.audio.play('click', { volume: 0.25 })
    );

    this.bindUI();
    this.registerWindowHandle();
    this.hydrateSave();

    // Preload mission imagery & audio
    for (let i = 0; i < TOTAL_MISSIONS; i++) {
      this.radar.preloadImage(buildMission(i).imagePath);
    }
    void this.audio.preload();

    this.loadMission(0, false);

    // Ensure fonts are loaded before crisp canvas redraw
    void document.fonts?.ready.then(() => {
      this.radar.resize();
    });

    this.lastRafMs = performance.now();
    requestAnimationFrame(this.loop);
  }

  private async hydrateSave(): Promise<void> {
    const raw = await loadState<SaveData>('sfw_save_v1', DEFAULT_SAVE);
    if (raw && typeof raw === 'object') {
      this.highScore = Number.isFinite(raw.highScore) ? raw.highScore : 0;
      if (Array.isArray(raw.completedMissions)) {
        raw.completedMissions.forEach((id) => this.completedMissions.add(id));
      }
      this.titleBestScore.textContent = `BEST ANALYST SCORE: ${this.highScore} PTS`;
    }
    registerAutoSave(
      () => ({
        sfw_save_v1: {
          schemaVersion: 1,
          highScore: Math.max(this.highScore, this.score),
          completedMissions: Array.from(this.completedMissions),
        },
      }),
      { intervalMs: 12000 }
    );
  }

  private persistSave(): void {
    this.highScore = Math.max(this.highScore, this.score);
    this.titleBestScore.textContent = `BEST ANALYST SCORE: ${this.highScore} PTS`;
    void saveState<SaveData>('sfw_save_v1', {
      schemaVersion: 1,
      highScore: this.highScore,
      completedMissions: Array.from(this.completedMissions),
    });
  }

  private bindUI(): void {
    const startBtn = document.getElementById('btn-start-mission') as HTMLButtonElement;
    startBtn.addEventListener('click', () => this.startGame());

    this.btnMute.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.btnMute.textContent = muted ? 'AUDIO: OFF' : 'AUDIO: ON';
    });

    // Spectral band buttons
    document.querySelectorAll<HTMLButtonElement>('[data-band]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const band = btn.dataset.band as SpectralBand;
        this.setBand(band);
      });
    });

    // Annual pass buttons
    document.querySelectorAll<HTMLButtonElement>('[data-pass]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pass = Number(btn.dataset.pass) as PassYear;
        this.setPass(pass);
      });
    });

    this.btnDiffOverlay.addEventListener('click', () => {
      this.toggleDiffOverlay();
    });

    document.getElementById('btn-toggle-diff-from-report')?.addEventListener('click', () => {
      this.toggleDiffOverlay();
    });

    // Tabs
    this.tabScanner.addEventListener('click', () => this.switchTab('scanner'));
    this.tabReport.addEventListener('click', () => this.switchTab('report'));

    // NDVI slider + steppers
    this.ndviSlider.addEventListener('input', () => {
      this.ndviInputVal = parseFloat(this.ndviSlider.value);
      this.ndviSliderVal.textContent = this.ndviInputVal.toFixed(2);
    });

    document.getElementById('btn-ndvi-dec')?.addEventListener('click', () => {
      this.adjustNdvi(-0.01);
    });
    document.getElementById('btn-ndvi-inc')?.addEventListener('click', () => {
      this.adjustNdvi(0.01);
    });

    // Classification buttons
    document.querySelectorAll<HTMLButtonElement>('.class-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.play('click');
        this.selectedClass = btn.dataset.class as ClassifiableZone;
        this.refreshClassButtons();
      });
    });

    // Hint & Verify
    document.getElementById('btn-hint')?.addEventListener('click', () => this.showNdviHint());
    document.getElementById('btn-verify-zone')?.addEventListener('click', () => this.verifyCurrentZone());

    // Report steppers
    document.querySelectorAll<HTMLButtonElement>('.report-step').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = btn.dataset.field as keyof ReportValues;
        const dir = Number(btn.dataset.dir);
        const step = this.mission.cellAreaKm2;
        this.reportValues[field] = Math.max(0, Math.min(40, this.reportValues[field] + dir * step));
        this.audio.play('click');
        this.refreshReportUI();
      });
    });

    document.getElementById('btn-submit-report')?.addEventListener('click', () => this.submitReport());

    // Solar flare open button
    document.getElementById('btn-open-flare')?.addEventListener('click', () => {
      this.openFlareModal();
    });

    // Next mission button
    this.btnNextMission.addEventListener('click', () => {
      this.audio.play('click');
      this.missionModal.classList.add('hidden');
      if (this.missionIndex + 1 < TOTAL_MISSIONS) {
        this.loadMission(this.missionIndex + 1, true);
      } else {
        // Restart campaign cleanly from Mission 1
        this.score = 0;
        this.loadMission(0, true);
      }
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (this.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.startGame();
        return;
      }
      if (this.screen !== 'playing' || this.flareModalOpen) return;
      if (e.key === '1') this.setBand('RGB');
      else if (e.key === '2') this.setBand('RED');
      else if (e.key === '3') this.setBand('NIR');
      else if (e.key === '4') this.setBand('NDVI');
      else if (e.key === 'y' || e.key === 'Y') this.setPass(this.activePass === 1 ? 2 : 1);
      else if (e.key === 'd' || e.key === 'D') this.toggleDiffOverlay();
      else if (e.key === 'm' || e.key === 'M') {
        const muted = this.audio.toggleMute();
        this.btnMute.textContent = muted ? 'AUDIO: OFF' : 'AUDIO: ON';
      }
    });
  }

  private startGame(): void {
    this.audio.unlockAndStartBgm();
    this.audio.play('filter');
    this.screen = 'playing';
    this.titleScreen.classList.add('hidden');
    document.getElementById('app-shell')?.classList.remove('hidden');
    this.radar.resize();
  }

  private loadMission(index: number, resetFeedback: boolean): void {
    this.missionIndex = index;
    this.mission = buildMission(index);
    this.missionScore = 0;
    this.activeBand = 'NDVI';
    this.activePass = 2;
    this.diffOverlay = false;
    this.flareActive = false;
    this.flareResolved = false;
    this.flareModalOpen = false;
    this.flareAlertBanner.classList.add('hidden');
    this.flareModal.classList.add('hidden');
    this.reportValues = { logging: 0, drought: 0, regrowth: 0 };

    const firstFlagged = this.mission.cells.find((c) => c.flagged);
    this.selectedCoord = firstFlagged ? firstFlagged.coord : 'E5';
    this.selectedClass = null;
    this.ndviInputVal = 0.5;
    this.ndviSlider.value = '0.50';
    this.ndviSliderVal.textContent = '0.50';
    this.hintUsedForCell = false;

    this.hudMissionName.textContent = `MISSION ${index + 1}/${TOTAL_MISSIONS}: ${this.mission.name.toUpperCase()}`;
    this.hudGridScale.innerHTML = `CELL = ${this.mission.cellAreaKm2} km&sup2;`;
    this.reportCellAreaEl.innerHTML = `${this.mission.cellAreaKm2} km&sup2;/cell`;

    this.switchTab('scanner');
    this.syncBandAndPassButtons();
    this.refreshQueue();
    this.refreshInspector();
    this.refreshReportUI();
    this.refreshTopHud();

    if (resetFeedback) {
      this.setFeedback(
        this.scannerFeedback,
        `Mission ${index + 1} (${this.mission.regionSubtitle}) loaded. Inspect each pulsing flagged zone in Year 2.`,
        'neutral'
      );
    }
  }

  private setBand(band: SpectralBand): void {
    if (this.activeBand === band) return;
    this.activeBand = band;
    this.audio.play('filter');
    this.syncBandAndPassButtons();
  }

  private setPass(pass: PassYear): void {
    if (this.activePass === pass) return;
    this.activePass = pass;
    this.audio.play('click');
    this.syncBandAndPassButtons();
    this.refreshInspector();
  }

  private toggleDiffOverlay(): void {
    this.diffOverlay = !this.diffOverlay;
    this.audio.play('click');
    this.btnDiffOverlay.classList.toggle('active-diff', this.diffOverlay);
  }

  private syncBandAndPassButtons(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-band]').forEach((btn) => {
      const b = btn.dataset.band as SpectralBand;
      btn.classList.remove('active', 'active-ndvi');
      if (b === this.activeBand) {
        btn.classList.add(b === 'NDVI' ? 'active-ndvi' : 'active');
      }
    });
    document.querySelectorAll<HTMLButtonElement>('[data-pass]').forEach((btn) => {
      const p = Number(btn.dataset.pass) as PassYear;
      btn.classList.toggle('active', p === this.activePass);
    });
    this.btnDiffOverlay.classList.toggle('active-diff', this.diffOverlay);
  }

  private switchTab(tab: 'scanner' | 'report'): void {
    const isScanner = tab === 'scanner';
    this.tabScanner.classList.toggle('active', isScanner);
    this.tabReport.classList.toggle('active', !isScanner);
    this.panelScanner.classList.toggle('hidden', !isScanner);
    this.panelReport.classList.toggle('hidden', isScanner);
  }

  private handleCellSelect(cell: GridCell): void {
    if (this.flareActive) {
      this.openFlareModal();
      return;
    }
    this.selectedCoord = cell.coord;
    this.selectedClass = null;
    this.hintUsedForCell = false;
    this.ndviInputVal = 0.5;
    this.ndviSlider.value = '0.50';
    this.ndviSliderVal.textContent = '0.50';
    this.audio.play('scan');
    this.refreshQueue();
    this.refreshInspector();
  }

  private adjustNdvi(delta: number): void {
    this.ndviInputVal = Math.max(-0.2, Math.min(1.0, Math.round((this.ndviInputVal + delta) * 100) / 100));
    this.ndviSlider.value = this.ndviInputVal.toFixed(2);
    this.ndviSliderVal.textContent = this.ndviInputVal.toFixed(2);
    this.audio.play('click', { volume: 0.35 });
  }

  private refreshClassButtons(): void {
    document.querySelectorAll<HTMLButtonElement>('.class-btn').forEach((btn) => {
      btn.classList.remove('selected-healthy', 'selected-drought', 'selected-logging');
      const cls = btn.dataset.class as ClassifiableZone;
      if (cls === this.selectedClass) {
        btn.classList.add(`selected-${cls}`);
      }
    });
  }

  private refreshQueue(): void {
    const flagged = this.mission.cells.filter((c) => c.flagged);
    this.flaggedQueue.innerHTML = '';
    for (const cell of flagged) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `queue-chip${cell.verified ? ' done' : ''}${cell.coord === this.selectedCoord ? ' active' : ''}`;
      chip.textContent = cell.verified ? `${cell.coord} ✓` : cell.coord;
      chip.addEventListener('click', () => {
        if (this.activePass !== 2) this.setPass(2);
        this.handleCellSelect(cell);
      });
      this.flaggedQueue.appendChild(chip);
    }
  }

  private refreshInspector(): void {
    const cell = this.mission.cells.find((c) => c.coord === this.selectedCoord);
    if (!cell) return;

    const sample = this.activePass === 1 ? cell.pass1 : cell.pass2;
    this.cellCoordEl.textContent = `${cell.coord} · Yr ${this.activePass}`;
    this.valRedEl.textContent = sample.red.toFixed(2);
    this.valNirEl.textContent = sample.nir.toFixed(2);

    const diff = (sample.nir - sample.red).toFixed(2);
    const sum = (sample.nir + sample.red).toFixed(2);
    this.formulaDisplay.innerHTML = this.hintUsedForCell
      ? `NDVI = (${sample.nir.toFixed(2)} &minus; ${sample.red.toFixed(2)}) / (${sample.nir.toFixed(2)} + ${sample.red.toFixed(2)})<br />= <strong>${diff} / ${sum}</strong>`
      : `NDVI = (NIR &minus; Red) / (NIR + Red)<br />= (${sample.nir.toFixed(2)} &minus; ${sample.red.toFixed(2)}) / (${sample.nir.toFixed(2)} + ${sample.red.toFixed(2)})`;

    const needsCalc = cell.flagged && !cell.verified && this.activePass === 2;
    this.ndviCalcControls.classList.toggle('hidden', !needsCalc);
    this.cellVerifiedBox.classList.toggle('hidden', needsCalc);
    this.refreshClassButtons();

    if (!needsCalc) {
      this.verifiedNdviEl.textContent = sample.ndvi.toFixed(2);
      const labelMap = {
        healthy: 'Healthy Canopy / Regrowth',
        drought: 'Drought Stress',
        logging: 'Illegal Logging / Cleared',
        water: 'River / Coastal Water',
      };
      this.verifiedStatusEl.textContent = cell.flagged && cell.verified
        ? `Verified: ${labelMap[sample.zoneClass]}`
        : `Status: ${labelMap[sample.zoneClass]}${cell.flagged && this.activePass === 1 ? ' (Switch to Yr 2 to verify)' : ''}`;
    }
  }

  private showNdviHint(): void {
    this.hintUsedForCell = true;
    this.audio.play('click');
    this.refreshInspector();
    const cell = this.mission.cells.find((c) => c.coord === this.selectedCoord);
    if (cell) {
      const s = cell.pass2;
      const diff = (s.nir - s.red).toFixed(2);
      const sum = (s.nir + s.red).toFixed(2);
      this.setFeedback(
        this.scannerFeedback,
        `Hint: Divide ${diff} by ${sum}, then match the NDVI threshold below.`,
        'neutral'
      );
    }
  }

  private verifyCurrentZone(): void {
    const cell = this.mission.cells.find((c) => c.coord === this.selectedCoord);
    if (!cell || !cell.flagged || cell.verified) return;

    if (!this.selectedClass) {
      this.audio.play('error');
      this.setFeedback(this.scannerFeedback, 'Select a canopy classification before verifying.', 'err');
      return;
    }

    const actualNdvi = cell.pass2.ndvi;
    const ndviOk = Math.abs(this.ndviInputVal - actualNdvi) <= 0.04;
    const classOk = this.selectedClass === cell.pass2.zoneClass;

    if (!ndviOk) {
      this.audio.play('error');
      this.setFeedback(
        this.scannerFeedback,
        `NDVI mismatch (${this.ndviInputVal.toFixed(2)}). Check (${cell.pass2.nir.toFixed(2)} − ${cell.pass2.red.toFixed(2)}) / (${cell.pass2.nir.toFixed(2)} + ${cell.pass2.red.toFixed(2)}) or tap Hint.`,
        'err'
      );
      return;
    }

    if (!classOk) {
      this.audio.play('error');
      this.setFeedback(
        this.scannerFeedback,
        `NDVI ${actualNdvi.toFixed(2)} is accurate, but the classification threshold doesn't match. Check the ranges!`,
        'err'
      );
      return;
    }

    // Verified!
    cell.verified = true;
    const pts = this.hintUsedForCell ? 100 : 150;
    this.score += pts;
    this.missionScore += pts;
    this.audio.play('correct');

    const verifiedCount = this.mission.cells.filter((c) => c.flagged && c.verified).length;
    const flaggedTotal = this.mission.cells.filter((c) => c.flagged).length;

    this.setFeedback(
      this.scannerFeedback,
      `Zone ${cell.coord} verified! NDVI = ${actualNdvi.toFixed(2)} (+${pts} pts).`,
      'ok'
    );

    this.refreshQueue();
    this.refreshInspector();
    this.refreshTopHud();
    this.persistSave();

    // Trigger solar flare interference at the mission's scheduled beat
    if (!this.flareResolved && verifiedCount >= this.mission.flareTriggerAfterVerified) {
      this.triggerSolarFlare();
      return;
    }

    // Auto-select next unverified zone or prompt Area Report
    const nextCell = this.mission.cells.find((c) => c.flagged && !c.verified);
    if (nextCell) {
      this.selectedCoord = nextCell.coord;
      this.selectedClass = null;
      this.hintUsedForCell = false;
      this.refreshQueue();
      this.refreshInspector();
    } else if (verifiedCount === flaggedTotal) {
      this.reportReadyBadge.classList.remove('hidden');
      this.setFeedback(
        this.scannerFeedback,
        'All flagged zones verified! Switch to the Area Report tab to quantify annual km² canopy changes.',
        'ok'
      );
    }
  }

  private triggerSolarFlare(): void {
    this.flareActive = true;
    this.flarePuzzle.configure(this.mission.flareTarget);
    this.flareAlertBanner.classList.remove('hidden');
    this.audio.play('flare');
    this.refreshTopHud();
  }

  private openFlareModal(): void {
    if (!this.flareActive) return;
    this.flareModalOpen = true;
    this.flareModal.classList.remove('hidden');
    this.audio.play('click');
  }

  private handleFlareSolved(): void {
    this.flareActive = false;
    this.flareResolved = true;
    this.flareModalOpen = false;
    this.flareAlertBanner.classList.add('hidden');
    this.flareModal.classList.add('hidden');
    this.score += 200;
    this.missionScore += 200;
    this.audio.play('signal_lock');
    this.refreshTopHud();
    this.persistSave();

    this.setFeedback(
      this.scannerFeedback,
      'Solar flare interference cleared! Satellite feed restored (+200 pts).',
      'ok'
    );

    const nextCell = this.mission.cells.find((c) => c.flagged && !c.verified);
    if (nextCell) {
      this.selectedCoord = nextCell.coord;
      this.selectedClass = null;
      this.refreshQueue();
      this.refreshInspector();
    }
  }

  private refreshReportUI(): void {
    this.repLoggingEl.innerHTML = `${this.reportValues.logging} km&sup2;`;
    this.repDroughtEl.innerHTML = `${this.reportValues.drought} km&sup2;`;
    this.repRegrowthEl.innerHTML = `${this.reportValues.regrowth} km&sup2;`;
  }

  private submitReport(): void {
    const flagged = this.mission.cells.filter((c) => c.flagged);
    const verifiedCount = flagged.filter((c) => c.verified).length;
    if (verifiedCount < flagged.length) {
      this.audio.play('error');
      this.setFeedback(
        this.reportFeedback,
        `Verify all ${flagged.length} flagged zones in NDVI Scanner first (${verifiedCount}/${flagged.length} done).`,
        'err'
      );
      return;
    }

    if (this.flareActive) {
      this.openFlareModal();
      return;
    }

    const exp = this.mission.expectedChangesKm2;
    const wrongFields: string[] = [];
    if (this.reportValues.logging !== exp.logging) wrongFields.push('Illegal Logging');
    if (this.reportValues.drought !== exp.drought) wrongFields.push('Drought Stress');
    if (this.reportValues.regrowth !== exp.regrowth) wrongFields.push('Regrowth');

    if (wrongFields.length > 0) {
      this.audio.play('error');
      const hintSuffix = !this.diffOverlay ? ' Tip: Tap "Highlight Δ" to spot changed cells!' : '';
      this.setFeedback(
        this.reportFeedback,
        `Recheck ${wrongFields.join(', ')} (remember: each cell = ${this.mission.cellAreaKm2} km²).${hintSuffix}`,
        'err'
      );
      return;
    }

    // Report accepted!
    const reportBonus = 250;
    this.score += reportBonus;
    this.missionScore += reportBonus;
    this.completedMissions.add(this.mission.id);
    this.persistSave();
    this.audio.play('mission_complete');
    this.refreshTopHud();

    const isLast = this.missionIndex + 1 >= TOTAL_MISSIONS;
    this.missionModalTitle.textContent = isLast
      ? 'Orbital Campaign Complete!'
      : `Mission ${this.missionIndex + 1} Complete`;
    this.missionModalDesc.textContent = isLast
      ? `All ${TOTAL_MISSIONS} regional forest & mangrove conservation reports transmitted. Outstanding remote-sensing analysis!`
      : `${this.mission.name} conservation report verified (${exp.logging} km² logging, ${exp.drought} km² drought, ${exp.regrowth} km² regrowth). Ready for next orbital pass.`;

    this.sumMissionScore.textContent = `+${this.missionScore}`;
    this.sumTotalScore.textContent = String(this.score);
    this.sumRank.textContent = this.missionScore >= 750 ? 'S' : this.missionScore >= 550 ? 'A' : 'B';
    this.btnNextMission.textContent = isLast ? 'Start New Orbital Patrol' : 'Next Orbital Pass';
    this.missionModal.classList.remove('hidden');
  }

  private refreshTopHud(): void {
    const flagged = this.mission.cells.filter((c) => c.flagged);
    const verified = flagged.filter((c) => c.verified).length;
    this.hudZones.textContent = `${verified}/${flagged.length}`;
    this.hudScore.textContent = String(this.score);
    this.hudFlareStatus.textContent = this.flareActive
      ? 'ALERT!'
      : this.flareResolved
        ? 'LOCKED'
        : 'CLEAR';
    this.hudFlareStatus.style.color = this.flareActive
      ? '#ef4444'
      : this.flareResolved
        ? '#34d399'
        : '#f59e0b';
    this.reportReadyBadge.classList.toggle('hidden', verified < flagged.length);
  }

  private setFeedback(el: HTMLElement, text: string, kind: 'neutral' | 'ok' | 'err'): void {
    el.textContent = text;
    el.classList.remove('ok', 'err');
    if (kind === 'ok') el.classList.add('ok');
    else if (kind === 'err') el.classList.add('err');
  }

  private step(dt: number): void {
    if (this.paused) return;
    this.simTime += dt;

    this.radar.render({
      mission: this.mission,
      band: this.activeBand,
      pass: this.activePass,
      diffOverlay: this.diffOverlay,
      selectedCoord: this.selectedCoord,
      flareActive: this.flareActive,
      time: this.simTime,
    });

    if (this.flareModalOpen) {
      this.flarePuzzle.updateAndRender(dt, this.simTime);
    }
  }

  private loop = (nowMs: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastRafMs) / 1000));
    this.lastRafMs = nowMs;
    this.step(dt);
    requestAnimationFrame(this.loop);
  };

  private registerWindowHandle(): void {
    const self = this;
    window.game = {
      get state() {
        const flagged = self.mission.cells.filter((c) => c.flagged);
        const sel = self.mission.cells.find((c) => c.coord === self.selectedCoord);
        return {
          screen: self.screen,
          score: self.score,
          lives: self.lives,
          missionIndex: self.missionIndex,
          missionName: self.mission.name,
          activeBand: self.activeBand,
          activePass: self.activePass,
          diffOverlay: self.diffOverlay,
          selectedCoord: self.selectedCoord,
          verifiedCount: flagged.filter((c) => c.verified).length,
          flaggedTotal: flagged.length,
          flareActive: self.flareActive,
          flareModalOpen: self.flareModalOpen,
          flareLockPct: self.flarePuzzle.getLockPct(),
          player: { x: sel ? sel.col : 0, y: sel ? sel.row : 0 },
        };
      },
      sim(seconds: number) {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          self.step(dt);
        }
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
      },
      setBand(band: SpectralBand) {
        self.setBand(band);
      },
      setPass(pass: PassYear) {
        self.setPass(pass);
      },
      selectCoord(coord: string) {
        const cell = self.mission.cells.find((c) => c.coord === coord);
        if (cell) self.handleCellSelect(cell);
      },
      triggerFlareNow() {
        self.triggerSolarFlare();
        self.openFlareModal();
      },
      solveFlareNow() {
        self.flarePuzzle.solveImmediately();
      },
    };
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new SpectralForestWatchGame();
});
