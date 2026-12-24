import { Mission, DecodeStep } from './types';

export function byteToBinary(n: number): string {
  return (n & 0xff).toString(2).padStart(8, '0');
}

export function byteToHex(n: number): string {
  return (n & 0xff).toString(16).toUpperCase().padStart(2, '0');
}

export function nibbleToHex(n: number): string {
  return (n & 0x0f).toString(16).toUpperCase();
}

export function byteToAsciiDisplay(n: number): string {
  const b = n & 0xff;
  if (b === 32) return 'SPC';
  if (b >= 33 && b <= 126) return `'${String.fromCharCode(b)}'`;
  return 'CTRL';
}

export function describePlaceValues(n: number): string {
  const weights = [128, 64, 32, 16, 8, 4, 2, 1];
  const active: number[] = [];
  for (let i = 0; i < 8; i++) {
    if ((n & weights[i]) !== 0) active.push(weights[i]);
  }
  return active.length > 0 ? active.join(' + ') : '0';
}

function makeDecimalStep(label: string, value: number, unit: string): DecodeStep {
  return {
    flavor: 'decimal',
    targetByte: value,
    promptLabel: label,
    targetDisplay: `${value} ${unit}`,
    hintFormula: `Sum bit switches to equal ${value}`,
  };
}

function makeHexStep(label: string, value: number): DecodeStep {
  const hex = byteToHex(value);
  return {
    flavor: 'hex',
    targetByte: value,
    promptLabel: label,
    targetDisplay: `0x${hex}`,
    hintFormula: `Upper nibble = ${hex[0]} (${parseInt(hex[0], 16)}), Lower nibble = ${hex[1]} (${parseInt(hex[1], 16)})`,
  };
}

function makeAsciiSteps(word: string, useHexPrompt: boolean): DecodeStep[] {
  return word.split('').map((ch, idx) => {
    const code = ch.charCodeAt(0);
    const hex = byteToHex(code);
    return {
      flavor: useHexPrompt ? 'ascii_hex' : 'ascii_char',
      targetByte: code,
      promptLabel: `ASCII BYTE ${idx + 1}/${word.length}`,
      targetDisplay: useHexPrompt ? `0x${hex} → '${ch}'` : `'${ch}' (DEC ${code})`,
      hintFormula: useHexPrompt
        ? `Match Upper ${hex[0]} and Lower ${hex[1]} nibbles for '${ch}'`
        : `Flip bits totaling ${code} (0x${hex}) for ASCII '${ch}'`,
      asciiChar: ch,
    };
  });
}

function makeRgbSteps(
  colorName: string,
  r: number,
  g: number,
  b: number,
  pixelIndices: number[],
): DecodeStep[] {
  const fullHex = `#${byteToHex(r)}${byteToHex(g)}${byteToHex(b)}`;
  return [
    {
      flavor: 'rgb_r',
      targetByte: r,
      promptLabel: `${colorName} — RED CHANNEL`,
      targetDisplay: `R: 0x${byteToHex(r)} (${r})`,
      hintFormula: `Red byte of ${fullHex}: Upper ${byteToHex(r)[0]}, Lower ${byteToHex(r)[1]}`,
      rgbColorHex: fullHex,
      rgbChannel: 'R',
      rgbPixelIndices: pixelIndices,
    },
    {
      flavor: 'rgb_g',
      targetByte: g,
      promptLabel: `${colorName} — GREEN CHANNEL`,
      targetDisplay: `G: 0x${byteToHex(g)} (${g})`,
      hintFormula: `Green byte of ${fullHex}: Upper ${byteToHex(g)[0]}, Lower ${byteToHex(g)[1]}`,
      rgbColorHex: fullHex,
      rgbChannel: 'G',
      rgbPixelIndices: pixelIndices,
    },
    {
      flavor: 'rgb_b',
      targetByte: b,
      promptLabel: `${colorName} — BLUE CHANNEL`,
      targetDisplay: `B: 0x${byteToHex(b)} (${b})`,
      hintFormula: `Blue byte of ${fullHex}: Upper ${byteToHex(b)[0]}, Lower ${byteToHex(b)[1]}`,
      rgbColorHex: fullHex,
      rgbChannel: 'B',
      rgbPixelIndices: pixelIndices,
    },
  ];
}

