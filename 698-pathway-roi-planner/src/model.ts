import {
  MilestoneStatus,
  PathwayConfig,
  PathwayId,
  PathwayProjection,
  RiskLevel,
  ScenarioSettings,
  YearSnapshot,
} from './types';

export const PATHWAY_ORDER: PathwayId[] = [
  'public_uni',
  'abroad',
  'vocational',
  'apprenticeship',
];

export function createDefaultPathways(): Record<PathwayId, PathwayConfig> {
  return {
    public_uni: {
      id: 'public_uni',
      name: 'Local Public University',
      shortName: 'Public Univ',
      tagline: '4-yr degree · Moderate tuition · Steady salary trajectory',
      color: '#38bdf8',
      colorSoft: 'rgba(56, 189, 248, 0.20)',
      studyYears: 4,
      tuitionPerYear: 11500,
      grantsPerYear: 3500,
      livingPerYear: 12000,
      studyIncomePerYear: 5500,
      startingSalary: 58000,
      salaryGrowthPct: 5.5,
      loanAprPct: 5.5,
      hasCertBonus: false,
      certBonusAmount: 0,
      certBonusLabel: '',
    },
    abroad: {
      id: 'abroad',
      name: 'Scholarship Abroad',
      shortName: 'Abroad Grant',
      tagline: '4-yr global degree · Merit grant offset · High international ceiling',
      color: '#a78bfa',
      colorSoft: 'rgba(167, 139, 250, 0.20)',
      studyYears: 4,
      tuitionPerYear: 24000,
      grantsPerYear: 18000,
      livingPerYear: 16500,
      studyIncomePerYear: 3500,
      startingSalary: 68000,
      salaryGrowthPct: 6.5,
      loanAprPct: 5.5,
      hasCertBonus: false,
      certBonusAmount: 0,
      certBonusLabel: '',
    },
    vocational: {
      id: 'vocational',
      name: 'Vocational Tech Diploma',
      shortName: 'Tech Diploma',
      tagline: '2-yr applied program · Low debt · Yr 5 Cert Contract Bonus',
      color: '#2dd4bf',
      colorSoft: 'rgba(45, 212, 191, 0.22)',
      studyYears: 2,
      tuitionPerYear: 6500,
      grantsPerYear: 2000,
      livingPerYear: 11500,
      studyIncomePerYear: 6500,
      startingSalary: 52000,
      salaryGrowthPct: 4.5,
      loanAprPct: 5.0,
      hasCertBonus: true,
      certBonusAmount: 11500,
      certBonusLabel: 'Cloud & Systems Cert (+$11.5k/yr)',
    },
    apprenticeship: {
      id: 'apprenticeship',
      name: 'Gap-Year Apprenticeship',
      shortName: 'Apprentice',
      tagline: '1-yr paid trade · Zero/low debt · Immediate income + Yr 5 Master Bonus',
      color: '#f59e0b',
      colorSoft: 'rgba(245, 158, 11, 0.20)',
      studyYears: 1,
      tuitionPerYear: 1800,
      grantsPerYear: 1200,
      livingPerYear: 11000,
      studyIncomePerYear: 29000,
      startingSalary: 47000,
      salaryGrowthPct: 4.2,
      loanAprPct: 4.5,
      hasCertBonus: true,
      certBonusAmount: 8500,
      certBonusLabel: 'Master Trade Contract (+$8.5k/yr)',
    },
  };
}

export function createDefaultScenario(): ScenarioSettings {
  return {
    stressTestPct: 0,
    inflationCrunch: true,
    certBonusEnabled: true,
    housingTrimPct: 0,
    textbookTrimPerYear: 0,
    showAllCurves: true,
  };
}

const DISCOUNT_RATE = 0.04; // 4% NPV discount rate
const EFFECTIVE_TAX_RATE = 0.18; // Simplified payroll/income tax for take-home realism

function computeAnnualLoanPayment(principal: number, aprPct: number, termYears = 10): number {
  if (principal <= 0) return 0;
  const r = aprPct / 100;
  if (r <= 0.0001) return principal / termYears;
  return (principal * r) / (1 - Math.pow(1 + r, -termYears));
}

