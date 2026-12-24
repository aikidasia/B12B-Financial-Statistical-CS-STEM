import Phaser from 'phaser';
import { getWaterTintHex } from '../chemistry';
import { bus } from '../events';
import type { PlantSimulation } from '../simulation';
import type { PlantSnapshot, StageId } from '../types';

interface StageNode {
  id: StageId;
  num: string;
  label: string;
  x: number;
  y: number;
  hitW: number;
  hitH: number;
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  waterRect?: Phaser.GameObjects.Rectangle;
  ringGfx?: Phaser.GameObjects.Graphics;
  statusLed: Phaser.GameObjects.Arc;
  metricText: Phaser.GameObjects.Text;
  selectionBox: Phaser.GameObjects.Rectangle;
}

interface FlowParticle {
  t: number; // 0..1 along pipe segment
  segIndex: number;
  speed: number;
}

interface PipeSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stageForColor: 'intake' | 'coag' | 'filter' | 'ph' | 'chlor' | 'release';
}

const WORLD_W = 1140;
const WORLD_H = 540;

export class PlantScene extends Phaser.Scene {
  private sim!: PlantSimulation;
  private floorTile!: Phaser.GameObjects.TileSprite;
  private pipeGfx!: Phaser.GameObjects.Graphics;
  private flowGfx!: Phaser.GameObjects.Graphics;
  private fxGfx!: Phaser.GameObjects.Graphics;
  private stageNodes = new Map<StageId, StageNode>();
  private hoveredStage: StageId | null = null;
  private latestState!: PlantSnapshot;

  private pipeSegments: PipeSegment[] = [];
  private particles: FlowParticle[] = [];
  private bubbles: Array<{ x: number; y: number; r: number; phase: number; speed: number }> = [];
  private pulseTime = 0;

  private onStateBound!: (snap: PlantSnapshot) => void;
  private onDoseBound!: (stage: StageId, colorHex: number) => void;
  private onReleaseBound!: (success: boolean) => void;
  private onBackwashBound!: () => void;
  private onResizeBound!: (gameSize: Phaser.Structs.Size) => void;

  constructor() {
    super({ key: 'PlantScene' });
  }

  init(data: { sim: PlantSimulation }): void {
    this.sim = data.sim;
    this.stageNodes.clear();
    this.hoveredStage = null;
    this.pulseTime = 0;
  }

  preload(): void {
    this.load.image('plant_floor', 'assets/backgrounds/plant_floor.png');
    this.load.image('basin_frame', 'assets/sprites/basin_frame.png');
    this.load.image('buffer_tank', 'assets/sprites/buffer_tank.png');
    this.load.image('filter_rack', 'assets/sprites/filter_rack.png');
    this.load.image('valve_station', 'assets/sprites/valve_station.png');
  }

  create(): void {
    this.latestState = this.sim.getSnapshot();

    // Tiled architectural engineering floor
    this.floorTile = this.add
      .tileSprite(WORLD_W / 2, WORLD_H / 2, WORLD_W * 2.4, WORLD_H * 2.4, 'plant_floor')
      .setTileScale(0.32, 0.32)
      .setAlpha(0.92)
      .setDepth(0);

    this.pipeGfx = this.add.graphics().setDepth(2);
    this.flowGfx = this.add.graphics().setDepth(3);
    this.fxGfx = this.add.graphics().setDepth(15);

    this.buildSchematicLayout();
    this.initParticles();
    this.drawStaticPipes();

    // Background click clears stage selection
    this.input.on('pointerdown', (_ptr: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]) => {
      if (currentlyOver.length === 0 && this.latestState.screen === 'playing') {
        this.sim.selectStage(null);
      }
    });

    // Event listeners
    this.onStateBound = (snap: PlantSnapshot) => {
      this.latestState = snap;
      this.syncVisuals();
      this.updateCameraFraming(this.scale.width, this.scale.height);
    };
    this.onDoseBound = (stage: StageId, colorHex: number) => {
      this.spawnDoseRipple(stage, colorHex);
    };
    this.onReleaseBound = (success: boolean) => {
      this.spawnReleaseBurst(success);
    };
    this.onBackwashBound = () => {
      this.spawnDoseRipple('filtration', 0x38bdf8);
    };
    this.onResizeBound = (gameSize: Phaser.Structs.Size) => {
      this.updateCameraFraming(gameSize.width, gameSize.height);
    };

