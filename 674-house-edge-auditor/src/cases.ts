import type { AuditCaseDef, OutcomeDef, Verdict } from './types';

export const AUDIT_CASES: AuditCaseDef[] = [
  {
    id: 'spinner',
    title: 'Rigged Prize Spinner',
    subtitle: 'Carnival Wheel • $5.00 / Spin',
    badgeText: 'CASE #01',
    iconPath: 'assets/sprites/icon_spinner.png',
    costLabel: 'Ticket Cost: $5.00',
    ticketCost: 5,
    description:
      'Barker claims this 4-sector wheel beats the house. Audit its advertised odds—and watch closely through 1,000 spins for mechanical tampering!',
    outcomes: [
      {
        id: 'jackpot',
        label: 'Jackpot ($20 Prize)',
        shortLabel: 'JACKPOT',
        grossPayout: 20,
        netPayoff: 15,
        probability: 0.1,
        color: '#ffb703',
      },
      {
        id: 'small',
        label: 'Small Prize ($8 Prize)',
        shortLabel: 'SMALL',
        grossPayout: 8,
        netPayoff: 3,
        probability: 0.3,
        color: '#06d6a0',
      },
      {
        id: 'even',
        label: 'Break-Even ($5 Back)',
        shortLabel: 'EVEN',
        grossPayout: 5,
        netPayoff: 0,
        probability: 0.2,
        color: '#4cc9f0',
      },
      {
        id: 'bust',
        label: 'Bust ($0 Prize)',
        shortLabel: 'BUST',
        grossPayout: 0,
        netPayoff: -5,
        probability: 0.4,
        color: '#e63946',
      },
    ],
    shiftAtTrial: 500,
    shiftedOutcomes: [
      {
        id: 'jackpot',
        label: 'Jackpot ($20 Prize)',
        shortLabel: 'JACKPOT',
        grossPayout: 20,
        netPayoff: 15,
        probability: 0.04,
        color: '#ffb703',
      },
      {
        id: 'small',
        label: 'Small Prize ($8 Prize)',
        shortLabel: 'SMALL',
        grossPayout: 8,
        netPayoff: 3,
        probability: 0.2,
        color: '#06d6a0',
      },
      {
        id: 'even',
        label: 'Break-Even ($5 Back)',
        shortLabel: 'EVEN',
        grossPayout: 5,
        netPayoff: 0,
        probability: 0.16,
        color: '#4cc9f0',
      },
      {
        id: 'bust',
        label: 'Bust ($0 Prize)',
        shortLabel: 'BUST',
        grossPayout: 0,
        netPayoff: -5,
        probability: 0.6,
        color: '#e63946',
      },
    ],
    shiftAlertTitle: 'HIDDEN WEIGHT DETECTED!',
    shiftAlertDetail:
      'At Trial 500, a magnetic lead weight clamped onto the BUST sector! Probabilities shifted—recalculate the new Expected Value and Verdict to continue.',
  },
  {
    id: 'raffle',
    title: 'Golden Raffle Ticket',
    subtitle: 'Midway Drawing • $10.00 / Ticket',
    badgeText: 'CASE #02',
    iconPath: 'assets/sprites/icon_raffle.png',
    costLabel: 'Ticket Cost: $10.00',
    ticketCost: 10,
    description:
      'A gleaming $500 Grand Prize draws crowds to the raffle drum. Multiply each net payout by its exact ticket probability to uncover the true house edge.',
    outcomes: [
      {
        id: 'grand',
        label: 'Grand Prize ($500)',
        shortLabel: 'GRAND',
        grossPayout: 500,
        netPayoff: 490,
        probability: 0.005,
        color: '#ffb703',
      },
      {
        id: 'runner',
        label: 'Runner-Up ($100)',
        shortLabel: 'RUNNER',
        grossPayout: 100,
        netPayoff: 90,
        probability: 0.025,
        color: '#06d6a0',
      },
      {
        id: 'consolation',
        label: 'Consolation ($20)',
        shortLabel: 'CONSOL',
        grossPayout: 20,
        netPayoff: 10,
        probability: 0.17,
        color: '#4cc9f0',
      },
      {
        id: 'none',
        label: 'No Prize ($0)',
        shortLabel: 'NO PRIZE',
        grossPayout: 0,
        netPayoff: -10,
        probability: 0.8,
        color: '#e63946',
      },
    ],
  },
  {
    id: 'warranty',
    title: 'Extended Warranty Offer',
    subtitle: 'Gadget Shield • $60.00 Premium',
    badgeText: 'CASE #03',
    iconPath: 'assets/sprites/icon_warranty.png',
    costLabel: 'Upfront Premium: $60.00',
    ticketCost: 60,
    description:
      'Checkout offers a 2-year Extended Warranty for $60 on a $400 gadget. Compute the buyer’s exact long-run Expected Net Value over 1,000 policies.',
    outcomes: [
      {
        id: 'major',
        label: 'Major Replacement ($400)',
        shortLabel: 'MAJOR +$340',
        grossPayout: 400,
        netPayoff: 340,
        probability: 0.05,
        color: '#ffb703',
      },
      {
        id: 'minor',
        label: 'Minor Repair ($120)',
        shortLabel: 'MINOR +$60',
        grossPayout: 120,
        netPayoff: 60,
        probability: 0.15,
        color: '#06d6a0',
      },
      {
        id: 'noclaim',
        label: 'No Claim ($0 Covered)',
        shortLabel: 'NO CLAIM -$60',
        grossPayout: 0,
        netPayoff: -60,
        probability: 0.8,
        color: '#e63946',
      },
    ],
  },
];

export function getCaseById(id: string): AuditCaseDef {
  return AUDIT_CASES.find((c) => c.id === id) ?? AUDIT_CASES[0];
}

export function getActiveOutcomes(def: AuditCaseDef, phase: 1 | 2): OutcomeDef[] {
  if (phase === 2 && def.shiftedOutcomes) {
    return def.shiftedOutcomes;
  }
  return def.outcomes;
}

export function computeTrueEv(outcomes: OutcomeDef[]): number {
  const sum = outcomes.reduce((acc, o) => acc + o.netPayoff * o.probability, 0);
  return Math.round(sum * 1000) / 1000;
}

export function getExpectedVerdict(ev: number): Verdict {
  if (Math.abs(ev) < 0.005) return 'fair';
  return ev > 0 ? 'player' : 'house';
}

export function formatMoney(val: number, showPlus = true): string {
  const abs = Math.abs(val).toFixed(2);
  if (Math.abs(val) < 0.005) return '$0.00';
  if (val < 0) return `-$${abs}`;
  return showPlus ? `+$${abs}` : `$${abs}`;
}

export function parseNumericInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/[$,\s]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function verdictLabel(v: Verdict): string {
  switch (v) {
    case 'fair':
      return 'Fair Game (EV = 0)';
    case 'player':
      return 'Player-Favorable (EV > 0)';
    case 'house':
      return 'House Edge (EV < 0)';
  }
}
