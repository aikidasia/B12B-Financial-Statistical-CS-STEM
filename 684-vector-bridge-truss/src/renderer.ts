import {
  LevelConfig,
  Member,
  MemberType,
  Node2D,
  SimMode,
  ToolMode,
  TruckSpriteKey,
  TruckState,
  TrussSolution,
} from './types';
import { CollapseSimulation } from './collapse';
import { MATERIAL_SPEC } from './levels';

export interface DragPreview {
  fromNode: Node2D;
  toX: number;
  toY: number;
  valid: boolean;
  reason?: string;
  length: number;
  cost: number;
  angleDeg: number;
}

export interface RenderContextState {
  level: LevelConfig;
  mode: SimMode;
  tool: ToolMode;
  nodes: Node2D[];
  members: Member[];
  solution: TrussSolution | null;
  truck: TruckState;
  collapse: CollapseSimulation;
  showVectors: boolean;
  showGuide: boolean;
  hoveredNodeId: number | null;
  hoveredMemberId: number | null;
  selectedNodeId: number | null;
  dragPreview: DragPreview | null;
  time: number;
}

export interface CameraTransform {
  scale: number; // pixels per meter
  originX: number; // screen X of world (0,0)
  originY: number; // screen Y of world (0,0)
  width: number;
  height: number;
}

