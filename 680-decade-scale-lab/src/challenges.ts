import { Challenge, ScaleAnchor, SensorDomain } from './types';

export const DOMAIN_META: Record<
  SensorDomain,
  {
    name: string;
    shortName: string;
    unit: string;
    accent: string;
    accentDim: string;
    minStep: number;
    maxStep: number;
    anchors: ScaleAnchor[];
    formatStep: (step: number) => string;
    formatIntensity: (step: number) => string;
  }
> = {
  acoustics: {
    name: 'ACOUSTICS',
    shortName: 'dB',
    unit: 'dB',
    accent: '#00E5FF',
    accentDim: 'rgba(0, 229, 255, 0.22)',
    minStep: 0,
    maxStep: 14,
    anchors: [
      { step: 0, label: '0 dB Threshold' },
      { step: 2, label: '20 dB Whisper' },
      { step: 6, label: '60 dB Talk' },
      { step: 9, label: '90 dB Subway' },
      { step: 13, label: '130 dB Jet' },
    ],
    formatStep: (step) => `${step * 10} dB`,
    formatIntensity: (step) => `10^${step} I₀`,
  },
  ph: {
    name: 'CHEMISTRY',
    shortName: 'pH',
    unit: 'pH',
    accent: '#00E676',
    accentDim: 'rgba(0, 230, 118, 0.22)',
    minStep: 0,
    maxStep: 14,
    anchors: [
      { step: 1, label: 'pH 1 Acid' },
      { step: 3, label: 'pH 3 Vinegar' },
      { step: 7, label: 'pH 7 Water' },
      { step: 10, label: 'pH 10 Soap' },
      { step: 13, label: 'pH 13 Bleach' },
    ],
    formatStep: (step) => `pH ${step}`,
    formatIntensity: (step) => (step === 0 ? '[H+] = 10^0 M (1 M)' : `[H+] = 10^-${step} M`),
  },
  richter: {
    name: 'SEISMOLOGY',
    shortName: 'M',
    unit: 'M',
    accent: '#FFB300',
    accentDim: 'rgba(255, 179, 0, 0.22)',
    minStep: 0,
    maxStep: 10,
    anchors: [
      { step: 2, label: 'M2 Micro' },
      { step: 4, label: 'M4 Light' },
      { step: 5, label: 'M5 Mod' },
      { step: 7, label: 'M7 Major' },
      { step: 9, label: 'M9 Mega' },
    ],
    formatStep: (step) => `M ${step}.0`,
    formatIntensity: (step) => `10^${step} A₀`,
  },
};

export function formatReadableMultiplier(power: number): string {
  if (power <= 0) return '1×';
  if (power === 1) return '10×';
  if (power === 2) return '100×';
  if (power === 3) return '1,000×';
  if (power === 4) return '10,000×';
  if (power === 5) return '100K×';
  if (power === 6) return '1M×';
  if (power === 7) return '10M×';
  if (power === 8) return '100M×';
  if (power === 9) return '1B×';
  if (power === 10) return '10B×';
  if (power === 11) return '100B×';
  return `10^${power}×`;
}

export const RATIO_ANCHORS: ScaleAnchor[] = [
  { step: 0, label: '1×' },
  { step: 2, label: '100×' },
  { step: 4, label: '10K×' },
  { step: 6, label: '1M×' },
  { step: 9, label: '1B×' },
  { step: 11, label: '100B×' },
];

