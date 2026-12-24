import type {
  CompoundingFrequency,
  MilestoneEvent,
  MonthPoint,
  PresetScenario,
  RateShockEvent,
  VaultConfig,
} from './types';

export const BASE_AGE = 22;
export const TOTAL_YEARS = 40;
export const TOTAL_MONTHS = TOTAL_YEARS * 12;

export const DEFAULT_VAULT_A: VaultConfig = {
  id: 'A',
  name: 'Vault A',
  subtitle: 'Early Saver',
  monthlyDeposit: 250,
  apy: 8.0,
  frequency: 'monthly',
  startAge: 22,
  color: '#22d3ee',
  glowColor: 'rgba(34, 211, 238, 0.55)',
};

export const DEFAULT_VAULT_B: VaultConfig = {
  id: 'B',
  name: 'Vault B',
  subtitle: 'Late High-Earner',
  monthlyDeposit: 550,
  apy: 8.0,
  frequency: 'monthly',
  startAge: 32,
  color: '#f59e0b',
  glowColor: 'rgba(245, 158, 11, 0.55)',
};

export const PRESETS: PresetScenario[] = [
  {
    id: 'classic',
    label: 'Early vs. Late',
    shortLabel: 'Early vs Late',
    description:
      'Vault A invests $250/mo starting at Age 22. Vault B invests $550/mo starting 10 years later at Age 32.',
    vaultA: {
      monthlyDeposit: 250,
      apy: 8.0,
      frequency: 'monthly',
      startAge: 22,
    },
    vaultB: {
      monthlyDeposit: 550,
      apy: 8.0,
      frequency: 'monthly',
      startAge: 32,
    },
    showSimple: false,
    showPrincipal: true,
    rateShocksEnabled: false,
    targetWealth: 750000,
  },
  {
    id: 'shock',
    label: 'Rate Drop Shock',
    shortLabel: 'Rate Shock',
    description:
      'Sudden APY drops strike at Year 14 and Year 26. Recalibrate deposits mid-race to hit the $800K target.',
    vaultA: {
      monthlyDeposit: 300,
      apy: 9.0,
      frequency: 'monthly',
      startAge: 22,
    },
    vaultB: {
      monthlyDeposit: 600,
      apy: 9.0,
      frequency: 'monthly',
      startAge: 32,
    },
    showSimple: false,
    showPrincipal: true,
    rateShocksEnabled: true,
    targetWealth: 800000,
  },
  {
    id: 'simple_vs_compound',
    label: 'Simple vs. Compound',
    shortLabel: 'Simple vs Comp',
    description:
      'Compare exponential compound curves directly against linear simple-interest trajectories over 40 years.',
    vaultA: {
      monthlyDeposit: 250,
      apy: 9.0,
      frequency: 'monthly',
      startAge: 22,
    },
    vaultB: {
      monthlyDeposit: 250,
      apy: 6.0,
      frequency: 'monthly',
      startAge: 22,
    },
    showSimple: true,
    showPrincipal: true,
    rateShocksEnabled: false,
    targetWealth: 900000,
  },
  {
    id: 'frequency',
    label: 'Daily vs. Annual',
    shortLabel: 'Daily vs Annual',
    description:
      'Identical $400/mo deposits and 10% APY, but Vault A compounds daily while Vault B compounds annually.',
    vaultA: {
      monthlyDeposit: 400,
      apy: 10.0,
      frequency: 'daily',
      startAge: 22,
    },
    vaultB: {
      monthlyDeposit: 400,
      apy: 10.0,
      frequency: 'annual',
      startAge: 22,
    },
    showSimple: false,
    showPrincipal: false,
    rateShocksEnabled: false,
    targetWealth: 1800000,
  },
];

