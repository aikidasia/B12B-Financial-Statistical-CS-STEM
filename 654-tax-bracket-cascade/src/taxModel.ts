import type { RaisePuzzle, TaxBreakdown, TaxTierConfig, TierFillState } from './types';

export const BASE_STANDARD_DEDUCTION = 14600;
export const HELPER_DEDUCTION_BOOST = 4000;
export const MAX_GROSS_INCOME = 260000;

export const TAX_TIERS: TaxTierConfig[] = [
  {
    id: 'deduction',
    label: 'Std. Deduction',
    shortLabel: '0% DEDUCT',
    rate: 0.0,
    capacity: BASE_STANDARD_DEDUCTION,
    visualCap: BASE_STANDARD_DEDUCTION,
    color: '#10b981',
    colorLight: '#34d399',
    colorGlow: 'rgba(16, 185, 129, 0.45)',
    isDeduction: true,
  },
  {
    id: 'b10',
    label: 'Bracket 1',
    shortLabel: '10%',
    rate: 0.1,
    capacity: 11600,
    visualCap: 11600,
    color: '#0ea5e9',
    colorLight: '#38bdf8',
    colorGlow: 'rgba(14, 165, 233, 0.45)',
  },
  {
    id: 'b12',
    label: 'Bracket 2',
    shortLabel: '12%',
    rate: 0.12,
    capacity: 35550,
    visualCap: 35550,
    color: '#3b82f6',
    colorLight: '#60a5fa',
    colorGlow: 'rgba(59, 130, 246, 0.45)',
  },
  {
    id: 'b22',
    label: 'Bracket 3',
    shortLabel: '22%',
    rate: 0.22,
    capacity: 53375,
    visualCap: 53375,
    color: '#8b5cf6',
    colorLight: '#a78bfa',
    colorGlow: 'rgba(139, 92, 246, 0.45)',
  },
  {
    id: 'b24',
    label: 'Bracket 4',
    shortLabel: '24%',
    rate: 0.24,
    capacity: 91425,
    visualCap: 91425,
    color: '#f59e0b',
    colorLight: '#fbbf24',
    colorGlow: 'rgba(245, 158, 11, 0.45)',
  },
  {
    id: 'b32',
    label: 'Bracket 5',
    shortLabel: '32%',
    rate: 0.32,
    capacity: Infinity,
    visualCap: 55000,
    color: '#f43f5e',
    colorLight: '#fb7185',
    colorGlow: 'rgba(244, 63, 94, 0.45)',
  },
];

export const RAISE_PUZZLES: RaisePuzzle[] = [
  {
    id: 1,
    title: 'First Promotion',
    character: 'Maya · Junior Designer',
    oldGross: 24000,
    newGross: 34000,
    prompt: 'Maya jumped from $24k to $34k, crossing into the 12% bracket! Predict her new Take-Home Pay.',
    mythNote: 'Only the overflow above $26,200 gross is taxed at 12%—her first $14,600 stays 100% tax-free!',
  },
  {
    id: 2,
    title: 'The 22% Cliff Myth',
    character: 'Devon · Lab Tech',
    oldGross: 56000,
    newGross: 68000,
    prompt: 'Devon got a +$12k raise into the 22% bracket. Friends warned he would make less—predict his Take-Home!',
    mythNote: 'His 0%, 10%, and 12% tanks stay locked in! Only the top $6,250 slice is taxed at 22%, so he keeps +$9,935 more.',
  },
  {
    id: 3,
    title: 'Year-End Surge',
    character: 'Elena · Systems Analyst',
    oldGross: 105000,
    newGross: 122000,
    prompt: 'Elena moves from $105k to $122k, spilling into the 24% tank. Predict her new Take-Home Pay!',
    mythNote: 'Even with a surprise bonus inside the 24% bracket, she keeps 76 cents of every bonus dollar!',
    surpriseBonus: {
      amount: 8000,
      title: '+$8,000 Year-End Bonus!',
      triggerDelaySec: 3.2,
      adjustWindowSec: 12.0,
    },
  },
  {
    id: 4,
    title: 'Pre-Tax Shield Test',
    character: 'Marcus · Product Lead',
    oldGross: 62000,
    newGross: 78000,
    prompt: 'Marcus gets a +$16k raise deep in the 22% tier. Tip: activate your Deduction Helper to pull overflow down!',
    mythNote: 'A pre-tax 401(k)/HSA deduction expands your 0% tank and shaves dollars right off your highest marginal tier.',
  },
  {
    id: 5,
    title: 'Executive Leap',
    character: 'Priya · Principal Architect',
    oldGross: 195000,
    newGross: 218000,
    prompt: 'Priya crosses the 32% threshold ($206.5k gross). Watch for a surprise drop—predict her Take-Home Pay!',
    mythNote: 'Crossing into 32% never retroactively taxes the first $206.5k. Her effective rate stays far below 32%!',
    surpriseBonus: {
      amount: 12000,
      title: '+$12,000 Stock Bonus!',
      triggerDelaySec: 3.0,
      adjustWindowSec: 12.0,
    },
  },
  {
    id: 6,
    title: 'Cascade Finale',
    character: 'Alex · Chief Hydro-Economist',
    oldGross: 155000,
    newGross: 230000,
    prompt: 'A massive +$75k promotion spans the 24% and 32% tanks! Nail the final take-home prediction.',
    mythNote: 'Take-home pay rises smoothly at every single dollar of gross income—the tax cliff myth is officially busted!',
    surpriseBonus: {
      amount: 10000,
      title: '+$10,000 Signing Bonus!',
      triggerDelaySec: 3.2,
      adjustWindowSec: 12.0,
    },
  },
];

