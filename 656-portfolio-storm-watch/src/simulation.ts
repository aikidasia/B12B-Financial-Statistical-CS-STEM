import type {
  Allocation,
  AssetKey,
  AssetMeta,
  BenchmarkResult,
  DecisionRecord,
  HistoryPoint,
  LifeStageConfig,
  LifeStageId,
  PortfolioPreset,
  QuarterWeather,
  ScreenState,
  SimulationSnapshot,
  StormDecisionType,
  WeatherRegime,
} from './types';

export const STARTING_CAPITAL = 100_000;
export const TOTAL_YEARS = 20;
export const QUARTERS_PER_YEAR = 4;
export const TOTAL_QUARTERS = TOTAL_YEARS * QUARTERS_PER_YEAR; // 80

export const ASSET_KEYS: AssetKey[] = ['cash', 'singleStock', 'bonds', 'indexFund'];

export const ASSET_META: Record<AssetKey, AssetMeta> = {
  cash: {
    key: 'cash',
    label: 'Cash (Under Mattress)',
    shortLabel: 'Cash',
    color: '#94a3b8',
    glow: 'rgba(148, 163, 184, 0.45)',
    riskTag: 'Inflation Risk',
    summary: '0% nominal return. Feels safe, but inflation silently erodes purchasing power.',
  },
  singleStock: {
    key: 'singleStock',
    label: 'Single-Stock Gamble',
    shortLabel: 'Single Stock',
    color: '#f43f5e',
    glow: 'rgba(244, 63, 94, 0.5)',
    riskTag: 'Extreme Risk',
    summary: 'Explosive upside in booms, but catastrophic drawdown risk in crashes or company shocks.',
  },
  bonds: {
    key: 'bonds',
    label: 'Bond-Heavy Shield',
    shortLabel: 'Bonds',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.5)',
    riskTag: 'Rate Sensitive',
    summary: 'Steady yield that cushions stock crashes, but dips during sudden interest rate spikes.',
  },
  indexFund: {
    key: 'indexFund',
    label: 'Diversified Index Mix',
    shortLabel: 'Index Fund',
    color: '#10b981',
    glow: 'rgba(16, 185, 129, 0.5)',
    riskTag: 'Balanced Growth',
    summary: 'Broad market ownership with moderate volatility and resilient long-term compounding.',
  },
};

export const PORTFOLIO_PRESETS: PortfolioPreset[] = [
  {
    id: 'cash_mattress',
    name: 'Cash Mattress',
    shortName: 'Cash',
    tagline: '100% Cash — zero volatility, steady inflation erosion',
    allocation: { cash: 100, singleStock: 0, bonds: 0, indexFund: 0 },
    color: '#94a3b8',
  },
  {
    id: 'single_stock',
    name: 'Single-Stock Gamble',
    shortName: 'Single Stock',
    tagline: '85% Single Stock, 15% Cash — boom-or-bust volatility',
    allocation: { cash: 15, singleStock: 85, bonds: 0, indexFund: 0 },
    color: '#f43f5e',
  },
  {
    id: 'bond_shield',
    name: 'Bond Shield',
    shortName: 'Bond Shield',
    tagline: '75% Bonds, 15% Index, 10% Cash — defensive cushion',
    allocation: { cash: 10, singleStock: 0, bonds: 75, indexFund: 15 },
    color: '#38bdf8',
  },
  {
    id: 'diversified_index',
    name: 'Diversified Index',
    shortName: 'Index Mix',
    tagline: '70% Index, 20% Bonds, 10% Cash — resilient compounding',
    allocation: { cash: 10, singleStock: 0, bonds: 20, indexFund: 70 },
    color: '#10b981',
  },
];

export const LIFE_STAGES: Record<LifeStageId, LifeStageConfig> = {
  age25: {
    id: 'age25',
    startAge: 25,
    endAge: 45,
    label: 'Age 25 — Long Horizon',
    shortLabel: 'Age 25 → 45',
    annualCashflowReal: 2400, // +$600/qtr real savings contribution
    description: 'Accumulation phase (+$2.4k/yr real savings). Time is on your side to ride out crashes.',
  },
  age60: {
    id: 'age60',
    startAge: 60,
    endAge: 80,
    label: 'Age 60 — Near Retirement',
    shortLabel: 'Age 60 → 80',
    annualCashflowReal: -3600, // -$900/qtr real living withdrawal
    description: 'Withdrawal phase (-$3.6k/yr real). Early crashes hurt more—sequence-of-returns risk matters.',
  },
};

