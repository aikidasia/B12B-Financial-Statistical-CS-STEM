import { RhetoricPassage, StationMeta } from '../types';

export const STARTING_FUNDS = 450_000;
export const STARTING_CARBON = 120;
export const CARBON_NEUTRAL_THRESHOLD = 100;

export const STATIONS: StationMeta[] = [
  {
    id: 1,
    shortName: 'Impact Brief',
    title: 'Environmental Impact Brief',
    discipline: 'ELA / RHETORIC AUDIT',
    spriteKey: 'console_env',
    accentHex: 0x10b981,
    accentCss: '#10b981',
    nx: 0.14,
    ny: 0.48,
  },
  {
    id: 2,
    shortName: 'Solar Grid',
    title: 'Solar Microgrid & Battery Sizing',
    discipline: 'PHYSICS / APPLIED MATH',
    spriteKey: 'console_solar',
    accentHex: 0xf59e0b,
    accentCss: '#f59e0b',
    nx: 0.30,
    ny: 0.72,
  },
  {
    id: 3,
    shortName: 'Survey Data',
    title: 'Community Survey Verification',
    discipline: 'STATISTICS / DATA SCIENCE',
    spriteKey: 'console_survey',
    accentHex: 0x22d3ee,
    accentCss: '#22d3ee',
    nx: 0.50,
    ny: 0.79,
  },
  {
    id: 4,
    shortName: '5-Yr Budget',
    title: '5-Year Break-Even Budget',
    discipline: 'FINANCIAL LITERACY',
    spriteKey: 'console_budget',
    accentHex: 0x34d399,
    accentCss: '#34d399',
    nx: 0.70,
    ny: 0.72,
  },
  {
    id: 5,
    shortName: 'Launch Memo',
    title: 'Executive Launch Memo',
    discipline: 'CROSS-CURRICULAR SYNTHESIS',
    spriteKey: 'console_memo',
    accentHex: 0xfbbf24,
    accentCss: '#fbbf24',
    nx: 0.86,
    ny: 0.48,
  },
];

// Station 1: Environmental Impact Brief passages
export const STATION_1_PASSAGES: RhetoricPassage[] = [
  {
    id: 'stormwater',
    heading: 'Claim 1: Site Stormwater & Parking',
    excerpt:
      '"Either we pave the entire 2-acre east lot for maximum parking, or the community hub will have zero visitors and fail immediately."',
    flawOptions: [
      'False Dichotomy (presents only two extreme choices)',
      'Cherry-Picked Data (uses an outlier month)',
      'Unverified Projection (relies on hearsay)',
    ],
    correctFlawIndex: 0,
    revisionOptions: [
      'Install permeable paving on 0.6 acres while preserving 1.4 acres as a bioswale wetland buffer, supporting transit and 40 shared stalls.',
      'Pave 1.8 acres with standard asphalt so parking is always empty and expand drainage pipes later if flooding occurs.',
      'Eliminate all vehicle access and assume every visitor will walk regardless of mobility needs.',
    ],
    correctRevisionIndex: 0,
    explanation:
      'Framing development as "pave everything or fail" is a false dichotomy. Permeable paving plus a bioswale buffer satisfies both access and watershed protection.',
  },
  {
    id: 'solar_irradiance',
    heading: 'Claim 2: Solar Irradiance Baseline',
    excerpt:
      '"Last July\'s record heatwave delivered 7.8 peak sun hours per day, proving our roof will generate 7.8 peak hours every day of the year."',
    flawOptions: [
      'Appeal to Emotion (uses sentimental language)',
      'Cherry-Picked Data (generalizes from a single peak outlier)',
      'False Dichotomy (ignores middle options)',
    ],
    correctFlawIndex: 1,
    revisionOptions: [
      'Assume 7.0 peak sun hours year-round because summer afternoons are sunny.',
      'Use the 10-year NOAA regional annual average of 5.0 peak sun hours/day to model reliable year-round solar generation.',
      'Skip irradiance modeling and size panels by roof square footage alone.',
    ],
    correctRevisionIndex: 1,
    explanation:
      'Extrapolating an entire year from one record July week is cherry-picked data. Engineering requires the 10-year annual average (5.0 peak sun hrs/day).',
  },
  {
    id: 'air_quality',
    heading: 'Claim 3: Emissions & Air Quality',
    excerpt:
      '"Anyone who truly cares about our children\'s future knows this building will effortlessly erase all neighborhood pollution overnight."',
    flawOptions: [
      'Cherry-Picked Data (selects favorable dates)',
      'Unverified Projection (quotes an unnamed source)',
      'Appeal to Emotion (substitutes sentiment for measurable evidence)',
    ],
    correctFlawIndex: 2,
    revisionOptions: [
      'Remind readers that clean air is inspiring so technical metrics are unnecessary.',
      'Replacing natural-gas HVAC with all-electric heat pumps and rooftop solar is projected to cut site emissions by 140 tCO2e annually.',
      'Promise zero regional traffic emissions within 30 days of opening.',
    ],
    correctRevisionIndex: 1,
    explanation:
      'Guilt-framing ("anyone who truly cares") without metrics is an appeal to emotion. Specifying heat pumps + solar yielding 140 tCO2e/yr provides verifiable impact.',
  },
  {
    id: 'zero_waste',
    heading: 'Claim 4: Zero-Waste Operations',
    excerpt:
      '"A neighboring town\'s mayor casually mentioned their center recycles almost everything, so we can guarantee 100% landfill diversion on Day 1."',
    flawOptions: [
      'Unverified Projection (anecdote treated as guaranteed metric)',
      'False Dichotomy (forces an either/or choice)',
      'Appeal to Emotion (triggers fear or guilt)',
    ],
    correctFlawIndex: 0,
    revisionOptions: [
      'Keep the 100% Day-1 guarantee because ambitious slogans motivate staff.',
      'Avoid setting any recycling target so the hub cannot miss expectations.',
      'Contract a certified municipal composting and recycling hauler with quarterly waste audits targeting 85% verified diversion in Year 1.',
    ],
    correctRevisionIndex: 2,
    explanation:
      'Casual secondhand anecdotes cannot guarantee 100% diversion. Certified haulers and quarterly audits establish an achievable, verifiable 85% Year-1 target.',
  },
];

