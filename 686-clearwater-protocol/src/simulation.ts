import { loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';
import {
  computeDoseAccuracy,
  evaluateCompliance,
  generateWaveConfig,
  round2,
  SAFE_LIMITS,
} from './chemistry';
import { bus } from './events';
import type {
  PlantSnapshot,
  SaveData,
  ScreenMode,
  StageId,
  WaterParams,
  WaveConfig,
} from './types';

const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  bestFunding: 0,
  bestTreatedKL: 0,
  bestWave: 1,
};

export class PlantSimulation {
  private screen: ScreenMode = 'title';
  private paused = false;
  private wave: WaveConfig = generateWaveConfig(1);
  private water: WaterParams = { ...this.wave.initialWater };

  private funding = 0;
  private waterTreatedKL = 0;
  private streak = 0;
  private bestStreak = 0;
  private permits = 3;
  private readonly maxPermits = 3;

  private basinFill = 22; // 0..100
  private bufferFill = 0; // 0..100
  private diversionOpen = false;
  private drainingBuffer = false;

  private filterFouling = 14; // 0..100
  private backwashing = false;
  private backwashTimer = 0;
  private readonly backwashDuration = 2.2;

  private aerationOn = false;
  private selectedStage: StageId | null = null;
  private gameOverReason = '';

  private bestFunding = 0;
  private bestTreatedKL = 0;
  private bestWave = 1;
  private overflowWarned = false;
  private foulingWarned = false;
  private unregisterAutoSave: (() => void) | null = null;

  constructor() {
    this.hydrateSave();
  }

  private async hydrateSave(): Promise<void> {
    const raw = await loadState<SaveData>('clearwater_bests', DEFAULT_SAVE);
    if (raw && typeof raw === 'object') {
      this.bestFunding = Number.isFinite(raw.bestFunding) ? raw.bestFunding : 0;
      this.bestTreatedKL = Number.isFinite(raw.bestTreatedKL) ? raw.bestTreatedKL : 0;
      this.bestWave = Number.isFinite(raw.bestWave) ? raw.bestWave : 1;
      this.emitState();
    }
    this.unregisterAutoSave = registerAutoSave(
      () => ({
        clearwater_bests: {
          schemaVersion: 1,
          bestFunding: Math.max(this.bestFunding, this.funding),
          bestTreatedKL: Math.max(this.bestTreatedKL, this.waterTreatedKL),
          bestWave: Math.max(this.bestWave, this.wave.waveNumber),
        },
      }),
      { intervalMs: 12000 }
    );
  }

  private persistBests(): void {
    this.bestFunding = Math.max(this.bestFunding, this.funding);
    this.bestTreatedKL = Math.max(this.bestTreatedKL, this.waterTreatedKL);
    this.bestWave = Math.max(this.bestWave, this.wave.waveNumber);
    void saveState<SaveData>('clearwater_bests', {
      schemaVersion: 1,
      bestFunding: this.bestFunding,
      bestTreatedKL: this.bestTreatedKL,
      bestWave: this.bestWave,
    });
  }

  startNewShift(): void {
    this.screen = 'playing';
    this.paused = false;
    this.funding = 0;
    this.waterTreatedKL = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.permits = this.maxPermits;
    this.bufferFill = 0;
    this.diversionOpen = false;
    this.drainingBuffer = false;
    this.filterFouling = 12;
    this.backwashing = false;
    this.backwashTimer = 0;
    this.aerationOn = false;
    this.selectedStage = null;
    this.gameOverReason = '';
    this.loadWave(1);
    bus.emit('sfx', 'ui_click');
    this.emitState();
  }

  private loadWave(waveNumber: number): void {
    this.wave = generateWaveConfig(waveNumber);
    this.water = { ...this.wave.initialWater };
    this.basinFill = 24;
    this.overflowWarned = false;
    this.foulingWarned = false;
    this.diversionOpen = false;
    this.drainingBuffer = false;
    if (this.wave.isSurge) {
      bus.emit('sfx', 'alert_chime');
      bus.emit('toast', {
        text: `STORM SURGE: ${this.wave.name}! Open Buffer Diversion!`,
        tone: 'warn',
      });
    } else if (waveNumber > 1) {
      bus.emit('toast', {
        text: `Wave ${waveNumber}: ${this.wave.name}`,
        tone: 'info',
      });
    }
  }