export const REGIME_META: Record<
  WeatherRegime,
  { label: string; color: string; bg: string; icon: string }
> = {
  calm: {
    label: 'Steady Trade Winds',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.14)',
    icon: '◎',
  },
  bull: {
    label: 'Emerald Bull Breeze',
    color: '#10b981',
    bg: 'rgba(16, 185, 129, 0.16)',
    icon: '▲',
  },
  inflation: {
    label: 'Amber Inflation Haze',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.16)',
    icon: '☀',
  },
  rate_shock: {
    label: 'Icy Rate Shock',
    color: '#60a5fa',
    bg: 'rgba(96, 165, 250, 0.18)',
    icon: '❄',
  },
  crash: {
    label: 'Crimson Crash Storm',
    color: '#f43f5e',
    bg: 'rgba(244, 63, 94, 0.2)',
    icon: '⚡',
  },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function cloneAllocation(a: Allocation): Allocation {
  return {
    cash: a.cash,
    singleStock: a.singleStock,
    bonds: a.bonds,
    indexFund: a.indexFund,
  };
}

/**
 * Adjusts one asset slice to `newValue` (0..100) and proportionally redistributes
 * the remaining percentage across the other 3 slices so the sum is always exactly 100.
 */
export function rebalanceAllocationSlider(
  current: Allocation,
  changedKey: AssetKey,
  newValue: number
): Allocation {
  const targetVal = Math.round(clamp(newValue, 0, 100));
  const others = ASSET_KEYS.filter((k) => k !== changedKey);
  const remaining = 100 - targetVal;
  const otherSum = others.reduce((acc, k) => acc + current[k], 0);

  const next = cloneAllocation(current);
  next[changedKey] = targetVal;

  if (remaining === 0) {
    for (const k of others) next[k] = 0;
    return next;
  }

  if (otherSum <= 0) {
    // Distribute evenly among other slices
    const base = Math.floor(remaining / others.length);
    let leftover = remaining - base * others.length;
    for (const k of others) {
      next[k] = base + (leftover > 0 ? 1 : 0);
      if (leftover > 0) leftover--;
    }
    return next;
  }

  // Proportional scaling with largest-remainder rounding
  const exact = others.map((k) => ({
    key: k,
    raw: (current[k] / otherSum) * remaining,
  }));
  let floorSum = 0;
  for (const item of exact) {
    const fl = Math.floor(item.raw);
    next[item.key] = fl;
    floorSum += fl;
  }
  let diff = remaining - floorSum;
  exact.sort((a, b) => (b.raw - Math.floor(b.raw)) - (a.raw - Math.floor(a.raw)));
  for (let i = 0; i < diff; i++) {
    next[exact[i % exact.length].key] += 1;
  }
  return next;
}

export function matchPresetId(alloc: Allocation): string | null {
  for (const p of PORTFOLIO_PRESETS) {
    if (
      Math.abs(p.allocation.cash - alloc.cash) <= 1 &&
      Math.abs(p.allocation.singleStock - alloc.singleStock) <= 1 &&
      Math.abs(p.allocation.bonds - alloc.bonds) <= 1 &&
      Math.abs(p.allocation.indexFund - alloc.indexFund) <= 1
    ) {
      return p.id;
    }
  }
  return null;
}

/**
 * Generates an engaging, educationally sound 20-year (80-quarter) market-weather sequence
 * featuring distinct regimes: Bull Booms, Inflation Spikes, Interest Rate Shocks, and Market Crashes.
 */
