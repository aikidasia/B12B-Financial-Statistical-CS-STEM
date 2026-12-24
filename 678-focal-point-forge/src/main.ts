import { createAudio } from '@pillowfort/web-kit/audio';
import { loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';
import {
  computeDerived,
  DEG2RAD,
  dist,
  evaluateConvergence,
  formatStandardEquation,
  RAD2DEG,
  traceOpticalRays,
} from './conics';
import { LEVELS } from './levels';
import {
  computeViewport,
  getInteractiveHandles,
  renderBlueprintScene,
  screenToWorld,
  type ViewportTransform,
} from './renderer';
import type {
  ConicParams,
  GameHandle,
  GameStateSnapshot,
  RayPath,
  ResonanceRing,
  SparkParticle,
} from './types';

interface PersistedData {
  bestScore: number;
  completedLevels: number[];
}

const DEFAULT_SAVE: PersistedData = {
  bestScore: 0,
  completedLevels: [],
};

// Audio setup
const audio = createAudio({
  bgmVolume: 0.36,
  sfxVolume: 0.72,
  muteStorageKey: 'focal_point_forge_muted',
  defaultSfxMinGapMs: 45,
});

let audioLoaded = false;
let audioUnlocked = false;

async function initAudio(): Promise<void> {
  if (audioLoaded) return;
  audioLoaded = true;
  await audio.load({
    bgm: 'assets/audio/observatory_bgm.mp3',
    launch: 'assets/audio/sfx_launch.wav',
    reflect: 'assets/audio/sfx_reflect.wav',
    resonance: 'assets/audio/sfx_resonance.wav',
    miss: 'assets/audio/sfx_miss.wav',
    drift: 'assets/audio/sfx_drift.wav',
    tick: 'assets/audio/sfx_tick.wav',
    clear: 'assets/audio/sfx_level_complete.wav',
  });
}

function ensureAudioUnlocked(): void {
  if (audioUnlocked) return;
  audioUnlocked = true;
  audio.unlock();
  initAudio().then(() => {
    if (!audio.isMuted()) {
      audio.playBgm('bgm', { loop: true, volume: 0.36, fadeMs: 600 });
    }
  });
}

// DOM Elements
const canvas = document.getElementById('blueprint-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const canvasWrap = document.getElementById('canvas-wrap') as HTMLDivElement;

const hudLevelTag = document.getElementById('hud-level-tag')!;
const hudConicBadge = document.getElementById('hud-conic-badge')!;
const hudMissionTitle = document.getElementById('hud-mission-title')!;
const hudMissionGoal = document.getElementById('hud-mission-goal')!;
const hudScore = document.getElementById('hud-score')!;
const hudBest = document.getElementById('hud-best')!;
const btnMute = document.getElementById('btn-mute') as HTMLButtonElement;

const driftPill = document.getElementById('drift-pill')!;
const driftText = document.getElementById('drift-text')!;
const hintToast = document.getElementById('hint-toast')!;

const levelStrip = document.getElementById('level-strip')!;
const attemptsLabel = document.getElementById('attempts-label')!;
const alignmentPctEl = document.getElementById('alignment-pct')!;
const equationTextEl = document.getElementById('equation-text')!;
const derivedReadoutsEl = document.getElementById('derived-readouts')!;
const controlsListEl = document.getElementById('controls-list')!;

const btnLaunch = document.getElementById('btn-launch') as HTMLButtonElement;
const btnHint = document.getElementById('btn-hint') as HTMLButtonElement;
const btnReset = document.getElementById('btn-reset') as HTMLButtonElement;

const titleOverlay = document.getElementById('title-overlay')!;
const clearOverlay = document.getElementById('clear-overlay')!;
const victoryOverlay = document.getElementById('victory-overlay')!;

const btnStart = document.getElementById('btn-start') as HTMLButtonElement;
const btnNext = document.getElementById('btn-next') as HTMLButtonElement;
const btnReplay = document.getElementById('btn-replay') as HTMLButtonElement;
const controlsFootnote = document.getElementById('controls-footnote')!;

const clearTitle = document.getElementById('clear-title')!;
const clearDesc = document.getElementById('clear-desc')!;
const clearAcc = document.getElementById('clear-acc')!;
const clearBonus = document.getElementById('clear-bonus')!;
const clearEarned = document.getElementById('clear-earned')!;

const vicScore = document.getElementById('vic-score')!;
const vicBest = document.getElementById('vic-best')!;
const vicFirst = document.getElementById('vic-first')!;

// Background observatory texture
const bgImage = new Image();
bgImage.src = 'assets/bg_observatory.png';

// Game state
let screen: GameStateSnapshot['screen'] = 'title';
let paused = false;
let levelIndex = 0;
let score = 0;
let bestScore = 0;
let attempts = 0;
let firstTryCount = 0;
let completedLevels = new Set<number>();

let params: ConicParams = structuredClone(LEVELS[0].initialParams);
let activeRays: RayPath[] = [];
let rayActive = false;
let rayProgress = 0;
let rayEvaluated = false;
let reflectSoundPlayed = false;
let resonanceGlow = 0;
let levelElapsed = 0;
let driftAlertCooldown = 0;
let lastAlignedPct = 0;
let simTime = 0;

let dragHandle: string | null = null;
let hoverHandle: string | null = null;
let activePointerId: number | null = null;

const particles: SparkParticle[] = [];
const rings: ResonanceRing[] = [];
const keysDown = new Set<string>();
let prevGamepadLaunch = false;

let vp: ViewportTransform = computeViewport(900, 600);

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function normalizeAngle(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  return Math.round(a);
}

function resizeCanvas(): void {
  const rect = canvasWrap.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(300, Math.floor(rect.width));
  const h = Math.max(240, Math.floor(rect.height));
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  vp = computeViewport(w, h);
}

interface ParamDef {
  key: 'a' | 'b' | 'e' | 'p' | 'h' | 'k' | 'angle';
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
}

function getParamDefs(kind: ConicParams['kind']): ParamDef[] {
  if (kind === 'ellipse') {
    return [
      { key: 'a', label: 'Semi-major a', min: 1.8, max: 6.8, step: 0.1 },
      { key: 'b', label: 'Semi-minor b', min: 1.2, max: 5.5, step: 0.1 },
      { key: 'e', label: 'Eccentricity e', min: 0.05, max: 0.92, step: 0.02 },
      { key: 'h', label: 'Center X (h)', min: -5.0, max: 5.0, step: 0.1 },
      { key: 'k', label: 'Center Y (k)', min: -4.0, max: 4.0, step: 0.1 },
      { key: 'angle', label: 'Angle θ', min: -90, max: 90, step: 1, unit: '°' },
    ];
  }
  if (kind === 'parabola') {
    return [
      { key: 'p', label: 'Focal length p', min: 0.6, max: 3.6, step: 0.1 },
      { key: 'h', label: 'Vertex X (h)', min: -6.0, max: 4.0, step: 0.1 },
      { key: 'k', label: 'Vertex Y (k)', min: -4.0, max: 4.0, step: 0.1 },
      { key: 'angle', label: 'Dish angle θ', min: -90, max: 90, step: 1, unit: '°' },
    ];
  }
  return [
    { key: 'a', label: 'Transverse a', min: 0.8, max: 3.8, step: 0.1 },
    { key: 'b', label: 'Conjugate b', min: 0.8, max: 3.8, step: 0.1 },
    { key: 'e', label: 'Eccentricity e', min: 1.1, max: 2.8, step: 0.02 },
    { key: 'h', label: 'Center X (h)', min: -5.5, max: 3.5, step: 0.1 },
    { key: 'k', label: 'Center Y (k)', min: -3.5, max: 3.5, step: 0.1 },
    { key: 'angle', label: 'Angle θ', min: -90, max: 90, step: 1, unit: '°' },
  ];
}

function getParamValue(key: ParamDef['key']): number {
  if (key === 'e') {
    return computeDerived(params).eccentricity;
  }
  return params[key];
}

function applyParamValue(key: ParamDef['key'], value: number, playTick = false): void {
  if (key === 'e') {
    if (params.kind === 'ellipse') {
      const e = clamp(value, 0.05, 0.92);
      params.b = clamp(round1(params.a * Math.sqrt(1 - e * e)), 1.0, params.a - 0.1);
    } else if (params.kind === 'hyperbola') {
      const e = clamp(value, 1.1, 2.8);
      params.b = clamp(round1(params.a * Math.sqrt(e * e - 1)), 0.8, 3.8);
    }
  } else if (key === 'a') {
    params.a = clamp(round1(value), params.kind === 'ellipse' ? 1.8 : 0.8, params.kind === 'ellipse' ? 6.8 : 3.8);
    if (params.kind === 'ellipse' && params.b >= params.a - 0.1) {
      params.b = Math.max(1.2, round1(params.a - 0.2));
    }
  } else if (key === 'b') {
    params.b = clamp(round1(value), params.kind === 'ellipse' ? 1.2 : 0.8, params.kind === 'ellipse' ? 5.5 : 3.8);
    if (params.kind === 'ellipse' && params.b >= params.a - 0.1) {
      params.a = Math.min(6.8, round1(params.b + 0.2));
    }
  } else if (key === 'p') {
    params.p = clamp(round1(value), 0.6, 3.6);
  } else if (key === 'h') {
    params.h = clamp(round1(value), -6.0, 5.0);
  } else if (key === 'k') {
    params.k = clamp(round1(value), -4.0, 4.0);
  } else if (key === 'angle') {
    params.angle = normalizeAngle(value);
  }

  // Changing parameters clears stale launch trace so player tests fresh alignment
  if (rayActive && rayEvaluated) {
    rayActive = false;
    resonanceGlow = 0;
  }

  if (playTick) {
    audio.playSfx('tick', { volume: 0.3, minGapMs: 55 });
  }
  syncConsoleReadouts();
}

const sliderInputs = new Map<string, HTMLInputElement>();
const valueSpans = new Map<string, HTMLSpanElement>();

function buildParameterControls(): void {
  controlsListEl.innerHTML = '';
  sliderInputs.clear();
  valueSpans.clear();

  const defs = getParamDefs(params.kind);
  for (const def of defs) {
    const row = document.createElement('div');
    row.className = 'param-row';

    const head = document.createElement('div');
    head.className = 'param-head';
    const nameSpan = document.createElement('span');
    nameSpan.className = 'param-name';
    nameSpan.textContent = def.label;
    const valSpan = document.createElement('span');
    valSpan.className = 'param-val';
    head.append(nameSpan, valSpan);

    const inputs = document.createElement('div');
    inputs.className = 'param-inputs';

    const minusBtn = document.createElement('button');
    minusBtn.type = 'button';
    minusBtn.className = 'step-btn';
    minusBtn.textContent = '−';
    minusBtn.setAttribute('aria-label', `Decrease ${def.label}`);
    minusBtn.addEventListener('click', () => {
      ensureAudioUnlocked();
      applyParamValue(def.key, getParamValue(def.key) - def.step, true);
    });

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'param-slider';
    slider.min = String(def.min);
    slider.max = String(def.max);
    slider.step = String(def.step);
    slider.addEventListener('input', () => {
      ensureAudioUnlocked();
      applyParamValue(def.key, parseFloat(slider.value), true);
    });

    const plusBtn = document.createElement('button');
    plusBtn.type = 'button';
    plusBtn.className = 'step-btn';
    plusBtn.textContent = '+';
    plusBtn.setAttribute('aria-label', `Increase ${def.label}`);
    plusBtn.addEventListener('click', () => {
      ensureAudioUnlocked();
      applyParamValue(def.key, getParamValue(def.key) + def.step, true);
    });

    inputs.append(minusBtn, slider, plusBtn);
    row.append(head, inputs);
    controlsListEl.appendChild(row);

    sliderInputs.set(def.key, slider);
    valueSpans.set(def.key, valSpan);
  }
}

function buildLevelStrip(): void {
  levelStrip.innerHTML = '';
  LEVELS.forEach((lvl, idx) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'lvl-chip';
    if (idx === levelIndex) chip.classList.add('active');
    if (completedLevels.has(lvl.id)) chip.classList.add('done');
    const icon = lvl.kind === 'ellipse' ? 'E' : lvl.kind === 'parabola' ? 'P' : 'H';
    chip.textContent = `${lvl.id}${icon}`;
    chip.title = `${lvl.name} (${lvl.kind})`;
    chip.addEventListener('click', () => {
      ensureAudioUnlocked();
      loadLevel(idx);
    });
    levelStrip.appendChild(chip);
  });
}

function syncConsoleReadouts(): void {
  const level = LEVELS[levelIndex];
  const derived = computeDerived(params);
  equationTextEl.textContent = formatStandardEquation(params);

  const previewRays = traceOpticalRays(params, level);
  const evalPreview = evaluateConvergence(params, level, previewRays);
  lastAlignedPct = evalPreview.accuracyPct;
  alignmentPctEl.textContent = `ALIGN ${evalPreview.accuracyPct}%`;

  if (params.kind === 'ellipse') {
    const f1 = derived.foci[0];
    const f2 = derived.foci[1];
    derivedReadoutsEl.innerHTML = `
      <div>c = <strong>${derived.c.toFixed(2)}</strong></div>
      <div>e = <strong>${derived.eccentricity.toFixed(2)}</strong></div>
      <div>F₁ <strong>(${f1.x.toFixed(1)}, ${f1.y.toFixed(1)})</strong></div>
      <div>F₂ <strong>(${f2.x.toFixed(1)}, ${f2.y.toFixed(1)})</strong></div>
    `;
  } else if (params.kind === 'parabola') {
    const f = derived.foci[0];
    derivedReadoutsEl.innerHTML = `
      <div>p = <strong>${params.p.toFixed(2)}</strong></div>
      <div>e = <strong>1.00</strong></div>
      <div>Focus <strong>(${f.x.toFixed(1)}, ${f.y.toFixed(1)})</strong></div>
      <div>Dir x′ = <strong>${(-params.p).toFixed(1)}</strong></div>
    `;
  } else {
    const f1 = derived.foci[0];
    const slope = derived.asymptoteSlope ?? 1;
    derivedReadoutsEl.innerHTML = `
      <div>c = <strong>${derived.c.toFixed(2)}</strong></div>
      <div>e = <strong>${derived.eccentricity.toFixed(2)}</strong></div>
      <div>F₁ <strong>(${f1.x.toFixed(1)}, ${f1.y.toFixed(1)})</strong></div>
      <div>m = <strong>±${slope.toFixed(2)}</strong></div>
    `;
  }

  for (const def of getParamDefs(params.kind)) {
    const val = getParamValue(def.key);
    const slider = sliderInputs.get(def.key);
    const span = valueSpans.get(def.key);
    if (slider) slider.value = String(val);
    if (span) {
      span.textContent = def.key === 'angle' ? `${Math.round(val)}°` : val.toFixed(def.key === 'e' ? 2 : 1);
    }
  }

  attemptsLabel.textContent = attempts === 0 ? 'SHOT 1 (BONUS)' : `SHOT ${attempts + 1}`;
  hudScore.textContent = String(score);
  hudBest.textContent = String(bestScore);
}

function loadLevel(idx: number): void {
  levelIndex = clamp(idx, 0, LEVELS.length - 1);
  const level = LEVELS[levelIndex];
  params = structuredClone(level.initialParams);
  attempts = 0;
  levelElapsed = 0;
  driftAlertCooldown = 0;
  rayActive = false;
  rayProgress = 0;
  rayEvaluated = false;
  resonanceGlow = 0;
  activeRays = [];
  particles.length = 0;
  rings.length = 0;

  hudLevelTag.textContent = `SECTOR ${level.id} / ${LEVELS.length}`;
  hudConicBadge.textContent = level.kind.toUpperCase();
  hudMissionTitle.textContent = level.name;
  hudMissionGoal.textContent = level.goalText;
  btnLaunch.textContent = level.kind === 'hyperbola' ? 'Launch Probes [Space]' : 'Launch Rays [Space]';

  hintToast.textContent = level.hintText;
  hintToast.classList.remove('visible');

  clearOverlay.classList.add('hidden');
  victoryOverlay.classList.add('hidden');
  if (screen !== 'title') {
    screen = 'playing';
  }

  buildLevelStrip();
  buildParameterControls();
  syncConsoleReadouts();
}

function spawnSparks(world: { x: number; y: number }, color: string, count: number, speed = 2.6): void {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const spd = speed * (0.45 + Math.random() * 0.85);
    particles.push({
      x: world.x,
      y: world.y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: 0.45 + Math.random() * 0.4,
      maxLife: 0.85,
      color,
      size: 1.8 + Math.random() * 2.2,
    });
  }
}