export function createDefaultShocks(): RateShockEvent[] {
  return [
    {
      id: 'shock_14',
      year: 14,
      deltaApy: -2.5,
      headline: 'MARKET RATE SHOCK (-2.5% APY)',
      description:
        'Central bank rate cut lowered market yields by 2.5%. Boost your monthly deposit or switch to Daily compounding to protect your 40-year target!',
      triggered: false,
      resolved: false,
    },
    {
      id: 'shock_26',
      year: 26,
      deltaApy: -1.5,
      headline: 'LATE-CYCLE YIELD DROP (-1.5% APY)',
      description:
        'A second yield compression cut another 1.5% off APY. Notice how early compounding cushions the blow compared to late contributions.',
      triggered: false,
      resolved: false,
    },
  ];
}

export function ruleOf72(apy: number): number {
  return 72 / Math.max(0.5, apy);
}

export function frequencyLabel(freq: CompoundingFrequency): string {
  switch (freq) {
    case 'annual':
      return 'Annual (1×)';
    case 'quarterly':
      return 'Quarterly (4×)';
    case 'monthly':
      return 'Monthly (12×)';
    case 'daily':
      return 'Daily (365×)';
  }
}

function getEffectiveApyAtMonth(
  baseApy: number,
  month: number,
  shocks: RateShockEvent[],
  shocksEnabled: boolean
): number {
  if (!shocksEnabled) return baseApy;
  let apy = baseApy;
  for (const s of shocks) {
    if (month >= s.year * 12) {
      apy += s.deltaApy;
    }
  }
  return Math.max(1.0, Math.min(15.0, apy));
}

export function computeVaultSeries(
  config: VaultConfig,
  shocks: RateShockEvent[],
  shocksEnabled: boolean
): MonthPoint[] {
  const points: MonthPoint[] = [];
  const startMonth = Math.max(0, Math.round((config.startAge - BASE_AGE) * 12));

  let balance = 0;
  let principal = 0;
  let simpleInterestAccum = 0;
  let pendingPeriodInterest = 0;

  for (let m = 0; m <= TOTAL_MONTHS; m++) {
    const year = m / 12;
    const age = BASE_AGE + year;
    const effectiveApy = getEffectiveApyAtMonth(
      config.apy,
      m,
      shocks,
      shocksEnabled
    );
    const r = effectiveApy / 100;

    if (m > 0 && m > startMonth) {
      // Monthly deposit at start of each active month
      const dep = config.monthlyDeposit;
      principal += dep;
      balance += dep;

      // Simple interest accrues linearly on principal only
      simpleInterestAccum += principal * (r / 12);

      // Compound interest based on selected compounding frequency
      if (config.frequency === 'daily') {
        const monthlyFactor = Math.pow(1 + r / 365, 365 / 12) - 1;
        balance += balance * monthlyFactor;
      } else if (config.frequency === 'monthly') {
        balance += balance * (r / 12);
      } else if (config.frequency === 'quarterly') {
        pendingPeriodInterest += balance * (r / 12);
        if ((m - startMonth) % 3 === 0) {
          balance += pendingPeriodInterest;
          pendingPeriodInterest = 0;
        }
      } else {
        // Annual compounding
        pendingPeriodInterest += balance * (r / 12);
        if ((m - startMonth) % 12 === 0) {
          balance += pendingPeriodInterest;
          pendingPeriodInterest = 0;
        }
      }
    }

    const displayBalance = balance + pendingPeriodInterest;
    const interest = Math.max(0, displayBalance - principal);
    const simpleBalance = principal + simpleInterestAccum;

    points.push({
      month: m,
      year,
      age,
      balance: displayBalance,
      principal,
      interest,
      simpleBalance,
      effectiveApy,
    });
  }

  return points;
}