export function generateWeatherTimeline(seed: number): QuarterWeather[] {
  const rng = mulberry32(seed);
  const randRange = (lo: number, hi: number) => lo + rng() * (hi - lo);

  // Scripted macro-weather arcs over 80 quarters with seeded variation in timing & magnitude
  const timeline: QuarterWeather[] = [];

  // Slightly vary event start quarters based on seed so replays feel fresh
  const crash1Start = 12 + Math.floor(rng() * 4); // ~Year 4
  const inflationStart = 28 + Math.floor(rng() * 4); // ~Year 8
  const rateShockStart = inflationStart + 5; // ~Year 9-10
  const crash2Start = 52 + Math.floor(rng() * 5); // ~Year 14

  for (let q = 0; q < TOTAL_QUARTERS; q++) {
    const year = Math.floor(q / QUARTERS_PER_YEAR) + 1;
    const quarter = (q % QUARTERS_PER_YEAR) + 1;

    let regime: WeatherRegime = 'calm';
    let headline = 'Steady Market Currents';
    let subtitle = 'Moderate economic growth with normal inflation (~2.5%).';
    let annualInf = randRange(0.021, 0.031);
    let rCash = 0;
    let rSingle = randRange(-0.04, 0.085);
    let rBonds = randRange(0.007, 0.015);
    let rIndex = randRange(0.012, 0.034);
    let isStormTrigger = false;
    let stormTitle: string | undefined;
    let stormPrompt: string | undefined;
    let stormType: 'crash' | 'inflation' | 'rate_shock' | undefined;

    if (q >= 4 && q < crash1Start) {
      regime = 'bull';
      headline = 'Emerald Bull Market Breeze';
      subtitle = 'Strong earnings momentum lifts equities; single stocks surge.';
      annualInf = randRange(0.022, 0.034);
      rSingle = randRange(0.05, 0.14);
      rBonds = randRange(0.006, 0.014);
      rIndex = randRange(0.028, 0.056);
    } else if (q >= crash1Start && q < crash1Start + 4) {
      regime = 'crash';
      headline = 'Crimson Market Crash';
      subtitle = 'Credit freeze triggers a sharp selloff; investors flee to bonds.';
      annualInf = randRange(0.012, 0.022);
      rSingle = randRange(-0.24, -0.14);
      rBonds = randRange(0.018, 0.036);
      rIndex = randRange(-0.11, -0.065);
      if (q === crash1Start + 1) {
        isStormTrigger = true;
        stormType = 'crash';
        stormTitle = 'STORM ALERT: Tech & Credit Crash';
        stormPrompt =
          'Equities are tumbling fast as panic spreads across the trading floor. Bonds are holding steady. How do you respond?';
      }
    } else if (q >= crash1Start + 4 && q < inflationStart) {
      regime = 'bull';
      headline = 'Post-Storm Recovery Rally';
      subtitle = 'Discounted equities rebound strongly as confidence returns.';
      annualInf = randRange(0.02, 0.032);
      rSingle = randRange(0.04, 0.13);
      rBonds = randRange(0.006, 0.015);
      rIndex = randRange(0.032, 0.062);
    } else if (q >= inflationStart && q < rateShockStart) {
      regime = 'inflation';
      headline = 'Amber Inflation Spike';
      subtitle = 'Consumer prices surge above 7%/yr—cash purchasing power shrinks rapidly!';
      annualInf = randRange(0.068, 0.092);
      rSingle = randRange(-0.05, 0.07);
      rBonds = randRange(-0.018, 0.004);
      rIndex = randRange(0.005, 0.032);
    } else if (q >= rateShockStart && q < rateShockStart + 4) {
      regime = 'rate_shock';
      headline = 'Icy Interest Rate Shock';
      subtitle = 'Central bank hikes rates aggressively to cool inflation; bond prices dip.';
      annualInf = randRange(0.045, 0.064);
      rSingle = randRange(-0.14, -0.04);
      rBonds = randRange(-0.048, -0.026);
      rIndex = randRange(-0.055, -0.015);
      if (q === rateShockStart + 1) {
        isStormTrigger = true;
        stormType = 'rate_shock';
        stormTitle = 'STORM ALERT: Interest Rate Shock';
        stormPrompt =
          'Rapid central bank rate hikes are pressuring both bonds and high-valuation stocks while inflation stays elevated. What is your move?';
      }
    } else if (q >= crash2Start && q < crash2Start + 4) {
      regime = 'crash';
      headline = 'Global Recession & Earnings Shock';
      subtitle = 'Single-stock flagship suffers an earnings collapse amid broad recession.';
      annualInf = randRange(0.018, 0.032);
      rSingle = randRange(-0.28, -0.16);
      rBonds = randRange(0.02, 0.038);
      rIndex = randRange(-0.105, -0.058);
      if (q === crash2Start + 1) {
        isStormTrigger = true;
        stormType = 'crash';
        stormTitle = 'STORM ALERT: Recession & Stock Shock';
        stormPrompt =
          'A severe recession plus a flagship company scandal is hammering concentrated stocks. Will you panic-sell to cash, hold steady, or buy the dip?';
      }
    } else if (q >= crash2Start + 4 && q < crash2Start + 12) {
      regime = 'bull';
      headline = 'Long-Horizon Expansion';
      subtitle = 'Broad innovation cycle rewards diversified portfolios with steady compounding.';
      annualInf = randRange(0.022, 0.032);
      rSingle = randRange(0.02, 0.11);
      rBonds = randRange(0.009, 0.017);
      rIndex = randRange(0.028, 0.054);
    }

    timeline.push({
      quarterIndex: q,
      year,
      quarter,
      regime,
      headline,
      subtitle,
      annualizedInflation: annualInf,
      returns: {
        cash: rCash,
        singleStock: rSingle,
        bonds: rBonds,
        indexFund: rIndex,
      },
      isStormTrigger,
      stormTitle,
      stormPrompt,
      stormType,
    });
  }

  return timeline;
}