export function calculateTaxBreakdown(grossIncome: number, bonusDeduction = 0): TaxBreakdown {
  const gross = Math.max(0, grossIncome);
  const standardDeduction = BASE_STANDARD_DEDUCTION;
  const totalDeductionCap = standardDeduction + Math.max(0, bonusDeduction);

  let remaining = gross;
  let totalTax = 0;
  let activeTierIndex = 0;
  const tiers: TierFillState[] = [];

  for (let i = 0; i < TAX_TIERS.length; i++) {
    const tier = TAX_TIERS[i];
    const effectiveCap = tier.isDeduction ? totalDeductionCap : tier.capacity;
    const visualCap = tier.isDeduction ? totalDeductionCap : tier.visualCap;

    const dollarsInTier =
      effectiveCap === Infinity ? remaining : Math.min(remaining, effectiveCap);
    const overflowOut = Math.max(0, remaining - dollarsInTier);
    const taxPaid = dollarsInTier * tier.rate;
    const takeHomeKept = dollarsInTier - taxPaid;
    const fillRatio = visualCap > 0 ? Math.min(1, dollarsInTier / visualCap) : 0;
    const isActive = dollarsInTier > 0.01;

    if (isActive) {
      activeTierIndex = i;
    }

    totalTax += taxPaid;
    tiers.push({
      tier,
      capacity: effectiveCap,
      dollarsInTier,
      fillRatio,
      taxPaid,
      takeHomeKept,
      overflowOut,
      isActive,
    });

    remaining = overflowOut;
  }

  const deductionFilled = tiers[0]?.dollarsInTier ?? 0;
  const taxableIncome = Math.max(0, gross - deductionFilled);
  const takeHomePay = Math.max(0, gross - totalTax);
  const marginalRate = taxableIncome > 0 ? TAX_TIERS[activeTierIndex].rate : 0;
  const effectiveRate = gross > 0 ? totalTax / gross : 0;

  return {
    grossIncome: gross,
    standardDeduction,
    bonusDeduction: Math.max(0, bonusDeduction),
    totalDeduction: deductionFilled,
    taxableIncome,
    totalTax,
    takeHomePay,
    marginalRate,
    effectiveRate,
    activeTierIndex,
    tiers,
  };
}

export function evaluatePrediction(
  predicted: number,
  actual: number,
  puzzleId: number,
  usedHelper: boolean,
): {
  puzzleId: number;
  predictedTakeHome: number;
  actualTakeHome: number;
  diff: number;
  stars: number;
  solved: boolean;
  pointsEarned: number;
  usedHelper: boolean;
} {
  const diff = Math.abs(predicted - actual);
  let stars = 0;
  if (diff <= 1200) {
    stars = 3;
  } else if (diff <= 2800) {
    stars = 2;
  } else if (diff <= 4800) {
    stars = 1;
  }
  const solved = stars >= 1;
  const pointsEarned = stars === 3 ? 300 : stars === 2 ? 200 : stars === 1 ? 120 : 0;
  return {
    puzzleId,
    predictedTakeHome: Math.round(predicted),
    actualTakeHome: Math.round(actual),
    diff: Math.round(diff),
    stars,
    solved,
    pointsEarned,
    usedHelper,
  };
}

export function formatCurrency(value: number): string {
  const rounded = Math.round(value);
  return '$' + rounded.toLocaleString('en-US');
}

export function formatCompactCurrency(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1000) {
    const k = value / 1000;
    const formatted = Math.abs(k - Math.round(k)) < 0.05 ? Math.round(k).toString() : k.toFixed(1);
    return `$${formatted}k`;
  }
  return `$${Math.round(value)}`;
}

export function formatPercent(rate: number, decimals = 1): string {
  return `${(rate * 100).toFixed(decimals)}%`;
}
