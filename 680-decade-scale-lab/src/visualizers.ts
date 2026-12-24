import { SensorDomain } from './types';

export interface VisualizerRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Draws the live sensor telemetry visualizer inside the recessed oscilloscope bay.
 * Reacts smoothly in real time to sliderValue (log decade step) and power surges.
 */
export function drawSensorVisualizer(
  ctx: CanvasRenderingContext2D,
  rect: VisualizerRect,
  domain: SensorDomain,
  sliderValue: number,
  maxStep: number,
  time: number,
  surgeIntensity: number,
  isRatioMode: boolean
): void {
  const { x, y, w, h } = rect;
  const norm = Math.max(0, Math.min(1, sliderValue / Math.max(1, maxStep)));

  ctx.save();
  // Clip to recessed bay
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.clip();

  // Deep instrument screen background
  ctx.fillStyle = '#070B10';
  ctx.fillRect(x, y, w, h);

  // Subtle oscilloscope graticule grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  const cols = 10;
  const rows = 4;
  ctx.beginPath();
  for (let i = 1; i < cols; i++) {
    const gx = x + (w * i) / cols;
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
  }
  for (let j = 1; j < rows; j++) {
    const gy = y + (h * j) / rows;
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
  }
  ctx.stroke();

  if (domain === 'acoustics') {
    drawAcousticsWave(ctx, x, y, w, h, norm, time, surgeIntensity);
  } else if (domain === 'ph') {
    drawPhChamber(ctx, x, y, w, h, sliderValue, norm, time, surgeIntensity, isRatioMode);
  } else {
    drawSeismograph(ctx, x, y, w, h, norm, time, surgeIntensity);
  }

  // Surge static scanline interference
  if (surgeIntensity > 0.05) {
    ctx.fillStyle = `rgba(255, 64, 129, ${0.14 * surgeIntensity})`;
    for (let i = 0; i < 6; i++) {
      const sy = y + ((Math.sin(time * 37 + i * 19.3) * 0.5 + 0.5) * h);
      ctx.fillRect(x, sy, w, 2);
    }
  }

  // Inner glass vignette & reflection
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(255,255,255,0.06)');
  grad.addColorStop(0.2, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  ctx.restore();

  // Outer bay bezel
  ctx.save();
  ctx.strokeStyle = surgeIntensity > 0.2 ? 'rgba(255, 82, 82, 0.7)' : 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.stroke();
  ctx.restore();
}

function drawAcousticsWave(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  norm: number,
  time: number,
  surge: number
): void {
  const cy = y + h * 0.5;
  const amp = h * (0.08 + 0.36 * Math.pow(norm, 0.85));
  const freq = 0.025 + norm * 0.055;

  // Faint harmonic glow wave
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let px = 0; px <= w; px += 4) {
    const env = Math.sin((px / w) * Math.PI);
    const jitter = surge > 0 ? Math.sin(px * 0.4 + time * 45) * 8 * surge : 0;
    const wy =
      cy +
      (Math.sin(px * freq - time * (5 + norm * 7)) * amp +
        Math.sin(px * freq * 2.1 + time * 8) * amp * 0.35 * norm) *
        env +
      jitter;
    if (px === 0) ctx.moveTo(x + px, wy);
    else ctx.lineTo(x + px, wy);
  }
  ctx.stroke();

  // Crisp bright core trace
  ctx.strokeStyle = surge > 0.2 ? '#FF80AB' : '#00E5FF';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Bar spectrum pillars along the bottom
  const bars = 24;
  const bw = (w - 20) / bars;
  for (let i = 0; i < bars; i++) {
    const t = i / (bars - 1);
    const wave = Math.abs(Math.sin(t * 7 - time * 4 + i * 0.5));
    const bh = Math.max(3, (h * 0.24 * (0.15 + norm * 0.85)) * wave);
    ctx.fillStyle = norm > 0.78 ? 'rgba(255, 179, 0, 0.42)' : 'rgba(0, 229, 255, 0.26)';
    ctx.fillRect(x + 10 + i * bw + 1, y + h - bh - 4, Math.max(2, bw - 3), bh);
  }
  ctx.restore();
}