interface PortfolioTracker {
  holdings: Record<AssetKey, number>;
  peakReal: number;
  maxDrawdownPct: number;
}

function createTracker(alloc: Allocation, capital: number): PortfolioTracker {
  return {
    holdings: {
      cash: (alloc.cash / 100) * capital,
      singleStock: (alloc.singleStock / 100) * capital,
      bonds: (alloc.bonds / 100) * capital,
      indexFund: (alloc.indexFund / 100) * capital,
    },
    peakReal: capital,
    maxDrawdownPct: 0,
  };
}

function totalNominal(holdings: Record<AssetKey, number>): number {
  return holdings.cash + holdings.singleStock + holdings.bonds + holdings.indexFund;
}

function allocationFromHoldings(holdings: Record<AssetKey, number>): Allocation {
  const tot = totalNominal(holdings);
  if (tot <= 0.01) {
    return { cash: 100, singleStock: 0, bonds: 0, indexFund: 0 };
  }
  const raw = ASSET_KEYS.map((k) => ({ key: k, val: (holdings[k] / tot) * 100 }));
  const res: Allocation = { cash: 0, singleStock: 0, bonds: 0, indexFund: 0 };
  let sum = 0;
  for (const item of raw) {
    res[item.key] = Math.floor(item.val);
    sum += res[item.key];
  }
  raw.sort((a, b) => (b.val - Math.floor(b.val)) - (a.val - Math.floor(a.val)));
  for (let i = 0; i < 100 - sum; i++) {
    res[raw[i].key] += 1;
  }
  return res;
}

function applyQuarterToTracker(
  tracker: PortfolioTracker,
  weather: QuarterWeather,
  cpiAfter: number,
  quarterlyRealCashflow: number,
  rebalanceTarget?: Allocation
): { nominal: number; real: number } {
  // 1. Apply quarterly asset returns
  for (const k of ASSET_KEYS) {
    tracker.holdings[k] = Math.max(0, tracker.holdings[k] * (1 + weather.returns[k]));
  }

  // 2. Apply life-stage cashflow (inflation-adjusted contribution or retirement withdrawal)
  const nominalCashflow = quarterlyRealCashflow * cpiAfter;
  const currentTotal = totalNominal(tracker.holdings);

  if (nominalCashflow > 0) {
    // Contribute according to target (or current weights)
    const weights = rebalanceTarget ?? allocationFromHoldings(tracker.holdings);
    for (const k of ASSET_KEYS) {
      tracker.holdings[k] += nominalCashflow * (weights[k] / 100);
    }
  } else if (nominalCashflow < 0 && currentTotal > 0) {
    // Withdraw proportionally across holdings
    const withdrawAmt = Math.min(currentTotal, Math.abs(nominalCashflow));
    const scale = (currentTotal - withdrawAmt) / currentTotal;
    for (const k of ASSET_KEYS) {
      tracker.holdings[k] *= scale;
    }
  }

  // 3. Optional periodic rebalance (used for benchmark diversified/bond portfolios annually)
  if (rebalanceTarget) {
    const tot = totalNominal(tracker.holdings);
    for (const k of ASSET_KEYS) {
      tracker.holdings[k] = tot * (rebalanceTarget[k] / 100);
    }
  }

  const nom = totalNominal(tracker.holdings);
  const real = nom / cpiAfter;
  if (real > tracker.peakReal) {
    tracker.peakReal = real;
  }
  if (tracker.peakReal > 0) {
    const dd = ((tracker.peakReal - real) / tracker.peakReal) * 100;
    if (dd > tracker.maxDrawdownPct) {
      tracker.maxDrawdownPct = dd;
    }
  }
  return { nominal: nom, real };
}