// Station 2: Engineering Constants
export const SOLAR_SPEC = {
  dailyLoadKwh: 240,
  systemEfficiency: 0.8,
  batteryDoD: 0.8,
  requiredAutonomyDays: 2.0,
  costPerSolarKw: 2200,
  costPerBatteryKwh: 350,
  optimalCostCeiling: 360_000,
  minSolarKw: 30,
  maxSolarKw: 100,
  stepSolarKw: 5,
  minBatteryKwh: 300,
  maxBatteryKwh: 900,
  stepBatteryKwh: 50,
};

// Station 3: Community Survey Data
export const SURVEY_SPEC = {
  totalSample: 400,
  marginOfErrorPct: 4.9,
  districts: [
    {
      name: 'District A (Northside)',
      popSharePct: 60,
      surveyed: 150,
      yesCount: 120,
      yesPct: 80,
    },
    {
      name: 'District B (Riverview)',
      popSharePct: 40,
      surveyed: 250,
      yesCount: 150,
      yesPct: 60,
    },
  ],
  biasOptions: [
    'District B was oversampled (62.5% of respondents vs. 40% of town population), pulling the raw average down.',
    'The sample size of n = 400 is too small to compute percentages for two districts.',
    'District A\'s 80% support should be applied directly to the whole town without weighting.',
  ],
  correctBiasIndex: 0,
  weightedOptions: [67.5, 70.0, 72.0, 75.0],
  correctWeighted: 72.0,
  conservativeOptions: [62, 67, 72, 77],
  correctConservative: 67,
  verifiedAnnualRevenue: 96_000,
};

// Station 4: 5-Year Budget Parameters
export const BUDGET_SPEC = {
  stateCleanGrant: 120_000,
  bondInterestMultiplier: 1.18, // 5-year amortized total repayment factor (~6.5% APR)
  feeTiers: [
    {
      id: 'low' as const,
      label: 'Accessible ($15/mo)',
      annualBonus: 0,
      carbonDelta: 15,
      note: 'Maximum community access (+15 tCO2e)',
    },
    {
      id: 'balanced' as const,
      label: 'Balanced ($25/mo)',
      annualBonus: 24_000,
      carbonDelta: 5,
      note: '+$24k/yr revenue (+5 tCO2e)',
    },
    {
      id: 'premium' as const,
      label: 'Premium ($40/mo)',
      annualBonus: 42_000,
      carbonDelta: -10,
      note: '+$42k/yr revenue (-10 tCO2e access loss)',
    },
  ],
  omPrograms: [
    {
      id: 'standard' as const,
      label: 'Standard O&M',
      setupCost: 0,
      annualOm: 52_000,
      year4Penalty: 0,
      carbonDelta: 0,
      note: '$52k/yr operating cost',
    },
    {
      id: 'smart' as const,
      label: 'Smart Automation',
      setupCost: 20_000,
      annualOm: 40_000,
      year4Penalty: 0,
      carbonDelta: 10,
      note: '$20k setup, saves $12k/yr (+10 tCO2e)',
    },
    {
      id: 'deferred' as const,
      label: 'Deferred Maint.',
      setupCost: 0,
      annualOm: 46_000,
      year4Penalty: 24_000,
      carbonDelta: -12,
      note: 'Risks $24k Yr-4 repair (-12 tCO2e)',
    },
  ],
};

// Station 5: Executive Closing Recommendations
export const MEMO_RECOMMENDATIONS = [
  {
    id: 'balanced_launch',
    text: 'Approve immediate Phase-1 launch: the audited 140 tCO2e/yr carbon plan, 2-day resilient solar microgrid, conservative 67% utilization forecast, and fully funded 5-year debt-free budget meet every civic benchmark.',
    isBest: true,
    feedback: 'Clear, evidence-backed executive synthesis connecting all four verified stations.',
  },
  {
    id: 'delay_solar',
    text: 'Postpone the solar microgrid indefinitely and rely on fossil-fuel grid power to maximize short-term cash reserves.',
    isBest: false,
    feedback: 'Canceling the microgrid breaks the carbon-neutral mandate and invalidates Station 2\'s verified engineering.',
  },
  {
    id: 'double_fees',
    text: 'Double community user fees above survey benchmarks so the hub generates profit in Year 1 regardless of neighborhood access.',
    isBest: false,
    feedback: 'Pricing out residents contradicts the verified survey utilization model and undermines the community hub mission.',
  },
];
