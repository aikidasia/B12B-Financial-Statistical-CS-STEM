import EventEmitter from 'eventemitter3';
import {
  CONE_HEIGHT,
  RIPPLE_MAX_R,
  SCENARIOS,
  computeMetrics,
} from '../scenarios';
import type {
  GameStateSnapshot,
  PredictionResult,
  ScenarioId,
  ScenarioMetrics,
  ScreenState,
} from '../types';

export interface SimulationEvents {
  stateChange: (snapshot: GameStateSnapshot) => void;
  scenarioChange: (scenario: ScenarioId) => void;
  clogStarted: () => void;
  clogCleared: (bonusPoints: number) => void;
  pipeBlowout: (livesLeft: number) => void;
  sparkBurst: (intensity: number) => void;
  predictionChecked: (result: PredictionResult) => void;
}

export class LabSimulation extends EventEmitter<SimulationEvents> {
  public screen: ScreenState = 'title';
  public scenario: ScenarioId = 'cone';
  public paused = false;

  public score = 0;
  public streak = 0;
  public lives = 3;
  public predictionsCorrect = 0;
  public clogsCleared = 0;

  // Scenario continuous state value: h for cone, r for ripple, x for ladder
  public stateVal = 1.6;
  public flowRate = SCENARIOS.cone.defaultInputRate;

  // Hydraulics & pipe clog state
  public pressure = 24; // 0..100 %
  public clogActive = false;
  public clogSeverity = 0; // 0..1
  private clogTimer = 14; // seconds until next periodic clog
  private lowFlowClearTimer = 0;
  private sparkCooldown = 0;

  // Equation Lab step progress
  public step1Solved = false;
  public step2Solved = false;

  // Recent history of output derivative for live sparkline chart
  public rateHistory: number[] = [];
  private historySampleTimer = 0;

  // Simulation time
  public elapsed = 0;

  constructor() {
    super();
    this.resetScenarioState('cone');
  }

  public get metrics(): ScenarioMetrics {
    return computeMetrics(this.scenario, this.stateVal, this.flowRate);
  }

  public getSnapshot(): GameStateSnapshot {
    return {
      screen: this.screen,
      scenario: this.scenario,
      paused: this.paused,
      score: this.score,
      streak: this.streak,
      lives: this.lives,
      predictionsCorrect: this.predictionsCorrect,
      clogsCleared: this.clogsCleared,
      flowRate: this.flowRate,
      pressure: this.pressure,
      clogActive: this.clogActive,
      clogSeverity: this.clogSeverity,
      metrics: this.metrics,
      step1Solved: this.step1Solved,
      step2Solved: this.step2Solved,
      player: {
        x: this.stateVal,
        y: this.metrics.secondaryVal,
        flowRate: this.flowRate,
      },
    };
  }

  public startGame(): void {
    this.screen = 'playing';
    this.score = 0;
    this.streak = 0;
    this.lives = 3;
    this.predictionsCorrect = 0;
    this.clogsCleared = 0;
    this.paused = false;
    this.resetScenarioState(this.scenario);
    this.emit('stateChange', this.getSnapshot());
  }

  public restartGame(): void {
    this.startGame();
  }

  public selectScenario(id: ScenarioId): void {
    if (this.scenario === id) return;
    this.scenario = id;
    this.resetScenarioState(id);
    this.emit('scenarioChange', id);
    this.emit('stateChange', this.getSnapshot());
  }

  public resetScenarioState(id: ScenarioId = this.scenario): void {
    const def = SCENARIOS[id];
    this.flowRate = def.defaultInputRate;
    this.stateVal = id === 'cone' ? 1.5 : id === 'ripple' ? 1.1 : 2.6;
    this.pressure = 22;
    this.clogActive = false;
    this.clogSeverity = 0;
    this.clogTimer = 15;
    this.lowFlowClearTimer = 0;
    this.step1Solved = false;
    this.step2Solved = false;
    this.rateHistory = [Math.abs(this.metrics.outputRate)];
    this.historySampleTimer = 0;
    this.emit('stateChange', this.getSnapshot());
  }