  setPaused(paused: boolean): void {
    if (this.screen !== 'playing') return;
    this.paused = paused;
    bus.emit('sfx', 'ui_click');
    this.emitState();
  }

  togglePaused(): void {
    this.setPaused(!this.paused);
  }

  selectStage(stage: StageId | null): void {
    if (this.screen !== 'playing' && stage !== null) return;
    this.selectedStage = stage;
    bus.emit('stage:selected', stage);
    if (stage !== null) {
      bus.emit('sfx', 'ui_click');
    }
    this.emitState();
  }

  toggleDiversion(): void {
    if (this.screen !== 'playing') return;
    this.diversionOpen = !this.diversionOpen;
    if (this.diversionOpen) {
      this.drainingBuffer = false;
    }
    bus.emit('sfx', 'valve_toggle');
    bus.emit('toast', {
      text: this.diversionOpen
        ? 'Surge Diversion OPEN — routing excess to Buffer Tank'
        : 'Surge Diversion CLOSED — direct intake flow',
      tone: 'info',
    });
    this.emitState();
  }

  toggleDrainBuffer(): void {
    if (this.screen !== 'playing') return;
    if (this.bufferFill <= 1) return;
    this.drainingBuffer = !this.drainingBuffer;
    if (this.drainingBuffer) {
      this.diversionOpen = false;
    }
    bus.emit('sfx', 'valve_toggle');
    this.emitState();
  }

  applyCoagulationDose(volumeL: number): void {
    if (this.screen !== 'playing') return;
    const coag = this.wave.coag;
    const safeVol = Math.max(0, round2(volumeL));
    const accuracy = computeDoseAccuracy(safeVol, coag.exactVolumeL);
    coag.dosed = true;
    coag.lastAccuracy = accuracy;
    coag.lastDoseL = safeVol;

    const relDiff = (safeVol - coag.exactVolumeL) / coag.exactVolumeL;
    let reductionFactor = 0.35;
    let tone: 'ok' | 'warn' | 'bad' = 'warn';
    let msg = '';

    if (Math.abs(relDiff) <= 0.06) {
      reductionFactor = 0.89;
      tone = 'ok';
      msg = `Optimal Alum dose (${safeVol} L)! Flocculation settling turbidity.`;
    } else if (Math.abs(relDiff) <= 0.18) {
      reductionFactor = 0.72;
      tone = 'info' as 'ok';
      msg = `Close Alum dose (${safeVol} L, exact ${coag.exactVolumeL} L). Partial settling.`;
    } else if (relDiff > 0.18) {
      reductionFactor = 0.58;
      this.water.ph = round2(Math.max(3.5, this.water.ph - 0.45));
      tone = 'warn';
      msg = `Over-dosed Alum (${safeVol} L > ${coag.exactVolumeL} L)! Mild pH drop.`;
    } else {
      reductionFactor = 0.32;
      tone = 'warn';
      msg = `Under-dosed Alum (${safeVol} L < ${coag.exactVolumeL} L). Re-calculate M₁V₁ = M₂V₂!`;
    }

    const baseTurb = Math.max(this.water.turbidity, this.wave.initialWater.turbidity * 0.5);
    const nextTurb = Math.max(0.65, round2(baseTurb * (1 - reductionFactor)));
    this.water.turbidity = Math.min(this.water.turbidity, nextTurb);

    bus.emit('sfx', 'dose_apply');
    bus.emit('vfx:dose', 'coagulation', 0x38bdf8);
    bus.emit('toast', { text: msg, tone });
    this.emitState();
  }

  startBackwash(): void {
    if (this.screen !== 'playing' || this.backwashing) return;
    this.backwashing = true;
    this.backwashTimer = 0;
    this.foulingWarned = false;
    bus.emit('sfx', 'backwash');
    bus.emit('vfx:backwash');
    bus.emit('toast', { text: 'Hollow-Fiber Backwash cycle initiated...', tone: 'info' });
    this.emitState();
  }

