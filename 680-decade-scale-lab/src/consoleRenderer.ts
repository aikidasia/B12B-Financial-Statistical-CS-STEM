import { DOMAIN_META, RATIO_ANCHORS, formatReadableMultiplier } from './challenges';
import { Challenge, FloatingPopup, GameMode, SensorDomain, SparkParticle } from './types';
import { drawSensorVisualizer } from './visualizers';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ConsoleLayout {
  w: number;
  h: number;
  compact: boolean;
  hudBar: Rect;
  muteBtn: Rect;
  promptBay: Rect;
  telemetryBay: Rect;
  visualizerRect: Rect;
  sliderBay: Rect;
  trackX0: number;
  trackX1: number;
  trackY: number;
  actionBar: Rect;
  lockBtn: Rect;
  stabilizeBtn: Rect;
}

export interface RenderAssets {
  bg: HTMLImageElement | null;
  sensors: Record<SensorDomain, HTMLImageElement | null>;
}

export interface RenderSnapshot {
  time: number;
  screen: 'title' | 'playing' | 'gameover';
  mode: GameMode;
  score: number;
  lives: number;
  combo: number;
  multiplier: number;
  readingIndex: number;
  totalReadings: number;
  challenge: Challenge;
  sliderValue: number;
  displaySliderValue: number;
  isDragging: boolean;
  drifting: boolean;
  driftProgress: number; // 0..1 warning intensity
  surgeActive: boolean;
  surgeIntensity: number; // 0..1
  surgeTimeLeft: number;
  feedbackTimer: number;
  feedbackCorrect: boolean;
  feedbackText: string;
  feedbackExplain: string;
  muted: boolean;
  isCoarsePointer: boolean;
  popups: FloatingPopup[];
  sparks: SparkParticle[];
  shakeOffset: { x: number; y: number };
}

export function computeLayout(w: number, h: number): ConsoleLayout {
  const compact = h < 500 || w < 760;
  const padX = Math.max(14, Math.min(36, w * 0.032));
  const topPad = compact ? 8 : 14;
  const hudH = compact ? 44 : 52;

  // Keep top-left clear of host Play menu on phones/embed
  const hudLeft = Math.max(padX, 62);
  const hudBar: Rect = {
    x: hudLeft,
    y: topPad,
    w: w - hudLeft - padX,
    h: hudH,
  };

  const muteSize = 44;
  const muteBtn: Rect = {
    x: hudBar.x + hudBar.w - muteSize,
    y: hudBar.y + (hudH - muteSize) / 2,
    w: muteSize,
    h: muteSize,
  };

  const deckTop = hudBar.y + hudH + (compact ? 8 : 14);
  const bottomPad = compact ? 10 : 18;
  const actionH = compact ? 48 : 56;
  const gap = compact ? 8 : 14;

  const availH = Math.max(180, h - deckTop - bottomPad - actionH - gap * 2);
  const upperH = Math.floor(availH * (compact ? 0.45 : 0.46));
  const sliderH = availH - upperH;

  const deckW = Math.min(1160, w - padX * 2);
  const deckX = (w - deckW) / 2;

  const promptW = Math.floor(deckW * 0.56);
  const telemetryW = deckW - promptW - gap;

  const promptBay: Rect = {
    x: deckX,
    y: deckTop,
    w: promptW,
    h: upperH,
  };

  const telemetryBay: Rect = {
    x: deckX + promptW + gap,
    y: deckTop,
    w: telemetryW,
    h: upperH,
  };

  const visPad = compact ? 8 : 12;
  const visTopOffset = compact ? 46 : 62;
  const visualizerRect: Rect = {
    x: telemetryBay.x + visPad,
    y: telemetryBay.y + visTopOffset,
    w: Math.max(60, telemetryBay.w - visPad * 2),
    h: Math.max(36, telemetryBay.h - visTopOffset - visPad),
  };

  const sliderBay: Rect = {
    x: deckX,
    y: deckTop + upperH + gap,
    w: deckW,
    h: sliderH,
  };

  const trackMargin = compact ? 30 : 48;
  const trackX0 = sliderBay.x + trackMargin;
  const trackX1 = sliderBay.x + sliderBay.w - trackMargin;
  const trackY = sliderBay.y + sliderBay.h * (compact ? 0.54 : 0.52);

  const actionBar: Rect = {
    x: deckX,
    y: sliderBay.y + sliderBay.h + gap,
    w: deckW,
    h: actionH,
  };

  const btnW = compact ? 170 : 210;
  const btnH = Math.max(44, actionH - 2);
  const lockBtn: Rect = {
    x: deckX + deckW - btnW,
    y: actionBar.y + (actionH - btnH) / 2,
    w: btnW,
    h: btnH,
  };

  const stabW = compact ? 168 : 200;
  const stabilizeBtn: Rect = {
    x: lockBtn.x - stabW - 12,
    y: lockBtn.y,
    w: stabW,
    h: btnH,
  };

  return {
    w,
    h,
    compact,
    hudBar,
    muteBtn,
    promptBay,
    telemetryBay,
    visualizerRect,
    sliderBay,
    trackX0,
    trackX1,
    trackY,
    actionBar,
    lockBtn,
    stabilizeBtn,
  };
}