export function detectMilestones(
  seriesA: MonthPoint[],
  seriesB: MonthPoint[],
  configA: VaultConfig,
  configB: VaultConfig,
  shocks: RateShockEvent[],
  shocksEnabled: boolean
): MilestoneEvent[] {
  const events: MilestoneEvent[] = [];

  // 1. Rule-of-72 doubling milestones for each vault
  const addDoublings = (series: MonthPoint[], cfg: VaultConfig) => {
    const startYear = Math.max(0, cfg.startAge - BASE_AGE);
    const doubleYears = ruleOf72(cfg.apy);
    for (let k = 1; k <= 4; k++) {
      const targetYear = startYear + doubleYears * k;
      const month = Math.round(targetYear * 12);
      if (month > 0 && month <= TOTAL_MONTHS) {
        const pt = series[month];
        const mult = Math.pow(2, k);
        events.push({
          id: `double_${cfg.id}_${k}`,
          month,
          year: pt.year,
          age: pt.age,
          vaultId: cfg.id,
          type: 'doubling',
          label: `${cfg.name} Rule-of-72 ${mult}× Doubling`,
          shortLabel: `${cfg.id} ${mult}×`,
          value: pt.balance,
          detail: `At ${cfg.apy.toFixed(1)}% APY, Rule of 72 predicts doubling every ${doubleYears.toFixed(1)} yrs. Balance reached ${formatCurrency(pt.balance)}.`,
          color: cfg.color,
        });
      }
    }
  };

  addDoublings(seriesA, configA);
  addDoublings(seriesB, configB);

  // 2. Compound Interest > Principal crossover for each vault
  const addInterestCrossover = (series: MonthPoint[], cfg: VaultConfig) => {
    for (let m = 12; m <= TOTAL_MONTHS; m++) {
      const pt = series[m];
      if (pt.principal > 0 && pt.interest >= pt.principal) {
        events.push({
          id: `int_cross_${cfg.id}`,
          month: m,
          year: pt.year,
          age: pt.age,
          vaultId: cfg.id,
          type: 'interest_crossover',
          label: `${cfg.name}: Interest > Principal`,
          shortLabel: `★ ${cfg.id} INT>PRIN`,
          value: pt.balance,
          detail: `Earned interest (${formatCurrency(pt.interest)}) just surpassed total deposits (${formatCurrency(pt.principal)})! Compounding is now doing the heavy lifting.`,
          color: '#10b981',
        });
        break;
      }
    }
  };

  addInterestCrossover(seriesA, configA);
  addInterestCrossover(seriesB, configB);

  // 3. Vault A vs Vault B crossover
  const bothStartMonth =
    Math.max(configA.startAge - BASE_AGE, configB.startAge - BASE_AGE) * 12;
  let prevDiff = 0;
  for (let m = Math.max(1, bothStartMonth + 1); m <= TOTAL_MONTHS; m++) {
    const diff = seriesA[m].balance - seriesB[m].balance;
    if (m > bothStartMonth + 1 && prevDiff !== 0) {
      if ((prevDiff > 0 && diff <= 0) || (prevDiff < 0 && diff >= 0)) {
        const leader = diff >= 0 ? 'Vault A' : 'Vault B';
        const ptA = seriesA[m];
        events.push({
          id: `vault_cross_${m}`,
          month: m,
          year: ptA.year,
          age: ptA.age,
          vaultId: 'BOTH',
          type: 'vault_crossover',
          label: `Vault Crossover (${leader} Leads)`,
          shortLabel: '⚡ CROSSOVER',
          value: ptA.balance,
          detail: `At Year ${ptA.year.toFixed(1)} (Age ${Math.round(ptA.age)}), the two trajectories crossed at ${formatCurrency(ptA.balance)}!`,
          color: '#34d399',
        });
        break;
      }
    }
    prevDiff = diff;
  }

  // 4. Rate shock markers
  if (shocksEnabled) {
    for (const s of shocks) {
      const m = s.year * 12;
      if (m > 0 && m <= TOTAL_MONTHS) {
        events.push({
          id: s.id,
          month: m,
          year: s.year,
          age: BASE_AGE + s.year,
          vaultId: 'BOTH',
          type: 'rate_shock',
          label: s.headline,
          shortLabel: `⚠ ${s.deltaApy}% APY`,
          value: Math.max(seriesA[m].balance, seriesB[m].balance),
          detail: s.description,
          color: '#fb7185',
        });
      }
    }
  }

  events.sort((a, b) => a.month - b.month);
  return events;
}

export function formatCurrency(value: number, compact = false): string {
  if (!Number.isFinite(value)) return '$0';
  if (compact) {
    if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
    if (value >= 10_000) return `$${Math.round(value / 1_000)}K`;
    if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
    return `$${Math.round(value)}`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}