/** Curated 12-reading shift progressing through Acoustics, pH, and Richter across all 3 skill types. */
const SHIFT_BANK: Challenge[] = [
  // 1. Acoustics — Exp <-> Log Conversion (warm-up)
  {
    id: 'ac_conv_60',
    domain: 'acoustics',
    kind: 'conversion',
    badge: 'EXP ↔ LOG',
    prompt: 'Conversation sound intensity is 10^6 × I₀ (1,000,000×). Set the Acoustics decibel level.',
    formula: 'L = 10 · log₁₀(10^6)',
    isRatioMode: false,
    minStep: 0,
    maxStep: 14,
    targetStep: 6,
    startStep: 0,
    explanation: 'log₁₀(10^6) = 6 → 10 × 6 = 60 dB',
  },
  // 2. Chemistry — Exp <-> Log Conversion
  {
    id: 'ph_conv_vinegar',
    domain: 'ph',
    kind: 'conversion',
    badge: 'EXP ↔ LOG',
    prompt: 'Vinegar sample measures [H+] = 10^-3 M. Dial the matching pH value.',
    formula: 'pH = -log₁₀(10^-3)',
    isRatioMode: false,
    minStep: 0,
    maxStep: 14,
    targetStep: 3,
    startStep: 0,
    explanation: '-log₁₀(10^-3) = pH 3 (Vinegar)',
  },
  // 3. Seismology — True Energy / Amplitude Ratio
  {
    id: 'ri_ratio_7v5',
    domain: 'richter',
    kind: 'ratio',
    badge: 'ENERGY RATIO',
    prompt: 'Compare a Magnitude 7 quake to Magnitude 5. How many times greater is its wave amplitude?',
    formula: 'A₇ / A₅ = 10^(7 - 5)',
    isRatioMode: true,
    minStep: 0,
    maxStep: 11,
    targetStep: 2,
    startStep: 0,
    explanation: 'M7 − M5 = +2 decades → 10^2 = 100× amplitude',
  },
  // 4. Acoustics — Product Rule
  {
    id: 'ac_rule_prod',
    domain: 'acoustics',
    kind: 'log_rule',
    badge: 'PRODUCT RULE',
    prompt: 'Amplify a 20 dB whisper (10^2) by a 10^4× gain factor. Dial the resulting dB level.',
    formula: 'log₁₀(10^2 · 10^4) = 2 + 4',
    isRatioMode: false,
    minStep: 0,
    maxStep: 14,
    targetStep: 6,
    startStep: 0,
    explanation: 'log(A·B) = log(A)+log(B) = 6 → 60 dB',
  },
  // 5. Chemistry — True Acidity Ratio
  {
    id: 'ph_ratio_1v3',
    domain: 'ph',
    kind: 'ratio',
    badge: 'ENERGY RATIO',
    prompt: 'Compare Battery Acid (pH 1) to Vinegar (pH 3). How many times higher is [H+]?',
    formula: '10^(-1) / 10^(-3) = 10^(3 - 1)',
    isRatioMode: true,
    minStep: 0,
    maxStep: 11,
    targetStep: 2,
    startStep: 0,
    explanation: '2 pH steps apart → 10^2 = 100× more acidic',
  },
  // 6. Seismology — Exp <-> Log Conversion
  {
    id: 'ri_conv_5',
    domain: 'richter',
    kind: 'conversion',
    badge: 'EXP ↔ LOG',
    prompt: 'Seismic wave amplitude spikes to 10^5 × A₀ (100,000×). Set the Richter Magnitude.',
    formula: 'M = log₁₀(10^5)',
    isRatioMode: false,
    minStep: 0,
    maxStep: 10,
    targetStep: 5,
    startStep: 0,
    explanation: 'log₁₀(10^5) = M 5.0 (Moderate Quake)',
  },
  // 7. Acoustics — Quotient Rule
  {
    id: 'ac_rule_quot',
    domain: 'acoustics',
    kind: 'log_rule',
    badge: 'QUOTIENT RULE',
    prompt: 'Soundproof a Jet Engine (130 dB, 10^13) by dividing intensity by 10^7. Set the new dB.',
    formula: 'log₁₀(10^13 / 10^7) = 13 - 7',
    isRatioMode: false,
    minStep: 0,
    maxStep: 14,
    targetStep: 6,
    startStep: 0,
    explanation: 'log(A/B) = 13 − 7 = 6 → 60 dB',
  },
  // 8. Seismology — Power Rule
  {
    id: 'ri_rule_pow',
    domain: 'richter',
    kind: 'log_rule',
    badge: 'POWER RULE',
    prompt: 'Resonance raises baseline amplitude (10^2) to the 3rd power. Dial the Richter Magnitude.',
    formula: 'log₁₀((10^2)^3) = 3 · log₁₀(10^2)',
    isRatioMode: false,
    minStep: 0,
    maxStep: 10,
    targetStep: 6,
    startStep: 0,
    explanation: 'log(A^n) = n·log(A) = 3 × 2 = M 6.0',
  },
  // 9. Acoustics — True Intensity Ratio (Jet vs Talk)
  {
    id: 'ac_ratio_jet_talk',
    domain: 'acoustics',
    kind: 'ratio',
    badge: 'ENERGY RATIO',
    prompt: 'Compare a Jet Engine (130 dB) to Conversation (60 dB). Predict the true intensity ratio.',
    formula: 'I_jet / I_talk = 10^((130 - 60) / 10)',
    isRatioMode: true,
    minStep: 0,
    maxStep: 11,
    targetStep: 7,
    startStep: 0,
    explanation: '70 dB = +7 decades → 10^7 = 10,000,000×',
  },
  // 10. Chemistry — Quotient Rule (Dilution)
  {
    id: 'ph_rule_dilute',
    domain: 'ph',
    kind: 'log_rule',
    badge: 'QUOTIENT RULE',
    prompt: 'Dilute an acid with [H+] = 10^-2 M by 10^4×. Dial the new pH reading.',
    formula: '-log₁₀(10^-2 / 10^4) = -log₁₀(10^-6)',
    isRatioMode: false,
    minStep: 0,
    maxStep: 14,
    targetStep: 6,
    startStep: 0,
    explanation: '10^-2 / 10^4 = 10^-6 → pH 6',
  },
  // 11. Chemistry — True Acidity Ratio (Vinegar vs Water)
  {
    id: 'ph_ratio_3v7',
    domain: 'ph',
    kind: 'ratio',
    badge: 'ENERGY RATIO',
    prompt: 'How many times more acidic is Vinegar (pH 3) than Pure Water (pH 7)?',
    formula: '10^(-3) / 10^(-7) = 10^(7 - 3)',
    isRatioMode: true,
    minStep: 0,
    maxStep: 11,
    targetStep: 4,
    startStep: 0,
    explanation: '4 pH steps apart → 10^4 = 10,000× more acidic',
  },
  // 12. Acoustics — Whisper vs Jet Engine Finale!
  {
    id: 'ac_ratio_jet_whisper',
    domain: 'acoustics',
    kind: 'ratio',
    badge: 'ENERGY RATIO',
    prompt: 'Final calibration: Jet Engine (130 dB) vs. Whisper (20 dB). Predict the intensity ratio.',
    formula: 'I_jet / I_whisper = 10^((130 - 20) / 10)',
    isRatioMode: true,
    minStep: 0,
    maxStep: 11,
    targetStep: 11,
    startStep: 0,
    explanation: '110 dB = +11 decades → 10^11 (100 Billion×)',
  },
];

