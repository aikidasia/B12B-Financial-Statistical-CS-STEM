import type {
  BulkTierConfig,
  BulkTierId,
  DayRecord,
  EconomicsSnapshot,
  LocationConfig,
  LocationId,
  MarketEvent,
} from './types';

export const MAX_DAYS = 14;
export const STARTING_RAINY_DAY_FUND = 150;
export const BASE_VARIABLE_COST = 2.20;
export const MIN_PRICE = 2.0;
export const MAX_PRICE = 10.0;
export const PRICE_STEP = 0.25;
export const GRAPH_MAX_CUPS = 120;
export const GRAPH_MAX_DOLLARS = 700;

export const BULK_TIERS: Record<BulkTierId, BulkTierConfig> = {
  standard: {
    id: 'standard',
    name: 'Local Market',
    shortName: 'Standard',
    dailyFixedFee: 0,
    varCostSavings: 0,
    tagline: '$0/day · Base fruit cost',
  },
  crate: {
    id: 'crate',
    name: 'Crate Deal',
    shortName: 'Crate Deal',
    dailyFixedFee: 14,
    varCostSavings: 0.50,
    tagline: '+$14/day · Save $0.50/cup',
  },
  coop: {
    id: 'coop',
    name: 'Co-op Bulk',
    shortName: 'Co-op Bulk',
    dailyFixedFee: 32,
    varCostSavings: 1.05,
    tagline: '+$32/day · Save $1.05/cup',
  },
};

export const BULK_TIER_ORDER: BulkTierId[] = ['standard', 'crate', 'coop'];

export const LOCATIONS: Record<LocationId, LocationConfig> = {
  sidewalk: {
    id: 'sidewalk',
    name: 'Sidewalk Pop-Up',
    monthlyRent: 2700,
    dailyRent: 90,
    demandMultiplier: 1.0,
    tagline: '$2,700/mo ($90/day) · 1.0× traffic',
  },
  park: {
    id: 'park',
    name: 'Park Corner',
    monthlyRent: 4050,
    dailyRent: 135,
    demandMultiplier: 1.35,
    tagline: '$4,050/mo ($135/day) · 1.35× traffic',
  },
};

export const LOCATION_ORDER: LocationId[] = ['sidewalk', 'park'];

export function getMarketEventForDay(day: number): MarketEvent {
  if (day >= 6 && day <= 10) {
    return {
      id: 'supply_hike',
      title: 'Supply Chain Hike!',
      badge: 'Fruit Hike +$1.35/cup',
      description:
        'A regional berry & mango shortage just spiked ingredient costs by +$1.35 per cup! Watch the Total Cost line tilt up—raise price, negotiate a Bulk Deal, or lean on your Rainy-Day Fund.',
      varCostDelta: 1.35,
      demandMultiplier: 1.0,
      severity: 'warning',
    };
  }
  if (day >= 11) {
    return {
      id: 'festival',
      title: 'Sunny Street Festival!',
      badge: 'Festival +25% Crowd',
      description:
        'Foot traffic jumps +25% for the neighborhood festival! Fruit costs eased slightly (+$0.70/cup). Tune your price & bulk tier to finish Week 2 strong!',
      varCostDelta: 0.70,
      demandMultiplier: 1.25,
      severity: 'bonus',
    };
  }
  return {
    id: 'normal',
    title: 'Sunny Neighborhood Market',
    badge: 'Normal Market',
    description:
      'Steady neighborhood foot traffic and standard wholesale fruit prices. Find your break-even point and build up your Rainy-Day Fund!',
    varCostDelta: 0,
    demandMultiplier: 1.0,
    severity: 'info',
  };
}

/**
 * Elastic customer demand curve:
 * Lower prices draw big crowds; higher prices sharply reduce daily cups sold.
 */
export function computeProjectedDemand(
  price: number,
  locationId: LocationId,
  event: MarketEvent
): number {
  const loc = LOCATIONS[locationId];
  const highPricePenalty = price > 5.5 ? 2.2 * Math.pow(price - 5.5, 2) : 0;
  const baseCups = Math.max(0, 108 - 11.2 * price - highPricePenalty);
  const scaled = Math.round(baseCups * loc.demandMultiplier * event.demandMultiplier);
  return Math.max(0, Math.min(GRAPH_MAX_CUPS, scaled));
}

export function getCustomerMood(price: number, demand: number): {
  label: string;
  tone: 'hot' | 'good' | 'warn' | 'cold';
} {
  if (demand <= 6) {
    return { label: 'Priced Out!', tone: 'cold' };
  }
  if (price <= 3.25) {
    return { label: 'Bargain Rush!', tone: 'hot' };
  }
  if (price <= 5.5) {
    return { label: 'Happy Crowd', tone: 'good' };
  }
  if (price <= 7.0) {
    return { label: 'Selective Buyers', tone: 'warn' };
  }
  return { label: 'Too Steep!', tone: 'cold' };
}