    bus.on('state:changed', this.onStateBound);
    bus.on('vfx:dose', this.onDoseBound);
    bus.on('vfx:release', this.onReleaseBound);
    bus.on('vfx:backwash', this.onBackwashBound);
    this.scale.on('resize', this.onResizeBound);

    this.events.once('shutdown', () => {
      bus.off('state:changed', this.onStateBound);
      bus.off('vfx:dose', this.onDoseBound);
      bus.off('vfx:release', this.onReleaseBound);
      bus.off('vfx:backwash', this.onBackwashBound);
      this.scale.off('resize', this.onResizeBound);
    });

    this.syncVisuals();
    this.updateCameraFraming(this.scale.width, this.scale.height);
  }

  private buildSchematicLayout(): void {
    // 2-row Left-to-Right schematic:
    // Row 1 (y = 148): Stage 1 Intake/Buffer (195) -> Stage 2 Coagulation (570) -> Stage 3 Microfiltration (945)
    // Row 2 (y = 392): Stage 4 pH Neutralization (195) -> Stage 5 Chlorination (570) -> Stage 6 Grid Release (945)
    const row1Y = 146;
    const row2Y = 392;
    const col1X = 195;
    const col2X = 570;
    const col3X = 945;

    this.pipeSegments = [
      // Raw intake header entering Stage 1
      { x1: 20, y1: row1Y, x2: col1X - 88, y2: row1Y, stageForColor: 'intake' },
      // Stage 1 -> Stage 2
      { x1: col1X + 88, y1: row1Y, x2: col2X - 115, y2: row1Y, stageForColor: 'intake' },
      // Stage 2 -> Stage 3
      { x1: col2X + 115, y1: row1Y, x2: col3X - 102, y2: row1Y, stageForColor: 'coag' },
      // Mid-channel return conduit: Stage 3 right -> down -> across -> down -> Stage 4 left
      { x1: col3X + 102, y1: row1Y, x2: 1098, y2: row1Y, stageForColor: 'filter' },
      { x1: 1098, y1: row1Y, x2: 1098, y2: 268, stageForColor: 'filter' },
      { x1: 1098, y1: 268, x2: 42, y2: 268, stageForColor: 'filter' },
      { x1: 42, y1: 268, x2: 42, y2: row2Y, stageForColor: 'filter' },
      { x1: 42, y1: row2Y, x2: col1X - 115, y2: row2Y, stageForColor: 'filter' },
      // Stage 4 -> Stage 5
      { x1: col1X + 115, y1: row2Y, x2: col2X - 115, y2: row2Y, stageForColor: 'ph' },
      // Stage 5 -> Stage 6
      { x1: col2X + 115, y1: row2Y, x2: col3X - 106, y2: row2Y, stageForColor: 'chlor' },
      // Stage 6 -> Municipal Grid Outfall
      { x1: col3X + 106, y1: row2Y, x2: 1126, y2: row2Y, stageForColor: 'release' },
    ];

    this.createStageNode({
      id: 'intake',
      num: '01',
      label: 'INTAKE & SURGE BUFFER',
      x: col1X,
      y: row1Y,
      spriteKey: 'buffer_tank',
      scale: 0.4,
      hitW: 210,
      hitH: 185,
      hasRing: true,
    });

    this.createStageNode({
      id: 'coagulation',
      num: '02',
      label: 'COAGULATION BASIN',
      x: col2X,
      y: row1Y,
      spriteKey: 'basin_frame',
      scale: 0.52,
      hitW: 245,
      hitH: 185,
      hasWater: true,
    });

    this.createStageNode({
      id: 'filtration',
      num: '03',
      label: 'MICROFILTRATION RACK',
      x: col3X,
      y: row1Y,
      spriteKey: 'filter_rack',
      scale: 0.56,
      hitW: 235,
      hitH: 175,
    });

    this.createStageNode({
      id: 'ph',
      num: '04',
      label: 'pH NEUTRALIZATION',
      x: col1X,
      y: row2Y,
      spriteKey: 'basin_frame',
      scale: 0.52,
      hitW: 245,
      hitH: 185,
      hasWater: true,
    });

    this.createStageNode({
      id: 'chlorination',
      num: '05',
      label: 'AERATION & CHLORINATION',
      x: col2X,
      y: row2Y,
      spriteKey: 'basin_frame',
      scale: 0.52,
      hitW: 245,
      hitH: 185,
      hasWater: true,
    });

    this.createStageNode({
      id: 'release',
      num: '06',
      label: 'MUNICIPAL GRID VALVE',
      x: col3X,
      y: row2Y,
      spriteKey: 'valve_station',
      scale: 0.54,
      hitW: 235,
      hitH: 175,
    });

    // Schematic intake / outfall end labels
    this.add
      .text(16, row1Y - 46, 'RAW RUNOFF IN ►', {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '12px',
        color: '#f59e0b',
        backgroundColor: 'rgba(9, 20, 30, 0.88)',
        padding: { x: 6, y: 3 },
      })
      .setDepth(6);

    this.add
      .text(1124, row2Y - 54, '► MUNICIPAL GRID', {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '12px',
        color: '#34d399',
        backgroundColor: 'rgba(9, 20, 30, 0.88)',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(1, 0)
      .setDepth(6);
  }

  private createStageNode(cfg: {
    id: StageId;
    num: string;
    label: string;
    x: number;
    y: number;
    spriteKey: string;
    scale: number;
    hitW: number;
    hitH: number;
    hasWater?: boolean;
    hasRing?: boolean;
  }): void {
    const container = this.add.container(cfg.x, cfg.y).setDepth(5);

    const selectionBox = this.add
      .rectangle(0, 0, cfg.hitW, cfg.hitH, 0x38bdf8, 0.06)
      .setStrokeStyle(2, 0x38bdf8, 0.25);
    container.add(selectionBox);

    const sprite = this.add.image(0, 0, cfg.spriteKey).setScale(cfg.scale);
    container.add(sprite);

    let waterRect: Phaser.GameObjects.Rectangle | undefined;
    if (cfg.hasWater) {
      // Recessed interior cavity of basin_frame.png (scaled by 0.52)
      waterRect = this.add
        .rectangle(0, 10, 146, 92, 0x16b8d8, 0.58)
        .setStrokeStyle(1, 0x7dd3fc, 0.45);
      container.add(waterRect);
    }

    let ringGfx: Phaser.GameObjects.Graphics | undefined;
    if (cfg.hasRing) {
      ringGfx = this.add.graphics();
      container.add(ringGfx);
    }

    // Header badge plate above equipment
    const plate = this.add
      .rectangle(0, -cfg.hitH / 2 + 12, cfg.hitW - 10, 24, 0x091622, 0.92)
      .setStrokeStyle(1, 0x38bdf8, 0.45);
    container.add(plate);

    const statusLed = this.add.circle(-cfg.hitW / 2 + 18, -cfg.hitH / 2 + 12, 5, 0xf59e0b);
    container.add(statusLed);

    const titleText = this.add
      .text(-cfg.hitW / 2 + 30, -cfg.hitH / 2 + 12, `${cfg.num} ${cfg.label}`, {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '12px',
        color: '#e6f4fa',
      })
      .setOrigin(0, 0.5);
    container.add(titleText);

    // Live metric readout plate at bottom of equipment
    const metricPlate = this.add
      .rectangle(0, cfg.hitH / 2 - 13, cfg.hitW - 22, 22, 0x091622, 0.92)
      .setStrokeStyle(1, 0x38bdf8, 0.35);
    container.add(metricPlate);

    const metricText = this.add
      .text(0, cfg.hitH / 2 - 13, '--', {
        fontFamily: 'SpaceMono, monospace',
        fontSize: '11px',
        color: '#bae6fd',
      })
      .setOrigin(0.5, 0.5);
    container.add(metricText);

    // Interactive zone
    const hitZone = this.add
      .zone(0, 0, cfg.hitW, cfg.hitH)
      .setInteractive({ useHandCursor: true });
    container.add(hitZone);

    hitZone.on('pointerover', () => {
      if (this.latestState.screen !== 'playing') return;
      this.hoveredStage = cfg.id;
      this.syncVisuals();
    });
    hitZone.on('pointerout', () => {
      if (this.hoveredStage === cfg.id) {
        this.hoveredStage = null;
        this.syncVisuals();
      }
    });
    hitZone.on('pointerdown', () => {
      if (this.latestState.screen === 'playing') {
        this.sim.selectStage(cfg.id);
      }
    });

    this.stageNodes.set(cfg.id, {
      id: cfg.id,
      num: cfg.num,
      label: cfg.label,
      x: cfg.x,
      y: cfg.y,
      hitW: cfg.hitW,
      hitH: cfg.hitH,
      container,
      sprite,
      waterRect,
      ringGfx,
      statusLed,
      metricText,
      selectionBox,
    });
  }

  private initParticles(): void {
    this.particles = [];
    this.pipeSegments.forEach((seg, idx) => {
      const len = Phaser.Math.Distance.Between(seg.x1, seg.y1, seg.x2, seg.y2);
      const count = Math.max(2, Math.round(len / 46));
      for (let i = 0; i < count; i++) {
        this.particles.push({
          t: i / count,
          segIndex: idx,
          speed: 72 / Math.max(40, len),
        });
      }
    });

    this.bubbles = [];
    for (let i = 0; i < 18; i++) {
      this.bubbles.push({
        x: (Math.random() - 0.5) * 126,
        y: (Math.random() - 0.5) * 74,
        r: 2 + Math.random() * 2.5,
        phase: Math.random() * Math.PI * 2,
        speed: 1.8 + Math.random() * 1.6,
      });
    }
  }

  private drawStaticPipes(): void {
    this.pipeGfx.clear();
    // Outer dark casing
    this.pipeGfx.lineStyle(18, 0x0b1a26, 0.95);
    for (const seg of this.pipeSegments) {
      this.pipeGfx.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
    }
    // Metallic pipe rim
    this.pipeGfx.lineStyle(14, 0x264459, 0.95);
    for (const seg of this.pipeSegments) {
      this.pipeGfx.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
    }
    // Translucent interior bore
    this.pipeGfx.lineStyle(8, 0x0f2b3d, 0.95);
    for (const seg of this.pipeSegments) {
      this.pipeGfx.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
    }
    // Pipe elbow joints
    this.pipeGfx.fillStyle(0x385e78, 1);
    const elbows = [
      [1098, 146],
      [1098, 268],
      [42, 268],
      [42, 392],
    ];
    for (const [ex, ey] of elbows) {
      this.pipeGfx.fillCircle(ex, ey, 10);
      this.pipeGfx.fillStyle(0x0f2b3d, 1);
      this.pipeGfx.fillCircle(ex, ey, 5);
      this.pipeGfx.fillStyle(0x385e78, 1);
    }
  }

  private syncVisuals(): void {
    const s = this.latestState;
    if (!s) return;

    const waterTint = getWaterTintHex(s.water.turbidity, s.water.ph);
    const coagTint = getWaterTintHex(s.water.turbidity, 7.0);
    const chlorTint = s.compliance.allSafe ? 0x10b981 : waterTint;

    for (const node of this.stageNodes.values()) {
      const selected = s.selectedStage === node.id;
      const hovered = this.hoveredStage === node.id;

      let ledColor = 0xf59e0b;
      let metric = '';

      switch (node.id) {
        case 'intake': {
          const danger = s.basinFill > 80 || (s.isSurge && !s.diversionOpen);
          ledColor = danger ? 0xef4444 : s.diversionOpen ? 0x38bdf8 : 0x10b981;
          metric = `LVL ${Math.round(s.basinFill)}% | BUF ${Math.round(s.bufferFill)}%`;
          if (node.ringGfx) {
            node.ringGfx.clear();
            const frac = Math.min(1, s.bufferFill / 100);
            if (frac > 0.01) {
              node.ringGfx.lineStyle(6, s.diversionOpen ? 0x38bdf8 : 0xf59e0b, 0.9);
              node.ringGfx.beginPath();
              node.ringGfx.arc(
                0,
                0,
                54,
                -Math.PI / 2,
                -Math.PI / 2 + Math.PI * 2 * frac,
                false
              );
              node.ringGfx.strokePath();
            }
          }
          break;
        }
        case 'coagulation':
          ledColor = s.compliance.turbidityOk
            ? 0x10b981
            : s.coag.dosed
              ? 0x38bdf8
              : 0xf59e0b;
          metric = `TURB ${s.water.turbidity.toFixed(2)} NTU`;
          if (node.waterRect) {
            node.waterRect.setFillStyle(coagTint, 0.62);
          }
          break;
        case 'filtration':
          ledColor = s.backwashing
            ? 0x38bdf8
            : s.filterFouling >= 75
              ? 0xef4444
              : s.filterFouling >= 45
                ? 0xf59e0b
                : 0x10b981;
          metric = s.backwashing
            ? `BACKWASH ${Math.round(s.backwashProgress * 100)}%`
            : `FOULING ${Math.round(s.filterFouling)}%`;
          break;
        case 'ph':
          ledColor = s.compliance.phOk ? 0x10b981 : 0xf59e0b;
          metric = `pH ${s.water.ph.toFixed(2)} (${s.compliance.phOk ? 'OK' : s.water.ph < 6.5 ? 'ACID' : 'BASE'})`;
          if (node.waterRect) {
            node.waterRect.setFillStyle(waterTint, 0.62);
          }
          break;
        case 'chlorination':
          ledColor =
            s.compliance.doOk && s.compliance.chlorineOk ? 0x10b981 : 0xf59e0b;
          metric = `DO ${s.water.dissolvedOxygen.toFixed(1)} | Cl₂ ${s.water.chlorine.toFixed(2)}`;
          if (node.waterRect) {
            node.waterRect.setFillStyle(chlorTint, 0.56);
          }
          break;
        case 'release':
          ledColor = s.compliance.allSafe ? 0x10b981 : 0x64748b;
          metric = s.compliance.allSafe ? 'READY TO RELEASE' : 'AWAITING SPECS';
          break;
      }

      node.statusLed.setFillStyle(ledColor);
      node.metricText.setText(metric);
      node.metricText.setColor(ledColor === 0x10b981 ? '#6ee7b7' : ledColor === 0xef4444 ? '#fca5a5' : '#bae6fd');

      if (selected) {
        node.selectionBox
          .setStrokeStyle(3, 0x38bdf8, 1)
          .setFillStyle(0x38bdf8, 0.14);
      } else if (hovered) {
        node.selectionBox
          .setStrokeStyle(2, 0x7dd3fc, 0.8)
          .setFillStyle(0x38bdf8, 0.08);
      } else if (node.id === 'release' && s.compliance.allSafe) {
        node.selectionBox
          .setStrokeStyle(2.5, 0x10b981, 0.9)
          .setFillStyle(0x10b981, 0.12);
      } else {
        node.selectionBox
          .setStrokeStyle(1.5, 0x38bdf8, 0.22)
          .setFillStyle(0x38bdf8, 0.02);
      }
    }
  }

  private spawnDoseRipple(stage: StageId, colorHex: number): void {
    const node = this.stageNodes.get(stage);
    if (!node) return;
    const ring = this.add
      .circle(node.x, node.y, 18, colorHex, 0.25)
      .setStrokeStyle(3, colorHex, 0.95)
      .setDepth(18);
    this.tweens.add({
      targets: ring,
      scale: 4.5,
      alpha: 0,
      duration: 620,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  private spawnReleaseBurst(success: boolean): void {
    const node = this.stageNodes.get('release');
    if (!node) return;
    const color = success ? 0x10b981 : 0xef4444;
    for (let i = 0; i < 2; i++) {
      const ring = this.add
        .circle(node.x, node.y, 24, color, 0.18)
        .setStrokeStyle(4, color, 0.95)
        .setDepth(18);
      this.tweens.add({
        targets: ring,
        scale: 4.2 + i * 1.4,
        alpha: 0,
        delay: i * 110,
        duration: 700,
        ease: 'Quad.easeOut',
        onComplete: () => ring.destroy(),
      });
    }
  }

  private updateCameraFraming(viewW: number, viewH: number): void {
    const cam = this.cameras?.main;
    if (!cam || viewW <= 0 || viewH <= 0) return;

    const topSafe = viewH < 460 ? 52 : 68;
    const bottomSafe = viewH < 460 ? 68 : 96;
    const panelOpen = this.latestState?.selectedStage !== null && viewW >= 880;
    const rightSafe = panelOpen ? 404 : 18;
    const leftSafe = 18;

    const availW = Math.max(260, viewW - leftSafe - rightSafe);
    const availH = Math.max(180, viewH - topSafe - bottomSafe);

    const zoom = Math.min(availW / WORLD_W, availH / WORLD_H, 1.35);
    cam.setZoom(zoom);

    const centerOffsetX = (rightSafe - leftSafe) / (2 * zoom);
    const centerOffsetY = (bottomSafe - topSafe) / (2 * zoom);
    cam.centerOn(WORLD_W / 2 + centerOffsetX, WORLD_H / 2 + centerOffsetY);
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(0.1, delta / 1000);
    this.pulseTime += dt;

    // Step simulation
    this.sim.step(dt);

    // Animate flow droplets along pipes
    const s = this.latestState;
    const flowSpeedMult = s?.paused ? 0 : s?.isSurge ? 1.85 : 1.0;

    this.flowGfx.clear();
    for (const p of this.particles) {
      p.t = (p.t + p.speed * dt * flowSpeedMult) % 1;
      const seg = this.pipeSegments[p.segIndex];
      const px = Phaser.Math.Linear(seg.x1, seg.x2, p.t);
      const py = Phaser.Math.Linear(seg.y1, seg.y2, p.t);

      let color = 0x38bdf8;
      if (seg.stageForColor === 'intake') {
        color = 0xd97706;
      } else if (seg.stageForColor === 'coag') {
        color = s.water.turbidity > 5 ? 0xb45309 : 0x38bdf8;
      } else if (seg.stageForColor === 'release') {
        color = s.compliance.allSafe ? 0x10b981 : 0x38bdf8;
      } else {
        color = getWaterTintHex(s.water.turbidity, s.water.ph);
      }

      this.flowGfx.fillStyle(color, 0.92);
      this.flowGfx.fillCircle(px, py, 3.6);
    }

    // Animate aeration bubbles in Stage 5 & backwash shimmer in Stage 3
    this.fxGfx.clear();
    if (s?.aerationOn) {
      const chlorNode = this.stageNodes.get('chlorination');
      if (chlorNode) {
        this.fxGfx.lineStyle(1.5, 0xe0f2fe, 0.85);
        for (const b of this.bubbles) {
          const r = b.r * (0.7 + 0.5 * Math.sin(this.pulseTime * b.speed * 3 + b.phase));
          this.fxGfx.strokeCircle(chlorNode.x + b.x, chlorNode.y + 10 + b.y, r);
        }
      }
    }

    if (s?.backwashing) {
      const fNode = this.stageNodes.get('filtration');
      if (fNode) {
        const alpha = 0.25 + 0.2 * Math.sin(this.pulseTime * 16);
        this.fxGfx.fillStyle(0x38bdf8, alpha);
        this.fxGfx.fillRoundedRect(fNode.x - 95, fNode.y - 44, 190, 88, 10);
      }
    }

    // Subtle attention pulse on next recommended stage
    if (s?.screen === 'playing' && s.selectedStage === null) {
      const target = this.getRecommendedStage(s);
      const node = target ? this.stageNodes.get(target) : undefined;
      if (node) {
        const pulse = 0.45 + 0.45 * Math.sin(this.pulseTime * 5.2);
        const col = target === 'release' ? 0x10b981 : target === 'intake' ? 0xef4444 : 0x38bdf8;
        this.fxGfx.lineStyle(3, col, pulse);
        this.fxGfx.strokeRoundedRect(
          node.x - node.hitW / 2 - 4,
          node.y - node.hitH / 2 - 4,
          node.hitW + 8,
          node.hitH + 8,
          6
        );
      }
    }
  }

  private getRecommendedStage(s: PlantSnapshot): StageId | null {
    if (s.isSurge && !s.diversionOpen && s.basinFill > 42 && s.bufferFill < 95) return 'intake';
    if (s.filterFouling >= 75 && !s.backwashing) return 'filtration';
    if (!s.compliance.turbidityOk) return 'coagulation';
    if (!s.compliance.phOk) return 'ph';
    if (!s.compliance.doOk || !s.compliance.chlorineOk) return 'chlorination';
    return 'release';
  }
}