export function getShiftChallenges(): Challenge[] {
  return SHIFT_BANK.map((c) => ({ ...c }));
}

/** Procedural generator for Endless Mode (always exact integer decade steps). */
export function generateEndlessChallenge(index: number): Challenge {
  const domains: SensorDomain[] = ['acoustics', 'ph', 'richter'];
  const domain = domains[index % domains.length];
  const kindIdx = (index + Math.floor(index / 3)) % 3;

  if (domain === 'acoustics') {
    if (kindIdx === 0) {
      const target = 2 + ((index * 5) % 12); // 2..13
      return {
        id: `end_ac_conv_${index}`,
        domain: 'acoustics',
        kind: 'conversion',
        badge: 'EXP ↔ LOG',
        prompt: `Acoustic intensity reads 10^${target} × I₀. Dial the matching decibel level.`,
        formula: `L = 10 · log₁₀(10^${target})`,
        isRatioMode: false,
        minStep: 0,
        maxStep: 14,
        targetStep: target,
        startStep: 0,
        explanation: `log₁₀(10^${target}) = ${target} → ${target * 10} dB`,
      };
    }
    if (kindIdx === 1) {
      const sub = index % 3;
      if (sub === 0) {
        const a = 2 + (index % 5);
        const b = 2 + ((index * 3) % 6);
        const target = a + b;
        return {
          id: `end_ac_prod_${index}`,
          domain: 'acoustics',
          kind: 'log_rule',
          badge: 'PRODUCT RULE',
          prompt: `Boost a ${a * 10} dB signal (10^${a}) by 10^${b}× gain. Set the new dB level.`,
          formula: `log₁₀(10^${a} · 10^${b}) = ${a} + ${b}`,
          isRatioMode: false,
          minStep: 0,
          maxStep: 14,
          targetStep: target,
          startStep: 0,
          explanation: `${a} + ${b} = ${target} → ${target * 10} dB`,
        };
      }
      if (sub === 1) {
        const a = 9 + (index % 5);
        const b = 2 + ((index * 2) % 6);
        const target = a - b;
        return {
          id: `end_ac_quot_${index}`,
          domain: 'acoustics',
          kind: 'log_rule',
          badge: 'QUOTIENT RULE',
          prompt: `Attenuate a ${a * 10} dB source (10^${a}) by 10^${b}×. Dial the new dB level.`,
          formula: `log₁₀(10^${a} / 10^${b}) = ${a} - ${b}`,
          isRatioMode: false,
          minStep: 0,
          maxStep: 14,
          targetStep: target,
          startStep: 0,
          explanation: `${a} − ${b} = ${target} → ${target * 10} dB`,
        };
      }
      const base = 2 + (index % 3); // 2..4
      const pow = base === 4 ? 3 : 3 + (index % 2);
      const target = base * pow;
      return {
        id: `end_ac_pow_${index}`,
        domain: 'acoustics',
        kind: 'log_rule',
        badge: 'POWER RULE',
        prompt: `Apply power law scaling: (10^${base})^${pow}. Set the resulting dB level.`,
        formula: `log₁₀((10^${base})^${pow}) = ${pow} · ${base}`,
        isRatioMode: false,
        minStep: 0,
        maxStep: 14,
        targetStep: target,
        startStep: 0,
        explanation: `${pow} × ${base} = ${target} → ${target * 10} dB`,
      };
    }
    const low = 2 + (index % 4); // 20..50 dB
    const diff = 2 + ((index * 3) % 8); // 2..9 decades
    const high = low + diff;
    return {
      id: `end_ac_rat_${index}`,
      domain: 'acoustics',
      kind: 'ratio',
      badge: 'ENERGY RATIO',
      prompt: `Compare ${high * 10} dB to ${low * 10} dB. How many times greater is the sound intensity?`,
      formula: `I₂ / I₁ = 10^((${high * 10} - ${low * 10}) / 10)`,
      isRatioMode: true,
      minStep: 0,
      maxStep: 11,
      targetStep: diff,
      startStep: 0,
      explanation: `${diff * 10} dB = +${diff} decades → 10^${diff} (${formatReadableMultiplier(diff)})`,
    };
  }

  if (domain === 'ph') {
    if (kindIdx === 0) {
      const target = 1 + ((index * 5) % 13);
      return {
        id: `end_ph_conv_${index}`,
        domain: 'ph',
        kind: 'conversion',
        badge: 'EXP ↔ LOG',
        prompt: `Solution reads [H+] = 10^-${target} M. Dial the matching pH value.`,
        formula: `pH = -log₁₀(10^-${target})`,
        isRatioMode: false,
        minStep: 0,
        maxStep: 14,
        targetStep: target,
        startStep: 0,
        explanation: `-log₁₀(10^-${target}) = pH ${target}`,
      };
    }
    if (kindIdx === 1) {
      const startPh = 2 + (index % 4);
      const dil = 2 + ((index * 3) % 6);
      const target = startPh + dil;
      return {
        id: `end_ph_quot_${index}`,
        domain: 'ph',
        kind: 'log_rule',
        badge: 'QUOTIENT RULE',
        prompt: `Dilute [H+] = 10^-${startPh} M by a factor of 10^${dil}. Dial the new pH.`,
        formula: `-log₁₀(10^-${startPh} / 10^${dil}) = ${startPh} + ${dil}`,
        isRatioMode: false,
        minStep: 0,
        maxStep: 14,
        targetStep: target,
        startStep: 0,
        explanation: `10^-${startPh} / 10^${dil} = 10^-${target} → pH ${target}`,
      };
    }
    const lowPh = 1 + (index % 4);
    const diff = 2 + ((index * 3) % 7);
    const highPh = lowPh + diff;
    return {
      id: `end_ph_rat_${index}`,
      domain: 'ph',
      kind: 'ratio',
      badge: 'ENERGY RATIO',
      prompt: `How many times higher is [H+] in a pH ${lowPh} solution than in pH ${highPh}?`,
      formula: `10^(-${lowPh}) / 10^(-${highPh}) = 10^(${highPh} - ${lowPh})`,
      isRatioMode: true,
      minStep: 0,
      maxStep: 11,
      targetStep: diff,
      startStep: 0,
      explanation: `${diff} pH steps → 10^${diff} (${formatReadableMultiplier(diff)})`,
    };
  }

  // Richter
  if (kindIdx === 0) {
    const target = 2 + ((index * 3) % 8); // 2..9
    return {
      id: `end_ri_conv_${index}`,
      domain: 'richter',
      kind: 'conversion',
      badge: 'EXP ↔ LOG',
      prompt: `Seismograph amplitude reaches 10^${target} × A₀. Set the Richter Magnitude.`,
      formula: `M = log₁₀(10^${target})`,
      isRatioMode: false,
      minStep: 0,
      maxStep: 10,
      targetStep: target,
      startStep: 0,
      explanation: `log₁₀(10^${target}) = M ${target}.0`,
    };
  }
  if (kindIdx === 1) {
    const usePower = index % 2 === 0;
    if (usePower) {
      const base = 2 + (index % 2); // 2 or 3
      const pow = base === 2 ? 3 + (index % 2) : 3;
      const target = base * pow;
      return {
        id: `end_ri_pow_${index}`,
        domain: 'richter',
        kind: 'log_rule',
        badge: 'POWER RULE',
        prompt: `Amplify baseline wave (10^${base}) to power ${pow}. Set the Richter Magnitude.`,
        formula: `log₁₀((10^${base})^${pow}) = ${pow} · ${base}`,
        isRatioMode: false,
        minStep: 0,
        maxStep: 10,
        targetStep: target,
        startStep: 0,
        explanation: `${pow} × ${base} = M ${target}.0`,
      };
    }
    const a = 3 + (index % 4);
    const b = 2 + (index % 3);
    const target = a + b;
    return {
      id: `end_ri_prod_${index}`,
      domain: 'richter',
      kind: 'log_rule',
      badge: 'PRODUCT RULE',
      prompt: `Combine amplitude 10^${a} with a 10^${b}× fault surge. Dial target Magnitude.`,
      formula: `log₁₀(10^${a} · 10^${b}) = ${a} + ${b}`,
      isRatioMode: false,
      minStep: 0,
      maxStep: 10,
      targetStep: target,
      startStep: 0,
      explanation: `${a} + ${b} = M ${target}.0`,
    };
  }
  const lowM = 2 + (index % 4); // 2..5
  const diff = 2 + ((index * 2) % 4); // 2..5
  const highM = lowM + diff;
  return {
    id: `end_ri_rat_${index}`,
    domain: 'richter',
    kind: 'ratio',
    badge: 'ENERGY RATIO',
    prompt: `Compare a Magnitude ${highM} quake to Magnitude ${lowM}. Predict the wave amplitude ratio.`,
    formula: `A_${highM} / A_${lowM} = 10^(${highM} - ${lowM})`,
    isRatioMode: true,
    minStep: 0,
    maxStep: 11,
    targetStep: diff,
    startStep: 0,
    explanation: `M${highM} − M${lowM} = +${diff} decades → 10^${diff} (${formatReadableMultiplier(diff)})`,
  };
}
