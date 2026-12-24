import { ConsoleAudio } from './audio';
import {
  RAD_TO_DEG,
  classifyCurve,
  formatEquation,
  normalizeAngleDeg,
} from './polarMath';
import { RadarRenderer } from './radarRenderer';
import { PolarSimulation } from './simulation';
import type { CurveParams, PointerTelemetry, UpgradeKey } from './types';

function mustEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing DOM element: #${id}`);
  return el as T;
}

const canvas = mustEl<HTMLCanvasElement>('radar-canvas');
const radarStage = mustEl<HTMLElement>('radar-stage');
const radarHint = mustEl<HTMLElement>('radar-hint');

const hudSector = mustEl<HTMLElement>('hud-sector');
const hudScore = mustEl<HTMLElement>('hud-score');
const hudData = mustEl<HTMLElement>('hud-data');
const hudStability = mustEl<HTMLElement>('hud-stability');
const stabilityFill = mustEl<HTMLElement>('stability-fill');

const curveClassEl = mustEl<HTMLElement>('curve-class');
const signalStatusEl = mustEl<HTMLElement>('signal-status');
const equationReadoutEl = mustEl<HTMLElement>('equation-readout');

const btnCardioid = mustEl<HTMLButtonElement>('mode-cardioid');
const btnRose = mustEl<HTMLButtonElement>('mode-rose');
const btnMute = mustEl<HTMLButtonElement>('btn-mute');
const btnPause = mustEl<HTMLButtonElement>('btn-pause');

const labelA = mustEl<HTMLElement>('label-a');
const valA = mustEl<HTMLElement>('val-a');
const sliderA = mustEl<HTMLInputElement>('slider-a');

const labelBN = mustEl<HTMLElement>('label-bn');
const valBN = mustEl<HTMLElement>('val-bn');
const sliderBN = mustEl<HTMLInputElement>('slider-bn');

const valTheta = mustEl<HTMLElement>('val-theta');
const sliderTheta = mustEl<HTMLInputElement>('slider-theta');

const upgradeGrid = mustEl<HTMLElement>('upgrade-grid');

const overlayTitle = mustEl<HTMLElement>('overlay-title');
const overlayPause = mustEl<HTMLElement>('overlay-pause');
const overlayGameOver = mustEl<HTMLElement>('overlay-gameover');

const btnStart = mustEl<HTMLButtonElement>('btn-start');
const btnResume = mustEl<HTMLButtonElement>('btn-resume');
const btnRestartPause = mustEl<HTMLButtonElement>('btn-restart-pause');
const btnRetry = mustEl<HTMLButtonElement>('btn-retry');

const goScore = mustEl<HTMLElement>('go-score');
const goBest = mustEl<HTMLElement>('go-best');
const goSector = mustEl<HTMLElement>('go-sector');

const audio = new ConsoleAudio();
const renderer = new RadarRenderer(canvas);
const sim = new PolarSimulation(audio, () => syncAllUI());

const pointer: PointerTelemetry = {
  active: false,
  r: 0,
  thetaDeg: 0,
  x: 0,
  y: 0,
};

let draggingRadar = false;
const pressedKeys = new Set<string>();
let prevGamepadToggle = false;
let lastUiUpgradeHash = '';

// Adapt hint text for touch devices
if (window.matchMedia?.('(pointer: coarse)').matches) {
  radarHint.textContent = 'DRAG RADAR TO AIM θ₀ · USE SLIDERS TO SCULPT';
}

function updateMuteButton(): void {
  btnMute.textContent = audio.isMuted() ? 'SFX OFF' : 'SFX ON';
}