export function projectPathway(
  config: PathwayConfig,
  scenario: ScenarioSettings
): PathwayProjection {
  const years: YearSnapshot[] = [];
  const stressFactor = 1 - scenario.stressTestPct / 100;
  const housingFactor = 1 - scenario.housingTrimPct / 100;

  let cashReserve = 0;
  let debtBalance = 0;
  let peakDebt = 0;
  let fixedAnnualDebtPayment = 0;
  let graduationGrossIncome = config.startingSalary * stressFactor;
  let npv = 0;

  for (let y = 1; y <= 10; y++) {
    const isStudyYear = y <= config.studyYears;

    // Mid-decade inflation crunch hits Years 5 & 6 (+14% on living & supply costs)
    const inflationMultiplier =
      scenario.inflationCrunch && (y === 5 || y === 6) ? 1.14 : 1.0;

    // Gradual baseline living cost creep (+2%/yr)
    const baseLiving = config.livingPerYear * Math.pow(1.02, y - 1) * housingFactor;
    const livingOutflow = Math.round(baseLiving * inflationMultiplier);
    const inflationHit = Math.round(baseLiving * (inflationMultiplier - 1));

    let tuitionOutflow = 0;
    let grossIncome = 0;
    let certBonusEarned = 0;
    let debtService = 0;

    if (isStudyYear) {
      const textbookSavings = scenario.textbookTrimPerYear;
      const netTuition = Math.max(
        0,
        config.tuitionPerYear - config.grantsPerYear - textbookSavings
      );
      tuitionOutflow = Math.round(netTuition * (scenario.inflationCrunch && (y === 5 || y === 6) ? 1.08 : 1.0));
      grossIncome = Math.round(config.studyIncomePerYear * stressFactor);

      // Modest 8% tax on part-time / apprentice study earnings
      const netStudyIncome = grossIncome * 0.92;
      const annualDeficit = tuitionOutflow + livingOutflow - netStudyIncome;

      if (annualDeficit > 0) {
        // Borrow to cover net education + living deficit
        debtBalance = debtBalance * (1 + config.loanAprPct / 100 * 0.5) + annualDeficit;
        peakDebt = Math.max(peakDebt, debtBalance);
      } else {
        cashReserve += -annualDeficit;
      }

      // Lock repayment schedule on final study year
      if (y === config.studyYears && debtBalance > 0) {
        fixedAnnualDebtPayment = computeAnnualLoanPayment(debtBalance, config.loanAprPct, 10);
      }
    } else {
      const careerYearIdx = y - config.studyYears - 1; // 0 on first full-time year
      const baseCareerSalary =
        config.startingSalary *
        Math.pow(1 + config.salaryGrowthPct / 100, careerYearIdx) *
        stressFactor;

      // Certification bonus unlocks at Year 5 for vocational & apprenticeship tracks
      if (scenario.certBonusEnabled && config.hasCertBonus && y >= 5) {
        certBonusEarned = Math.round(config.certBonusAmount * stressFactor);
      }

      grossIncome = Math.round(baseCareerSalary + certBonusEarned);
      if (careerYearIdx === 0) {
        graduationGrossIncome = grossIncome;
      }

      const afterTaxIncome = grossIncome * (1 - EFFECTIVE_TAX_RATE);

      // Debt repayment
      if (debtBalance > 0) {
        const interest = debtBalance * (config.loanAprPct / 100);
        const totalDue = debtBalance + interest;
        const payment = Math.min(totalDue, Math.max(fixedAnnualDebtPayment, interest + 100));
        debtService = Math.round(payment);
        debtBalance = Math.max(0, totalDue - payment);
      }

      const netFlow = afterTaxIncome - livingOutflow - debtService;
      cashReserve += netFlow;
    }

    const cumulativeNetWorth = Math.round(cashReserve - debtBalance);
    const prevNetWorth = years.length > 0 ? years[years.length - 1].cumulativeNetWorth : 0;
    const annualNetCashFlow = cumulativeNetWorth - prevNetWorth;

    npv += annualNetCashFlow / Math.pow(1 + DISCOUNT_RATE, y);

    years.push({
      year: y,
      isStudyYear,
      grossIncome,
      tuitionOutflow,
      livingOutflow,
      debtService,
      annualNetCashFlow,
      debtBalance: Math.round(debtBalance),
      cumulativeNetWorth,
      inflationHit,
      certBonusEarned,
    });
  }

  // Break-Even Year: first year where cumulative net worth is >= 0 and stays >= 0 afterward (or first positive crossing after study)
  let breakEvenYear: number | null = null;
  for (let i = 0; i < years.length; i++) {
    const pt = years[i];
    if (pt.cumulativeNetWorth >= 0) {
      // Ensure it doesn't immediately dip negative during remaining study years
      const staysPositive = years.slice(i).every((future) => future.cumulativeNetWorth >= -500);
      if (staysPositive) {
        breakEvenYear = pt.year;
        break;
      }
    }
  }

  const peakDebtPayment =
    peakDebt > 0 ? computeAnnualLoanPayment(peakDebt, config.loanAprPct, 10) : 0;
  const dtiRatioPct =
    graduationGrossIncome > 0
      ? Math.round((peakDebtPayment / graduationGrossIncome) * 1000) / 10
      : 0;

  const year10NetWorth = years[years.length - 1].cumulativeNetWorth;
  const yr5 = years[4];
  const yr6 = years[5];
  const negativeLateTrend =
    year10NetWorth < 0 ||
    years[9].annualNetCashFlow < 0 ||
    (yr5.annualNetCashFlow < 0 && yr6.annualNetCashFlow < 0 && !yr5.isStudyYear);

  const riskReasons: string[] = [];
  let riskLevel: RiskLevel = 'safe';

  if (dtiRatioPct > 22) {
    riskLevel = 'high_risk';
    riskReasons.push(`High Debt-to-Income (${dtiRatioPct.toFixed(1)}% > 22%)`);
  } else if (dtiRatioPct > 12) {
    riskLevel = 'caution';
    riskReasons.push(`Elevated DTI (${dtiRatioPct.toFixed(1)}%)`);
  }

  if (year10NetWorth < 0) {
    riskLevel = 'high_risk';
    riskReasons.push('Negative 10-Year Net Worth');
  } else if (breakEvenYear === null || breakEvenYear >= 9) {
    if (riskLevel === 'safe') riskLevel = 'caution';
    riskReasons.push(breakEvenYear ? `Late break-even (Yr ${breakEvenYear})` : 'No break-even in 10 yrs');
  }

  if (negativeLateTrend && riskLevel !== 'high_risk') {
    riskLevel = 'high_risk';
    riskReasons.push('Negative cash-flow trendline');
  }

  if (riskReasons.length === 0) {
    riskReasons.push('Comfortable repayment & positive equity');
  }

  const hasNegativeTrendAlert = riskLevel === 'high_risk' || negativeLateTrend;

  return {
    id: config.id,
    config,
    years,
    year10NetWorth,
    npv: Math.round(npv),
    peakDebt: Math.round(peakDebt),
    breakEvenYear,
    dtiRatioPct,
    riskLevel,
    riskReasons,
    hasNegativeTrendAlert,
    opportunityCost: 0, // Populated once all 4 pathways are projected
  };
}