function drawPhChamber(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  sliderValue: number,
  norm: number,
  time: number,
  surge: number,
  isRatioMode: boolean
): void {
  // Colorimetric pH glow: low pH = crimson/amber acid, 7 = emerald neutral, high pH = violet/blue base
  let hue = 152; // emerald default
  if (!isRatioMode) {
    if (sliderValue <= 3) hue = 12 + sliderValue * 10; // red-orange
    else if (sliderValue <= 6) hue = 45 + (sliderValue - 3) * 32; // yellow-green
    else if (sliderValue <= 8) hue = 152; // emerald
    else hue = 190 + Math.min(85, (sliderValue - 8) * 15); // cyan-violet
  }

  const grad = ctx.createRadialGradient(x + w * 0.5, y + h * 0.5, 6, x + w * 0.5, y + h * 0.5, w * 0.55);
  grad.addColorStop(0, `hsla(${hue}, 90%, 52%, 0.28)`);
  grad.addColorStop(1, 'rgba(7, 11, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Ion concentration particles: in native pH mode, lower pH = more [H+] ions; in ratio mode, higher step = more ions
  const densityFrac = isRatioMode ? norm : 1 - norm;
  const count = Math.floor(8 + densityFrac * 34);
  for (let i = 0; i < count; i++) {
    const seed = i * 13.37;
    const px = x + 12 + (((seed * 41.7 + time * (22 + (i % 5) * 9)) % (w - 24) + (w - 24)) % (w - 24));
    const py = y + 12 + ((Math.sin(time * 1.8 + seed) * 0.5 + 0.5) * (h - 24));
    const r = 2.2 + (i % 3) * 1.1;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = surge > 0.2 ? '#FF80AB' : `hsla(${hue}, 95%, 64%, 0.85)`;
    ctx.fill();
  }

  // Colorimetric pH indicator bar along bottom
  const barY = y + h - 10;
  const barGrad = ctx.createLinearGradient(x + 10, barY, x + w - 10, barY);
  barGrad.addColorStop(0, '#FF3D00');
  barGrad.addColorStop(0.25, '#FFB300');
  barGrad.addColorStop(0.5, '#00E676');
  barGrad.addColorStop(0.75, '#00B0FF');
  barGrad.addColorStop(1, '#7C4DFF');
  ctx.fillStyle = barGrad;
  ctx.globalAlpha = 0.65;
  ctx.fillRect(x + 10, barY, w - 20, 4);
  ctx.globalAlpha = 1;

  // Marker triangle on pH bar
  const mx = x + 10 + norm * (w - 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(mx, barY - 2);
  ctx.lineTo(mx - 4, barY - 8);
  ctx.lineTo(mx + 4, barY - 8);
  ctx.closePath();
  ctx.fill();
}

function drawSeismograph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  norm: number,
  time: number,
  surge: number
): void {
  const cy = y + h * 0.5;
  // Exponentially scaled seismic jitter (clamped cleanly inside bay)
  const amp = h * (0.04 + 0.39 * Math.pow(norm, 1.15));

  ctx.save();
  // Baseline reference
  ctx.strokeStyle = 'rgba(255, 179, 0, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, cy);
  ctx.lineTo(x + w, cy);
  ctx.stroke();

  // Scrolling jagged seismograph trace
  ctx.strokeStyle = surge > 0.2 ? '#FF5252' : '#FFB300';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const scroll = time * 110;
  for (let px = 0; px <= w; px += 3) {
    const sample = px + scroll;
    // Envelope bursts so it looks like real P-wave / S-wave seismic tremors
    const burst = 0.35 + 0.65 * Math.pow(Math.sin(sample * 0.018), 2);
    const tremor =
      Math.sin(sample * 0.23) * 0.55 +
      Math.sin(sample * 0.57) * 0.3 +
      Math.sin(sample * 1.13) * 0.15;
    const surgeKick = surge > 0 ? Math.sin(sample * 0.9) * 10 * surge : 0;
    const sy = cy + tremor * amp * burst + surgeKick;
    if (px === 0) ctx.moveTo(x + px, sy);
    else ctx.lineTo(x + px, sy);
  }
  ctx.stroke();

  // Stylus head dot at right edge
  const headX = x + w - 12;
  ctx.fillStyle = '#FFE082';
  ctx.beginPath();
  ctx.arc(headX, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
