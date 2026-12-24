import { EVENT_SHOCKS, INTERVENTIONS, SIM_CONFIG } from './config';
import type {
  EndReport,
  EventShock,
  ForecastPoint,
  InterventionId,
  ScreenMode,
  SimPoint,
  SimSnapshot,
} from '../types';

export interface SimCallbacks {
  onShockStart?: (shock: EventShock) => void;
  onIcuBreach?: (icu: number) => void;
  onBudgetTrim?: (message: string) => void;
  onSeasonEnd?: (report: EndReport) => void;
}

export class SirSimulation {
  private screen: ScreenMode = 'title';
  private week = 0;
  private S: number = SIM_CONFIG.POPULATION - SIM_CONFIG.INITIAL_INFECTED - SIM_CONFIG.INITIAL_IMMUNE;
  private I: number = SIM_CONFIG.INITIAL_INFECTED;
  private R: number = SIM_CONFIG.INITIAL_IMMUNE;
  private icu = 4;
  private budget: number = SIM_CONFIG.STARTING_BUDGET;
  private panic = 8;
  private peakIcu = 4;
  private overloadWeeks = 0;
  private cumulativeInfected: number = SIM_CONFIG.INITIAL_INFECTED;
  private rollingRestrictions = false;
  private wasInOverload = false;

  private interventions: Record<InterventionId, number> = {
    vaccination: 0,
    ventilation: 0,
    testing: 0,
    masking: 0,
  };

  private triggeredShocks = new Set<string>();
  private history: SimPoint[] = [];
  private forecast: ForecastPoint[] = [];
  private lastSampleWeek = 0;

  private paused = false;
  private speed: 1 | 2 | 4 = 1;
  private endReport: EndReport | null = null;
  private callbacks: SimCallbacks;

  constructor(callbacks: SimCallbacks = {}) {
    this.callbacks = callbacks;
    this.reset('title');
  }

  public reset(targetScreen: ScreenMode = 'playing'): void {
    this.screen = targetScreen;
    this.week = 0;
    this.S = SIM_CONFIG.POPULATION - SIM_CONFIG.INITIAL_INFECTED - SIM_CONFIG.INITIAL_IMMUNE;
    this.I = SIM_CONFIG.INITIAL_INFECTED;
    this.R = SIM_CONFIG.INITIAL_IMMUNE;
    this.icu = Math.max(2, this.I * SIM_CONFIG.ICU_RATE_OF_INFECTED);
    this.budget = SIM_CONFIG.STARTING_BUDGET;
    this.panic = 8;
    this.peakIcu = this.icu;
    this.overloadWeeks = 0;
    this.cumulativeInfected = SIM_CONFIG.INITIAL_INFECTED;
    this.rollingRestrictions = false;
    this.wasInOverload = false;
    this.triggeredShocks.clear();
    this.endReport = null;
    this.paused = false;
    this.speed = 1;

    this.interventions = {
      vaccination: 0,
      ventilation: 0,
      testing: 0,
      masking: 0,
    };

    const rates = this.computeRatesAt(this.week, this.S, this.interventions);
    this.history = [
      {
        week: 0,
        S: this.S,
        I: this.I,
        R: this.R,
        icu: this.icu,
        rt: rates.rt,
      },
    ];
    this.lastSampleWeek = 0;
    this.recomputeForecast();
  }

