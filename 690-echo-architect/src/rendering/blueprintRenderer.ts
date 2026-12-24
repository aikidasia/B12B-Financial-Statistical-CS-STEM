import type {
  AcousticAnalysis,
  ActivePulse,
  PanelType,
  PlacedPanel,
  Vec2,
  VenueConfig,
} from '../types';
import { PANEL_SPECS } from '../simulation/venues';
import { panelEndpoints } from '../simulation/acoustics';

export interface ViewportTransform {
  scale: number;     // pixels per meter
  offsetX: number;   // world (0,0) -> screen X
  offsetY: number;   // world (0,0) -> screen Y
  width: number;
  height: number;
}

export interface RenderOptions {
  venue: VenueConfig;
  panels: PlacedPanel[];
  analysis: AcousticAnalysis;
  pulse: ActivePulse;
  timeSec: number;
  heatMapVisible: boolean;
  selectedPanelId: string | null;
  hoverGhost: {
    type: PanelType;
    x: number;
    y: number;
    angleRad: number;
    valid: boolean;
  } | null;
  isTitleMode: boolean;
}

export class BlueprintRenderer {
  private heatCanvas: HTMLCanvasElement;
  private heatCtx: CanvasRenderingContext2D;
  private lastHeatRef: Float32Array | null = null;

  constructor() {
    this.heatCanvas = document.createElement('canvas');
    this.heatCanvas.width = 42;
    this.heatCanvas.height = 22;
    const ctx = this.heatCanvas.getContext('2d');
    if (!ctx) throw new Error('Failed to create offscreen heatmap context');
    this.heatCtx = ctx;
  }

  computeTransform(
    canvasW: number,
    canvasH: number,
    venue: VenueConfig,
    isTitleMode: boolean
  ): ViewportTransform {
    const hasLeftRoom = venue.rumbleSources.some((r) => r.roomRect.x < 0);
    const hasRightRoom = venue.rumbleSources.some((r) => r.roomRect.x >= venue.widthM);
    const extraLeftM = hasLeftRoom ? 4.0 : 1.0;
    const extraRightM = hasRightRoom ? 3.8 : 1.2;
    const totalW = venue.widthM + extraLeftM + extraRightM;
    const totalH = venue.heightM + 1.4;

    const topPad = isTitleMode ? 48 : canvasH < 460 ? 68 : 116;
    const bottomPad = isTitleMode ? 48 : canvasH < 460 ? 74 : 100;
    const sidePad = canvasW < 700 ? 16 : 36;

    const availW = Math.max(200, canvasW - sidePad * 2);
    const availH = Math.max(160, canvasH - topPad - bottomPad);

    const scale = Math.min(availW / totalW, availH / totalH);
    const drawnW = totalW * scale;
    const drawnH = totalH * scale;

    const offsetX = (canvasW - drawnW) * 0.5 + extraLeftM * scale;
    const offsetY = topPad + (availH - drawnH) * 0.5 + 0.6 * scale;

    return { scale, offsetX, offsetY, width: canvasW, height: canvasH };
  }

  worldToScreen(p: Vec2, tf: ViewportTransform): Vec2 {
    return {
      x: tf.offsetX + p.x * tf.scale,
      y: tf.offsetY + p.y * tf.scale,
    };
  }

  screenToWorld(sx: number, sy: number, tf: ViewportTransform): Vec2 {
    return {
      x: (sx - tf.offsetX) / tf.scale,
      y: (sy - tf.offsetY) / tf.scale,
    };
  }

