import { AmortizationBucket, AmortizationResult, LoanInputs, LoanScenario } from './types';

/**
 * Computes standard fixed-rate monthly payment.
 */
export function calcMonthlyPayment(principal: number, annualAprPct: number, termMonths: number): number {
  if (principal <= 0 || termMonths <= 0) return 0;
  const r = annualAprPct / 100 / 12;
  if (r <= 1e-9) return principal / termMonths;
  const factor = Math.pow(1 + r, termMonths);
  return (principal * r * factor) / (factor - 1);
}

/**
 * Runs exact month-by-month amortization and aggregates into clean visual buckets.
 */
export function computeAmortization(scenario: LoanScenario, inputs: LoanInputs): AmortizationResult {
  const downPayment = Math.round((scenario.assetPrice * inputs.downPct) / 100);
  const loanAmount = Math.max(0, scenario.assetPrice - downPayment);
  const remainingEmergencyFund = Math.max(0, scenario.liquidCash - downPayment);
  const scheduledMonthly = calcMonthlyPayment(loanAmount, inputs.apr, inputs.termMonths);
  const extraMonthly = Math.max(0, inputs.extraMonthly);
  const r = inputs.apr / 100 / 12;

  interface MonthRow {
    month: number;
    principal: number;
    extra: number;
    interest: number;
    endingBalance: number;
  }

  const rows: MonthRow[] = [];
  let balance = loanAmount;
  let totalInterest = 0;
  let month = 0;

  while (balance > 0.01 && month < inputs.termMonths) {
    month += 1;
    const interest = balance * r;
    let schedPrincipal = Math.max(0, scheduledMonthly - interest);
    if (schedPrincipal > balance) {
      schedPrincipal = balance;
    }
    let remainingAfterSched = balance - schedPrincipal;
    let extraApplied = 0;
    if (remainingAfterSched > 0.01 && extraMonthly > 0) {
      extraApplied = Math.min(extraMonthly, remainingAfterSched);
      remainingAfterSched -= extraApplied;
    }
    balance = Math.max(0, remainingAfterSched);
    totalInterest += interest;

    rows.push({
      month,
      principal: schedPrincipal,
      extra: extraApplied,
      interest,
      endingBalance: balance,
    });
  }

  const payoffMonths = rows.length;
  const monthsSaved = Math.max(0, inputs.termMonths - payoffMonths);
  const totalMonthlyPayment = scheduledMonthly + extraMonthly;
  const trueTotalCost = scenario.assetPrice + totalInterest;

  // Compute trap baseline interest (no extra payment, trap term & APR & down%)
  const trapDown = Math.round((scenario.assetPrice * scenario.trapDownPct) / 100);
  const trapPrincipal = Math.max(0, scenario.assetPrice - trapDown);
  const trapMonthly = calcMonthlyPayment(trapPrincipal, scenario.trapApr, scenario.trapTermMonths);
  const trapTotalInterest = Math.max(0, trapMonthly * scenario.trapTermMonths - trapPrincipal);
  const interestSavedVsTrap = trapTotalInterest - totalInterest;

  const budgetDelta = scenario.monthlyBudgetCap - totalMonthlyPayment;
  const withinBudget = totalMonthlyPayment <= scenario.monthlyBudgetCap + 0.5;

  // Group rows into ~12 to 24 clean bars for crisp rendering
  const isMortgage = scenario.category === 'MORTGAGE';
  const groupSize = isMortgage ? 12 : inputs.termMonths > 48 ? 3 : 2;
  const buckets: AmortizationBucket[] = [];

  let cumInt = 0;
  let cumPrin = 0;

  for (let i = 0; i < rows.length; i += groupSize) {
    const slice = rows.slice(i, i + groupSize);
    let p = 0;
    let e = 0;
    let intr = 0;
    for (const row of slice) {
      p += row.principal;
      e += row.extra;
      intr += row.interest;
    }
    cumInt += intr;
    cumPrin += p + e;
    const startM = slice[0].month;
    const endM = slice[slice.length - 1].month;
    const label = isMortgage
      ? `Yr ${Math.ceil(endM / 12)}`
      : `M${endM}`;

    buckets.push({
      index: buckets.length,
      label,
      startMonth: startM,
      endMonth: endM,
      principal: p,
      extraPrincipal: e,
      interest: intr,
      endingBalance: slice[slice.length - 1].endingBalance,
      cumulativeInterest: cumInt,
      cumulativePrincipal: cumPrin,
    });
  }

  return {
    loanAmount,
    downPayment,
    remainingEmergencyFund,
    scheduledMonthly,
    totalMonthlyPayment,
    totalInterest,
    trueTotalCost,
    payoffMonths,
    originalTermMonths: inputs.termMonths,
    monthsSaved,
    trapTotalInterest,
    interestSavedVsTrap,
    withinBudget,
    budgetDelta,
    buckets,
  };
}

export function formatCurrency(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}$${Math.abs(rounded).toLocaleString('en-US')}`;
}

export function formatMonths(months: number, isMortgage: boolean): string {
  if (isMortgage) {
    const yrs = Math.floor(months / 12);
    const rem = months % 12;
    return rem === 0 ? `${yrs} yr` : `${yrs}y ${rem}m`;
  }
  return `${months} mo`;
}

export function computeAuditGrade(
  result: AmortizationResult,
  scenario: LoanScenario,
  usedCreditPenalty: boolean
): string {
  if (usedCreditPenalty) return 'C+';
  const savingsRatio = result.trapTotalInterest > 0
    ? result.interestSavedVsTrap / result.trapTotalInterest
    : 0;
  const healthyFund = result.remainingEmergencyFund >= scenario.recommendedBuffer;

  if (savingsRatio >= 0.42 && healthyFund) return 'S';
  if (savingsRatio >= 0.28 && healthyFund) return 'A+';
  if (savingsRatio >= 0.16) return 'A';
  if (savingsRatio >= 0.05) return 'B+';
  return 'B';
}
