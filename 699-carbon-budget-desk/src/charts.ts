import {
  AFFORDABLE_COST,
  END_YEAR,
  IDEAL_TEMP_C,
  PROTEST_COST,
  START_YEAR,
  TARGET_TEMP_C,
  YEAR_COUNT,
} from './sim';
import type { EnergyYearPoint, SimSnapshot } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export class DashboardCharts {
  private energyCanvas: HTMLCanvasElement;
  private tempCanvas: HTMLCanvasElement;
  private tempDialCanvas: HTMLCanvasElement;
  private costGaugeCanvas: HTMLCanvasElement;
  private budgetGaugeCanvas: HTMLCanvasElement;

  private displaySeries: EnergyYearPoint[] = [];
  private displayTemp2100 = 3.2;
  private displayCost = 136;
  private displayBudget = 78;

  private hoverEnergyIdx: number | null = null;
  private hoverTempIdx: number | null = null;

  constructor(elements: {
    energyCanvas: HTMLCanvasElement;
    tempCanvas: HTMLCanvasElement;
    tempDialCanvas: HTMLCanvasElement;
    costGaugeCanvas: HTMLCanvasElement;
    budgetGaugeCanvas: HTMLCanvasElement;
  }) {
    this.energyCanvas = elements.energyCanvas;
    this.tempCanvas = elements.tempCanvas;
    this.tempDialCanvas = elements.tempDialCanvas;
    this.costGaugeCanvas = elements.costGaugeCanvas;
    this.budgetGaugeCanvas = elements.budgetGaugeCanvas;

    this.bindHover(this.energyCanvas, (idx) => {
      this.hoverEnergyIdx = idx;
    });
    this.bindHover(this.tempCanvas, (idx) => {
      this.hoverTempIdx = idx;
    });
  }

  private bindHover(
    canvas: HTMLCanvasElement,
    setter: (idx: number | null) => void
  ): void {
    const updateFromClientX = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      const padL = 44;
      const padR = 16;
      const x = clientX - rect.left;
      const plotW = Math.max(1, rect.width - padL - padR);
      const frac = clamp((x - padL) / plotW, 0, 1);
      setter(Math.round(frac * (YEAR_COUNT - 1)));
    };

    canvas.addEventListener('pointermove', (e) => {
      updateFromClientX(e.clientX);
    });
    canvas.addEventListener('pointerleave', () => setter(null));
    canvas.addEventListener('pointerdown', (e) => {
      updateFromClientX(e.clientX);
    });
  }

  private setupCanvas(canvas: HTMLCanvasElement): {
    ctx: CanvasRenderingContext2D;
    w: number;
    h: number;
  } | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: rect.width, h: rect.height };
  }

  public render(snap: SimSnapshot, dt: number): void {
    const smooth = clamp(dt * 12, 0.08, 1);

    if (this.displaySeries.length !== snap.series.length) {
      this.displaySeries = snap.series.map((p) => ({ ...p }));
      this.displayTemp2100 = snap.projectedTemp2100;
      this.displayCost = snap.householdCost;
      this.displayBudget = snap.budgetReserve;
    } else {
      for (let i = 0; i < snap.series.length; i++) {
        const dst = this.displaySeries[i];
        const src = snap.series[i];
        dst.coal = lerp(dst.coal, src.coal, smooth);
        dst.oil = lerp(dst.oil, src.oil, smooth);
        dst.gas = lerp(dst.gas, src.gas, smooth);
        dst.nuclearHydro = lerp(dst.nuclearHydro, src.nuclearHydro, smooth);
        dst.renewables = lerp(dst.renewables, src.renewables, smooth);
        dst.totalEnergy = lerp(dst.totalEnergy, src.totalEnergy, smooth);
        dst.temperatureC = lerp(dst.temperatureC, src.temperatureC, smooth);
        dst.netEmissionsGt = lerp(dst.netEmissionsGt, src.netEmissionsGt, smooth);
        dst.forestSinkGt = lerp(dst.forestSinkGt, src.forestSinkGt, smooth);
      }
      this.displayTemp2100 = lerp(this.displayTemp2100, snap.projectedTemp2100, smooth);
      this.displayCost = lerp(this.displayCost, snap.householdCost, smooth);
      this.displayBudget = lerp(this.displayBudget, snap.budgetReserve, smooth);
    }

    this.drawEnergyChart(snap);
    this.drawTempChart(snap);
    this.drawTempDial(snap);
    this.drawCostGauge(snap);
    this.drawBudgetGauge(snap);
  }

  private drawEnergyChart(snap: SimSnapshot): void {
    const surface = this.setupCanvas(this.energyCanvas);
    if (!surface || this.displaySeries.length === 0) return;
    const { ctx, w, h } = surface;

    ctx.clearRect(0, 0, w, h);

    const padL = 44;
    const padR = 16;
    const padT = 14;
    const padB = 26;
    const plotW = Math.max(10, w - padL - padR);
    const plotH = Math.max(10, h - padT - padB);
    const maxY = 1000;

    const xOf = (idx: number) => padL + (idx / (YEAR_COUNT - 1)) * plotW;
    const yOf = (val: number) => padT + plotH - clamp(val / maxY, 0, 1) * plotH;

    // Subtle horizontal gridlines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    ctx.font = '600 10px "SpaceMono", monospace';
    ctx.fillStyle = '#7c8da6';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let v = 0; v <= 1000; v += 250) {
      const y = yOf(v);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillText(String(v), padL - 7, y);
    }

    // Stacked layers bottom-to-top: Coal -> Oil -> Gas -> Nuclear/Hydro -> Renewables
    const layers: {
      key: keyof Pick<
        EnergyYearPoint,
        'coal' | 'oil' | 'gas' | 'nuclearHydro' | 'renewables'
      >;
      label: string;
      topColor: string;
      botColor: string;
      stroke: string;
    }[] = [
      {
        key: 'coal',
        label: 'Coal',
        topColor: 'rgba(100, 116, 139, 0.88)',
        botColor: 'rgba(51, 65, 85, 0.82)',
        stroke: '#94a3b8',
      },
      {
        key: 'oil',
        label: 'Oil',
        topColor: 'rgba(249, 115, 22, 0.84)',
        botColor: 'rgba(194, 65, 12, 0.72)',
        stroke: '#fb923c',
      },
      {
        key: 'gas',
        label: 'Nat Gas',
        topColor: 'rgba(250, 204, 21, 0.80)',
        botColor: 'rgba(202, 138, 4, 0.65)',
        stroke: '#fde047',
      },
      {
        key: 'nuclearHydro',
        label: 'Nuclear/Hydro',
        topColor: 'rgba(129, 140, 248, 0.84)',
        botColor: 'rgba(79, 70, 229, 0.68)',
        stroke: '#a5b4fc',
      },
      {
        key: 'renewables',
        label: 'Renewables',
        topColor: 'rgba(34, 211, 238, 0.90)',
        botColor: 'rgba(16, 185, 129, 0.72)',
        stroke: '#67e8f9',
      },
    ];

    const prevTop = new Float32Array(YEAR_COUNT);
    const nextTop = new Float32Array(YEAR_COUNT);

    for (const layer of layers) {
      for (let i = 0; i < YEAR_COUNT; i++) {
        nextTop[i] = prevTop[i] + this.displaySeries[i][layer.key];
      }

      const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      grad.addColorStop(0, layer.topColor);
      grad.addColorStop(1, layer.botColor);

      ctx.beginPath();
      ctx.moveTo(xOf(0), yOf(nextTop[0]));
      for (let i = 1; i < YEAR_COUNT; i++) {
        ctx.lineTo(xOf(i), yOf(nextTop[i]));
      }
      for (let i = YEAR_COUNT - 1; i >= 0; i--) {
        ctx.lineTo(xOf(i), yOf(prevTop[i]));
      }
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Crisp top contour line
      ctx.beginPath();
      ctx.moveTo(xOf(0), yOf(nextTop[0]));
      for (let i = 1; i < YEAR_COUNT; i++) {
        ctx.lineTo(xOf(i), yOf(nextTop[i]));
      }
      ctx.strokeStyle = layer.stroke;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      prevTop.set(nextTop);
    }

    // X-axis year ticks
    ctx.fillStyle = '#8fa3bf';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let yr = 2020; yr <= 2100; yr += 20) {
      const idx = yr - START_YEAR;
      const x = xOf(idx);
      ctx.fillText(String(yr), x, padT + plotH + 7);
    }

    // Live simulation year vertical cursor
    const liveIdx = clamp(snap.year - START_YEAR, 0, YEAR_COUNT - 1);
    const liveX = xOf(liveIdx);
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(liveX, padT);
    ctx.lineTo(liveX, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small year pill at top of cursor
    const yrLabel = String(Math.floor(snap.year));
    const pillW = 36;
    const pillX = clamp(liveX - pillW / 2, padL, w - padR - pillW);
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(pillX, padT + 2, pillW, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '700 9px "SpaceMono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(yrLabel, pillX + pillW / 2, padT + 10);
    ctx.restore();

    // Stall badge when Emergency Budget Cuts active
    if (snap.renewablesStalledYears > 0) {
      ctx.save();
      const bx = padL + 8;
      const by = padT + 22;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, 186, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fecaca';
      ctx.font = '700 10px "ChakraPetch", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `BUDGET CUT: RENEWABLES STALLED (${Math.ceil(snap.renewablesStalledYears)}y)`,
        bx + 7,
        by + 10
      );
      ctx.restore();
    }

    // Hover inspection tooltip
    if (this.hoverEnergyIdx !== null) {
      const idx = clamp(this.hoverEnergyIdx, 0, YEAR_COUNT - 1);
      const pt = snap.series[idx];
      const hx = xOf(idx);

      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, padT);
      ctx.lineTo(hx, padT + plotH);
      ctx.stroke();

      const tipW = 132;
      const tipH = 88;
      const tipX = hx + 10 + tipW > w - padR ? hx - tipW - 10 : hx + 10;
      const tipY = padT + 8;

      ctx.fillStyle = 'rgba(7, 13, 24, 0.94)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(tipX, tipY, tipW, tipH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`${pt.year} • ${Math.round(pt.totalEnergy)} EJ`, tipX + 8, tipY + 6);

      const rows: [string, number, string][] = [
        ['Renew', pt.renewables, '#22d3ee'],
        ['Nuc/Hyd', pt.nuclearHydro, '#818cf8'],
        ['Gas', pt.gas, '#facc15'],
        ['Oil', pt.oil, '#fb923c'],
        ['Coal', pt.coal, '#94a3b8'],
      ];
      ctx.font = '600 9.5px "SpaceMono", monospace';
      rows.forEach(([name, val, col], rIdx) => {
        const ry = tipY + 21 + rIdx * 12.5;
        ctx.fillStyle = col;
        ctx.fillRect(tipX + 8, ry + 2, 6, 6);
        ctx.fillStyle = '#cbd5e1';
        ctx.textAlign = 'left';
        ctx.fillText(name, tipX + 18, ry);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(`${Math.round(val)}`, tipX + tipW - 8, ry);
      });
      ctx.restore();
    }
  }

  private drawTempChart(snap: SimSnapshot): void {
    const surface = this.setupCanvas(this.tempCanvas);
    if (!surface || this.displaySeries.length === 0) return;
    const { ctx, w, h } = surface;

    ctx.clearRect(0, 0, w, h);

    const padL = 44;
    const padR = 54;
    const padT = 14;
    const padB = 24;
    const plotW = Math.max(10, w - padL - padR);
    const plotH = Math.max(10, h - padT - padB);
    const minT = 1.0;
    const maxT = 3.8;

    const xOf = (idx: number) => padL + (idx / (YEAR_COUNT - 1)) * plotW;
    const yOf = (temp: number) =>
      padT + plotH - clamp((temp - minT) / (maxT - minT), 0, 1) * plotH;

    // Safe target band (1.5°C - 2.0°C)
    const y2 = yOf(TARGET_TEMP_C);
    const y15 = yOf(IDEAL_TEMP_C);
    const bandGrad = ctx.createLinearGradient(0, y2, 0, y15);
    bandGrad.addColorStop(0, 'rgba(34, 211, 238, 0.14)');
    bandGrad.addColorStop(1, 'rgba(16, 185, 129, 0.18)');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(padL, y2, plotW, y15 - y2);

    // Horizontal gridlines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    ctx.font = '600 10px "SpaceMono", monospace';
    ctx.fillStyle = '#7c8da6';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    const degStep = plotH < 78 ? [1.0, 2.0, 3.0] : [1.0, 1.5, 2.0, 2.5, 3.0, 3.5];
    for (const deg of degStep) {
      const y = yOf(deg);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillText(`+${deg.toFixed(1)}°`, padL - 6, y);
    }

    // 2.0°C Target Threshold Line
    ctx.save();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, y2);
    ctx.lineTo(w - padR, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#22d3ee';
    ctx.font = '700 9.5px "ChakraPetch", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('2.0°C TARGET', padL + 6, y2 - 8);
    ctx.restore();

    // Baseline ghost trajectory (+3.2°C)
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    for (let i = 0; i < YEAR_COUNT; i++) {
      const x = xOf(i);
      const y = yOf(this.displaySeries[i].baselineTempC);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    const baseEndY = yOf(this.displaySeries[YEAR_COUNT - 1].baselineTempC);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 9px "SpaceMono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('Base', w - padR + 5, baseEndY);
    ctx.restore();

    // Active policy trajectory line + subtle fill under curve
    const endTemp = this.displayTemp2100;
    const lineColor =
      endTemp < 1.85
        ? '#34d399'
        : endTemp < TARGET_TEMP_C
          ? '#22d3ee'
          : endTemp < 2.55
            ? '#fbbf24'
            : '#f87171';

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(xOf(0), yOf(this.displaySeries[0].temperatureC));
    for (let i = 1; i < YEAR_COUNT; i++) {
      ctx.lineTo(xOf(i), yOf(this.displaySeries[i].temperatureC));
    }
    ctx.lineTo(xOf(YEAR_COUNT - 1), padT + plotH);
    ctx.lineTo(xOf(0), padT + plotH);
    ctx.closePath();
    const fillGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    fillGrad.addColorStop(
      0,
      endTemp < TARGET_TEMP_C ? 'rgba(34, 211, 238, 0.22)' : 'rgba(248, 113, 113, 0.20)'
    );
    fillGrad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = fillGrad;
    ctx.fill();

    // Glowing stroke
    ctx.beginPath();
    for (let i = 0; i < YEAR_COUNT; i++) {
      const x = xOf(i);
      const y = yOf(this.displaySeries[i].temperatureC);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2.6;
    ctx.shadowColor = lineColor;
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.restore();

    // End-of-century readout badge on right margin
    const endY = clamp(yOf(endTemp), padT + 8, padT + plotH - 8);
    ctx.fillStyle = lineColor;
    ctx.beginPath();
    ctx.arc(xOf(YEAR_COUNT - 1), endY, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 11px "SpaceMono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = lineColor;
    ctx.fillText(`+${endTemp.toFixed(2)}°`, w - padR + 5, endY);

    // Live simulation year marker
    const liveIdx = clamp(Math.floor(snap.year - START_YEAR), 0, YEAR_COUNT - 1);
    const liveX = xOf(snap.year - START_YEAR);
    const liveY = yOf(this.displaySeries[liveIdx].temperatureC);

    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(liveX, padT);
    ctx.lineTo(liveX, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(liveX, liveY, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // X-axis labels
    ctx.fillStyle = '#8fa3bf';
    ctx.font = '600 10px "SpaceMono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let yr = 2020; yr <= 2100; yr += 20) {
      ctx.fillText(String(yr), xOf(yr - START_YEAR), padT + plotH + 6);
    }

    // Hover readout
    if (this.hoverTempIdx !== null) {
      const idx = clamp(this.hoverTempIdx, 0, YEAR_COUNT - 1);
      const pt = snap.series[idx];
      const hx = xOf(idx);
      const hy = yOf(this.displaySeries[idx].temperatureC);
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, padT);
      ctx.lineTo(hx, padT + plotH);
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(hx, hy, 3.5, 0, Math.PI * 2);
      ctx.fill();

      const label = `${pt.year}: +${pt.temperatureC.toFixed(2)}°C (${pt.netEmissionsGt.toFixed(1)} Gt)`;
      ctx.font = '700 9.5px "SpaceMono", monospace';
      const tw = ctx.measureText(label).width + 14;
      const tx = clamp(hx - tw / 2, padL + 2, w - padR - tw - 2);
      const ty = padT + 4;
      ctx.fillStyle = 'rgba(7, 13, 24, 0.94)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, tx + 7, ty + 9);
      ctx.restore();
    }
  }

  private drawTempDial(snap: SimSnapshot): void {
    const surface = this.setupCanvas(this.tempDialCanvas);
    if (!surface) return;
    const { ctx, w, h } = surface;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h * 0.56;
    const r = Math.min(w * 0.34, h * 0.44);
    const startA = Math.PI * 0.84;
    const endA = Math.PI * 2.16;
    const sweep = endA - startA;

    const minT = 1.2;
    const maxT = 3.6;
    const frac = clamp((this.displayTemp2100 - minT) / (maxT - minT), 0, 1);
    const targetFrac = (TARGET_TEMP_C - minT) / (maxT - minT);

    // Track
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(4.5, r * 0.21);
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.95)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, endA);
    ctx.stroke();

    // Colored value arc
    const color =
      this.displayTemp2100 < 1.85
        ? '#34d399'
        : this.displayTemp2100 < TARGET_TEMP_C
          ? '#22d3ee'
          : this.displayTemp2100 < 2.55
            ? '#fbbf24'
            : '#f87171';

    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, startA + sweep * frac);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 2.0°C Threshold tick
    const tAngle = startA + sweep * targetFrac;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(tAngle) * (r - 4.5), cy + Math.sin(tAngle) * (r - 4.5));
    ctx.lineTo(cx + Math.cos(tAngle) * (r + 4.5), cy + Math.sin(tAngle) * (r + 4.5));
    ctx.stroke();

    // Center readout
    ctx.fillStyle = color;
    ctx.font = `700 ${Math.max(11, Math.round(r * 0.50))}px "SpaceMono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`+${this.displayTemp2100.toFixed(2)}°`, cx, cy - 1);

    ctx.fillStyle = snap.under2C ? '#34d399' : '#94a3b8';
    ctx.font = '700 8.5px "ChakraPetch", sans-serif';
    ctx.textBaseline = 'bottom';
    ctx.fillText(snap.under2C ? 'UNDER 2.0°C' : '2100 TARGET <2.0°', cx, h - 1);
  }

  private drawCostGauge(snap: SimSnapshot): void {
    const surface = this.setupCanvas(this.costGaugeCanvas);
    if (!surface) return;
    const { ctx, w, h } = surface;
    ctx.clearRect(0, 0, w, h);

    const padX = 6;
    const barY = h * 0.48;
    const barH = 9;
    const barW = Math.max(20, w - padX * 2);

    const minC = 85;
    const maxC = 245;
    const frac = clamp((this.displayCost - minC) / (maxC - minC), 0, 1);
    const threshFrac = (AFFORDABLE_COST - minC) / (maxC - minC);
    const protestFrac = (PROTEST_COST - minC) / (maxC - minC);

    // Top row: value + status
    const color =
      this.displayCost <= AFFORDABLE_COST
        ? '#34d399'
        : this.displayCost < PROTEST_COST
          ? '#fbbf24'
          : '#f87171';

    const compact = w < 125;
    ctx.font = `700 ${compact ? 11.5 : 13.5}px "SpaceMono", monospace`;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`$${Math.round(this.displayCost)}/mo`, padX, 2);

    if (!compact || snap.protestFlashTimer > 0) {
      ctx.font = '700 9px "ChakraPetch", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = snap.protestFlashTimer > 0 ? '#fca5a5' : '#94a3b8';
      ctx.fillText(
        snap.protestFlashTimer > 0
          ? 'PROTEST!'
          : this.displayCost <= AFFORDABLE_COST
            ? 'AFFORDABLE'
            : 'STRAIN',
        w - padX,
        4
      );
    }

    // Bar background
    ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
    ctx.beginPath();
    ctx.roundRect(padX, barY, barW, barH, 5);
    ctx.fill();

    // Danger zone tint
    const px = padX + barW * protestFrac;
    ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
    ctx.beginPath();
    ctx.roundRect(px, barY, padX + barW - px, barH, [0, 5, 5, 0]);
    ctx.fill();

    // Active fill
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(padX, barY, Math.max(6, barW * frac), barH, 5);
    ctx.fill();

    // $185 affordability marker
    const tx = padX + barW * threshFrac;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(tx, barY - 2);
    ctx.lineTo(tx, barY + barH + 2);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 8.5px "SpaceMono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('$185 max', tx, barY + barH + 3);
  }

  private drawBudgetGauge(snap: SimSnapshot): void {
    const surface = this.setupCanvas(this.budgetGaugeCanvas);
    if (!surface) return;
    const { ctx, w, h } = surface;
    ctx.clearRect(0, 0, w, h);

    const padX = 6;
    const barY = h * 0.48;
    const barH = 9;
    const barW = Math.max(20, w - padX * 2);

    const frac = clamp(this.displayBudget / 100, 0, 1);
    const color =
      snap.renewablesStalledYears > 0 || this.displayBudget < 15
        ? '#f87171'
        : this.displayBudget < 35
          ? '#fbbf24'
          : '#38bdf8';

    ctx.font = '700 13.5px "SpaceMono", monospace';
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${Math.round(this.displayBudget)}%`, padX, 2);

    const deltaSign = snap.budgetDeltaPerYear >= 0 ? '+' : '';
    ctx.font = '600 9.5px "SpaceMono", monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = snap.budgetDeltaPerYear >= 0 ? '#34d399' : '#fbbf24';
    ctx.fillText(`${deltaSign}${snap.budgetDeltaPerYear.toFixed(1)}/y`, w - padX, 4);

    // Segmented cells (10 segments)
    const segs = 10;
    const gap = 2.5;
    const segW = (barW - gap * (segs - 1)) / segs;
    const filledSegs = frac * segs;

    for (let i = 0; i < segs; i++) {
      const sx = padX + i * (segW + gap);
      const fillAmt = clamp(filledSegs - i, 0, 1);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
      ctx.beginPath();
      ctx.roundRect(sx, barY, segW, barH, 2.5);
      ctx.fill();

      if (fillAmt > 0.05) {
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.35 + 0.65 * fillAmt;
        ctx.beginPath();
        ctx.roundRect(sx, barY, segW * fillAmt, barH, 2.5);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    ctx.fillStyle = snap.renewablesStalledYears > 0 ? '#fca5a5' : '#94a3b8';
    ctx.font = '600 8.5px "ChakraPetch", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      snap.renewablesStalledYears > 0 ? 'STALLED — CUT SPEND' : 'SUBSIDY RESERVE',
      padX,
      barY + barH + 3
    );
  }
}
