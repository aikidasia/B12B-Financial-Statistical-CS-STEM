import type {
  DiffieStepState,
  FrequencyChallenge,
  PigmentOption,
  WheelChallenge,
} from './types';

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// Standard English letter frequencies (%)
export const ENGLISH_FREQ: Record<string, number> = {
  A: 8.17, B: 1.49, C: 2.78, D: 4.25, E: 12.7, F: 2.23, G: 2.02, H: 6.09,
  I: 6.97, J: 0.15, K: 0.77, L: 4.03, M: 2.41, N: 6.75, O: 7.51, P: 1.93,
  Q: 0.1, R: 5.99, S: 6.33, T: 9.06, U: 2.76, V: 0.98, W: 2.36, X: 0.15,
  Y: 1.97, Z: 0.07,
};

export const TOP_ENGLISH_LETTERS = new Set(['E', 'T', 'A', 'O', 'I', 'N']);

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function modPow(base: number, exp: number, modulus: number): number {
  if (modulus === 1) return 0;
  let result = 1;
  let b = mod(base, modulus);
  let e = exp;
  while (e > 0) {
    if (e & 1) result = (result * b) % modulus;
    e >>= 1;
    b = (b * b) % modulus;
  }
  return result;
}

export function shiftChar(ch: string, shift: number): string {
  const idx = ALPHABET.indexOf(ch.toUpperCase());
  if (idx === -1) return ch;
  return ALPHABET[mod(idx + shift, 26)];
}

export function caesarEncrypt(text: string, shift: number): string {
  let out = '';
  for (const ch of text) {
    out += shiftChar(ch, shift);
  }
  return out;
}

export function caesarDecrypt(text: string, shift: number): string {
  return caesarEncrypt(text, -shift);
}

export function vigenereEncrypt(text: string, keyShifts: number[]): string {
  let out = '';
  let k = 0;
  for (const ch of text) {
    const idx = ALPHABET.indexOf(ch.toUpperCase());
    if (idx === -1) {
      out += ch;
    } else {
      const s = keyShifts[k % keyShifts.length];
      out += ALPHABET[mod(idx + s, 26)];
      k++;
    }
  }
  return out;
}

export function vigenereDecrypt(text: string, keyShifts: number[]): string {
  return vigenereEncrypt(
    text,
    keyShifts.map((s) => -s),
  );
}

export function computeLetterFrequencies(text: string): number[] {
  const counts = new Array<number>(26).fill(0);
  let total = 0;
  for (const ch of text) {
    const idx = ALPHABET.indexOf(ch.toUpperCase());
    if (idx !== -1) {
      counts[idx]++;
      total++;
    }
  }
  if (total === 0) return counts;
  return counts.map((c) => (c / total) * 100);
}

/**
 * Returns a 0..100 visual resonance score showing how closely the decrypted
 * ciphertext distribution matches standard English letter frequencies.
 */
export function computeEnglishResonance(decryptedText: string): number {
  const freqs = computeLetterFrequencies(decryptedText);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < 26; i++) {
    const ref = ENGLISH_FREQ[ALPHABET[i]];
    const obs = freqs[i];
    dot += ref * obs;
    normA += ref * ref;
    normB += obs * obs;
  }
  if (normA === 0 || normB === 0) return 0;
  const cosine = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  // Remap cosine [0.35..0.98] -> [0..100]
  return Math.max(0, Math.min(100, Math.round(((cosine - 0.35) / 0.62) * 100)));
}

const CAESAR_POOL: Array<{ plaintext: string; tag: string }> = [
  { plaintext: 'MEET AT THE BRASS ARCHIVE AT DAWN', tag: 'RELAY-01' },
  { plaintext: 'MODULAR ARITHMETIC UNLOCKS THE VAULT', tag: 'RELAY-02' },
  { plaintext: 'ROTATE THE INNER DIAL SEVEN NOTCHES', tag: 'RELAY-03' },
  { plaintext: 'CIPHER WHEELS GUARD EVERY SECRET KEY', tag: 'RELAY-04' },
  { plaintext: 'INTERCEPT CONFIRMED OVER NORTH WIRE', tag: 'RELAY-05' },
  { plaintext: 'PRIME NUMBERS SHIELD PUBLIC CHANNELS', tag: 'RELAY-06' },
  { plaintext: 'HOLD THE LINE UNTIL THE SIGNAL CLEARS', tag: 'RELAY-07' },
  { plaintext: 'ALIGN THE GOLDEN GEAR WITH LETTER E', tag: 'RELAY-08' },
  { plaintext: 'SHIFT TWENTY SIX RETURNS TO ORIGIN', tag: 'RELAY-09' },
  { plaintext: 'TRANSMIT COORDINATES VIA SECURE FEED', tag: 'RELAY-10' },
  { plaintext: 'CHECK FREQUENCY PEAKS BEFORE LOCKING', tag: 'RELAY-11' },
  { plaintext: 'VAULT CHAMBER FOUR IS NOW UNSEALED', tag: 'RELAY-12' },
];