  addTitrationDrops(drops: number): void {
    if (this.screen !== 'playing') return;
    const phTask = this.wave.ph;
    phTask.currentDrops = Math.min(18, phTask.currentDrops + drops);
    bus.emit('sfx', 'drop_pipette');

    if (Math.abs(phTask.currentDrops - phTask.targetDrops) <= 1) {
      if (!phTask.titrationDone) {
        phTask.titrationDone = true;
        bus.emit('toast', {
          text: `Endpoint reached at ${phTask.currentDrops} drops! Sample M₂ = ${phTask.sampleMolarity} M revealed.`,
          tone: 'ok',
        });
      }
    } else if (phTask.currentDrops > phTask.targetDrops + 1) {
      bus.emit('toast', {
        text: 'Titration overshot endpoint! Reset sample flask to retry.',
        tone: 'warn',
      });
    }
    this.emitState();
  }

  resetTitration(): void {
    if (this.screen !== 'playing') return;
    this.wave.ph.currentDrops = 0;
    bus.emit('sfx', 'ui_click');
    this.emitState();
  }

  applyPhDose(volumeL: number): void {
    if (this.screen !== 'playing') return;
    const phTask = this.wave.ph;
    const safeVol = Math.max(0, round2(volumeL));
    const accuracy = computeDoseAccuracy(safeVol, phTask.exactVolumeL);
    phTask.dosed = true;
    phTask.lastAccuracy = accuracy;

    // Calculate physical pH shift proportional to ratio applied/exact from initial pH toward 7.2
    const ratio = safeVol / phTask.exactVolumeL;
    const startPh = this.wave.initialWater.ph;
    const targetPh = 7.2;
    const newPh = round2(Math.min(13.2, Math.max(1.8, startPh + (targetPh - startPh) * ratio)));
    this.water.ph = newPh;

    const ok = newPh >= SAFE_LIMITS.PH_MIN && newPh <= SAFE_LIMITS.PH_MAX;
    bus.emit('sfx', 'dose_apply');
    bus.emit('vfx:dose', 'ph', ok ? 0x10b981 : 0xf59e0b);
    bus.emit('toast', {
      text: ok
        ? `Basin neutralized to pH ${newPh.toFixed(2)} (SAFE)!`
        : `pH shifted to ${newPh.toFixed(2)} — outside 6.5–8.5. Adjust V₁!`,
      tone: ok ? 'ok' : 'warn',
    });
    this.emitState();
  }

  toggleAeration(): void {
    if (this.screen !== 'playing') return;
    this.aerationOn = !this.aerationOn;
    bus.emit('sfx', 'valve_toggle');
    this.emitState();
  }

  applyChlorineDose(volumeL: number): void {
    if (this.screen !== 'playing') return;
    const chlor = this.wave.chlor;
    const safeVol = Math.max(0, round2(volumeL));
    const accuracy = computeDoseAccuracy(safeVol, chlor.exactVolumeL);
    chlor.dosed = true;
    chlor.lastAccuracy = accuracy;

    // Exact dilution: C2 = (C1 * V1) / V2
    const residual = round2((chlor.stockConcMgL * safeVol) / chlor.basinVolumeL);
    this.water.chlorine = Math.min(6.0, Math.max(0, residual));

    const ok =
      this.water.chlorine >= SAFE_LIMITS.CL_MIN &&
      this.water.chlorine <= SAFE_LIMITS.CL_MAX;

    bus.emit('sfx', 'dose_apply');
    bus.emit('vfx:dose', 'chlorination', ok ? 0x38bdf8 : 0xef4444);
    bus.emit('toast', {
      text: ok
        ? `Chlorine residual at ${this.water.chlorine.toFixed(2)} mg/L (SAFE)!`
        : `Chlorine at ${this.water.chlorine.toFixed(2)} mg/L — target 0.5–2.0 mg/L!`,
      tone: ok ? 'ok' : 'warn',
    });
    this.emitState();
  }

