import {
  CounterfactualRow,
  InsuranceTier,
  RiskLevel,
  TierId,
  YearBreakdown,
  YearScenario,
} from './types';

export const STARTING_SAVINGS = 1500;
export const ANNUAL_BUDGET = 6600;
export const SAVINGS_APY = 0.04;
export const DEBT_APR = 0.22;
export const BASE_PLANNING_SCORE = 650;

export const TIER_ORDER: TierId[] = ['bronze', 'silver', 'gold'];

export const INSURANCE_TIERS: Record<TierId, InsuranceTier> = {
  bronze: {
    id: 'bronze',
    name: 'Bronze HDHP',
    tagline: 'Low Premium · High Deductible',
    annualPremium: 2400,
    monthlyPremium: 200,
    deductible: 4000,
    copay: 50,
    coinsuranceRate: 0.3,
    oopMax: 7500,
    shieldFrame: 0,
    colorHex: '#cd7f32',
    colorInt: 0xcd7f32,
  },
  silver: {
    id: 'silver',
    name: 'Silver Balanced',
    tagline: 'Balanced Premium · Moderate Shield',
    annualPremium: 4200,
    monthlyPremium: 350,
    deductible: 1500,
    copay: 30,
    coinsuranceRate: 0.2,
    oopMax: 4500,
    shieldFrame: 1,
    colorHex: '#38bdf8',
    colorInt: 0x38bdf8,
  },
  gold: {
    id: 'gold',
    name: 'Gold Premier',
    tagline: 'High Premium · Low Deductible',
    annualPremium: 6000,
    monthlyPremium: 500,
    deductible: 500,
    copay: 15,
    coinsuranceRate: 0.1,
    oopMax: 2200,
    shieldFrame: 2,
    colorHex: '#f59e0b',
    colorInt: 0xf59e0b,
  },
};

export const YEAR_SCENARIOS: YearScenario[] = [
  {
    year: 1,
    name: 'The Quiet Year',
    subtitle: 'Routine checkups & light wear',
    outlookHint:
      'Actuarial forecast looks calm: routine wellness visits expected with very low probability of a major claim. Great year to build liquid savings.',
    trueRisk: 'low',
    routineVisits: 2,
    routineBilled: 440,
    majorEventTitle: 'Annual Wellness & Dental Checkup',
    majorEventMonth: 9,
    majorClaimBilled: 0,
    majorTokenFrame: 0,
    microEvent: {
      id: 'flat_tire',
      title: 'Sudden Tire Blowout & Alignment',
      description:
        'A highway pothole ruins two tires and knocks out alignment. Auto insurance does not cover wear/pothole tire replacement—cash reserves are tested.',
      cost: 360,
      month: 5,
      tokenFrame: 3,
    },
  },
  {
    year: 2,
    name: 'Minor Fender-Bender',
    subtitle: 'Moderate collision & urgent care',
    outlookHint:
      'Regional claim indices are ticking up: heavier commuting increases odds of a moderate auto collision or urgent care visit that tests your deductible.',
    trueRisk: 'moderate',
    routineVisits: 2,
    routineBilled: 480,
    majorEventTitle: 'Intersection Fender-Bender & ER Check',
    majorEventMonth: 8,
    majorClaimBilled: 5200,
    majorTokenFrame: 1,
    microEvent: {
      id: 'alternator',
      title: 'Car Alternator & Battery Breakdown',
      description:
        'Your car stalls outside work and needs an immediate alternator and battery swap to keep commuting.',
      cost: 580,
      month: 4,
      tokenFrame: 3,
    },
  },
  {
    year: 3,
    name: 'Major Hospital Emergency',
    subtitle: 'Catastrophic surgery & inpatient care',
    outlookHint:
      'Tail-risk alert: actuarial stress-test year. A sudden catastrophic hospital bill could occur—coinsurance and your Out-of-Pocket Max will be decisive.',
    trueRisk: 'high',
    routineVisits: 3,
    routineBilled: 720,
    majorEventTitle: 'Emergency Appendectomy & Hospital Stay',
    majorEventMonth: 9,
    majorClaimBilled: 36000,
    majorTokenFrame: 2,
    microEvent: {
      id: 'urgent_rx',
      title: 'Out-of-Network Ambulance & Urgent Rx',
      description:
        'An unexpected late-night urgent clinic & out-of-network transport surcharge arrives separately from your main policy.',
      cost: 920,
      month: 5,
      tokenFrame: 3,
    },
  },
];