  private updateHeatTexture(analysis: AcousticAnalysis): void {
    const hm = analysis.heatMap;
    if (this.lastHeatRef === hm.db) return;
    this.lastHeatRef = hm.db;

    if (this.heatCanvas.width !== hm.cols || this.heatCanvas.height !== hm.rows) {
      this.heatCanvas.width = hm.cols;
      this.heatCanvas.height = hm.rows;
    }

    const img = this.heatCtx.createImageData(hm.cols, hm.rows);
    const data = img.data;

    for (let i = 0; i < hm.cols * hm.rows; i++) {
      const o = i * 4;
      if (!hm.inside[i]) {
        data[o + 3] = 0;
        continue;
      }

      const dbVal = hm.db[i];
      const late = hm.lateRatio[i];

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 150;

      if (late > 0.42 && dbVal > 64) {
        // Slap-back / hot echo interference -> Crimson / Magenta
        const t = Math.min(1, (late - 0.42) / 0.42);
        r = Math.round(235 + 20 * t);
        g = Math.round(72 - 22 * t);
        b = Math.round(130 + 100 * t);
        a = Math.round(125 + 65 * t);
      } else if (dbVal < 63.5) {
        // Dead spot -> Cool deep indigo/blue
        const t = Math.max(0, Math.min(1, (dbVal - 50) / 13.5));
        r = Math.round(18 + 24 * t);
        g = Math.round(48 + 75 * t);
        b = Math.round(150 + 85 * t);
        a = Math.round(155 - 30 * t);
      } else if (dbVal <= 79) {
        // Optimal clarity -> Emerald to warm gold
        const t = (dbVal - 63.5) / 15.5;
        r = Math.round(32 + 195 * t);
        g = Math.round(205 - 20 * t);
        b = Math.round(165 - 125 * t);
        a = 128;
      } else {
        // Very loud / near stage -> Warm gold to coral
        const t = Math.min(1, (dbVal - 79) / 10);
        r = Math.round(240 + 15 * t);
        g = Math.round(175 - 85 * t);
        b = Math.round(52 + 40 * t);
        a = 140;
      }

      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = a;
    }

    this.heatCtx.putImageData(img, 0, 0);
  }

