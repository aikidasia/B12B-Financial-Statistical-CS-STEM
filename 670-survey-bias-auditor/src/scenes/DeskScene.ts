import Phaser from 'phaser';
import { GRID_COLS, GRID_ROWS } from '../simulation/sampling';
import type { DrawResult, PopulationDot, SamplingMethod, SurveyCase } from '../types';

export interface GridViewportRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface DotVisualState {
  scale: number;
  targetScale: number;
  selected: boolean;
  revealDelay: number;
  revealed: boolean;
  pulsePhase: number;
}

export class DeskScene extends Phaser.Scene {
  private bgImage?: Phaser.GameObjects.Image;
  private gridGraphics?: Phaser.GameObjects.Graphics;
  private overlayGraphics?: Phaser.GameObjects.Graphics;
  private stampSprite?: Phaser.GameObjects.Image;
  private zoneLabel?: Phaser.GameObjects.Text;

  private dots: PopulationDot[] = [];
  private dotStates: DotVisualState[] = [];
  private activeCase: SurveyCase | null = null;
  private activeMethod: SamplingMethod | null = null;
  private gridRect: GridViewportRect = { x: 40, y: 160, width: 520, height: 320 };
  private demoMode = true;
  private demoTimer = 0;
  private animElapsed = 0;
  private onDotTickCb?: (step: number) => void;
  private onDrawCompleteCb?: () => void;
  private pendingComplete = false;
  private maxRevealDelay = 0;
  private revealTickCount = 0;

  constructor() {
    super({ key: 'DeskScene' });
  }

  public setCallbacks(onDotTick: (step: number) => void, onDrawComplete: () => void): void {
    this.onDotTickCb = onDotTick;
    this.onDrawCompleteCb = onDrawComplete;
  }

  public preload(): void {
    this.load.image('desk_bg', 'assets/backgrounds/desk_bg.png');
    this.load.image('stamp_approved', 'assets/sprites/stamp_approved.png');
  }

