import type {
  AprHikeEvent,
  CreditCard,
  PayoffProjection,
  SimState,
  StrategyId,
} from './types';

export function roundCents(n: number): number {
  return Math.round(n * 100) / 100;
}

function createInitialCards(): CreditCard[] {
  return [
    {
      id: 'apex',
      name: 'Apex Rewards',
      tag: 'HIGH-APR RETAIL',
      accent: '#f43f5e',
      initialBalance: 1500,
      balance: 1500,
      limit: 2500,
      initialApr: 24.99,
      apr: 24.99,
      lastInterest: 0,
      lastPayment: 0,
      totalInterestPaid: 0,
      totalPrincipalPaid: 0,
      hiked: false,
      paidOffMonth: null,
    },
    {
      id: 'summit',
      name: 'Summit Platinum',
      tag: 'MID-APR BALANCE',
      accent: '#38bdf8',
      initialBalance: 2400,
      balance: 2400,
      limit: 3200,
      initialApr: 18.99,
      apr: 18.99,
      lastInterest: 0,
      lastPayment: 0,
      totalInterestPaid: 0,
      totalPrincipalPaid: 0,
      hiked: false,
      paidOffMonth: null,
    },
    {
      id: 'metro',
      name: 'Metro Store',
      tag: 'STARTER STORE',
      accent: '#f59e0b',
      initialBalance: 600,
      balance: 600,
      limit: 800,
      initialApr: 21.99,
      apr: 21.99,
      lastInterest: 0,
      lastPayment: 0,
      totalInterestPaid: 0,
      totalPrincipalPaid: 0,
      hiked: false,
      paidOffMonth: null,
    },
  ];
}

export function calcMonthlyInterest(balance: number, apr: number): number {
  if (balance <= 0.005) return 0;
  return roundCents(balance * (apr / 100) / 12);
}

export function calcMinimumPayment(balance: number, interest: number): number {
  if (balance <= 0.005) return 0;
  const totalDue = roundCents(balance + interest);
  // Classic 2% minimum or $25 floor
  const minPay = Math.max(25, roundCents(balance * 0.02));
  return Math.min(totalDue, minPay);
}

export function getPriorityCardId(cards: CreditCard[], strategy: StrategyId): string | null {
  const active = cards.filter((c) => c.balance > 0.005);
  if (active.length === 0) return null;
  if (strategy === 'minimum') return null;
  if (strategy === 'snowball') {
    active.sort((a, b) => a.balance - b.balance || b.apr - a.apr);
    return active[0].id;
  }
  // avalanche & custom prioritize highest APR
  active.sort((a, b) => b.apr - a.apr || a.balance - b.balance);
  return active[0].id;
}

export function computeCreditScore(
  utilization: number,
  onTimeStreak: number,
  cardsPaid: number,
  totalCards: number,
  balanceGrowing: boolean
): number {
  // Base score around 670
  let score = 675;

  // Credit Utilization impact (huge FICO driver, 30% weight)
  if (utilization <= 0.01) {
    score += 95;
  } else if (utilization <= 0.1) {
    score += 80;
  } else if (utilization <= 0.3) {
    score += Math.round(80 - ((utilization - 0.1) / 0.2) * 55);
  } else if (utilization <= 0.5) {
    score += Math.round(25 - ((utilization - 0.3) / 0.2) * 55);
  } else if (utilization <= 0.75) {
    score += Math.round(-30 - ((utilization - 0.5) / 0.25) * 45);
  } else {
    score += Math.round(-75 - Math.min(0.25, utilization - 0.75) * 140);
  }

  // On-time payment streak (35% weight)
  score += Math.min(58, onTimeStreak * 3.2);

  // Accounts paid down to $0 bonus
  score += Math.round((cardsPaid / Math.max(1, totalCards)) * 28);

  // Penalty if debt is ballooning via negative amortization
  if (balanceGrowing) {
    score -= 18;
  }

  return Math.max(300, Math.min(850, Math.round(score)));
}

export function getScoreTier(score: number): { label: string; color: string } {
  if (score >= 800) return { label: 'EXCEPTIONAL', color: '#34d399' };
  if (score >= 740) return { label: 'VERY GOOD', color: '#10b981' };
  if (score >= 670) return { label: 'GOOD', color: '#22d3ee' };
  if (score >= 580) return { label: 'FAIR', color: '#fbbf24' };
  return { label: 'POOR', color: '#f87171' };
}

