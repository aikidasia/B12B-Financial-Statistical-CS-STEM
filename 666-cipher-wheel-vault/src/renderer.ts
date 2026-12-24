import {
  ALPHABET,
  ENGLISH_FREQ,
  TOP_ENGLISH_LETTERS,
  computeEnglishResonance,
  computeLetterFrequencies,
  mod,
} from './ciphers';
import type {
  DiffieStepState,
  Particle,
  Shockwave,
  StationMode,
} from './types';

export interface RenderContextState {
  station: StationMode;
  time: number;
  heat: number;
  secureFeedRemaining: number;
  // Station 1: wheel
  targetShift: number;
  displayAngleRad: number; // smoothed angle for inner wheel
  cipherType: 'caesar' | 'vigenere';
  keyLength: number;
  activeWheelIndex: number;
  samplePlainIdx: number;
  // Station 2: frequency
  freqShift: number;
  freqDisplayShift: number;
  freqDecryptedText: string;
  // Station 3: diffie
  diffie: DiffieStepState;
  // Title / Ambient
  isTitle: boolean;
}

interface CircuitTrace {
  points: Array<[number, number]>; // normalized 0..1
  speed: number;
  offset: number;
  width: number;
}

const CIRCUIT_TRACES: CircuitTrace[] = [
  { points: [[0.03, 0.16], [0.18, 0.16], [0.24, 0.24], [0.42, 0.24]], speed: 0.22, offset: 0.0, width: 1.8 },
  { points: [[0.04, 0.84], [0.22, 0.84], [0.29, 0.74], [0.46, 0.74]], speed: 0.19, offset: 0.35, width: 1.8 },
  { points: [[0.96, 0.2], [0.82, 0.2], [0.76, 0.3], [0.62, 0.3]], speed: 0.24, offset: 0.6, width: 1.6 },
  { points: [[0.95, 0.82], [0.78, 0.82], [0.7, 0.7], [0.58, 0.7]], speed: 0.21, offset: 0.18, width: 1.6 },
  { points: [[0.12, 0.05], [0.12, 0.36], [0.2, 0.44], [0.34, 0.44]], speed: 0.16, offset: 0.72, width: 1.4 },
  { points: [[0.14, 0.96], [0.14, 0.64], [0.22, 0.56], [0.34, 0.56]], speed: 0.18, offset: 0.48, width: 1.4 },
  { points: [[0.5, 0.05], [0.5, 0.18], [0.58, 0.26]], speed: 0.2, offset: 0.85, width: 1.4 },
  { points: [[0.48, 0.96], [0.48, 0.82], [0.56, 0.74]], speed: 0.17, offset: 0.25, width: 1.4 },
];

export interface WheelGeometry {
  cx: number;
  cy: number;
  outerR: number;
  innerR: number;
}

export interface HistogramGeometry {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class WorkbenchRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private width = 1280;
  private height = 720;

  // Safe work area in CSS pixels (left of the HUD console, below top bar)
  private safeLeft = 24;
  private safeTop = 76;
  private safeRight = 760;
  private safeBottom = 700;

  // Loaded raster images
  private imgBg: HTMLImageElement | null = null;
  private imgOuterWheel: HTMLImageElement | null = null;
  private imgInnerWheel: HTMLImageElement | null = null;
  private imgEavesdropper: HTMLImageElement | null = null;
  private imgPaintVat: HTMLImageElement | null = null;