export class MarketSimulator {
  private seed: number;
  private screen: ScreenState = 'title';
  private lifeStage: LifeStageId = 'age25';
  private timeline: QuarterWeather[] = [];
  private quarterIndex = 0;
  private isPlaying = false;
  private speed: 1 | 2 = 1;
  private cpi = 1.0;

  private targetAllocation: Allocation = cloneAllocation(PORTFOLIO_PRESETS[3].allocation);
  private playerTracker: PortfolioTracker = createTracker(this.targetAllocation, STARTING_CAPITAL);
  private benchmarkTrackers: Record<string, PortfolioTracker> = {};

  private history: HistoryPoint[] = [];
  private decisions: DecisionRecord[] = [];
  private panicSoldCount = 0;
  private rebalancedCount = 0;
  private accumulatorSec = 0;

  constructor(seed = 202604) {
    this.seed = seed;
    this.reset(this.lifeStage, this.targetAllocation, seed, 'title');
  }

  public reset(
    stage: LifeStageId = this.lifeStage,
    allocation: Allocation = this.targetAllocation,
    newSeed?: number,
    nextScreen: ScreenState = 'playing'
  ): void {
    if (newSeed !== undefined) {
      this.seed = newSeed;
    }
    this.lifeStage = stage;
    this.screen = nextScreen;
    this.timeline = generateWeatherTimeline(this.seed);
    this.quarterIndex = 0;
    this.isPlaying = false;
    this.cpi = 1.0;
    this.accumulatorSec = 0;
    this.targetAllocation = cloneAllocation(allocation);
    this.playerTracker = createTracker(this.targetAllocation, STARTING_CAPITAL);
    this.decisions = [];
    this.panicSoldCount = 0;
    this.rebalancedCount = 0;

    this.benchmarkTrackers = {};
    for (const preset of PORTFOLIO_PRESETS) {
      this.benchmarkTrackers[preset.id] = createTracker(preset.allocation, STARTING_CAPITAL);
    }

    const startAge = LIFE_STAGES[this.lifeStage].startAge;
    this.history = [
      {
        quarterIndex: 0,
        yearFraction: 0,
        age: startAge,
        nominal: STARTING_CAPITAL,
        real: STARTING_CAPITAL,
        cpi: 1.0,
        regime: 'calm',
      },
    ];
  }

  public setLifeStage(stage: LifeStageId): void {
    if (this.quarterIndex === 0) {
      this.lifeStage = stage;
      this.history[0].age = LIFE_STAGES[stage].startAge;
    } else {
      this.reset(stage, this.targetAllocation, this.seed, this.screen === 'title' ? 'title' : 'playing');
    }
  }

  public startFromTitle(stage?: LifeStageId): void {
    if (stage) {
      this.lifeStage = stage;
    }
    this.reset(this.lifeStage, this.targetAllocation, this.seed, 'playing');
    this.isPlaying = true;
  }

  public setTargetAllocation(alloc: Allocation, applyImmediately = true): void {
    this.targetAllocation = cloneAllocation(alloc);
    if (applyImmediately) {
      const tot = totalNominal(this.playerTracker.holdings);
      for (const k of ASSET_KEYS) {
        this.playerTracker.holdings[k] = tot * (this.targetAllocation[k] / 100);
      }
    }
  }

  public applyPreset(presetId: string): void {
    const found = PORTFOLIO_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    this.setTargetAllocation(found.allocation, true);
  }

  public setPlaying(playing: boolean): void {
    if (this.screen === 'gameover' || this.screen === 'storm') {
      this.isPlaying = false;
      return;
    }
    this.isPlaying = playing;
  }

  public setSpeed(speed: 1 | 2): void {
    this.speed = speed;
  }

