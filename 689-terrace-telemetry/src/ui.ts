import { CROP_CONFIGS, DAYS_PER_SEASON, SEASONS } from './config';
import {
  getPlannedWaterM3,
  getSelectedTerrace,
  getSustainabilityGrade,
  getTotalPlannedWaterM3,
} from './simulation';
import type { CropType, GameState } from './types';

export interface UIActions {
  onStartGame: () => void;
  onSelectTerrace: (id: number) => void;
  onSetCrop: (terraceId: number, crop: CropType) => void;
  onSetIrrigation: (terraceId: number, rate: number) => void;
  onSetFertilizer: (terraceId: number, kgPerHa: number) => void;
  onInstallDrip: (terraceId: number) => void;
  onTapEmergencyTank: () => void;
  onRunSeason: () => void;
  onToggleSpeed: () => void;
  onNextSeason: () => void;
  onPlayAgain: () => void;
  onToggleMute: () => boolean;
}

export class UIController {
  private actions: UIActions;

  private titleOverlay = document.getElementById('title-overlay')!;
  private titleBest = document.getElementById('title-best')!;
  private btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private uiRoot = document.getElementById('ui-root')!;

  private hudSeasonName = document.getElementById('hud-season-name')!;
  private hudDay = document.getElementById('hud-day')!;
  private hudCanal = document.getElementById('hud-canal')!;
  private hudTank = document.getElementById('hud-tank')!;
  private btnTapTank = document.getElementById('btn-tap-tank') as HTMLButtonElement;
  private hudYield = document.getElementById('hud-yield')!;
  private hudRunoff = document.getElementById('hud-runoff')!;
  private hudScore = document.getElementById('hud-score')!;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;

  private hudForecast = document.getElementById('hud-forecast')!;
  private forecastIcon = document.getElementById('forecast-icon')!;
  private forecastText = document.getElementById('forecast-text')!;

  private tpName = document.getElementById('tp-name')!;
  private tpMeta = document.getElementById('tp-meta')!;
  private btnPrevTerrace = document.getElementById('btn-prev-terrace') as HTMLButtonElement;
  private btnNextTerrace = document.getElementById('btn-next-terrace') as HTMLButtonElement;
  private tpMoistureVal = document.getElementById('tp-moisture-val')!;
  private tpMoistureBar = document.getElementById('tp-moisture-bar')!;
  private tpMoistureOpt = document.getElementById('tp-moisture-opt')!;
  private tpMoistureHint = document.getElementById('tp-moisture-hint')!;
  private tpStatusTag = document.getElementById('tp-status-tag')!;
  private tpNitrogenVal = document.getElementById('tp-nitrogen-val')!;
  private tpNitrogenBar = document.getElementById('tp-nitrogen-bar')!;
  private tpWiltBadge = document.getElementById('tp-wilt-badge')!;

  private cropBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.crop-btn'));
  private tpIrrVal = document.getElementById('tp-irr-val')!;
  private tpIrrSlider = document.getElementById('tp-irr-slider') as HTMLInputElement;
  private tpIrrFormula = document.getElementById('tp-irr-formula')!;
  private tpDripLabel = document.getElementById('tp-drip-label')!;
  private tpDripSub = document.getElementById('tp-drip-sub')!;
  private btnInstallDrip = document.getElementById('btn-install-drip') as HTMLButtonElement;
  private tpFertVal = document.getElementById('tp-fert-val')!;
  private tpFertSlider = document.getElementById('tp-fert-slider') as HTMLInputElement;
  private tpFertHint = document.getElementById('tp-fert-hint')!;
  private tpRunoffRisk = document.getElementById('tp-runoff-risk')!;

  private hudHint = document.getElementById('hud-hint')!;
  private btnRunSeason = document.getElementById('btn-run-season') as HTMLButtonElement;

  private seasonModal = document.getElementById('season-modal')!;
  private smTitle = document.getElementById('sm-title')!;
  private smSub = document.getElementById('sm-sub')!;
  private smYield = document.getElementById('sm-yield')!;
  private smWue = document.getElementById('sm-wue')!;
  private smRunoff = document.getElementById('sm-runoff')!;
  private smGw = document.getElementById('sm-gw')!;
  private smNotes = document.getElementById('sm-notes')!;
  private btnNextSeason = document.getElementById('btn-next-season') as HTMLButtonElement;