function syncSlidersFromSim(): void {
  const c = sim.curve;
  const maxA = sim.getMaxSliderA();
  const minA = c.mode === 'rose' ? 1.0 : 0.4;

  sliderA.min = minA.toFixed(1);
  sliderA.max = maxA.toFixed(1);
  sliderA.step = '0.1';
  sliderA.value = c.a.toFixed(1);
  labelA.textContent = c.mode === 'cardioid' ? 'Base Radius (a)' : 'Petal Amplitude (a)';
  valA.textContent = c.a.toFixed(1);

  if (c.mode === 'cardioid') {
    sliderBN.min = '0';
    sliderBN.max = sim.getMaxSliderB().toFixed(1);
    sliderBN.step = '0.1';
    sliderBN.value = c.b.toFixed(1);
    labelBN.textContent = 'Cosine Lobe (b)';
    valBN.textContent = c.b.toFixed(1);
  } else {
    sliderBN.min = '2';
    sliderBN.max = String(sim.getMaxRoseN());
    sliderBN.step = '1';
    sliderBN.value = String(c.n);
    labelBN.textContent = 'Petal Freq (n)';
    valBN.textContent = String(c.n);
  }

  const deg = Math.round(normalizeAngleDeg(c.theta0Deg));
  sliderTheta.value = String(deg);
  valTheta.textContent = `${deg}°`;

  btnCardioid.classList.toggle('active', c.mode === 'cardioid');
  btnRose.classList.toggle('active', c.mode === 'rose');

  equationReadoutEl.textContent = formatEquation(c);
  curveClassEl.textContent = classifyCurve(c);
}

function renderUpgradeButtons(): void {
  const list = sim.getUpgradeList();
  const hash = list.map((u) => `${u.key}:${u.level}:${u.cost}:${u.canAfford}:${u.isMax}`).join('|');
  if (hash === lastUiUpgradeHash) return;
  lastUiUpgradeHash = hash;

  upgradeGrid.innerHTML = '';
  for (const item of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `upgrade-btn${item.canAfford ? ' affordable' : ''}`;
    btn.disabled = !item.canAfford || item.isMax || sim.screen !== 'playing';
    btn.dataset.upgrade = item.key;

    const lvTag = item.key === 'repair'
      ? (item.isMax ? 'FULL' : `${item.cost}D`)
      : (item.isMax ? 'MAX' : `${item.cost}D`);

    const subLabel = item.key === 'repair'
      ? item.label
      : `${item.label} L${item.level}`;

    btn.innerHTML = `
      <div class="upg-top">
        <span>${subLabel}</span>
        <span class="upg-cost">${lvTag}</span>
      </div>
      <div class="upg-desc">${item.desc}</div>
    `;
    btn.addEventListener('click', () => {
      audio.unlockAndStartBgm();
      sim.buyUpgrade(item.key as UpgradeKey);
    });
    upgradeGrid.appendChild(btn);
  }
}

function syncDynamicHud(): void {
  const snap = sim.getSnapshot();
  hudSector.textContent = `SEC ${snap.sector} · ${snap.sectorLocked}/${snap.sectorQuota}`;
  hudScore.textContent = String(snap.score);
  hudData.textContent = String(snap.data);
  hudStability.textContent = `${snap.stability}%`;
  stabilityFill.style.width = `${snap.stability}%`;
  stabilityFill.classList.toggle('warn', snap.stability <= 35 || snap.overlappingSqualls > 0);

  if (snap.overlappingSqualls > 0) {
    signalStatusEl.textContent = 'NOISE OVERLAP!';
    signalStatusEl.className = 'danger';
  } else if (snap.activeLocks > 0) {
    signalStatusEl.textContent = snap.activeLocks >= 2 ? `MULTI-LOCK ×${snap.activeLocks}` : 'LOCKING TARGET';
    signalStatusEl.className = 'locked';
  } else {
    signalStatusEl.textContent = 'SCANNING';
    signalStatusEl.className = '';
  }

  renderUpgradeButtons();
}

function syncOverlays(): void {
  document.body.classList.toggle('screen-title', sim.screen === 'title');
  overlayTitle.classList.toggle('hidden', sim.screen !== 'title');
  overlayPause.classList.toggle('hidden', sim.screen !== 'paused');
  overlayGameOver.classList.toggle('hidden', sim.screen !== 'gameover');

  if (sim.screen === 'gameover') {
    const snap = sim.getSnapshot();
    goScore.textContent = String(snap.score);
    goBest.textContent = String(snap.highScore);
    goSector.textContent = String(snap.sector);
  }
}