function spawnResonanceRing(world: { x: number; y: number }, maxRadius: number, color = '#00e5ff'): void {
  rings.push({
    x: world.x,
    y: world.y,
    radius: 0.15,
    maxRadius,
    alpha: 0.95,
    color,
  });
}

function launchTestRays(): void {
  if (screen !== 'playing') return;
  ensureAudioUnlocked();

  const level = LEVELS[levelIndex];
  activeRays = traceOpticalRays(params, level);
  rayActive = true;
  rayProgress = 0;
  rayEvaluated = false;
  reflectSoundPlayed = false;
  attempts++;

  audio.playSfx('launch', { volume: 0.72 });
  spawnSparks(level.kind === 'parabola' ? level.receiver : level.transmitter, '#7dd3fc', 8, 1.8);
  syncConsoleReadouts();
}

function handleConvergenceResult(): void {
  const level = LEVELS[levelIndex];
  const result = evaluateConvergence(params, level, activeRays);

  if (result.aligned) {
    resonanceGlow = 1.0;
    audio.playSfx('resonance', { volume: 0.88 });
    spawnSparks(level.receiver, '#00e5ff', 28, 3.8);
    spawnResonanceRing(level.receiver, 3.8, '#00e5ff');
    spawnResonanceRing(level.receiver, 2.2, '#e0faff');
    navigator.vibrate?.(20);

    const isFirstTry = attempts === 1;
    const basePts = Math.round(500 * (0.7 + 0.3 * (result.accuracyPct / 100)));
    const firstTryBonus = isFirstTry ? 300 : 0;
    const precisionBonus = result.avgError < 0.15 ? 200 : result.avgError < 0.28 ? 100 : 0;
    const earned = basePts + firstTryBonus + precisionBonus;

    score += earned;
    if (isFirstTry) firstTryCount++;
    completedLevels.add(level.id);

    if (score > bestScore) {
      bestScore = score;
      saveState('high_score', bestScore).catch(() => {});
    }
    saveState('save_slot_1', {
      bestScore,
      completedLevels: Array.from(completedLevels),
    }).catch(() => {});

    syncConsoleReadouts();
    buildLevelStrip();

    // Brief celebration beat before showing Clear modal
    setTimeout(() => {
      if (screen !== 'playing') return;
      audio.playSfx('clear', { volume: 0.7 });
      if (levelIndex >= LEVELS.length - 1) {
        screen = 'gameover';
        vicScore.textContent = String(score);
        vicBest.textContent = String(bestScore);
        vicFirst.textContent = `${firstTryCount}/${LEVELS.length}`;
        victoryOverlay.classList.remove('hidden');
      } else {
        screen = 'level_clear';
        clearTitle.textContent = `${level.name.toUpperCase()} LOCKED`;
        clearDesc.textContent = isFirstTry
          ? 'Instant first-try focal convergence! Electric-blue resonance bonus awarded.'
          : 'Optical convergence verified at the exact focal point.';
        clearAcc.textContent = `${result.accuracyPct}%`;
        clearBonus.textContent = isFirstTry ? '+300' : '+0';
        clearEarned.textContent = `+${earned}`;
        clearOverlay.classList.remove('hidden');
      }
    }, 950);
  } else {
    audio.playSfx('miss', { volume: 0.55 });
    driftPill.classList.remove('locked');
    driftPill.classList.add('warning');
    driftText.textContent = `MISALIGNED (${result.accuracyPct}%) — RECALIBRATE`;
  }
}