export class CadRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bgImage: HTMLImageElement | null = null;
  private truckSprites = new Map<TruckSpriteKey, HTMLImageElement>();

  cam: CameraTransform = {
    scale: 42,
    originX: 160,
    originY: 360,
    width: 1280,
    height: 720,
  };

  // Smooth slow-mo camera zoom state
  private zoomFactor = 1.0;
  private panOffsetX = 0;
  private panOffsetY = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D canvas context');
    this.ctx = ctx;
  }

  async loadAssets(): Promise<void> {
    const loadImg = (src: string): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    const [bg, light, med, heavy] = await Promise.all([
      loadImg('assets/backgrounds/gorge_bg.png'),
      loadImg('assets/sprites/truck_light.png'),
      loadImg('assets/sprites/truck_medium.png'),
      loadImg('assets/sprites/truck_heavy.png'),
    ]);

    this.bgImage = bg;
    if (light) this.truckSprites.set('truck_light', light);
    if (med) this.truckSprites.set('truck_medium', med);
    if (heavy) this.truckSprites.set('truck_heavy', heavy);
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cam.width = w;
    this.cam.height = h;
  }

  updateCamera(state: RenderContextState, dt: number): void {
    const w = this.cam.width;
    const h = this.cam.height;
    const span = state.level.spanMeters;

    // Fit span + 6m of cliff shoulders horizontally, and ~15m vertically
    const desiredWorldW = span + 8.5;
    const desiredWorldH = Math.abs(state.level.waterY) + 9.5;
    const baseScale = Math.min(w / desiredWorldW, (h - 110) / desiredWorldH);
    const clampedBaseScale = Math.max(18, Math.min(64, baseScale));

    let targetZoom = 1.0;
    let targetPanX = 0;
    let targetPanY = 0;

    if (state.mode === 'collapse') {
      targetZoom = 1.28;
      const midSpan = span * 0.5;
      targetPanX = (midSpan - state.collapse.focusX) * clampedBaseScale * 0.55;
      targetPanY = (state.collapse.focusY - -1.0) * clampedBaseScale * 0.45;
    }

    const lerp = Math.min(1, dt * 4.5);
    this.zoomFactor += (targetZoom - this.zoomFactor) * lerp;
    this.panOffsetX += (targetPanX - this.panOffsetX) * lerp;
    this.panOffsetY += (targetPanY - this.panOffsetY) * lerp;

    const scale = clampedBaseScale * this.zoomFactor;
    const shakeX =
      state.mode === 'collapse'
        ? (Math.random() - 0.5) * state.collapse.shakeIntensity * 22
        : 0;
    const shakeY =
      state.mode === 'collapse'
        ? (Math.random() - 0.5) * state.collapse.shakeIntensity * 22
        : 0;

    this.cam.scale = scale;
    this.cam.originX = w * 0.5 - (span * 0.5) * scale + this.panOffsetX + shakeX;
    this.cam.originY = h * 0.52 + this.panOffsetY + shakeY;
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return {
      x: this.cam.originX + wx * this.cam.scale,
      y: this.cam.originY - wy * this.cam.scale,
    };
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return {
      x: (sx - this.cam.originX) / this.cam.scale,
      y: (this.cam.originY - sy) / this.cam.scale,
    };
  }

  render(state: RenderContextState): void {
    const ctx = this.ctx;
    const { width, height } = this.cam;

    ctx.clearRect(0, 0, width, height);

    // 1. Backdrop (generated architectural canyon gorge + dark CAD blueprint tint)
    this.drawBackdrop(ctx, width, height);

    // 2. Blueprint Drafting Grid & Coordinate Rulers
    this.drawBlueprintGrid(ctx, state);

    // 3. Canyon Cliffs, Central Pier, and Shimmering River Gorge
    this.drawCanyonAndRiver(ctx, state);

    // 4. Optional Ghost Blueprint Truss Guide
    if (state.showGuide && state.mode === 'build') {
      this.drawGhostGuide(ctx, state);
    }

    // 5. Bridge Members & Nodes (either Static/Elastic or Dynamic Collapse)
    if (state.mode === 'collapse') {
      this.drawCollapseState(ctx, state);
    } else {
      this.drawIntactBridge(ctx, state);
    }

    // 6. Drag-to-place CAD drafting preview
    if (state.mode === 'build' && state.dragPreview) {
      this.drawDragPreview(ctx, state.dragPreview);
    }

    // 7. Cargo Test Truck
    this.drawTruck(ctx, state);

    // 8. Live Force Vectors & Angle Arcs (when hovering/selecting a node or ΣF toggle on)
    if (state.mode !== 'collapse' && state.solution) {
      this.drawForceVectors(ctx, state);
    }

    // 9. Collapse Particles & Slow-Mo Telemetry Badge
    if (state.mode === 'collapse') {
      this.drawCollapseParticles(ctx, state);
      this.drawSlowMoVignette(ctx, width, height, state.collapse.timeScale);
    }
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.bgImage && this.bgImage.complete && this.bgImage.naturalWidth > 0) {
      const imgAspect = this.bgImage.naturalWidth / this.bgImage.naturalHeight;
      const viewAspect = w / h;
      let drawW = w;
      let drawH = h;
      let dx = 0;
      let dy = 0;
      if (viewAspect > imgAspect) {
        drawH = w / imgAspect;
        dy = (h - drawH) * 0.45;
      } else {
        drawW = h * imgAspect;
        dx = (w - drawW) * 0.5;
      }
      ctx.globalAlpha = 0.78;
      ctx.drawImage(this.bgImage, dx, dy, drawW, drawH);
      ctx.globalAlpha = 1;
    }

    // Subtle CAD blueprint gradient veil so bright stress-colored steel pops
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(8, 20, 34, 0.56)');
    grad.addColorStop(0.55, 'rgba(11, 27, 45, 0.34)');
    grad.addColorStop(1, 'rgba(6, 15, 26, 0.68)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  private drawBlueprintGrid(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const { width, height, scale } = this.cam;
    const minW = this.screenToWorld(0, height);
    const maxW = this.screenToWorld(width, 0);

    const startX = Math.floor(minW.x);
    const endX = Math.ceil(maxW.x);
    const startY = Math.floor(minW.y);
    const endY = Math.ceil(maxW.y);

    ctx.save();
    ctx.lineWidth = 1;

    // Minor 1m grid lines
    ctx.strokeStyle = 'rgba(72, 160, 235, 0.09)';
    ctx.beginPath();
    for (let x = startX; x <= endX; x++) {
      if (x % 2 === 0) continue;
      const sx = this.worldToScreen(x, 0).x;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let y = startY; y <= endY; y++) {
      if (y % 2 === 0) continue;
      const sy = this.worldToScreen(0, y).y;
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();

    // Major 2m grid lines
    ctx.strokeStyle = 'rgba(72, 160, 235, 0.18)';
    ctx.beginPath();
    for (let x = startX; x <= endX; x++) {
      if (x % 2 !== 0) continue;
      const sx = this.worldToScreen(x, 0).x;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let y = startY; y <= endY; y++) {
      if (y % 2 !== 0) continue;
      const sy = this.worldToScreen(0, y).y;
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();

    // Road deck datum line (y = 0) across the span
    const leftDeck = this.worldToScreen(0, 0);
    const rightDeck = this.worldToScreen(state.level.spanMeters, 0);
    ctx.strokeStyle = 'rgba(41, 211, 255, 0.34)';
    ctx.setLineDash([7, 7]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(leftDeck.x, leftDeck.y);
    ctx.lineTo(rightDeck.x, rightDeck.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Dimension callout line showing span width (e.g., "<-- 16.0m SPAN -->")
    if (scale >= 22) {
      const dimY = this.worldToScreen(0, -1.2).y;
      ctx.strokeStyle = 'rgba(143, 178, 212, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(leftDeck.x + 6, dimY);
      ctx.lineTo(rightDeck.x - 6, dimY);
      ctx.stroke();

      ctx.font = '700 11px "Space Mono", monospace';
      ctx.fillStyle = 'rgba(166, 208, 244, 0.65)';
      ctx.textAlign = 'center';
      ctx.fillText(
        `SPAN ${state.level.spanMeters.toFixed(1)}m`,
        (leftDeck.x + rightDeck.x) * 0.5,
        dimY - 5,
      );
    }

    ctx.restore();
  }

  private drawCanyonAndRiver(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const { width, height } = this.cam;
    const span = state.level.spanMeters;
    const waterScreenY = this.worldToScreen(0, state.level.waterY).y;
    const leftEdge = this.worldToScreen(0, 0);
    const rightEdge = this.worldToScreen(span, 0);

    // River water at gorge bottom
    const waterGrad = ctx.createLinearGradient(0, waterScreenY, 0, height);
    waterGrad.addColorStop(0, 'rgba(16, 98, 152, 0.72)');
    waterGrad.addColorStop(0.35, 'rgba(10, 62, 108, 0.88)');
    waterGrad.addColorStop(1, 'rgba(5, 26, 48, 0.96)');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, waterScreenY, width, Math.max(0, height - waterScreenY));

    // Animated water surface highlights
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 224, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let sx = 0; sx <= width; sx += 18) {
      const wave = Math.sin(sx * 0.03 + state.time * 2.6) * 2.5;
      if (sx === 0) ctx.moveTo(sx, waterScreenY + wave);
      else ctx.lineTo(sx, waterScreenY + wave);
    }
    ctx.stroke();
    ctx.restore();

    // Left Cliff Abutment
    ctx.save();
    const cliffGrad = ctx.createLinearGradient(0, leftEdge.y, 0, height);
    cliffGrad.addColorStop(0, '#1e3044');
    cliffGrad.addColorStop(0.4, '#142232');
    cliffGrad.addColorStop(1, '#0b141f');
    ctx.fillStyle = cliffGrad;

    ctx.beginPath();
    ctx.moveTo(0, leftEdge.y);
    ctx.lineTo(leftEdge.x, leftEdge.y);
    ctx.lineTo(leftEdge.x + 8, leftEdge.y + 42);
    ctx.lineTo(leftEdge.x - 10, leftEdge.y + 115);
    ctx.lineTo(leftEdge.x + 26, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Right Cliff Abutment
    ctx.beginPath();
    ctx.moveTo(width, rightEdge.y);
    ctx.lineTo(rightEdge.x, rightEdge.y);
    ctx.lineTo(rightEdge.x - 8, rightEdge.y + 42);
    ctx.lineTo(rightEdge.x + 10, rightEdge.y + 115);
    ctx.lineTo(rightEdge.x - 26, height);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Crisp CAD cliff outline + concrete road approaches
    ctx.strokeStyle = 'rgba(98, 172, 232, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, leftEdge.y);
    ctx.lineTo(leftEdge.x, leftEdge.y);
    ctx.lineTo(leftEdge.x + 8, leftEdge.y + 42);
    ctx.lineTo(leftEdge.x - 10, leftEdge.y + 115);
    ctx.lineTo(leftEdge.x + 26, height);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(width, rightEdge.y);
    ctx.lineTo(rightEdge.x, rightEdge.y);
    ctx.lineTo(rightEdge.x - 8, rightEdge.y + 42);
    ctx.lineTo(rightEdge.x + 10, rightEdge.y + 115);
    ctx.lineTo(rightEdge.x - 26, height);
    ctx.stroke();

    // Approach Asphalt Strips on both cliffs
    ctx.fillStyle = '#33465a';
    ctx.fillRect(0, leftEdge.y - 6, leftEdge.x, 8);
    ctx.fillRect(rightEdge.x, rightEdge.y - 6, width - rightEdge.x, 8);
    ctx.strokeStyle = '#ffbe3d';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(0, leftEdge.y - 2);
    ctx.lineTo(leftEdge.x - 4, leftEdge.y - 2);
    ctx.moveTo(rightEdge.x + 4, rightEdge.y - 2);
    ctx.lineTo(width, rightEdge.y - 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Finish Goal Marker on far right cliff
    const flagPos = this.worldToScreen(span + 2.2, 0);
    ctx.strokeStyle = '#2ee59d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(flagPos.x, flagPos.y - 4);
    ctx.lineTo(flagPos.x, flagPos.y - 48);
    ctx.stroke();
    ctx.fillStyle = '#2ee59d';
    ctx.beginPath();
    ctx.moveTo(flagPos.x, flagPos.y - 48);
    ctx.lineTo(flagPos.x + 24, flagPos.y - 38);
    ctx.lineTo(flagPos.x, flagPos.y - 28);
    ctx.closePath();
    ctx.fill();

    // Optional Central Rock Pier (Twin-Pier Gorge)
    if (state.level.pierX !== undefined && state.level.pierTopY !== undefined) {
      const pierTop = this.worldToScreen(state.level.pierX, state.level.pierTopY);
      const pw = this.cam.scale * 0.72;
      ctx.fillStyle = '#1b2e42';
      ctx.beginPath();
      ctx.moveTo(pierTop.x - pw, pierTop.y);
      ctx.lineTo(pierTop.x + pw, pierTop.y);
      ctx.lineTo(pierTop.x + pw * 1.65, height);
      ctx.lineTo(pierTop.x - pw * 1.65, height);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(98, 172, 232, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Concrete pier cap
      ctx.fillStyle = '#536c84';
      ctx.fillRect(pierTop.x - pw - 4, pierTop.y - 5, (pw + 4) * 2, 10);
    }

    ctx.restore();
  }

  private drawGhostGuide(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    ctx.save();
    for (const gm of state.level.ghostGuide) {
      const p1 = this.worldToScreen(gm.x1, gm.y1);
      const p2 = this.worldToScreen(gm.x2, gm.y2);
      ctx.strokeStyle =
        gm.type === 'road'
          ? 'rgba(255, 190, 61, 0.28)'
          : 'rgba(41, 211, 255, 0.26)';
      ctx.lineWidth = gm.type === 'road' ? 5 : 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawIntactBridge(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const nodeMap = new Map<number, { x: number; y: number; node: Node2D }>();
    const deflScale = state.mode === 'sim' ? 2.6 : 0.8;

    for (const nd of state.nodes) {
      const disp = state.solution?.displacements.get(nd.id);
      const wx = nd.x + (disp ? disp.ux * deflScale : 0);
      const wy = nd.y + (disp ? disp.uy * deflScale : 0);
      const sp = this.worldToScreen(wx, wy);
      nodeMap.set(nd.id, { x: sp.x, y: sp.y, node: nd });
    }

    // Draw struts first, then road deck on top
    const ordered = [...state.members].sort((a, b) =>
      a.type === b.type ? 0 : a.type === 'strut' ? -1 : 1,
    );

    for (const m of ordered) {
      const a = nodeMap.get(m.a);
      const b = nodeMap.get(m.b);
      if (!a || !b) continue;

      const mf = state.solution?.memberForces.get(m.id);
      const ratio = mf ? mf.stressRatio : 0;
      const isTension = mf ? mf.axialForce >= 0 : true;
      const isHovered = state.hoveredMemberId === m.id;

      this.drawBeamSegment(
        ctx,
        a.x,
        a.y,
        b.x,
        b.y,
        m.type,
        ratio,
        isTension,
        isHovered && state.tool === 'erase',
        state.time,
      );

      // Show stress % pill on significantly loaded members during simulation or vector inspection
      if (mf && (state.mode === 'sim' || state.showVectors) && ratio > 0.12) {
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        const pct = Math.min(999, Math.round(ratio * 100));
        if (state.showVectors || ratio > 0.48) {
          ctx.save();
          ctx.font = '700 10px "Space Mono", monospace';
          const txt = `${pct}%`;
          const tw = ctx.measureText(txt).width + 8;
          ctx.fillStyle = 'rgba(7, 16, 26, 0.82)';
          ctx.fillRect(mx - tw * 0.5, my - 8, tw, 15);
          ctx.fillStyle =
            ratio > 0.85
              ? '#ffffff'
              : isTension
                ? '#5ee0ff'
                : '#ff707d';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(txt, mx, my);
          ctx.restore();
        }
      }
    }

    // Draw Joint Nodes
    for (const nd of state.nodes) {
      const p = nodeMap.get(nd.id);
      if (!p) continue;
      const isHovered = state.hoveredNodeId === nd.id;
      const isSelected = state.selectedNodeId === nd.id;
      this.drawJointNode(ctx, p.x, p.y, nd, isHovered, isSelected);
    }
  }

  private drawBeamSegment(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    type: MemberType,
    stressRatio: number,
    isTension: boolean,
    eraseHighlight: boolean,
    time: number,
  ): void {
    const color = eraseHighlight
      ? '#ff3b5c'
      : getStressColor(stressRatio, isTension, type);

    ctx.save();
    ctx.lineCap = 'round';

    // Outer glow for high stress (>65%)
    if (!eraseHighlight && stressRatio > 0.55) {
      const pulse = stressRatio > 0.85 ? 0.7 + 0.3 * Math.sin(time * 24) : 0.6;
      ctx.strokeStyle = isTension
        ? `rgba(0, 229, 255, ${0.42 * pulse})`
        : `rgba(255, 35, 65, ${0.52 * pulse})`;
      ctx.lineWidth = (type === 'road' ? 14 : 11) + Math.min(8, stressRatio * 5);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Dark steel casing outline
    ctx.strokeStyle = '#09131e';
    ctx.lineWidth = type === 'road' ? 11 : 8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Main stress-colored steel core
    ctx.strokeStyle = color;
    ctx.lineWidth = type === 'road' ? 7 : 4.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Center highlight / road deck surface line
    if (type === 'road') {
      ctx.strokeStyle = 'rgba(235, 245, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - 2.5);
      ctx.lineTo(x2, y2 - 2.5);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawJointNode(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    node: Node2D,
    isHovered: boolean,
    isSelected: boolean,
  ): void {
    ctx.save();
    const r = node.anchor ? 7.5 : 5.5;

    if (isHovered || isSelected) {
      ctx.strokeStyle = isSelected ? '#2ee59d' : '#29d3ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (node.anchor) {
      // Triangular concrete/steel fixed pin support symbol
      ctx.fillStyle = '#ffbe3d';
      ctx.strokeStyle = '#09131e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0b1622';
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();

      if (node.label) {
        ctx.font = '700 10px "Space Mono", monospace';
        ctx.fillStyle = '#ffbe3d';
        ctx.textAlign = 'center';
        ctx.fillText(node.label, x, y + 18);
      }
    } else {
      // Riveted steel gusset pin joint
      ctx.fillStyle = '#eaf4ff';
      ctx.strokeStyle = '#0b1622';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#29d3ff';
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawDragPreview(ctx: CanvasRenderingContext2D, preview: DragPreview): void {
    const p1 = this.worldToScreen(preview.fromNode.x, preview.fromNode.y);
    const p2 = this.worldToScreen(preview.toX, preview.toY);

    ctx.save();
    ctx.strokeStyle = preview.valid ? '#2ee59d' : '#ff4757';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Snap target reticle
    ctx.strokeStyle = preview.valid ? '#2ee59d' : '#ff4757';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p2.x, p2.y, 7, 0, Math.PI * 2);
    ctx.stroke();

    // CAD length + angle + cost callout pill
    const mx = (p1.x + p2.x) * 0.5;
    const my = (p1.y + p2.y) * 0.5 - 16;
    const label = preview.valid
      ? `${preview.length.toFixed(1)}m | θ=${Math.round(preview.angleDeg)}° | $${preview.cost}`
      : preview.reason || 'INVALID';

    ctx.font = '700 11px "Space Mono", monospace';
    const tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(8, 18, 30, 0.92)';
    ctx.strokeStyle = preview.valid ? '#2ee59d' : '#ff4757';
    ctx.lineWidth = 1;
    ctx.fillRect(mx - tw * 0.5, my - 10, tw, 20);
    ctx.strokeRect(mx - tw * 0.5, my - 10, tw, 20);
    ctx.fillStyle = preview.valid ? '#eaf4ff' : '#ff8a95';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, mx, my);
    ctx.restore();
  }

  private drawTruck(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const truck = state.truck;
    const spec = state.level.truck;
    const pos = this.worldToScreen(truck.x, truck.y);
    const wPx = spec.widthMeters * this.cam.scale;
    const hPx = spec.heightMeters * this.cam.scale;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(-truck.angle); // canvas Y is down, world angle is CCW

    const sprite = this.truckSprites.get(spec.spriteKey);
    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      // Bottom of wheels sits directly on y = 0 (road deck contact line)
      ctx.drawImage(sprite, -wPx * 0.5, -hPx + 3, wPx, hPx);
    } else {
      // Fallback crisp CAD truck silhouette
      ctx.fillStyle = '#ffbe3d';
      ctx.fillRect(-wPx * 0.45, -hPx * 0.85, wPx * 0.9, hPx * 0.65);
    }

    // In test mode, draw downward gravity load vector arrow above truck
    if (state.mode === 'sim') {
      const kN = Math.round(spec.massTons * 9.81);
      ctx.strokeStyle = '#ffbe3d';
      ctx.fillStyle = '#ffbe3d';
      ctx.lineWidth = 2;
      const topY = -hPx - 24;
      ctx.beginPath();
      ctx.moveTo(0, topY);
      ctx.lineTo(0, -hPx - 4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-5, -hPx - 10);
      ctx.lineTo(5, -hPx - 10);
      ctx.lineTo(0, -hPx - 3);
      ctx.closePath();
      ctx.fill();

      ctx.font = '700 10px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${kN} kN`, 0, topY - 6);
    }

    ctx.restore();
  }

  private drawForceVectors(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const sol = state.solution;
    if (!sol) return;

    const targetNodeId = state.hoveredNodeId ?? state.selectedNodeId;
    const nodeIdsToShow: number[] = [];

    if (targetNodeId !== null) {
      nodeIdsToShow.push(targetNodeId);
    } else if (state.showVectors) {
      for (const nd of state.nodes) {
        nodeIdsToShow.push(nd.id);
      }
    }

    if (nodeIdsToShow.length === 0) return;

    const deflScale = state.mode === 'sim' ? 2.6 : 0.8;
    ctx.save();

    for (const nid of nodeIdsToShow) {
      const nd = state.nodes.find((n) => n.id === nid);
      const jInfo = sol.jointInfo.get(nid);
      if (!nd || !jInfo) continue;

      const disp = sol.displacements.get(nid);
      const sp = this.worldToScreen(
        nd.x + (disp ? disp.ux * deflScale : 0),
        nd.y + (disp ? disp.uy * deflScale : 0),
      );

      for (const comp of jInfo.components) {
        const mag = Math.abs(comp.axialForce);
        if (mag < 2) continue;

        const isTension = comp.axialForce >= 0;
        const arrowLen = Math.min(56, 16 + mag * 0.14);
        // Tension pulls away from joint along member; compression pushes into joint
        const dirX = isTension ? comp.cosTheta : -comp.cosTheta;
        const dirY = isTension ? -comp.sinTheta : comp.sinTheta; // screen Y flipped

        const ex = sp.x + dirX * arrowLen;
        const ey = sp.y + dirY * arrowLen;

        ctx.strokeStyle = isTension ? '#29e3ff' : '#ff4d62';
        ctx.fillStyle = isTension ? '#29e3ff' : '#ff4d62';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Arrowhead
        const a = Math.atan2(ey - sp.y, ex - sp.x);
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(a - 0.42) * 8, ey - Math.sin(a - 0.42) * 8);
        ctx.lineTo(ex - Math.cos(a + 0.42) * 8, ey - Math.sin(a + 0.42) * 8);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawCollapseState(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const col = state.collapse;

    // Draw remaining unbroken links
    for (const link of col.links) {
      if (link.broken) continue;
      const na = col.nodeMap.get(link.a);
      const nb = col.nodeMap.get(link.b);
      if (!na || !nb) continue;
      const p1 = this.worldToScreen(na.x, na.y);
      const p2 = this.worldToScreen(nb.x, nb.y);
      this.drawBeamSegment(
        ctx,
        p1.x,
        p1.y,
        p2.x,
        p2.y,
        link.type,
        link.stressRatio,
        link.isTension,
        false,
        state.time,
      );
    }

    // Draw snapped tumbling beam debris
    for (const d of col.debris) {
      const half = d.length * 0.5;
      const dx = Math.cos(d.angle) * half;
      const dy = Math.sin(d.angle) * half;
      const p1 = this.worldToScreen(d.x - dx, d.y - dy);
      const p2 = this.worldToScreen(d.x + dx, d.y + dy);
      this.drawBeamSegment(
        ctx,
        p1.x,
        p1.y,
        p2.x,
        p2.y,
        d.type,
        d.stressRatio,
        d.isTension,
        false,
        state.time,
      );
    }

    // Draw nodes
    for (const cn of col.nodes) {
      const p = this.worldToScreen(cn.x, cn.y);
      this.drawJointNode(
        ctx,
        p.x,
        p.y,
        { id: cn.id, x: cn.x, y: cn.y, anchor: cn.anchor },
        false,
        false,
      );
    }
  }

  private drawCollapseParticles(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const col = state.collapse;
    ctx.save();

    // Weld sparks
    for (const sp of col.sparks) {
      const p = this.worldToScreen(sp.x, sp.y);
      const alpha = Math.max(0, sp.life / sp.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Water splashes
    for (const spl of col.splashes) {
      const p = this.worldToScreen(spl.x, spl.y);
      const alpha = Math.max(0, spl.life / spl.maxLife) * 0.85;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#9ceeff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, spl.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawSlowMoVignette(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    timeScale: number,
  ): void {
    ctx.save();
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(255, 24, 48, 0.24)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle CAD slow-mo indicator
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ff6b7a';
    ctx.textAlign = 'center';
    ctx.fillText(`● SLOW-MO COLLAPSE TRACKING (${timeScale.toFixed(2)}x)`, w * 0.5, h - 78);
    ctx.restore();
  }
}

function getStressColor(ratio: number, isTension: boolean, type: MemberType): string {
  const r = Math.max(0, Math.min(1.15, ratio));
  if (r < 0.04) {
    return type === 'road' ? '#6a7f96' : '#85a6c7';
  }
  const t = Math.min(1, r);
  if (isTension) {
    // Cool Steel -> Electric CAD Blue -> Glowing Cyan
    const red = Math.round(110 * (1 - t) + 12 * t);
    const green = Math.round(158 * (1 - t) + 218 * t);
    const blue = Math.round(196 * (1 - t) + 255 * t);
    return `rgb(${red}, ${green}, ${blue})`;
  } else {
    // Cool Steel -> Warning Coral -> High-Stress Crimson Red
    const red = Math.round(138 * (1 - t) + 255 * t);
    const green = Math.round(130 * (1 - t) + 42 * t);
    const blue = Math.round(138 * (1 - t) + 64 * t);
    return `rgb(${red}, ${green}, ${blue})`;
  }
}

export function getMemberMaxLength(type: MemberType): number {
  return MATERIAL_SPEC[type].maxLength;
}