export function formatMoney(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}$${Math.abs(rounded).toLocaleString('en-US')}`;
}

export function getBudgetSplit(tierId: TierId, allocPct: number): {
  premium: number;
  remaining: number;
  deposit: number;
  cushion: number;
} {
  const tier = INSURANCE_TIERS[tierId];
  const premium = tier.annualPremium;
  const remaining = Math.max(0, ANNUAL_BUDGET - premium);
  const clamped = Math.max(0, Math.min(100, allocPct));
  const deposit = Math.round((remaining * clamped) / 100);
  const cushion = remaining - deposit;
  return { premium, remaining, deposit, cushion };
}

export function calculateYearBreakdown(params: {
  scenario: YearScenario;
  tierId: TierId;
  allocPct: number;
  forecast: RiskLevel;
  startingSavings: number;
  startingDebt: number;
  microEventPaidFromSavings: boolean;
}): YearBreakdown {
  const {
    scenario,
    tierId,
    allocPct,
    forecast,
    startingSavings,
    startingDebt,
    microEventPaidFromSavings,
  } = params;

  const tier = INSURANCE_TIERS[tierId];
  const { premium, deposit, cushion } = getBudgetSplit(tierId, allocPct);

  // Interest earned on existing liquid savings before claims hit
  const interestEarned = Math.round(Math.max(0, startingSavings) * SAVINGS_APY);
  let liquid = startingSavings + interestEarned + deposit;
  let debt = startingDebt;

  // Existing debt accrues annual APR
  const debtInterestPaid = Math.round(debt * DEBT_APR);
  debt += debtInterestPaid;

  // 1. Routine copays
  const rawCopays = scenario.routineVisits * tier.copay;
  const copaysPaid = Math.min(rawCopays, tier.oopMax);
  let oopSoFar = copaysPaid;

  // 2. Major claim: Deductible -> Coinsurance -> capped at OOP Max
  let deductiblePaid = 0;
  let coinsurancePaid = 0;
  let oopCappedAtMax = false;

  if (scenario.majorClaimBilled > 0) {
    const remainingOopCap = Math.max(0, tier.oopMax - oopSoFar);
    deductiblePaid = Math.min(scenario.majorClaimBilled, tier.deductible, remainingOopCap);
    oopSoFar += deductiblePaid;

    const afterDeductible = Math.max(0, scenario.majorClaimBilled - deductiblePaid);
    const rawCoinsurance = Math.round(afterDeductible * tier.coinsuranceRate);
    const capLeft = Math.max(0, tier.oopMax - oopSoFar);
    if (rawCoinsurance >= capLeft && rawCoinsurance > 0) {
      coinsurancePaid = capLeft;
      oopCappedAtMax = true;
    } else {
      coinsurancePaid = rawCoinsurance;
    }
    oopSoFar += coinsurancePaid;
  }

  const totalBilled = scenario.routineBilled + scenario.majorClaimBilled;
  const playerInsuranceOop = copaysPaid + deductiblePaid + coinsurancePaid;
  const totalInsurerPaid = Math.max(0, totalBilled - playerInsuranceOop);

  // 3. Micro-event payment
  const microCost = scenario.microEvent.cost;
  if (microEventPaidFromSavings) {
    liquid -= microCost;
  } else {
    debt += microCost;
  }

  // 4. Pay insurance OOP from liquid savings; shortfall becomes debt
  liquid -= playerInsuranceOop;
  if (liquid < 0) {
    debt += Math.abs(liquid);
    liquid = 0;
  }

  // If player has leftover liquid cash and existing debt, automatically pay down debt?
  // Keep it transparent: leave liquid >= 0 and track remaining debt cleanly.
  // Actually, if liquid > 500 and debt > 0, don't auto-drain silently—let debt remain visible as strain!

  const totalAnnualCost =
    premium + playerInsuranceOop + microCost + debtInterestPaid;

  const forecastCorrect = forecast === scenario.trueRisk;
  const coverageGapTriggered = debt >= 1200;
  const strainDelta = debt > 0 ? Math.min(55, Math.round(debt / 70) + 12) : -15;

  return {
    year: scenario.year,
    tierId,
    forecast,
    forecastCorrect,
    annualPremium: premium,
    savingsDeposited: deposit,
    discretionaryBuffer: cushion,
    interestEarned,
    totalBilled,
    copaysPaid,
    deductiblePaid,
    coinsurancePaid,
    oopCappedAtMax,
    totalInsurerPaid,
    playerInsuranceOop,
    microEventCost: microCost,
    microEventPaidFromSavings,
    debtInterestPaid,
    totalAnnualCost,
    endingSavings: Math.round(liquid),
    endingDebt: Math.round(debt),
    strainDelta,
    coverageGapTriggered,
  };
}

export function simulateFixedTierAllYears(tierId: TierId): CounterfactualRow {
  let savings = STARTING_SAVINGS;
  let debt = 0;
  let totalPremiums = 0;
  let totalOop = 0;
  let totalCost = 0;
  let peakDebt = 0;

  for (const scenario of YEAR_SCENARIOS) {
    const res = calculateYearBreakdown({
      scenario,
      tierId,
      allocPct: 80,
      forecast: scenario.trueRisk,
      startingSavings: savings,
      startingDebt: debt,
      microEventPaidFromSavings: true,
    });
    totalPremiums += res.annualPremium;
    totalOop += res.playerInsuranceOop + res.microEventCost;
    totalCost += res.totalAnnualCost;
    savings = res.endingSavings;
    debt = res.endingDebt;
    if (debt > peakDebt) peakDebt = debt;
  }

  return {
    label: `All-${INSURANCE_TIERS[tierId].name.split(' ')[0]}`,
    isPlayer: false,
    totalPremiums,
    totalOop,
    totalCost,
    endingSavings: savings,
    peakDebt,
  };
}

export function computeFinalSummary(history: YearBreakdown[]): {
  totalCost: number;
  totalPremiums: number;
  totalOop: number;
  totalInsurerPaid: number;
  endingSavings: number;
  endingDebt: number;
  peakDebt: number;
  zeroDebtBonus: number;
  forecastBonus: number;
  efficiencyBonus: number;
  finalScore: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  comparisons: CounterfactualRow[];
} {
  const totalPremiums = history.reduce((s, y) => s + y.annualPremium, 0);
  const totalOop = history.reduce(
    (s, y) => s + y.playerInsuranceOop + y.microEventCost,
    0
  );
  const totalCost = history.reduce((s, y) => s + y.totalAnnualCost, 0);
  const totalInsurerPaid = history.reduce((s, y) => s + y.totalInsurerPaid, 0);
  const last = history[history.length - 1];
  const endingSavings = last ? last.endingSavings : STARTING_SAVINGS;
  const endingDebt = last ? last.endingDebt : 0;
  const peakDebt = history.reduce((m, y) => Math.max(m, y.endingDebt), 0);

  const zeroDebtBonus = peakDebt === 0 ? 150 : 0;
  const correctForecasts = history.filter((y) => y.forecastCorrect).length;
  const forecastBonus = correctForecasts * 50;
  // Optimal 3-year cost is around $17,000-$19,000; reward keeping total cost below $21,500
  const efficiencyBonus =
    totalCost <= 18800 ? 120 : totalCost <= 20500 ? 75 : totalCost <= 22000 ? 35 : 0;

  const strainPenalty = history.reduce(
    (p, y) => p + (y.endingDebt > 0 ? Math.min(120, Math.round(y.endingDebt / 35)) : 0),
    0
  );

  const rawScore =
    BASE_PLANNING_SCORE +
    zeroDebtBonus +
    forecastBonus +
    efficiencyBonus +
    Math.min(80, Math.round(endingSavings / 60)) -
    strainPenalty;
  const finalScore = Math.max(100, Math.min(1000, rawScore));

  let grade: 'S' | 'A' | 'B' | 'C' | 'D' = 'C';
  if (finalScore >= 900) grade = 'S';
  else if (finalScore >= 800) grade = 'A';
  else if (finalScore >= 680) grade = 'B';
  else if (finalScore >= 520) grade = 'C';
  else grade = 'D';

  const playerRow: CounterfactualRow = {
    label: 'Your Plan',
    isPlayer: true,
    totalPremiums,
    totalOop,
    totalCost,
    endingSavings,
    peakDebt,
  };

  const comparisons: CounterfactualRow[] = [
    playerRow,
    simulateFixedTierAllYears('bronze'),
    simulateFixedTierAllYears('silver'),
    simulateFixedTierAllYears('gold'),
  ];

  return {
    totalCost,
    totalPremiums,
    totalOop,
    totalInsurerPaid,
    endingSavings,
    endingDebt,
    peakDebt,
    zeroDebtBonus,
    forecastBonus,
    efficiencyBonus,
    finalScore,
    grade,
    comparisons,
  };
}