// 5x5 badge masks (indices 0..24)
const BEACON_MASK = [
  0, 0, 1, 0, 0,
  0, 1, 2, 1, 0,
  1, 2, 2, 2, 1,
  0, 1, 2, 1, 0,
  0, 0, 1, 0, 0,
];

const ROCKET_MASK = [
  0, 0, 1, 0, 0,
  0, 1, 2, 1, 0,
  0, 1, 1, 1, 0,
  1, 1, 2, 1, 1,
  0, 2, 0, 2, 0,
];

const SATELLITE_MASK = [
  1, 1, 0, 1, 1,
  1, 1, 2, 1, 1,
  0, 2, 2, 2, 0,
  1, 1, 2, 1, 1,
  1, 1, 0, 1, 1,
];

function indicesForMaskValue(mask: number[], val: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] === val) out.push(i);
  }
  return out;
}

export const CAMPAIGN_MISSIONS: Mission[] = [
  {
    id: 1,
    code: 'TX-01',
    title: 'Orbital Sensor Calibration',
    mode: 'SENSOR',
    brief: 'Flip the 8-bit switches to match each incoming decimal sensor reading.',
    steps: [
      makeDecimalStep('OXYGEN RESERVE', 13, 'kPa'),
      makeDecimalStep('CABIN PRESSURE', 42, 'kPa'),
      makeDecimalStep('SOLAR FLUX', 138, 'W/m²'),
    ],
  },
  {
    id: 2,
    code: 'TX-02',
    title: 'Hex Nibble Handshake',
    mode: 'HEX_ASCII',
    brief: 'Convert each 4-bit nibble (8-4-2-1) into hexadecimal digits 0–F.',
    steps: [
      makeHexStep('BEACON HEADER', 0x3a),
      makeHexStep('SYNC KEY', 0x9c),
      makeHexStep('RELAY CHECKSUM', 0xf5),
    ],
  },
  {
    id: 3,
    code: 'TX-03',
    title: 'Deep-Space ASCII Callsign',
    mode: 'HEX_ASCII',
    brief: 'Decode 8-bit ASCII bytes to reveal the incoming probe message.',
    steps: makeAsciiSteps('SOL', true),
  },
  {
    id: 4,
    code: 'TX-04',
    title: 'Emerald Beacon Pixel Badge',
    mode: 'RGB_BADGE',
    brief: 'Decode the 3-byte RGB color transmission to illuminate the orbital beacon badge.',
    badgeName: 'ORBITAL BEACON',
    badgeMask: BEACON_MASK,
    steps: [
      ...makeRgbSteps('OUTER RING', 0x00, 0xe5, 0xff, indicesForMaskValue(BEACON_MASK, 1)),
      ...makeRgbSteps('CORE PULSE', 0x22, 0xff, 0x88, indicesForMaskValue(BEACON_MASK, 2)),
    ],
  },
  {
    id: 5,
    code: 'TX-05',
    title: 'Thruster Telemetry Sweep',
    mode: 'SENSOR',
    brief: 'High-value 8-bit sensor readings detected. Engage upper MSB switches.',
    steps: [
      makeDecimalStep('GYRO RPM', 173, 'RPM'),
      makeDecimalStep('ION CHARGE', 219, 'mV'),
      makeDecimalStep('MAX SHIELD', 255, 'kJ'),
    ],
  },
  {
    id: 6,
    code: 'TX-06',
    title: 'Emergency Distress Packet',
    mode: 'HEX_ASCII',
    brief: 'Decode the 4-byte ASCII text packet into the terminal log.',
    steps: makeAsciiSteps('PING', false),
  },
  {
    id: 7,
    code: 'TX-07',
    title: 'Starship Crest RGB Badge',
    mode: 'RGB_BADGE',
    brief: 'Reconstruct the RGB pixel-art crest from raw 24-bit color streams.',
    badgeName: 'STARSHIP CREST',
    badgeMask: ROCKET_MASK,
    steps: [
      ...makeRgbSteps('HULL PLATING', 0x33, 0xcc, 0xff, indicesForMaskValue(ROCKET_MASK, 1)),
      ...makeRgbSteps('AFTERBURNER', 0xff, 0x99, 0x00, indicesForMaskValue(ROCKET_MASK, 2)),
    ],
  },
  {
    id: 8,
    code: 'TX-08',
    title: 'Relay Array Satellite Badge',
    mode: 'RGB_BADGE',
    brief: 'Final campaign transmission: illuminate the deep-space relay insignia.',
    badgeName: 'RELAY ARRAY',
    badgeMask: SATELLITE_MASK,
    steps: [
      ...makeRgbSteps('SOLAR WINGS', 0x20, 0x80, 0xff, indicesForMaskValue(SATELLITE_MASK, 1)),
      ...makeRgbSteps('CORE DISH', 0x22, 0xff, 0xaa, indicesForMaskValue(SATELLITE_MASK, 2)),
    ],
  },
];

