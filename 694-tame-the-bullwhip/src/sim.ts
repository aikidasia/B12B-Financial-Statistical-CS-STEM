import type {
  AlertStatus,
  BaselineSummary,
  RationingMode,
  RunResult,
  SimSettings,
  TierConfig,
  TierId,
  TierPolicy,
  TierState,
  WeekSnapshot,
} from './types';

export const TOTAL_WEEKS = 28;
export const TARGET_FULFILLMENT = 95.0;

export const TIER_CONFIGS: readonly TierConfig[] = [
  {
    id: 0,
    name: 'Retailer',
    shortName: 'RET',
    color: '#34d399',
    colorHex: 0x34d399,
    spriteKey: 'retailer_store',
    leadTime: 2,
    holdingCostPerUnit: 1.0,
    stockoutCostPerUnit: 4.0,
    overstockThreshold: 140,
  },
  {
    id: 1,
    name: 'Wholesaler',
    shortName: 'WHL',
    color: '#60a5fa',
    colorHex: 0x60a5fa,
    spriteKey: 'wholesaler_hub',
    leadTime: 2,
    holdingCostPerUnit: 0.8,
    stockoutCostPerUnit: 3.2,
    overstockThreshold: 150,
  },
  {
    id: 2,
    name: 'Distributor',
    shortName: 'DST',
    color: '#a78bfa',
    colorHex: 0xa78bfa,
    spriteKey: 'distributor_depot',
    leadTime: 2,
    holdingCostPerUnit: 0.6,
    stockoutCostPerUnit: 2.5,
    overstockThreshold: 160,
  },
  {
    id: 3,
    name: 'Factory',
    shortName: 'FAC',
    color: '#fb923c',
    colorHex: 0xfb923c,
    spriteKey: 'factory_plant',
    leadTime: 2,
    holdingCostPerUnit: 0.5,
    stockoutCostPerUnit: 2.0,
    overstockThreshold: 170,
  },
] as const;

export function createDefaultSettings(): SimSettings {
  const defaultTier = (): TierPolicy => ({ reorderPoint: 180, safetyStock: 50 });
  return {
    posSharing: false,
    maWindow: 1,
    rationing: 'unrationed',
    tiers: [defaultTier(), defaultTier(), defaultTier(), defaultTier()],
  };
}

/**
 * Deterministic 28-week customer demand & upstream raw-material event schedule.
 * Weeks 1-4: Steady 100 u/wk equilibrium.
 * Week 5: Classic +5% customer demand bump (100 -> 105).
 * Weeks 10-12: Mild market demand ripple.
 * Weeks 15-17: Upstream Raw Material Bottleneck (82 u/wk cap).
 * Weeks 21-23: Late-quarter demand pulse.
 */