  releaseToGrid(): void {
    if (this.screen !== 'playing') return;
    const comp = evaluateCompliance(this.water);

    if (comp.allSafe) {
      this.streak += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      const accuracyAvg =
        (this.wave.coag.lastAccuracy +
          this.wave.ph.lastAccuracy +
          this.wave.chlor.lastAccuracy) /
        3;
      const baseReward = 1200 + this.wave.waveNumber * 250;
      const accuracyBonus = Math.round(accuracyAvg * 450);
      const streakMult = 1 + Math.min(1.5, (this.streak - 1) * 0.15);
      const totalReward = Math.round((baseReward + accuracyBonus) * streakMult);

      this.funding += totalReward;
      this.waterTreatedKL += this.wave.volumeKL;
      this.persistBests();

      bus.emit('sfx', 'release_success');
      bus.emit('vfx:release', true);
      bus.emit('toast', {
        text: `RELEASE APPROVED! +$${totalReward.toLocaleString()} (+${this.wave.volumeKL} kL)`,
        tone: 'ok',
      });

      this.selectedStage = null;
      bus.emit('stage:selected', null);
      this.loadWave(this.wave.waveNumber + 1);
      this.emitState();
    } else {
      this.streak = 0;
      this.funding = Math.max(0, this.funding - 600);
      this.permits = Math.max(0, this.permits - 1);
      bus.emit('sfx', 'compliance_fail');
      bus.emit('vfx:release', false);

      const failures: string[] = [];
      if (!comp.turbidityOk) failures.push('Turbidity');
      if (!comp.phOk) failures.push('pH');
      if (!comp.doOk) failures.push('DO');
      if (!comp.chlorineOk) failures.push('Cl₂');

      bus.emit('toast', {
        text: `COMPLIANCE VIOLATION (${failures.join(', ')})! -$600 & -1 Permit`,
        tone: 'bad',
      });

      if (this.permits <= 0) {
        this.triggerGameOver(
          `Compliance permits exhausted after releasing out-of-spec water (${failures.join(', ')}).`
        );
      } else {
        this.emitState();
      }
    }
  }

  private triggerGameOver(reason: string): void {
    this.screen = 'gameover';
    this.gameOverReason = reason;
    this.selectedStage = null;
    this.persistBests();
    bus.emit('stage:selected', null);
    this.emitState();
  }

  step(rawDt: number): void {
    if (this.screen !== 'playing' || this.paused) return;
    // Gently slow real-time flow while the engineer is focused in a Lab Panel
    const timeScale = this.selectedStage !== null ? 0.35 : 1.0;
    const dt = Math.min(0.25, Math.max(0, rawDt)) * timeScale;
    if (dt <= 0) return;

    // 1. Inflow & Buffer Diversion
    const inflow = this.wave.inflowRate * dt;
    if (this.diversionOpen && this.bufferFill < 100) {
      const diverted = inflow * 0.78;
      this.bufferFill = Math.min(100, this.bufferFill + diverted * 1.15);
      this.basinFill = Math.min(100, this.basinFill + (inflow - diverted));
    } else {
      this.basinFill = Math.min(100, this.basinFill + inflow);
    }

    if (this.drainingBuffer && this.bufferFill > 0) {
      const drained = Math.min(this.bufferFill, 6.0 * dt);
      this.bufferFill = Math.max(0, this.bufferFill - drained);
      this.basinFill = Math.min(96, this.basinFill + drained * 0.35);
      if (this.bufferFill <= 0.1) {
        this.drainingBuffer = false;
      }
    }

    // Overflow warning & penalty
    if (this.basinFill >= 82 && !this.overflowWarned) {
      this.overflowWarned = true;
      bus.emit('sfx', 'alert_chime');
      bus.emit('toast', {
        text: 'BASIN LEVEL CRITICAL (>82%)! Divert to Buffer or release batch!',
        tone: 'warn',
      });
    }
    if (this.basinFill >= 100) {
      this.basinFill = 58;
      this.overflowWarned = false;
      this.streak = 0;
      this.permits = Math.max(0, this.permits - 1);
      bus.emit('sfx', 'compliance_fail');
      bus.emit('toast', {
        text: 'BASIN OVERFLOW! Emergency bypass triggered (-1 Permit)',
        tone: 'bad',
      });
      if (this.permits <= 0) {
        this.triggerGameOver('Catastrophic storm runoff overflow exhausted plant permits.');
        return;
      }
    }

    // 2. Microfiltration Hollow-Fiber Polishing & Fouling
    if (this.backwashing) {
      this.backwashTimer += rawDt; // Backwash runs at full real-time speed for snappy UX
      this.filterFouling = Math.max(
        0,
        this.filterFouling * (1 - rawDt * 1.4)
      );
      if (this.backwashTimer >= this.backwashDuration) {
        this.backwashing = false;
        this.backwashTimer = 0;
        this.filterFouling = 0;
        bus.emit('toast', {
          text: 'Microfiltration cartridges clean (0% fouling)!',
          tone: 'ok',
        });
      }
    } else {
      // Fouling accumulates faster with high turbidity or during surges
      const foulingRate =
        (this.water.turbidity > 5 ? 2.4 : 0.7) * (this.wave.isSurge ? 1.5 : 1.0);
      this.filterFouling = Math.min(100, this.filterFouling + foulingRate * dt);

      if (this.filterFouling >= 75 && !this.foulingWarned) {
        this.foulingWarned = true;
        bus.emit('sfx', 'alert_chime');
        bus.emit('toast', {
          text: 'Microfiltration membranes fouled (>75%)! Run Backwash.',
          tone: 'warn',
        });
      }

      // If coagulation settled turbidity under 4.8 NTU and filter is healthy, polish below 1.0 NTU
      if (this.filterFouling < 75 && this.water.turbidity < 4.8 && this.water.turbidity > 0.48) {
        const polishRate = this.filterFouling < 40 ? 1.45 : 0.75;
        this.water.turbidity = round2(
          Math.max(0.48, this.water.turbidity - polishRate * dt)
        );
      }
    }

    // 3. Dissolved Oxygen Aeration
    if (this.aerationOn && this.water.dissolvedOxygen < 8.6) {
      this.water.dissolvedOxygen = round2(
        Math.min(8.6, this.water.dissolvedOxygen + 0.95 * rawDt)
      );
    }

    this.emitState();
  }