// Direct Canvas Pointer Dragging (Mouse + Touch)
function findHandleAt(screenPt: { x: number; y: number }): string | null {
  const handles = getInteractiveHandles(params, vp);
  const hitRadius = window.matchMedia('(pointer: coarse)').matches ? 28 : 20;
  let bestId: string | null = null;
  let bestD = hitRadius;
  for (const h of handles) {
    const d = dist(screenPt, h.screen);
    if (d < bestD) {
      bestD = d;
      bestId = h.id;
    }
  }
  return bestId;
}

function getCanvasPointerPos(e: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function applyHandleDrag(handleId: string, worldPt: { x: number; y: number }): void {
  if (handleId === 'center') {
    params.h = clamp(round1(worldPt.x), -6.0, 5.0);
    params.k = clamp(round1(worldPt.y), -4.0, 4.0);
  } else if (handleId === 'focus1' || handleId === 'focus2') {
    if (params.kind === 'ellipse') {
      const dx = worldPt.x - params.h;
      const dy = worldPt.y - params.k;
      const cNew = clamp(Math.hypot(dx, dy), 0.3, params.a - 0.25);
      let angDeg = Math.atan2(dy, dx) * RAD2DEG;
      if (handleId === 'focus1') angDeg += 180;
      params.angle = normalizeAngle(angDeg);
      if (cNew >= params.a - 0.3) {
        params.a = clamp(round1(cNew + 0.5), 1.8, 6.8);
      }
      params.b = clamp(round1(Math.sqrt(Math.max(1.2 * 1.2, params.a * params.a - cNew * cNew))), 1.2, params.a - 0.15);
    } else if (params.kind === 'parabola') {
      const dx = worldPt.x - params.h;
      const dy = worldPt.y - params.k;
      params.p = clamp(round1(Math.hypot(dx, dy)), 0.6, 3.6);
      params.angle = normalizeAngle(Math.atan2(dy, dx) * RAD2DEG);
    } else if (params.kind === 'hyperbola') {
      const dx = worldPt.x - params.h;
      const dy = worldPt.y - params.k;
      const cNew = clamp(Math.hypot(dx, dy), params.a + 0.25, 5.2);
      params.angle = normalizeAngle(Math.atan2(dy, dx) * RAD2DEG);
      params.b = clamp(round1(Math.sqrt(Math.max(0.64, cNew * cNew - params.a * params.a))), 0.8, 3.8);
    }
  } else if (handleId === 'vertex') {
    const dx = worldPt.x - params.h;
    const dy = worldPt.y - params.k;
    const aNew = Math.hypot(dx, dy);
    params.angle = normalizeAngle(Math.atan2(dy, dx) * RAD2DEG);
    if (params.kind === 'ellipse') {
      params.a = clamp(round1(aNew), Math.max(1.8, params.b + 0.2), 6.8);
    } else if (params.kind === 'hyperbola') {
      params.a = clamp(round1(aNew), 0.8, 3.8);
    }
  }

  if (rayActive && rayEvaluated) {
    rayActive = false;
    resonanceGlow = 0;
  }
  syncConsoleReadouts();
}

canvas.addEventListener('pointerdown', (e) => {
  ensureAudioUnlocked();
  if (screen !== 'playing') return;
  const pt = getCanvasPointerPos(e);
  const found = findHandleAt(pt);
  if (found) {
    dragHandle = found;
    activePointerId = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    audio.playSfx('tick', { volume: 0.35 });
  }
});

canvas.addEventListener('pointermove', (e) => {
  const pt = getCanvasPointerPos(e);
  if (dragHandle && activePointerId === e.pointerId && screen === 'playing') {
    applyHandleDrag(dragHandle, screenToWorld(pt, vp));
  } else if (screen === 'playing') {
    hoverHandle = findHandleAt(pt);
    canvas.style.cursor = hoverHandle ? 'grab' : 'crosshair';
  }
});

const releaseDrag = (e: PointerEvent) => {
  if (activePointerId === e.pointerId) {
    dragHandle = null;
    activePointerId = null;
    canvas.style.cursor = 'crosshair';
  }
};
canvas.addEventListener('pointerup', releaseDrag);
canvas.addEventListener('pointercancel', releaseDrag);

// Buttons & Overlays
btnStart.addEventListener('click', () => {
  ensureAudioUnlocked();
  document.body.classList.remove('title-active');
  titleOverlay.classList.add('hidden');
  screen = 'playing';
  score = 0;
  firstTryCount = 0;
  resizeCanvas();
  loadLevel(0);
});

btnNext.addEventListener('click', () => {
  ensureAudioUnlocked();
  clearOverlay.classList.add('hidden');
  screen = 'playing';
  loadLevel(levelIndex + 1);
});

btnReplay.addEventListener('click', () => {
  ensureAudioUnlocked();
  victoryOverlay.classList.add('hidden');
  screen = 'playing';
  score = 0;
  firstTryCount = 0;
  loadLevel(0);
});

btnLaunch.addEventListener('click', () => launchTestRays());

btnHint.addEventListener('click', () => {
  ensureAudioUnlocked();
  hintToast.classList.toggle('visible');
  audio.playSfx('tick', { volume: 0.3 });
});

btnReset.addEventListener('click', () => {
  ensureAudioUnlocked();
  const level = LEVELS[levelIndex];
  params = structuredClone(level.initialParams);
  rayActive = false;
  resonanceGlow = 0;
  audio.playSfx('tick', { volume: 0.35 });
  syncConsoleReadouts();
});

btnMute.addEventListener('click', () => {
  ensureAudioUnlocked();
  const muted = audio.toggleMute();
  btnMute.textContent = muted ? 'SFX OFF' : 'SFX ON';
  if (!muted) {
    audio.playBgm('bgm', { loop: true, volume: 0.36, fadeMs: 300 });
  }
});

// Keyboard controls
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') {
    if (screen === 'title') {
      e.preventDefault();
      btnStart.click();
      return;
    }
    if (screen === 'level_clear') {
      e.preventDefault();
      btnNext.click();
      return;
    }
    if (screen === 'gameover') {
      e.preventDefault();
      btnReplay.click();
      return;
    }
    if (e.code === 'Space' && screen === 'playing') {
      e.preventDefault();
      launchTestRays();
      return;
    }
  }
  if (e.code === 'KeyR' && screen === 'playing') {
    btnReset.click();
    return;
  }
  keysDown.add(e.code);
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
});