export function projectPayoff(
  cards: CreditCard[],
  strategy: StrategyId,
  extraBudget: number
): PayoffProjection {
  const simCards = cards.map((c) => ({
    id: c.id,
    balance: c.balance,
    apr: c.apr,
    initialMin: Math.max(25, roundCents(c.initialBalance * 0.02)),
  }));

  let totalBal = simCards.reduce((s, c) => s + c.balance, 0);
  if (totalBal <= 0.01) {
    return { monthsRemaining: 0, isDebtTrap: false, projectedExtraInterest: 0 };
  }

  const MAX_MONTHS = 240;
  let months = 0;
  let projectedInterest = 0;

  while (totalBal > 0.01 && months < MAX_MONTHS) {
    months++;
    const interests = simCards.map((c) => calcMonthlyInterest(c.balance, c.apr));
    let rolloverPool = strategy === 'minimum' ? 0 : extraBudget;

    // Rollover minimums from already paid-off cards for Snowball & Avalanche
    if (strategy === 'snowball' || strategy === 'avalanche') {
      for (const c of simCards) {
        if (c.balance <= 0.005) {
          rolloverPool += c.initialMin;
        }
      }
    }

    const payments = simCards.map((c, idx) => {
      if (c.balance <= 0.005) return 0;
      return calcMinimumPayment(c.balance, interests[idx]);
    });

    if (rolloverPool > 0 && strategy !== 'minimum') {
      const order = simCards
        .map((c, idx) => ({ c, idx }))
        .filter((x) => x.c.balance > 0.005)
        .sort((a, b) =>
          strategy === 'snowball'
            ? a.c.balance - b.c.balance || b.c.apr - a.c.apr
            : b.c.apr - a.c.apr || a.c.balance - b.c.balance
        );

      for (const { c, idx } of order) {
        if (rolloverPool <= 0.005) break;
        const maxExtra = Math.max(0, roundCents(c.balance + interests[idx] - payments[idx]));
        const applied = Math.min(rolloverPool, maxExtra);
        payments[idx] = roundCents(payments[idx] + applied);
        rolloverPool = roundCents(rolloverPool - applied);
      }
    }

    for (let i = 0; i < simCards.length; i++) {
      if (simCards[i].balance <= 0.005) continue;
      projectedInterest = roundCents(projectedInterest + interests[i]);
      const nextBal = roundCents(simCards[i].balance + interests[i] - payments[i]);
      simCards[i].balance = nextBal < 0.01 ? 0 : nextBal;
    }

    totalBal = simCards.reduce((s, c) => s + c.balance, 0);
  }

  return {
    monthsRemaining: months,
    isDebtTrap: months >= MAX_MONTHS || totalBal > 0.01,
    projectedExtraInterest: projectedInterest,
  };
}

export function createInitialState(): SimState {
  const cards = createInitialCards();
  const totalLimit = cards.reduce((s, c) => s + c.limit, 0);
  const totalBalance = cards.reduce((s, c) => s + c.balance, 0);
  const utilization = totalBalance / totalLimit;
  const creditScore = computeCreditScore(utilization, 0, 0, cards.length, false);
  const monthlyInterestBurn = roundCents(
    cards.reduce((s, c) => s + calcMonthlyInterest(c.balance, c.apr), 0)
  );
  const monthlyTotalPayment = roundCents(
    cards.reduce(
      (s, c) => s + calcMinimumPayment(c.balance, calcMonthlyInterest(c.balance, c.apr)),
      0
    )
  );
  const minProj = projectPayoff(cards, 'minimum', 0);

  return {
    screen: 'title',
    month: 0,
    running: false,
    speed: 1,
    strategy: 'minimum',
    extraBudget: 0,
    cards,
    creditScore,
    prevCreditScore: creditScore,
    utilization,
    totalLimit,
    totalInitialDebt: totalBalance,
    totalBalance,
    totalInterestPaid: 0,
    totalPrincipalPaid: 0,
    monthlyInterestBurn,
    monthlyTotalPayment,
    onTimeStreak: 0,
    history: [
      {
        month: 0,
        totalBalance,
        cumulativeInterest: 0,
        creditScore,
        utilization,
      },
    ],
    projection: minProj,
    activeHike: null,
    hikesTriggered: 0,
    minBaselineInterest: Math.max(4800, minProj.projectedExtraInterest),
    score: creditScore,
    lives: 3,
    advisorGrade: 'B',
    lastEventMessage:
      'Paying only the 2% minimum on a 24.99% APR card barely covers monthly interest—watch how the debt stalls while interest burns!',
  };
}

