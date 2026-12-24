import Phaser from 'phaser';
import EventEmitter from 'eventemitter3';
import {
  ALGO_META,
  type AlgoId,
  type DataPattern,
  type GameMode,
  type GameScreen,
  type GameStateSnapshot,
  type ManualSnapshot,
  type RaceLaneSnapshot,
  type ResultSummary,
} from '../types';
import { ManualSortEngine, type ManualActionResult } from '../algorithms/manualEngine';
import { RaceLaneEngine, generateDataset } from '../algorithms/raceEngines';
import type { ArenaAudio } from '../audio';

export interface ArenaEvents {
  stateChanged: (state: GameStateSnapshot) => void;
  manualUpdated: (snap: ManualSnapshot, feedback?: { ok: boolean; text: string }) => void;
  raceUpdated: (lanes: RaceLaneSnapshot[]) => void;
  resultReady: (summary: ResultSummary) => void;
}

interface ClickRegion {
  x: number;
  y: number;
  w: number;
  h: number;
  action: () => void;
}

interface FloatingLabel {
  text: Phaser.GameObjects.Text;
  vy: number;
  life: number;
  maxLife: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  life: number;
  maxLife: number;
}

function valueToNeonColor(val: number, maxVal: number): number {
  const t = Math.max(0, Math.min(1, (val - 1) / Math.max(1, maxVal - 1)));
  // Smooth neon spectrum: cyan (#00e5ff) -> electric blue (#3b82f6) -> purple (#a855f7) -> magenta (#ff4d8d) -> amber (#ffaa2b)
  const stops: [number, number, number][] = [
    [0, 229, 255],
    [59, 130, 246],
    [168, 85, 247],
    [255, 77, 141],
    [255, 170, 43],
  ];
  const scaled = t * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const f = scaled - idx;
  const c0 = stops[idx];
  const c1 = stops[idx + 1];
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * f);
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * f);
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * f);
  return (r << 16) | (g << 8) | b;
}

export class ArenaScene extends Phaser.Scene {
  public readonly bus = new EventEmitter<ArenaEvents>();
  private audio!: ArenaAudio;
  private onSaveRecord?: (score: number, grade: string, masteredAlgo?: AlgoId, raceCompleted?: boolean) => void;

  // Game state
  private screen: GameScreen = 'title';
  private mode: GameMode = 'title';
  private score = 0;
  private highScore = 0;
  private overtimeBonus = 0;
  private rushMeter = 0; // 0..100
  private overtime = false;
  private overtimePulseCooldown = 0;
  private elapsedSec = 0;
  private conveyorScroll = 0;
  private borderPulsePhase = 0;
  private screenFlashAlpha = 0;
  private screenFlashColor = 0x00e5ff;

  // Title background demo lanes
  private demoLanes: RaceLaneEngine[] = [];
  private demoStepAccum = 0;
  private demoResetTimer = 0;

  // Manual mode state
  private manualEngine = new ManualSortEngine('bubble', 8);
  private manualAlgo: AlgoId = 'bubble';
  private manualN = 8;

  // Benchmark race state
  private raceAlgos: AlgoId[] = ['bubble', 'merge'];
  private raceN: 16 | 128 = 16;
  private racePattern: DataPattern = 'random';
  private raceLanes: RaceLaneEngine[] = [];
  private raceRunning = false;
  private racePaused = false;
  private raceSpeed = 2; // 1, 2, 5, 10, 25
  private raceTurboActive = false;
  private raceTurboTimer = 0;
  private raceStepAccum = 0;
  private raceFinishCount = 0;
  private raceDataset: number[] = [];

  // Phaser display objects
  private floorTile!: Phaser.GameObjects.TileSprite;
  private gConveyor!: Phaser.GameObjects.Graphics;
  private gBars!: Phaser.GameObjects.Graphics;
  private gOverlay!: Phaser.GameObjects.Graphics;
  private gBorder!: Phaser.GameObjects.Graphics;
  private gParticles!: Phaser.GameObjects.Graphics;
  private cratePool: Phaser.GameObjects.Image[] = [];
  private labelPool: Phaser.GameObjects.Text[] = [];
  private gateSprites: Phaser.GameObjects.Image[] = [];
  private laneHeaderTexts: Phaser.GameObjects.Text[] = [];
  private floatingLabels: FloatingLabel[] = [];
  private particles: BurstParticle[] = [];
  private clickRegions: ClickRegion[] = [];

  private resizeHandler?: () => void;
  private hudEmitAccum = 0;

  constructor() {
    super({ key: 'ArenaScene' });
  }

  public configure(
    audio: ArenaAudio,
    initialHighScore: number,
    onSaveRecord: (score: number, grade: string, masteredAlgo?: AlgoId, raceCompleted?: boolean) => void
  ): void {
    this.audio = audio;
    this.highScore = initialHighScore;
    this.onSaveRecord = onSaveRecord;
  }

  public preload(): void {
    this.load.image('warehouse_floor', 'assets/backgrounds/warehouse_floor.png');
    this.load.image('crate_base', 'assets/sprites/crate_base.png');
    this.load.image('sorter_gate', 'assets/sprites/sorter_gate.png');
    this.load.image('turbo_booster', 'assets/sprites/turbo_booster.png');
  }