function pollKeyboardAndGamepad(dt: number): void {
  if (screen !== 'playing') return;
  let dx = 0;
  let dy = 0;
  let dAng = 0;
  let dPrim = 0;

  if (keysDown.has('ArrowLeft') || keysDown.has('KeyA')) dx -= 1;
  if (keysDown.has('ArrowRight') || keysDown.has('KeyD')) dx += 1;
  if (keysDown.has('ArrowUp') || keysDown.has('KeyW')) dy += 1;
  if (keysDown.has('ArrowDown') || keysDown.has('KeyS')) dy -= 1;
  if (keysDown.has('KeyQ')) dAng += 1;
  if (keysDown.has('KeyE')) dAng -= 1;
  if (keysDown.has('BracketLeft')) dPrim -= 1;
  if (keysDown.has('BracketRight')) dPrim += 1;

  // Hardware Gamepad API support
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const pad of pads) {
    if (!pad) continue;
    if (Math.abs(pad.axes[0] || 0) > 0.2) dx += pad.axes[0];
    if (Math.abs(pad.axes[1] || 0) > 0.2) dy -= pad.axes[1];
    if (Math.abs(pad.axes[2] || 0) > 0.25) dAng -= pad.axes[2];
    if (Math.abs(pad.axes[3] || 0) > 0.25) dPrim -= pad.axes[3];
    const launchPressed = Boolean(pad.buttons[0]?.pressed);
    if (launchPressed && !prevGamepadLaunch) {
      launchTestRays();
    }
    prevGamepadLaunch = launchPressed;
  }

  let changed = false;
  if (Math.abs(dx) > 0.01) {
    params.h = clamp(params.h + dx * 2.4 * dt, -6.0, 5.0);
    changed = true;
  }
  if (Math.abs(dy) > 0.01) {
    params.k = clamp(params.k + dy * 2.4 * dt, -4.0, 4.0);
    changed = true;
  }
  if (Math.abs(dAng) > 0.01) {
    params.angle = normalizeAngle(params.angle + dAng * 42 * dt);
    changed = true;
  }
  if (Math.abs(dPrim) > 0.01) {
    if (params.kind === 'parabola') {
      params.p = clamp(params.p + dPrim * 1.4 * dt, 0.6, 3.6);
    } else {
      params.a = clamp(params.a + dPrim * 1.6 * dt, 1.0, 6.8);
    }
    changed = true;
  }

  if (changed) {
    syncConsoleReadouts();
  }
}

