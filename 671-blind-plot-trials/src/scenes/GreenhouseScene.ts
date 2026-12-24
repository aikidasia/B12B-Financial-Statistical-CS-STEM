import Phaser from 'phaser';
import { createInitialPlots, LEVELS, simulateTrialResult } from '../levels';
import { sound } from '../sound';
import {
  BlockId,
  GameScreen,
  HeaterState,
  LevelConfig,
  LevelPhase,
  PlotState,
  ToolMode,
  TrialResult,
} from '../types';
import { UIState } from '../ui';

interface PlotVisual {
  container: Phaser.GameObjects.Container;
  sunBg: Phaser.GameObjects.Rectangle;
  blockFrame: Phaser.GameObjects.Rectangle;
  soilSprite: Phaser.GameObjects.Sprite;
  plantSprite: Phaser.GameObjects.Sprite;
  frostSprite: Phaser.GameObjects.Image;
  assignIcon: Phaser.GameObjects.Image;
  topTag: Phaser.GameObjects.Text;
  bottomTag: Phaser.GameObjects.Text;
  yieldTag: Phaser.GameObjects.Text;
  warnRing: Phaser.GameObjects.Rectangle;
}

interface HeaterVisual {
  row: number;
  container: Phaser.GameObjects.Container;
  aura: Phaser.GameObjects.Arc;
  sprite: Phaser.GameObjects.Sprite;
  label: Phaser.GameObjects.Text;
}

const BLOCK_COLORS: Record<BlockId, number> = {
  none: 0x94a3b8,
  A: 0xf59e0b,
  B: 0x0ea5e9,
  C: 0xa855f7,
};

export class GreenhouseScene extends Phaser.Scene {
  private bgImage!: Phaser.GameObjects.Image;
  private sunOverlayGraphics!: Phaser.GameObjects.Graphics;
  private plotVisuals: PlotVisual[] = [];
  private heaterVisuals: HeaterVisual[] = [];
  private confettiEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;

  // Game state
  public screen: GameScreen = 'title';
  public levelIndex = 0;
  public phase: LevelPhase = 'diagnose';
  public plots: PlotState[] = [];
  public activeTool: ToolMode = 'bio';
  public blindEnabled = false;
  public score = 0;
  public levelCleared = 0;
  public diagnoseFeedback = '';
  public wrongChoiceIds: string[] = [];
  public trialElapsed = 0;
  public heaters: HeaterState[] = [];
  public result: TrialResult | null = null;
  public harvestedCount = 0;
  private paused = false;
  private triggeredFrostWaves = new Set<number>();
  private swayTime = 0;

  private onStateChanged?: (uiState: UIState, force?: boolean) => void;
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;

  constructor() {
    super('GreenhouseScene');
  }

  public setStateListener(cb: (uiState: UIState, force?: boolean) => void): void {
    this.onStateChanged = cb;
  }