function syncAllUI(): void {
  syncSlidersFromSim();
  syncDynamicHud();
  syncOverlays();
  updateMuteButton();
}

// Resize handler
function handleResize(): void {
  const rect = radarStage.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    renderer.resize(rect.width, rect.height);
  }
}

window.addEventListener('resize', handleResize);
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => handleResize());
  ro.observe(radarStage);
}

// Button & Slider Listeners
function launchConsole(): void {
  audio.unlockAndStartBgm();
  sim.startGame();
  syncAllUI();
}

btnStart.addEventListener('click', launchConsole);
btnRetry.addEventListener('click', launchConsole);
btnResume.addEventListener('click', () => {
  audio.unlockAndStartBgm();
  sim.resume();
});
btnRestartPause.addEventListener('click', launchConsole);

btnMute.addEventListener('click', () => {
  audio.toggleMute();
  updateMuteButton();
});

btnPause.addEventListener('click', () => {
  if (sim.screen === 'playing') sim.pause();
  else if (sim.screen === 'paused') sim.resume();
});

btnCardioid.addEventListener('click', () => {
  audio.unlockAndStartBgm();
  sim.setCurveMode('cardioid');
});

btnRose.addEventListener('click', () => {
  audio.unlockAndStartBgm();
  sim.setCurveMode('rose');
});

sliderA.addEventListener('input', () => {
  audio.unlockAndStartBgm();
  sim.setCurveParams({ a: parseFloat(sliderA.value) }, true);
});

sliderBN.addEventListener('input', () => {
  audio.unlockAndStartBgm();
  if (sim.curve.mode === 'cardioid') {
    sim.setCurveParams({ b: parseFloat(sliderBN.value) }, true);
  } else {
    sim.setCurveParams({ n: parseInt(sliderBN.value, 10) }, false);
  }
});

sliderTheta.addEventListener('input', () => {
  audio.unlockAndStartBgm();
  sim.setCurveParams({ theta0Deg: parseFloat(sliderTheta.value) }, true);
});

// Direct Radar Pointer Interaction (Hover Telemetry + Drag-to-Aim theta0)
function updatePointerFromEvent(e: PointerEvent): void {
  const p = renderer.screenToPolar(e.clientX, e.clientY);
  pointer.active = p.inside;
  pointer.r = p.r;
  pointer.thetaDeg = normalizeAngleDeg(p.thetaRad * RAD_TO_DEG);
  pointer.x = p.x;
  pointer.y = p.y;

  if (draggingRadar && sim.screen === 'playing') {
    sim.setCurveParams({ theta0Deg: pointer.thetaDeg }, true);
  }
}

canvas.addEventListener('pointerdown', (e) => {
  audio.unlockAndStartBgm();
  if (sim.screen !== 'playing') return;
  draggingRadar = true;
  canvas.setPointerCapture(e.pointerId);
  updatePointerFromEvent(e);
});

canvas.addEventListener('pointermove', (e) => {
  updatePointerFromEvent(e);
});

canvas.addEventListener('pointerup', (e) => {
  draggingRadar = false;
  if (canvas.hasPointerCapture(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }
});

canvas.addEventListener('pointerleave', () => {
  if (!draggingRadar) pointer.active = false;
});

// Keyboard Controls
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (sim.screen === 'title' && (code === 'Enter' || code === 'Space')) {
    e.preventDefault();
    launchConsole();
    return;
  }
  if (sim.screen === 'gameover' && (code === 'Enter' || code === 'Space')) {
    e.preventDefault();
    launchConsole();
    return;
  }
  if (code === 'KeyM') {
    audio.toggleMute();
    updateMuteButton();
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    if (sim.screen === 'playing') sim.pause();
    else if (sim.screen === 'paused') sim.resume();
    return;
  }
  if (sim.screen === 'playing' && (code === 'Tab' || code === 'KeyC')) {
    e.preventDefault();
    sim.setCurveMode(sim.curve.mode === 'cardioid' ? 'rose' : 'cardioid');
    return;
  }
  if (sim.screen === 'playing' && sim.curve.mode === 'rose') {
    if (code === 'KeyQ') {
      sim.setCurveParams({ n: sim.curve.n - 1 });
      return;
    }
    if (code === 'KeyE') {
      sim.setCurveParams({ n: sim.curve.n + 1 });
      return;
    }
  }
  pressedKeys.add(code);
});