// Demo animation parameters for Title Screen (live animated whispering gallery!)
const titleDemoLevel = structuredClone(LEVELS[0]);
const titleDemoParams: ConicParams = structuredClone(LEVELS[0].solutionParams);

function stepSimulation(dt: number): void {
  if (paused) return;
  simTime += dt;

  // Update particles & resonance rings
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 4.2) + dt * 1.1;
    r.alpha -= dt * 0.95;
    if (r.alpha <= 0) rings.splice(i, 1);
  }

  if (screen === 'title') {
    // Gentle animated whispering gallery demo behind title overlay
    titleDemoParams.angle = Math.sin(simTime * 0.35) * 8;
    const rad = titleDemoParams.angle * DEG2RAD;
    titleDemoLevel.transmitter = { x: -3 * Math.cos(rad), y: -3 * Math.sin(rad) };
    titleDemoLevel.receiver = { x: 3 * Math.cos(rad), y: 3 * Math.sin(rad) };
    activeRays = traceOpticalRays(titleDemoParams, titleDemoLevel);
    rayActive = true;
    rayProgress = (simTime * 0.55) % 1.25;
    resonanceGlow = rayProgress > 0.72 ? 0.55 + 0.35 * Math.sin(simTime * 6) : 0.25;
    return;
  }

  pollKeyboardAndGamepad(dt);

  const level = LEVELS[levelIndex];
  const isDrifting =
    screen === 'playing' &&
    !dragHandle &&
    !rayActive &&
    levelElapsed >= level.driftDelay;

  if (screen === 'playing') {
    levelElapsed += dt;
    if (driftAlertCooldown > 0) driftAlertCooldown -= dt;

    // Foci Drift mechanic: slowly pulls foci apart so player must recalibrate
    if (isDrifting) {
      const rate = level.driftRate * dt;
      if (params.kind === 'ellipse') {
        // Slowly shrinks b so foci drift outward (c = sqrt(a^2 - b^2) grows)
        params.b = clamp(params.b - rate, 1.2, params.a - 0.15);
      } else if (params.kind === 'parabola') {
        // Focal distance p slowly expands
        params.p = clamp(params.p + rate * 0.9, 0.6, 3.6);
      } else {
        // Hyperbola b grows so foci c = sqrt(a^2+b^2) drift apart
        params.b = clamp(params.b + rate, 0.8, 3.8);
      }
      syncConsoleReadouts();

      if (driftAlertCooldown <= 0 && lastAlignedPct < 88) {
        audio.playSfx('drift', { volume: 0.26, minGapMs: 3200 });
        driftAlertCooldown = 4.2;
      }
    }

    // Update drift status pill
    if (resonanceGlow > 0.2) {
      driftPill.className = 'drift-pill locked';
      driftText.textContent = 'ELECTRIC BLUE RESONANCE LOCKED';
    } else if (isDrifting) {
      driftPill.className = 'drift-pill warning';
      driftText.textContent = 'FOCI DRIFTING — RECALIBRATE';
    } else {
      driftPill.className = 'drift-pill';
      driftText.textContent =
        lastAlignedPct >= 86 ? 'ALIGNMENT OPTIMAL — READY TO LAUNCH' : 'CALIBRATE EQUATION OR DRAG FOCI';
    }
  }

  // Advance launched rays / probes
  if (rayActive) {
    rayProgress += dt * 1.35;
    if (!reflectSoundPlayed && rayProgress >= 0.45) {
      reflectSoundPlayed = true;
      audio.playSfx('reflect', { volume: 0.55 });
      for (const r of activeRays) {
        if (r.bouncePoint) {
          spawnSparks(r.bouncePoint, '#7dd3fc', 4, 1.5);
        }
      }
    }
    if (!rayEvaluated && rayProgress >= 1.0) {
      rayEvaluated = true;
      handleConvergenceResult();
    }
  }

  if (resonanceGlow > 0 && screen === 'playing' && !rayActive) {
    resonanceGlow = Math.max(0, resonanceGlow - dt * 0.6);
  }
}