export function computeEconomics(
  price: number,
  bulkTier: BulkTierId,
  locationId: LocationId,
  day: number
): EconomicsSnapshot {
  const tier = BULK_TIERS[bulkTier];
  const loc = LOCATIONS[locationId];
  const event = getMarketEventForDay(day);

  const variableCostPerCup = roundCents(
    Math.max(0.5, BASE_VARIABLE_COST + event.varCostDelta - tier.varCostSavings)
  );
  const dailyFixedCost = roundCents(loc.dailyRent + tier.dailyFixedFee);
  const contributionMargin = roundCents(price - variableCostPerCup);

  let breakEvenCups: number | null = null;
  let breakEvenDollars: number | null = null;
  if (contributionMargin > 0.001) {
    breakEvenCups = dailyFixedCost / contributionMargin;
    breakEvenDollars = breakEvenCups * price;
  }

  const projectedDemand = computeProjectedDemand(price, locationId, event);
  const projectedRevenue = roundCents(price * projectedDemand);
  const projectedTotalCost = roundCents(dailyFixedCost + variableCostPerCup * projectedDemand);
  const projectedProfit = roundCents(projectedRevenue - projectedTotalCost);
  const profitMarginPct =
    projectedRevenue > 0 ? (projectedProfit / projectedRevenue) * 100 : -100;

  const mood = getCustomerMood(price, projectedDemand);

  return {
    price,
    baseVarCost: BASE_VARIABLE_COST,
    eventVarCostDelta: event.varCostDelta,
    bulkSavings: tier.varCostSavings,
    variableCostPerCup,
    dailyRent: loc.dailyRent,
    monthlyRent: loc.monthlyRent,
    bulkFixedFee: tier.dailyFixedFee,
    dailyFixedCost,
    contributionMargin,
    breakEvenCups,
    breakEvenDollars,
    projectedDemand,
    projectedRevenue,
    projectedTotalCost,
    projectedProfit,
    profitMarginPct,
    customerMood: mood.label,
    moodTone: mood.tone,
  };
}

/**
 * Deterministic mild daily foot-traffic variance (+/- 2 cups) so each day feels alive
 * while remaining predictable and reproducible for testing.
 */
export function simulateDayOutcome(
  day: number,
  price: number,
  bulkTier: BulkTierId,
  locationId: LocationId,
  currentRainyDayFund: number
): DayRecord {
  const econ = computeEconomics(price, bulkTier, locationId, day);
  const event = getMarketEventForDay(day);

  // Small deterministic wave (-2..+2 cups) when demand > 4
  const jitterPattern = [0, 1, -1, 2, -1, 0, -2, 1, 0, 2, 1, -1, 2, 1];
  const jitter = econ.projectedDemand > 4 ? jitterPattern[(day - 1) % jitterPattern.length] : 0;
  const cupsSold = Math.max(0, Math.min(GRAPH_MAX_CUPS, econ.projectedDemand + jitter));

  const revenue = roundCents(price * cupsSold);
  const variableCost = roundCents(econ.variableCostPerCup * cupsSold);
  const totalCost = roundCents(econ.dailyFixedCost + variableCost);
  const netProfit = roundCents(revenue - totalCost);
  const rainyDayAfter = roundCents(currentRainyDayFund + netProfit);

  return {
    day,
    price,
    bulkTier,
    locationId,
    eventId: event.id,
    cupsSold,
    revenue,
    fixedCost: econ.dailyFixedCost,
    variableCost,
    totalCost,
    netProfit,
    rainyDayAfter,
  };
}

export function roundCents(val: number): number {
  return Math.round(val * 100) / 100;
}

export function formatMoney(val: number, showSign = false): string {
  const abs = Math.abs(val);
  const formatted = abs >= 1000
    ? abs.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
    : abs % 1 === 0
      ? abs.toFixed(0)
      : abs.toFixed(2);
  if (val < -0.005) return `-$${formatted}`;
  if (showSign && val > 0.005) return `+$${formatted}`;
  return `$${formatted}`;
}

export function formatMoneyExact(val: number, showSign = false): string {
  const abs = Math.abs(val).toFixed(2);
  if (val < -0.005) return `-$${abs}`;
  if (showSign && val > 0.005) return `+$${abs}`;
  return `$${abs}`;
}

export function getStarRating(cumulativeProfit: number, bankrupt: boolean): number {
  if (bankrupt || cumulativeProfit < 200) return 0;
  if (cumulativeProfit >= 950) return 3;
  if (cumulativeProfit >= 600) return 2;
  return 1;
}