  // VFX state
  private goldenFlash = 0; // 0..1
  private errorFlash = 0; // 0..1
  private shakeTime = 0;
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];

  // Exposed interactive hitboxes
  public wheelGeom: WheelGeometry = { cx: 360, cy: 380, outerR: 200, innerR: 136 };
  public histGeom: HistogramGeometry = { x: 40, y: 110, w: 620, h: 260 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.loadAssets();
  }

  private loadAssets(): void {
    const load = (src: string, cb: (img: HTMLImageElement) => void) => {
      const img = new Image();
      img.onload = () => cb(img);
      img.src = src;
    };
    load('assets/backgrounds/slate_workbench.png', (i) => (this.imgBg = i));
    load('assets/sprites/wheel_outer_brass.png', (i) => (this.imgOuterWheel = i));
    load('assets/sprites/wheel_inner_brass.png', (i) => (this.imgInnerWheel = i));
    load('assets/sprites/eavesdropper_lens.png', (i) => (this.imgEavesdropper = i));
    load('assets/sprites/paint_vat.png', (i) => (this.imgPaintVat = i));
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  public setSafeArea(left: number, top: number, right: number, bottom: number): void {
    this.safeLeft = left;
    this.safeTop = top;
    this.safeRight = Math.max(left + 200, right);
    this.safeBottom = Math.max(top + 180, bottom);
  }

  public triggerGoldenFlash(cx?: number, cy?: number): void {
    this.goldenFlash = 1.0;
    const x = cx ?? (this.safeLeft + this.safeRight) * 0.5;
    const y = cy ?? (this.safeTop + this.safeBottom) * 0.5;
    this.shockwaves.push({
      x,
      y,
      radius: 24,
      maxRadius: Math.min(this.safeRight - this.safeLeft, this.safeBottom - this.safeTop) * 0.62,
      alpha: 0.95,
      color: '#ffd86b',
    });
    this.shockwaves.push({
      x,
      y,
      radius: 12,
      maxRadius: Math.min(this.safeRight - this.safeLeft, this.safeBottom - this.safeTop) * 0.42,
      alpha: 0.85,
      color: '#22e6d6',
    });
    for (let i = 0; i < 36; i++) {
      const ang = (Math.PI * 2 * i) / 36 + (Math.random() - 0.5) * 0.18;
      const spd = 110 + Math.random() * 240;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.4,
        size: 2.2 + Math.random() * 3.2,
        color: i % 3 === 0 ? '#22e6d6' : i % 2 === 0 ? '#ffe58f' : '#d4a33a',
      });
    }
  }

  public triggerErrorFlash(): void {
    this.errorFlash = 0.85;
    this.shakeTime = 0.28;
    const x = (this.safeLeft + this.safeRight) * 0.5;
    const y = (this.safeTop + this.safeBottom) * 0.5;
    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.25,
        size: 2.2 + Math.random() * 2.5,
        color: '#ff4d5a',
      });
    }
  }

  public triggerShuffleBurst(): void {
    const x = (this.safeLeft + this.safeRight) * 0.5;
    const y = (this.safeTop + this.safeBottom) * 0.5;
    this.shockwaves.push({
      x,
      y,
      radius: 16,
      maxRadius: 190,
      alpha: 0.7,
      color: '#22e6d6',
    });
  }

  public updateVfx(dt: number): void {
    if (this.goldenFlash > 0) this.goldenFlash = Math.max(0, this.goldenFlash - dt * 2.1);
    if (this.errorFlash > 0) this.errorFlash = Math.max(0, this.errorFlash - dt * 2.6);
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.18, dt);
        p.vy *= Math.pow(0.18, dt);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.radius += (s.maxRadius - s.radius) * Math.min(1, dt * 8.5);
      s.alpha -= dt * 1.9;
      if (s.alpha <= 0.01) this.shockwaves.splice(i, 1);
    }
  }

  public render(state: RenderContextState): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Subtle camera shake on wrong guess
    if (this.shakeTime > 0) {
      const mag = (this.shakeTime / 0.28) * 6;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. Dark cyber-slate workbench background
    this.drawWorkbenchBackground(ctx);

    // 2. Animated neon cyan/teal circuit lines surging across the slate
    this.drawCircuitTraces(ctx, state.time, state.heat, state.secureFeedRemaining > 0);

    // 3. Active station centerpiece
    if (state.isTitle || state.station === 'wheel') {
      this.drawCipherWheelStation(ctx, state);
    } else if (state.station === 'frequency') {
      this.drawFrequencyStation(ctx, state);
    } else if (state.station === 'diffie') {
      this.drawDiffieStation(ctx, state);
    }

    // 4. VFX: shockwaves, brass sparks, golden flash, heat danger vignette
    this.drawVfx(ctx, state.heat, state.time);

    ctx.restore();
  }

  private drawWorkbenchBackground(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#0a111a';
    ctx.fillRect(0, 0, this.width, this.height);

    if (this.imgBg) {
      const imgAspect = this.imgBg.width / this.imgBg.height;
      const viewAspect = this.width / this.height;
      let dw = this.width;
      let dh = this.height;
      let dx = 0;
      let dy = 0;
      if (viewAspect > imgAspect) {
        dh = this.width / imgAspect;
        dy = (this.height - dh) * 0.5;
      } else {
        dw = this.height * imgAspect;
        dx = (this.width - dw) * 0.5;
      }
      ctx.globalAlpha = 0.92;
      ctx.drawImage(this.imgBg, dx, dy, dw, dh);
      ctx.globalAlpha = 1;
    }

    // Subtle radial spotlight over the active workbench zone
    const cx = (this.safeLeft + this.safeRight) * 0.5;
    const cy = (this.safeTop + this.safeBottom) * 0.5;
    const rad = Math.max(this.safeRight - this.safeLeft, this.safeBottom - this.safeTop) * 0.75;
    const grad = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
    grad.addColorStop(0, 'rgba(34, 230, 214, 0.07)');
    grad.addColorStop(0.55, 'rgba(11, 18, 28, 0.16)');
    grad.addColorStop(1, 'rgba(5, 9, 15, 0.52)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  private drawCircuitTraces(
    ctx: CanvasRenderingContext2D,
    time: number,
    heat: number,
    secureFeed: boolean,
  ): void {
    const heatFactor = Math.max(0, Math.min(1, (heat - 55) / 45));
    const traceColor =
      heatFactor > 0.35
        ? `rgba(255, ${Math.round(160 - heatFactor * 90)}, 90, 0.24)`
        : secureFeed
          ? 'rgba(244, 211, 120, 0.24)'
          : 'rgba(34, 230, 214, 0.22)';
    const pulseColor =
      heatFactor > 0.35
        ? '#ff6b6b'
        : secureFeed
          ? '#ffd86b'
          : '#2ef2e2';

    ctx.save();
    for (const trace of CIRCUIT_TRACES) {
      ctx.beginPath();
      trace.points.forEach(([nx, ny], idx) => {
        const px = nx * this.width;
        const py = ny * this.height;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = traceColor;
      ctx.lineWidth = trace.width;
      ctx.stroke();

      // Draw tiny brass node dots at endpoints
      const last = trace.points[trace.points.length - 1];
      ctx.beginPath();
      ctx.arc(last[0] * this.width, last[1] * this.height, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(200, 155, 60, 0.55)';
      ctx.fill();

      // Travelling surge pulse along polyline
      const t = (time * trace.speed * (1 + heatFactor * 0.9) + trace.offset) % 1;
      const segCount = trace.points.length - 1;
      const scaled = t * segCount;
      const segIdx = Math.min(segCount - 1, Math.floor(scaled));
      const localT = scaled - segIdx;
      const [x0, y0] = trace.points[segIdx];
      const [x1, y1] = trace.points[segIdx + 1];
      const px = (x0 + (x1 - x0) * localT) * this.width;
      const py = (y0 + (y1 - y0) * localT) * this.height;

      const glow = ctx.createRadialGradient(px, py, 0, px, py, 12);
      glow.addColorStop(0, pulseColor);
      glow.addColorStop(0.4, `${pulseColor}66`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawCipherWheelStation(
    ctx: CanvasRenderingContext2D,
    state: RenderContextState,
  ): void {
    const areaW = this.safeRight - this.safeLeft;
    const areaH = this.safeBottom - this.safeTop;
    const cx = this.safeLeft + areaW * 0.5;
    const cy = this.safeTop + areaH * 0.51;
    const maxDiameter = Math.min(areaW * 0.88, areaH * 0.86, 480);
    const outerR = Math.max(108, maxDiameter * 0.5);
    const innerR = outerR * 0.67;

    this.wheelGeom = { cx, cy, outerR, innerR };

    this.drawBrassWheelAssembly(
      ctx,
      cx,
      cy,
      outerR,
      innerR,
      state.displayAngleRad,
      state.targetShift,
      state.time,
      state.cipherType === 'vigenere' ? state.keyLength : 1,
      state.activeWheelIndex,
      true,
    );
  }

  private drawBrassWheelAssembly(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    outerR: number,
    innerR: number,
    innerAngleRad: number,
    shiftInt: number,
    time: number,
    keyLength: number,
    activeWheelIndex: number,
    showFullLabels: boolean,
  ): void {
    ctx.save();

    // Subtle ambient cyan halo beneath the brass wheel
    const underGlow = ctx.createRadialGradient(cx, cy, outerR * 0.5, cx, cy, outerR * 1.18);
    underGlow.addColorStop(0, 'rgba(34, 230, 214, 0.16)');
    underGlow.addColorStop(0.7, 'rgba(200, 155, 60, 0.08)');
    underGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = underGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // Drop shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.68)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;

    // Outer stationary brass gear ring (raster sprite)
    if (this.imgOuterWheel) {
      const size = outerR * 2.12;
      ctx.drawImage(this.imgOuterWheel, cx - size * 0.5, cy - size * 0.5, size, size);
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fillStyle = '#a37b2c';
      ctx.fill();
    }
    ctx.restore();

    // Dark recessed annular track for crisp outer A-Z plaintext engraving
    const outerTrackMid = outerR * 0.805;
    const outerTrackWidth = outerR * 0.19;
    ctx.beginPath();
    ctx.arc(cx, cy, outerTrackMid, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(10, 17, 26, 0.82)';
    ctx.lineWidth = outerTrackWidth;
    ctx.stroke();

    // Subtle golden trim rings around outer track
    ctx.beginPath();
    ctx.arc(cx, cy, outerTrackMid + outerTrackWidth * 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(244, 211, 120, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, outerTrackMid - outerTrackWidth * 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(34, 230, 214, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Draw 26 outer PLAINTEXT letters (stationary, A at 12 o'clock)
    const step = (Math.PI * 2) / 26;
    const outerFontPx = Math.max(10, Math.round(outerR * 0.105));
    ctx.font = `700 ${outerFontPx}px "Space Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < 26; i++) {
      const ang = -Math.PI * 0.5 + i * step;
      const lx = cx + Math.cos(ang) * outerTrackMid;
      const ly = cy + Math.sin(ang) * outerTrackMid;

      // Subtle tick notch
      const tx0 = cx + Math.cos(ang + step * 0.5) * (outerTrackMid - outerTrackWidth * 0.48);
      const ty0 = cy + Math.sin(ang + step * 0.5) * (outerTrackMid - outerTrackWidth * 0.48);
      const tx1 = cx + Math.cos(ang + step * 0.5) * (outerTrackMid + outerTrackWidth * 0.48);
      const ty1 = cy + Math.sin(ang + step * 0.5) * (outerTrackMid + outerTrackWidth * 0.48);
      ctx.beginPath();
      ctx.moveTo(tx0, ty0);
      ctx.lineTo(tx1, ty1);
      ctx.strokeStyle = 'rgba(244, 211, 120, 0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang + Math.PI * 0.5);
      ctx.fillStyle = i === 0 ? '#ffd86b' : '#f3e5c3';
      ctx.fillText(ALPHABET[i], 0, 0);
      ctx.restore();
    }

    // Rotating INNER wheel (ciphertext alphabet rotated by -shift)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(innerAngleRad);

    if (this.imgInnerWheel) {
      // wheel_inner_brass.png has 384px body inside 512px canvas (ratio 0.75)
      const drawSize = (innerR * 2.02) / 0.75;
      ctx.drawImage(this.imgInnerWheel, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, innerR, 0, Math.PI * 2);
      ctx.fillStyle = '#182636';
      ctx.fill();
    }

    // Dark slate track on inner wheel for crisp neon-cyan ciphertext letters
    const innerTrackMid = innerR * 0.77;
    const innerTrackWidth = innerR * 0.25;
    ctx.beginPath();
    ctx.arc(0, 0, innerTrackMid, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(8, 15, 24, 0.88)';
    ctx.lineWidth = innerTrackWidth;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, innerTrackMid + innerTrackWidth * 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(200, 155, 60, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const innerFontPx = Math.max(9, Math.round(outerR * 0.092));
    ctx.font = `700 ${innerFontPx}px "Space Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < 26; i++) {
      const ang = -Math.PI * 0.5 + i * step;
      const lx = Math.cos(ang) * innerTrackMid;
      const ly = Math.sin(ang) * innerTrackMid;

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang + Math.PI * 0.5);
      const isAlignedTop = mod(i - shiftInt, 26) === 0;
      ctx.fillStyle = isAlignedTop ? '#ffffff' : '#4ef5e8';
      ctx.fillText(ALPHABET[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();

    // Central shift readout medallion over the hub
    const hubR = innerR * 0.42;
    ctx.beginPath();
    ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(9, 16, 26, 0.9)';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#d4a33a';
    ctx.stroke();

    // Glowing cyan inner ring on hub
    ctx.beginPath();
    ctx.arc(cx, cy, hubR * 0.86, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(34, 230, 214, ${0.45 + 0.2 * Math.sin(time * 3)})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Shift number inside center hub
    const hubNumSize = Math.max(16, Math.round(hubR * 0.72));
    ctx.font = `700 ${hubNumSize}px "Space Mono", monospace`;
    ctx.fillStyle = '#ffd86b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`+${shiftInt}`, cx, cy - hubR * 0.12);

    const hubSubSize = Math.max(9, Math.round(hubR * 0.27));
    ctx.font = `700 ${hubSubSize}px "Chakra Petch", sans-serif`;
    ctx.fillStyle = '#5eead4';
    ctx.fillText(`A → ${ALPHABET[mod(shiftInt, 26)]}`, cx, cy + hubR * 0.42);

    // 12-o'clock brass alignment window / index needle
    const winW = outerR * 0.18;
    const winTop = cy - outerR * 0.95;
    const winBot = cy - innerR * 0.55;
    ctx.save();
    ctx.strokeStyle = '#ffd86b';
    ctx.lineWidth = 2.2;
    ctx.fillStyle = 'rgba(255, 216, 107, 0.1)';
    ctx.beginPath();
    ctx.roundRect(cx - winW * 0.5, winTop, winW, winBot - winTop, 6);
    ctx.fill();
    ctx.stroke();

    // Small golden triangle pointer at the very top rim
    ctx.beginPath();
    ctx.moveTo(cx, winTop + 6);
    ctx.lineTo(cx - 7, winTop - 7);
    ctx.lineTo(cx + 7, winTop - 7);
    ctx.closePath();
    ctx.fillStyle = '#ffd86b';
    ctx.fill();
    ctx.restore();

    // Vigenère multi-key slot pips beneath wheel if active
    if (showFullLabels && keyLength > 1) {
      const pipY = cy + outerR + 18;
      const spacing = 26;
      const startX = cx - ((keyLength - 1) * spacing) * 0.5;
      for (let k = 0; k < keyLength; k++) {
        const px = startX + k * spacing;
        const active = k === activeWheelIndex;
        ctx.beginPath();
        ctx.arc(px, pipY, active ? 7 : 5, 0, Math.PI * 2);
        ctx.fillStyle = active ? '#ffd86b' : 'rgba(34, 230, 214, 0.25)';
        ctx.fill();
        ctx.strokeStyle = active ? '#ffffff' : '#22e6d6';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawFrequencyStation(
    ctx: CanvasRenderingContext2D,
    state: RenderContextState,
  ): void {
    const areaW = this.safeRight - this.safeLeft;
    const areaH = this.safeBottom - this.safeTop;
    const padX = Math.max(16, areaW * 0.04);
    const padY = Math.max(12, areaH * 0.03);

    // Upper 58% = Interactive 26-letter Histogram; Lower 42% = Coupled Brass Shift Wheel
    const histX = this.safeLeft + padX;
    const histY = this.safeTop + padY;
    const histW = areaW - padX * 2;
    const histH = Math.max(135, areaH * 0.52);
    this.histGeom = { x: histX, y: histY, w: histW, h: histH };

    // Draw dark slate histogram board frame
    ctx.save();
    ctx.fillStyle = 'rgba(9, 16, 26, 0.86)';
    ctx.strokeStyle = 'rgba(200, 155, 60, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(histX, histY, histW, histH, 10);
    ctx.fill();
    ctx.stroke();

    // Header bar inside histogram
    const freqs = computeLetterFrequencies(state.freqDecryptedText);
    const resonance = computeEnglishResonance(state.freqDecryptedText);
    const titleSize = Math.max(11, Math.min(14, Math.round(histW * 0.022)));
    ctx.font = `700 ${titleSize}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#f4d378';
    ctx.fillText('ENGLISH FREQUENCY REFERENCE (GOLD) vs DECODED SIGNAL (CYAN)', histX + 14, histY + 10);

    // Resonance badge top-right
    const resColor = resonance >= 85 ? '#4ade80' : resonance >= 60 ? '#ffd86b' : '#22e6d6';
    ctx.textAlign = 'right';
    ctx.fillStyle = resColor;
    ctx.fillText(`MATCH RESONANCE: ${resonance}%`, histX + histW - 14, histY + 10);

    // Bar chart inner bounds
    const chartLeft = histX + 16;
    const chartRight = histX + histW - 16;
    const chartTop = histY + 38;
    const chartBottom = histY + histH - 30;
    const chartW = chartRight - chartLeft;
    const chartH = Math.max(40, chartBottom - chartTop);
    const maxPct = 18; // vertical scale cap (%)

    // Horizontal reference grid lines (5%, 10%, 15%)
    ctx.strokeStyle = 'rgba(34, 230, 214, 0.12)';
    ctx.lineWidth = 1;
    for (const pct of [5, 10, 15]) {
      const gy = chartBottom - (pct / maxPct) * chartH;
      ctx.beginPath();
      ctx.moveTo(chartLeft, gy);
      ctx.lineTo(chartRight, gy);
      ctx.stroke();
    }

    const colW = chartW / 26;
    const barW = Math.max(4, colW * 0.66);

    for (let i = 0; i < 26; i++) {
      const letter = ALPHABET[i];
      const refVal = ENGLISH_FREQ[letter];
      const obsVal = freqs[i];
      const isTop = TOP_ENGLISH_LETTERS.has(letter);

      const bx = chartLeft + i * colW + (colW - barW) * 0.5;
      const refH = Math.min(chartH, (refVal / maxPct) * chartH);
      const obsH = Math.min(chartH, (obsVal / maxPct) * chartH);

      // Observed ciphertext bar (glowing cyan fill)
      if (obsH > 0.5) {
        const barGrad = ctx.createLinearGradient(0, chartBottom - obsH, 0, chartBottom);
        barGrad.addColorStop(0, resonance >= 85 ? '#4ade80' : '#2ef2e2');
        barGrad.addColorStop(1, 'rgba(18, 128, 138, 0.45)');
        ctx.fillStyle = barGrad;
        ctx.fillRect(bx, chartBottom - obsH, barW, obsH);
      }

      // English reference outline bar (gold-brass)
      ctx.strokeStyle = isTop ? '#ffd86b' : 'rgba(200, 155, 60, 0.52)';
      ctx.lineWidth = isTop ? 2 : 1.1;
      ctx.strokeRect(bx - 1, chartBottom - refH, barW + 2, refH);

      // Highlight spike marker for E, T, A, O
      if (letter === 'E' || letter === 'T' || letter === 'A' || letter === 'O') {
        ctx.beginPath();
        ctx.arc(bx + barW * 0.5, chartBottom - refH - 5, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd86b';
        ctx.fill();
      }

      // X-axis letter label
      ctx.font = `700 ${Math.max(9, Math.min(12, Math.floor(colW * 0.62)))}px "Space Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = isTop ? '#ffd86b' : '#94a3b8';
      ctx.fillText(letter, bx + barW * 0.5, chartBottom + 6);
    }

    ctx.restore();

    // Coupled compact interactive brass wheel below the histogram
    const wheelAreaTop = histY + histH + 10;
    const wheelAreaH = Math.max(100, this.safeBottom - wheelAreaTop - 6);
    const outerR = Math.max(54, Math.min(wheelAreaH * 0.47, areaW * 0.24, 124));
    const innerR = outerR * 0.67;
    const cx = this.safeLeft + areaW * 0.5;
    const cy = wheelAreaTop + wheelAreaH * 0.5;
    this.wheelGeom = { cx, cy, outerR, innerR };

    const angleRad = (-state.freqDisplayShift * Math.PI * 2) / 26;
    this.drawBrassWheelAssembly(
      ctx,
      cx,
      cy,
      outerR,
      innerR,
      angleRad,
      state.freqShift,
      state.time,
      1,
      0,
      false,
    );
  }

  private drawDiffieStation(
    ctx: CanvasRenderingContext2D,
    state: RenderContextState,
  ): void {
    const d = state.diffie;
    const areaW = this.safeRight - this.safeLeft;
    const areaH = this.safeBottom - this.safeTop;
    const cx = this.safeLeft + areaW * 0.5;
    const topY = this.safeTop + Math.max(46, areaH * 0.14);
    const midY = this.safeTop + areaH * 0.48;
    const botY = this.safeTop + areaH * 0.81;

    const leftX = this.safeLeft + areaW * 0.22;
    const rightX = this.safeLeft + areaW * 0.78;
    const vatR = Math.max(30, Math.min(areaW * 0.088, areaH * 0.125, 58));

    ctx.save();

    // Draw glass conduits connecting Base -> Left/Right, Left <-> Right (Public Channel), and -> Shared Secret
    this.drawPipe(ctx, cx - vatR * 0.72, topY + vatR * 0.42, leftX, midY - vatR * 0.85, d.baseHex, 1, state.time);
    this.drawPipe(ctx, cx + vatR * 0.72, topY + vatR * 0.42, rightX, midY - vatR * 0.85, d.baseHex, 1, state.time);

    // Public exchange channel across center (watched by Eavesdropper)
    const sent = d.stage !== 'pick_secret';
    this.drawPipe(
      ctx,
      leftX + vatR * 0.8,
      midY - 10,
      rightX - vatR * 0.8,
      midY - 10,
      d.publicMixAHex ?? '#334155',
      sent ? d.flowProgress : 0,
      state.time,
    );
    this.drawPipe(
      ctx,
      rightX - vatR * 0.8,
      midY + 10,
      leftX + vatR * 0.8,
      midY + 10,
      d.publicMixBHex,
      sent ? d.flowProgress : 0.25,
      state.time,
    );

    // Downward conduits into Shared Secret Vats
    const locked = d.stage === 'locked';
    this.drawPipe(
      ctx,
      leftX,
      midY + vatR * 0.8,
      leftX,
      botY - vatR * 0.8,
      locked && d.sharedHex ? d.sharedHex : '#334155',
      locked ? 1 : 0,
      state.time,
    );
    this.drawPipe(
      ctx,
      rightX,
      midY + vatR * 0.8,
      rightX,
      botY - vatR * 0.8,
      locked && d.sharedHex ? d.sharedHex : '#334155',
      locked ? 1 : 0,
      state.time,
    );

    // 1. Public Base Paint Vat (top center)
    this.drawPaintVat(
      ctx,
      cx,
      topY,
      vatR * 0.92,
      d.baseHex,
      `PUBLIC BASE (${d.baseName})`,
      `p=${d.p}  g=${d.g}`,
      state.time,
    );

    // 2. Player Public Mix Vat (mid-left)
    const playerLabel =
      d.publicA !== null ? `YOUR PUBLIC MIX A=${d.publicA}` : 'YOUR MIXING VAT';
    const playerSub =
      d.playerSecretA !== null ? `g^${d.playerSecretA} mod ${d.p}` : 'Pick secret a';
    this.drawPaintVat(
      ctx,
      leftX,
      midY,
      vatR,
      d.publicMixAHex ?? (d.selectedOptionIndex !== null ? d.options[d.selectedOptionIndex].hex : '#1e293b'),
      playerLabel,
      playerSub,
      state.time,
    );

    // 3. Partner Public Mix Vat (mid-right)
    this.drawPaintVat(
      ctx,
      rightX,
      midY,
      vatR,
      d.publicMixBHex,
      `PARTNER MIX B=${d.publicB}`,
      `g^b mod ${d.p} (b hidden)`,
      state.time,
    );

    // 4. Eavesdropper Lens hovering right over the public channel!
    const lensR = vatR * 0.86;
    ctx.save();
    ctx.translate(cx, midY);
    // Rotating crimson scanner cone
    const scanAng = Math.sin(state.time * 2.2) * 0.55;
    ctx.save();
    ctx.rotate(scanAng);
    const cone = ctx.createRadialGradient(0, 0, lensR * 0.2, 0, 0, lensR * 1.9);
    cone.addColorStop(0, 'rgba(255, 77, 90, 0.32)');
    cone.addColorStop(1, 'rgba(255, 77, 90, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, lensR * 1.9, -0.4, 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (this.imgEavesdropper) {
      const sz = lensR * 2.25;
      ctx.drawImage(this.imgEavesdropper, -sz * 0.5, -sz * 0.5, sz, sz);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, lensR, 0, Math.PI * 2);
      ctx.fillStyle = '#3b1520';
      ctx.fill();
    }
    ctx.restore();

    // Eavesdropper label badge
    this.drawPillBadge(
      ctx,
      cx,
      midY + lensR + 18,
      locked ? 'EVE BLOCKED: CANNOT UNMIX' : 'EAVESDROPPER ON PUBLIC WIRE',
      locked ? '#4ade80' : '#ff6b6b',
    );

    // 5. Shared Secret Vats (bottom-left & bottom-right)
    this.drawPaintVat(
      ctx,
      leftX,
      botY,
      vatR * 0.96,
      locked && d.sharedHex ? d.sharedHex : '#141e2c',
      locked ? `YOUR SECRET s=${d.sharedSecret}` : 'YOUR SHARED SECRET',
      locked ? `B^a mod ${d.p} MATCHED!` : 'Mix B with secret a',
      state.time,
      locked,
    );

    this.drawPaintVat(
      ctx,
      rightX,
      botY,
      vatR * 0.96,
      locked && d.sharedHex ? d.sharedHex : '#141e2c',
      locked ? `PARTNER SECRET s=${d.sharedSecret}` : 'PARTNER SHARED SECRET',
      locked ? `A^b mod ${d.p} MATCHED!` : 'Awaits public mix A',
      state.time,
      locked,
    );

    ctx.restore();
  }

  private drawPipe(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    colorHex: string,
    progress: number,
    time: number,
  ): void {
    ctx.save();
    // Outer brass/slate pipe casing
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.strokeStyle = 'rgba(200, 155, 60, 0.35)';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Inner dark glass conduit
    ctx.strokeStyle = '#0c1623';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Active flowing pigment
    if (progress > 0.02) {
      const ex = x0 + (x1 - x0) * Math.min(1, progress);
      const ey = y0 + (y1 - y0) * Math.min(1, progress);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Travelling luminous droplet
      const pulseT = (time * 0.75) % 1;
      if (pulseT <= progress) {
        const px = x0 + (x1 - x0) * pulseT;
        const py = y0 + (y1 - y0) * pulseT;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawPaintVat(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    fillHex: string,
    title: string,
    sub: string,
    time: number,
    glowGold = false,
  ): void {
    ctx.save();

    if (glowGold) {
      const g = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 1.55);
      g.addColorStop(0, 'rgba(255, 216, 107, 0.55)');
      g.addColorStop(1, 'rgba(255, 216, 107, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing pigment pool inside the glass basin
    const basinR = r * 0.68;
    const poolGrad = ctx.createRadialGradient(
      x - basinR * 0.25,
      y - basinR * 0.25,
      basinR * 0.1,
      x,
      y,
      basinR,
    );
    poolGrad.addColorStop(0, '#ffffff55');
    poolGrad.addColorStop(0.28, fillHex);
    poolGrad.addColorStop(1, '#09111c');
    ctx.beginPath();
    ctx.arc(x, y, basinR, 0, Math.PI * 2);
    ctx.fillStyle = fillHex;
    ctx.fill();
    ctx.fillStyle = poolGrad;
    ctx.fill();

    // Animated swirl highlight inside vat
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.9);
    ctx.beginPath();
    ctx.arc(0, 0, basinR * 0.55, 0, Math.PI * 1.1);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Raster brass-and-glass bezel over the pigment
    if (this.imgPaintVat) {
      const sz = r * 2.28;
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.imgPaintVat, x - sz * 0.5, y - sz * 0.5, sz, sz);
      // Tint center glass slightly with pigment so color reads vibrantly
      ctx.beginPath();
      ctx.arc(x, y, basinR * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = `${fillHex}aa`;
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.strokeStyle = '#c89b3c';
      ctx.lineWidth = 6;
      ctx.stroke();
    }

    // Crisp backing pill for title & subtitle
    this.drawPillBadge(ctx, x, y - r - 14, title, glowGold ? '#ffd86b' : '#f1f5f9');
    ctx.font = '700 11px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = glowGold ? '#ffd86b' : '#7dd3fc';
    ctx.fillText(sub, x, y + r + 5);

    ctx.restore();
  }

  private drawPillBadge(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    textColor: string,
  ): void {
    ctx.save();
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    const w = ctx.measureText(text).width + 16;
    const h = 20;
    ctx.fillStyle = 'rgba(9, 15, 24, 0.88)';
    ctx.strokeStyle = 'rgba(200, 155, 60, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - h * 0.5, w, h, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  private drawVfx(ctx: CanvasRenderingContext2D, heat: number, time: number): void {
    // Shockwaves
    for (const s of this.shockwaves) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.alpha);
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }

    // Brass / cyan sparks
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Sharp golden flash on lock/decrypt
    if (this.goldenFlash > 0) {
      const cx = (this.safeLeft + this.safeRight) * 0.5;
      const cy = (this.safeTop + this.safeBottom) * 0.5;
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, this.width * 0.7);
      grad.addColorStop(0, `rgba(255, 232, 145, ${this.goldenFlash * 0.62})`);
      grad.addColorStop(0.5, `rgba(212, 163, 58, ${this.goldenFlash * 0.25})`);
      grad.addColorStop(1, 'rgba(212, 163, 58, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // Error flash
    if (this.errorFlash > 0) {
      ctx.fillStyle = `rgba(255, 65, 85, ${this.errorFlash * 0.24})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // High Eavesdropper Heat pulsing crimson edge vignette
    if (heat >= 70) {
      const intensity = ((heat - 70) / 30) * (0.22 + 0.1 * Math.sin(time * 7));
      const vig = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        this.height * 0.35,
        this.width * 0.5,
        this.height * 0.5,
        this.width * 0.65,
      );
      vig.addColorStop(0, 'rgba(255, 50, 70, 0)');
      vig.addColorStop(1, `rgba(255, 45, 65, ${intensity})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }
}