function renderFrame(): void {
  const level = screen === 'title' ? titleDemoLevel : LEVELS[levelIndex];
  const activeParams = screen === 'title' ? titleDemoParams : params;
  const isDrifting =
    screen === 'playing' &&
    !dragHandle &&
    !rayActive &&
    levelElapsed >= level.driftDelay;

  renderBlueprintScene(ctx, vp, {
    time: simTime,
    params: activeParams,
    level,
    rays: activeRays,
    rayProgress,
    rayActive,
    resonanceGlow,
    drifting: isDrifting,
    dragHandle,
    hoverHandle,
    particles,
    rings,
    bgImage,
  });
}

// Main requestAnimationFrame loop
let lastFrameMs = performance.now();
function loop(nowMs: number): void {
  const dt = Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  stepSimulation(dt);
  renderFrame();
  requestAnimationFrame(loop);
}

// Device-aware control hint copy
if (window.matchMedia('(pointer: coarse)').matches) {
  controlsFootnote.textContent = 'Drag Foci Handles · Tune Sliders · Tap Launch';
}

// Expose window.game handle for deterministic testing & debugging
const gameHandle: GameHandle = {
  get state(): GameStateSnapshot {
    const level = LEVELS[levelIndex];
    return {
      screen,
      score,
      bestScore,
      lives: 3,
      levelIndex,
      levelId: level.id,
      conicKind: params.kind,
      alignmentPct: lastAlignedPct,
      attempts,
      firstTryCount,
      drifting: screen === 'playing' && !dragHandle && !rayActive && levelElapsed >= level.driftDelay,
      resonanceActive: resonanceGlow > 0.2,
      player: {
        x: params.h,
        y: params.k,
        h: params.h,
        k: params.k,
        a: params.a,
        b: params.b,
        p: params.p,
        angle: params.angle,
      },
    };
  },
  sim(seconds: number): void {
    const steps = Math.max(1, Math.round(seconds * 60));
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      stepSimulation(dt);
    }
    renderFrame();
  },
  pause(): void {
    paused = true;
  },
  resume(): void {
    paused = false;
  },
  launch(): void {
    launchTestRays();
  },
  selectLevel(index: number): void {
    document.body.classList.remove('title-active');
    titleOverlay.classList.add('hidden');
    screen = 'playing';
    resizeCanvas();
    loadLevel(index);
  },
  setParams(partial: Partial<ConicParams>): void {
    params = { ...params, ...partial };
    syncConsoleReadouts();
  },
  snapToSolution(): void {
    params = structuredClone(LEVELS[levelIndex].solutionParams);
    syncConsoleReadouts();
  },
};