export function refreshMonthlyEstimates(state: SimState): void {
  let burn = 0;
  let minSum = 0;
  let rollover = state.strategy === 'minimum' ? 0 : state.extraBudget;

  for (const c of state.cards) {
    if (c.balance > 0.005) {
      const interest = calcMonthlyInterest(c.balance, c.apr);
      burn += interest;
      minSum += calcMinimumPayment(c.balance, interest);
    } else if (state.strategy === 'snowball' || state.strategy === 'avalanche') {
      rollover += Math.max(25, roundCents(c.initialBalance * 0.02));
    }
  }

  const totalDue = roundCents(state.totalBalance + burn);
  state.monthlyInterestBurn = roundCents(burn);
  state.monthlyTotalPayment = Math.min(totalDue, roundCents(minSum + rollover));
  state.projection = projectPayoff(state.cards, state.strategy, state.extraBudget);
}

export interface StepResult {
  paidOffCards: CreditCard[];
  hikeTriggered: AprHikeEvent | null;
  victory: boolean;
}

const HIKE_SCHEDULE = [
  { month: 4, delta: 4.5 },
  { month: 10, delta: 3.5 },
  { month: 18, delta: 4.0 },
];

export function triggerAprHike(state: SimState, deltaApr = 4.5): AprHikeEvent | null {
  const active = state.cards.filter((c) => c.balance > 0.005);
  if (active.length === 0) return null;

  // Prefer a card not yet hiked with substantial balance
  const candidates = active.filter((c) => !c.hiked);
  const pool = candidates.length > 0 ? candidates : active;
  pool.sort((a, b) => b.balance - a.balance);
  const target = pool[0];

  const oldApr = target.apr;
  const newApr = roundCents(Math.min(35.99, oldApr + deltaApr));
  target.apr = newApr;
  target.hiked = true;

  const extraMonthlyInterest = roundCents(
    calcMonthlyInterest(target.balance, newApr) - calcMonthlyInterest(target.balance, oldApr)
  );

  const event: AprHikeEvent = {
    month: state.month,
    cardId: target.id,
    cardName: target.name,
    oldApr,
    newApr,
    deltaApr: roundCents(newApr - oldApr),
    extraMonthlyInterest,
    active: true,
  };

  state.activeHike = event;
  state.hikesTriggered++;
  state.running = false; // Pause briefly so player can react strategically
  refreshMonthlyEstimates(state);
  state.lastEventMessage = `ALERT: ${target.name} APR jumped ${oldApr.toFixed(2)}% → ${newApr.toFixed(2)}% (+$${extraMonthlyInterest.toFixed(2)}/mo interest)! Adapt your strategy!`;
  return event;
}

