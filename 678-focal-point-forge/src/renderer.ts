import { computeDerived, DEG2RAD, toWorld } from './conics';
import type {
  ConicParams,
  LevelConfig,
  RayPath,
  ResonanceRing,
  SparkParticle,
  Vec2,
} from './types';

export interface ViewportTransform {
  width: number;
  height: number;
  cx: number;
  cy: number;
  scale: number; // pixels per world unit
}

export interface RenderContextData {
  time: number;
  params: ConicParams;
  level: LevelConfig;
  rays: RayPath[];
  rayProgress: number; // 0..1 animation progress of active launch
  rayActive: boolean;
  resonanceGlow: number; // 0..1 electric blue resonance intensity
  drifting: boolean;
  dragHandle: string | null;
  hoverHandle: string | null;
  particles: SparkParticle[];
  rings: ResonanceRing[];
  bgImage: HTMLImageElement | null;
}

export function computeViewport(width: number, height: number): ViewportTransform {
  // Fit world x in [-8.2, 8.2], y in [-5.6, 5.6] comfortably
  const scaleX = width / 16.4;
  const scaleY = height / 11.4;
  const scale = Math.max(22, Math.min(scaleX, scaleY));
  return {
    width,
    height,
    cx: width * 0.5,
    cy: height * 0.52,
    scale,
  };
}

export function worldToScreen(pt: Vec2, vp: ViewportTransform): Vec2 {
  return {
    x: vp.cx + pt.x * vp.scale,
    y: vp.cy - pt.y * vp.scale,
  };
}

export function screenToWorld(pt: Vec2, vp: ViewportTransform): Vec2 {
  return {
    x: (pt.x - vp.cx) / vp.scale,
    y: (vp.cy - pt.y) / vp.scale,
  };
}

export interface DragHandlePoint {
  id: 'center' | 'focus1' | 'focus2' | 'vertex';
  world: Vec2;
  screen: Vec2;
  label: string;
}

export function getInteractiveHandles(params: ConicParams, vp: ViewportTransform): DragHandlePoint[] {
  const derived = computeDerived(params);
  const handles: DragHandlePoint[] = [];

  const centerWorld = { x: params.h, y: params.k };
  handles.push({
    id: 'center',
    world: centerWorld,
    screen: worldToScreen(centerWorld, vp),
    label: params.kind === 'parabola' ? 'V' : 'C',
  });

  if (params.kind === 'ellipse') {
    handles.push({
      id: 'focus1',
      world: derived.foci[0],
      screen: worldToScreen(derived.foci[0], vp),
      label: 'F₁',
    });
    handles.push({
      id: 'focus2',
      world: derived.foci[1],
      screen: worldToScreen(derived.foci[1], vp),
      label: 'F₂',
    });
    const rimWorld = toWorld({ x: params.a, y: 0 }, params);
    handles.push({
      id: 'vertex',
      world: rimWorld,
      screen: worldToScreen(rimWorld, vp),
      label: 'a',
    });
  } else if (params.kind === 'parabola') {
    handles.push({
      id: 'focus1',
      world: derived.foci[0],
      screen: worldToScreen(derived.foci[0], vp),
      label: 'F',
    });
  } else {
    handles.push({
      id: 'focus1',
      world: derived.foci[0],
      screen: worldToScreen(derived.foci[0], vp),
      label: 'F₁',
    });
    handles.push({
      id: 'vertex',
      world: derived.vertices[0],
      screen: worldToScreen(derived.vertices[0], vp),
      label: 'V₁',
    });
  }

  return handles;
}