export function getScheduleForWeek(week: number): {
  demand: number;
  rawCap: number | null;
  eventText: string;
  eventSeverity: 'info' | 'warn' | 'alert';
} {
  if (week <= 4) {
    return {
      demand: 100,
      rawCap: null,
      eventText:
        week === 4
          ? 'Week 4: Equilibrium holding at 100 u/wk. Market shift expected next week!'
          : `Week ${week}: Baseline steady customer demand (100 u/wk).`,
      eventSeverity: 'info',
    };
  }
  if (week === 5) {
    return {
      demand: 105,
      rawCap: null,
      eventText: 'Week 5: +5% Customer Demand Bump (100 -> 105 u/wk)! Watch upstream orders!',
      eventSeverity: 'warn',
    };
  }
  if (week <= 9) {
    return {
      demand: 105,
      rawCap: null,
      eventText: `Week ${week}: Demand steady at 105 u/wk. Observe lead-time feedback waves.`,
      eventSeverity: 'info',
    };
  }
  if (week === 10) {
    return {
      demand: 110,
      rawCap: null,
      eventText: 'Week 10: Minor Retail Demand Ripple (110 u/wk). Smooth forecasts with Moving Avg!',
      eventSeverity: 'warn',
    };
  }
  if (week === 11) {
    return {
      demand: 112,
      rawCap: null,
      eventText: 'Week 11: Demand Ripple Peak (112 u/wk). Avoid panic over-ordering!',
      eventSeverity: 'warn',
    };
  }
  if (week === 12) {
    return {
      demand: 107,
      rawCap: null,
      eventText: 'Week 12: Demand easing back to 107 u/wk.',
      eventSeverity: 'info',
    };
  }
  if (week <= 14) {
    return {
      demand: 105,
      rawCap: null,
      eventText:
        week === 14
          ? 'Week 14: Advisory — Upstream raw material supplier slowdown incoming next week!'
          : 'Week 13: Demand steady at 105 u/wk.',
      eventSeverity: week === 14 ? 'warn' : 'info',
    };
  }
  if (week >= 15 && week <= 17) {
    return {
      demand: 105,
      rawCap: 82,
      eventText: `Week ${week}: RAW MATERIAL BOTTLENECK! Factory capped at 82 u/wk — ration stock!`,
      eventSeverity: 'alert',
    };
  }
  if (week === 18) {
    return {
      demand: 105,
      rawCap: null,
      eventText: 'Week 18: Raw material supply restored! Clear backlogs without over-shooting.',
      eventSeverity: 'info',
    };
  }
  if (week <= 20) {
    return {
      demand: 106,
      rawCap: null,
      eventText: `Week ${week}: Post-bottleneck recovery at 106 u/wk.`,
      eventSeverity: 'info',
    };
  }
  if (week === 21) {
    return {
      demand: 112,
      rawCap: null,
      eventText: 'Week 21: Seasonal Demand Pulse (112 u/wk). Keep buffers balanced!',
      eventSeverity: 'warn',
    };
  }
  if (week === 22) {
    return {
      demand: 114,
      rawCap: null,
      eventText: 'Week 22: Seasonal Pulse Peak (114 u/wk).',
      eventSeverity: 'warn',
    };
  }
  if (week === 23) {
    return {
      demand: 108,
      rawCap: null,
      eventText: 'Week 23: Seasonal pulse subsiding (108 u/wk).',
      eventSeverity: 'info',
    };
  }
  return {
    demand: 105,
    rawCap: null,
    eventText:
      week === TOTAL_WEEKS
        ? 'Week 28: Final week complete! Auditing supply-chain performance.'
        : `Week ${week}: Final stabilization sprint (105 u/wk).`,
    eventSeverity: 'info',
  };
}

export class SupplyChainSim {
  public week = 0;
  public settings: SimSettings;
  public tiers: [TierState, TierState, TierState, TierState];
  public history: WeekSnapshot[] = [];
  public totalCost = 0;
  public totalCustomerDemand = 0;
  public totalCustomerFulfilled = 0;
  public customerDemandHistory: number[] = [100, 100, 100, 100];
  public latestEventText = 'Steady demand (100 u/wk). Prepare for Week 5 demand shift!';
  public latestEventSeverity: 'info' | 'warn' | 'alert' = 'info';
  public currentRawCap: number | null = null;
  public baseline: BaselineSummary;

  constructor(settings?: SimSettings, skipBaseline = false) {
    this.settings = settings ? structuredClone(settings) : createDefaultSettings();
    this.tiers = this.createInitialTiers();
    this.baseline = skipBaseline
      ? { totalCost: 18000, fulfillmentRate: 84, bullwhipIndex: 5.0, targetCost: 11500 }
      : SupplyChainSim.computeBaseline();
    this.recordInitialSnapshot();
  }

  private createInitialTiers(): [TierState, TierState, TierState, TierState] {
    const makeTier = (id: TierId): TierState => ({
      id,
      inventory: 70,
      backlog: 0,
      pipeline: [100, 100],
      infoDelayQueue: [100],
      demandHistory: [100, 100, 100, 100],
      forecast: 100,
      lastIncomingDemand: 100,
      lastShipped: 100,
      lastOrderPlaced: 100,
      weeklyHoldingCost: 0,
      weeklyStockoutCost: 0,
      alert: 'normal',
    });
    return [makeTier(0), makeTier(1), makeTier(2), makeTier(3)];
  }

  private recordInitialSnapshot(): void {
    this.history = [
      {
        week: 0,
        customerDemand: 100,
        rawMaterialCap: null,
        orders: [100, 100, 100, 100],
        inventories: [70, 70, 70, 70],
        backlogs: [0, 0, 0, 0],
        shipments: [100, 100, 100, 100],
        totalCostCumulative: 0,
        fulfillmentRate: 100,
        bullwhipIndex: 1.0,
        eventText: this.latestEventText,
        eventSeverity: 'info',
      },
    ];
  }

