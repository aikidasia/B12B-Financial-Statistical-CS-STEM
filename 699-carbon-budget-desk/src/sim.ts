import type {
  CrisisEvent,
  CrisisType,
  EnergyYearPoint,
  EvaluationSummary,
  LeverId,
  LeverMeta,
  PolicyLevers,
  SimSnapshot,
} from './types';

export const START_YEAR = 2020;
export const SIM_START_YEAR = 2025;
export const END_YEAR = 2100;
export const YEAR_COUNT = END_YEAR - START_YEAR + 1; // 81 points

export const TARGET_TEMP_C = 2.0;
export const IDEAL_TEMP_C = 1.5;
export const AFFORDABLE_COST = 185; // $/mo threshold
export const PROTEST_COST = 208; // $/mo critical spike

export const LEVER_METADATA: LeverMeta[] = [
  {
    id: 'renewableSubsidies',
    label: 'Renewable Subsidies',
    shortLabel: 'Renewables',
    unit: '%',
    accent: '#22d3ee',
    summary: 'Accelerates utility solar & wind buildout, displacing coal & gas.',
    tradeoff: 'High spend drains Subsidy Reserve; running dry stalls installs.',
  },
  {
    id: 'gridEfficiency',
    label: 'Grid Efficiency & Storage',
    shortLabel: 'Grid & Storage',
    unit: '%',
    accent: '#34d399',
    summary: 'Cuts transmission losses, smooths peaks & lowers power bills.',
    tradeoff: 'Moderate budget cost; unlocks clean transit & renewable synergy.',
  },
  {
    id: 'reforestation',
    label: 'Reforestation & Land Sinks',
    shortLabel: 'Reforestation',
    unit: '%',
    accent: '#4ade80',
    summary: 'Expands forest carbon sinks to draw down GtCO2 through 2100.',
    tradeoff: 'Stored sinks face wildfire burn risk if warming stays > 2.3°C.',
  },
  {
    id: 'transitElectrification',
    label: 'Transit Electrification',
    shortLabel: 'Transit EV',
    unit: '%',
    accent: '#818cf8',
    summary: 'Shifts oil-powered transport onto the electric grid.',
    tradeoff: 'Raises power bills & grid load unless paired with clean grid.',
  },
  {
    id: 'methaneCapture',
    label: 'Methane & Industrial Abatement',
    shortLabel: 'Methane Cut',
    unit: '%',
    accent: '#fbbf24',
    summary: 'Rapidly cuts short-lived CH4 warming & heavy-industry leaks.',
    tradeoff: 'Extreme levels (>75%) pass compliance costs to households.',
  },
];