const VIGENERE_POOL: Array<{ plaintext: string; key: string; tag: string }> = [
  { plaintext: 'OPEN THE IRON GATE', key: 'KEY', tag: 'VIG-2A' },
  { plaintext: 'SEND THE PRIME KEY', key: 'MOD', tag: 'VIG-2B' },
  { plaintext: 'LOCK THE BRASS DOOR', key: 'BIT', tag: 'VIG-3A' },
  { plaintext: 'CRACK THE CODE FAST', key: 'XOR', tag: 'VIG-3B' },
  { plaintext: 'SAFE CHANNEL ONLINE', key: 'HEX', tag: 'VIG-3C' },
  { plaintext: 'THE VAULT IS SECURE', key: 'ARC', tag: 'VIG-3D' },
  { plaintext: 'MEET BY THE CLOCK', key: 'PY', tag: 'VIG-2C' },
  { plaintext: 'HIDE THE SECRET MAP', key: 'GO', tag: 'VIG-2D' },
];

const FREQUENCY_POOL: Array<{ plaintext: string; tag: string }> = [
  {
    plaintext:
      'THE SECRET MESSAGE TRAVELS ACROSS THE WIRE WHILE THE ANALYST MEASURES EVERY LETTER TO REVEAL THE HIDDEN SHIFT',
    tag: 'HIST-01',
  },
  {
    plaintext:
      'EVEN THE STRONGEST CAESAR CIPHER LEAVES CLEAR FINGERPRINTS BECAUSE ENGLISH TEXT REPEATS THE LETTERS E T A AND O',
    tag: 'HIST-02',
  },
  {
    plaintext:
      'ROTATE THE FREQUENCY BARS UNTIL THE TALLEST SPIKES ALIGN WITH THE GOLDEN REFERENCE PEAKS TO CRACK THE INTERCEPT',
    tag: 'HIST-03',
  },
  {
    plaintext:
      'IN THE QUIET LABORATORY OF BRASS GEARS AND NEON CIRCUITS EVERY INTERCEPTED SIGNAL OBEYS THE PATTERNS OF LANGUAGE',
    tag: 'HIST-04',
  },
  {
    plaintext:
      'THE WATCHER LISTENS ON THE OPEN CHANNEL YET CANNOT HIDE THE NATURAL RHYTHM OF COMMON VOWELS IN THE TRANSMISSION',
    tag: 'HIST-05',
  },
  {
    plaintext:
      'WHEN THE TALLEST COLUMN MATCHES THE LETTER E THE REST OF THE ALPHABET SNAPS INTO PLACE WITH MATHEMATICAL PRECISION',
    tag: 'HIST-06',
  },
];

let wheelCounter = 0;
let freqCounter = 0;
let diffieCounter = 0;

export function generateWheelChallenge(
  crackedCount: number,
  avoidId?: string,
): WheelChallenge {
  // Introduce Vigenère challenges after 2 cracked messages, alternating Caesar & Vigenère
  const useVigenere = crackedCount >= 2 && crackedCount % 3 === 2;

  if (useVigenere) {
    const candidates = VIGENERE_POOL.filter((item) => item.tag !== avoidId);
    const pick =
      candidates[
        Math.floor(Math.random() * candidates.length) % candidates.length
      ] ?? VIGENERE_POOL[0];
    // Use 2-letter key for early Vigenère, 3-letter for advanced
    const keyWord = crackedCount < 5 ? pick.key.slice(0, 2) : pick.key;
    const keyShifts = keyWord
      .split('')
      .map((c) => Math.max(1, ALPHABET.indexOf(c)));
    const ciphertext = vigenereEncrypt(pick.plaintext, keyShifts);
    wheelCounter++;
    return {
      id: `${pick.tag}-${wheelCounter}`,
      cipherType: 'vigenere',
      plaintext: pick.plaintext,
      ciphertext,
      keyShifts,
      keyWord: keyShifts.map((s) => ALPHABET[s]).join(''),
      samplePlainIndex: 0,
      tag: `${pick.tag} · VIGENÈRE`,
    };
  }

  const candidates = CAESAR_POOL.filter((item) => item.tag !== avoidId);
  const pick =
    candidates[Math.floor(Math.random() * candidates.length)] ?? CAESAR_POOL[0];
  // Non-zero shift between 2 and 24 so it's never trivially already solved
  const shift = 2 + Math.floor(Math.random() * 23);
  const ciphertext = caesarEncrypt(pick.plaintext, shift);
  wheelCounter++;
  return {
    id: `${pick.tag}-${wheelCounter}`,
    cipherType: 'caesar',
    plaintext: pick.plaintext,
    ciphertext,
    keyShifts: [shift],
    keyWord: ALPHABET[shift],
    samplePlainIndex: 0,
    tag: `${pick.tag} · CAESAR`,
  };
}

export function generateFrequencyChallenge(
  avoidId?: string,
): FrequencyChallenge {
  const candidates = FREQUENCY_POOL.filter((item) => item.tag !== avoidId);
  const pick =
    candidates[Math.floor(Math.random() * candidates.length)] ??
    FREQUENCY_POOL[0];
  const shift = 3 + Math.floor(Math.random() * 21);
  const ciphertext = caesarEncrypt(pick.plaintext, shift);
  freqCounter++;
  return {
    id: `${pick.tag}-${freqCounter}`,
    plaintext: pick.plaintext,
    ciphertext,
    shift,
    tag: `${pick.tag} · FREQ`,
  };
}