window.game = gameHandle;

// Hydrate persistent save data & boot
async function boot(): Promise<void> {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  try {
    await document.fonts.ready;
  } catch {
    // Ignore font readiness errors
  }

  try {
    const savedHigh = await loadState<number>('high_score', 0);
    const savedSlot = await loadState<PersistedData>('save_slot_1', DEFAULT_SAVE);
    bestScore = Math.max(
      Number.isFinite(savedHigh) ? savedHigh : 0,
      Number.isFinite(savedSlot?.bestScore) ? savedSlot.bestScore : 0,
    );
    if (Array.isArray(savedSlot?.completedLevels)) {
      completedLevels = new Set(savedSlot.completedLevels.filter((n) => Number.isFinite(n)));
    }
  } catch {
    // Use defaults
  }

  registerAutoSave(
    () => ({
      high_score: Math.max(bestScore, score),
      save_slot_1: {
        bestScore: Math.max(bestScore, score),
        completedLevels: Array.from(completedLevels),
      },
    }),
    { intervalMs: 12000 },
  );

  btnMute.textContent = audio.isMuted() ? 'SFX OFF' : 'SFX ON';
  loadLevel(0);
  // Keep title screen active on boot
  screen = 'title';
  titleOverlay.classList.remove('hidden');

  requestAnimationFrame(loop);
}

boot();