  public setPaused(p: boolean): void {
    if (this.screen !== 'playing') return;
    this.paused = p;
    this.emit('stateChange', this.getSnapshot());
  }

  public togglePause(): void {
    this.setPaused(!this.paused);
  }

  public setFlowRate(rate: number): void {
    const def = SCENARIOS[this.scenario];
    const clamped = Math.max(def.minInputRate, Math.min(def.maxInputRate, rate));
    this.flowRate = Math.round(clamped * 10) / 10;
    this.emit('stateChange', this.getSnapshot());
  }

  public adjustFlowRate(delta: number): void {
    this.setFlowRate(this.flowRate + delta);
  }

  public triggerClog(): void {
    if (this.screen !== 'playing' || this.clogActive) return;
    this.clogActive = true;
    this.clogSeverity = 0.72;
    this.lowFlowClearTimer = 0;
    this.pressure = Math.max(this.pressure, 48);
    this.emit('clogStarted');
    this.emit('stateChange', this.getSnapshot());
  }

  public purgeClog(): boolean {
    if (!this.clogActive) {
      // Vent pressure gently even if no clog
      this.pressure = Math.max(12, this.pressure - 18);
      this.emit('stateChange', this.getSnapshot());
      return false;
    }

    const def = SCENARIOS[this.scenario];
    const safeThreshold = def.maxInputRate * 0.45;
    if (this.flowRate <= safeThreshold) {
      this.clearClog(100);
      return true;
    } else {
      // Partial relief if flow is still high; reduces severity & pressure
      this.clogSeverity = Math.max(0, this.clogSeverity - 0.35);
      this.pressure = Math.max(25, this.pressure - 22);
      if (this.clogSeverity <= 0.08) {
        this.clearClog(80);
        return true;
      }
      this.emit('stateChange', this.getSnapshot());
      return false;
    }
  }

  private clearClog(bonus: number): void {
    this.clogActive = false;
    this.clogSeverity = 0;
    this.lowFlowClearTimer = 0;
    this.pressure = Math.max(18, this.pressure - 42);
    this.clogTimer = 18 + Math.random() * 9;
    this.clogsCleared += 1;
    this.score += bonus;
    this.emit('clogCleared', bonus);
    this.emit('stateChange', this.getSnapshot());
  }

  public verifyPrediction(predicted: number): PredictionResult {
    const m = this.metrics;
    const actual = m.outputRate;
    const denom = Math.max(0.05, Math.abs(actual));
    const percentError = (Math.abs(predicted - actual) / denom) * 100;

    let tier: 'exact' | 'close' | 'miss' = 'miss';
    let points = 0;
    const stepBonus = (this.step1Solved ? 25 : 0) + (this.step2Solved ? 25 : 0);

    if (percentError <= 4.5) {
      tier = 'exact';
      this.streak += 1;
      this.predictionsCorrect += 1;
      points = 200 + stepBonus + Math.min(150, (this.streak - 1) * 35);
    } else if (percentError <= 12.0) {
      tier = 'close';
      this.streak += 1;
      this.predictionsCorrect += 1;
      points = 100 + stepBonus + Math.min(80, (this.streak - 1) * 20);
    } else {
      tier = 'miss';
      this.streak = 0;
      points = 0;
    }

    this.score += points;

    // Unpause so the player watches the live simulation verify their prediction!
    this.paused = false;

    const def = SCENARIOS[this.scenario];
    const result: PredictionResult = {
      predicted,
      actual,
      percentError,
      tier,
      pointsAwarded: points,
      formulaSummary: def.formatHint(m),
    };

    this.emit('predictionChecked', result);
    this.emit('stateChange', this.getSnapshot());
    return result;
  }