  private computeObjective(): string {
    const comp = evaluateCompliance(this.water);
    if (this.wave.isSurge && !this.diversionOpen && this.basinFill > 42 && this.bufferFill < 95) {
      return 'SURGE: Click Stage 1 (Intake) to open Buffer Diversion Valve!';
    }
    if (this.filterFouling >= 75 && !this.backwashing) {
      return 'FILTER CLOGGED: Click Stage 3 (Microfiltration) to run Backwash!';
    }
    if (!comp.turbidityOk) {
      if (!this.wave.coag.dosed || this.water.turbidity >= 4.8) {
        return 'Step 1: Click Stage 2 (Coagulation) & calculate Alum V₁';
      }
      return 'Microfiltration polishing turbidity below 1.0 NTU...';
    }
    if (!comp.phOk) {
      return 'Step 2: Click Stage 4 (pH Basin) to run Titration & Neutralize';
    }
    if (!comp.doOk || !comp.chlorineOk) {
      return 'Step 3: Click Stage 5 (Chlorination) for Aeration & Cl₂ dose';
    }
    return 'ALL SPECS GREEN! Click Stage 6 (Grid Valve) to release clean water!';
  }

  getSnapshot(): PlantSnapshot {
    const compliance = evaluateCompliance(this.water);
    return {
      screen: this.screen,
      paused: this.paused,
      waveNumber: this.wave.waveNumber,
      waveName: this.wave.name,
      isSurge: this.wave.isSurge,
      funding: this.funding,
      score: this.funding,
      waterTreatedKL: this.waterTreatedKL,
      streak: this.streak,
      bestStreak: this.bestStreak,
      permits: this.permits,
      maxPermits: this.maxPermits,
      basinFill: round2(this.basinFill),
      bufferFill: round2(this.bufferFill),
      diversionOpen: this.diversionOpen,
      drainingBuffer: this.drainingBuffer,
      filterFouling: round2(this.filterFouling),
      backwashing: this.backwashing,
      backwashProgress: this.backwashing
        ? Math.min(1, this.backwashTimer / this.backwashDuration)
        : 0,
      aerationOn: this.aerationOn,
      selectedStage: this.selectedStage,
      water: { ...this.water },
      compliance,
      coag: { ...this.wave.coag },
      ph: { ...this.wave.ph },
      chlor: { ...this.wave.chlor },
      objectiveText: this.computeObjective(),
      gameOverReason: this.gameOverReason,
      bestFunding: this.bestFunding,
      bestTreatedKL: this.bestTreatedKL,
      player: {
        selectedStage: this.selectedStage,
        diversionOpen: this.diversionOpen,
        aerationOn: this.aerationOn,
      },
      lives: this.permits,
    };
  }

  private emitState(): void {
    bus.emit('state:changed', this.getSnapshot());
  }

  dispose(): void {
    this.unregisterAutoSave?.();
  }
}