// Color mixing utilities for Diffie-Hellman paint lab
export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

export function mixPigments(hexes: string[]): string {
  let r = 0;
  let g = 0;
  let b = 0;
  for (const h of hexes) {
    const [cr, cg, cb] = hexToRgb(h);
    r += cr;
    g += cg;
    b += cb;
  }
  const n = Math.max(1, hexes.length);
  // Slight vibrancy boost so mixed paints stay luminous on dark cyber-slate
  const avgR = r / n;
  const avgG = g / n;
  const avgB = b / n;
  const lum = (avgR + avgG + avgB) / 3;
  const boost = 1.18;
  return rgbToHex(
    lum + (avgR - lum) * boost,
    lum + (avgG - lum) * boost,
    lum + (avgB - lum) * boost,
  );
}

const DIFFIE_SCENARIOS: Array<{
  p: number;
  g: number;
  baseHex: string;
  baseName: string;
  partnerSecretB: number;
  partnerHex: string;
  options: PigmentOption[];
}> = [
  {
    p: 23,
    g: 5,
    baseHex: '#f5c542',
    baseName: 'Solar Gold',
    partnerSecretB: 15,
    partnerHex: '#2ee6c5',
    options: [
      { name: 'Crimson', secret: 6, hex: '#ff4d6d' },
      { name: 'Cobalt', secret: 9, hex: '#3a86ff' },
      { name: 'Violet', secret: 11, hex: '#a855f7' },
      { name: 'Coral', secret: 13, hex: '#ff8c42' },
    ],
  },
  {
    p: 29,
    g: 2,
    baseHex: '#f4b942',
    baseName: 'Amber Ochre',
    partnerSecretB: 12,
    partnerHex: '#38bdf8',
    options: [
      { name: 'Ruby', secret: 5, hex: '#f43f5e' },
      { name: 'Emerald', secret: 7, hex: '#10b981' },
      { name: 'Orchid', secret: 10, hex: '#d946ef' },
      { name: 'Tangerine', secret: 14, hex: '#fb923c' },
    ],
  },
  {
    p: 19,
    g: 2,
    baseHex: '#eab308',
    baseName: 'Brass Ochre',
    partnerSecretB: 11,
    partnerHex: '#22d3ee',
    options: [
      { name: 'Scarlet', secret: 4, hex: '#ef4444' },
      { name: 'Indigo', secret: 7, hex: '#6366f1' },
      { name: 'Magenta', secret: 9, hex: '#ec4899' },
      { name: 'Jade', secret: 13, hex: '#34d399' },
    ],
  },
  {
    p: 31,
    g: 3,
    baseHex: '#fbbf24',
    baseName: 'Gilded Yellow',
    partnerSecretB: 14,
    partnerHex: '#2dd4bf',
    options: [
      { name: 'Garnet', secret: 6, hex: '#e11d48' },
      { name: 'Azure', secret: 8, hex: '#2563eb' },
      { name: 'Amethyst', secret: 11, hex: '#9333ea' },
      { name: 'Vermilion', secret: 15, hex: '#f97316' },
    ],
  },
];

export function generateDiffieChallenge(): DiffieStepState {
  const scenario = DIFFIE_SCENARIOS[diffieCounter % DIFFIE_SCENARIOS.length];
  diffieCounter++;
  const publicB = modPow(scenario.g, scenario.partnerSecretB, scenario.p);
  const publicMixBHex = mixPigments([scenario.baseHex, scenario.partnerHex]);
  return {
    p: scenario.p,
    g: scenario.g,
    baseHex: scenario.baseHex,
    baseName: scenario.baseName,
    options: scenario.options,
    selectedOptionIndex: null,
    playerSecretA: null,
    partnerSecretB: scenario.partnerSecretB,
    partnerHex: scenario.partnerHex,
    publicA: null,
    publicB,
    publicMixAHex: null,
    publicMixBHex,
    sharedSecret: null,
    sharedHex: null,
    candidateSecrets: [],
    stage: 'pick_secret',
    eveAttempts: 0,
    flowProgress: 0,
  };
}

export function buildCandidateSecrets(
  trueSecret: number,
  p: number,
  publicA: number,
  publicB: number,
): number[] {
  const set = new Set<number>([trueSecret]);
  // Add plausible modular distractors (like (A+B) mod p, (A*B) mod p, etc.)
  const distractors = [
    mod(publicA + publicB, p) || 1,
    mod(publicA * publicB, p) || 2,
    mod(trueSecret + 3, p) || 3,
    mod(trueSecret + 7, p) || 4,
    mod(trueSecret + 11, p) || 5,
  ];
  for (const d of distractors) {
    if (set.size >= 4) break;
    if (d > 0 && d < p) set.add(d);
  }
  let fallback = 1;
  while (set.size < 4) {
    if (!set.has(fallback)) set.add(fallback);
    fallback++;
  }
  return Array.from(set).sort((a, b) => a - b);
}