export function pointInRect(px: number, py: number, r: Rect): boolean {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function scrambleFormula(formula: string, time: number, intensity: number): string {
  if (intensity <= 0.1) return formula;
  const glitchChars = '#@%&*?!^~01';
  const seedBase = Math.floor(time * 18);
  let out = '';
  for (let i = 0; i < formula.length; i++) {
    const ch = formula[i];
    if (ch === ' ') {
      out += ' ';
      continue;
    }
    const h = Math.sin(seedBase * 12.9898 + i * 78.233) * 43758.5453;
    const frac = h - Math.floor(h);
    if (frac < intensity * 0.55) {
      out += glitchChars[Math.floor(frac * 97) % glitchChars.length];
    } else {
      out += ch;
    }
  }
  return out;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(' ');
  let line = '';
  let linesDrawn = 0;
  let curY = y;

  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      linesDrawn++;
      curY += lineHeight;
      line = words[i];
      if (linesDrawn >= maxLines - 1) {
        // Put remaining words on the last line
        const rest = words.slice(i).join(' ');
        ctx.fillText(rest, x, curY, maxWidth);
        return curY + lineHeight;
      }
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY, maxWidth);
    curY += lineHeight;
  }
  return curY;
}

export function renderConsole(
  ctx: CanvasRenderingContext2D,
  layout: ConsoleLayout,
  assets: RenderAssets,
  snap: RenderSnapshot
): void {
  const { w, h, compact } = layout;
  const meta = DOMAIN_META[snap.challenge.domain];
  const accent = meta.accent;

  ctx.save();
  ctx.translate(snap.shakeOffset.x, snap.shakeOffset.y);

  // 1. Background brushed-metal console image (cover fit)
  ctx.fillStyle = '#0D1117';
  ctx.fillRect(-16, -16, w + 32, h + 32);

  if (assets.bg && assets.bg.complete && assets.bg.naturalWidth > 0) {
    const img = assets.bg;
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.globalAlpha = 0.72;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ctx.globalAlpha = 1;
  }

  // Darkening vignette over background so HUD & sliders pop with high contrast
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.15, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  vig.addColorStop(0, 'rgba(13, 17, 23, 0.38)');
  vig.addColorStop(1, 'rgba(7, 10, 15, 0.78)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 2. Top HUD Bar
  drawHudBar(ctx, layout, snap, accent);

  // 3. Upper Left: Mission & Formula Bay
  drawPromptBay(ctx, layout, snap, accent, meta.name, meta.shortName);

  // 4. Upper Right: Sensor Telemetry & Visualizer Bay
  drawTelemetryBay(ctx, layout, assets, snap, accent, meta);

  // 5. Middle: Illuminated Decade-Step Slider Bay
  drawSliderBay(ctx, layout, snap, accent, meta);

  // 6. Bottom: Action Bar (LOCK IN, STABILIZE, Feedback Banner)
  drawActionBar(ctx, layout, snap, accent, compact);

  // 7. Sparks & Floating Popups
  drawParticlesAndPopups(ctx, snap);

  // 8. Screen-edge pulse on Power Surge
  if (snap.surgeIntensity > 0.02) {
    const pulse = 0.5 + 0.5 * Math.sin(snap.time * 18);
    const edgeAlpha = snap.surgeIntensity * (0.28 + 0.2 * pulse);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 64, 129, ${edgeAlpha})`;
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.restore();
  }

  ctx.restore();
}

function drawPanelBox(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  borderColor: string,
  fillTop = 'rgba(22, 27, 34, 0.90)',
  fillBot = 'rgba(13, 17, 23, 0.94)'
): void {
  const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  g.addColorStop(0, fillTop);
  g.addColorStop(1, fillBot);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 10);
  ctx.fill();

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.25;
  ctx.stroke();
}

function drawHudBar(
  ctx: CanvasRenderingContext2D,
  layout: ConsoleLayout,
  snap: RenderSnapshot,
  accent: string
): void {
  const { hudBar, muteBtn, compact } = layout;
  drawPanelBox(ctx, hudBar, 'rgba(255, 255, 255, 0.12)', 'rgba(22, 27, 34, 0.88)', 'rgba(13, 17, 23, 0.92)');

  const cy = hudBar.y + hudBar.h / 2;
  const pad = compact ? 10 : 16;

  // Left: Reading Progress / Endless Shields
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `700 ${compact ? 13 : 15}px "Space Mono", monospace`;
  ctx.fillStyle = '#E6EDF3';

  const progressText =
    snap.mode === 'shift'
      ? `READING ${Math.min(snap.readingIndex + 1, snap.totalReadings)}/${snap.totalReadings}`
      : `ENDLESS #${snap.readingIndex + 1}`;
  ctx.fillText(progressText, hudBar.x + pad, cy);

  // Endless mode shield pips
  if (snap.mode === 'endless') {
    const startX = hudBar.x + pad + ctx.measureText(progressText).width + 12;
    for (let i = 0; i < 3; i++) {
      const alive = i < snap.lives;
      ctx.fillStyle = alive ? '#00E676' : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(startX + i * 16, cy - 6, 11, 12, 3);
      ctx.fill();
    }
  }

  // Center-right: Combo Multiplier Pill
  const comboColor = snap.multiplier >= 4 ? '#FFB300' : snap.multiplier >= 2 ? '#00E676' : '#8B9BB0';
  const comboLabel = `COMBO ${snap.multiplier}×`;
  ctx.font = `700 ${compact ? 12 : 14}px "Space Mono", monospace`;
  const comboW = ctx.measureText(comboLabel).width + 20;
  const scoreText = `${snap.score.toLocaleString()} DP`;
  ctx.font = `700 ${compact ? 15 : 18}px "Space Mono", monospace`;
  const scoreW = ctx.measureText(scoreText).width;

  const scoreX = muteBtn.x - 14 - scoreW;
  const comboX = scoreX - 16 - comboW;

  // Only draw combo pill if enough horizontal room
  if (comboX > hudBar.x + 150) {
    ctx.fillStyle = snap.multiplier > 1 ? 'rgba(0, 230, 118, 0.14)' : 'rgba(255, 255, 255, 0.05)';
    ctx.strokeStyle = comboColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(comboX, cy - 13, comboW, 26, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = comboColor;
    ctx.textAlign = 'center';
    ctx.font = `700 ${compact ? 12 : 13}px "Space Mono", monospace`;
    ctx.fillText(comboLabel, comboX + comboW / 2, cy);
  }

  // Score readout
  ctx.textAlign = 'left';
  ctx.font = `700 ${compact ? 15 : 18}px "Space Mono", monospace`;
  ctx.fillStyle = accent;
  ctx.fillText(scoreText, scoreX, cy);

  // Mute button
  ctx.fillStyle = snap.muted ? 'rgba(255, 82, 82, 0.16)' : 'rgba(255, 255, 255, 0.06)';
  ctx.strokeStyle = snap.muted ? 'rgba(255, 82, 82, 0.55)' : 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(muteBtn.x + 4, muteBtn.y + 4, muteBtn.w - 8, muteBtn.h - 8, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = snap.muted ? '#FF8A80' : '#E6EDF3';
  ctx.font = '700 13px "Space Mono", monospace';
  ctx.fillText(snap.muted ? 'MUTE' : 'SFX', muteBtn.x + muteBtn.w / 2, cy);
  ctx.restore();
}

function drawPromptBay(
  ctx: CanvasRenderingContext2D,
  layout: ConsoleLayout,
  snap: RenderSnapshot,
  accent: string,
  domainName: string,
  unit: string
): void {
  const { promptBay, compact } = layout;
  const surgeBorder = snap.surgeActive ? 'rgba(255, 64, 129, 0.85)' : 'rgba(255, 255, 255, 0.14)';
  drawPanelBox(ctx, promptBay, surgeBorder);

  const pad = compact ? 10 : 16;
  const x0 = promptBay.x + pad;
  let y = promptBay.y + pad;

  ctx.save();
  ctx.textBaseline = 'middle';

  // Domain Badge
  const domText = `${domainName} • ${unit}`;
  ctx.font = `700 ${compact ? 11 : 12}px "Space Mono", monospace`;
  const domW = ctx.measureText(domText).width + 16;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x0, y, domW, 22, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.fillText(domText, x0 + domW / 2, y + 11);

  // Skill Type Badge
  const badgeText = snap.challenge.badge;
  const badgeW = ctx.measureText(badgeText).width + 16;
  const bx = x0 + domW + 8;
  ctx.fillStyle = 'rgba(255, 179, 0, 0.12)';
  ctx.strokeStyle = 'rgba(255, 179, 0, 0.5)';
  ctx.beginPath();
  ctx.roundRect(bx, y, badgeW, 22, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD57A';
  ctx.fillText(badgeText, bx + badgeW / 2, y + 11);

  // Surge Alert Tag on top right of prompt bay
  if (snap.surgeActive) {
    const sText = '⚡ SURGE';
    const sw = ctx.measureText(sText).width + 14;
    const sx = promptBay.x + promptBay.w - pad - sw;
    ctx.fillStyle = 'rgba(255, 64, 129, 0.25)';
    ctx.strokeStyle = '#FF4081';
    ctx.beginPath();
    ctx.roundRect(sx, y, sw, 22, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF80AB';
    ctx.fillText(sText, sx + sw / 2, y + 11);
  }

  y += compact ? 30 : 36;

  // Prompt Copy
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `600 ${compact ? 14 : 17}px "Chakra Petch", sans-serif`;
  ctx.fillStyle = '#F0F6FC';
  const lineH = compact ? 18 : 23;
  drawWrappedText(ctx, snap.challenge.prompt, x0, y, promptBay.w - pad * 2, lineH, 3);

  // Formula Readout Plate pinned to bottom of promptBay
  const plateH = compact ? 30 : 38;
  const plateY = promptBay.y + promptBay.h - pad - plateH;
  ctx.fillStyle = snap.surgeActive ? 'rgba(60, 12, 28, 0.85)' : 'rgba(7, 11, 16, 0.9)';
  ctx.strokeStyle = snap.surgeActive ? '#FF4081' : 'rgba(0, 229, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x0, plateY, promptBay.w - pad * 2, plateH, 7);
  ctx.fill();
  ctx.stroke();

  const shownFormula = snap.surgeActive
    ? scrambleFormula(snap.challenge.formula, snap.time, snap.surgeIntensity)
    : snap.challenge.formula;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${compact ? 14 : 17}px "Space Mono", monospace`;
  ctx.fillStyle = snap.surgeActive ? '#FF80AB' : accent;
  ctx.fillText(shownFormula, x0 + (promptBay.w - pad * 2) / 2, plateY + plateH / 2, promptBay.w - pad * 2 - 16);

  ctx.restore();
}

function drawTelemetryBay(
  ctx: CanvasRenderingContext2D,
  layout: ConsoleLayout,
  assets: RenderAssets,
  snap: RenderSnapshot,
  accent: string,
  meta: (typeof DOMAIN_META)[SensorDomain]
): void {
  const { telemetryBay, visualizerRect, compact } = layout;
  drawPanelBox(ctx, telemetryBay, 'rgba(255, 255, 255, 0.14)');

  const pad = compact ? 8 : 12;
  const iconSize = compact ? 34 : 44;
  const iconImg = assets.sensors[snap.challenge.domain];

  if (iconImg && iconImg.complete && iconImg.naturalWidth > 0) {
    ctx.drawImage(iconImg, telemetryBay.x + pad, telemetryBay.y + pad, iconSize, iconSize);
  }

  // Primary & Secondary LED Readouts
  const textX = telemetryBay.x + pad + iconSize + 10;
  const step = Math.round(snap.sliderValue);
  const primaryReadout = snap.challenge.isRatioMode
    ? formatReadableMultiplier(step)
    : meta.formatStep(step);
  const secondaryReadout = snap.challenge.isRatioMode
    ? `RATIO = 10^${step}×`
    : meta.formatIntensity(step);

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${compact ? 18 : 24}px "Space Mono", monospace`;
  ctx.fillStyle = accent;
  ctx.fillText(primaryReadout, textX, telemetryBay.y + pad - 2);

  ctx.font = `400 ${compact ? 11 : 13}px "Space Mono", monospace`;
  ctx.fillStyle = '#9FB1C6';
  ctx.fillText(secondaryReadout, textX, telemetryBay.y + pad + (compact ? 21 : 28));
  ctx.restore();

  // Live Visualizer
  drawSensorVisualizer(
    ctx,
    visualizerRect,
    snap.challenge.domain,
    snap.displaySliderValue,
    snap.challenge.maxStep,
    snap.time,
    snap.surgeIntensity,
    snap.challenge.isRatioMode
  );
}

function drawSliderBay(
  ctx: CanvasRenderingContext2D,
  layout: ConsoleLayout,
  snap: RenderSnapshot,
  accent: string,
  meta: (typeof DOMAIN_META)[SensorDomain]
): void {
  const { sliderBay, trackX0, trackX1, trackY, compact } = layout;
  const borderCol = snap.drifting ? 'rgba(255, 179, 0, 0.72)' : 'rgba(255, 255, 255, 0.14)';
  drawPanelBox(ctx, sliderBay, borderCol);

  const pad = compact ? 10 : 16;
  const minS = snap.challenge.minStep;
  const maxS = snap.challenge.maxStep;
  const span = Math.max(1, maxS - minS);
  const trackW = trackX1 - trackX0;

  ctx.save();
  // Header strip inside slider bay
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `700 ${compact ? 11 : 13}px "Space Mono", monospace`;
  ctx.fillStyle = '#9FB1C6';
  const headerTitle = snap.challenge.isRatioMode
    ? 'COMPRESSED RATIO SLIDER  •  EVERY +1 STEP = 10×'
    : 'DECADE-STEP LOG SLIDER  •  EVERY +1 STEP = 10×';
  ctx.fillText(headerTitle, sliderBay.x + pad, sliderBay.y + (compact ? 15 : 20));

  // Right status indicator: DRIFTING warning or READY
  ctx.textAlign = 'right';
  if (snap.drifting) {
    const pulse = 0.55 + 0.45 * Math.sin(snap.time * 14);
    ctx.fillStyle = `rgba(255, 179, 0, ${pulse})`;
    ctx.fillText('◀ DIAL SLIPPING — LOCK IN!', sliderBay.x + sliderBay.w - pad, sliderBay.y + (compact ? 15 : 20));
  } else if (snap.feedbackTimer > 0) {
    ctx.fillStyle = snap.feedbackCorrect ? '#00E676' : '#FF5252';
    ctx.fillText(
      snap.feedbackCorrect ? '● CALIBRATION LOCKED' : '● MISMATCH DETECTED',
      sliderBay.x + sliderBay.w - pad,
      sliderBay.y + (compact ? 15 : 20)
    );
  } else {
    ctx.fillStyle = '#00E676';
    ctx.fillText('● SENSOR READY', sliderBay.x + sliderBay.w - pad, sliderBay.y + (compact ? 15 : 20));
  }

  // Recessed track groove
  const trackH = compact ? 10 : 12;
  ctx.fillStyle = '#070B10';
  ctx.beginPath();
  ctx.roundRect(trackX0, trackY - trackH / 2, trackW, trackH, trackH / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Illuminated fill bar up to current displaySliderValue
  const normVal = Math.max(0, Math.min(1, (snap.displaySliderValue - minS) / span));
  const thumbX = trackX0 + normVal * trackW;

  if (normVal > 0.001) {
    const fillGrad = ctx.createLinearGradient(trackX0, trackY, thumbX, trackY);
    fillGrad.addColorStop(0, meta.accentDim);
    fillGrad.addColorStop(1, snap.drifting ? '#FFB300' : accent);
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.roundRect(trackX0, trackY - trackH / 2, Math.max(trackH, thumbX - trackX0), trackH, trackH / 2);
    ctx.fill();
  }

  // Decade-step ticks & labels
  const currentInt = Math.round(snap.sliderValue);
  for (let s = minS; s <= maxS; s++) {
    const t = (s - minS) / span;
    const tx = trackX0 + t * trackW;
    const isSelected = s === currentInt;
    const isTargetReveal = snap.feedbackTimer > 0 && !snap.feedbackCorrect && s === snap.challenge.targetStep;

    // Glowing LED tick dot
    ctx.beginPath();
    ctx.arc(tx, trackY, isSelected ? 5.5 : isTargetReveal ? 6 : 3.2, 0, Math.PI * 2);
    if (isTargetReveal) {
      ctx.fillStyle = '#00E676';
    } else if (s <= currentInt) {
      ctx.fillStyle = snap.drifting ? '#FFB300' : accent;
    } else {
      ctx.fillStyle = 'rgba(159, 177, 198, 0.35)';
    }
    ctx.fill();

    // Top step number label (decade exponent or native step)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.font = `${isSelected ? '700' : '400'} ${compact ? 11 : 12}px "Space Mono", monospace`;
    ctx.fillStyle = isTargetReveal ? '#00E676' : isSelected ? '#FFFFFF' : '#8B9BB0';

    const topLabel = snap.challenge.isRatioMode
      ? `10^${s}`
      : snap.challenge.domain === 'acoustics'
        ? `${s * 10}`
        : `${s}`;
    ctx.fillText(topLabel, tx, trackY - (compact ? 22 : 27));
  }

  // Real-world anchor markers below the track
  const anchors = snap.challenge.isRatioMode ? RATIO_ANCHORS : meta.anchors;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'center';
  ctx.font = `400 ${compact ? 10 : 11}px "Space Mono", monospace`;
  for (const anc of anchors) {
    if (anc.step < minS || anc.step > maxS) continue;
    const tx = trackX0 + ((anc.step - minS) / span) * trackW;
    const active = Math.round(snap.sliderValue) === anc.step;
    ctx.fillStyle = active ? accent : 'rgba(159, 177, 198, 0.72)';
    ctx.fillText(anc.label, tx, trackY + (compact ? 23 : 28));
  }

  // Tactile illuminated slider thumb
  const thumbW = compact ? 26 : 30;
  const thumbH = compact ? 36 : 42;
  ctx.save();
  ctx.shadowColor = snap.drifting ? '#FFB300' : accent;
  ctx.shadowBlur = snap.isDragging ? 20 : 12;

  const tGrad = ctx.createLinearGradient(thumbX, trackY - thumbH / 2, thumbX, trackY + thumbH / 2);
  tGrad.addColorStop(0, '#2B3542');
  tGrad.addColorStop(0.5, '#1B222C');
  tGrad.addColorStop(1, '#10151C');
  ctx.fillStyle = tGrad;
  ctx.strokeStyle = snap.drifting ? '#FFB300' : accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(thumbX - thumbW / 2, trackY - thumbH / 2, thumbW, thumbH, 7);
  ctx.fill();
  ctx.stroke();

  // Center glowing grip bar on thumb
  ctx.shadowBlur = 0;
  ctx.fillStyle = snap.drifting ? '#FFB300' : accent;
  ctx.fillRect(thumbX - 2, trackY - thumbH * 0.28, 4, thumbH * 0.56);
  ctx.restore();

  ctx.restore();
}

function drawActionBar(
  ctx: CanvasRenderingContext2D,
  layout: ConsoleLayout,
  snap: RenderSnapshot,
  accent: string,
  compact: boolean
): void {
  const { actionBar, lockBtn, stabilizeBtn } = layout;

  // Left area: Feedback Banner OR Control Hint
  const leftRightEdge = snap.surgeActive ? stabilizeBtn.x - 12 : lockBtn.x - 12;
  const infoW = Math.max(120, leftRightEdge - actionBar.x);
  const infoRect: Rect = {
    x: actionBar.x,
    y: actionBar.y,
    w: infoW,
    h: actionBar.h,
  };

  if (snap.feedbackTimer > 0) {
    const col = snap.feedbackCorrect ? '#00E676' : '#FF5252';
    drawPanelBox(
      ctx,
      infoRect,
      col,
      snap.feedbackCorrect ? 'rgba(0, 230, 118, 0.14)' : 'rgba(255, 82, 82, 0.14)',
      'rgba(13, 17, 23, 0.92)'
    );
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const cx = infoRect.x + 14;
    ctx.font = `700 ${compact ? 13 : 15}px "Space Mono", monospace`;
    ctx.fillStyle = col;
    ctx.fillText(snap.feedbackText, cx, infoRect.y + infoRect.h * 0.34, infoRect.w - 24);
    ctx.font = `400 ${compact ? 11 : 13}px "Space Mono", monospace`;
    ctx.fillStyle = '#E6EDF3';
    ctx.fillText(snap.feedbackExplain, cx, infoRect.y + infoRect.h * 0.7, infoRect.w - 24);
    ctx.restore();
  } else {
    drawPanelBox(ctx, infoRect, 'rgba(255, 255, 255, 0.08)');
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `400 ${compact ? 12 : 13}px "Space Mono", monospace`;
    ctx.fillStyle = '#8B9BB0';
    const hint = snap.isCoarsePointer
      ? 'Drag or tap slider notches, then tap LOCK IN.'
      : 'Drag slider or use ←/→ keys • SPACE to Lock In';
    ctx.fillText(hint, infoRect.x + 14, infoRect.y + infoRect.h / 2, infoRect.w - 24);
    ctx.restore();
  }

  // Optional STABILIZE button during Power Surge
  if (snap.surgeActive) {
    const pulse = 0.7 + 0.3 * Math.sin(snap.time * 16);
    ctx.save();
    ctx.shadowColor = '#FF4081';
    ctx.shadowBlur = 16 * pulse;
    const sg = ctx.createLinearGradient(stabilizeBtn.x, stabilizeBtn.y, stabilizeBtn.x, stabilizeBtn.y + stabilizeBtn.h);
    sg.addColorStop(0, '#FF4081');
    sg.addColorStop(1, '#C51162');
    ctx.fillStyle = sg;
    ctx.strokeStyle = '#FF80AB';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(stabilizeBtn.x, stabilizeBtn.y, stabilizeBtn.w, stabilizeBtn.h, 9);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${compact ? 13 : 15}px "Chakra Petch", sans-serif`;
    ctx.fillText('⚡ STABILIZE (+50)', stabilizeBtn.x + stabilizeBtn.w / 2, stabilizeBtn.y + stabilizeBtn.h / 2);
    ctx.restore();
  }

  // Primary LOCK IN button
  const disabled = snap.feedbackTimer > 0;
  ctx.save();
  if (!disabled) {
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14;
  }
  const lg = ctx.createLinearGradient(lockBtn.x, lockBtn.y, lockBtn.x, lockBtn.y + lockBtn.h);
  if (disabled) {
    lg.addColorStop(0, '#232B35');
    lg.addColorStop(1, '#161B22');
  } else {
    lg.addColorStop(0, accent);
    lg.addColorStop(1, '#007C91');
  }
  ctx.fillStyle = lg;
  ctx.strokeStyle = disabled ? 'rgba(255,255,255,0.16)' : '#FFFFFF';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(lockBtn.x, lockBtn.y, lockBtn.w, lockBtn.h, 9);
  ctx.fill();
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = disabled ? '#6E7F94' : '#061017';
  ctx.font = `700 ${compact ? 16 : 18}px "Chakra Petch", sans-serif`;
  ctx.fillText(disabled ? 'NEXT...' : 'LOCK IN', lockBtn.x + lockBtn.w / 2, lockBtn.y + lockBtn.h / 2);
  ctx.restore();
}

function drawParticlesAndPopups(ctx: CanvasRenderingContext2D, snap: RenderSnapshot): void {
  // Electric sparks
  for (const p of snap.sparks) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Floating +Data Points popups
  for (const pop of snap.popups) {
    const a = Math.max(0, Math.min(1, pop.life / (pop.maxLife * 0.5)));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '700 20px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }
}
