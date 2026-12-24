import type {
  ChainBeam,
  CircleTheoremDiagram,
  CoordCircleDiagram,
  FloatingText,
  ParallelLinesDiagram,
  Particle,
  Point2D,
  Puzzle,
  RightTriangleDiagram,
  TargetNode,
} from './types';

export interface StageRect {
  cx: number;
  cy: number;
  scale: number;
  width: number;
  height: number;
}

export class BlueprintRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private stage: StageRect = { cx: 640, cy: 340, scale: 220, width: 1280, height: 720 };

  public time = 0;
  public shakeTime = 0;
  public redFlash = 0;
  public cyanFlash = 0;
  public puzzleEnterAnim = 1;

  public particles: Particle[] = [];
  public beams: ChainBeam[] = [];
  public floaters: FloatingText[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.resize();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(320, Math.floor(rect.width || window.innerWidth));
    this.height = Math.max(240, Math.floor(rect.height || window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);

    // Reserve top space for HUD + sprint bar, bottom space for answer dock
    const isShortLandscape = this.height < 460;
    const topReserve = isShortLandscape ? 72 : 108;
    const bottomReserve = isShortLandscape ? 104 : 158;
    const availH = Math.max(140, this.height - topReserve - bottomReserve);
    const availW = Math.max(260, this.width - 48);

    const scale = Math.min(availW * 0.48, availH * 0.48, 255);
    const cy = topReserve + availH * 0.5;
    const cx = this.width * 0.5;

    this.stage = { cx, cy, scale, width: this.width, height: this.height };
  }

  public getStage(): StageRect {
    return this.stage;
  }

  public normToScreen(p: Point2D): Point2D {
    return {
      x: this.stage.cx + p.x * this.stage.scale,
      y: this.stage.cy + p.y * this.stage.scale,
    };
  }

  public spawnSolveBurst(normPos: Point2D, color = '#00F0FF', count = 24): void {
    const pt = this.normToScreen(normPos);
    const palette = [color, '#FFFFFF', '#5CE1FF', '#00B8D4'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = 75 + Math.random() * 210;
      const shapes: Array<'diamond' | 'square' | 'line'> = ['diamond', 'square', 'line'];
      this.particles.push({
        x: pt.x,
        y: pt.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 5,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.35,
        color: palette[i % palette.length],
        shape: shapes[i % shapes.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 8,
      });
    }
  }

  public spawnDiagramShower(): void {
    const { cx, cy, scale } = this.stage;
    for (let i = 0; i < 36; i++) {
      const rx = cx + (Math.random() - 0.5) * scale * 1.5;
      const ry = cy + (Math.random() - 0.5) * scale * 1.1;
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 140;
      this.particles.push({
        x: rx,
        y: ry,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        size: 3 + Math.random() * 4.5,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.4,
        color: i % 3 === 0 ? '#FFFFFF' : '#00F0FF',
        shape: i % 2 === 0 ? 'diamond' : 'line',
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 6,
      });
    }
  }

  public spawnChainBeam(fromNorm: Point2D, toNorm: Point2D): void {
    const a = this.normToScreen(fromNorm);
    const b = this.normToScreen(toNorm);
    this.beams.push({
      fromX: a.x,
      fromY: a.y,
      toX: b.x,
      toY: b.y,
      progress: 0,
      duration: 0.34,
    });
  }

  public spawnFloatingText(normPos: Point2D, text: string, subtext?: string, color = '#00F0FF'): void {
    const pt = this.normToScreen(normPos);
    this.floaters.push({
      x: pt.x,
      y: pt.y - 34,
      text,
      subtext,
      color,
      life: 0,
      maxLife: 0.85,
    });
  }

  public triggerWrongFeedback(): void {
    this.shakeTime = 0.24;
    this.redFlash = 0.45;
  }

  public triggerCorrectFeedback(): void {
    this.cyanFlash = 0.22;
  }

  public clearEffects(): void {
    this.particles = [];
    this.beams = [];
    this.floaters = [];
    this.shakeTime = 0;
    this.redFlash = 0;
    this.cyanFlash = 0;
  }

  public step(dt: number, puzzle: Puzzle | null): void {
    this.time += dt;
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.redFlash > 0) this.redFlash = Math.max(0, this.redFlash - dt * 1.8);
    if (this.cyanFlash > 0) this.cyanFlash = Math.max(0, this.cyanFlash - dt * 1.4);
    if (this.puzzleEnterAnim < 1) {
      this.puzzleEnterAnim = Math.min(1, this.puzzleEnterAnim + dt * 4.5);
    }

    if (puzzle) {
      for (const node of puzzle.nodes) {
        if (node.solved && node.solveAnim < 1) {
          node.solveAnim = Math.min(1, node.solveAnim + dt * 4.2);
        }
        const unlocked = !node.requires || puzzle.nodes.find((n) => n.id === node.requires)?.solved;
        if (unlocked && node.unlockAnim < 1) {
          node.unlockAnim = Math.min(1, node.unlockAnim + dt * 3.8);
        }
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt);
      p.vy *= Math.pow(0.08, dt);
      p.rotation += p.vRot * dt;
    }

    // Update chain beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.progress += dt / b.duration;
      if (b.progress >= 1) {
        this.beams.splice(i, 1);
      }
    }

    // Update floating texts
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life += dt;
      f.y -= 38 * dt;
      if (f.life >= f.maxLife) {
        this.floaters.splice(i, 1);
      }
    }
  }

  public hitTestNode(clientX: number, clientY: number, puzzle: Puzzle | null): TargetNode | null {
    if (!puzzle) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    let best: TargetNode | null = null;
    let bestDist = 42;

    for (const node of puzzle.nodes) {
      if (node.solved) continue;
      const unlocked = !node.requires || puzzle.nodes.find((n) => n.id === node.requires)?.solved;
      if (!unlocked) continue;
      const pt = this.normToScreen(node);
      const d = Math.hypot(x - pt.x, y - pt.y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  public render(puzzle: Puzzle | null, activeNodeId: string | null, isTitleOrOver: boolean): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    this.drawBlueprintBackdrop(ctx);

    if (isTitleOrOver || !puzzle) {
      this.drawAmbientTitleGeometry(ctx);
      ctx.restore();
      return;
    }

    // Apply subtle shake on error
    ctx.save();
    if (this.shakeTime > 0) {
      const mag = (this.shakeTime / 0.24) * 7;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // Subtle enter slide/scale
    const ease = 1 - Math.pow(1 - this.puzzleEnterAnim, 3);
    const enterScale = 0.94 + 0.06 * ease;
    ctx.translate(this.stage.cx, this.stage.cy);
    ctx.scale(enterScale, enterScale);
    ctx.translate(-this.stage.cx, -this.stage.cy);
    ctx.globalAlpha = 0.25 + 0.75 * ease;

    // Draw subtle blueprint frame plate around the diagram
    this.drawDiagramFrame(ctx, puzzle);

    // Draw diagram by kind
    switch (puzzle.diagram.kind) {
      case 'right_triangle':
        this.drawRightTriangle(ctx, puzzle.diagram, puzzle.nodes);
        break;
      case 'parallel_lines':
        this.drawParallelLines(ctx, puzzle.diagram, puzzle.nodes);
        break;
      case 'circle_theorem':
        this.drawCircleTheorem(ctx, puzzle.diagram, puzzle.nodes);
        break;
      case 'coord_circle':
        this.drawCoordCircle(ctx, puzzle.diagram, puzzle.nodes);
        break;
    }

    // Draw chain beams
    this.drawChainBeams(ctx);

    // Draw interactive target nodes
    this.drawTargetNodes(ctx, puzzle.nodes, activeNodeId);

    ctx.restore();

    // Draw digital particles & floating score callouts
    this.drawParticles(ctx);
    this.drawFloaters(ctx);

    // Subtle edge feedback vignette
    if (this.redFlash > 0) {
      const grad = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        this.stage.scale * 0.4,
        this.width * 0.5,
        this.height * 0.5,
        Math.max(this.width, this.height) * 0.72,
      );
      grad.addColorStop(0, 'rgba(255, 56, 96, 0)');
      grad.addColorStop(1, `rgba(255, 56, 96, ${this.redFlash * 0.55})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }
    if (this.cyanFlash > 0) {
      const grad = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        this.stage.scale * 0.35,
        this.width * 0.5,
        this.height * 0.5,
        Math.max(this.width, this.height) * 0.72,
      );
      grad.addColorStop(0, `rgba(0, 240, 255, ${this.cyanFlash * 0.25})`);
      grad.addColorStop(1, 'rgba(0, 240, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    ctx.restore();
  }

  private drawBlueprintBackdrop(ctx: CanvasRenderingContext2D): void {
    // Deep obsidian radial gradient
    const bg = ctx.createRadialGradient(
      this.stage.cx,
      this.stage.cy,
      30,
      this.stage.cx,
      this.stage.cy,
      Math.max(this.width, this.height) * 0.82,
    );
    bg.addColorStop(0, '#0D1729');
    bg.addColorStop(0.55, '#09101C');
    bg.addColorStop(1, '#05080F');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // Fine blueprint minor grid (32px)
    const minor = 32;
    const major = 128;
    const offsetX = this.stage.cx % minor;
    const offsetY = this.stage.cy % minor;

    ctx.beginPath();
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.045)';
    ctx.lineWidth = 1;
    for (let x = offsetX; x < this.width; x += minor) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, this.height);
    }
    for (let y = offsetY; y < this.height; y += minor) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(this.width, y + 0.5);
    }
    ctx.stroke();

    // Major grid (128px)
    const majOffsetX = this.stage.cx % major;
    const majOffsetY = this.stage.cy % major;
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.095)';
    ctx.lineWidth = 1;
    for (let x = majOffsetX; x < this.width; x += major) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, this.height);
    }
    for (let y = majOffsetY; y < this.height; y += major) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(this.width, y + 0.5);
    }
    ctx.stroke();

    // Subtle '+' crosshairs at major intersections
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
    ctx.beginPath();
    for (let x = majOffsetX; x < this.width; x += major) {
      for (let y = majOffsetY; y < this.height; y += major) {
        ctx.moveTo(x - 4, y + 0.5);
        ctx.lineTo(x + 5, y + 0.5);
        ctx.moveTo(x + 0.5, y - 4);
        ctx.lineTo(x + 0.5, y + 5);
      }
    }
    ctx.stroke();
  }

  private drawAmbientTitleGeometry(ctx: CanvasRenderingContext2D): void {
    const { cx, cy, scale } = this.stage;
    const r = scale * 0.92;
    const t = this.time * 0.22;

    ctx.save();
    ctx.translate(cx, cy);

    // Outer dashed compass circle
    ctx.save();
    ctx.rotate(t * 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 10]);
    ctx.stroke();
    ctx.restore();

    // Inner inscribed rotating triangle
    ctx.save();
    ctx.rotate(-t * 0.55);
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
      const x = Math.cos(a) * r * 0.72;
      const y = Math.sin(a) * r * 0.72;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.26)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(0, 240, 255, 0.035)';
    ctx.fill();

    // Vertex nodes
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
      const x = Math.cos(a) * r * 0.72;
      const y = Math.sin(a) * r * 0.72;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#00F0FF';
      ctx.fill();
    }
    ctx.restore();

    // Right triangle accent
    ctx.save();
    ctx.rotate(t * 0.25);
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, r * 0.35);
    ctx.lineTo(r * 0.45, r * 0.35);
    ctx.lineTo(-r * 0.45, -r * 0.35);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(92, 225, 255, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private drawDiagramFrame(ctx: CanvasRenderingContext2D, puzzle: Puzzle): void {
    const { cx, cy, scale } = this.stage;
    const halfW = Math.min(this.width * 0.46, Math.max(scale * 1.24, 230));
    const halfH = scale * 0.94;
    const left = cx - halfW;
    const top = cy - halfH;
    const w = halfW * 2;
    const h = halfH * 2;

    // Subtle dark blueprint drafting plate
    ctx.fillStyle = 'rgba(7, 13, 24, 0.72)';
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
    ctx.lineWidth = 1.2;
    this.roundRect(ctx, left, top, w, h, 14);
    ctx.fill();
    ctx.stroke();

    // Corner blueprint brackets
    const bLen = 16;
    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    // TL
    ctx.moveTo(left, top + bLen);
    ctx.lineTo(left, top);
    ctx.lineTo(left + bLen, top);
    // TR
    ctx.moveTo(left + w - bLen, top);
    ctx.lineTo(left + w, top);
    ctx.lineTo(left + w, top + bLen);
    // BL
    ctx.moveTo(left, top + h - bLen);
    ctx.lineTo(left, top + h);
    ctx.lineTo(left + bLen, top + h);
    // BR
    ctx.moveTo(left + w - bLen, top + h);
    ctx.lineTo(left + w, top + h);
    ctx.lineTo(left + w, top + h - bLen);
    ctx.stroke();

    // Category tag in top-left of blueprint plate
    const tagFontSize = Math.max(11, Math.min(13, Math.round(scale * 0.058)));
    ctx.font = `700 ${tagFontSize}px "Space Mono", monospace`;
    ctx.fillStyle = '#00F0FF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`// ${puzzle.categoryLabel}`, left + 16, top + 12);

    // Step indicator in top-right of blueprint plate (e.g. CHAIN 1/2)
    const solvedCount = puzzle.nodes.filter((n) => n.solved).length;
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(180, 238, 255, 0.78)';
    ctx.fillText(
      puzzle.nodes.length > 1
        ? `CHAIN ${Math.min(solvedCount + 1, puzzle.nodes.length)}/${puzzle.nodes.length}`
        : 'SINGLE NODE',
      left + w - 16,
      top + 12,
    );
  }

  private drawRightTriangle(
    ctx: CanvasRenderingContext2D,
    d: RightTriangleDiagram,
    nodes: TargetNode[],
  ): void {
    const A = this.normToScreen(d.A);
    const B = this.normToScreen(d.B);
    const C = this.normToScreen(d.C);

    // Primary triangle fill & crisp stroke
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.lineTo(C.x, C.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 240, 255, 0.075)';
    ctx.fill();
    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Optional second chained triangle
    if (d.D) {
      const D = this.normToScreen(d.D);
      const n1Solved = nodes[0]?.solved;
      ctx.beginPath();
      ctx.moveTo(B.x, B.y);
      ctx.lineTo(C.x, C.y);
      ctx.lineTo(D.x, D.y);
      ctx.closePath();
      ctx.fillStyle = n1Solved ? 'rgba(0, 240, 255, 0.085)' : 'rgba(0, 240, 255, 0.03)';
      ctx.fill();
      ctx.strokeStyle = n1Solved ? '#00F0FF' : 'rgba(0, 240, 255, 0.45)';
      ctx.lineWidth = n1Solved ? 2.6 : 1.8;
      if (!n1Solved) ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Equal tick marks
    if (d.ticks) {
      ctx.strokeStyle = '#7CEEFF';
      ctx.lineWidth = 2;
      for (const tick of d.ticks) {
        const p1 = this.normToScreen(tick.from);
        const p2 = this.normToScreen(tick.to);
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        ctx.beginPath();
        ctx.moveTo(mx - nx * 8, my - ny * 8);
        ctx.lineTo(mx + nx * 8, my + ny * 8);
        ctx.stroke();
      }
    }

    // Angle arcs & right-angle squares
    for (const arc of d.angleArcs) {
      const v = this.normToScreen(arc.vertex);
      const p1 = this.normToScreen(arc.p1);
      const p2 = this.normToScreen(arc.p2);
      const linkedNode = arc.nodeId ? nodes.find((n) => n.id === arc.nodeId) : undefined;
      if (arc.isRight) {
        this.drawRightAngleSquare(ctx, v, p1, p2, 16);
      } else {
        const showLabel = !linkedNode || linkedNode.solved;
        this.drawAngleArc(
          ctx,
          v,
          p1,
          p2,
          28,
          showLabel ? arc.label : '',
          linkedNode?.solved ? '#4DFFBE' : '#7CEEFF',
        );
      }
    }

    // Side labels (non-node labels or solved node labels)
    for (const sl of d.sideLabels) {
      const linkedNode = sl.nodeId ? nodes.find((n) => n.id === sl.nodeId) : undefined;
      if (linkedNode && !linkedNode.solved) continue; // drawn as ? target node instead
      const p1 = this.normToScreen(sl.from);
      const p2 = this.normToScreen(sl.to);
      const mx = (p1.x + p2.x) * 0.5;
      const my = (p1.y + p2.y) * 0.5;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const off = (sl.offset ?? 0.12) * this.stage.scale;
      const lx = mx - (dy / len) * off;
      const ly = my + (dx / len) * off;

      this.drawBlueprintLabel(ctx, lx, ly, sl.text, linkedNode ? '#4DFFBE' : '#E8FAFF');
    }

    // Crisp vertex dots
    const verts = d.D ? [A, B, C, this.normToScreen(d.D)] : [A, B, C];
    for (const v of verts) {
      ctx.beginPath();
      ctx.arc(v.x, v.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#070B12';
      ctx.fill();
      ctx.strokeStyle = '#00F0FF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private drawParallelLines(
    ctx: CanvasRenderingContext2D,
    d: ParallelLinesDiagram,
    nodes: TargetNode[],
  ): void {
    const leftTop = this.normToScreen({ x: -0.85, y: d.yTop });
    const rightTop = this.normToScreen({ x: 0.85, y: d.yTop });
    const leftBot = this.normToScreen({ x: -0.85, y: d.yBot });
    const rightBot = this.normToScreen({ x: 0.85, y: d.yBot });

    // Parallel lines
    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(leftTop.x, leftTop.y);
    ctx.lineTo(rightTop.x, rightTop.y);
    ctx.moveTo(leftBot.x, leftBot.y);
    ctx.lineTo(rightBot.x, rightBot.y);
    ctx.stroke();

    // Parallel chevrons (>>) on left side of both lines
    this.drawParallelChevrons(ctx, leftTop.x + 36, leftTop.y);
    this.drawParallelChevrons(ctx, leftBot.x + 36, leftBot.y);

    // Transversal extended beyond intersections
    const tInt = this.normToScreen(d.topInt);
    const bInt = this.normToScreen(d.botInt);
    const dx = bInt.x - tInt.x;
    const dy = bInt.y - tInt.y;
    const ext = 0.42;
    ctx.strokeStyle = '#A8F4FF';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(tInt.x - dx * ext, tInt.y - dy * ext);
    ctx.lineTo(bInt.x + dx * ext, bInt.y + dy * ext);
    ctx.stroke();

    // Angle arcs
    for (const ang of d.angles) {
      const center = this.normToScreen(ang.center);
      const linkedNode = ang.nodeId ? nodes.find((n) => n.id === ang.nodeId) : undefined;
      const isSolved = linkedNode?.solved;
      const arcR = 32;

      ctx.beginPath();
      ctx.moveTo(center.x, center.y);
      ctx.arc(center.x, center.y, arcR, ang.startRad, ang.endRad);
      ctx.closePath();
      ctx.fillStyle = isSolved
        ? 'rgba(77, 255, 190, 0.2)'
        : ang.color === 'amber'
          ? 'rgba(255, 196, 61, 0.14)'
          : 'rgba(0, 240, 255, 0.16)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(center.x, center.y, arcR, ang.startRad, ang.endRad);
      ctx.strokeStyle = isSolved
        ? '#4DFFBE'
        : ang.color === 'amber'
          ? '#FFC43D'
          : ang.color === 'white'
            ? '#E8FAFF'
            : '#00F0FF';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      if (!linkedNode) {
        const midRad = (ang.startRad + ang.endRad) * 0.5;
        const lx = center.x + Math.cos(midRad) * (arcR + 22);
        const ly = center.y + Math.sin(midRad) * (arcR + 22);
        this.drawBlueprintLabel(ctx, lx, ly, ang.label, '#E8FAFF');
      }
    }

    // Intersection dots
    for (const pt of [tInt, bInt]) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#070B12';
      ctx.fill();
      ctx.strokeStyle = '#00F0FF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private drawCircleTheorem(
    ctx: CanvasRenderingContext2D,
    d: CircleTheoremDiagram,
    nodes: TargetNode[],
  ): void {
    const O = this.normToScreen(d.center);
    const R = d.radius * this.stage.scale;

    const getPt = (key: string): Point2D => {
      if (key === 'O') return O;
      const rad = d.points[key];
      return { x: O.x + Math.cos(rad) * R, y: O.y + Math.sin(rad) * R };
    };

    // Shaded sector if present
    if (d.sector) {
      ctx.beginPath();
      ctx.moveTo(O.x, O.y);
      ctx.arc(O.x, O.y, R, d.sector.startRad, d.sector.endRad);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0, 240, 255, 0.12)';
      ctx.fill();

      // Highlighted outer arc
      ctx.beginPath();
      ctx.arc(O.x, O.y, R, d.sector.startRad, d.sector.endRad);
      ctx.strokeStyle = '#4DFFBE';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // Main circle outline
    ctx.beginPath();
    ctx.arc(O.x, O.y, R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.75)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Segments (chords / radii / diameter)
    for (const seg of d.segments) {
      const p1 = getPt(seg.from);
      const p2 = getPt(seg.to);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = seg.dashed ? 'rgba(130, 232, 255, 0.72)' : '#00F0FF';
      ctx.lineWidth = seg.dashed ? 1.8 : 2.5;
      if (seg.dashed) ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      if (seg.label) {
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5 - 14;
        this.drawBlueprintLabel(ctx, mx, my, seg.label, '#E8FAFF');
      }
    }

    // Angle arcs
    for (const arc of d.angleArcs) {
      const v = getPt(arc.vertex);
      const p1 = getPt(arc.p1);
      const p2 = getPt(arc.p2);
      const linkedNode = arc.nodeId ? nodes.find((n) => n.id === arc.nodeId) : undefined;
      if (arc.isRight && linkedNode?.solved) {
        this.drawRightAngleSquare(ctx, v, p1, p2, 16);
      } else {
        const showLabel = !linkedNode || linkedNode.solved;
        this.drawAngleArc(
          ctx,
          v,
          p1,
          p2,
          arc.vertex === 'O' ? 28 : 26,
          showLabel ? arc.label : '',
          linkedNode?.solved ? '#4DFFBE' : '#E8FAFF',
        );
      }
    }

    // Center dot O
    ctx.beginPath();
    ctx.arc(O.x, O.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#00F0FF';
    ctx.fill();

    // Points on circumference
    for (const key of Object.keys(d.points)) {
      const pt = getPt(key);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#070B12';
      ctx.fill();
      ctx.strokeStyle = '#00F0FF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Optional given badge (e.g., "AB = DIAMETER" or "C = 12π")
    if (d.givenBadge) {
      const badgePos = this.normToScreen({ x: 0, y: -0.76 });
      this.drawBlueprintLabel(ctx, badgePos.x, badgePos.y, d.givenBadge, '#8BEFFF', true);
    }
  }

  private drawCoordCircle(
    ctx: CanvasRenderingContext2D,
    d: CoordCircleDiagram,
    nodes: TargetNode[],
  ): void {
    const compact = this.stage.scale < 150;
    const plotCenter = this.normToScreen({ x: 0, y: compact ? 0.19 : 0.12 });
    const half = (compact ? 0.56 : 0.64) * this.stage.scale;
    const stepPx = half / d.gridMax;

    // Equation banner at top of diagram plate (always clear of header)
    const frameTop = this.stage.cy - this.stage.scale * 0.94;
    const eqPos = this.normToScreen({ x: 0, y: -0.72 });
    const eqY = Math.max(eqPos.y, frameTop + 42);
    this.drawBlueprintLabel(ctx, eqPos.x, eqY, d.equation, '#FFFFFF', true);

    // Coordinate grid lines
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.13)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -d.gridMax; i <= d.gridMax; i++) {
      const gx = plotCenter.x + i * stepPx;
      const gy = plotCenter.y - i * stepPx;
      ctx.moveTo(gx, plotCenter.y - half);
      ctx.lineTo(gx, plotCenter.y + half);
      ctx.moveTo(plotCenter.x - half, gy);
      ctx.lineTo(plotCenter.x + half, gy);
    }
    ctx.stroke();

    // X and Y Axes
    ctx.strokeStyle = 'rgba(180, 240, 255, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(plotCenter.x - half - 8, plotCenter.y);
    ctx.lineTo(plotCenter.x + half + 8, plotCenter.y);
    ctx.moveTo(plotCenter.x, plotCenter.y - half - 8);
    ctx.lineTo(plotCenter.x, plotCenter.y + half + 8);
    ctx.stroke();

    // Axis labels
    ctx.font = '700 11px "Space Mono", monospace';
    ctx.fillStyle = 'rgba(155, 224, 245, 0.72)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('x', plotCenter.x + half + 16, plotCenter.y);
    ctx.fillText('y', plotCenter.x, plotCenter.y - half - 15);

    const cx = plotCenter.x + d.h * stepPx;
    const cy = plotCenter.y - d.k * stepPx;
    const rPx = d.r * stepPx;

    const centerNode = nodes.find((n) => n.id === d.centerNodeId);
    const radiusNode = nodes.find((n) => n.id === d.radiusNodeId);

    // Draw glowing circle
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 240, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = radiusNode?.solved ? '#4DFFBE' : '#00F0FF';
    ctx.lineWidth = 2.4;
    if (!centerNode?.solved) ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Radius line from center to right-top rim
    const angle = -0.56;
    const rimX = cx + Math.cos(angle) * rPx;
    const rimY = cy + Math.sin(angle) * rPx;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(rimX, rimY);
    ctx.strokeStyle = radiusNode?.solved ? '#4DFFBE' : 'rgba(0, 240, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Center crosshair
    ctx.strokeStyle = centerNode?.solved ? '#4DFFBE' : '#00F0FF';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy);
    ctx.lineTo(cx + 7, cy);
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx, cy + 7);
    ctx.stroke();
  }

  private drawTargetNodes(
    ctx: CanvasRenderingContext2D,
    nodes: TargetNode[],
    activeNodeId: string | null,
  ): void {
    for (const node of nodes) {
      const pt = this.normToScreen(node);
      const unlocked = !node.requires || nodes.find((n) => n.id === node.requires)?.solved;
      const isActive = node.id === activeNodeId && !node.solved && unlocked;

      if (node.solved) {
        // Crisp solved green-cyan pill
        const pop = 1 + Math.sin(node.solveAnim * Math.PI) * 0.16;
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.scale(pop, pop);
        this.drawBlueprintLabel(ctx, 0, 0, node.answer, '#4DFFBE', true);
        ctx.restore();
        continue;
      }

      if (!unlocked) {
        // Locked chained node: dimmed dashed circle with lock glyph
        ctx.save();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 17, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(7, 13, 24, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = '700 13px "Space Mono", monospace';
        ctx.fillStyle = 'rgba(130, 200, 225, 0.55)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', pt.x, pt.y + 1);
        ctx.restore();
        continue;
      }

      // Active or unlocked glowing "?" node
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 6.5);
      const outerR = isActive ? 22 + pulse * 6 : 19;

      if (isActive) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, outerR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 240, 255, ${0.55 - pulse * 0.32})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 18, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? 'rgba(0, 240, 255, 0.22)' : 'rgba(7, 13, 24, 0.9)';
      ctx.fill();
      ctx.strokeStyle = isActive ? '#00F0FF' : 'rgba(0, 240, 255, 0.72)';
      ctx.lineWidth = isActive ? 2.6 : 1.8;
      ctx.stroke();

      ctx.font = '700 18px "Space Mono", monospace';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', pt.x, pt.y + 1);
    }
  }

  private drawChainBeams(ctx: CanvasRenderingContext2D): void {
    for (const b of this.beams) {
      const p = Math.min(1, b.progress);
      const headX = b.fromX + (b.toX - b.fromX) * p;
      const headY = b.fromY + (b.toY - b.fromY) * p;
      const tailP = Math.max(0, p - 0.35);
      const tailX = b.fromX + (b.toX - b.fromX) * tailP;
      const tailY = b.fromY + (b.toY - b.fromY) * tailP;

      ctx.save();
      ctx.strokeStyle = '#00F0FF';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#00F0FF';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(headX, headY);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(headX, headY, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;

      if (p.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.75, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.75, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'square') {
        ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
      } else {
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-p.size * 1.2, 0);
        ctx.lineTo(p.size * 1.2, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawFloaters(ctx: CanvasRenderingContext2D): void {
    for (const f of this.floaters) {
      const t = f.life / f.maxLife;
      const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.85);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '700 18px "Space Mono", monospace';
      ctx.fillStyle = f.color;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 6;
      ctx.fillText(f.text, f.x, f.y);

      if (f.subtext) {
        ctx.font = '700 11px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#E8FAFF';
        ctx.fillText(f.subtext, f.x, f.y + 18);
      }
      ctx.restore();
    }
  }

  // --- Low-level crisp geometry helpers ---

  private drawRightAngleSquare(
    ctx: CanvasRenderingContext2D,
    v: Point2D,
    p1: Point2D,
    p2: Point2D,
    size: number,
  ): void {
    const u1x = p1.x - v.x;
    const u1y = p1.y - v.y;
    const l1 = Math.hypot(u1x, u1y) || 1;
    const u2x = p2.x - v.x;
    const u2y = p2.y - v.y;
    const l2 = Math.hypot(u2x, u2y) || 1;

    const a1 = { x: v.x + (u1x / l1) * size, y: v.y + (u1y / l1) * size };
    const a2 = { x: v.x + (u2x / l2) * size, y: v.y + (u2y / l2) * size };
    const corner = { x: a1.x + (u2x / l2) * size, y: a1.y + (u2y / l2) * size };

    ctx.beginPath();
    ctx.moveTo(a1.x, a1.y);
    ctx.lineTo(corner.x, corner.y);
    ctx.lineTo(a2.x, a2.y);
    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  private drawAngleArc(
    ctx: CanvasRenderingContext2D,
    v: Point2D,
    p1: Point2D,
    p2: Point2D,
    radius: number,
    label: string,
    color: string,
  ): void {
    let a1 = Math.atan2(p1.y - v.y, p1.x - v.x);
    let a2 = Math.atan2(p2.y - v.y, p2.x - v.x);
    let diff = a2 - a1;
    while (diff <= -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    const ccw = diff < 0;

    ctx.beginPath();
    ctx.arc(v.x, v.y, radius, a1, a2, ccw);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    if (label) {
      const mid = a1 + diff * 0.5;
      const lx = v.x + Math.cos(mid) * (radius + 18);
      const ly = v.y + Math.sin(mid) * (radius + 18);
      ctx.font = '700 13px "Space Mono", monospace';
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx, ly);
    }
  }

  private drawParallelChevrons(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const dx of [0, 8]) {
      ctx.moveTo(x + dx - 5, y - 6);
      ctx.lineTo(x + dx + 2, y);
      ctx.lineTo(x + dx - 5, y + 6);
    }
    ctx.stroke();
  }

  private drawBlueprintLabel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    color: string,
    boxed = false,
  ): void {
    const fontSize = Math.max(13, Math.min(16, Math.round(this.stage.scale * 0.072)));
    ctx.font = `700 ${fontSize}px "Space Mono", monospace`;
    const metrics = ctx.measureText(text);
    const padX = boxed ? 10 : 7;
    const padY = boxed ? 5 : 4;
    const w = metrics.width + padX * 2;
    const h = fontSize + padY * 2;

    ctx.fillStyle = 'rgba(7, 11, 18, 0.88)';
    this.roundRect(ctx, x - w * 0.5, y - h * 0.5, w, h, 6);
    ctx.fill();

    if (boxed) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
