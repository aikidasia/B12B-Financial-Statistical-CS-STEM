import type { EventShock, InterventionConfig } from '../types';

export const SIM_CONFIG = {
  POPULATION: 100_000,
  TOTAL_WEEKS: 26,
  DAYS_PER_WEEK: 7,
  SUBSTEPS_PER_DAY: 4,

  // Base pathogen: Novel Seasonal Flu ("H4N2 Island Strain")
  BASE_R0: 2.40,
  BASE_INFECTIOUS_DAYS: 7.0, // gamma0 = 1/7 ≈ 0.14286/day
  INITIAL_INFECTED: 220,
  INITIAL_IMMUNE: 8_000, // 8% prior cross-immunity

  // Hospital / ICU model
  ICU_CAPACITY: 160,
  ICU_RATE_OF_INFECTED: 0.0185, // ~1.85% of active infected require ICU care
  ICU_LAG_DAYS: 4.0, // exponential smoothing lag in days

  // Economy & Civic parameters
  STARTING_BUDGET: 75, // $75k reserve
  MAX_BUDGET: 180, // $180k cap
  BASE_WEEKLY_STIPEND: 46, // $46k/week normal economy
  RESTRICTED_STIPEND_FACTOR: 0.65, // 35% drop during rolling economic restrictions

  // Failure thresholds
  MAX_OVERLOAD_WEEKS: 6.5, // prolonged ICU collapse triggers emergency takeover
  EARLY_CONTAIN_WEEK: 12,
  EARLY_CONTAIN_INFECTED: 20,

  // Real-time pacing: at 1x speed, 1 simulated week takes 4.0 real seconds
  WEEKS_PER_REAL_SECOND_1X: 0.25,
} as const;