export function projectAllPathways(
  pathways: Record<PathwayId, PathwayConfig>,
  scenario: ScenarioSettings
): Record<PathwayId, PathwayProjection> {
  const result = {} as Record<PathwayId, PathwayProjection>;
  let bestNetWorth = -Infinity;

  for (const id of PATHWAY_ORDER) {
    const proj = projectPathway(pathways[id], scenario);
    result[id] = proj;
    if (proj.year10NetWorth > bestNetWorth) {
      bestNetWorth = proj.year10NetWorth;
    }
  }

  for (const id of PATHWAY_ORDER) {
    result[id].opportunityCost = Math.max(0, bestNetWorth - result[id].year10NetWorth);
  }

  return result;
}

export function evaluateMilestones(
  activeConfig: PathwayConfig,
  activeProjection: PathwayProjection,
  scenario: ScenarioSettings
): MilestoneStatus {
  // 1. Stress-Test Safe: DTI <= 12% and positive Yr 10 Net Worth under at least -15% conservative earnings
  const stressScenario: ScenarioSettings = {
    ...scenario,
    stressTestPct: Math.max(15, scenario.stressTestPct),
  };
  const stressProj = projectPathway(activeConfig, stressScenario);
  const stressTestSafe =
    stressProj.riskLevel === 'safe' && stressProj.year10NetWorth > 0;

  // 2. Fast Break-Even: Break-Even Year <= 5
  const fastBreakEven =
    activeProjection.breakEvenYear !== null && activeProjection.breakEvenYear <= 5;

  // 3. Inflation Resilient: positive annual net cash flow in Years 5 & 6 when inflation crunch is modeled
  const yr5 = activeProjection.years[4];
  const yr6 = activeProjection.years[5];
  const inflationResilient =
    scenario.inflationCrunch
      ? yr5.annualNetCashFlow > 0 && yr6.annualNetCashFlow > 0
      : activeProjection.year10NetWorth > 50000;

  const completedCount =
    (stressTestSafe ? 1 : 0) +
    (fastBreakEven ? 1 : 0) +
    (inflationResilient ? 1 : 0);

  // Readiness Score 0..100
  let score = 20;
  if (activeProjection.riskLevel === 'safe') score += 25;
  else if (activeProjection.riskLevel === 'caution') score += 12;

  if (stressTestSafe) score += 20;
  if (fastBreakEven) score += 18;
  if (inflationResilient) score += 17;

  return {
    stressTestSafe,
    fastBreakEven,
    inflationResilient,
    completedCount,
    readinessScore: Math.min(100, Math.max(0, score)),
  };
}

export function formatCurrency(value: number, compact = false): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (compact) {
    if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
    return `${sign}$${Math.round(abs)}`;
  }
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}