  public start(): void {
    if (this.screen === 'title') {
      this.reset('playing');
    } else if (this.screen === 'gameover') {
      this.reset('playing');
    }
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public togglePaused(): boolean {
    this.paused = !this.paused;
    return this.paused;
  }

  public setSpeed(s: 1 | 2 | 4): void {
    this.speed = s;
  }

  public setIntervention(id: InterventionId, level: number): boolean {
    const cfg = INTERVENTIONS.find((c) => c.id === id);
    if (!cfg) return false;
    const clamped = Math.max(0, Math.min(cfg.tiers.length - 1, Math.round(level)));
    if (this.interventions[id] === clamped) return false;
    this.interventions[id] = clamped;
    this.recomputeForecast();
    return true;
  }

  public getActiveShocksAt(weekVal: number): EventShock[] {
    return EVENT_SHOCKS.filter(
      (s) => weekVal >= s.startWeek && weekVal < s.startWeek + s.durationWeeks
    );
  }

  public getUpcomingShock(weekVal: number): EventShock | null {
    for (const s of EVENT_SHOCKS) {
      if (s.startWeek > weekVal) return s;
    }
    return null;
  }

  private getTier(id: InterventionId, levels: Record<InterventionId, number>) {
    const cfg = INTERVENTIONS.find((c) => c.id === id)!;
    return cfg.tiers[levels[id]] ?? cfg.tiers[0];
  }

  private computeRatesAt(
    weekVal: number,
    sVal: number,
    levels: Record<InterventionId, number>
  ) {
    const N = SIM_CONFIG.POPULATION;
    const gamma0 = 1 / SIM_CONFIG.BASE_INFECTIOUS_DAYS;
    const beta0 = SIM_CONFIG.BASE_R0 * gamma0;

    let betaMult = 1.0;
    let gammaMult = 1.0;
    let vaxPctPerWeek = 0;
    let weeklySpend = 0;
    let socialStrain = 0;

    for (const cfg of INTERVENTIONS) {
      const tier = this.getTier(cfg.id, levels);
      betaMult *= tier.betaMultiplier;
      gammaMult *= tier.gammaMultiplier;
      vaxPctPerWeek += tier.vaxPctPerWeek;
      weeklySpend += tier.costPerWeek;
      socialStrain += tier.socialStrain;
    }

    const shocks = this.getActiveShocksAt(weekVal);
    for (const sh of shocks) {
      betaMult *= sh.betaMultiplier;
    }

    const betaEff = beta0 * betaMult;
    const gammaEff = gamma0 * gammaMult;
    const r0Effective = betaEff / gammaEff;
    const rt = r0Effective * (sVal / N);
    const herdThresholdPct = Math.max(0, (1 - 1 / Math.max(1.01, SIM_CONFIG.BASE_R0)) * 100);

    return {
      betaEff,
      gammaEff,
      r0Effective,
      rt,
      vaxPctPerWeek,
      weeklySpend,
      socialStrain: Math.min(100, socialStrain),
      herdThresholdPct,
      shocks,
    };
  }

  /** Advance real-time seconds according to current speed & pause state */
  public update(realSeconds: number): void {
    if (this.screen !== 'playing' || this.paused) return;
    const dtWeeks = Math.max(0, realSeconds) * SIM_CONFIG.WEEKS_PER_REAL_SECOND_1X * this.speed;
    if (dtWeeks > 0) {
      this.advanceWeeks(dtWeeks);
    }
  }

  /** Advance exactly 1 simulated week regardless of pause state */
  public stepOneWeek(): void {
    if (this.screen !== 'playing') return;
    this.advanceWeeks(1.0);
  }

  /** Deterministic advance by a number of simulated weeks */
  public advanceWeeks(deltaWeeks: number): void {
    if (this.screen !== 'playing' || deltaWeeks <= 0) return;

    const totalDays = deltaWeeks * SIM_CONFIG.DAYS_PER_WEEK;
    const subDt = 1 / SIM_CONFIG.SUBSTEPS_PER_DAY;
    let remainingDays = totalDays;

    while (remainingDays > 1e-6 && this.screen === 'playing') {
      const stepDays = Math.min(subDt, remainingDays);
      this.stepDays(stepDays);
      remainingDays -= stepDays;
    }

    this.recomputeForecast();
  }

  private stepDays(dtDays: number): void {
    const N = SIM_CONFIG.POPULATION;
    const dtWeeks = dtDays / SIM_CONFIG.DAYS_PER_WEEK;

    // Check newly triggered shocks
    for (const sh of EVENT_SHOCKS) {
      if (this.week >= sh.startWeek && !this.triggeredShocks.has(sh.id)) {
        this.triggeredShocks.add(sh.id);
        if (sh.importedCases && sh.importedCases > 0) {
          const imported = Math.min(this.S, sh.importedCases);
          this.S -= imported;
          this.I += imported;
          this.cumulativeInfected += imported;
        }
        this.callbacks.onShockStart?.(sh);
      }
    }

    let rates = this.computeRatesAt(this.week, this.S, this.interventions);

    // Budget & Rolling Economic Restrictions
    const stipend = this.rollingRestrictions
      ? SIM_CONFIG.BASE_WEEKLY_STIPEND * SIM_CONFIG.RESTRICTED_STIPEND_FACTOR
      : SIM_CONFIG.BASE_WEEKLY_STIPEND;

    this.budget += (stipend - rates.weeklySpend) * dtWeeks;
    if (this.budget > SIM_CONFIG.MAX_BUDGET) {
      this.budget = SIM_CONFIG.MAX_BUDGET;
    }

    // If reserve runs out and spend exceeds stipend, auto-trim highest cost intervention
    if (this.budget <= 0 && rates.weeklySpend > stipend) {
      this.budget = 0;
      const trimmed = this.trimMostExpensiveIntervention();
      if (trimmed) {
        this.callbacks.onBudgetTrim?.(trimmed);
        rates = this.computeRatesAt(this.week, this.S, this.interventions);
      }
    }

    // RK4 step for S, I, R
    const vaxRatePerDay = (rates.vaxPctPerWeek / 100) * N / SIM_CONFIG.DAYS_PER_WEEK;

    const deriv = (s: number, i: number) => {
      const infFlow = (rates.betaEff * s * i) / N;
      const recFlow = rates.gammaEff * i;
      // Smooth saturation as S approaches 0
      const vaxFlow = s > 1 ? Math.min(s * 0.25, vaxRatePerDay * (s / (s + 2500))) : 0;
      return {
        dS: -infFlow - vaxFlow,
        dI: infFlow - recFlow,
        dR: recFlow + vaxFlow,
        newInf: infFlow,
      };
    };

    const k1 = deriv(this.S, this.I);
    const k2 = deriv(this.S + 0.5 * dtDays * k1.dS, this.I + 0.5 * dtDays * k1.dI);
    const k3 = deriv(this.S + 0.5 * dtDays * k2.dS, this.I + 0.5 * dtDays * k2.dI);
    const k4 = deriv(this.S + dtDays * k3.dS, this.I + dtDays * k3.dI);

    const dS = (dtDays / 6) * (k1.dS + 2 * k2.dS + 2 * k3.dS + k4.dS);
    const dI = (dtDays / 6) * (k1.dI + 2 * k2.dI + 2 * k3.dI + k4.dI);
    const dR = (dtDays / 6) * (k1.dR + 2 * k2.dR + 2 * k3.dR + k4.dR);
    const newInf = (dtDays / 6) * (k1.newInf + 2 * k2.newInf + 2 * k3.newInf + k4.newInf);

    this.S = Math.max(0, this.S + dS);
    this.I = Math.max(0, this.I + dI);
    this.R = Math.max(0, N - this.S - this.I);
    this.cumulativeInfected += Math.max(0, newInf);

    // Lagged ICU demand
    const targetIcu = this.I * SIM_CONFIG.ICU_RATE_OF_INFECTED;
    const icuAlpha = 1 - Math.exp(-dtDays / SIM_CONFIG.ICU_LAG_DAYS);
    this.icu += (targetIcu - this.icu) * icuAlpha;
    if (this.icu > this.peakIcu) {
      this.peakIcu = this.icu;
    }

    // ICU overload & rolling restrictions
    const overloaded = this.icu > SIM_CONFIG.ICU_CAPACITY;
    this.rollingRestrictions = overloaded;
    if (overloaded) {
      this.overloadWeeks += dtWeeks;
      if (!this.wasInOverload) {
        this.wasInOverload = true;
        this.callbacks.onIcuBreach?.(this.icu);
      }
    } else if (this.icu < SIM_CONFIG.ICU_CAPACITY * 0.92) {
      this.wasInOverload = false;
    }

    // Public Panic dynamics (per week rates)
    let panicDeltaPerWeek = 0;
    if (overloaded) {
      const ratio = (this.icu - SIM_CONFIG.ICU_CAPACITY) / SIM_CONFIG.ICU_CAPACITY;
      panicDeltaPerWeek += 5.5 + Math.min(10, ratio * 14);
    } else if (this.icu > SIM_CONFIG.ICU_CAPACITY * 0.78) {
      panicDeltaPerWeek += 1.4;
    } else {
      panicDeltaPerWeek -= 1.8;
    }

    // High social strain adds gradual fatigue/panic
    if (rates.socialStrain > 22) {
      panicDeltaPerWeek += (rates.socialStrain - 22) * 0.14;
    }

    // Active vaccination & Rt < 1 calm the public
    if (this.interventions.vaccination >= 1) {
      panicDeltaPerWeek -= 0.7 * this.interventions.vaccination;
    }
    if (rates.rt < 1.0 && !overloaded) {
      panicDeltaPerWeek -= 1.5;
    }

    this.panic = Math.max(0, Math.min(100, this.panic + panicDeltaPerWeek * dtWeeks));

    this.week = Math.min(SIM_CONFIG.TOTAL_WEEKS, this.week + dtWeeks);

    // Record history sample every ~0.2 weeks
    if (this.week - this.lastSampleWeek >= 0.2 || this.week >= SIM_CONFIG.TOTAL_WEEKS) {
      const latestRates = this.computeRatesAt(this.week, this.S, this.interventions);
      this.history.push({
        week: this.week,
        S: this.S,
        I: this.I,
        R: this.R,
        icu: this.icu,
        rt: latestRates.rt,
      });
      this.lastSampleWeek = this.week;
    }

    // Check end conditions
    this.checkEndConditions(rates.rt);
  }

  private trimMostExpensiveIntervention(): string | null {
    let bestId: InterventionId | null = null;
    let bestCost = 0;
    for (const cfg of INTERVENTIONS) {
      const lvl = this.interventions[cfg.id];
      if (lvl > 0) {
        const tier = cfg.tiers[lvl];
        if (tier.costPerWeek > bestCost) {
          bestCost = tier.costPerWeek;
          bestId = cfg.id;
        }
      }
    }
    if (!bestId) return null;
    this.interventions[bestId] -= 1;
    const cfg = INTERVENTIONS.find((c) => c.id === bestId)!;
    const newTier = cfg.tiers[this.interventions[bestId]];
    return `Budget depleted: ${cfg.name} scaled to ${newTier.label}`;
  }

  private checkEndConditions(currentRt: number): void {
    if (this.panic >= 100) {
      this.finishSeason('collapsed', 'Civic Trust Collapsed', 'Public panic hit 100% under sustained crisis pressure. Emergency federal stewards assumed control.');
      return;
    }
    if (this.overloadWeeks >= SIM_CONFIG.MAX_OVERLOAD_WEEKS) {
      this.finishSeason('collapsed', 'Hospital System Overwhelmed', 'ICU demand exceeded 160 beds for over 6.5 weeks, triggering island-wide emergency triage.');
      return;
    }
    if (
      this.week >= SIM_CONFIG.EARLY_CONTAIN_WEEK &&
      this.I <= SIM_CONFIG.EARLY_CONTAIN_INFECTED &&
      currentRt < 0.88 &&
      this.icu < 15
    ) {
      this.finishSeason('contained', 'Early Outbreak Containment!', 'You drove Rt well below 1.0 and extinguished local transmission ahead of schedule.');
      return;
    }
    if (this.week >= SIM_CONFIG.TOTAL_WEEKS) {
      this.finishSeason('survived', '26-Week Flu Season Complete', 'You steered Harbor Isle through all seasonal waves and school-term shocks.');
    }
  }

  private finishSeason(
    outcome: 'contained' | 'survived' | 'collapsed',
    title: string,
    summary: string
  ): void {
    this.screen = 'gameover';
    this.paused = true;

    const score = this.computeScore(outcome);
    let grade: EndReport['grade'] = 'F';
    if (outcome === 'collapsed') {
      grade = score >= 45 ? 'D' : 'F';
    } else if (score >= 92) {
      grade = 'S';
    } else if (score >= 82) {
      grade = 'A';
    } else if (score >= 70) {
      grade = 'B';
    } else if (score >= 58) {
      grade = 'C';
    } else {
      grade = 'D';
    }

    this.endReport = {
      outcome,
      grade,
      score,
      title,
      summary,
      peakIcu: Math.round(this.peakIcu),
      overloadWeeks: Number(this.overloadWeeks.toFixed(1)),
      finalPanic: Math.round(this.panic),
      totalInfectedPct: Number(((this.cumulativeInfected / SIM_CONFIG.POPULATION) * 100).toFixed(1)),
      finalImmunePct: Number(((this.R / SIM_CONFIG.POPULATION) * 100).toFixed(1)),
      finalBudget: Math.round(this.budget),
    };

    this.callbacks.onSeasonEnd?.(this.endReport);
  }

  private computeScore(outcome?: 'contained' | 'survived' | 'collapsed'): number {
    let score = 100;
    // Penalize ICU overload heavily
    score -= this.overloadWeeks * 11;
    if (this.peakIcu > SIM_CONFIG.ICU_CAPACITY) {
      score -= Math.min(20, ((this.peakIcu - SIM_CONFIG.ICU_CAPACITY) / SIM_CONFIG.ICU_CAPACITY) * 24);
    }
    // Penalize high panic
    score -= Math.max(0, this.panic - 15) * 0.35;
    // Penalize high cumulative infections
    const infPct = (this.cumulativeInfected / SIM_CONFIG.POPULATION) * 100;
    score -= Math.max(0, infPct - 12) * 0.45;
    // Bonus for early containment
    if (outcome === 'contained') score += 10;
    if (outcome === 'collapsed') score = Math.min(score, 48);
    return Math.max(0, Math.min(100, Math.round(score)));
  }

  /** Lightweight 4-week forward lookahead for live curve projection */
  private recomputeForecast(): void {
    const horizonWeeks = Math.min(4.5, SIM_CONFIG.TOTAL_WEEKS - this.week);
    if (horizonWeeks <= 0.1) {
      this.forecast = [];
      return;
    }

    const N = SIM_CONFIG.POPULATION;
    let s = this.S;
    let i = this.I;
    let icu = this.icu;
    let w = this.week;
    const pts: ForecastPoint[] = [{ week: w, I: i, icu }];

    const stepW = 0.25;
    const steps = Math.ceil(horizonWeeks / stepW);

    for (let k = 0; k < steps; k++) {
      const dw = Math.min(stepW, SIM_CONFIG.TOTAL_WEEKS - w);
      if (dw <= 0) break;
      const dtDays = dw * SIM_CONFIG.DAYS_PER_WEEK;
      const rates = this.computeRatesAt(w, s, this.interventions);
      const vaxPerDay = (rates.vaxPctPerWeek / 100) * N / SIM_CONFIG.DAYS_PER_WEEK;

      const infFlow = (rates.betaEff * s * i) / N;
      const recFlow = rates.gammaEff * i;
      const vaxFlow = s > 1 ? Math.min(s * 0.25, vaxPerDay * (s / (s + 2500))) : 0;

      s = Math.max(0, s + (-infFlow - vaxFlow) * dtDays);
      i = Math.max(0, i + (infFlow - recFlow) * dtDays);
      const targetIcu = i * SIM_CONFIG.ICU_RATE_OF_INFECTED;
      const alpha = 1 - Math.exp(-dtDays / SIM_CONFIG.ICU_LAG_DAYS);
      icu += (targetIcu - icu) * alpha;
      w += dw;
      pts.push({ week: w, I: i, icu });
    }

    this.forecast = pts;
  }

  public getSnapshot(): SimSnapshot {
    const rates = this.computeRatesAt(this.week, this.S, this.interventions);
    const weeklyStipend = this.rollingRestrictions
      ? Math.round(SIM_CONFIG.BASE_WEEKLY_STIPEND * SIM_CONFIG.RESTRICTED_STIPEND_FACTOR)
      : SIM_CONFIG.BASE_WEEKLY_STIPEND;

    return {
      screen: this.screen,
      week: this.week,
      totalWeeks: SIM_CONFIG.TOTAL_WEEKS,
      population: SIM_CONFIG.POPULATION,
      S: this.S,
      I: this.I,
      R: this.R,
      icu: this.icu,
      icuCapacity: SIM_CONFIG.ICU_CAPACITY,
      rt: rates.rt,
      r0Effective: rates.r0Effective,
      betaEff: rates.betaEff,
      gammaEff: rates.gammaEff,
      herdThresholdPct: rates.herdThresholdPct,
      budget: this.budget,
      weeklyStipend,
      weeklySpend: rates.weeklySpend,
      rollingRestrictions: this.rollingRestrictions,
      panic: this.panic,
      socialStrain: rates.socialStrain,
      peakIcu: this.peakIcu,
      overloadWeeks: this.overloadWeeks,
      cumulativeInfected: this.cumulativeInfected,
      interventions: { ...this.interventions },
      activeShocks: rates.shocks,
      upcomingShock: this.getUpcomingShock(this.week),
      history: this.history,
      forecast: this.forecast,
      paused: this.paused,
      speed: this.speed,
      score: this.endReport ? this.endReport.score : this.computeScore(),
      endReport: this.endReport,
    };
  }
}