function drawBackground(ctx: CanvasRenderingContext2D, vp: ViewportTransform, bgImage: HTMLImageElement | null, resonanceGlow: number): void {
  // Base deep observatory navy gradient
  const grad = ctx.createRadialGradient(vp.cx, vp.cy, vp.scale * 1.2, vp.cx, vp.cy, Math.max(vp.width, vp.height) * 0.78);
  grad.addColorStop(0, resonanceGlow > 0.05 ? '#0a203e' : '#081528');
  grad.addColorStop(1, '#040912');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, vp.width, vp.height);

  // Subtle generated observatory blueprint texture
  if (bgImage && bgImage.complete && bgImage.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = 0.28 + resonanceGlow * 0.1;
    const imgAspect = bgImage.naturalWidth / bgImage.naturalHeight;
    const vpAspect = vp.width / vp.height;
    let drawW = vp.width;
    let drawH = vp.height;
    let ox = 0;
    let oy = 0;
    if (vpAspect > imgAspect) {
      drawH = vp.width / imgAspect;
      oy = (vp.height - drawH) * 0.5;
    } else {
      drawW = vp.height * imgAspect;
      ox = (vp.width - drawW) * 0.5;
    }
    ctx.drawImage(bgImage, ox, oy, drawW, drawH);
    ctx.restore();
  }

  // Electric blue ambient bloom when resonance is active
  if (resonanceGlow > 0.01) {
    ctx.save();
    const resGrad = ctx.createRadialGradient(vp.cx, vp.cy, 20, vp.cx, vp.cy, Math.max(vp.width, vp.height) * 0.65);
    resGrad.addColorStop(0, `rgba(0, 229, 255, ${0.2 * resonanceGlow})`);
    resGrad.addColorStop(0.55, `rgba(14, 165, 233, ${0.09 * resonanceGlow})`);
    resGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = resGrad;
    ctx.fillRect(0, 0, vp.width, vp.height);
    ctx.restore();
  }
}

function drawGrid(ctx: CanvasRenderingContext2D, vp: ViewportTransform): void {
  const minX = Math.floor(-vp.cx / vp.scale) - 1;
  const maxX = Math.ceil((vp.width - vp.cx) / vp.scale) + 1;
  const minY = Math.floor(-(vp.height - vp.cy) / vp.scale) - 1;
  const maxY = Math.ceil(vp.cy / vp.scale) + 1;

  ctx.save();

  // Minor half-unit blueprint lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = minX; x <= maxX; x += 0.5) {
    if (Math.abs(x - Math.round(x)) < 0.01) continue;
    const sx = vp.cx + x * vp.scale;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, vp.height);
  }
  for (let y = minY; y <= maxY; y += 0.5) {
    if (Math.abs(y - Math.round(y)) < 0.01) continue;
    const sy = vp.cy - y * vp.scale;
    ctx.moveTo(0, sy);
    ctx.lineTo(vp.width, sy);
  }
  ctx.stroke();

  // Major 1-unit grid lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = minX; x <= maxX; x++) {
    if (x === 0) continue;
    const sx = vp.cx + x * vp.scale;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, vp.height);
  }
  for (let y = minY; y <= maxY; y++) {
    if (y === 0) continue;
    const sy = vp.cy - y * vp.scale;
    ctx.moveTo(0, sy);
    ctx.lineTo(vp.width, sy);
  }
  ctx.stroke();

  // Principal axes (x=0, y=0)
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, vp.cy);
  ctx.lineTo(vp.width, vp.cy);
  ctx.moveTo(vp.cx, 0);
  ctx.lineTo(vp.cx, vp.height);
  ctx.stroke();

  // Axis tick labels
  ctx.font = '10px "Space Mono", monospace';
  ctx.fillStyle = 'rgba(140, 178, 207, 0.65)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let x = minX; x <= maxX; x += 2) {
    if (x === 0) continue;
    const sx = vp.cx + x * vp.scale;
    if (sx > 30 && sx < vp.width - 20) {
      ctx.fillText(String(x), sx, vp.cy + 5);
    }
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let y = minY; y <= maxY; y += 2) {
    if (y === 0) continue;
    const sy = vp.cy - y * vp.scale;
    if (sy > 60 && sy < vp.height - 40) {
      ctx.fillText(String(y), vp.cx - 6, sy);
    }
  }

  ctx.restore();
}