  public reset(preserveSettings = false): void {
    if (!preserveSettings) {
      this.settings = createDefaultSettings();
    }
    this.week = 0;
    this.tiers = this.createInitialTiers();
    this.totalCost = 0;
    this.totalCustomerDemand = 0;
    this.totalCustomerFulfilled = 0;
    this.customerDemandHistory = [100, 100, 100, 100];
    this.latestEventText = 'Steady demand (100 u/wk). Prepare for Week 5 demand shift!';
    this.latestEventSeverity = 'info';
    this.currentRawCap = null;
    this.recordInitialSnapshot();
  }

  public isComplete(): boolean {
    return this.week >= TOTAL_WEEKS;
  }

  public getFulfillmentRate(): number {
    if (this.totalCustomerDemand <= 0) return 100;
    return Math.min(100, (this.totalCustomerFulfilled / this.totalCustomerDemand) * 100);
  }

  /**
   * Computes Bullwhip Index: ratio of upstream Factory order standard deviation
   * to Customer demand standard deviation (clamped gracefully when variance is tiny).
   */
  public getBullwhipIndex(): number {
    if (this.history.length <= 2) return 1.0;
    const cust = this.history.slice(1).map((h) => h.customerDemand);
    const fac = this.history.slice(1).map((h) => h.orders[3]);
    const stdCust = stdDev(cust);
    const stdFac = stdDev(fac);
    if (stdCust < 0.5) {
      return Math.max(1.0, Math.round((1 + stdFac / 15) * 10) / 10);
    }
    return Math.max(0.5, Math.min(25.0, Math.round((stdFac / stdCust) * 10) / 10));
  }