  public step(dt: number): void {
    const safeDt = Math.min(0.1, Math.max(0, dt));
    if (safeDt <= 0) return;

    this.elapsed += safeDt;

    // Title screen runs a gentle live preview of the conical tank
    if (this.screen === 'title') {
      this.stepScenarioPhysics(safeDt * 0.75);
      this.pressure = 24 + Math.sin(this.elapsed * 1.8) * 3;
      this.sampleHistory(safeDt);
      return;
    }

    if (this.screen !== 'playing' || this.paused) {
      return;
    }

    this.stepScenarioPhysics(safeDt);
    this.stepPressureAndClogs(safeDt);
    this.sampleHistory(safeDt);
  }

  private stepScenarioPhysics(dt: number): void {
    const rate = this.flowRate;
    if (this.scenario === 'cone') {
      const currentV = (Math.PI / 12) * Math.pow(this.stateVal, 3);
      const nextV = currentV + rate * dt;
      let nextH = Math.cbrt((12 * nextV) / Math.PI);
      if (nextH >= CONE_HEIGHT * 0.97) {
        // Auto-drain cycle cleanly so the tank stays live in sandbox mode
        nextH = 1.25;
        this.rateHistory = [];
      }
      this.stateVal = Math.max(0.9, nextH);
    } else if (this.scenario === 'ripple') {
      let nextR = this.stateVal + rate * dt;
      if (nextR >= RIPPLE_MAX_R * 0.96) {
        nextR = 0.8;
        this.rateHistory = [];
      }
      this.stateVal = Math.max(0.6, nextR);
    } else {
      let nextX = this.stateVal + rate * dt;
      if (nextX >= 9.25) {
        nextX = 2.0;
        this.rateHistory = [];
      }
      this.stateVal = Math.max(1.5, nextX);
    }
  }

  private stepPressureAndClogs(dt: number): void {
    const def = SCENARIOS[this.scenario];
    const flowNorm = this.flowRate / Math.max(0.1, def.maxInputRate);

    if (!this.clogActive) {
      // Nominal pressure tracks flow rate gently
      const targetP = 12 + flowNorm * 36;
      this.pressure += (targetP - this.pressure) * Math.min(1, dt * 2.4);

      if (flowNorm > 0.25) {
        this.clogTimer -= dt;
        if (this.clogTimer <= 0) {
          this.triggerClog();
        }
      }
    } else {
      // During a clog, high flow spikes pressure rapidly; lowering flow relieves & clears it!
      const safeFlowNorm = 0.35;
      if (flowNorm > safeFlowNorm) {
        const riseRate = 9 + (flowNorm - safeFlowNorm) * 34 * this.clogSeverity;
        this.pressure = Math.min(100, this.pressure + riseRate * dt);
        this.lowFlowClearTimer = Math.max(0, this.lowFlowClearTimer - dt * 0.5);
      } else {
        // Player dialed down the intake valve — pressure drops and clog flushes cleanly!
        this.pressure = Math.max(18, this.pressure - 22 * dt);
        this.lowFlowClearTimer += dt;
        if (this.lowFlowClearTimer >= 1.5) {
          this.clearClog(120);
          return;
        }
      }

      // Emit sparks when pressure approaches critical limits
      if (this.pressure >= 70) {
        this.sparkCooldown -= dt;
        if (this.sparkCooldown <= 0) {
          this.sparkCooldown = Math.max(0.12, 0.42 - ((this.pressure - 70) / 30) * 0.28);
          this.emit('sparkBurst', (this.pressure - 65) / 35);
        }
      }

      // Blowout at 100%
      if (this.pressure >= 100) {
        this.lives = Math.max(0, this.lives - 1);
        this.clogActive = false;
        this.clogSeverity = 0;
        this.pressure = 25;
        this.clogTimer = 16;
        this.streak = 0;
        this.emit('pipeBlowout', this.lives);
        if (this.lives <= 0) {
          this.screen = 'gameover';
          this.paused = true;
        }
        this.emit('stateChange', this.getSnapshot());
      }
    }
  }

  private sampleHistory(dt: number): void {
    this.historySampleTimer += dt;
    if (this.historySampleTimer >= 0.12) {
      this.historySampleTimer = 0;
      this.rateHistory.push(Math.abs(this.metrics.outputRate));
      if (this.rateHistory.length > 70) {
        this.rateHistory.shift();
      }
    }
  }
}