  render(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    opts: RenderOptions
  ): void {
    const { venue, panels, analysis, pulse, timeSec, heatMapVisible, selectedPanelId, hoverGhost, isTitleMode } = opts;

    // 1. Deep slate architectural background
    ctx.fillStyle = '#0D131F';
    ctx.fillRect(0, 0, tf.width, tf.height);

    // Subtle radial blueprint vignette glow
    const bgGrad = ctx.createRadialGradient(
      tf.width * 0.45,
      tf.height * 0.5,
      40,
      tf.width * 0.5,
      tf.height * 0.5,
      Math.max(tf.width, tf.height) * 0.72
    );
    bgGrad.addColorStop(0, 'rgba(24, 46, 78, 0.34)');
    bgGrad.addColorStop(1, 'rgba(6, 10, 18, 0.45)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, tf.width, tf.height);

    // 2. Crisp Blueprint Grid & Meter Dimension Lines
    this.drawBlueprintGrid(ctx, tf, venue);

    // 3. Adjacent Rumble Rooms & Low-End Bleed Waves
    this.drawRumbleRooms(ctx, tf, venue, analysis, timeSec);

    // 4. Auditorium Interior Fill & Decibel Heat Map
    ctx.save();
    this.traceVenuePolygon(ctx, tf, venue.polygon);
    ctx.fillStyle = 'rgba(15, 25, 42, 0.88)';
    ctx.fill();
    ctx.clip();

    if (heatMapVisible) {
      this.updateHeatTexture(analysis);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = 0.62;
      ctx.drawImage(
        this.heatCanvas,
        tf.offsetX,
        tf.offsetY,
        venue.widthM * tf.scale,
        venue.heightM * tf.scale
      );
      ctx.restore();
    }

    // Subtle interior 1m reference crosshairs
    this.drawInteriorGrid(ctx, tf, venue);

    // 5. Tiered Seating Silhouettes & Stage Platform
    this.drawArchitectureInterior(ctx, tf, venue);

    // 6. Sound Rays & Animated Expanding Wave Fronts
    this.drawAcousticRaysAndPulse(ctx, tf, venue, analysis, pulse, timeSec);

    ctx.restore();

    // 7. Balcony Cantilever Slab (if present)
    if (venue.balconySlab) {
      this.drawBalconySlab(ctx, tf, venue.balconySlab);
    }

    // 8. Architectural Outer Walls & Bleed Wall Indicators
    this.drawVenueWalls(ctx, tf, venue, analysis, timeSec);

    // 9. Stage Transducer / Speaker Source
    this.drawStageSource(ctx, tf, venue, pulse, timeSec);

    // 10. Placed Acoustic Panels + Selection Gizmo
    for (const p of panels) {
      this.drawPanel(ctx, tf, venue, p, p.id === selectedPanelId, false);
    }

    // Hover placement ghost
    if (hoverGhost && !isTitleMode) {
      const ghostPanel: PlacedPanel = {
        id: '__ghost__',
        type: hoverGhost.type,
        x: hoverGhost.x,
        y: hoverGhost.y,
        angleRad: hoverGhost.angleRad,
        lengthM: PANEL_SPECS[hoverGhost.type].lengthM,
      };
      ctx.save();
      ctx.globalAlpha = hoverGhost.valid ? 0.68 : 0.28;
      this.drawPanel(ctx, tf, venue, ghostPanel, false, true);
      ctx.restore();
    }

    // 11. Listener Microphone Nodes (Audience Checkpoints)
    this.drawListeners(ctx, tf, venue, analysis, pulse, timeSec);

    // 12. Live Impulse Response Oscilloscope & Heat Map Legend (Gameplay mode)
    if (!isTitleMode) {
      this.drawImpulseOscilloscope(ctx, tf, analysis);
      if (heatMapVisible) {
        this.drawHeatMapLegend(ctx, tf);
      }
    }
  }

  private traceVenuePolygon(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    poly: Vec2[]
  ): void {
    ctx.beginPath();
    poly.forEach((pt, idx) => {
      const s = this.worldToScreen(pt, tf);
      if (idx === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.closePath();
  }

  private drawBlueprintGrid(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    venue: VenueConfig
  ): void {
    const step1m = tf.scale;
    const startX = tf.offsetX % step1m;
    const startY = tf.offsetY % step1m;

    ctx.save();
    // Minor 1m grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.055)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x < tf.width; x += step1m) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, tf.height);
    }
    for (let y = startY; y < tf.height; y += step1m) {
      ctx.moveTo(0, y);
      ctx.lineTo(tf.width, y);
    }
    ctx.stroke();

    // Major 5m architectural lines
    const step5m = tf.scale * 5;
    const startX5 = tf.offsetX % step5m;
    const startY5 = tf.offsetY % step5m;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.beginPath();
    for (let x = startX5; x < tf.width; x += step5m) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, tf.height);
    }
    for (let y = startY5; y < tf.height; y += step5m) {
      ctx.moveTo(0, y);
      ctx.lineTo(tf.width, y);
    }
    ctx.stroke();

    // Top architectural dimension line (0m .. widthM)
    const dimY = tf.offsetY + 0.45 * tf.scale;
    const leftX = tf.offsetX;
    const rightX = tf.offsetX + venue.widthM * tf.scale;

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.38)';
    ctx.fillStyle = 'rgba(148, 197, 242, 0.72)';
    ctx.font = '600 10px SpaceMono, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';

    ctx.beginPath();
    ctx.moveTo(leftX, dimY);
    ctx.lineTo(rightX, dimY);
    for (let m = 0; m <= venue.widthM; m += 4) {
      const tx = tf.offsetX + m * tf.scale;
      ctx.moveTo(tx, dimY - 4);
      ctx.lineTo(tx, dimY + 4);
      ctx.fillText(`${m}m`, tx, dimY - 6);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawInteriorGrid(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    venue: VenueConfig
  ): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let m = 2; m < venue.widthM; m += 2) {
      const x = tf.offsetX + m * tf.scale;
      ctx.moveTo(x, tf.offsetY);
      ctx.lineTo(x, tf.offsetY + venue.heightM * tf.scale);
    }
    for (let m = 2; m < venue.heightM; m += 2) {
      const y = tf.offsetY + m * tf.scale;
      ctx.moveTo(tf.offsetX, y);
      ctx.lineTo(tf.offsetX + venue.widthM * tf.scale, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawRumbleRooms(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    venue: VenueConfig,
    analysis: AcousticAnalysis,
    timeSec: number
  ): void {
    const intensity = Math.max(0, Math.min(1, (analysis.rumbleDb - 28) / 26));

    for (const src of venue.rumbleSources) {
      const rx = tf.offsetX + src.roomRect.x * tf.scale;
      const ry = tf.offsetY + src.roomRect.y * tf.scale;
      const rw = src.roomRect.w * tf.scale;
      const rh = src.roomRect.h * tf.scale;

      ctx.save();
      ctx.fillStyle =
        intensity > 0.25
          ? `rgba(190, 24, 65, ${0.12 + intensity * 0.14})`
          : 'rgba(20, 32, 52, 0.55)';
      ctx.strokeStyle =
        intensity > 0.25
          ? `rgba(251, 113, 133, ${0.35 + intensity * 0.45})`
          : 'rgba(125, 211, 252, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);

      // Diagonal architectural hatch inside adjacent room
      ctx.beginPath();
      ctx.rect(rx, ry, rw, rh);
      ctx.clip();
      ctx.strokeStyle =
        intensity > 0.25
          ? 'rgba(251, 113, 133, 0.14)'
          : 'rgba(125, 211, 252, 0.08)';
      ctx.lineWidth = 1;
      for (let d = -rh; d < rw + rh; d += 12) {
        ctx.moveTo(rx + d, ry);
        ctx.lineTo(rx + d - rh, ry + rh);
      }
      ctx.stroke();

      // Room label
      ctx.fillStyle = intensity > 0.25 ? '#FDA4AF' : '#8CA5C4';
      ctx.font = '700 10px SpaceMono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(src.label, rx + rw * 0.5, ry + rh * 0.44);
      ctx.font = '600 9px SpaceMono, monospace';
      ctx.fillText(
        intensity > 0.25 ? 'LOW-Hz BLEED' : 'ISOLATED',
        rx + rw * 0.5,
        ry + rh * 0.55
      );
      ctx.restore();

      // Pulsing low-end rumble wave arcs bleeding into the hall
      if (intensity > 0.12) {
        const origin = this.worldToScreen(src.pos, tf);
        const dirAngle = Math.atan2(src.normal.y, src.normal.x);
        ctx.save();
        for (let k = 0; k < 3; k++) {
          const phase = (timeSec * 0.85 + k * 0.33) % 1;
          const radiusPx = (0.6 + phase * 4.2) * tf.scale;
          const alpha = (1 - phase) * (0.25 + intensity * 0.55);
          ctx.strokeStyle = `rgba(251, 113, 133, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, radiusPx, dirAngle - 0.72, dirAngle + 0.72);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  private drawArchitectureInterior(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    venue: VenueConfig
  ): void {
    // Stage floor highlight
    const stageWall = venue.walls.find((w) => w.material === 'stage' && Math.abs(w.a.y - w.b.y) < 0.05);
    if (stageWall) {
      const a = this.worldToScreen(stageWall.a, tf);
      const b = this.worldToScreen(stageWall.b, tf);
      const x0 = Math.min(a.x, b.x);
      const w = Math.abs(b.x - a.x);
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.10)';
      ctx.fillRect(x0, a.y, w, tf.scale * 1.4);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.font = '700 10px SpaceMono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('STAGE', x0 + w * 0.5, a.y - 6);
      ctx.restore();
    }

    // Clean architectural seating silhouettes along seating tiers
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 197, 242, 0.36)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1.4;
    for (const tier of venue.seatingTiers) {
      const count = Math.max(3, Math.floor(Math.hypot(tier.x2 - tier.x1, tier.y2 - tier.y1) / 1.15));
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const wx = tier.x1 + (tier.x2 - tier.x1) * t;
        const wy = tier.y1 + (tier.y2 - tier.y1) * t;
        const s = this.worldToScreen({ x: wx, y: wy }, tf);
        const seatW = Math.max(5, tf.scale * 0.42);
        const seatH = Math.max(7, tf.scale * 0.58);
        ctx.beginPath();
        ctx.moveTo(s.x - seatW * 0.5, s.y);
        ctx.lineTo(s.x - seatW * 0.5, s.y - seatH * 0.45);
        ctx.lineTo(s.x + seatW * 0.45, s.y - seatH * 0.45);
        ctx.lineTo(s.x + seatW * 0.45, s.y - seatH);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawBalconySlab(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    slab: Vec2[]
  ): void {
    ctx.save();
    this.traceVenuePolygon(ctx, tf, slab);
    ctx.fillStyle = '#182438';
    ctx.fill();
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  private drawVenueWalls(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    venue: VenueConfig,
    analysis: AcousticAnalysis,
    timeSec: number
  ): void {
    const rumbleHigh = analysis.rumbleDb > venue.targets.maxRumbleDb;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const w of venue.walls) {
      const a = this.worldToScreen(w.a, tf);
      const b = this.worldToScreen(w.b, tf);

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);

      if (w.material === 'bleed' && rumbleHigh) {
        const pulseGlow = 0.65 + 0.35 * Math.sin(timeSec * 6.5);
        ctx.strokeStyle = `rgba(251, 113, 133, ${pulseGlow.toFixed(2)})`;
        ctx.lineWidth = 4;
      } else if (w.material === 'seating') {
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 3;
      } else if (w.material === 'stage') {
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3;
      } else {
        ctx.strokeStyle = '#7DD3FC';
        ctx.lineWidth = 3;
      }
      ctx.stroke();

      // Subtle mountable surface tick hint on concrete/bleed walls
      if (w.mountable) {
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }

  private drawAcousticRaysAndPulse(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    venue: VenueConfig,
    analysis: AcousticAnalysis,
    pulse: ActivePulse,
    timeSec: number
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Subtle persistent blueprint ray paths (so player sees reflection geometry live)
    for (const ray of analysis.rays) {
      const a = this.worldToScreen(ray.a, tf);
      const b = this.worldToScreen(ray.b, tf);

      let stroke: string;
      let width = 1.1;
      if (ray.slapBackFlag) {
        const blink = 0.45 + 0.35 * Math.sin(timeSec * 5.2);
        stroke = `rgba(251, 113, 133, ${blink.toFixed(2)})`;
        width = 1.9;
      } else if (ray.bounce === 0) {
        stroke = `rgba(56, 189, 248, ${(0.12 + ray.energy * 0.14).toFixed(2)})`;
      } else if (ray.diffused) {
        stroke = `rgba(251, 191, 36, ${(0.14 + ray.energy * 0.28).toFixed(2)})`;
        width = 1.25;
      } else {
        stroke = `rgba(52, 211, 153, ${(0.10 + ray.energy * 0.22).toFixed(2)})`;
      }

      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // 2. Animated Expanding Circular Wave Fronts & Traveling Ray Packets
    if (pulse.active) {
      const src = this.worldToScreen(venue.stageSource, tf);
      const minRad = (venue.emitAngleMinDeg * Math.PI) / 180;
      const maxRad = (venue.emitAngleMaxDeg * Math.PI) / 180;

      // Three nested expanding wave arcs from stage
      for (let ring = 0; ring < 3; ring++) {
        const ringDist = pulse.waveDistM - ring * 1.4;
        if (ringDist <= 0.1 || ringDist > venue.widthM * 1.15) continue;
        const fade = Math.max(0, 1 - ringDist / (venue.widthM * 1.15));
        ctx.strokeStyle = `rgba(56, 189, 248, ${(fade * (0.62 - ring * 0.16)).toFixed(3)})`;
        ctx.lineWidth = 2.6 - ring * 0.6;
        ctx.beginPath();
        ctx.arc(src.x, src.y, ringDist * tf.scale, minRad, maxRad);
        ctx.stroke();
      }

      // Luminous sound packets racing along each traced ray segment
      const tailM = 3.2;
      for (const ray of analysis.rays) {
        if (pulse.waveDistM < ray.startDistM) continue;
        if (pulse.waveDistM - tailM > ray.endDistM) continue;

        const segLen = Math.max(0.001, ray.endDistM - ray.startDistM);
        const tHead = Math.min(1, (pulse.waveDistM - ray.startDistM) / segLen);
        const tTail = Math.max(0, (pulse.waveDistM - tailM - ray.startDistM) / segLen);

        const hx = ray.a.x + (ray.b.x - ray.a.x) * tHead;
        const hy = ray.a.y + (ray.b.y - ray.a.y) * tHead;
        const tx = ray.a.x + (ray.b.x - ray.a.x) * tTail;
        const ty = ray.a.y + (ray.b.y - ray.a.y) * tTail;

        const sh = this.worldToScreen({ x: hx, y: hy }, tf);
        const st = this.worldToScreen({ x: tx, y: ty }, tf);

        const alpha = Math.min(1, ray.energy * 1.15);
        let colorCore: string;
        if (ray.slapBackFlag) {
          colorCore = `rgba(255, 92, 148, ${alpha.toFixed(2)})`;
        } else if (ray.diffused) {
          colorCore = `rgba(253, 224, 71, ${alpha.toFixed(2)})`;
        } else if (ray.bounce === 0) {
          colorCore = `rgba(125, 211, 252, ${alpha.toFixed(2)})`;
        } else {
          colorCore = `rgba(52, 211, 153, ${alpha.toFixed(2)})`;
        }

        const grad = ctx.createLinearGradient(st.x, st.y, sh.x, sh.y);
        grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        grad.addColorStop(1, colorCore);

        ctx.strokeStyle = grad;
        ctx.lineWidth = ray.slapBackFlag ? 3.2 : 2.3;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(sh.x, sh.y);
        ctx.stroke();

        // Spark ripple right when the ray hits a surface
        if (Math.abs(pulse.waveDistM - ray.endDistM) < 0.7 && ray.energy > 0.16) {
          const hitS = this.worldToScreen(ray.b, tf);
          ctx.fillStyle = colorCore;
          ctx.beginPath();
          ctx.arc(hitS.x, hitS.y, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  private drawStageSource(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    venue: VenueConfig,
    pulse: ActivePulse,
    timeSec: number
  ): void {
    const s = this.worldToScreen(venue.stageSource, tf);
    const pulseScale = pulse.active && pulse.waveDistM < 4 ? 1 + (1 - pulse.waveDistM / 4) * 0.45 : 1 + Math.sin(timeSec * 3.2) * 0.06;

    ctx.save();
    // Outer halo
    const grad = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, 24 * pulseScale);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.75)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 24 * pulseScale, 0, Math.PI * 2);
    ctx.fill();

    // Speaker transducer diamond/cone icon
    ctx.fillStyle = '#0D131F';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Label
    ctx.fillStyle = '#7DD3FC';
    ctx.font = '700 10px SpaceMono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SOURCE', s.x, s.y - 14);
    ctx.restore();
  }

  private drawPanel(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    venue: VenueConfig,
    panel: PlacedPanel,
    selected: boolean,
    isGhost: boolean
  ): void {
    const spec = PANEL_SPECS[panel.type];
    const center = this.worldToScreen({ x: panel.x, y: panel.y }, tf);
    const lenPx = panel.lengthM * tf.scale;
    const thickPx = Math.max(8, spec.thicknessM * tf.scale);

    // Draw twin steel suspension cables up to the ceiling for Ceiling Baffles
    if (panel.type === 'baffle') {
      const { a, b } = panelEndpoints(panel);
      const sa = this.worldToScreen(a, tf);
      const sb = this.worldToScreen(b, tf);
      const ceilY = tf.offsetY + venue.walls[0].a.y * tf.scale;
      ctx.save();
      ctx.strokeStyle = 'rgba(167, 243, 208, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(sa.x, sa.y);
      ctx.lineTo(sa.x, Math.min(sa.y, ceilY));
      ctx.moveTo(sb.x, sb.y);
      ctx.lineTo(sb.x, Math.min(sb.y, ceilY));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.rotate(panel.angleRad);

    // Subtle glow behind panel
    if (selected) {
      ctx.shadowColor = spec.color;
      ctx.shadowBlur = 16;
    }

    if (panel.type === 'fabric') {
      // Acoustic ribbed foam/fabric absorber
      ctx.fillStyle = '#0C3559';
      ctx.strokeStyle = spec.accentColor;
      ctx.lineWidth = selected ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.roundRect(-lenPx * 0.5, -thickPx * 0.5, lenPx, thickPx, 4);
      ctx.fill();
      ctx.stroke();

      // Acoustic ribbing lines
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 1.2;
      const ribs = Math.max(4, Math.floor(lenPx / 10));
      for (let i = 1; i < ribs; i++) {
        const rx = -lenPx * 0.5 + (lenPx * i) / ribs;
        ctx.beginPath();
        ctx.moveTo(rx, -thickPx * 0.42);
        ctx.lineTo(rx, thickPx * 0.42);
        ctx.stroke();
      }
    } else if (panel.type === 'diffuser') {
      // Stepped QRD cedar wood diffuser profile
      ctx.fillStyle = '#452A0E';
      ctx.strokeStyle = spec.accentColor;
      ctx.lineWidth = selected ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.roundRect(-lenPx * 0.5, -thickPx * 0.5, lenPx, thickPx, 3);
      ctx.fill();
      ctx.stroke();

      // QRD stepped wells
      const wells = 7;
      const wellW = lenPx / wells;
      const depths = [0.45, 0.85, 0.35, 0.95, 0.5, 0.8, 0.4];
      ctx.fillStyle = spec.color;
      for (let i = 0; i < wells; i++) {
        const wx = -lenPx * 0.5 + i * wellW + 1.5;
        const h = thickPx * depths[i] * 0.72;
        ctx.fillRect(wx, -h * 0.5, wellW - 3, h);
      }
    } else if (panel.type === 'baffle') {
      // Sleek aerodynamic suspended acoustic reflector blade
      ctx.fillStyle = '#0E3B2E';
      ctx.strokeStyle = spec.accentColor;
      ctx.lineWidth = selected ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.moveTo(-lenPx * 0.5, 0);
      ctx.lineTo(-lenPx * 0.42, -thickPx * 0.5);
      ctx.lineTo(lenPx * 0.42, -thickPx * 0.5);
      ctx.lineTo(lenPx * 0.5, 0);
      ctx.lineTo(lenPx * 0.42, thickPx * 0.5);
      ctx.lineTo(-lenPx * 0.42, thickPx * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Specular reflective center strip
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-lenPx * 0.36, 0);
      ctx.lineTo(lenPx * 0.36, 0);
      ctx.stroke();
    } else {
      // Bass Trap: chunky chamfered low-frequency absorber
      ctx.fillStyle = '#4C1324';
      ctx.strokeStyle = spec.accentColor;
      ctx.lineWidth = selected ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.roundRect(-lenPx * 0.5, -thickPx * 0.5, lenPx, thickPx, 4);
      ctx.fill();
      ctx.stroke();

      // Diagonal low-Hz chevron hatching
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 1.4;
      for (let x = -lenPx * 0.4; x <= lenPx * 0.4; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x - 4, -thickPx * 0.36);
        ctx.lineTo(x + 4, thickPx * 0.36);
        ctx.stroke();
      }
    }

    // Selection gizmo & circular rotation handle for rotatable panels
    if (selected && !isGhost) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(-lenPx * 0.5 - 6, -thickPx * 0.5 - 6, lenPx + 12, thickPx + 12);
      ctx.setLineDash([]);

      if (spec.rotatable) {
        const handleX = lenPx * 0.5 + 22;
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lenPx * 0.5 + 6, 0);
        ctx.lineTo(handleX - 8, 0);
        ctx.stroke();

        ctx.fillStyle = '#0D131F';
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(handleX, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#34D399';
        ctx.beginPath();
        ctx.arc(handleX, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    // Angle readout badge for selected rotatable panel
    if (selected && !isGhost && spec.rotatable) {
      const deg = Math.round((panel.angleRad * 180) / Math.PI);
      ctx.save();
      ctx.fillStyle = 'rgba(13, 21, 35, 0.9)';
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(center.x - 22, center.y - 34, 44, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#A7F3D0';
      ctx.font = '700 10px SpaceMono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${deg}°`, center.x, center.y - 25);
      ctx.restore();
    }
  }

  private drawListeners(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    venue: VenueConfig,
    analysis: AcousticAnalysis,
    pulse: ActivePulse,
    timeSec: number
  ): void {
    for (let i = 0; i < venue.listeners.length; i++) {
      const l = venue.listeners[i];
      const z = analysis.zones[i];
      const s = this.worldToScreen(l.pos, tf);

      const isOptimal = z.status === 'optimal';
      const isSlap = z.status === 'slapback';
      const ringColor = isOptimal ? '#34D399' : isSlap ? '#FB7185' : '#60A5FA';

      // Pulse arrival highlight ring
      const pulseHit =
        pulse.active && Math.abs(pulse.waveDistM - z.directDistM) < 2.2;

      ctx.save();
      // Subtle listening capture zone circle
      ctx.strokeStyle = isOptimal
        ? 'rgba(52, 211, 153, 0.25)'
        : isSlap
          ? 'rgba(251, 113, 133, 0.35)'
          : 'rgba(96, 165, 250, 0.35)';
      ctx.lineWidth = pulseHit ? 2.5 : 1.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, l.radiusM * tf.scale * 0.65, 0, Math.PI * 2);
      ctx.stroke();

      // Pulsing alert halo for dead spot or slap-back
      if (!isOptimal) {
        const beat = 0.35 + 0.35 * Math.sin(timeSec * 4.5 + i);
        ctx.fillStyle = isSlap
          ? `rgba(251, 113, 133, ${(beat * 0.28).toFixed(2)})`
          : `rgba(96, 165, 250, ${(beat * 0.28).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mic node core
      ctx.fillStyle = '#0D131F';
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner mic dot
      ctx.fillStyle = ringColor;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Crisp dB + Status pill above listener
      const statusText = isSlap
        ? `+${z.maxSlapDelayMs}ms ECHO`
        : z.isDeadSpot
          ? 'DEAD SPOT'
          : 'CLEAR';
      const labelLine1 = `${l.name} · ${z.db} dB`;

      ctx.font = '700 10px SpaceMono, monospace';
      const w1 = ctx.measureText(labelLine1).width;
      const w2 = ctx.measureText(statusText).width;
      const boxW = Math.max(w1, w2) + 14;
      const boxH = 30;
      const bx = Math.max(10, Math.min(tf.width - boxW - 10, s.x - boxW * 0.5));
      const by = s.y - 46;

      ctx.fillStyle = 'rgba(11, 18, 30, 0.90)';
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#EBF4FF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(labelLine1, bx + boxW * 0.5, by + 4);

      ctx.fillStyle = ringColor;
      ctx.font = '700 9px SpaceMono, monospace';
      ctx.fillText(statusText, bx + boxW * 0.5, by + 17);

      ctx.restore();
    }
  }

  private drawImpulseOscilloscope(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform,
    analysis: AcousticAnalysis
  ): void {
    // Compact Impulse Response (IR) Oscilloscope in top-right below HUD
    if (tf.width < 520 || tf.height < 340) return;

    const w = tf.width < 880 ? 172 : 210;
    const h = tf.height < 460 ? 64 : 80;
    const x = tf.width - w - 16;
    const y = tf.height < 460 ? 58 : 78;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 17, 29, 0.88)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // Header
    ctx.fillStyle = '#8CA5C4';
    ctx.font = '700 9px SpaceMono, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('IMPULSE RESPONSE (ms)', x + 8, y + 6);

    const plotX = x + 8;
    const plotY = y + 20;
    const plotW = w - 16;
    const plotH = h - 36;
    const baseY = plotY + plotH;

    // Baseline
    ctx.strokeStyle = 'rgba(140, 165, 196, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotX, baseY);
    ctx.lineTo(plotX + plotW, baseY);
    ctx.stroke();

    // 50ms Clarity threshold vertical dashed line
    const maxMs = 140;
    const x50 = plotX + (50 / maxMs) * plotW;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x50, plotY);
    ctx.lineTo(x50, baseY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw impulse arrival spikes
    for (const sp of analysis.impulses) {
      if (sp.delayMs > maxMs) continue;
      const sx = plotX + (sp.delayMs / maxMs) * plotW;
      const sh = Math.max(3, Math.min(plotH, sp.energy * plotH));
      ctx.strokeStyle = sp.isSlapBack
        ? '#FB7185'
        : sp.isDirect
          ? '#38BDF8'
          : sp.diffused
            ? '#FBBF24'
            : '#34D399';
      ctx.lineWidth = sp.isDirect || sp.isSlapBack ? 2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(sx, baseY);
      ctx.lineTo(sx, baseY - sh);
      ctx.stroke();
    }

    // X-axis ticks
    ctx.fillStyle = '#8CA5C4';
    ctx.font = '600 8px SpaceMono, monospace';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('0ms', plotX, baseY + 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FBBF24';
    ctx.fillText('50ms', x50, baseY + 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8CA5C4';
    ctx.fillText('140ms', plotX + plotW, baseY + 2);
    ctx.restore();
  }

  private drawHeatMapLegend(
    ctx: CanvasRenderingContext2D,
    tf: ViewportTransform
  ): void {
    if (tf.height < 360) return;
    const w = 160;
    const h = 28;
    const x = 16;
    const y = tf.height < 460 ? 58 : 78;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 17, 29, 0.84)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.stroke();

    const grad = ctx.createLinearGradient(x + 8, 0, x + w - 8, 0);
    grad.addColorStop(0, '#1D4ED8');
    grad.addColorStop(0.45, '#34D399');
    grad.addColorStop(0.75, '#FBBF24');
    grad.addColorStop(1, '#EC4899');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x + 8, y + 6, w - 16, 6, 3);
    ctx.fill();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 8px SpaceMono, monospace';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('DEAD', x + 8, y + 15);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#34D399';
    ctx.fillText('CLEAR', x + w * 0.5, y + 15);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FB7185';
    ctx.fillText('ECHO', x + w - 8, y + 15);
    ctx.restore();
  }
}
