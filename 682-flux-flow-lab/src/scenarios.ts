import type { ScenarioDefinition, ScenarioId, ScenarioMetrics } from './types';

export const CONE_RADIUS = 4.0; // R = 4 m
export const CONE_HEIGHT = 8.0; // H = 8 m (r = 0.5 h)
export const RIPPLE_MAX_R = 7.5; // m
export const LADDER_LENGTH = 10.0; // L = 10 m

export const SCENARIOS: Record<ScenarioId, ScenarioDefinition> = {
  cone: {
    id: 'cone',
    name: 'Conical Water Tank',
    shortName: 'Conical Tank',
    constantsLabel: 'R = 4.0 m, H = 8.0 m (r = ½h)',
    inputLabel: 'Valve dV/dt',
    inputUnit: 'm³/s',
    outputLabel: 'dh/dt',
    outputUnit: 'm/s',
    minInputRate: 0,
    maxInputRate: 12,
    defaultInputRate: 6.0,
    inputStep: 0.5,
    maxOutputGauge: 1.6,
    step1Options: [
      {
        id: 'cone-s1-a',
        label: 'V = (1/3)πr²h, r = ½h ⇒ V = (π/12)h³',
        isCorrect: true,
      },
      {
        id: 'cone-s1-b',
        label: 'V = πr²h, r = 2h ⇒ V = 4πh³',
        isCorrect: false,
      },
      {
        id: 'cone-s1-c',
        label: 'V = (1/3)πR²h ⇒ V = (16π/3)h',
        isCorrect: false,
      },
    ],
    step2Options: [
      {
        id: 'cone-s2-a',
        label: 'dV/dt = (π/4)h²·dh/dt ⇒ dh/dt = (4/πh²)·dV/dt',
        isCorrect: true,
      },
      {
        id: 'cone-s2-b',
        label: 'dV/dt = (π/12)h²·dh/dt ⇒ dh/dt = (12/πh²)·dV/dt',
        isCorrect: false,
      },
      {
        id: 'cone-s2-c',
        label: 'dV/dt = (π/4)h·dh/dt ⇒ dh/dt = (4/πh)·dV/dt',
        isCorrect: false,
      },
    ],
    formatSnapshot: (m: ScenarioMetrics) =>
      `R = 4 m, H = 8 m  |  h = <strong>${m.primaryVal.toFixed(2)} m</strong>, r = <strong>${m.secondaryVal.toFixed(2)} m</strong><br/>` +
      `Live Input: dV/dt = <strong>${m.inputRate.toFixed(1)} m³/s</strong>`,
    formatHint: (m: ScenarioMetrics) => {
      const h = m.primaryVal;
      const denom = Math.PI * h * h;
      return `dh/dt = (4 · dV/dt) / (π · h²) = (4 × ${m.inputRate.toFixed(1)}) / (π × ${h.toFixed(2)}²) ≈ ${(4 * m.inputRate / denom).toFixed(3)} m/s`;
    },
  },

  ripple: {
    id: 'ripple',
    name: 'Expanding Ripples Basin',
    shortName: 'Ripples',
    constantsLabel: 'Circular Wave: A = πr²',
    inputLabel: 'Pulse dr/dt',
    inputUnit: 'm/s',
    outputLabel: 'dA/dt',
    outputUnit: 'm²/s',
    minInputRate: 0,
    maxInputRate: 4.0,
    defaultInputRate: 1.2,
    inputStep: 0.2,
    maxOutputGauge: 120,
    step1Options: [
      {
        id: 'rip-s1-a',
        label: 'A = πr²  (area of expanding circular ripple)',
        isCorrect: true,
      },
      {
        id: 'rip-s1-b',
        label: 'A = 2πr  (circumference link)',
        isCorrect: false,
      },
      {
        id: 'rip-s1-c',
        label: 'A = (4/3)πr³  (spherical volume)',
        isCorrect: false,
      },
    ],
    step2Options: [
      {
        id: 'rip-s2-a',
        label: 'dA/dt = 2πr · dr/dt',
        isCorrect: true,
      },
      {
        id: 'rip-s2-b',
        label: 'dA/dt = πr² · dr/dt',
        isCorrect: false,
      },
      {
        id: 'rip-s2-c',
        label: 'dA/dt = π · (dr/dt)²',
        isCorrect: false,
      },
    ],
    formatSnapshot: (m: ScenarioMetrics) =>
      `Radius: r = <strong>${m.primaryVal.toFixed(2)} m</strong>  |  Area: A = <strong>${m.secondaryVal.toFixed(1)} m²</strong><br/>` +
      `Live Input: dr/dt = <strong>${m.inputRate.toFixed(1)} m/s</strong>`,
    formatHint: (m: ScenarioMetrics) =>
      `dA/dt = 2π · r · (dr/dt) = 2π × ${m.primaryVal.toFixed(2)} × ${m.inputRate.toFixed(1)} ≈ ${(2 * Math.PI * m.primaryVal * m.inputRate).toFixed(2)} m²/s`,
  },

  ladder: {
    id: 'ladder',
    name: 'Sliding Hydraulic Ladder',
    shortName: 'Sliding Ladder',
    constantsLabel: 'Fixed Beam: L = 10.0 m',
    inputLabel: 'Actuator dx/dt',
    inputUnit: 'm/s',
    outputLabel: 'dy/dt',
    outputUnit: 'm/s',
    minInputRate: 0,
    maxInputRate: 3.0,
    defaultInputRate: 1.2,
    inputStep: 0.2,
    maxOutputGauge: 6.0,
    step1Options: [
      {
        id: 'lad-s1-a',
        label: 'x² + y² = L² = 100  (Pythagorean constraint)',
        isCorrect: true,
      },
      {
        id: 'lad-s1-b',
        label: 'x + y = L = 10  (linear sum)',
        isCorrect: false,
      },
      {
        id: 'lad-s1-c',
        label: 'x · y = L² = 100  (constant area)',
        isCorrect: false,
      },
    ],
    step2Options: [
      {
        id: 'lad-s2-a',
        label: '2x·dx/dt + 2y·dy/dt = 0  ⇒  dy/dt = −(x/y)·dx/dt',
        isCorrect: true,
      },
      {
        id: 'lad-s2-b',
        label: 'dx/dt + dy/dt = 0  ⇒  dy/dt = −dx/dt',
        isCorrect: false,
      },
      {
        id: 'lad-s2-c',
        label: 'dy/dt = +(y/x)·dx/dt',
        isCorrect: false,
      },
    ],
    formatSnapshot: (m: ScenarioMetrics) =>
      `L = 10 m  |  Base x = <strong>${m.primaryVal.toFixed(2)} m</strong>, Top y = <strong>${m.secondaryVal.toFixed(2)} m</strong><br/>` +
      `Live Input: dx/dt = <strong>${m.inputRate.toFixed(1)} m/s</strong>`,
    formatHint: (m: ScenarioMetrics) =>
      `dy/dt = −(x / y) · (dx/dt) = −(${m.primaryVal.toFixed(2)} / ${m.secondaryVal.toFixed(2)}) × ${m.inputRate.toFixed(1)} ≈ ${(-(m.primaryVal / m.secondaryVal) * m.inputRate).toFixed(3)} m/s`,
  },
};