export function stepSimulationMonth(state: SimState, payFullNow = false): StepResult {
  if (state.totalBalance <= 0.005) {
    return { paidOffCards: [], hikeTriggered: null, victory: false };
  }

  state.month++;
  const prevTotalBalance = state.totalBalance;
  const paidOffCards: CreditCard[] = [];

  // 1. Accrue monthly interest
  const interests = state.cards.map((c) => calcMonthlyInterest(c.balance, c.apr));

  // 2. Compute payments
  const payments = state.cards.map((c, idx) => {
    if (c.balance <= 0.005) return 0;
    if (payFullNow) return roundCents(c.balance + interests[idx]);
    return calcMinimumPayment(c.balance, interests[idx]);
  });

  // 3. Allocate extra budget + rolled-over minimums
  if (!payFullNow && state.strategy !== 'minimum') {
    let pool = state.extraBudget;
    if (state.strategy === 'snowball' || state.strategy === 'avalanche') {
      for (const c of state.cards) {
        if (c.balance <= 0.005) {
          pool += Math.max(25, roundCents(c.initialBalance * 0.02));
        }
      }
    }

    const order = state.cards
      .map((c, idx) => ({ c, idx }))
      .filter((x) => x.c.balance > 0.005)
      .sort((a, b) =>
        state.strategy === 'snowball'
          ? a.c.balance - b.c.balance || b.c.apr - a.c.apr
          : b.c.apr - a.c.apr || a.c.balance - b.c.balance
      );

    for (const { c, idx } of order) {
      if (pool <= 0.005) break;
      const maxExtra = Math.max(0, roundCents(c.balance + interests[idx] - payments[idx]));
      const applied = Math.min(pool, maxExtra);
      payments[idx] = roundCents(payments[idx] + applied);
      pool = roundCents(pool - applied);
    }
  }

  // 4. Apply interest and payments to each card
  let monthInterestSum = 0;
  let monthPaymentSum = 0;

  for (let i = 0; i < state.cards.length; i++) {
    const c = state.cards[i];
    if (c.balance <= 0.005) {
      c.lastInterest = 0;
      c.lastPayment = 0;
      continue;
    }

    const interest = interests[i];
    const payment = payments[i];
    const principalDelta = roundCents(payment - interest);

    c.lastInterest = interest;
    c.lastPayment = payment;
    c.totalInterestPaid = roundCents(c.totalInterestPaid + interest);
    if (principalDelta > 0) {
      c.totalPrincipalPaid = roundCents(c.totalPrincipalPaid + Math.min(c.balance, principalDelta));
    }

    const nextBal = roundCents(c.balance + interest - payment);
    c.balance = nextBal < 0.01 ? 0 : nextBal;

    monthInterestSum += interest;
    monthPaymentSum += payment;

    if (c.balance === 0 && c.paidOffMonth === null) {
      c.paidOffMonth = state.month;
      c.hiked = false;
      paidOffCards.push(c);
    }
  }

  state.totalBalance = roundCents(state.cards.reduce((s, c) => s + c.balance, 0));
  state.totalInterestPaid = roundCents(state.totalInterestPaid + monthInterestSum);
  state.totalPrincipalPaid = roundCents(
    Math.max(0, state.totalInitialDebt - state.totalBalance)
  );
  state.utilization = state.totalBalance / state.totalLimit;
  state.onTimeStreak++;

  const cardsPaid = state.cards.filter((c) => c.balance <= 0.005).length;
  const balanceGrowing = state.totalBalance >= prevTotalBalance - 0.5 && state.totalBalance > 0;

  state.prevCreditScore = state.creditScore;
  state.creditScore = computeCreditScore(
    state.utilization,
    state.onTimeStreak,
    cardsPaid,
    state.cards.length,
    balanceGrowing
  );

  // Game score reflects credit health + interest efficiency
  state.score = state.creditScore;

  state.history.push({
    month: state.month,
    totalBalance: state.totalBalance,
    cumulativeInterest: state.totalInterestPaid,
    creditScore: state.creditScore,
    utilization: state.utilization,
  });
  if (state.history.length > 72) {
    state.history.shift();
  }

  // Update advisor guidance message
  if (state.totalBalance <= 0.005) {
    state.running = false;
    state.screen = 'gameover';
    state.activeHike = null;
    state.advisorGrade = computeAdvisorGrade(state);
    state.lastEventMessage = `DEBT FREE in ${state.month} months! Credit Score reached ${state.creditScore}!`;
    refreshMonthlyEstimates(state);
    return { paidOffCards, hikeTriggered: null, victory: true };
  }

  if (paidOffCards.length > 0) {
    state.lastEventMessage = `${paidOffCards.map((c) => c.name).join(' & ')} PAID OFF! Minimum payment now rolls over into your next target.`;
  } else if (state.strategy === 'minimum') {
    state.lastEventMessage = `Month ${state.month}: $${monthInterestSum.toFixed(2)} burned in APR interest vs. $${Math.max(0, monthPaymentSum - monthInterestSum).toFixed(2)} toward principal. Switch strategies to escape the trap!`;
  } else if (state.strategy === 'avalanche') {
    state.lastEventMessage = `Avalanche active: targeting highest APR first to minimize lifetime interest burn.`;
  } else if (state.strategy === 'snowball') {
    state.lastEventMessage = `Snowball active: knocking out smallest balance first for rapid momentum & rollover cash.`;
  } else {
    state.lastEventMessage = `Turbo payoff active: $${state.extraBudget}/mo extra cash accelerating principal reduction!`;
  }

  // Check for scheduled unexpected APR rate hike
  let hikeTriggered: AprHikeEvent | null = null;
  const scheduled = HIKE_SCHEDULE.find((h) => h.month === state.month);
  if (scheduled && !payFullNow) {
    hikeTriggered = triggerAprHike(state, scheduled.delta);
  }

  refreshMonthlyEstimates(state);
  return { paidOffCards, hikeTriggered, victory: false };
}

function computeAdvisorGrade(state: SimState): string {
  const interestRatio = state.totalInterestPaid / Math.max(1, state.totalInitialDebt);
  if (interestRatio <= 0.12 && state.creditScore >= 770) return 'S';
  if (interestRatio <= 0.22 && state.creditScore >= 740) return 'A';
  if (interestRatio <= 0.4) return 'B';
  return 'C';
}
