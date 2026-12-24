import { CommitmentCategory, PaycheckData, SurpriseBill } from './types';

export const TOTAL_MONTHS = 6;
export const SAVINGS_GOAL = 3600;
export const STARTING_SAVINGS = 300;
export const STARTING_CHECKING = 150;
export const MIN_GROCERIES = 250;
export const SLIDER_STEP = 10;

export const MILESTONE_THRESHOLDS = [
  { amount: 1000, title: '$1K Safety Net' },
  { amount: 2400, title: '$2.4K Cushion' },
  { amount: 3600, title: '$3.6K Freedom' },
] as const;

export const PAYCHECK: PaycheckData = {
  grossPay: 4000,
  deductions: [
    { label: 'Federal Income Tax', amount: 480, pctLabel: '12%' },
    { label: 'State Income Tax', amount: 160, pctLabel: '4%' },
    { label: 'FICA (Soc. Sec. & Med.)', amount: 220, pctLabel: '5.5%' },
    { label: 'Health & Dental Benefits', amount: 140, pctLabel: '3.5%' },
  ],
  totalDeductions: 1000,
  netPay: 3000,
};

export const COMMITMENT_CATEGORIES: CommitmentCategory[] = [
  {
    key: 'housing',
    title: 'Housing (Fixed Need)',
    bucket: 'needs',
    choices: [
      { id: 'studio', label: 'Solo Studio', cost: 1150, note: 'Private space' },
      { id: 'roommate', label: 'Roommate 2BR', cost: 920, note: 'Saves $230/mo', isSaver: true },
    ],
  },
  {
    key: 'transit',
    title: 'Commute (Fixed Need)',
    bucket: 'needs',
    choices: [
      { id: 'car', label: 'Car + Parking', cost: 250, note: 'Flexible drive' },
      { id: 'metro', label: 'Metro Rail Pass', cost: 130, note: 'Saves $120/mo', isSaver: true },
    ],
  },
  {
    key: 'subscriptions',
    title: 'Subscriptions (Fixed Want)',
    bucket: 'wants',
    choices: [
      { id: 'all', label: 'All Apps + Gym', cost: 140, note: 'Full bundle' },
      { id: 'lean', label: 'Essentials Only', cost: 50, note: 'Saves $90/mo', isSaver: true },
    ],
  },
];

export const MONTH_THEMES = [
  { month: 1, name: 'Month 1', subtitle: 'First Full-Time Paycheck' },
  { month: 2, name: 'Month 2', subtitle: 'Commute Curveball' },
  { month: 3, name: 'Month 3', subtitle: 'Mid-Quarter Rhythm' },
  { month: 4, name: 'Month 4', subtitle: 'Health & Dental Check' },
  { month: 5, name: 'Month 5', subtitle: 'Seasonal Utility Spike' },
  { month: 6, name: 'Month 6', subtitle: 'Final Sprint to Goal' },
] as const;

export const SURPRISE_BILLS: Record<number, SurpriseBill> = {
  2: {
    id: 'car_repair',
    month: 2,
    day: 21,
    title: 'Unexpected Car Repair',
    description: 'Worn brake pads & belt squeal need immediate shop service before your commute.',
    baseCost: 420,
    discountKey: 'transit',
    discountChoiceId: 'metro',
    discountedCost: 160,
    discountNote: 'Metro Rail Pass avoided major car wear — only a quick bike/transit gear fix ($160)!',
  },
  3: {
    id: 'phone_screen',
    month: 3,
    day: 19,
    title: 'Cracked Phone Screen',
    description: 'Your phone slipped on the sidewalk and needs a same-day screen replacement for work 2FA.',
    baseCost: 180,
  },
  4: {
    id: 'dental_copay',
    month: 4,
    day: 22,
    title: 'Urgent Dental Copay',
    description: 'Unexpected chipped tooth repair — your health plan covered most, leaving a copay balance.',
    baseCost: 340,
  },
  5: {
    id: 'utility_spike',
    month: 5,
    day: 23,
    title: 'Cold-Snap Utility Spike',
    description: 'A freezing week doubled heating & electric usage on this month’s bill.',
    baseCost: 440,
    discountKey: 'housing',
    discountChoiceId: 'roommate',
    discountedCost: 240,
    discountNote: 'Splitting utilities with your roommate cut this spike nearly in half ($240)!',
  },
  6: {
    id: 'auto_reg',
    month: 6,
    day: 20,
    title: 'Annual Inspection & Fees',
    description: 'State vehicle inspection, registration renewal, and tire rotation came due.',
    baseCost: 240,
    discountKey: 'transit',
    discountChoiceId: 'metro',
    discountedCost: 90,
    discountNote: 'No car registration needed on Metro Rail — just an annual transit card renewal ($90)!',
  },
};