export function computeMetrics(
  scenario: ScenarioId,
  stateVal: number,
  inputRate: number
): ScenarioMetrics {
  if (scenario === 'cone') {
    const h = Math.max(0.8, Math.min(CONE_HEIGHT, stateVal));
    const r = (CONE_RADIUS / CONE_HEIGHT) * h;
    const V = (Math.PI / 12) * h * h * h;
    const dhdt = (4 * inputRate) / (Math.PI * h * h);
    return {
      primaryVal: h,
      primaryLabel: 'Height h',
      primaryUnit: 'm',
      secondaryVal: r,
      secondaryLabel: 'Radius r',
      secondaryUnit: 'm',
      extraVal: V,
      extraLabel: 'Volume V',
      extraUnit: 'm³',
      inputRate,
      inputRateLabel: 'dV/dt',
      inputRateUnit: 'm³/s',
      outputRate: dhdt,
      outputRateLabel: 'dh/dt',
      outputRateUnit: 'm/s',
      progress: h / CONE_HEIGHT,
    };
  }

  if (scenario === 'ripple') {
    const r = Math.max(0.6, Math.min(RIPPLE_MAX_R, stateVal));
    const A = Math.PI * r * r;
    const dAdt = 2 * Math.PI * r * inputRate;
    return {
      primaryVal: r,
      primaryLabel: 'Radius r',
      primaryUnit: 'm',
      secondaryVal: A,
      secondaryLabel: 'Area A',
      secondaryUnit: 'm²',
      extraVal: 2 * Math.PI * r,
      extraLabel: 'Perimeter C',
      extraUnit: 'm',
      inputRate,
      inputRateLabel: 'dr/dt',
      inputRateUnit: 'm/s',
      outputRate: dAdt,
      outputRateLabel: 'dA/dt',
      outputRateUnit: 'm²/s',
      progress: r / RIPPLE_MAX_R,
    };
  }

  // ladder
  const x = Math.max(1.5, Math.min(9.4, stateVal));
  const y = Math.sqrt(Math.max(0.25, LADDER_LENGTH * LADDER_LENGTH - x * x));
  const dydt = -(x / y) * inputRate;
  return {
    primaryVal: x,
    primaryLabel: 'Base x',
    primaryUnit: 'm',
    secondaryVal: y,
    secondaryLabel: 'Top y',
    secondaryUnit: 'm',
    extraVal: LADDER_LENGTH,
    extraLabel: 'Beam L',
    extraUnit: 'm',
    inputRate,
    inputRateLabel: 'dx/dt',
    inputRateUnit: 'm/s',
    outputRate: dydt,
    outputRateLabel: 'dy/dt',
    outputRateUnit: 'm/s',
    progress: (x - 1.5) / (9.4 - 1.5),
  };
}