  public tick(dtSeconds: number): {
    advancedQuarter: boolean;
    triggeredStorm: boolean;
    finished: boolean;
    regimeChanged: WeatherRegime | null;
  } {
    if (this.screen !== 'playing' || !this.isPlaying) {
      return { advancedQuarter: false, triggeredStorm: false, finished: false, regimeChanged: null };
    }
    // 1x = 0.65s per quarter (~2.6s/yr, ~52s full 20-year run), 2x = 0.32s per quarter
    const secPerQuarter = this.speed === 2 ? 0.32 : 0.65;
    this.accumulatorSec += dtSeconds;

    let advancedQuarter = false;
    let triggeredStorm = false;
    let finished = false;
    let regimeChanged: WeatherRegime | null = null;

    while (this.accumulatorSec >= secPerQuarter && this.screen === 'playing' && this.isPlaying) {
      this.accumulatorSec -= secPerQuarter;
      const stepRes = this.advanceQuarter();
      if (stepRes.advanced) advancedQuarter = true;
      if (stepRes.regimeChanged) regimeChanged = stepRes.regimeChanged;
      if (stepRes.triggeredStorm) {
        triggeredStorm = true;
        break;
      }
      if (stepRes.finished) {
        finished = true;
        break;
      }
    }
    return { advancedQuarter, triggeredStorm, finished, regimeChanged };
  }

  public stepOneYear(): {
    triggeredStorm: boolean;
    finished: boolean;
    regimeChanged: WeatherRegime | null;
  } {
    if (this.screen === 'title') {
      this.screen = 'playing';
    }
    if (this.screen !== 'playing') {
      return { triggeredStorm: false, finished: false, regimeChanged: null };
    }
    let triggeredStorm = false;
    let finished = false;
    let regimeChanged: WeatherRegime | null = null;
    for (let i = 0; i < QUARTERS_PER_YEAR; i++) {
      const res = this.advanceQuarter();
      if (res.regimeChanged) regimeChanged = res.regimeChanged;
      if (res.triggeredStorm) {
        triggeredStorm = true;
        break;
      }
      if (res.finished) {
        finished = true;
        break;
      }
    }
    return { triggeredStorm, finished, regimeChanged };
  }

  private advanceQuarter(): {
    advanced: boolean;
    triggeredStorm: boolean;
    finished: boolean;
    regimeChanged: WeatherRegime | null;
  } {
    if (this.quarterIndex >= TOTAL_QUARTERS) {
      this.screen = 'gameover';
      this.isPlaying = false;
      return { advanced: false, triggeredStorm: false, finished: true, regimeChanged: null };
    }

    const prevRegime =
      this.quarterIndex > 0 ? this.timeline[this.quarterIndex - 1].regime : 'calm';
    const weather = this.timeline[this.quarterIndex];
    const quarterlyInflation = Math.pow(1 + weather.annualizedInflation, 0.25) - 1;
    this.cpi *= 1 + quarterlyInflation;

    const stageCfg = LIFE_STAGES[this.lifeStage];
    const quarterlyRealCashflow = stageCfg.annualCashflowReal / QUARTERS_PER_YEAR;

    // Advance player portfolio (no automatic rebalance — player controls rebalancing!)
    const playerRes = applyQuarterToTracker(
      this.playerTracker,
      weather,
      this.cpi,
      quarterlyRealCashflow
    );

    // Advance all 4 benchmark archetypes over the exact same weather quarter
    const isYearEnd = (this.quarterIndex + 1) % QUARTERS_PER_YEAR === 0;
    for (const preset of PORTFOLIO_PRESETS) {
      applyQuarterToTracker(
        this.benchmarkTrackers[preset.id],
        weather,
        this.cpi,
        quarterlyRealCashflow,
        isYearEnd ? preset.allocation : undefined
      );
    }

    this.quarterIndex += 1;
    const yearFraction = this.quarterIndex / QUARTERS_PER_YEAR;
    const age = stageCfg.startAge + yearFraction;

    this.history.push({
      quarterIndex: this.quarterIndex,
      yearFraction,
      age,
      nominal: playerRes.nominal,
      real: playerRes.real,
      cpi: this.cpi,
      regime: weather.regime,
      stormEvent: weather.isStormTrigger,
    });

    const regimeChanged = weather.regime !== prevRegime ? weather.regime : null;

    if (this.quarterIndex >= TOTAL_QUARTERS) {
      this.screen = 'gameover';
      this.isPlaying = false;
      return { advanced: true, triggeredStorm: false, finished: true, regimeChanged };
    }

    if (weather.isStormTrigger) {
      this.screen = 'storm';
      this.isPlaying = false;
      return { advanced: true, triggeredStorm: true, finished: false, regimeChanged };
    }

    return { advanced: true, triggeredStorm: false, finished: false, regimeChanged };
  }