const ENDLESS_WORDS = ['NOVA', 'BYTE', 'DATA', 'LINK', 'WAVE', 'ECHO', 'STAR'];
const ENDLESS_SENSORS = ['RADAR ECHO', 'COOLANT FLOW', 'ORBIT DRIFT', 'FLUX DENSITY', 'PHASE LOCK'];

export function getMissionByIndex(index: number): Mission {
  if (index < CAMPAIGN_MISSIONS.length) {
    return CAMPAIGN_MISSIONS[index];
  }
  // Procedural deterministic endless mission
  const endlessIdx = index - CAMPAIGN_MISSIONS.length;
  const code = `TX-${String(index + 1).padStart(2, '0')}`;
  const mod = endlessIdx % 3;

  if (mod === 0) {
    const seed = (endlessIdx * 53 + 37) % 200;
    const vals = [((seed * 3 + 19) % 240) + 12, ((seed * 7 + 83) % 240) + 15, ((seed * 11 + 131) % 240) + 15];
    return {
      id: index + 1,
      code,
      title: `Deep-Space Sweep #${endlessIdx + 1}`,
      mode: 'SENSOR',
      brief: 'Match each incoming decimal sensor reading on the 8-bit switchbay.',
      steps: vals.map((v, i) => makeDecimalStep(ENDLESS_SENSORS[(endlessIdx + i) % ENDLESS_SENSORS.length], v, 'u')),
    };
  }

  if (mod === 1) {
    const word = ENDLESS_WORDS[endlessIdx % ENDLESS_WORDS.length];
    return {
      id: index + 1,
      code,
      title: `Encrypted ASCII Burst #${endlessIdx + 1}`,
      mode: 'HEX_ASCII',
      brief: 'Decode each incoming hex byte into readable ASCII characters.',
      steps: makeAsciiSteps(word, endlessIdx % 2 === 0),
    };
  }

  const masks = [BEACON_MASK, ROCKET_MASK, SATELLITE_MASK];
  const mask = masks[endlessIdx % masks.length];
  const c1: [number, number, number] = [0x00, 0xdd, 0xaa];
  const c2: [number, number, number] = [0xff, 0x66, 0x33];
  return {
    id: index + 1,
    code,
    title: `Orbital Badge Relay #${endlessIdx + 1}`,
    mode: 'RGB_BADGE',
    brief: 'Decode the RGB color channels to illuminate the badge matrix.',
    badgeName: `SECTOR ${endlessIdx + 9} BADGE`,
    badgeMask: mask,
    steps: [
      ...makeRgbSteps('PRIMARY PIXELS', c1[0], c1[1], c1[2], indicesForMaskValue(mask, 1)),
      ...makeRgbSteps('ACCENT PIXELS', c2[0], c2[1], c2[2], indicesForMaskValue(mask, 2)),
    ],
  };
}