  public create(): void {
    this.bgImage = this.add.image(0, 0, 'desk_bg').setOrigin(0.5, 0.5).setDepth(0);
    this.gridGraphics = this.add.graphics().setDepth(5);
    this.overlayGraphics = this.add.graphics().setDepth(6);

    this.zoneLabel = this.add
      .text(0, 0, '', {
        fontFamily: 'SpaceMono, monospace',
        fontSize: '11px',
        color: '#ffd085',
        backgroundColor: 'rgba(15, 23, 38, 0.85)',
        padding: { x: 6, y: 3 },
      })
      .setDepth(8)
      .setVisible(false);

    this.stampSprite = this.add
      .image(0, 0, 'stamp_approved')
      .setDepth(20)
      .setAlpha(0)
      .setScale(0.55);

    this.handleResize(this.scale.width, this.scale.height);
    this.scale.on('resize', this.onScaleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.onScaleResize, this);
    });
  }

  private onScaleResize(gameSize: Phaser.Structs.Size): void {
    this.handleResize(gameSize.width, gameSize.height);
  }

  private handleResize(w: number, h: number): void {
    if (!this.bgImage) return;
    this.bgImage.setPosition(w * 0.5, h * 0.5);
    const scaleX = w / this.bgImage.width;
    const scaleY = h / this.bgImage.height;
    this.bgImage.setScale(Math.max(scaleX, scaleY));
    this.syncGridRectFromDom();
  }

  public syncGridRectFromDom(): void {
    const slot = document.getElementById('grid-stage-slot');
    if (slot && !this.demoMode) {
      const rect = slot.getBoundingClientRect();
      if (rect.width > 40 && rect.height > 40) {
        this.gridRect = {
          x: rect.left,
          y: rect.top,
          width: rect.width,
          height: rect.height,
        };
        return;
      }
    }
    // Centered full-bleed ambient grid during Title Screen
    const w = this.scale.width;
    const h = this.scale.height;
    const gw = Math.min(w * 0.72, 760);
    const gh = Math.min(h * 0.62, 420);
    this.gridRect = {
      x: (w - gw) * 0.5,
      y: (h - gh) * 0.5,
      width: gw,
      height: gh,
    };
  }

  public setDemoMode(enabled: boolean): void {
    this.demoMode = enabled;
    this.syncGridRectFromDom();
    if (enabled && this.zoneLabel) {
      this.zoneLabel.setVisible(false);
    }
  }

  public loadPopulation(surveyCase: SurveyCase, dots: PopulationDot[]): void {
    this.activeCase = surveyCase;
    this.dots = dots;
    this.activeMethod = null;
    this.pendingComplete = false;
    this.dotStates = dots.map((d) => ({
      scale: 0.75,
      targetScale: 1,
      selected: false,
      revealDelay: 0,
      revealed: false,
      pulsePhase: (d.col * 0.45 + d.row * 0.35) % (Math.PI * 2),
    }));
    if (this.zoneLabel) this.zoneLabel.setVisible(false);
    this.syncGridRectFromDom();
  }

  public animateDraw(draw: DrawResult): void {
    this.activeMethod = draw.method;
    this.animElapsed = 0;
    this.revealTickCount = 0;
    this.pendingComplete = true;

    const selectedOrder = new Map<number, number>();
    draw.selectedIndices.forEach((dotIdx, order) => selectedOrder.set(dotIdx, order));

    const staggerSec = 0.024;
    this.maxRevealDelay = draw.selectedIndices.length * staggerSec + 0.08;

    for (let i = 0; i < this.dotStates.length; i++) {
      const order = selectedOrder.get(i);
      const st = this.dotStates[i];
      if (order !== undefined) {
        st.selected = true;
        st.revealed = false;
        st.revealDelay = order * staggerSec;
        st.targetScale = 1.32;
      } else {
        st.selected = false;
        st.revealed = false;
        st.revealDelay = 0;
        st.targetScale = 0.78;
      }
    }
  }

  public playStampEffect(): void {
    if (!this.stampSprite) return;
    const cx = this.gridRect.x + this.gridRect.width * 0.5;
    const cy = this.gridRect.y + this.gridRect.height * 0.5;
    this.stampSprite.setPosition(cx, cy - 30).setAlpha(0.95).setScale(0.75).setAngle(-12);
    this.tweens.killTweensOf(this.stampSprite);
    this.tweens.add({
      targets: this.stampSprite,
      y: cy,
      scale: 0.48,
      duration: 140,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        this.tweens.add({
          targets: this.stampSprite,
          alpha: 0,
          duration: 420,
          delay: 180,
          ease: 'Sine.easeOut',
        });
      },
    });
  }

  public update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.syncGridRectFromDom();

    if (this.demoMode && this.dots.length > 0) {
      this.demoTimer += dt;
      if (this.demoTimer > 2.6) {
        this.demoTimer = 0;
        // Gentle ambient random highlight wave on title screen
        for (let i = 0; i < this.dotStates.length; i++) {
          const pick = Math.random() < 0.2;
          this.dotStates[i].selected = pick;
          this.dotStates[i].revealed = pick;
          this.dotStates[i].targetScale = pick ? 1.25 : 0.85;
        }
      }
    }

    if (this.pendingComplete) {
      this.animElapsed += dt;
      for (let i = 0; i < this.dotStates.length; i++) {
        const st = this.dotStates[i];
        if (st.selected && !st.revealed && this.animElapsed >= st.revealDelay) {
          st.revealed = true;
          st.scale = 1.65;
          this.revealTickCount++;
          if (this.revealTickCount % 2 === 1) {
            this.onDotTickCb?.(this.revealTickCount);
          }
        }
      }
      if (this.animElapsed >= this.maxRevealDelay) {
        this.pendingComplete = false;
        this.onDrawCompleteCb?.();
      }
    }

    this.drawPopulationGrid(dt);
  }

  private drawPopulationGrid(dt: number): void {
    if (!this.gridGraphics || !this.overlayGraphics || this.dots.length === 0) return;

    const g = this.gridGraphics;
    const og = this.overlayGraphics;
    g.clear();
    og.clear();

    const padX = 14;
    const padY = 12;
    const availW = Math.max(80, this.gridRect.width - padX * 2);
    const availH = Math.max(60, this.gridRect.height - padY * 2);
    const cellW = availW / GRID_COLS;
    const cellH = availH / GRID_ROWS;
    const baseRadius = Math.max(3.5, Math.min(cellW, cellH) * 0.34);

    // Subtle backing grid lines inside the stage
    g.lineStyle(1, 0x8fa8c8, this.demoMode ? 0.08 : 0.12);
    for (let c = 0; c <= GRID_COLS; c++) {
      const x = this.gridRect.x + padX + c * cellW;
      g.lineBetween(x, this.gridRect.y + padY, x, this.gridRect.y + padY + availH);
    }
    for (let r = 0; r <= GRID_ROWS; r++) {
      const y = this.gridRect.y + padY + r * cellH;
      g.lineBetween(this.gridRect.x + padX, y, this.gridRect.x + padX + availW, y);
    }

    // Visual overlay for Sampling Method
    if (!this.demoMode && this.activeCase && this.activeMethod) {
      if (this.activeMethod === 'convenience') {
        const hr = this.activeCase.hotspotRect;
        const rx = this.gridRect.x + padX + hr.col0 * cellW - 2;
        const ry = this.gridRect.y + padY + hr.row0 * cellH - 2;
        const rw = (hr.col1 - hr.col0 + 1) * cellW + 4;
        const rh = (hr.row1 - hr.row0 + 1) * cellH + 4;
        og.fillStyle(0xe69d35, 0.14);
        og.fillRoundedRect(rx, ry, rw, rh, 6);
        og.lineStyle(2, 0xe69d35, 0.85);
        og.strokeRoundedRect(rx, ry, rw, rh, 6);
        this.zoneLabel?.setText(hr.label).setPosition(rx + 4, Math.max(this.gridRect.y - 2, ry - 14)).setVisible(true);
      } else if (this.activeMethod === 'stratified') {
        // Draw crisp stratum divider bands
        const [sA, sB] = this.activeCase.strata;
        const colAEnd = sA.count / GRID_ROWS;
        const colBEnd = (sA.count + sB.count) / GRID_ROWS;
        og.lineStyle(2, 0x79ebc2, 0.72);
        const x1 = this.gridRect.x + padX + colAEnd * cellW;
        const x2 = this.gridRect.x + padX + colBEnd * cellW;
        og.lineBetween(x1, this.gridRect.y + padY - 2, x1, this.gridRect.y + padY + availH + 2);
        og.lineBetween(x2, this.gridRect.y + padY - 2, x2, this.gridRect.y + padY + availH + 2);
        this.zoneLabel
          ?.setText('Proportional Stratum Bands')
          .setPosition(this.gridRect.x + padX + 4, this.gridRect.y - 2)
          .setVisible(true);
      } else if (this.activeMethod === 'voluntary') {
        this.zoneLabel
          ?.setText('Self-Selected Vocal Respondents')
          .setPosition(this.gridRect.x + padX + 4, this.gridRect.y - 2)
          .setVisible(true);
      } else {
        this.zoneLabel
          ?.setText('Uniform Random Draw (Every Dot Equal Chance)')
          .setPosition(this.gridRect.x + padX + 4, this.gridRect.y - 2)
          .setVisible(true);
      }
    } else {
      this.zoneLabel?.setVisible(false);
    }

    const hasActiveDraw = this.activeMethod !== null || this.demoMode;

    // Render all 120 population dots
    for (let i = 0; i < this.dots.length; i++) {
      const d = this.dots[i];
      const st = this.dotStates[i];
      st.pulsePhase += dt * 2.4;
      st.scale += (st.targetScale - st.scale) * Math.min(1, dt * 12);

      const cx = this.gridRect.x + padX + (d.col + 0.5) * cellW;
      const cy = this.gridRect.y + padY + (d.row + 0.5) * cellH;
      const breath = 1 + Math.sin(st.pulsePhase) * 0.04;
      const r = baseRadius * st.scale * breath;

      const isSelectedNow = st.selected && st.revealed;
      const alpha = this.demoMode
        ? isSelectedNow
          ? 0.9
          : 0.32
        : hasActiveDraw
          ? isSelectedNow
            ? 1.0
            : 0.34
          : 0.88;

      // Selection halo ring
      if (isSelectedNow) {
        const ringColor = d.supports ? 0x5ee6b5 : 0xff7a7a;
        og.lineStyle(2.2, ringColor, 0.95);
        og.strokeCircle(cx, cy, r + 3.2);
        if (this.activeMethod === 'voluntary' && d.vocalWeight >= 6) {
          og.lineStyle(1, 0xff9f43, 0.55);
          og.strokeCircle(cx, cy, r + 6.2);
        }
      }

      // Main stratum-colored dot
      g.fillStyle(d.colorInt, alpha);
      g.fillCircle(cx, cy, r);

      // Subtle inner opinion pip (bright center = supports, dark hollow = opposes)
      if (!this.demoMode) {
        if (d.supports) {
          g.fillStyle(0xf4efe6, isSelectedNow ? 0.95 : 0.45);
          g.fillCircle(cx, cy, Math.max(1.5, r * 0.34));
        } else {
          g.fillStyle(0x0f1726, isSelectedNow ? 0.82 : 0.45);
          g.fillCircle(cx, cy, Math.max(1.5, r * 0.34));
        }
      }
    }
  }
}