  public resolveStorm(choice: StormDecisionType): void {
    if (this.screen !== 'storm') return;

    const lastIdx = Math.max(0, this.quarterIndex - 1);
    const weather = this.timeline[lastIdx];
    const stageCfg = LIFE_STAGES[this.lifeStage];
    const currentAge = Math.floor(stageCfg.startAge + this.quarterIndex / QUARTERS_PER_YEAR);
    const currentReal = totalNominal(this.playerTracker.holdings) / this.cpi;

    if (choice === 'panic_sell') {
      this.panicSoldCount += 1;
      const cashOnly: Allocation = { cash: 100, singleStock: 0, bonds: 0, indexFund: 0 };
      this.setTargetAllocation(cashOnly, true);
    } else if (choice === 'rebalance') {
      this.rebalancedCount += 1;
      // If player was 100% cash, rebalancing shifts into a disciplined diversified mix; otherwise back to targetAllocation
      if (this.targetAllocation.cash >= 95) {
        this.setTargetAllocation(PORTFOLIO_PRESETS[3].allocation, true);
      } else {
        this.setTargetAllocation(this.targetAllocation, true);
      }
    }
    // 'ride_out' leaves drifted holdings untouched

    const lastPoint = this.history[this.history.length - 1];
    if (lastPoint) {
      lastPoint.decision = choice;
    }

    this.decisions.push({
      year: weather.year,
      age: currentAge,
      stormTitle: weather.stormTitle ?? weather.headline,
      choice,
      realValueAtDecision: currentReal,
    });

    this.screen = 'playing';
    this.isPlaying = true;
  }

  public getSnapshot(): SimulationSnapshot {
    const stageCfg = LIFE_STAGES[this.lifeStage];
    const currentIdx = clamp(this.quarterIndex === 0 ? 0 : this.quarterIndex - 1, 0, TOTAL_QUARTERS - 1);
    const currentWeather = this.timeline[currentIdx];
    const nom = totalNominal(this.playerTracker.holdings);
    const real = nom / this.cpi;
    const realReturnPct = ((real - STARTING_CAPITAL) / STARTING_CAPITAL) * 100;
    const currentAlloc = allocationFromHoldings(this.playerTracker.holdings);

    const benchmarks: BenchmarkResult[] = PORTFOLIO_PRESETS.map((preset) => {
      const tr = this.benchmarkTrackers[preset.id];
      const bNom = totalNominal(tr.holdings);
      const bReal = bNom / this.cpi;
      return {
        presetId: preset.id,
        name: preset.name,
        color: preset.color,
        finalNominal: bNom,
        finalReal: bReal,
        realReturnPct: ((bReal - STARTING_CAPITAL) / STARTING_CAPITAL) * 100,
        maxDrawdownPct: tr.maxDrawdownPct,
      };
    });

    return {
      screen: this.screen,
      lifeStage: this.lifeStage,
      startAge: stageCfg.startAge,
      currentAge: stageCfg.startAge + this.quarterIndex / QUARTERS_PER_YEAR,
      quarterIndex: this.quarterIndex,
      totalQuarters: TOTAL_QUARTERS,
      year: Math.min(TOTAL_YEARS, Math.floor(this.quarterIndex / QUARTERS_PER_YEAR)),
      isPlaying: this.isPlaying,
      speed: this.speed,
      startingCapital: STARTING_CAPITAL,
      nominalValue: nom,
      realValue: real,
      realReturnPct,
      cpi: this.cpi,
      cumulativeInflationPct: (this.cpi - 1) * 100,
      annualizedInflationPct: currentWeather.annualizedInflation * 100,
      maxDrawdownPct: this.playerTracker.maxDrawdownPct,
      peakRealValue: this.playerTracker.peakReal,
      currentAllocation: currentAlloc,
      targetAllocation: cloneAllocation(this.targetAllocation),
      activePresetId: matchPresetId(this.targetAllocation),
      currentWeather,
      history: this.history,
      decisions: this.decisions,
      panicSoldCount: this.panicSoldCount,
      rebalancedCount: this.rebalancedCount,
      benchmarks,
      seed: this.seed,
    };
  }
}