window.addEventListener('keyup', (e) => {
  pressedKeys.delete(e.code);
});

function applyContinuousInput(dt: number): void {
  if (sim.screen !== 'playing') return;

  let dTheta = 0;
  let dA = 0;
  let dB = 0;

  if (pressedKeys.has('ArrowLeft') || pressedKeys.has('KeyA')) dTheta += 115 * dt;
  if (pressedKeys.has('ArrowRight') || pressedKeys.has('KeyD')) dTheta -= 115 * dt;
  if (pressedKeys.has('ArrowUp') || pressedKeys.has('KeyW')) dA += 1.4 * dt;
  if (pressedKeys.has('ArrowDown') || pressedKeys.has('KeyS')) dA -= 1.4 * dt;
  if (sim.curve.mode === 'cardioid') {
    if (pressedKeys.has('KeyE')) dB += 1.4 * dt;
    if (pressedKeys.has('KeyQ')) dB -= 1.4 * dt;
  }

  // Hardware Gamepad support
  const pads = navigator.getGamepads?.();
  if (pads) {
    for (const pad of pads) {
      if (!pad) continue;
      const lx = Math.abs(pad.axes[0] || 0) > 0.2 ? pad.axes[0] : 0;
      const ly = Math.abs(pad.axes[1] || 0) > 0.2 ? pad.axes[1] : 0;
      const rx = Math.abs(pad.axes[2] || 0) > 0.2 ? pad.axes[2] : 0;
      dTheta -= lx * 140 * dt;
      dA -= ly * 1.5 * dt;
      if (sim.curve.mode === 'cardioid') dB += rx * 1.5 * dt;

      const togglePressed = Boolean(pad.buttons[0]?.pressed || pad.buttons[2]?.pressed);
      if (togglePressed && !prevGamepadToggle) {
        sim.setCurveMode(sim.curve.mode === 'cardioid' ? 'rose' : 'cardioid');
      }
      prevGamepadToggle = togglePressed;
      break;
    }
  }

  if (dTheta !== 0 || dA !== 0 || dB !== 0) {
    sim.setCurveParams(
      {
        theta0Deg: sim.curve.theta0Deg + dTheta,
        a: sim.curve.a + dA,
        b: sim.curve.b + dB,
      },
      true,
    );
  }
}

// Register deterministic window.game handle for playtesting & telemetry
window.game = {
  get state() {
    return sim.getSnapshot();
  },
  sim(seconds: number) {
    const steps = Math.max(1, Math.round(seconds * 60));
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      sim.step(dt);
    }
    syncDynamicHud();
    syncSlidersFromSim();
    renderer.render(sim, pointer);
  },
  pause() {
    sim.pause();
  },
  resume() {
    sim.resume();
  },
  startGame() {
    launchConsole();
  },
  setCurveParams(partial: Partial<CurveParams>) {
    sim.setCurveParams(partial, true);
    renderer.render(sim, pointer);
  },
};

// Main rAF loop
let lastFrameMs = performance.now();
function loop(nowMs: number): void {
  const dt = Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;

  applyContinuousInput(dt);
  sim.step(dt);
  syncDynamicHud();
  if (sim.screen === 'title') {
    syncSlidersFromSim();
  }
  renderer.render(sim, pointer);
  requestAnimationFrame(loop);
}

// Boot sequence
async function boot(): Promise<void> {
  handleResize();
  syncAllUI();
  await Promise.allSettled([
    document.fonts?.ready ?? Promise.resolve(),
    audio.preload(),
    sim.loadRecords(),
  ]);
  handleResize();
  syncAllUI();
  renderer.render(sim, pointer);
  lastFrameMs = performance.now();
  requestAnimationFrame(loop);
}

void boot();