function drawIncomingBeamIndicators(ctx: CanvasRenderingContext2D, vp: ViewportTransform, level: LevelConfig, time: number): void {
  if (level.kind !== 'parabola') return;
  const inDeg = level.incomingAngleDeg ?? 0;
  const inRad = inDeg * DEG2RAD;
  const dir = { x: -Math.cos(inRad), y: -Math.sin(inRad) };
  const perp = { x: -Math.sin(inRad), y: Math.cos(inRad) };
  const originCenter = {
    x: level.receiver.x + Math.cos(inRad) * 7.2,
    y: level.receiver.y + Math.sin(inRad) * 7.2,
  };

  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([5, 6]);
  const pulse = (time * 1.4) % 1;

  for (const off of [-2.4, -1.2, 0, 1.2, 2.4]) {
    const p0 = worldToScreen(
      { x: originCenter.x + perp.x * off, y: originCenter.y + perp.y * off },
      vp,
    );
    const p1 = worldToScreen(
      { x: originCenter.x + perp.x * off + dir.x * 2.2, y: originCenter.y + perp.y * off + dir.y * 2.2 },
      vp,
    );
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();

    // Animated chevron along incoming direction
    const px = p0.x + (p1.x - p0.x) * pulse;
    const py = p0.y + (p1.y - p0.y) * pulse;
    const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    ctx.save();
    ctx.setLineDash([]);
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(0, 0);
    ctx.lineTo(-6, 4);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawConicCurve(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  params: ConicParams,
  resonanceGlow: number,
): void {
  const derived = computeDerived(params);

  ctx.save();

  // Helper geometric lines (directrix / asymptotes / axes)
  if (params.kind === 'parabola' && derived.directrixX !== undefined) {
    const d1 = worldToScreen(toWorld({ x: derived.directrixX, y: -6.5 }, params), vp);
    const d2 = worldToScreen(toWorld({ x: derived.directrixX, y: 6.5 }, params), vp);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(d1.x, d1.y);
    ctx.lineTo(d2.x, d2.y);
    ctx.stroke();
    ctx.setLineDash([]);

    const labelPt = worldToScreen(toWorld({ x: derived.directrixX - 0.35, y: 3.6 }, params), vp);
    ctx.font = '10px "Space Mono", monospace';
    ctx.fillStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.fillText('DIRECTRIX', labelPt.x, labelPt.y);
  }

  if (params.kind === 'hyperbola') {
    const slope = params.b / Math.max(0.1, params.a);
    const span = 8.5;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([6, 6]);
    for (const sgn of [-1, 1]) {
      const p1 = worldToScreen(toWorld({ x: -span, y: -sgn * slope * span }, params), vp);
      const p2 = worldToScreen(toWorld({ x: span, y: sgn * slope * span }, params), vp);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // Build curve path points
  const strokePath = (pts: Vec2[], dim = false) => {
    if (pts.length < 2) return;
    // Outer electric glow pass
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = dim
      ? 'rgba(56, 189, 248, 0.16)'
      : resonanceGlow > 0.1
        ? `rgba(0, 229, 255, ${0.42 + resonanceGlow * 0.45})`
        : 'rgba(56, 189, 248, 0.34)';
    ctx.lineWidth = dim ? 3 : 7 + resonanceGlow * 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Crisp luminous core
    ctx.strokeStyle = dim
      ? 'rgba(125, 211, 252, 0.36)'
      : resonanceGlow > 0.1
        ? '#e0faff'
        : '#a5f3fc';
    ctx.lineWidth = dim ? 1.2 : 2.3 + resonanceGlow * 0.9;
    ctx.stroke();
  };

  if (params.kind === 'ellipse') {
    const pts: Vec2[] = [];
    const segs = 128;
    for (let i = 0; i <= segs; i++) {
      const t = (i / segs) * Math.PI * 2;
      const w = toWorld({ x: params.a * Math.cos(t), y: params.b * Math.sin(t) }, params);
      pts.push(worldToScreen(w, vp));
    }
    strokePath(pts);

    // Subtle major/minor axes
    const m1 = worldToScreen(toWorld({ x: -params.a, y: 0 }, params), vp);
    const m2 = worldToScreen(toWorld({ x: params.a, y: 0 }, params), vp);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(m1.x, m1.y);
    ctx.lineTo(m2.x, m2.y);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (params.kind === 'parabola') {
    const pts: Vec2[] = [];
    const maxY = 4.6;
    const segs = 80;
    for (let i = 0; i <= segs; i++) {
      const y = -maxY + (i / segs) * (2 * maxY);
      const x = (y * y) / (4 * params.p);
      pts.push(worldToScreen(toWorld({ x, y }, params), vp));
    }
    strokePath(pts);

    // Axis of symmetry
    const ax1 = worldToScreen(toWorld({ x: -params.p, y: 0 }, params), vp);
    const ax2 = worldToScreen(toWorld({ x: params.p + 4.5, y: 0 }, params), vp);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(ax1.x, ax1.y);
    ctx.lineTo(ax2.x, ax2.y);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // Active right branch (around F1)
    const rightPts: Vec2[] = [];
    const leftPts: Vec2[] = [];
    const tMax = 1.95;
    const segs = 64;
    for (let i = 0; i <= segs; i++) {
      const t = -tMax + (i / segs) * (2 * tMax);
      rightPts.push(worldToScreen(toWorld({ x: params.a * Math.cosh(t), y: params.b * Math.sinh(t) }, params), vp));
      leftPts.push(worldToScreen(toWorld({ x: -params.a * Math.cosh(t), y: params.b * Math.sinh(t) }, params), vp));
    }
    strokePath(leftPts, true);
    strokePath(rightPts, false);
  }

  ctx.restore();
}

function drawNodesAndTargets(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  data: RenderContextData,
): void {
  const { level, time, resonanceGlow } = data;
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);

  const drawBeacon = (
    world: Vec2,
    color: string,
    label: string,
    sublabel: string,
    isTarget: boolean,
  ) => {
    const s = worldToScreen(world, vp);
    ctx.save();

    // Outer target tolerance ring
    const ringR = isTarget ? level.tolerance * vp.scale : 18 + pulse * 4;
    ctx.beginPath();
    ctx.arc(s.x, s.y, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = isTarget
      ? resonanceGlow > 0.15
        ? `rgba(0, 229, 255, ${0.7 + resonanceGlow * 0.3})`
        : 'rgba(52, 211, 153, 0.42)'
      : 'rgba(251, 191, 36, 0.36)';
    ctx.lineWidth = isTarget ? 1.5 : 1.2;
    ctx.setLineDash(isTarget ? [4, 4] : []);
    ctx.stroke();
    ctx.setLineDash([]);

    // Glow halo
    const g = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, 24);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 24, 0, Math.PI * 2);
    ctx.fill();

    // Core crosshair diamond/circle
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp text badge
    ctx.font = '700 11px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText(label, s.x, s.y - 16);
    if (sublabel) {
      ctx.font = '9.5px "Space Mono", monospace';
      ctx.fillStyle = 'rgba(180, 218, 245, 0.85)';
      ctx.fillText(sublabel, s.x, s.y + 22);
    }

    ctx.restore();
  };

  if (level.kind !== 'parabola') {
    drawBeacon(
      level.transmitter,
      '#fbbf24',
      'T',
      level.kind === 'hyperbola' ? 'PROBE LAUNCH' : 'TRANSMITTER',
      false,
    );
  }

  if (level.gravityAnchor) {
    const s = worldToScreen(level.gravityAnchor, vp);
    ctx.save();
    // Stylized observatory planet / gravity well ring
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 22, 9, -0.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawBeacon(level.gravityAnchor, '#a855f7', 'G', 'GRAVITY WELL', true);
  }

  drawBeacon(
    level.receiver,
    resonanceGlow > 0.15 ? '#00e5ff' : '#34d399',
    'R',
    'RECEIVER',
    true,
  );
}

function drawHandles(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  data: RenderContextData,
): void {
  const handles = getInteractiveHandles(data.params, vp);
  const pulse = 0.5 + 0.5 * Math.sin(data.time * 5.2);

  for (const h of handles) {
    const isActive = data.dragHandle === h.id || data.hoverHandle === h.id;
    const isFocus = h.id === 'focus1' || h.id === 'focus2';
    ctx.save();

    // Drift warning halo on foci
    if (isFocus && data.drifting) {
      ctx.beginPath();
      ctx.arc(h.screen.x, h.screen.y, 14 + pulse * 6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.4 + pulse * 0.4})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Handle outer ring
    ctx.beginPath();
    ctx.arc(h.screen.x, h.screen.y, isActive ? 13 : 10, 0, Math.PI * 2);
    ctx.fillStyle = isFocus
      ? 'rgba(0, 229, 255, 0.22)'
      : 'rgba(148, 163, 184, 0.18)';
    ctx.fill();
    ctx.strokeStyle = isActive ? '#ffffff' : isFocus ? '#00e5ff' : '#94a3b8';
    ctx.lineWidth = isActive ? 2.4 : 1.6;
    ctx.stroke();

    // Inner dot
    ctx.beginPath();
    ctx.arc(h.screen.x, h.screen.y, isFocus ? 4 : 3, 0, Math.PI * 2);
    ctx.fillStyle = isFocus ? '#e0faff' : '#cbd5e1';
    ctx.fill();

    // Label
    ctx.font = '11px "Space Mono", monospace';
    ctx.fillStyle = isFocus ? '#7dd3fc' : '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.fillText(h.label, h.screen.x + 13, h.screen.y - 8);

    ctx.restore();
  }
}

function drawRays(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  data: RenderContextData,
): void {
  if (!data.rayActive || data.rays.length === 0) return;

  ctx.save();
  for (const ray of data.rays) {
    const screenPts = ray.points.map((p) => worldToScreen(p, vp));
    if (screenPts.length < 2) continue;

    // Compute total polyline length
    const segLens: number[] = [];
    let totalLen = 0;
    for (let i = 0; i < screenPts.length - 1; i++) {
      const l = Math.hypot(screenPts[i + 1].x - screenPts[i].x, screenPts[i + 1].y - screenPts[i].y);
      segLens.push(l);
      totalLen += l;
    }

    const drawLen = totalLen * Math.min(1, data.rayProgress);
    let rem = drawLen;
    const clipped: Vec2[] = [screenPts[0]];
    for (let i = 0; i < segLens.length; i++) {
      if (rem <= 0) break;
      if (rem >= segLens[i]) {
        clipped.push(screenPts[i + 1]);
        rem -= segLens[i];
      } else {
        const f = rem / Math.max(1e-5, segLens[i]);
        clipped.push({
          x: screenPts[i].x + (screenPts[i + 1].x - screenPts[i].x) * f,
          y: screenPts[i].y + (screenPts[i + 1].y - screenPts[i].y) * f,
        });
        rem = 0;
      }
    }

    if (clipped.length < 2) continue;

    const isElectric = ray.hitTarget && data.resonanceGlow > 0.05;
    // Outer luminous beam
    ctx.beginPath();
    clipped.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = isElectric
      ? 'rgba(0, 229, 255, 0.62)'
      : ray.hitTarget
        ? 'rgba(56, 189, 248, 0.48)'
        : 'rgba(251, 146, 60, 0.36)';
    ctx.lineWidth = isElectric ? 6.5 : 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Bright core beam
    ctx.strokeStyle = isElectric
      ? '#ffffff'
      : ray.hitTarget
        ? '#bae6fd'
        : '#fed7aa';
    ctx.lineWidth = isElectric ? 2.1 : 1.5;
    ctx.stroke();

    // Leading photon / orbital probe head
    const head = clipped[clipped.length - 1];
    ctx.beginPath();
    ctx.arc(head.x, head.y, ray.isProbe ? 4.5 : 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  ctx.restore();
}

function drawEffects(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  particles: SparkParticle[],
  rings: ResonanceRing[],
): void {
  ctx.save();
  for (const r of rings) {
    const s = worldToScreen({ x: r.x, y: r.y }, vp);
    ctx.beginPath();
    ctx.arc(s.x, s.y, r.radius * vp.scale, 0, Math.PI * 2);
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = Math.max(0, r.alpha);
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (const p of particles) {
    const s = worldToScreen({ x: p.x, y: p.y }, vp);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderBlueprintScene(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  data: RenderContextData,
): void {
  drawBackground(ctx, vp, data.bgImage, data.resonanceGlow);
  drawGrid(ctx, vp);
  drawIncomingBeamIndicators(ctx, vp, data.level, data.time);
  drawConicCurve(ctx, vp, data.params, data.resonanceGlow);
  drawRays(ctx, vp, data);
  drawNodesAndTargets(ctx, vp, data);
  drawHandles(ctx, vp, data);
  drawEffects(ctx, vp, data.particles, data.rings);
}