  public stepWeek(): WeekSnapshot {
    if (this.week >= TOTAL_WEEKS) {
      return this.history[this.history.length - 1];
    }

    this.week += 1;
    const sched = getScheduleForWeek(this.week);
    const customerDemand = sched.demand;
    this.currentRawCap = sched.rawCap;
    this.latestEventText = sched.eventText;
    this.latestEventSeverity = sched.eventSeverity;
    this.customerDemandHistory.push(customerDemand);

    // 1. Receive arriving shipments from inbound pipelines
    for (let i = 0; i < 4; i++) {
      const tier = this.tiers[i];
      const arriving = tier.pipeline.shift() ?? 100;
      tier.inventory += arriving;
    }

    // 2. Fulfill orders & push outbound shipments into downstream pipelines (all 4 tiers first)
    const shipments: [number, number, number, number] = [0, 0, 0, 0];
    const incomingList: [number, number, number, number] = [customerDemand, 0, 0, 0];

    for (let i = 0; i < 4; i++) {
      const tier = this.tiers[i];
      const policy = this.settings.tiers[i];

      let incoming = customerDemand;
      if (i > 0) {
        const downstreamOrder = this.tiers[i - 1].lastOrderPlaced;
        if (this.settings.posSharing) {
          incoming = downstreamOrder;
        } else {
          tier.infoDelayQueue.push(downstreamOrder);
          incoming = tier.infoDelayQueue.shift() ?? downstreamOrder;
        }
      }

      incomingList[i] = incoming;
      tier.lastIncomingDemand = incoming;

      const totalObligation = incoming + tier.backlog;

      let maxShippable = tier.inventory;
      const inShortage = tier.inventory < totalObligation || this.currentRawCap !== null;
      if (inShortage && this.settings.rationing === 'reserve') {
        const reserveFloor = Math.round(policy.safetyStock * 0.25);
        maxShippable = Math.max(0, tier.inventory - reserveFloor);
      } else if (inShortage && this.settings.rationing === 'fair_share') {
        maxShippable =
          tier.inventory < totalObligation
            ? Math.round(tier.inventory * 0.92)
            : tier.inventory;
      }

      const shipped = Math.min(totalObligation, maxShippable);
      tier.inventory -= shipped;
      tier.backlog = Math.max(0, totalObligation - shipped);
      tier.lastShipped = shipped;
      shipments[i] = shipped;

      if (i === 0) {
        this.totalCustomerDemand += customerDemand;
        this.totalCustomerFulfilled += Math.min(customerDemand, shipped);
      } else {
        this.tiers[i - 1].pipeline.push(shipped);
      }
    }

    // 3. Forecast demand & compute new order quantities (now that inbound pipelines are up to date)
    for (let i = 0; i < 4; i++) {
      const tier = this.tiers[i];
      const cfg = TIER_CONFIGS[i];
      const policy = this.settings.tiers[i];

      const observedForForecast = this.settings.posSharing ? customerDemand : incomingList[i];
      tier.demandHistory.push(observedForForecast);
      const win = this.settings.maWindow;
      const slice = tier.demandHistory.slice(-win);
      const avgForecast = slice.reduce((a, b) => a + b, 0) / slice.length;
      tier.forecast = Math.round(avgForecast * 10) / 10;

      // At equilibrium: tiers 0-2 have 2 shipments in pipeline (onOrder=200);
      // Factory (i=3) has 1 batch in pipeline before placing its new order (onOrder=100).
      const onOrder = tier.pipeline.reduce((a, b) => a + b, 0);
      const effectiveLead = i === 3 ? cfg.leadTime - 1 : cfg.leadTime;
      const eqOnOrder = effectiveLead * 100;
      const ropOffset = (policy.reorderPoint - 180) * 0.6;
      const targetPos = avgForecast * effectiveLead + policy.safetyStock + 20 + ropOffset;

      let orderQty: number;
      if (this.settings.posSharing) {
        const inventoryPos = tier.inventory + onOrder - tier.backlog;
        const gap = targetPos - inventoryPos;
        const smoothingAlpha = win >= 4 ? 0.35 : win === 2 ? 0.45 : 0.55;
        orderQty = Math.round(avgForecast + gap * smoothingAlpha);
      } else {
        // Classic Sterman Beer-Game Bullwhip dynamics:
        // Exact equilibrium on Weeks 1-4; amplifies Week 5 +5% bump upstream!
        const perceivedOnOrder = eqOnOrder + (onOrder - eqOnOrder) * 0.25;
        const perceivedPos = tier.inventory + perceivedOnOrder - tier.backlog * 1.4;
        const gap = targetPos - perceivedPos;
        const reactiveGain = win === 1 ? 0.92 : win === 2 ? 0.72 : win === 4 ? 0.55 : 0.42;
        let panicBoost = 0;
        if (tier.backlog > 0) {
          if (this.settings.rationing === 'unrationed') {
            panicBoost = Math.round(tier.backlog * 0.32 + 12);
          } else if (this.settings.rationing === 'fair_share') {
            panicBoost = Math.round(tier.backlog * 0.08);
          } else {
            panicBoost = Math.round(tier.backlog * 0.16);
          }
        }
        orderQty = Math.round(avgForecast + gap * reactiveGain + panicBoost);
      }

      orderQty = Math.max(0, Math.min(260, orderQty));
      tier.lastOrderPlaced = orderQty;
    }

    // 5. Factory receives production into its pipeline (subject to Raw Material Bottleneck!)
    const factory = this.tiers[3];
    const factoryProduction =
      this.currentRawCap !== null
        ? Math.min(factory.lastOrderPlaced, this.currentRawCap)
        : factory.lastOrderPlaced;
    factory.pipeline.push(factoryProduction);

    // 6. Compute weekly costs and alert statuses
    let weekCost = 0;
    for (let i = 0; i < 4; i++) {
      const tier = this.tiers[i];
      const cfg = TIER_CONFIGS[i];
      const policy = this.settings.tiers[i];
      tier.weeklyHoldingCost = Math.round(tier.inventory * cfg.holdingCostPerUnit);
      tier.weeklyStockoutCost = Math.round(tier.backlog * cfg.stockoutCostPerUnit);
      weekCost += tier.weeklyHoldingCost + tier.weeklyStockoutCost;

      if (tier.backlog > 0 || tier.inventory <= 0) {
        tier.alert = 'stockout';
      } else if (tier.inventory > policy.safetyStock + cfg.overstockThreshold) {
        tier.alert = 'overstock';
      } else {
        tier.alert = 'normal';
      }
    }

    this.totalCost += weekCost;

    const snapshot: WeekSnapshot = {
      week: this.week,
      customerDemand,
      rawMaterialCap: this.currentRawCap,
      orders: [
        this.tiers[0].lastOrderPlaced,
        this.tiers[1].lastOrderPlaced,
        this.tiers[2].lastOrderPlaced,
        this.tiers[3].lastOrderPlaced,
      ],
      inventories: [
        this.tiers[0].inventory,
        this.tiers[1].inventory,
        this.tiers[2].inventory,
        this.tiers[3].inventory,
      ],
      backlogs: [
        this.tiers[0].backlog,
        this.tiers[1].backlog,
        this.tiers[2].backlog,
        this.tiers[3].backlog,
      ],
      shipments,
      totalCostCumulative: this.totalCost,
      fulfillmentRate: Math.round(this.getFulfillmentRate() * 10) / 10,
      bullwhipIndex: this.getBullwhipIndex(),
      eventText: this.latestEventText,
      eventSeverity: this.latestEventSeverity,
    };

    this.history.push(snapshot);
    return snapshot;
  }