  public create(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    this.floorTile = this.add.tileSprite(0, 0, w, h, 'warehouse_floor').setOrigin(0, 0).setDepth(0);
    this.floorTile.setTint(0x9fb2c7);

    this.gConveyor = this.add.graphics().setDepth(2);
    this.gBars = this.add.graphics().setDepth(4);
    this.gOverlay = this.add.graphics().setDepth(8);
    this.gParticles = this.add.graphics().setDepth(12);
    this.gBorder = this.add.graphics().setDepth(20);

    // Pre-allocate pools for crates, labels, and gates
    this.cratePool = [];
    this.labelPool = [];
    this.gateSprites = [];
    this.laneHeaderTexts = [];
    for (let i = 0; i < 80; i++) {
      const sp = this.add.image(-200, -200, 'crate_base').setDepth(6).setVisible(false);
      this.cratePool.push(sp);
      const txt = this.add
        .text(-200, -200, '', {
          fontFamily: '"Space Mono", monospace',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#06101f',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(7)
        .setVisible(false);
      this.labelPool.push(txt);
    }
    for (let i = 0; i < 4; i++) {
      const gate = this.add.image(-200, -200, 'sorter_gate').setDepth(9).setVisible(false);
      this.gateSprites.push(gate);
      const hdr = this.add
        .text(0, 0, '', {
          fontFamily: '"Chakra Petch", sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#e2f4ff',
          backgroundColor: 'rgba(7, 16, 30, 0.78)',
          padding: { x: 8, y: 3 },
        })
        .setDepth(10)
        .setVisible(false);
      this.laneHeaderTexts.push(hdr);
    }

    this.initDemoLanes();

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.audio?.unlockAndStartBgm();
      if (this.mode !== 'manual' || this.screen !== 'playing') return;
      for (const reg of this.clickRegions) {
        if (
          pointer.x >= reg.x &&
          pointer.x <= reg.x + reg.w &&
          pointer.y >= reg.y &&
          pointer.y <= reg.y + reg.h
        ) {
          reg.action();
          break;
        }
      }
    });

    this.resizeHandler = () => {
      const nw = this.scale.width;
      const nh = this.scale.height;
      if (this.floorTile) {
        this.floorTile.setSize(nw, nh);
      }
    };
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
    });

    this.emitState();
  }

  private initDemoLanes(): void {
    const data = generateDataset(24, 'random');
    this.demoLanes = [new RaceLaneEngine('bubble', data), new RaceLaneEngine('merge', data)];
    this.demoStepAccum = 0;
    this.demoResetTimer = 0;
  }

  // ---- Public Mode Transitions ----
  public returnToTitle(): void {
    this.mode = 'title';
    this.screen = 'title';
    this.raceRunning = false;
    this.racePaused = false;
    this.overtime = false;
    this.rushMeter = 0;
    this.initDemoLanes();
    this.emitState();
  }

  public startManualMode(algo: AlgoId = this.manualAlgo, n: number = this.manualN): void {
    this.audio?.unlockAndStartBgm();
    this.audio?.playClick();
    this.manualAlgo = algo;
    this.manualN = n;
    this.mode = 'manual';
    this.screen = 'playing';
    this.score = 0;
    this.overtimeBonus = 0;
    this.rushMeter = 12;
    this.overtime = false;
    this.elapsedSec = 0;
    this.raceRunning = false;
    this.manualEngine.reset(algo, n);
    this.emitState();
    this.bus.emit('manualUpdated', this.manualEngine.getSnapshot());
  }

  public startRaceMode(algos?: AlgoId[], n?: 16 | 128, autoStart = true): void {
    this.audio?.unlockAndStartBgm();
    this.audio?.playClick();
    if (algos && algos.length >= 1) {
      this.raceAlgos = [...algos];
    }
    if (n) {
      this.raceN = n;
    }
    this.mode = 'race';
    this.screen = 'playing';
    this.score = 0;
    this.overtimeBonus = 0;
    this.rushMeter = 10;
    this.overtime = false;
    this.elapsedSec = 0;
    this.raceTurboActive = false;
    this.raceTurboTimer = 0;
    this.raceFinishCount = 0;
    this.raceStepAccum = 0;
    this.racePaused = false;

    this.raceDataset = generateDataset(this.raceN, this.racePattern);
    this.raceLanes = this.raceAlgos.map((a) => new RaceLaneEngine(a, this.raceDataset));
    this.raceRunning = autoStart;

    this.emitState();
    this.bus.emit(
      'raceUpdated',
      this.raceLanes.map((l) => l.getSnapshot())
    );
  }

  public setRaceAlgos(algos: AlgoId[]): void {
    if (algos.length === 0) return;
    this.raceAlgos = [...algos];
    this.startRaceMode(this.raceAlgos, this.raceN, true);
  }

  public setRaceN(n: 16 | 128): void {
    this.raceN = n;
    // Automatically bump default playback speed for N=128 so it feels snappy and exciting
    if (n === 128 && this.raceSpeed < 5) {
      this.raceSpeed = 10;
    } else if (n === 16 && this.raceSpeed > 5) {
      this.raceSpeed = 2;
    }
    this.startRaceMode(this.raceAlgos, this.raceN, true);
  }

  public setRacePattern(pattern: DataPattern): void {
    this.racePattern = pattern;
    this.startRaceMode(this.raceAlgos, this.raceN, true);
  }

  public setRaceSpeed(speed: number): void {
    this.raceSpeed = speed;
    this.audio?.playClick();
    this.emitState();
  }

  public toggleRacePause(): void {
    if (this.mode !== 'race' || this.screen !== 'playing') return;
    if (!this.raceRunning) {
      this.raceRunning = true;
      this.racePaused = false;
    } else {
      this.racePaused = !this.racePaused;
    }
    this.audio?.playClick();
    this.emitState();
  }

  public stepRaceOnce(): void {
    if (this.mode !== 'race' || this.screen !== 'playing') return;
    this.raceRunning = true;
    this.racePaused = true;
    this.executeRaceSteps(1);
    this.emitState();
  }

  public triggerRaceTurbo(): void {
    if (this.mode !== 'race' || this.screen !== 'playing') return;
    this.audio?.unlockAndStartBgm();
    this.audio?.playTurbo();
    this.raceTurboActive = true;
    this.raceTurboTimer = 4.0;
    this.rushMeter = Math.min(100, this.rushMeter + 38);
    if (this.rushMeter >= 70 && !this.overtime) {
      this.overtime = true;
      this.audio?.playOvertime();
    }
    this.screenFlashColor = 0x00e5ff;
    this.screenFlashAlpha = 0.28;
    this.spawnBurst(this.scale.width * 0.5, this.scale.height * 0.45, 0x00e5ff, 26);
    this.spawnFloatingText(this.scale.width * 0.5, this.scale.height * 0.35, 'TURBO OVERDRIVE! ×2.5', '#00e5ff');
    if (this.racePaused) {
      this.racePaused = false;
      this.raceRunning = true;
    }
    this.emitState();
  }

  // ---- Manual Controls ----
  public performManualPrimary(): void {
    if (this.mode !== 'manual' || this.screen !== 'playing') return;
    const snap = this.manualEngine.getSnapshot();
    let res: ManualActionResult;
    if (snap.phase === 'bubble_compare') {
      res = this.manualEngine.handleBubbleChoice(true);
    } else if (snap.phase === 'merge_split') {
      res = this.manualEngine.handleMergeSplit();
    } else if (snap.phase === 'merge_pick') {
      res = this.manualEngine.handleMergePick('left');
    } else if (snap.phase === 'quick_pivot') {
      const mid = (snap.rangeStart + snap.rangeEnd) >> 1;
      res = this.manualEngine.handleQuickPivot(mid);
    } else if (snap.phase === 'quick_partition') {
      res = this.manualEngine.handleQuickPartition('left');
    } else {
      return;
    }
    this.applyManualResult(res);
  }

  public performManualSecondary(): void {
    if (this.mode !== 'manual' || this.screen !== 'playing') return;
    const snap = this.manualEngine.getSnapshot();
    let res: ManualActionResult;
    if (snap.phase === 'bubble_compare') {
      res = this.manualEngine.handleBubbleChoice(false);
    } else if (snap.phase === 'merge_pick') {
      res = this.manualEngine.handleMergePick('right');
    } else if (snap.phase === 'quick_partition') {
      res = this.manualEngine.handleQuickPartition('right');
    } else {
      return;
    }
    this.applyManualResult(res);
  }

  public performManualTurbo(): void {
    if (this.mode !== 'manual' || this.screen !== 'playing') return;
    this.audio?.unlockAndStartBgm();
    const res = this.manualEngine.applyTurbo();
    if (res.ok) {
      this.screenFlashColor = 0x00e5ff;
      this.screenFlashAlpha = 0.3;
      this.cameras.main.shake(120, 0.004);
      this.spawnBurst(this.scale.width * 0.5, this.scale.height * 0.45, 0x00e5ff, 30);
    }
    this.applyManualResult(res);
  }

  private applyManualResult(res: ManualActionResult): void {
    this.audio?.unlockAndStartBgm();
    if (res.sfx === 'compare') this.audio?.playCompare(0.6);
    else if (res.sfx === 'swap') this.audio?.playSwap(0.7);
    else if (res.sfx === 'split') this.audio?.playSplit();
    else if (res.sfx === 'pivot') this.audio?.playPivot();
    else if (res.sfx === 'turbo') this.audio?.playTurbo();
    else if (res.sfx === 'complete') this.audio?.playComplete();
    else if (res.sfx === 'error') {
      this.audio?.playError();
      this.cameras.main.shake(100, 0.005);
    }

    const mult = this.getMultiplier();
    if (res.ok && res.points > 0) {
      const gained = Math.round(res.points * mult);
      this.score += gained;
      if (this.overtime) {
        const extra = Math.round(res.points * (mult - 1));
        this.overtimeBonus += extra;
      }
      this.spawnBurst(
        this.scale.width * 0.5,
        this.scale.height * 0.48,
        res.sfx === 'turbo' ? 0x00e5ff : 0x38bdf8,
        res.sfx === 'turbo' ? 28 : 12
      );
      this.spawnFloatingText(
        this.scale.width * 0.5,
        this.scale.height * 0.36,
        res.earnedTurbo ? `+${gained}  +1 TURBO!` : `+${gained}`,
        this.overtime ? '#38e8ff' : '#a5f3fc'
      );
    } else if (!res.ok && res.message) {
      this.spawnFloatingText(this.scale.width * 0.5, this.scale.height * 0.36, res.message, '#ff5c8a');
    }

    this.rushMeter = Math.max(0, Math.min(100, this.rushMeter + res.rushDelta));
    if (this.rushMeter >= 70 && !this.overtime) {
      this.overtime = true;
      this.audio?.playOvertime();
      this.spawnFloatingText(this.scale.width * 0.5, this.scale.height * 0.28, 'OVERTIME CRUNCH! ×2.0', '#00e5ff');
    }

    const snap = this.manualEngine.getSnapshot();
    this.bus.emit('manualUpdated', snap, res.message ? { ok: res.ok, text: res.message } : undefined);

    if (res.completed) {
      this.finishManualRun(snap);
    }
    this.emitState();
  }

  private finishManualRun(snap: ManualSnapshot): void {
    this.screen = 'gameover';
    const timeBonus = Math.max(0, Math.round((45 - this.elapsedSec) * 20));
    this.score += timeBonus;
    if (this.score > this.highScore) this.highScore = this.score;

    const grade =
      snap.mistakes === 0 && this.elapsedSec < 28
        ? 'S+'
        : snap.mistakes <= 1
        ? 'S'
        : snap.mistakes <= 3
        ? 'A'
        : 'B';

    this.onSaveRecord?.(this.score, grade, snap.algo, false);

    const meta = ALGO_META[snap.algo];
    const insight =
      snap.algo === 'merge' || snap.algo === 'quick'
        ? `${meta.name} runs in ${meta.complexity} — divide-and-conquer cuts problem size in half each level!`
        : `${meta.name} runs in ${meta.complexity} — easy on small arrays, but work quadruples when N doubles!`;

    const summary: ResultSummary = {
      mode: 'manual',
      grade,
      score: this.score,
      overtimeBonus: this.overtimeBonus,
      elapsedSec: this.elapsedSec,
      headline: `${meta.name.toUpperCase()} MASTERED!`,
      insight,
      n: snap.n,
      algo: snap.algo,
      comparisons: snap.comparisons,
      swaps: snap.swaps,
      mistakes: snap.mistakes,
    };
    this.bus.emit('resultReady', summary);
  }

  // ---- Deterministic Simulation Step (used by update() and window.game.sim()) ----
  public stepSimulation(dt: number): void {
    const safeDt = Math.min(0.1, Math.max(0, dt));
    this.conveyorScroll = (this.conveyorScroll + safeDt * (this.overtime ? 110 : 48)) % 64;
    this.borderPulsePhase += safeDt * (this.overtime ? 6.8 : 2.2);
    if (this.screenFlashAlpha > 0) {
      this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - safeDt * 1.4);
    }

    // Update particles & floating labels
    this.updateParticles(safeDt);

    if (this.mode === 'title') {
      this.stepDemo(safeDt);
      return;
    }

    if (this.screen !== 'playing') return;

    // Timer & Rush Meter dynamics
    const rushAccel = this.overtime ? 1.35 : 1.0;
    this.elapsedSec += safeDt * rushAccel;

    if (this.mode === 'manual') {
      // Overtime crunch triggers naturally after 16s or when Rush Meter >= 70
      if (this.elapsedSec >= 16 && this.rushMeter < 72) {
        this.rushMeter = Math.min(100, this.rushMeter + safeDt * 9);
      } else {
        this.rushMeter = Math.min(100, this.rushMeter + safeDt * 1.6);
      }
      if (this.rushMeter >= 70 && !this.overtime) {
        this.overtime = true;
        this.audio?.playOvertime();
      }
      if (this.overtime) {
        this.overtimePulseCooldown -= safeDt;
        if (this.overtimePulseCooldown <= 0) {
          this.overtimePulseCooldown = 2.6;
          this.audio?.playOvertime();
        }
      }
    } else if (this.mode === 'race' && this.raceRunning && !this.racePaused) {
      if (this.raceTurboActive) {
        this.raceTurboTimer -= safeDt;
        if (this.raceTurboTimer <= 0) {
          this.raceTurboActive = false;
        }
      }
      // Rush meter builds continuously during active races!
      this.rushMeter = Math.min(100, this.rushMeter + safeDt * (this.raceTurboActive ? 18 : 7.5));
      if (this.rushMeter >= 70 && !this.overtime) {
        this.overtime = true;
        this.audio?.playOvertime();
      }

      // Steps per second scaled by N, user speed, and Turbo Overdrive
      const baseRate = this.raceN === 128 ? 95 : 7.5;
      const turboBoost = this.raceTurboActive ? 2.4 : 1.0;
      const overtimeBoost = this.overtime ? 1.35 : 1.0;
      const stepsPerSec = baseRate * this.raceSpeed * turboBoost * overtimeBoost;
      this.raceStepAccum += safeDt * stepsPerSec;
      const wholeSteps = Math.floor(this.raceStepAccum);
      if (wholeSteps > 0) {
        this.raceStepAccum -= wholeSteps;
        this.executeRaceSteps(Math.min(wholeSteps, 180));
      }
    }

    this.hudEmitAccum += safeDt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitState();
    }
  }

  private stepDemo(dt: number): void {
    const allDone = this.demoLanes.every((l) => l.done);
    if (allDone) {
      this.demoResetTimer += dt;
      if (this.demoResetTimer > 2.2) {
        this.initDemoLanes();
      }
      return;
    }
    this.demoStepAccum += dt * 16;
    const steps = Math.floor(this.demoStepAccum);
    if (steps > 0) {
      this.demoStepAccum -= steps;
      for (let s = 0; s < steps; s++) {
        for (const lane of this.demoLanes) {
          if (!lane.done) lane.step();
        }
      }
    }
  }

  private executeRaceSteps(count: number): void {
    let anyAudio = false;
    for (let s = 0; s < count; s++) {
      let allDone = true;
      for (const lane of this.raceLanes) {
        if (lane.done) continue;
        allDone = false;
        const ev = lane.step();
        if (ev) {
          if (ev.type === 'done') {
            this.raceFinishCount++;
            lane.finishOrder = this.raceFinishCount;
            lane.finishTimeSec = this.elapsedSec;
            const bonus = Math.round((this.raceN === 128 ? 600 : 250) * this.getMultiplier());
            this.score += bonus;
            if (this.overtime) this.overtimeBonus += Math.round(bonus * 0.45);
            this.audio?.playComplete();
            this.spawnFloatingText(
              this.scale.width * 0.5,
              this.scale.height * 0.34,
              `${ALGO_META[lane.algo].shortName} FINISHED #${lane.finishOrder}!`,
              ALGO_META[lane.algo].colorHex
            );
          } else if (!anyAudio && s === count - 1) {
            anyAudio = true;
            if (ev.type === 'swap') this.audio?.playSwap(ev.valueNorm);
            else this.audio?.playCompare(ev.valueNorm);
          }
          // Drip live benchmark score
          if (s % 4 === 0) {
            const pts = this.overtime ? 3 : 1;
            this.score += pts;
            if (this.overtime) this.overtimeBonus += 2;
          }
        }
      }
      if (allDone) break;
    }

    const snaps = this.raceLanes.map((l) => l.getSnapshot());
    this.bus.emit('raceUpdated', snaps);

    if (this.raceLanes.length > 0 && this.raceLanes.every((l) => l.done)) {
      this.finishRaceRun(snaps);
    }
  }

  private finishRaceRun(snaps: RaceLaneSnapshot[]): void {
    this.raceRunning = false;
    this.screen = 'gameover';
    if (this.score > this.highScore) this.highScore = this.score;

    const sortedByOrder = [...snaps].sort((a, b) => a.finishOrder - b.finishOrder);
    const winner = sortedByOrder[0];
    const slowest = sortedByOrder[sortedByOrder.length - 1];
    const ratio =
      winner && slowest && winner.comparisons > 0
        ? (slowest.comparisons / winner.comparisons).toFixed(1)
        : '1.0';

    const grade = this.overtime ? 'S+' : this.raceN === 128 ? 'S' : 'A';
    this.onSaveRecord?.(this.score, grade, undefined, true);

    let insight = '';
    if (snaps.length >= 2 && winner.algo !== slowest.algo) {
      insight = `${ALGO_META[winner.algo].name} (${ALGO_META[winner.algo].complexity}) used ${ratio}× fewer comparisons than ${ALGO_META[slowest.algo].name} (${ALGO_META[slowest.algo].complexity}) on N=${this.raceN}!`;
    } else {
      insight = `${ALGO_META[winner.algo].name} sorted ${this.raceN} crates in ${winner.comparisons.toLocaleString()} comparisons and ${winner.swaps.toLocaleString()} swaps.`;
    }

    const summary: ResultSummary = {
      mode: 'race',
      grade,
      score: this.score,
      overtimeBonus: this.overtimeBonus,
      elapsedSec: this.elapsedSec,
      headline: `N=${this.raceN} BENCHMARK COMPLETE`,
      insight,
      n: this.raceN,
      lanes: snaps,
    };
    this.bus.emit('resultReady', summary);
    this.emitState();
  }

  public getMultiplier(): number {
    if (this.rushMeter >= 90) return 3.0;
    if (this.rushMeter >= 70) return 2.0;
    if (this.rushMeter >= 40) return 1.5;
    return 1.0;
  }

  public getStateSnapshot(): GameStateSnapshot {
    return {
      screen: this.screen,
      mode: this.mode,
      score: this.score,
      highScore: this.highScore,
      lives: 3,
      rushMeter: Math.round(this.rushMeter),
      overtime: this.overtime,
      multiplier: this.getMultiplier(),
      elapsedSec: Number(this.elapsedSec.toFixed(2)),
      turboCharges: this.manualEngine.turboCharges,
      raceN: this.raceN,
      raceAlgos: [...this.raceAlgos],
      raceRunning: this.raceRunning,
      racePaused: this.racePaused,
      raceSpeed: this.raceSpeed,
      racePattern: this.racePattern,
      manualAlgo: this.manualAlgo,
      manualN: this.manualN,
      player: { x: Math.round(this.scale.width * 0.5), y: Math.round(this.scale.height * 0.5) },
    };
  }

  private emitState(): void {
    this.bus.emit('stateChanged', this.getStateSnapshot());
  }

  // ---- Main Phaser Update & Rendering ----
  public update(_time: number, delta: number): void {
    this.stepSimulation(delta / 1000);
    this.renderArena();
  }

  private getHudInsets(): { top: number; bottom: number } {
    const topEl = document.getElementById('top-hud');
    const dockEl =
      this.mode === 'manual'
        ? document.getElementById('manual-dock')
        : this.mode === 'race'
        ? document.getElementById('race-dock')
        : null;
    const topH = topEl && !topEl.classList.contains('hidden') ? topEl.getBoundingClientRect().bottom + 8 : 60;
    const bottomH =
      dockEl && !dockEl.classList.contains('hidden')
        ? Math.max(110, this.scale.height - dockEl.getBoundingClientRect().top + 10)
        : 160;
    return { top: Math.round(topH), bottom: Math.round(bottomH) };
  }

  private renderArena(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    this.gConveyor.clear();
    this.gBars.clear();
    this.gOverlay.clear();
    this.gBorder.clear();
    this.gParticles.clear();
    this.clickRegions = [];

    // Hide pooled sprites initially
    for (const sp of this.cratePool) sp.setVisible(false);
    for (const txt of this.labelPool) txt.setVisible(false);
    for (const g of this.gateSprites) g.setVisible(false);
    for (const hdr of this.laneHeaderTexts) hdr.setVisible(false);

    // Subtle dark vignette overlay on floor so neon colors pop
    this.gConveyor.fillStyle(0x050b16, 0.52);
    this.gConveyor.fillRect(0, 0, w, h);

    if (this.mode === 'title') {
      this.renderParallelLanes(
        this.demoLanes.map((l) => l.getSnapshot()),
        24,
        { top: 44, bottom: 44, left: 32, right: 32 },
        true
      );
    } else if (this.mode === 'manual') {
      this.renderManualArena(w, h);
    } else if (this.mode === 'race') {
      const insets = this.getHudInsets();
      this.renderParallelLanes(
        this.raceLanes.map((l) => l.getSnapshot()),
        this.raceN,
        { top: insets.top, bottom: insets.bottom, left: 18, right: 18 },
        false
      );
    }

    this.renderParticles();
    this.renderNeonBorderPulse(w, h);
  }

  private renderManualArena(w: number, h: number): void {
    const snap = this.manualEngine.getSnapshot();
    const insets = this.getHudInsets();
    const topSafe = insets.top;
    const bottomSafe = insets.bottom;
    const arenaH = Math.max(160, h - topSafe - bottomSafe);
    const padX = Math.max(24, Math.min(72, w * 0.06));
    const laneW = w - padX * 2;
    const n = snap.n;

    // Conveyor deck backdrop
    const deckY = topSafe + arenaH * 0.06;
    const deckH = arenaH * 0.88;
    this.gConveyor.fillStyle(0x091324, 0.88);
    this.gConveyor.fillRoundedRect(padX - 14, deckY, laneW + 28, deckH, 12);
    this.gConveyor.lineStyle(2, 0x1e3a5f, 0.95);
    this.gConveyor.strokeRoundedRect(padX - 14, deckY, laneW + 28, deckH, 12);

    // Animated conveyor chevron tracks near bottom of deck
    const beltY = deckY + deckH - 36;
    this.gConveyor.fillStyle(0x0d1b31, 0.95);
    this.gConveyor.fillRect(padX - 8, beltY, laneW + 16, 26);
    this.gConveyor.lineStyle(2, 0x164e63, 0.55);
    for (let cx = padX - 8 + (this.conveyorScroll % 32); cx < padX + laneW; cx += 32) {
      this.gConveyor.beginPath();
      this.gConveyor.moveTo(cx, beltY + 5);
      this.gConveyor.lineTo(cx + 8, beltY + 13);
      this.gConveyor.lineTo(cx, beltY + 21);
      this.gConveyor.strokePath();
    }

    const slotW = laneW / n;
    const crateSize = Math.max(26, Math.min(64, slotW * 0.76));
    const maxBarH = Math.max(54, deckH - crateSize - 76);
    const baselineY = beltY - 6;

    // Highlight active subarray range zone
    if (snap.phase !== 'complete') {
      const rx = padX + snap.rangeStart * slotW;
      const rw = (snap.rangeEnd - snap.rangeStart + 1) * slotW;
      this.gConveyor.fillStyle(0x00e5ff, 0.07);
      this.gConveyor.fillRoundedRect(rx - 2, deckY + 10, rw + 4, deckH - 48, 8);
      this.gConveyor.lineStyle(1.5, 0x00e5ff, 0.45);
      this.gConveyor.strokeRoundedRect(rx - 2, deckY + 10, rw + 4, deckH - 48, 8);
    }

    let spriteIdx = 0;
    let labelIdx = 0;

    // Draw each crate + neon height bar
    for (let i = 0; i < n; i++) {
      const val = snap.values[i];
      const cx = padX + (i + 0.5) * slotW;
      const isSorted = snap.sortedIndices.includes(i);
      const isActive = snap.activeIndices.includes(i);
      const isPivot = snap.pivotIndex === i;
      const isHeld = snap.phase === 'insertion_place' && i === snap.heldIndex;

      const norm = val / n;
      const barH = Math.max(16, norm * maxBarH);
      const barW = Math.max(16, crateSize * 0.68);
      const neonColor = isPivot
        ? 0xffd166
        : isSorted && snap.phase === 'complete'
        ? 0x22c55e
        : valueToNeonColor(val, n);

      // Bar column behind crate
      const barTop = baselineY - barH;
      this.gBars.fillStyle(neonColor, isHeld ? 0.25 : 0.72);
      this.gBars.fillRoundedRect(cx - barW / 2, barTop, barW, barH, { tl: 4, tr: 4, bl: 0, br: 0 });
      this.gBars.lineStyle(isActive || isPivot ? 2.5 : 1, isActive ? 0xffffff : neonColor, 0.95);
      this.gBars.strokeRoundedRect(cx - barW / 2, barTop, barW, barH, { tl: 4, tr: 4, bl: 0, br: 0 });

      // Position crate at top of bar (or lifted to staging rail if held in insertion sort)
      const crateY = isHeld ? deckY + crateSize * 0.65 + 6 : barTop - crateSize * 0.44;
      if (spriteIdx < this.cratePool.length) {
        const sp = this.cratePool[spriteIdx++];
        sp.setPosition(cx, crateY)
          .setDisplaySize(crateSize, crateSize)
          .setTint(neonColor)
          .setAlpha(isHeld ? 1 : 0.98)
          .setVisible(true);
      }

      if (labelIdx < this.labelPool.length) {
        const txt = this.labelPool[labelIdx++];
        txt
          .setPosition(cx, crateY)
          .setText(String(val))
          .setFontSize(Math.max(12, Math.round(crateSize * 0.34)))
          .setVisible(true);
      }

      // Sorted emerald underline indicator
      if (isSorted) {
        this.gOverlay.fillStyle(0x22c55e, 0.9);
        this.gOverlay.fillRect(cx - barW / 2, baselineY + 2, barW, 4);
      }

      // Interactive click regions per phase
      if (snap.phase === 'bubble_compare' && isActive) {
        this.clickRegions.push({
          x: cx - slotW * 0.5,
          y: deckY,
          w: slotW,
          h: deckH,
          action: () => this.performManualPrimary(),
        });
      } else if (snap.phase === 'quick_pivot' && i >= snap.rangeStart && i <= snap.rangeEnd) {
        // Pulsing ring around selectable pivot candidates
        const pulse = 0.5 + 0.5 * Math.sin(this.borderPulsePhase * 1.4);
        this.gOverlay.lineStyle(2, 0xa855f7, 0.45 + pulse * 0.5);
        this.gOverlay.strokeRoundedRect(
          cx - crateSize * 0.56,
          crateY - crateSize * 0.56,
          crateSize * 1.12,
          crateSize * 1.12,
          6
        );
        const idxCopy = i;
        this.clickRegions.push({
          x: cx - slotW * 0.5,
          y: deckY,
          w: slotW,
          h: deckH,
          action: () => this.applyManualResult(this.manualEngine.handleQuickPivot(idxCopy)),
        });
      }
    }

    // ---- Phase-specific interactive gates & staging UI inside the arena ----
    const gate = this.gateSprites[0];

    if (snap.phase === 'bubble_compare' && snap.activeIndices.length === 2) {
      const gx = padX + (snap.activeIndices[0] + 1) * slotW;
      gate.setPosition(gx, deckY + 24).setDisplaySize(slotW * 1.85, 36).setRotation(0).setVisible(true);
      this.gOverlay.lineStyle(2.5, 0x00e5ff, 0.9);
      this.gOverlay.strokeRoundedRect(
        padX + snap.activeIndices[0] * slotW + 2,
        deckY + 12,
        slotW * 2 - 4,
        deckH - 52,
        8
      );
    } else if (snap.phase === 'insertion_place') {
      // Render clickable glowing insertion slots 0..heldIndex
      const pulse = 0.5 + 0.5 * Math.sin(this.borderPulsePhase * 1.8);
      for (const slot of snap.validInsertSlots) {
        const sx = padX + slot * slotW;
        this.gOverlay.lineStyle(3, 0xffaa2b, 0.55 + pulse * 0.45);
        this.gOverlay.beginPath();
        this.gOverlay.moveTo(sx, deckY + 46);
        this.gOverlay.lineTo(sx, baselineY);
        this.gOverlay.strokePath();

        this.gOverlay.fillStyle(0xffaa2b, 0.85);
        this.gOverlay.fillTriangle(sx, deckY + 52, sx - 8, deckY + 38, sx + 8, deckY + 38);

        const slotCopy = slot;
        this.clickRegions.push({
          x: sx - Math.max(18, slotW * 0.42),
          y: deckY + 24,
          w: Math.max(36, slotW * 0.84),
          h: deckH - 44,
          action: () => this.applyManualResult(this.manualEngine.handleInsertionSlot(slotCopy)),
        });
      }
    } else if (snap.phase === 'merge_split' && snap.midIndex >= 0) {
      const splitX = padX + (snap.midIndex + 1) * slotW;
      const pulse = 0.5 + 0.5 * Math.sin(this.borderPulsePhase * 2);
      this.gOverlay.lineStyle(4, 0x00e5ff, 0.65 + pulse * 0.35);
      this.gOverlay.beginPath();
      this.gOverlay.moveTo(splitX, deckY + 8);
      this.gOverlay.lineTo(splitX, baselineY + 8);
      this.gOverlay.strokePath();

      gate
        .setPosition(splitX, deckY + deckH * 0.45)
        .setDisplaySize(108, 54)
        .setRotation(Math.PI / 2)
        .setVisible(true);

      this.clickRegions.push({
        x: splitX - 44,
        y: deckY,
        w: 88,
        h: deckH,
        action: () => this.performManualPrimary(),
      });
    } else if (snap.phase === 'merge_pick') {
      // Draw Left & Right clickable front-crate staging cards inside the upper deck
      const cardW = Math.min(180, laneW * 0.34);
      const cardH = 66;
      const cy = deckY + 46;
      const leftX = w * 0.5 - cardW - 22;
      const rightX = w * 0.5 + 22;

      const lVal = snap.mergeLeftArr[snap.mergeLeftPtr];
      const rVal = snap.mergeRightArr[snap.mergeRightPtr];

      // Left staging box
      this.gOverlay.fillStyle(0x0c213a, 0.94);
      this.gOverlay.fillRoundedRect(leftX, cy - cardH / 2, cardW, cardH, 10);
      this.gOverlay.lineStyle(2.5, 0x00e5ff, 0.95);
      this.gOverlay.strokeRoundedRect(leftX, cy - cardH / 2, cardW, cardH, 10);
      if (labelIdx < this.labelPool.length) {
        this.labelPool[labelIdx++]
          .setPosition(leftX + cardW / 2, cy)
          .setText(`LEFT FRONT: [${lVal}]`)
          .setFontSize(15)
          .setVisible(true);
      }
      this.clickRegions.push({
        x: leftX,
        y: cy - cardH / 2,
        w: cardW,
        h: cardH,
        action: () => this.performManualPrimary(),
      });

      // Right staging box
      this.gOverlay.fillStyle(0x0c213a, 0.94);
      this.gOverlay.fillRoundedRect(rightX, cy - cardH / 2, cardW, cardH, 10);
      this.gOverlay.lineStyle(2.5, 0xa855f7, 0.95);
      this.gOverlay.strokeRoundedRect(rightX, cy - cardH / 2, cardW, cardH, 10);
      if (labelIdx < this.labelPool.length) {
        this.labelPool[labelIdx++]
          .setPosition(rightX + cardW / 2, cy)
          .setText(`RIGHT FRONT: [${rVal}]`)
          .setFontSize(15)
          .setVisible(true);
      }
      this.clickRegions.push({
        x: rightX,
        y: cy - cardH / 2,
        w: cardW,
        h: cardH,
        action: () => this.performManualSecondary(),
      });
    } else if (snap.phase === 'quick_partition' && snap.pivotValue !== null) {
      // Draw Left (< Pivot) and Right (>= Pivot) clickable chutes
      const cardW = Math.min(185, laneW * 0.34);
      const cardH = 60;
      const cy = deckY + 42;
      const leftX = w * 0.5 - cardW - 24;
      const rightX = w * 0.5 + 24;

      this.gOverlay.fillStyle(0x0b2238, 0.94);
      this.gOverlay.fillRoundedRect(leftX, cy - cardH / 2, cardW, cardH, 10);
      this.gOverlay.lineStyle(2.5, 0x00e5ff, 0.95);
      this.gOverlay.strokeRoundedRect(leftX, cy - cardH / 2, cardW, cardH, 10);
      if (labelIdx < this.labelPool.length) {
        this.labelPool[labelIdx++]
          .setPosition(leftX + cardW / 2, cy)
          .setText(`← LEFT (< ${snap.pivotValue})`)
          .setFontSize(14)
          .setVisible(true);
      }
      this.clickRegions.push({
        x: leftX,
        y: cy - cardH / 2,
        w: cardW,
        h: cardH,
        action: () => this.performManualPrimary(),
      });

      this.gOverlay.fillStyle(0x1f1236, 0.94);
      this.gOverlay.fillRoundedRect(rightX, cy - cardH / 2, cardW, cardH, 10);
      this.gOverlay.lineStyle(2.5, 0xff4d8d, 0.95);
      this.gOverlay.strokeRoundedRect(rightX, cy - cardH / 2, cardW, cardH, 10);
      if (labelIdx < this.labelPool.length) {
        this.labelPool[labelIdx++]
          .setPosition(rightX + cardW / 2, cy)
          .setText(`RIGHT (≥ ${snap.pivotValue}) →`)
          .setFontSize(14)
          .setVisible(true);
      }
      this.clickRegions.push({
        x: rightX,
        y: cy - cardH / 2,
        w: cardW,
        h: cardH,
        action: () => this.performManualSecondary(),
      });
    }
  }

  private renderParallelLanes(
    lanes: RaceLaneSnapshot[],
    n: number,
    insets: { top: number; bottom: number; left: number; right: number },
    isDemo: boolean
  ): void {
    const count = lanes.length;
    if (count === 0) return;

    const w = this.scale.width;
    const h = this.scale.height;
    const availW = Math.max(200, w - insets.left - insets.right);
    const availH = Math.max(120, h - insets.top - insets.bottom);
    const gapY = count > 2 ? 8 : 14;
    const laneH = (availH - gapY * (count - 1)) / count;

    let spriteIdx = 0;
    let labelIdx = 0;

    for (let li = 0; li < count; li++) {
      const lane = lanes[li];
      const meta = ALGO_META[lane.algo];
      const ly = insets.top + li * (laneH + gapY);

      // Conveyor lane chassis
      this.gConveyor.fillStyle(0x081222, isDemo ? 0.62 : 0.88);
      this.gConveyor.fillRoundedRect(insets.left, ly, availW, laneH, 10);
      this.gConveyor.lineStyle(lane.done ? 2.5 : 1.5, lane.done ? 0x22c55e : meta.colorInt, lane.done ? 0.95 : 0.65);
      this.gConveyor.strokeRoundedRect(insets.left, ly, availW, laneH, 10);

      // Animated conveyor track strip along lane bottom
      this.gConveyor.fillStyle(0x0d1b31, 0.9);
      this.gConveyor.fillRect(insets.left + 8, ly + laneH - 12, availW - 16, 8);

      // Header badge
      if (!isDemo && li < this.laneHeaderTexts.length) {
        const hdr = this.laneHeaderTexts[li];
        const medal = lane.finishOrder > 0 ? `  ★ #${lane.finishOrder} (${lane.finishTimeSec.toFixed(1)}s)` : '';
        hdr
          .setPosition(insets.left + 10, ly + 6)
          .setText(`${meta.shortName} ${meta.complexity}  |  CMP ${lane.comparisons}  SWP ${lane.swaps}${medal}`)
          .setColor(lane.done ? '#4ade80' : '#e2f4ff')
          .setFontSize(laneH < 86 ? '11px' : '13px')
          .setVisible(true);
      }

      const innerPadX = 12;
      const barAreaX = insets.left + innerPadX;
      const barAreaW = availW - innerPadX * 2;
      const barTopOffset = isDemo ? 14 : laneH < 86 ? 24 : 30;
      const barAreaH = Math.max(24, laneH - barTopOffset - 14);
      const baseY = ly + laneH - 12;

      const stepW = barAreaW / n;
      const useCrateIcons = !isDemo && n <= 16 && laneH >= 96;
      const barGap = n >= 64 ? 0.6 : Math.max(2, stepW * 0.14);
      const barW = Math.max(1.5, stepW - barGap);

      for (let i = 0; i < lane.values.length; i++) {
        const val = lane.values[i];
        const norm = val / n;
        const bh = Math.max(4, norm * barAreaH);
        const bx = barAreaX + i * stepW + barGap * 0.5;
        const by = baseY - bh;

        const isSwap = i === lane.swapA || i === lane.swapB;
        const isActive = i === lane.activeA || i === lane.activeB;
        const isPivot = i === lane.pivotIndex;

        let color = lane.done ? 0x22c55e : valueToNeonColor(val, n);
        if (isSwap) color = 0xff3b9a;
        else if (isPivot) color = 0xffd166;
        else if (isActive) color = 0xffffff;

        this.gBars.fillStyle(color, isDemo ? 0.65 : 0.92);
        this.gBars.fillRect(bx, by, barW, bh);

        // Bright neon cap on top of each bar
        if (n <= 128) {
          this.gBars.fillStyle(0xffffff, isActive || isSwap ? 0.95 : 0.4);
          this.gBars.fillRect(bx, by, barW, Math.min(3, bh));
        }

        // For N=16, top each bar with our crisp raster crate sprite + number!
        if (useCrateIcons && spriteIdx < this.cratePool.length) {
          const cs = Math.min(28, barW * 0.92);
          const cx = bx + barW * 0.5;
          const cy = Math.max(ly + barTopOffset + cs * 0.4, by + cs * 0.45);
          this.cratePool[spriteIdx++]
            .setPosition(cx, cy)
            .setDisplaySize(cs, cs)
            .setTint(color)
            .setAlpha(0.96)
            .setVisible(true);
          if (labelIdx < this.labelPool.length && cs >= 18) {
            this.labelPool[labelIdx++]
              .setPosition(cx, cy)
              .setText(String(val))
              .setFontSize(Math.max(10, Math.round(cs * 0.44)))
              .setVisible(true);
          }
        }
      }

      // Active scanner laser / sorter gate indicator
      if (!isDemo && !lane.done && lane.activeA >= 0) {
        const sx = barAreaX + (lane.activeA + 0.5) * stepW;
        this.gOverlay.lineStyle(2, 0x00e5ff, 0.85);
        this.gOverlay.beginPath();
        this.gOverlay.moveTo(sx, ly + barTopOffset - 2);
        this.gOverlay.lineTo(sx, baseY);
        this.gOverlay.strokePath();

        if (li < this.gateSprites.length && n <= 16) {
          this.gateSprites[li]
            .setPosition(sx, ly + barTopOffset + 4)
            .setDisplaySize(Math.min(54, stepW * 1.4), 20)
            .setRotation(0)
            .setVisible(true);
        }
      }
    }
  }

  private renderNeonBorderPulse(w: number, h: number): void {
    const rushRatio = this.rushMeter / 100;
    const pulse = 0.5 + 0.5 * Math.sin(this.borderPulsePhase);

    if (this.overtime || this.raceTurboActive) {
      // Electric blue neon crunch-time perimeter pulse!
      const glowAlpha = 0.22 + pulse * 0.42;
      const coreAlpha = 0.65 + pulse * 0.35;
      this.gBorder.lineStyle(18, 0x00a2ff, glowAlpha * 0.45);
      this.gBorder.strokeRect(4, 4, w - 8, h - 8);
      this.gBorder.lineStyle(8, 0x00e5ff, glowAlpha);
      this.gBorder.strokeRect(4, 4, w - 8, h - 8);
      this.gBorder.lineStyle(3, 0xa5f3fc, coreAlpha);
      this.gBorder.strokeRect(3, 3, w - 6, h - 6);
    } else if (this.mode !== 'title' && rushRatio > 0.25) {
      this.gBorder.lineStyle(3, 0x00c8ff, 0.18 + rushRatio * 0.25);
      this.gBorder.strokeRect(2, 2, w - 4, h - 4);
    }

    if (this.screenFlashAlpha > 0) {
      this.gBorder.fillStyle(this.screenFlashColor, this.screenFlashAlpha);
      this.gBorder.fillRect(0, 0, w, h);
    }
  }

  private spawnBurst(x: number, y: number, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = 70 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 3.5,
        color,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, msg: string, color: string): void {
    const txt = this.add
      .text(x, y, msg, {
        fontFamily: '"Chakra Petch", sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color,
        stroke: '#040a14',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(24);
    this.floatingLabels.push({ text: txt, vy: -46, life: 1.05, maxLife: 1.05 });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingLabels.length - 1; i >= 0; i--) {
      const fl = this.floatingLabels[i];
      fl.text.y += fl.vy * dt;
      fl.life -= dt;
      fl.text.setAlpha(Math.max(0, fl.life / fl.maxLife));
      if (fl.life <= 0) {
        fl.text.destroy();
        this.floatingLabels.splice(i, 1);
      }
    }
  }

  private renderParticles(): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      this.gParticles.fillStyle(p.color, alpha);
      this.gParticles.fillCircle(p.x, p.y, p.size * alpha + 0.8);
    }
  }
}