export const DEFAULT_LEVERS: PolicyLevers = {
  renewableSubsidies: 15,
  gridEfficiency: 15,
  reforestation: 10,
  transitElectrification: 10,
  methaneCapture: 10,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export interface SimCallbacks {
  onCrisis?: (type: CrisisType, event: CrisisEvent) => void;
  onStabilized?: () => void;
  onGameOver?: (summary: EvaluationSummary) => void;
}

export class ClimateSim {
  public screen: 'title' | 'playing' | 'gameover' = 'title';
  public year = SIM_START_YEAR;
  public running = false;
  public speed = 2.6; // simulation years per real second

  public levers: PolicyLevers = { ...DEFAULT_LEVERS };
  public series: EnergyYearPoint[] = [];

  public projectedTemp2100 = 3.2;
  public currentTemp = 1.25;
  public householdCost = 136;
  public budgetReserve = 78;
  public budgetDeltaPerYear = 0.2;
  public netEmissionsNow = 40;
  public cumulativeGtCO2 = 0;

  public storedForestCarbonGt = 0;
  public burnedForestCarbonGt = 0;
  public protestPressure = 0;
  public wildfireRisk = 0;
  public renewablesStalledYears = 0;

  public protestFlashTimer = 0;
  public wildfireFlashTimer = 0;
  public budgetFlashTimer = 0;

  public crisisCount = 0;
  public protestCount = 0;
  public budgetCutCount = 0;
  public wildfireCount = 0;
  public stabilityStreakYears = 0;

  public events: CrisisEvent[] = [];
  public evaluation: EvaluationSummary | null = null;

  private nextEventId = 1;
  private baselineTemps: number[] = [];
  private costSampleSum = 0;
  private costSampleCount = 0;
  private minBudgetObserved = 78;
  private lastWildfireYear = -999;
  private lastProtestYear = -999;
  private lastBudgetCutYear = -999;
  private wasUnder2C = false;
  private callbacks: SimCallbacks;

  constructor(callbacks: SimCallbacks = {}) {
    this.callbacks = callbacks;
    this.baselineTemps = this.computeBaselineTemps();
    this.recomputeProjection();
    this.pushEvent(
      'protest',
      'Desk Initialized — Baseline +3.2°C',
      'Adjust the five policy levers to hold 2100 warming under 2.0°C while keeping household power below $185/mo.',
      'positive'
    );
  }

  private computeBaselineTemps(): number[] {
    const temps: number[] = [];
    let cumCO2 = 0;
    for (let i = 0; i < YEAR_COUNT; i++) {
      const yr = START_YEAR + i;
      const frac = i / (YEAR_COUNT - 1);
      // Baseline global emissions peak around 2045 at ~44 GtCO2 then slowly plateau
      const co2 = 39.5 + 6.5 * Math.sin(frac * Math.PI * 0.85) - 4.0 * Math.pow(frac, 2.2);
      cumCO2 += Math.max(20, co2);
      // TCRE ~ 0.00052 °C per GtCO2 + baseline methane forcing ~0.35°C growth
      const methaneWarming = 0.28 * smoothstep(0, 1, frac);
      const temp = 1.15 + cumCO2 * 0.000515 + methaneWarming;
      temps.push(Number(temp.toFixed(3)));
    }
    return temps;
  }

  public start(): void {
    this.screen = 'playing';
    this.running = true;
    this.recomputeProjection();
  }

  public reset(keepPlaying = true): void {
    this.year = SIM_START_YEAR;
    this.running = keepPlaying;
    this.screen = keepPlaying ? 'playing' : 'title';
    this.levers = { ...DEFAULT_LEVERS };
    this.budgetReserve = 78;
    this.storedForestCarbonGt = 0;
    this.burnedForestCarbonGt = 0;
    this.protestPressure = 0;
    this.wildfireRisk = 0;
    this.renewablesStalledYears = 0;
    this.protestFlashTimer = 0;
    this.wildfireFlashTimer = 0;
    this.budgetFlashTimer = 0;
    this.crisisCount = 0;
    this.protestCount = 0;
    this.budgetCutCount = 0;
    this.wildfireCount = 0;
    this.stabilityStreakYears = 0;
    this.costSampleSum = 0;
    this.costSampleCount = 0;
    this.minBudgetObserved = 78;
    this.lastWildfireYear = -999;
    this.lastProtestYear = -999;
    this.lastBudgetCutYear = -999;
    this.wasUnder2C = false;
    this.evaluation = null;
    this.events = [];
    this.recomputeProjection();
    this.pushEvent(
      'protest',
      'Scenario Reset — Year 2025',
      'Baseline trajectory restored (+3.2°C). Balance clean buildout, efficiency, and affordability.',
      'positive'
    );
  }

  public setLever(id: LeverId, value: number): void {
    this.levers[id] = clamp(Math.round(value), 0, 100);
    this.recomputeProjection();
    const under2 = this.projectedTemp2100 < TARGET_TEMP_C;
    if (under2 && !this.wasUnder2C && this.screen === 'playing') {
      this.callbacks.onStabilized?.();
    }
    this.wasUnder2C = under2;
  }

  public applyPreset(preset: 'baseline' | 'balanced' | 'sprint'): void {
    if (preset === 'baseline') {
      this.levers = { ...DEFAULT_LEVERS };
    } else if (preset === 'balanced') {
      this.levers = {
        renewableSubsidies: 62,
        gridEfficiency: 76,
        reforestation: 52,
        transitElectrification: 68,
        methaneCapture: 68,
      };
    } else if (preset === 'sprint') {
      this.levers = {
        renewableSubsidies: 95,
        gridEfficiency: 25,
        reforestation: 85,
        transitElectrification: 90,
        methaneCapture: 85,
      };
    }
    this.recomputeProjection();
  }

  public toggleRunning(): boolean {
    if (this.screen === 'gameover') return false;
    if (this.screen === 'title') {
      this.start();
      return true;
    }
    this.running = !this.running;
    return this.running;
  }

  public stepYears(years: number): void {
    if (this.screen === 'title') this.screen = 'playing';
    if (this.screen === 'gameover') return;
    const prevRunning = this.running;
    this.running = true;
    const steps = Math.max(1, Math.round(years * 10));
    const dt = years / this.speed / steps;
    for (let i = 0; i < steps; i++) {
      this.update(dt);
    }
    this.running = prevRunning;
  }

  public recomputeProjection(): void {
    const ren = this.levers.renewableSubsidies / 100;
    const eff = this.levers.gridEfficiency / 100;
    const ref = this.levers.reforestation / 100;
    const ev = this.levers.transitElectrification / 100;
    const ch4 = this.levers.methaneCapture / 100;

    // Stall penalty if Emergency Budget Cuts are active
    const stallFactor = this.renewablesStalledYears > 0 ? 0.42 : 1.0;
    const effectiveRen = ren * stallFactor;

    const series: EnergyYearPoint[] = [];
    let cumCO2 = this.burnedForestCarbonGt; // burned carbon stays in atmosphere
    let totalSinkBuilt = 0;

    const currentYearIdx = clamp(Math.floor(this.year - START_YEAR), 0, YEAR_COUNT - 1);

    for (let i = 0; i < YEAR_COUNT; i++) {
      const yr = START_YEAR + i;
      const t = i / (YEAR_COUNT - 1); // 0 in 2020 -> 1 in 2100
      // Policy ramp-up starts after 2025
      const ramp = smoothstep(2023, 2068, yr);
      const fastRamp = smoothstep(2023, 2048, yr);

      // Base global primary energy demand grows from 590 EJ to 920 EJ by 2100
      const baseDemand = 590 + 330 * Math.pow(t, 0.85);
      // Grid Efficiency & Storage cuts total primary demand by up to 24%
      const demandReduction = 1 - 0.24 * eff * ramp;
      // Transit Electrification is ~2.2x more energy-efficient than ICE oil engines
      const evEfficiencyGain = 1 - 0.085 * ev * ramp;
      const totalDemand = baseDemand * demandReduction * evEfficiencyGain;

      // Renewables (Solar + Wind): baseline grows modestly from 42 EJ to 165 EJ
      // With Renewable Subsidies + Grid Efficiency synergy, scales up to 590 EJ!
      const renBase = 42 + 123 * Math.pow(t, 1.05);
      const renBoost = (355 * effectiveRen + 115 * effectiveRen * eff) * ramp;
      const renewables = clamp(renBase + renBoost, 40, totalDemand * 0.78);

      // Nuclear & Hydro: steady backbone ~78 EJ -> 118 EJ (+ small grid storage synergy)
      const nuclearHydro = 78 + (32 + 24 * eff) * Math.pow(t, 0.9);

      // Remaining fossil energy needed
      const remainingFossil = Math.max(12, totalDemand - renewables - nuclearHydro);

      // Oil share: starts ~34% of fossil; Transit Electrification slashes oil by up to 78%
      const oilBaseShare = lerp(0.35, 0.29, t);
      const oilShare = clamp(oilBaseShare * (1 - 0.78 * ev * ramp), 0.05, 0.45);
      const oil = remainingFossil * oilShare;

      // Coal vs Gas split: Renewables + Grid Efficiency displace coal fastest!
      // However, electrifying transit on a dirty grid (high ev, low ren+eff) adds coal/gas load
      const coalBaseShare = lerp(0.36, 0.34, t);
      const coalDisplace = clamp(1 - (0.72 * effectiveRen + 0.38 * eff) * ramp, 0.06, 1.0);
      const coal = Math.max(4, (remainingFossil - oil) * coalBaseShare * coalDisplace);
      const gas = Math.max(6, remainingFossil - oil - coal);

      // Normalize slightly so stacked sum equals totalEnergy cleanly
      const totalEnergy = coal + oil + gas + nuclearHydro + renewables;

      // Emissions accounting (GtCO2/yr)
      // Emission factors (GtCO2 per 100 EJ): Coal ~9.6, Oil ~7.1, Gas ~5.3
      const energyCO2 = coal * 0.095 + oil * 0.070 + gas * 0.052;
      // Industrial / land-use process CO2 (~6.5 Gt base, cut by methane/industrial abatement)
      const industrialCO2 = (6.6 - 0.9 * t) * (1 - 0.52 * ch4 * fastRamp);

      // Reforestation & Land Sinks drawdown (peaks ~11.5 GtCO2/yr at 100% reforestation)
      // Reduced proportionally if wildfires have burned stored canopy
      const burnPenalty = clamp(1 - this.burnedForestCarbonGt / 240, 0.35, 1.0);
      const forestSinkGt = 11.2 * ref * smoothstep(2025, 2060, yr) * burnPenalty;
      totalSinkBuilt += forestSinkGt * 0.012;

      const netEmissionsGt = energyCO2 + industrialCO2 - forestSinkGt;
      cumCO2 += netEmissionsGt;

      // Radiative forcing from Methane (CH4) — fast-acting!
      // High methaneCapture cuts up to 0.42°C of peak/2100 warming rapidly
      const ch4Baseline = 0.28 * smoothstep(0, 1, t);
      const ch4Reduction = 0.44 * ch4 * fastRamp;
      const temperatureC = clamp(
        1.15 + cumCO2 * 0.000515 + ch4Baseline - ch4Reduction,
        1.12,
        4.6
      );

      series.push({
        year: yr,
        coal: Number(coal.toFixed(1)),
        oil: Number(oil.toFixed(1)),
        gas: Number(gas.toFixed(1)),
        nuclearHydro: Number(nuclearHydro.toFixed(1)),
        renewables: Number(renewables.toFixed(1)),
        totalEnergy: Number(totalEnergy.toFixed(1)),
        netEmissionsGt: Number(netEmissionsGt.toFixed(2)),
        forestSinkGt: Number(forestSinkGt.toFixed(2)),
        temperatureC: Number(temperatureC.toFixed(3)),
        baselineTempC: this.baselineTemps[i],
      });
    }

    this.series = series;
    this.projectedTemp2100 = series[YEAR_COUNT - 1].temperatureC;
    const nowPt = series[currentYearIdx];
    this.currentTemp = nowPt.temperatureC;
    this.netEmissionsNow = nowPt.netEmissionsGt;
    this.cumulativeGtCO2 = Math.round(cumCO2);

    // Household Energy Cost ($/mo)
    // Baseline $136/mo
    // - Grid Efficiency & Storage strongly lowers bills (up to -$34/mo)
    // - Mature Renewables lower marginal cost (-$16/mo)
    // - Transit Electrification raises grid demand & household bills (+$48/mo if grid is dirty, only +$12/mo if grid is efficient/clean!)
    // - Extreme Methane/Industrial Abatement (>65%) adds pass-through cost (+$28/mo)
    // - Extreme Renewable Subsidies (>75%) add grid-upgrade surcharge (+$22/mo)
    // - Emergency Budget Cut stall causes costly fossil backup spikes (+$32/mo)
    const dirtyGridFactor = clamp(1 - (0.55 * eff + 0.45 * effectiveRen), 0.15, 1.0);
    const evCostShock = ev * (14 + 54 * dirtyGridFactor);
    const methaneCostShock = Math.max(0, ch4 - 0.45) * 48 + ch4 * 12;
    const renSurcharge = Math.max(0, ren - 0.65) * 56;
    const refSurcharge = ref * 9;
    const effSavings = eff * 36 + effectiveRen * 16;
    const stallSurcharge = this.renewablesStalledYears > 0 ? 32 : 0;

    const rawCost =
      136 +
      evCostShock +
      methaneCostShock +
      renSurcharge +
      refSurcharge +
      stallSurcharge -
      effSavings;
    this.householdCost = Math.round(clamp(rawCost, 88, 255));

    // Policy Budget / Subsidy Reserve annual delta (% per sim year)
    // Base fiscal inflow: +5.2%/yr + efficiency dividend (+2.6%/yr)
    // Drains: Renewable Subsidies (nonlinear >65%), Reforestation, Grid Efficiency, Transit EV, Methane
    const renSpend = ren * 3.8 + Math.max(0, ren - 0.62) * 14.5;
    const effSpend = eff * 1.6;
    const refSpend = ref * 1.9;
    const evSpend = ev * 1.4;
    const ch4Spend = ch4 * 1.1;
    const fiscalInflow = 5.4 + eff * 2.7;
    this.budgetDeltaPerYear = Number(
      (fiscalInflow - (renSpend + effSpend + refSpend + evSpend + ch4Spend)).toFixed(2)
    );

    // Wildfire Risk (0..100%)
    // Driven by how much reforestation sink is deployed while projected warming remains hot (> 2.15°C)
    const heatStress = clamp((this.projectedTemp2100 - 2.05) / 1.15, 0, 1.2);
    const sinkExposure = clamp(ref * 0.85 + (this.storedForestCarbonGt / 180) * 0.45, 0, 1.2);
    const targetRisk = clamp(heatStress * sinkExposure * 105, 0, 100);
    if (!this.running) {
      this.wildfireRisk = Math.round(targetRisk);
    }
    void totalSinkBuilt;
  }

  public update(dtSeconds: number): void {
    // Decay visual alert flashes even when paused
    this.protestFlashTimer = Math.max(0, this.protestFlashTimer - dtSeconds);
    this.wildfireFlashTimer = Math.max(0, this.wildfireFlashTimer - dtSeconds);
    this.budgetFlashTimer = Math.max(0, this.budgetFlashTimer - dtSeconds);

    if (this.screen !== 'playing' || !this.running) return;

    const dYears = dtSeconds * this.speed;
    this.year = Math.min(END_YEAR, this.year + dYears);

    // Accumulate stored forest carbon
    const nowIdx = clamp(Math.floor(this.year - START_YEAR), 0, YEAR_COUNT - 1);
    const nowPt = this.series[nowIdx];
    this.storedForestCarbonGt = clamp(
      this.storedForestCarbonGt + nowPt.forestSinkGt * dYears * 0.45,
      0,
      360
    );

    // Track cost average
    this.costSampleSum += this.householdCost * dYears;
    this.costSampleCount += dYears;

    // 1. Update Subsidy Reserve & check Emergency Budget Cuts
    this.budgetReserve = clamp(
      this.budgetReserve + this.budgetDeltaPerYear * dYears,
      0,
      100
    );
    this.minBudgetObserved = Math.min(this.minBudgetObserved, this.budgetReserve);

    if (this.renewablesStalledYears > 0) {
      this.renewablesStalledYears = Math.max(0, this.renewablesStalledYears - dYears);
      if (this.budgetReserve >= 30 && this.renewablesStalledYears <= 0.1) {
        this.renewablesStalledYears = 0;
        this.pushEvent(
          'budget_cut',
          'Subsidy Reserve Restored',
          'Fiscal reserve recovered above 30%. Renewable installations resumed.',
          'resolved'
        );
      }
    }

    if (
      this.budgetReserve <= 6 &&
      this.levers.renewableSubsidies >= 45 &&
      this.renewablesStalledYears <= 0 &&
      this.year - this.lastBudgetCutYear >= 7
    ) {
      this.triggerBudgetCut();
    }

    // 2. Update Public Backlash Protest Pressure
    if (this.householdCost > AFFORDABLE_COST) {
      const excess = this.householdCost - AFFORDABLE_COST;
      const rate = this.householdCost >= PROTEST_COST ? 18 + excess * 0.65 : 5 + excess * 0.35;
      this.protestPressure = clamp(this.protestPressure + rate * dYears, 0, 100);
    } else {
      this.protestPressure = clamp(this.protestPressure - 14 * dYears, 0, 100);
    }

    if (this.protestPressure >= 100 && this.year - this.lastProtestYear >= 6) {
      this.triggerProtest();
    }

    // 3. Update Wildfire Carbon-Release Risk
    const ref = this.levers.reforestation / 100;
    const heatStress = clamp((this.projectedTemp2100 - 2.1) / 1.05, 0, 1.3);
    const sinkExposure = clamp(ref * 0.8 + (this.storedForestCarbonGt / 150) * 0.5, 0, 1.2);
    const riskTarget = clamp(heatStress * sinkExposure * 108, 0, 100);
    this.wildfireRisk = clamp(
      lerp(this.wildfireRisk, riskTarget, clamp(dYears * 0.35, 0, 1)),
      0,
      100
    );

    if (
      this.wildfireRisk >= 68 &&
      (this.storedForestCarbonGt >= 18 || this.levers.reforestation >= 45) &&
      this.year - this.lastWildfireYear >= 9
    ) {
      // Deterministic accumulation trigger so high-heat reforestation predictably triggers wildfires
      const excessRisk = (this.wildfireRisk - 62) * 0.035 * dYears;
      if (excessRisk > 0.08 || this.wildfireRisk >= 82) {
        this.triggerWildfire();
      }
    }

    // 4. Track stability streak
    if (
      this.projectedTemp2100 < TARGET_TEMP_C &&
      this.householdCost <= AFFORDABLE_COST &&
      this.budgetReserve >= 15 &&
      this.renewablesStalledYears <= 0
    ) {
      this.stabilityStreakYears += dYears;
    } else {
      this.stabilityStreakYears = Math.max(0, this.stabilityStreakYears - dYears * 0.5);
    }

    this.recomputeProjection();

    // 5. Check End of Century (2100) or Cascading Crisis Failure (5+ crises)
    if (this.year >= END_YEAR) {
      this.finishSimulation();
    }
  }

  private triggerProtest(): void {
    this.lastProtestYear = this.year;
    this.protestPressure = 32;
    this.protestFlashTimer = 2.6;
    this.crisisCount++;
    this.protestCount++;

    // Force sudden policy rollbacks on the costliest levers
    const rolled: string[] = [];
    if (this.levers.transitElectrification >= 25) {
      this.levers.transitElectrification = Math.max(0, this.levers.transitElectrification - 26);
      rolled.push('Transit EV -26%');
    }
    if (this.levers.methaneCapture >= 30) {
      this.levers.methaneCapture = Math.max(0, this.levers.methaneCapture - 22);
      rolled.push('Methane Cut -22%');
    }
    if (this.levers.renewableSubsidies >= 50) {
      this.levers.renewableSubsidies = Math.max(0, this.levers.renewableSubsidies - 20);
      rolled.push('Renewables -20%');
    }

    const detail =
      rolled.length > 0
        ? `Power hit $${this.householdCost}/mo! Backlash forced rollbacks: ${rolled.join(', ')}.`
        : `Power hit $${this.householdCost}/mo! Public protests stalled policy momentum.`;

    this.recomputeProjection();
    const ev = this.pushEvent(
      'protest',
      `Public Backlash Protests (${Math.floor(this.year)})`,
      detail,
      'critical'
    );
    this.callbacks.onCrisis?.('protest', ev);
  }

  private triggerBudgetCut(): void {
    this.lastBudgetCutYear = this.year;
    this.renewablesStalledYears = 8;
    this.budgetFlashTimer = 2.6;
    this.crisisCount++;
    this.budgetCutCount++;

    // Trim subsidy lever slightly as emergency austerity kicks in
    this.levers.renewableSubsidies = Math.max(20, this.levers.renewableSubsidies - 15);
    this.recomputeProjection();

    const ev = this.pushEvent(
      'budget_cut',
      `Emergency Budget Cuts (${Math.floor(this.year)})`,
      'Subsidy reserve ran dry! Renewable installations stalled for 8 yrs until reserves recover.',
      'critical'
    );
    this.callbacks.onCrisis?.('budget_cut', ev);
  }

  private triggerWildfire(): void {
    this.lastWildfireYear = this.year;
    this.wildfireFlashTimer = 2.6;
    this.crisisCount++;
    this.wildfireCount++;

    // Burn 38% of accumulated forest carbon (min 22 Gt pulse) and slash reforestation lever
    const burned = Math.max(22, Math.round(this.storedForestCarbonGt * 0.38));
    this.storedForestCarbonGt = Math.max(0, this.storedForestCarbonGt - burned);
    this.burnedForestCarbonGt += burned;
    this.levers.reforestation = Math.max(10, this.levers.reforestation - 20);
    this.wildfireRisk = 35;

    this.recomputeProjection();
    const ev = this.pushEvent(
      'wildfire',
      `Megafire Carbon Release (${Math.floor(this.year)})`,
      `Extreme heat (+${this.projectedTemp2100.toFixed(2)}°C) ignited forest sinks, burning ${burned} GtCO2!`,
      'critical'
    );
    this.callbacks.onCrisis?.('wildfire', ev);
  }

  private pushEvent(
    type: CrisisType,
    title: string,
    detail: string,
    severity: CrisisEvent['severity']
  ): CrisisEvent {
    const ev: CrisisEvent = {
      id: this.nextEventId++,
      type,
      year: Math.floor(this.year),
      title,
      detail,
      severity,
    };
    this.events.unshift(ev);
    if (this.events.length > 14) {
      this.events.pop();
    }
    return ev;
  }

  private finishSimulation(): void {
    this.running = false;
    this.screen = 'gameover';

    const avgCost =
      this.costSampleCount > 0
        ? Math.round(this.costSampleSum / this.costSampleCount)
        : this.householdCost;
    const temp = this.projectedTemp2100;
    const under2 = temp < TARGET_TEMP_C;
    const affordable = avgCost <= AFFORDABLE_COST && this.householdCost <= PROTEST_COST;

    let score = 0;
    // Temp score (0..600)
    score += Math.round(clamp((3.2 - temp) / (3.2 - 1.5), 0, 1.15) * 550);
    // Affordability score (0..250)
    score += Math.round(clamp((220 - avgCost) / (220 - 120), 0, 1.1) * 240);
    // Fiscal discipline (0..150)
    score += Math.round(clamp(this.budgetReserve / 60, 0, 1) * 150);
    // Crisis penalty
    score = Math.max(0, score - this.crisisCount * 95);

    let grade: EvaluationSummary['grade'] = 'F';
    let victory = false;
    let headline = 'Climate Target Missed';
    let subtext =
      'Warming exceeded 2.0°C by 2100. Pair Grid Efficiency with Renewables and Methane Abatement earlier.';

    if (under2 && affordable && this.crisisCount === 0 && temp <= 1.75) {
      grade = 'S';
      victory = true;
      headline = 'Paris-Aligned Stabilization!';
      subtext =
        'Masterful systems modeling: sub-1.75°C warming, affordable power, and zero policy crises.';
    } else if (under2 && affordable) {
      grade = this.crisisCount <= 1 ? 'A' : 'B';
      victory = true;
      headline = 'Global Warming Held Under 2.0°C';
      subtext =
        'Your policy mix stabilized 2100 warming safely under 2.0°C while keeping household electricity affordable.';
    } else if (under2 && !affordable) {
      grade = 'C';
      victory = false;
      headline = 'Target Met, Affordability Strained';
      subtext =
        'You held warming under 2.0°C, but high electricity bills triggered severe household strain. Boost Grid Efficiency!';
    } else if (temp < 2.35) {
      grade = 'C';
      victory = false;
      headline = 'Close — Warming Overshot 2.0°C';
      subtext =
        'Emissions fell significantly, but late deployment or crises pushed 2100 above 2.0°C.';
    }

    this.evaluation = {
      victory,
      grade,
      headline,
      subtext,
      finalTemp2100: Number(temp.toFixed(2)),
      avgHouseholdCost: avgCost,
      minBudget: Math.round(this.minBudgetObserved),
      totalCrises: this.crisisCount,
      cumulativeGtCO2: this.cumulativeGtCO2,
      score,
    };

    this.callbacks.onGameOver?.(this.evaluation);
  }

  public getScore(): number {
    if (this.evaluation) return this.evaluation.score;
    const tempBonus = Math.round(clamp((3.2 - this.projectedTemp2100) * 320, 0, 620));
    const costBonus = Math.round(clamp((215 - this.householdCost) * 2.5, 0, 240));
    const budgetBonus = Math.round(this.budgetReserve * 1.4);
    return Math.max(0, tempBonus + costBonus + budgetBonus - this.crisisCount * 85);
  }

  public getSnapshot(): SimSnapshot {
    return {
      screen: this.screen,
      year: this.year,
      running: this.running,
      speed: this.speed,
      levers: { ...this.levers },
      series: this.series,
      projectedTemp2100: this.projectedTemp2100,
      currentTemp: this.currentTemp,
      householdCost: this.householdCost,
      budgetReserve: this.budgetReserve,
      budgetDeltaPerYear: this.budgetDeltaPerYear,
      netEmissionsNow: this.netEmissionsNow,
      cumulativeGtCO2: this.cumulativeGtCO2,
      storedForestCarbonGt: this.storedForestCarbonGt,
      burnedForestCarbonGt: this.burnedForestCarbonGt,
      protestPressure: this.protestPressure,
      wildfireRisk: this.wildfireRisk,
      renewablesStalledYears: this.renewablesStalledYears,
      protestFlashTimer: this.protestFlashTimer,
      wildfireFlashTimer: this.wildfireFlashTimer,
      budgetFlashTimer: this.budgetFlashTimer,
      under2C: this.projectedTemp2100 < TARGET_TEMP_C,
      affordable: this.householdCost <= AFFORDABLE_COST,
      crisisCount: this.crisisCount,
      protestCount: this.protestCount,
      budgetCutCount: this.budgetCutCount,
      wildfireCount: this.wildfireCount,
      stabilityStreakYears: this.stabilityStreakYears,
      events: this.events,
      evaluation: this.evaluation,
      score: this.getScore(),
      lives: Math.max(0, 3 - this.crisisCount),
    };
  }
}