export const INTERVENTIONS: InterventionConfig[] = [
  {
    id: 'vaccination',
    name: 'Vaccination Drives',
    accentClass: 'accent-vax',
    tiers: [
      {
        level: 0,
        label: 'Off',
        costPerWeek: 0,
        socialStrain: 0,
        betaMultiplier: 1.0,
        gammaMultiplier: 1.0,
        vaxPctPerWeek: 0,
        summary: 'No active campaign. Immunity only grows via infection.',
      },
      {
        level: 1,
        label: 'Clinics',
        costPerWeek: 14,
        socialStrain: 0,
        betaMultiplier: 1.0,
        gammaMultiplier: 1.0,
        vaxPctPerWeek: 1.1,
        summary: 'Shifts +1.1% Susceptible → Immune/wk. Calms public panic.',
      },
      {
        level: 2,
        label: 'Hubs',
        costPerWeek: 28,
        socialStrain: 2,
        betaMultiplier: 1.0,
        gammaMultiplier: 1.0,
        vaxPctPerWeek: 2.3,
        summary: 'Shifts +2.3% Susceptible → Immune/wk. Strong herd buildup.',
      },
      {
        level: 3,
        label: 'Blitz',
        costPerWeek: 42,
        socialStrain: 4,
        betaMultiplier: 1.0,
        gammaMultiplier: 1.0,
        vaxPctPerWeek: 3.6,
        summary: 'Shifts +3.6% Susceptible → Immune/wk. Rapid herd immunity.',
      },
    ],
  },
  {
    id: 'ventilation',
    name: 'Ventilation Upgrades',
    accentClass: 'accent-vent',
    tiers: [
      {
        level: 0,
        label: 'Standard',
        costPerWeek: 0,
        socialStrain: 0,
        betaMultiplier: 1.0,
        gammaMultiplier: 1.0,
        vaxPctPerWeek: 0,
        summary: 'Baseline indoor airflow in schools, transit, and offices.',
      },
      {
        level: 1,
        label: 'HEPA',
        costPerWeek: 12,
        socialStrain: 0,
        betaMultiplier: 0.83,
        gammaMultiplier: 1.0,
        vaxPctPerWeek: 0,
        summary: 'Cuts indoor transmission β by 17% with zero social strain.',
      },
      {
        level: 2,
        label: 'Civic Air',
        costPerWeek: 24,
        socialStrain: 0,
        betaMultiplier: 0.70,
        gammaMultiplier: 1.0,
        vaxPctPerWeek: 0,
        summary: 'Cuts indoor transmission β by 30% with zero social strain.',
      },
    ],
  },
  {
    id: 'testing',
    name: 'Rapid Testing & Isolation',
    accentClass: 'accent-test',
    tiers: [
      {
        level: 0,
        label: 'Baseline',
        costPerWeek: 0,
        socialStrain: 0,
        betaMultiplier: 1.0,
        gammaMultiplier: 1.0,
        vaxPctPerWeek: 0,
        summary: 'Symptomatic clinic testing only (7.0-day infectious period).',
      },
      {
        level: 1,
        label: 'Targeted',
        costPerWeek: 11,
        socialStrain: 6,
        betaMultiplier: 1.0,
        gammaMultiplier: 1.24,
        vaxPctPerWeek: 0,
        summary: 'Boosts isolation rate γ +24% (shortens spread window).',
      },
      {
        level: 2,
        label: 'Universal',
        costPerWeek: 23,
        socialStrain: 14,
        betaMultiplier: 1.0,
        gammaMultiplier: 1.48,
        vaxPctPerWeek: 0,
        summary: 'Boosts isolation rate γ +48%. Fast outbreak braking.',
      },
    ],
  },
  {
    id: 'masking',
    name: 'Masking & Distancing',
    accentClass: 'accent-mask',
    tiers: [
      {
        level: 0,
        label: 'Advisory',
        costPerWeek: 0,
        socialStrain: 0,
        betaMultiplier: 1.0,
        gammaMultiplier: 1.0,
        vaxPctPerWeek: 0,
        summary: 'Voluntary guidance only. Zero social fatigue.',
      },
      {
        level: 1,
        label: 'Masks',
        costPerWeek: 4,
        socialStrain: 10,
        betaMultiplier: 0.85,
        gammaMultiplier: 1.0,
        vaxPctPerWeek: 0,
        summary: 'Cuts contact rate β by 15% at low budget & mild strain.',
      },
      {
        level: 2,
        label: 'Caps',
        costPerWeek: 10,
        socialStrain: 24,
        betaMultiplier: 0.72,
        gammaMultiplier: 1.0,
        vaxPctPerWeek: 0,
        summary: 'Cuts β by 28%. Raises public fatigue if kept on long.',
      },
      {
        level: 3,
        label: 'Strict',
        costPerWeek: 16,
        socialStrain: 40,
        betaMultiplier: 0.56,
        gammaMultiplier: 1.0,
        vaxPctPerWeek: 0,
        summary: 'Emergency -44% β brake. Heavy social strain & panic risk.',
      },
    ],
  },
];

export const EVENT_SHOCKS: EventShock[] = [
  {
    id: 'school_autumn',
    name: 'Autumn School Term Reopens',
    shortLabel: 'SCHOOL TERM',
    startWeek: 4,
    durationWeeks: 4,
    betaMultiplier: 1.28,
    description: 'Indoor classroom crowding & droplet spread spikes contact rate +28% for 4 weeks.',
  },
  {
    id: 'ferry_festival',
    name: 'Harbor Festival & Ferry Surge',
    shortLabel: 'FERRY SURGE',
    startWeek: 10,
    durationWeeks: 3,
    betaMultiplier: 1.18,
    importedCases: 340,
    description: 'Regional visitors import +340 cases and lift contact rate +18% for 3 weeks.',
  },
  {
    id: 'winter_front',
    name: 'Winter Cold Front',
    shortLabel: 'WINTER FRONT',
    startWeek: 15,
    durationWeeks: 4,
    betaMultiplier: 1.22,
    description: 'Dry heated indoor air increases aerosol droplet transmission +22% for 4 weeks.',
  },
  {
    id: 'school_spring',
    name: 'Spring School Term Reopens',
    shortLabel: 'SPRING TERM',
    startWeek: 20,
    durationWeeks: 3,
    betaMultiplier: 1.25,
    description: 'Post-break school crowding lifts contact rate +25% for 3 weeks — testing herd immunity!',
  },
];