  public evaluateRun(): RunResult {
    const fulfillmentRate = Math.round(this.getFulfillmentRate() * 10) / 10;
    const bullwhipIndex = this.getBullwhipIndex();
    const targetCost = this.baseline.targetCost;
    const baselineCost = this.baseline.totalCost;
    const savingsPct = Math.round(((baselineCost - this.totalCost) / Math.max(1, baselineCost)) * 100);

    const passed = fulfillmentRate >= TARGET_FULFILLMENT && this.totalCost <= targetCost;
    let grade: RunResult['grade'] = 'F';
    if (passed) {
      if (fulfillmentRate >= 98.5 && this.totalCost <= targetCost * 0.78 && bullwhipIndex <= 1.6) {
        grade = 'S';
      } else if (fulfillmentRate >= 97 && this.totalCost <= targetCost * 0.88) {
        grade = 'A';
      } else if (fulfillmentRate >= 95.5) {
        grade = 'B';
      } else {
        grade = 'C';
      }
    } else if (fulfillmentRate >= 90 && this.totalCost <= baselineCost * 0.9) {
      grade = 'C';
    }

    let summaryText: string;
    if (passed) {
      summaryText = `Excellent stabilization! You beat the $${targetCost.toLocaleString()} target while keeping fulfillment at ${fulfillmentRate}% and cutting costs by ${Math.max(0, savingsPct)}% versus an unmanaged no-sharing chain.`;
    } else if (fulfillmentRate < TARGET_FULFILLMENT) {
      summaryText = `Fulfillment fell to ${fulfillmentRate}% (target >= ${TARGET_FULFILLMENT}%). Try enabling POS Data Sharing, raising Safety Stock slightly before Week 15, and using Fair-Share rationing during the bottleneck.`;
    } else {
      summaryText = `Fulfillment was strong (${fulfillmentRate}%), but total cost ($${this.totalCost.toLocaleString()}) exceeded the $${targetCost.toLocaleString()} target. Lower excess Safety Stock/ROP or widen the Moving Average to cut overstock fees.`;
    }

    return {
      passed,
      grade,
      totalCost: this.totalCost,
      targetCost,
      baselineCost,
      savingsPct,
      fulfillmentRate,
      bullwhipIndex,
      summaryText,
    };
  }

  public static computeBaseline(): BaselineSummary {
    const sim = new SupplyChainSim(createDefaultSettings(), true);
    for (let w = 0; w < TOTAL_WEEKS; w++) {
      sim.stepWeek();
    }
    const totalCost = sim.totalCost;
    // Target cost is ~62% of the unmanaged no-sharing baseline, rounded to nearest $250
    const targetCost = Math.round((totalCost * 0.62) / 250) * 250;
    return {
      totalCost,
      fulfillmentRate: Math.round(sim.getFulfillmentRate() * 10) / 10,
      bullwhipIndex: sim.getBullwhipIndex(),
      targetCost: Math.max(6500, targetCost),
    };
  }
}

function stdDev(values: number[]): number {
  if (values.length <= 1) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - mean) * (v - mean), 0) / values.length;
  return Math.sqrt(variance);
}
