import type { LevelDef } from './types';

export const LEVELS: LevelDef[] = [
  {
    id: 1,
    title: 'Dry Soil Check',
    subtitle: 'Automated Sprinkler Control',
    specFormula: 'SPRINKLER = DRY AND (NOT RAIN)',
    hint: 'Invert RAIN with a NOT gate first, then feed DRY and the inverted signal into an AND gate.',
    inputs: [
      { id: 'in_0', shortLabel: 'DRY', name: 'Soil Dry', icon: 'droplet' },
      { id: 'in_1', shortLabel: 'RAIN', name: 'Raining', icon: 'rain' },
    ],
    outputs: [
      { id: 'out_0', shortLabel: 'SPRINKLER', name: 'Sprinkler Valve', icon: 'sprinkler' },
    ],
    allowedGates: ['AND', 'NOT'],
    evaluateExpected: ([dry, rain]) => [dry === 1 && rain === 0 ? 1 : 0],
    parTimeSec: 40,
    parWireUnits: 14,
    gridCols: 6,
    gridRows: 4,
  },
  {
    id: 2,
    title: 'Greenhouse Vent',
    subtitle: 'Thermal & Humidity Relief',
    specFormula: 'VENT = TEMP OR HUMID',
    hint: 'Connect both TEMP and HUMID directly to a single OR gate, then route its output to VENT.',
    inputs: [
      { id: 'in_0', shortLabel: 'TEMP', name: 'Temp High', icon: 'temp' },
      { id: 'in_1', shortLabel: 'HUMID', name: 'Humidity High', icon: 'humid' },
    ],
    outputs: [
      { id: 'out_0', shortLabel: 'VENT', name: 'Roof Vent', icon: 'vent' },
    ],
    allowedGates: ['OR', 'AND', 'NOT'],
    evaluateExpected: ([temp, humid]) => [temp === 1 || humid === 1 ? 1 : 0],
    parTimeSec: 30,
    parWireUnits: 11,
    gridCols: 6,
    gridRows: 4,
  },
  {
    id: 3,
    title: 'Dual-Sensor Alarm',
    subtitle: 'Fault Mismatch Detector',
    specFormula: 'ALARM = SENS A XOR SENS B',
    hint: 'Use an XOR gate so the alarm fires only when exactly ONE of the two sensors is HIGH.',
    inputs: [
      { id: 'in_0', shortLabel: 'SENS A', name: 'Sensor A', icon: 'sensor' },
      { id: 'in_1', shortLabel: 'SENS B', name: 'Sensor B', icon: 'sensor' },
    ],
    outputs: [
      { id: 'out_0', shortLabel: 'ALARM', name: 'Fault Alarm', icon: 'alarm' },
    ],
    allowedGates: ['XOR', 'AND', 'OR', 'NOT'],
    evaluateExpected: ([a, b]) => [a !== b ? 1 : 0],
    parTimeSec: 30,
    parWireUnits: 11,
    gridCols: 6,
    gridRows: 4,
  },
  {
    id: 4,
    title: 'Frost Heater',
    subtitle: 'Nighttime Freeze Protection',
    specFormula: 'HEATER = COLD AND (NOT SUN)',
    hint: 'Run SUN through a NOT gate, then combine COLD with NOT SUN using an AND gate.',
    inputs: [
      { id: 'in_0', shortLabel: 'COLD', name: 'Frost Alert', icon: 'frost' },
      { id: 'in_1', shortLabel: 'SUN', name: 'Sunlight', icon: 'sun' },
    ],
    outputs: [
      { id: 'out_0', shortLabel: 'HEATER', name: 'Heat Lamp', icon: 'heater' },
    ],
    allowedGates: ['AND', 'NOT', 'OR', 'XOR'],
    evaluateExpected: ([cold, sun]) => [cold === 1 && sun === 0 ? 1 : 0],
    parTimeSec: 35,
    parWireUnits: 14,
    gridCols: 6,
    gridRows: 4,
  },
  {
    id: 5,
    title: 'Smart Override',
    subtitle: 'Priority Irrigation Bus',
    specFormula: 'SPRINKLER = (DRY AND NOT RAIN) OR OVRD',
    hint: 'Build (DRY AND NOT RAIN) first, then combine its output with OVRD through an OR gate.',
    inputs: [
      { id: 'in_0', shortLabel: 'DRY', name: 'Soil Dry', icon: 'droplet' },
      { id: 'in_1', shortLabel: 'RAIN', name: 'Raining', icon: 'rain' },
      { id: 'in_2', shortLabel: 'OVRD', name: 'Manual Override', icon: 'override' },
    ],
    outputs: [
      { id: 'out_0', shortLabel: 'SPRINKLER', name: 'Sprinkler Valve', icon: 'sprinkler' },
    ],
    allowedGates: ['AND', 'OR', 'NOT', 'XOR'],
    evaluateExpected: ([dry, rain, ovrd]) => [(dry === 1 && rain === 0) || ovrd === 1 ? 1 : 0],
    parTimeSec: 55,
    parWireUnits: 20,
    gridCols: 7,
    gridRows: 5,
  },
  {
    id: 6,
    title: 'Safety Lockout',
    subtitle: 'Master Pressure Interlock',
    specFormula: 'VALVE = REQ AND (PRESS NAND TEMP)',
    hint: 'Wire PRESS and TEMP into a NAND gate to detect safe conditions, then AND it with REQ.',
    inputs: [
      { id: 'in_0', shortLabel: 'PRESS', name: 'Overpressure', icon: 'pressure' },
      { id: 'in_1', shortLabel: 'TEMP', name: 'Overtemp', icon: 'temp' },
      { id: 'in_2', shortLabel: 'REQ', name: 'Valve Request', icon: 'lock' },
    ],
    outputs: [
      { id: 'out_0', shortLabel: 'VALVE', name: 'Master Valve', icon: 'valve' },
    ],
    allowedGates: ['NAND', 'AND', 'OR', 'NOT', 'XOR'],
    evaluateExpected: ([press, temp, req]) => {
      const safe = !(press === 1 && temp === 1) ? 1 : 0;
      return [req === 1 && safe === 1 ? 1 : 0];
    },
    parTimeSec: 60,
    parWireUnits: 19,
    gridCols: 7,
    gridRows: 5,
  },
];