  preload(): void {
    this.load.image('greenhouse_bg', 'assets/backgrounds/greenhouse_bg.png');
    this.load.spritesheet('soil_plots', 'assets/sprites/soil_plots_2x1.png', {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.spritesheet('plant_stages', 'assets/sprites/plant_stages_4x1.png', {
      frameWidth: 1024,
      frameHeight: 1024,
    });
    this.load.spritesheet('lab_heater', 'assets/sprites/lab_heater_2x1.png', {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.image('bio_flask', 'assets/sprites/bio_flask.png');
    this.load.image('placebo_vial', 'assets/sprites/placebo_vial.png');
    this.load.image('frost_crystal', 'assets/sprites/frost_crystal.png');
  }

  create(): void {
    // Reset per-run flags cleanly on scene create/restart
    this.paused = false;
    this.plotVisuals = [];
    this.heaterVisuals = [];
    this.triggeredFrostWaves.clear();

    if (!this.textures.exists('sparkle_dot')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(8, 8, 8);
      g.generateTexture('sparkle_dot', 16, 16);
      g.destroy();
    }

    this.bgImage = this.add.image(0, 0, 'greenhouse_bg').setOrigin(0.5, 0.5).setDepth(0);
    this.sunOverlayGraphics = this.add.graphics().setDepth(1);

    // Load initial level preview behind title screen
    this.loadLevel(0, false);
    this.screen = 'title';
    this.rebuildBoardVisuals();
    this.layoutBoard(this.scale.width, this.scale.height);

    this.resizeHandler = (gameSize: Phaser.Structs.Size) => {
      this.layoutBoard(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', this.resizeHandler);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = undefined;
      }
    });

    this.emitUI(true);
  }

  public getCurrentLevel(): LevelConfig {
    return LEVELS[this.levelIndex] ?? LEVELS[0];
  }

  public startGame(): void {
    sound.unlockAndStartBgm();
    sound.play('click');
    this.score = 0;
    this.levelCleared = 0;
    this.harvestedCount = 0;
    this.screen = 'playing';
    this.loadLevel(0, true);
  }

  public loadLevel(index: number, emit = true): void {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const lvl = this.getCurrentLevel();
    this.plots = createInitialPlots(lvl);
    this.phase = lvl.hasDiagnoseStep ? 'diagnose' : 'setup';
    this.activeTool = lvl.requiresBlocking ? 'blockA' : 'bio';
    this.blindEnabled = false;
    this.diagnoseFeedback = '';
    this.wrongChoiceIds = [];
    this.trialElapsed = 0;
    this.result = null;
    this.triggeredFrostWaves.clear();
    this.heaters = Array.from({ length: lvl.rows }, (_, row) => ({
      row,
      activeRemaining: 0,
      cooldownRemaining: 0,
    }));

    this.clearConfetti();
    this.rebuildBoardVisuals();
    this.layoutBoard(this.scale.width, this.scale.height);
    if (emit) this.emitUI(true);
  }

  public selectDiagnosticChoice(choiceId: string): void {
    if (this.phase !== 'diagnose') return;
    sound.unlockAndStartBgm();
    const lvl = this.getCurrentLevel();
    const choice = lvl.choices.find((c) => c.id === choiceId);
    if (!choice) return;

    if (choice.correct) {
      sound.play('success');
      this.score += 150;
      this.diagnoseFeedback = '';
      this.phase = 'setup';
      // Reset plot growth to sprout for clean setup
      for (const p of this.plots) {
        p.growth = 0.08;
        if (lvl.index === 0) {
          // Leave initial confounded assignment visible so player sees what they're fixing
        }
      }
      this.syncPlotVisuals();
      this.emitUI(true);
    } else {
      sound.play('error');
      if (!this.wrongChoiceIds.includes(choiceId)) {
        this.wrongChoiceIds.push(choiceId);
      }
      this.diagnoseFeedback = choice.feedback;
      this.emitUI(true);
    }
  }

  public selectTool(tool: ToolMode): void {
    sound.unlockAndStartBgm();
    sound.play('click');
    this.activeTool = tool;
    this.emitUI(true);
  }

  public toggleBlind(): void {
    if (this.phase !== 'setup') return;
    sound.unlockAndStartBgm();
    this.blindEnabled = !this.blindEnabled;
    sound.play('blind', this.blindEnabled ? 1.08 : 0.92);
    this.syncPlotVisuals();
    this.emitUI(true);
  }

  public autoBlock(): void {
    if (this.phase !== 'setup') return;
    sound.unlockAndStartBgm();
    sound.play('assign');
    const blockIds: BlockId[] = ['A', 'B', 'C'];
    const strataMap = new Map<string, BlockId>();
    let nextIdx = 0;
    for (const p of this.plots) {
      const key = `${p.sunlight}|${p.soil}`;
      if (!strataMap.has(key)) {
        strataMap.set(key, blockIds[nextIdx % blockIds.length]);
        nextIdx++;
      }
      p.block = strataMap.get(key) ?? 'A';
    }
    this.syncPlotVisuals();
    this.emitUI(true);
  }

  public randomizePlots(): void {
    if (this.phase !== 'setup') return;
    sound.unlockAndStartBgm();
    sound.play('shuffle');
    const lvl = this.getCurrentLevel();
    const ctrlType = lvl.requiresPlacebo ? 'placebo' : 'control';

    // Stratified randomization within blocks (if blocked) or within environmental strata
    const groups = new Map<string, PlotState[]>();
    for (const p of this.plots) {
      const key =
        lvl.requiresBlocking && p.block !== 'none'
          ? `blk:${p.block}`
          : `${p.sunlight}|${p.soil}`;
      const arr = groups.get(key) ?? [];
      arr.push(p);
      groups.set(key, arr);
    }

    for (const group of groups.values()) {
      const shuffled = [...group];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const half = Math.floor(shuffled.length / 2);
      shuffled.forEach((p, idx) => {
        p.assignment = idx < half ? 'bio' : ctrlType;
      });
    }

    // Visual pop feedback
    for (const pv of this.plotVisuals) {
      this.tweens.add({
        targets: pv.container,
        scaleX: pv.container.scaleX * 1.07,
        scaleY: pv.container.scaleY * 1.07,
        duration: 110,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    }

    this.syncPlotVisuals();
    this.emitUI(true);
  }

  public runTrial(): void {
    if (this.phase !== 'setup') return;
    sound.unlockAndStartBgm();
    sound.play('grow');
    this.phase = 'running';
    this.trialElapsed = 0;
    this.result = null;
    this.triggeredFrostWaves.clear();

    for (const p of this.plots) {
      p.growth = 0.05;
      p.yieldKg = 0;
      p.frozen = false;
      p.frostExposure = 0;
    }
    for (const h of this.heaters) {
      h.activeRemaining = 0;
      h.cooldownRemaining = 0;
    }

    this.syncPlotVisuals();
    this.emitUI(true);
  }

  public activateHeater(row: number): void {
    if (this.phase !== 'running') return;
    const h = this.heaters.find((x) => x.row === row);
    if (!h || h.activeRemaining > 0 || h.cooldownRemaining > 0) return;

    sound.unlockAndStartBgm();
    sound.play('heater');
    h.activeRemaining = 4.6;
    h.cooldownRemaining = 0;

    // Immediately melt partial frost exposure on that row
    for (const p of this.plots) {
      if (p.row === row && !p.frozen) {
        p.frostExposure = Math.max(0, p.frostExposure - 0.5);
      }
    }

    const hv = this.heaterVisuals.find((v) => v.row === row);
    if (hv) {
      this.tweens.add({
        targets: hv.sprite,
        scaleX: hv.sprite.scaleX * 1.15,
        scaleY: hv.sprite.scaleY * 1.15,
        duration: 140,
        yoyo: true,
      });
    }

    this.syncPlotVisuals();
    this.emitUI(true);
  }

  public retrySetup(): void {
    sound.unlockAndStartBgm();
    sound.play('click');
    this.phase = 'setup';
    this.result = null;
    this.trialElapsed = 0;
    for (const p of this.plots) {
      p.growth = 0.08;
      p.frozen = false;
      p.frostExposure = 0;
    }
    this.syncPlotVisuals();
    this.emitUI(true);
  }

  public nextLevel(): void {
    sound.unlockAndStartBgm();
    sound.play('click');
    if (this.levelIndex + 1 < LEVELS.length) {
      this.loadLevel(this.levelIndex + 1, true);
    } else {
      this.enterFestival();
    }
  }

  public enterFestival(): void {
    sound.unlockAndStartBgm();
    sound.play('fanfare');
    this.screen = 'festival';
    this.levelIndex = 3;
    this.phase = 'results';
    this.harvestedCount = 0;

    // Populate all 12 plots with radiant mutant super-plants ready to harvest!
    const lvl = LEVELS[3];
    this.plots = createInitialPlots(lvl).map((p) => ({
      ...p,
      assignment: 'bio',
      block: p.row === 0 ? 'A' : p.row === 1 ? 'B' : 'C',
      growth: 1.0,
      frozen: false,
      harvested: false,
    }));

    this.rebuildBoardVisuals();
    this.layoutBoard(this.scale.width, this.scale.height);
    this.startFestivalConfetti();
    this.emitUI(true);
  }

  public pauseSim(): void {
    this.paused = true;
  }

  public resumeSim(): void {
    this.paused = false;
  }

  public stepSimulation(dt: number): void {
    this.swayTime += dt;

    // Subtle living plant sway
    for (let i = 0; i < this.plotVisuals.length; i++) {
      const pv = this.plotVisuals[i];
      const p = this.plots[i];
      if (!pv || !p) continue;
      if (p.growth > 0.25 && !p.frozen && !p.harvested) {
        pv.plantSprite.setAngle(Math.sin(this.swayTime * 2.1 + i * 0.7) * 3.5);
      } else {
        pv.plantSprite.setAngle(0);
      }
    }

    if (this.screen !== 'playing' || this.phase !== 'running') return;

    const lvl = this.getCurrentLevel();
    this.trialElapsed = Math.min(lvl.trialDuration, this.trialElapsed + dt);
    const progress = this.trialElapsed / lvl.trialDuration;

    // Update heaters
    for (const h of this.heaters) {
      if (h.activeRemaining > 0) {
        h.activeRemaining = Math.max(0, h.activeRemaining - dt);
        if (h.activeRemaining === 0) {
          h.cooldownRemaining = 2.0;
        }
      } else if (h.cooldownRemaining > 0) {
        h.cooldownRemaining = Math.max(0, h.cooldownRemaining - dt);
      }
    }

    // Active frost waves
    const activeRows = this.getActiveFrostRows();
    lvl.frostWaves.forEach((w, idx) => {
      if (this.trialElapsed >= w.startTime && !this.triggeredFrostWaves.has(idx)) {
        this.triggeredFrostWaves.add(idx);
        sound.play('frost');
      }
    });

    // Update plot growth & frost exposure
    for (const p of this.plots) {
      const rowHeated = this.heaters.some((h) => h.row === p.row && h.activeRemaining > 0);
      if (activeRows.includes(p.row) && !rowHeated) {
        p.frostExposure = Math.min(1, p.frostExposure + dt * 0.42);
        if (p.frostExposure >= 1 && !p.frozen) {
          p.frozen = true;
          sound.play('error', 0.85);
        }
      } else if (rowHeated) {
        p.frostExposure = Math.max(0, p.frostExposure - dt * 0.9);
      }

      if (!p.frozen) {
        p.growth = Math.min(1, 0.05 + progress * 0.95);
      }
    }

    this.syncPlotVisuals();
    this.emitUI(false);

    if (this.trialElapsed >= lvl.trialDuration) {
      this.finishTrial();
    }
  }

  update(_time: number, delta: number): void {
    if (this.paused) return;
    const dt = Math.min(0.05, delta / 1000);
    this.stepSimulation(dt);
  }

  private finishTrial(): void {
    const lvl = this.getCurrentLevel();
    this.result = simulateTrialResult(lvl, this.plots, this.blindEnabled);
    this.phase = 'results';

    if (this.result.valid) {
      sound.play('success');
      this.score += 300 + (lvl.hasFrost ? (12 - this.result.frozenCount) * 25 : 0);
      this.levelCleared = Math.max(this.levelCleared, lvl.index + 1);
    } else {
      sound.play('error');
    }

    this.syncPlotVisuals();
    this.emitUI(true);
  }

  private getActiveFrostRows(): number[] {
    const lvl = this.getCurrentLevel();
    if (!lvl.hasFrost || this.phase !== 'running') return [];
    const rows: number[] = [];
    for (const w of lvl.frostWaves) {
      if (this.trialElapsed >= w.startTime && this.trialElapsed <= w.startTime + w.duration) {
        if (!rows.includes(w.targetRow)) rows.push(w.targetRow);
      }
    }
    return rows;
  }

  private getWarningFrostRows(): number[] {
    const lvl = this.getCurrentLevel();
    if (!lvl.hasFrost || this.phase !== 'running') return [];
    const rows: number[] = [];
    for (const w of lvl.frostWaves) {
      if (this.trialElapsed >= w.startTime - 1.6 && this.trialElapsed < w.startTime) {
        if (!rows.includes(w.targetRow)) rows.push(w.targetRow);
      }
    }
    return rows;
  }

  private handlePlotClick(plotIndex: number): void {
    const p = this.plots[plotIndex];
    if (!p) return;
    sound.unlockAndStartBgm();

    if (this.screen === 'festival') {
      if (!p.harvested) {
        p.harvested = true;
        this.harvestedCount++;
        this.score += 250;
        sound.play('harvest', 0.95 + (this.harvestedCount % 5) * 0.06);
        this.spawnHarvestBurst(plotIndex, p.mutantName);
        this.syncPlotVisuals();
        this.emitUI(true);
      }
      return;
    }

    if (this.screen !== 'playing') return;

    if (this.phase === 'running' && this.getCurrentLevel().hasFrost) {
      this.activateHeater(p.row);
      return;
    }

    if (this.phase !== 'setup') return;

    if (this.activeTool === 'blockA') {
      p.block = 'A';
    } else if (this.activeTool === 'blockB') {
      p.block = 'B';
    } else if (this.activeTool === 'blockC') {
      p.block = 'C';
    } else if (this.activeTool === 'bio') {
      p.assignment = p.assignment === 'bio' ? 'none' : 'bio';
    } else if (this.activeTool === 'control') {
      p.assignment = p.assignment === 'control' ? 'none' : 'control';
    } else if (this.activeTool === 'placebo') {
      p.assignment = p.assignment === 'placebo' ? 'none' : 'placebo';
    }

    sound.play('assign');
    const pv = this.plotVisuals[plotIndex];
    if (pv) {
      this.tweens.add({
        targets: pv.container,
        scaleX: pv.container.scaleX * 1.08,
        scaleY: pv.container.scaleY * 1.08,
        duration: 95,
        yoyo: true,
      });
    }

    this.syncPlotVisuals();
    this.emitUI(true);
  }

  private spawnHarvestBurst(plotIndex: number, plantName: string): void {
    const pv = this.plotVisuals[plotIndex];
    if (!pv) return;

    const emitter = this.add
      .particles(pv.container.x, pv.container.y, 'sparkle_dot', {
        speed: { min: 60, max: 190 },
        scale: { start: 0.75, end: 0 },
        lifespan: 650,
        tint: [0x10b981, 0xfacc15, 0xe879f9, 0x38bdf8],
        quantity: 18,
        emitting: false,
      })
      .setDepth(30);
    emitter.explode(18);
    this.time.delayedCall(750, () => emitter.destroy());

    const floatText = this.add
      .text(pv.container.x, pv.container.y - 14, `+250 ${plantName}!`, {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '18px',
        color: '#fef08a',
        stroke: '#0f2e28',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(35);

    this.tweens.add({
      targets: floatText,
      y: pv.container.y - 68,
      alpha: 0,
      duration: 1050,
      ease: 'Cubic.easeOut',
      onComplete: () => floatText.destroy(),
    });
  }

  private startFestivalConfetti(): void {
    this.clearConfetti();
    this.confettiEmitter = this.add
      .particles(0, 0, 'sparkle_dot', {
        x: { min: 40, max: Math.max(400, this.scale.width - 40) },
        y: -10,
        speedY: { min: 45, max: 115 },
        speedX: { min: -25, max: 25 },
        scale: { start: 0.55, end: 0.25 },
        lifespan: 4500,
        frequency: 110,
        tint: [0xfacc15, 0x34d399, 0xf472b6, 0x38bdf8, 0xc084fc],
      })
      .setDepth(25);
  }

  private clearConfetti(): void {
    if (this.confettiEmitter) {
      this.confettiEmitter.destroy();
      this.confettiEmitter = undefined;
    }
  }

  private rebuildBoardVisuals(): void {
    for (const pv of this.plotVisuals) pv.container.destroy();
    for (const hv of this.heaterVisuals) hv.container.destroy();
    this.plotVisuals = [];
    this.heaterVisuals = [];

    const lvl = this.getCurrentLevel();

    this.plots.forEach((plot, idx) => {
      const container = this.add.container(0, 0).setDepth(5);

      const sunBg = this.add.rectangle(0, 0, 152, 152, 0xfef08a, 0.28).setOrigin(0.5);
      const blockFrame = this.add
        .rectangle(0, 0, 148, 148)
        .setStrokeStyle(4, 0x94a3b8, 0)
        .setOrigin(0.5);
      const soilSprite = this.add
        .sprite(0, 0, 'soil_plots', plot.soil === 'loam' ? 0 : 1)
        .setDisplaySize(134, 134);
      const plantSprite = this.add
        .sprite(0, 0, 'plant_stages', 0)
        .setDisplaySize(110, 110);
      const frostSprite = this.add
        .image(0, 0, 'frost_crystal')
        .setDisplaySize(116, 116)
        .setAlpha(0);
      const assignIcon = this.add
        .image(42, -40, 'bio_flask')
        .setDisplaySize(42, 42)
        .setVisible(false);

      const warnRing = this.add
        .rectangle(0, 0, 146, 146)
        .setStrokeStyle(4, 0xef4444, 0)
        .setOrigin(0.5);

      const topTag = this.add
        .text(0, -64, '', {
          fontFamily: 'ChakraPetch, sans-serif',
          fontSize: '13px',
          color: '#ffffff',
          backgroundColor: '#0f5c52',
          padding: { x: 6, y: 2 },
        })
        .setOrigin(0.5);

      const bottomTag = this.add
        .text(0, 62, '', {
          fontFamily: 'ChakraPetch, sans-serif',
          fontSize: '12px',
          color: '#102a25',
          backgroundColor: '#f1f5f9',
          padding: { x: 5, y: 2 },
        })
        .setOrigin(0.5);

      const yieldTag = this.add
        .text(0, 2, '', {
          fontFamily: 'ChakraPetch, sans-serif',
          fontSize: '16px',
          color: '#ffffff',
          backgroundColor: '#0f2924',
          padding: { x: 6, y: 3 },
        })
        .setOrigin(0.5)
        .setVisible(false);

      container.add([
        sunBg,
        blockFrame,
        soilSprite,
        plantSprite,
        frostSprite,
        assignIcon,
        warnRing,
        topTag,
        bottomTag,
        yieldTag,
      ]);

      container.setInteractive(
        new Phaser.Geom.Rectangle(-74, -74, 148, 148),
        Phaser.Geom.Rectangle.Contains
      );
      if (container.input) container.input.cursor = 'pointer';
      container.on('pointerdown', () => this.handlePlotClick(idx));

      this.plotVisuals.push({
        container,
        sunBg,
        blockFrame,
        soilSprite,
        plantSprite,
        frostSprite,
        assignIcon,
        topTag,
        bottomTag,
        yieldTag,
        warnRing,
      });
    });

    // Row heaters for Level 4
    if (lvl.hasFrost && this.screen !== 'festival') {
      for (let r = 0; r < lvl.rows; r++) {
        const container = this.add.container(0, 0).setDepth(8);
        const aura = this.add.circle(0, 0, 56, 0xf97316, 0).setOrigin(0.5);
        const sprite = this.add.sprite(0, 0, 'lab_heater', 0).setDisplaySize(86, 86);
        const label = this.add
          .text(0, 52, `HEAT R${r + 1}`, {
            fontFamily: 'ChakraPetch, sans-serif',
            fontSize: '12px',
            color: '#ffffff',
            backgroundColor: '#9a3412',
            padding: { x: 5, y: 2 },
          })
          .setOrigin(0.5);

        container.add([aura, sprite, label]);
        container.setInteractive(
          new Phaser.Geom.Circle(0, 0, 48),
          Phaser.Geom.Circle.Contains
        );
        if (container.input) container.input.cursor = 'pointer';
        container.on('pointerdown', () => this.activateHeater(r));

        this.heaterVisuals.push({ row: r, container, aura, sprite, label });
      }
    }

    this.syncPlotVisuals();
  }

  private syncPlotVisuals(): void {
    const lvl = this.getCurrentLevel();
    const activeFrostRows = this.getActiveFrostRows();
    const warnFrostRows = this.getWarningFrostRows();

    this.plots.forEach((p, idx) => {
      const pv = this.plotVisuals[idx];
      if (!pv) return;

      // Sunlight tint
      if (p.sunlight === 'sunny') {
        pv.sunBg.setFillStyle(0xfef08a, 0.34);
      } else {
        pv.sunBg.setFillStyle(0x475569, 0.34);
      }

      // Block outline
      if (lvl.requiresBlocking && p.block !== 'none') {
        pv.blockFrame.setStrokeStyle(5, BLOCK_COLORS[p.block], 0.95);
      } else {
        pv.blockFrame.setStrokeStyle(4, 0x94a3b8, 0);
      }

      // Soil frame
      pv.soilSprite.setFrame(p.soil === 'loam' ? 0 : 1);

      // Plant growth frame & scale
      if (this.screen === 'festival') {
        pv.plantSprite.setVisible(!p.harvested);
        pv.plantSprite.setFrame(3);
        pv.plantSprite.setDisplaySize(124, 124);
        pv.plantSprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      } else {
        pv.plantSprite.setVisible(p.growth > 0.02);
        let stageFrame = 0;
        if (p.growth > 0.8) {
          stageFrame = p.assignment === 'bio' ? 3 : 2;
        } else if (p.growth > 0.5) {
          stageFrame = 2;
        } else if (p.growth > 0.25) {
          stageFrame = 1;
        }
        pv.plantSprite.setFrame(stageFrame);
        const size = 56 + p.growth * 62;
        pv.plantSprite.setDisplaySize(size, size);
        if (p.frozen) {
          pv.plantSprite.setTint(0x7dd3fc).setTintMode(Phaser.TintModes.MULTIPLY);
        } else {
          pv.plantSprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
        }
      }

      // Frost crystal overlay
      const isRowFrozenActive = activeFrostRows.includes(p.row);
      const isRowWarn = warnFrostRows.includes(p.row);
      const rowHeated = this.heaters.some((h) => h.row === p.row && h.activeRemaining > 0);
      if (p.frozen) {
        pv.frostSprite.setAlpha(0.92);
      } else if (isRowFrozenActive && !rowHeated) {
        pv.frostSprite.setAlpha(0.35 + p.frostExposure * 0.55);
      } else {
        pv.frostSprite.setAlpha(0);
      }

      // Warning ring (confounded in diagnose, or frost danger in running)
      if (this.phase === 'diagnose') {
        pv.warnRing.setStrokeStyle(4, 0xf59e0b, 0.78);
      } else if (isRowFrozenActive && !rowHeated) {
        pv.warnRing.setStrokeStyle(5, 0x38bdf8, 0.95);
      } else if (isRowWarn && !rowHeated) {
        pv.warnRing.setStrokeStyle(4, 0x7dd3fc, 0.7);
      } else if (rowHeated) {
        pv.warnRing.setStrokeStyle(4, 0xf97316, 0.85);
      } else {
        pv.warnRing.setStrokeStyle(4, 0xef4444, 0);
      }

      // Assignment icon & top tag
      if (this.screen === 'festival') {
        pv.assignIcon.setVisible(false);
        pv.topTag.setText(p.harvested ? 'HARVESTED' : p.mutantName.toUpperCase());
        pv.topTag.setBackgroundColor(p.harvested ? '#64748b' : '#9333ea');
        pv.bottomTag.setText(p.harvested ? '✓ Collected' : 'Tap to Harvest!');
      } else {
        const showBlind = this.blindEnabled && (this.phase === 'setup' || this.phase === 'running');
        if (showBlind && p.assignment !== 'none') {
          pv.assignIcon.setVisible(false);
          pv.topTag.setText(`BLIND ${p.blindCode}`);
          pv.topTag.setBackgroundColor('#0f5c52');
        } else if (p.assignment === 'bio') {
          pv.assignIcon.setTexture('bio_flask').setVisible(true);
          pv.topTag.setText('BIO-FERT');
          pv.topTag.setBackgroundColor('#059669');
        } else if (p.assignment === 'placebo') {
          pv.assignIcon.setTexture('placebo_vial').setVisible(true);
          pv.topTag.setText('PLACEBO');
          pv.topTag.setBackgroundColor('#0284c7');
        } else if (p.assignment === 'control') {
          pv.assignIcon.setVisible(false);
          pv.topTag.setText('CONTROL');
          pv.topTag.setBackgroundColor('#475569');
        } else {
          pv.assignIcon.setVisible(false);
          pv.topTag.setText('UNASSIGNED');
          pv.topTag.setBackgroundColor('#64748b');
        }

        const sunLabel = p.sunlight === 'sunny' ? 'SUN' : 'SHADE';
        const soilLabel = p.soil === 'loam' ? 'LOAM' : 'SAND';
        const blkLabel = lvl.requiresBlocking && p.block !== 'none' ? ` • BLK ${p.block}` : '';
        pv.bottomTag.setText(`${sunLabel} • ${soilLabel}${blkLabel}`);
      }

      // Yield readout on results
      if (this.screen === 'playing' && this.phase === 'results') {
        pv.yieldTag.setVisible(true);
        pv.yieldTag.setText(p.frozen ? `FROZEN ${p.yieldKg}kg` : `${p.yieldKg.toFixed(1)} kg`);
        pv.yieldTag.setBackgroundColor(p.frozen ? '#991b1b' : '#0f3d35');
      } else {
        pv.yieldTag.setVisible(false);
      }
    });

    // Update heater visuals
    for (const hv of this.heaterVisuals) {
      const h = this.heaters.find((x) => x.row === hv.row);
      if (!h) continue;
      const isHot = h.activeRemaining > 0;
      hv.sprite.setFrame(isHot ? 1 : 0);
      hv.aura.setAlpha(isHot ? 0.28 : 0);
      hv.label.setText(
        isHot
          ? `WARM ${h.activeRemaining.toFixed(0)}s`
          : h.cooldownRemaining > 0
            ? `CD ${h.cooldownRemaining.toFixed(0)}s`
            : `HEAT R${hv.row + 1}`
      );
      hv.label.setBackgroundColor(isHot ? '#ea580c' : h.cooldownRemaining > 0 ? '#64748b' : '#9a3412');
    }
  }

  private layoutBoard(width: number, height: number): void {
    if (!this.bgImage || width <= 0 || height <= 0) return;

    // Cover background cleanly
    const bgScale = Math.max(width / 2048, height / 1024);
    this.bgImage.setPosition(width * 0.5, height * 0.5).setScale(bgScale);

    const lvl = this.getCurrentLevel();
    const isFestival = this.screen === 'festival';
    const isTitle = this.screen === 'title';

    // Reserve right panel width during playing mode, and top HUD bar height
    const rightReserve = isTitle || isFestival ? 20 : Math.min(365, width * 0.43);
    const topReserve = isTitle ? 36 : isFestival ? 154 : 74;
    const bottomReserve = isFestival ? 86 : 18;
    const leftReserve = lvl.hasFrost && !isFestival ? 96 : 22;

    const availW = Math.max(240, width - leftReserve - rightReserve);
    const availH = Math.max(200, height - topReserve - bottomReserve);

    const cellBase = 166;
    const gridW = lvl.cols * cellBase;
    const gridH = lvl.rows * cellBase;
    const boardScale = Math.min(1.08, availW / gridW, availH / gridH);

    const stepX = cellBase * boardScale;
    const stepY = cellBase * boardScale;
    const startX = leftReserve + (availW - (lvl.cols - 1) * stepX) * 0.5;
    const startY = topReserve + (availH - (lvl.rows - 1) * stepY) * 0.5;

    this.plots.forEach((p, idx) => {
      const pv = this.plotVisuals[idx];
      if (!pv) return;
      const px = startX + p.col * stepX;
      const py = startY + p.row * stepY;
      pv.container.setPosition(px, py).setScale(boardScale);
    });

    // Position row heaters neatly along the left side of each row
    for (const hv of this.heaterVisuals) {
      const hx = Math.max(46, startX - stepX * 0.72);
      const hy = startY + hv.row * stepY;
      hv.container.setPosition(hx, hy).setScale(boardScale * 0.92);
    }

    // Soft sunlit zone beam accents behind plot rows
    this.sunOverlayGraphics.clear();
    for (let r = 0; r < lvl.rows; r++) {
      const rowPlot = this.plots.find((p) => p.row === r);
      if (!rowPlot) continue;
      const ry = startY + r * stepY;
      const rx = startX - stepX * 0.52;
      const rw = lvl.cols * stepX + stepX * 0.04;
      const rh = stepY * 0.92;
      if (rowPlot.sunlight === 'sunny') {
        this.sunOverlayGraphics.fillStyle(0xfef08a, 0.16);
      } else {
        this.sunOverlayGraphics.fillStyle(0x1e293b, 0.16);
      }
      this.sunOverlayGraphics.fillRoundedRect(rx, ry - rh * 0.5, rw, rh, 14);
    }
  }

  public getUIState(): UIState {
    return {
      screen: this.screen,
      level: this.getCurrentLevel(),
      phase: this.phase,
      plots: this.plots,
      activeTool: this.activeTool,
      blindEnabled: this.blindEnabled,
      score: this.score,
      muted: sound.isMuted(),
      diagnoseFeedback: this.diagnoseFeedback,
      wrongChoiceIds: this.wrongChoiceIds,
      trialProgress:
        this.phase === 'running'
          ? Math.min(1, this.trialElapsed / this.getCurrentLevel().trialDuration)
          : this.phase === 'results'
            ? 1
            : 0,
      activeFrostRows: this.getActiveFrostRows(),
      warningFrostRows: this.getWarningFrostRows(),
      heaters: this.heaters,
      result: this.result,
      harvestedCount: this.harvestedCount,
      totalFestivalPlants: this.plots.length,
    };
  }

  private emitUI(force = false): void {
    this.onStateChanged?.(this.getUIState(), force);
  }
}