  private gameoverModal = document.getElementById('gameover-modal')!;
  private goGrade = document.getElementById('go-grade')!;
  private goScore = document.getElementById('go-score')!;
  private goBest = document.getElementById('go-best')!;
  private goYield = document.getElementById('go-yield')!;
  private goWue = document.getElementById('go-wue')!;
  private goRunoff = document.getElementById('go-runoff')!;
  private goGw = document.getElementById('go-gw')!;
  private goNotes = document.getElementById('go-notes')!;
  private btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;

  private lastStateRef: GameState | null = null;

  constructor(actions: UIActions) {
    this.actions = actions;
    this.bindEvents();
  }

  private bindEvents(): void {
    this.btnStart.addEventListener('click', () => this.actions.onStartGame());
    this.btnTapTank.addEventListener('click', () => this.actions.onTapEmergencyTank());

    this.btnMute.addEventListener('click', () => {
      const muted = this.actions.onToggleMute();
      this.btnMute.textContent = muted ? 'OFF' : 'SFX';
    });

    this.btnPrevTerrace.addEventListener('click', () => {
      if (!this.lastStateRef) return;
      const n = this.lastStateRef.terraces.length;
      const nextId = (this.lastStateRef.selectedTerraceId - 1 + n) % n;
      this.actions.onSelectTerrace(nextId);
    });

    this.btnNextTerrace.addEventListener('click', () => {
      if (!this.lastStateRef) return;
      const n = this.lastStateRef.terraces.length;
      const nextId = (this.lastStateRef.selectedTerraceId + 1) % n;
      this.actions.onSelectTerrace(nextId);
    });

    for (const btn of this.cropBtns) {
      btn.addEventListener('click', () => {
        if (!this.lastStateRef) return;
        const crop = btn.dataset.crop as CropType;
        if (crop) this.actions.onSetCrop(this.lastStateRef.selectedTerraceId, crop);
      });
    }

    this.tpIrrSlider.addEventListener('input', () => {
      if (!this.lastStateRef) return;
      this.actions.onSetIrrigation(this.lastStateRef.selectedTerraceId, Number(this.tpIrrSlider.value));
    });

    this.tpFertSlider.addEventListener('input', () => {
      if (!this.lastStateRef) return;
      this.actions.onSetFertilizer(this.lastStateRef.selectedTerraceId, Number(this.tpFertSlider.value));
    });

    this.btnInstallDrip.addEventListener('click', () => {
      if (!this.lastStateRef) return;
      this.actions.onInstallDrip(this.lastStateRef.selectedTerraceId);
    });

    this.btnRunSeason.addEventListener('click', () => {
      if (!this.lastStateRef) return;
      if (this.lastStateRef.phase === 'planning') {
        this.actions.onRunSeason();
      } else if (this.lastStateRef.phase === 'simulating') {
        this.actions.onToggleSpeed();
      }
    });

    this.btnNextSeason.addEventListener('click', () => this.actions.onNextSeason());
    this.btnPlayAgain.addEventListener('click', () => this.actions.onPlayAgain());

    // Keyboard shortcuts
    window.addEventListener('keydown', (ev) => {
      if (!this.lastStateRef) return;
      if (ev.key === 'm' || ev.key === 'M') {
        const muted = this.actions.onToggleMute();
        this.btnMute.textContent = muted ? 'OFF' : 'SFX';
        return;
      }
      if (this.lastStateRef.screen === 'title') {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          this.actions.onStartGame();
        }
        return;
      }
      if (this.lastStateRef.screen === 'playing') {
        if (ev.key >= '1' && ev.key <= '5') {
          this.actions.onSelectTerrace(Number(ev.key) - 1);
        } else if (ev.key === 'e' || ev.key === 'E') {
          this.actions.onTapEmergencyTank();
        } else if (ev.key === ' ' || ev.key === 'Enter') {
          if (this.lastStateRef.phase === 'planning') {
            ev.preventDefault();
            this.actions.onRunSeason();
          } else if (this.lastStateRef.phase === 'report') {
            ev.preventDefault();
            this.actions.onNextSeason();
          }
        }
      }
    });
  }

  public sync(state: GameState, muted: boolean): void {
    this.lastStateRef = state;
    this.btnMute.textContent = muted ? 'OFF' : 'SFX';

    // Screen visibility
    this.titleOverlay.classList.toggle('hidden', state.screen !== 'title');
    this.uiRoot.classList.toggle('hidden', state.screen === 'title');
    this.seasonModal.classList.toggle(
      'hidden',
      !(state.screen === 'playing' && state.phase === 'report' && state.lastReport)
    );
    this.gameoverModal.classList.toggle('hidden', state.screen !== 'gameover');

    if (state.screen === 'title') {
      if (state.bestScore > 0) {
        this.titleBest.classList.remove('hidden');
        this.titleBest.textContent = `Personal Best: ${state.bestScore}/100 Sustain. · ${state.bestYield.toFixed(1)} t Yield`;
      } else {
        this.titleBest.classList.add('hidden');
      }
      return;
    }

    const season = SEASONS[state.seasonIndex];
    const selected = getSelectedTerrace(state);
    const crop = CROP_CONFIGS[selected.crop];

    // Top HUD
    this.hudSeasonName.textContent = `S${state.seasonIndex + 1}/4 · ${season.name}`;
    this.hudDay.textContent =
      state.phase === 'planning'
        ? 'PLAN'
        : `DAY ${Math.min(DAYS_PER_SEASON, Math.ceil(state.day))}/${DAYS_PER_SEASON}`;

    const plannedTotal = getTotalPlannedWaterM3(state);
    this.hudCanal.textContent = `${Math.round(state.canalWaterM3)} m³`;
    this.hudCanal.className =
      'stat-val ' + (state.canalWaterM3 < 120 ? 'danger' : state.canalWaterM3 < plannedTotal ? 'warn' : 'blue');

    this.hudTank.textContent = `${Math.round(state.emergencyTankM3)} m³`;
    this.btnTapTank.disabled = state.emergencyTankM3 < 100 || state.phase === 'report';

    const anyWiltingSoon = state.terraces.some(
      (t) => t.moisture < CROP_CONFIGS[t.crop].wiltThreshold + 8
    );
    this.btnTapTank.classList.toggle(
      'urgent',
      state.phase === 'simulating' && (state.canalWaterM3 < 60 || state.flashDroughtActive || anyWiltingSoon)
    );

    this.hudYield.textContent = `${state.totalYieldTonnes.toFixed(1)} t`;
    this.hudRunoff.textContent = `${Math.round(state.totalRunoffKg)} kg`;
    this.hudRunoff.className =
      'stat-val ' + (state.totalRunoffKg > 90 ? 'danger' : state.totalRunoffKg > 45 ? 'warn' : '');
    this.hudScore.textContent = `${state.sustainabilityScore}/100`;

    // Forecast / Alert Strip
    if (state.flashDroughtActive) {
      this.hudForecast.classList.add('drought-alert');
      this.forecastIcon.textContent = '⚠️';
      this.forecastText.textContent =
        'FLASH DROUGHT ACTIVE! Evaporation surging—raise m³/ha or tap Backup Tank (+100 m³) before crops wilt!';
    } else {
      this.hudForecast.classList.remove('drought-alert');
      this.forecastIcon.textContent = season.icon;
      this.forecastText.textContent = season.forecastText;
    }

    // Selected Terrace Panel
    this.tpName.textContent = selected.name;
    this.tpMeta.textContent = `${selected.areaHa.toFixed(1)} ha · Sensor #${selected.id + 1}`;

    const moistPct = Math.round(selected.moisture);
    this.tpMoistureVal.textContent = `${moistPct}%`;
    this.tpMoistureBar.style.width = `${Math.max(2, Math.min(100, moistPct))}%`;
    this.tpMoistureOpt.style.left = `${crop.moistureMin}%`;
    this.tpMoistureOpt.style.width = `${crop.moistureMax - crop.moistureMin}%`;
    this.tpMoistureHint.textContent = `Optimal: ${crop.moistureMin}–${crop.moistureMax}% · Wilt < ${crop.wiltThreshold}%`;

    if (selected.moisture < crop.wiltThreshold) {
      this.tpMoistureBar.style.background = '#f25f5c';
      this.tpStatusTag.textContent = 'WILT DANGER';
      this.tpStatusTag.style.color = '#f25f5c';
    } else if (selected.moisture < crop.moistureMin) {
      this.tpMoistureBar.style.background = '#f59e42';
      this.tpStatusTag.textContent = 'DRYING';
      this.tpStatusTag.style.color = '#f59e42';
    } else if (selected.moisture > crop.moistureMax) {
      this.tpMoistureBar.style.background = '#58b8f5';
      this.tpStatusTag.textContent = 'OVER-WATERED';
      this.tpStatusTag.style.color = '#58b8f5';
    } else {
      this.tpMoistureBar.style.background = '#4ad6b8';
      this.tpStatusTag.textContent = 'OPTIMAL';
      this.tpStatusTag.style.color = '#6ad97b';
    }

    const nVal = Math.round(selected.nitrogen);
    this.tpNitrogenVal.textContent = `${nVal} kg/ha`;
    this.tpNitrogenBar.style.width = `${Math.max(4, Math.min(100, nVal))}%`;
    this.tpNitrogenBar.style.background = nVal >= 55 ? '#6ad97b' : nVal >= 35 ? '#f59e42' : '#f25f5c';

    if (selected.wiltPenalty > 0) {
      this.tpWiltBadge.classList.remove('hidden');
      this.tpWiltBadge.textContent = `PERMANENT WILT LOSS: -${Math.round(selected.wiltPenalty * 100)}% Max Yield`;
    } else {
      this.tpWiltBadge.classList.add('hidden');
    }

    // Crop buttons
    for (const btn of this.cropBtns) {
      const c = btn.dataset.crop as CropType;
      btn.classList.toggle('active', selected.crop === c);
      btn.disabled = state.phase !== 'planning';
    }

    // Irrigation slider & area scaling math
    const irrRate = selected.irrigationRateM3PerHa;
    const totalM3 = getPlannedWaterM3(selected);
    this.tpIrrVal.textContent = `${irrRate} m³/ha`;
    if (Number(this.tpIrrSlider.value) !== irrRate) {
      this.tpIrrSlider.value = String(irrRate);
    }
    this.tpIrrFormula.textContent = `${irrRate} m³/ha × ${selected.areaHa.toFixed(1)} ha = ${totalM3} m³`;

    // Drip kit status
    if (selected.hasDrip) {
      this.tpDripLabel.textContent = 'Drip Irrigation (92% eff.)';
      this.tpDripSub.textContent = 'Installed · Cuts waste & runoff by 70%';
      this.btnInstallDrip.textContent = 'Installed';
      this.btnInstallDrip.classList.add('installed');
      this.btnInstallDrip.disabled = true;
    } else {
      this.tpDripLabel.textContent = 'Furrow Irrigation (65% eff.)';
      this.tpDripSub.textContent = 'Upgrade to Drip (92% eff., -70% runoff)';
      this.btnInstallDrip.textContent = `Install (${state.dripKitsAvailable} left)`;
      this.btnInstallDrip.classList.remove('installed');
      this.btnInstallDrip.disabled = state.dripKitsAvailable <= 0;
    }

    // Fertilizer slider
    const fertRate = selected.fertilizerKgPerHa;
    const fertTotal = Math.round(fertRate * selected.areaHa);
    this.tpFertVal.textContent = `${fertRate} kg/ha`;
    if (Number(this.tpFertSlider.value) !== fertRate) {
      this.tpFertSlider.value = String(fertRate);
    }
    this.tpFertSlider.disabled = state.phase !== 'planning';
    const highRunoff =
      fertRate >= 20 && (!selected.hasDrip || season.weather === 'monsoon' || irrRate >= 70);
    this.tpFertHint.firstElementChild!.textContent = `Total: ${fertTotal} kg on ${selected.areaHa.toFixed(1)} ha`;
    this.tpRunoffRisk.textContent =
      fertRate === 0
        ? 'Runoff Risk: None'
        : highRunoff
          ? 'Runoff Risk: HIGH'
          : 'Runoff Risk: Low';
    this.tpRunoffRisk.style.color = highRunoff ? '#f25f5c' : '#6ad97b';

    // Bottom Action Bar
    if (state.phase === 'planning') {
      const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
      this.hudHint.textContent = isCoarse
        ? `Tap any terrace · Planned water: ${plannedTotal} / ${Math.round(state.canalWaterM3)} m³ canal`
        : `Click terraces (1–5) · Planned water: ${plannedTotal} / ${Math.round(state.canalWaterM3)} m³ canal`;
      this.btnRunSeason.textContent = `Run Season ${state.seasonIndex + 1}`;
      this.btnRunSeason.disabled = false;
    } else if (state.phase === 'simulating') {
      this.hudHint.textContent =
        'Live IoT Telemetry · Adjust m³/ha slider or tap Backup Tank anytime!';
      this.btnRunSeason.textContent = state.simSpeed > 1 ? 'Speed: 2×' : 'Speed: 1×';
      this.btnRunSeason.disabled = false;
    }

    // Season Report Modal
    if (state.phase === 'report' && state.lastReport && state.screen === 'playing') {
      const r = state.lastReport;
      this.smTitle.textContent = `Season ${r.seasonIndex + 1} Harvest Complete`;
      this.smSub.textContent = `${r.seasonName} telemetry summary`;
      this.smYield.textContent = `${r.yieldTonnes.toFixed(1)} t`;
      this.smWue.textContent = `${r.wueKgPerM3} kg/m³`;
      this.smRunoff.textContent = `${r.runoffKg} kg`;
      this.smGw.textContent = `${r.groundwaterDrawnM3} m³`;

      const notes: string[] = [];
      if (r.legumeTerracesCount > 0) {
        notes.push(`✓ ${r.legumeTerracesCount} terrace(s) grew Mung Legumes, restoring +32 kg/ha soil nitrogen naturally.`);
      } else {
        notes.push(`• Tip: Rotate Mung Legumes on a depleted terrace next season to fix nitrogen without runoff.`);
      }
      if (r.wiltedTerraceNames.length > 0) {
        notes.push(`⚠ Wilt Damage: ${r.wiltedTerraceNames.join(', ')} suffered permanent -25% yield loss.`);
      } else {
        notes.push(`✓ Zero wilted terraces this season!`);
      }
      if (r.runoffKg > 25) {
        notes.push(`• High fertilizer runoff (${r.runoffKg} kg). Lower m³/ha during rain or install Drip Irrigation.`);
      }
      notes.push(`• +1 Drip Irrigation Kit awarded for Season ${r.seasonIndex + 2}.`);
      this.smNotes.innerHTML = notes.join('<br/>');
      this.btnNextSeason.textContent = `Plan Season ${r.seasonIndex + 2}`;
    }

    // Final 4-Season Game Over Modal
    if (state.screen === 'gameover') {
      const grade = getSustainabilityGrade(state.sustainabilityScore);
      const avgWue =
        state.totalWaterUsedM3 > 1
          ? Math.round((state.totalYieldTonnes * 1000) / state.totalWaterUsedM3)
          : 0;
      const wiltedCount = state.terraces.filter((t) => t.wiltPenalty > 0).length;

      this.goGrade.textContent = grade;
      this.goScore.textContent = String(state.sustainabilityScore);
      this.goBest.textContent = `Personal Best: ${state.bestScore}/100 · ${state.bestYield.toFixed(1)} t`;
      this.goYield.textContent = `${state.totalYieldTonnes.toFixed(1)} t`;
      this.goWue.textContent = `${avgWue} kg/m³`;
      this.goRunoff.textContent = `${Math.round(state.totalRunoffKg)} kg`;
      this.goGw.textContent = `${Math.round(state.totalGroundwaterDrawnM3)} m³`;

      const summaryLines = [
        `• Healthy Terraces Surviving Drought: ${state.terraces.length - wiltedCount} / ${state.terraces.length}`,
        `• Drip Irrigation Coverage: ${state.terraces.filter((t) => t.hasDrip).length} / ${state.terraces.length} terraces`,
        wiltedCount === 0
          ? '✓ Outstanding drought resilience—every terrace avoided permanent wilt loss!'
          : `⚠ ${wiltedCount} terrace(s) suffered permanent wilt loss during dry conditions.`,
      ];
      this.goNotes.innerHTML = summaryLines.join('<br/>');
    }
  }
}
