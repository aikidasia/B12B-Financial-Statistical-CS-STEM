import EventEmitter from 'eventemitter3';
import {
  CARBON_NEUTRAL_THRESHOLD,
  STARTING_CARBON,
  STARTING_FUNDS,
} from '../data/stations';
import {
  MissionSnapshot,
  ScreenState,
  Station1Output,
  Station2Output,
  Station3Output,
  Station4Output,
  Station5Output,
  StationId,
} from '../types';

export interface MetricDeltaEvent {
  fundsDelta: number;
  carbonDelta: number;
  reason: string;
}

export class MissionState extends EventEmitter {
  private snap: MissionSnapshot;

  constructor() {
    super();
    this.snap = this.createInitialSnapshot();
  }

  private createInitialSnapshot(): MissionSnapshot {
    return {
      screen: 'title',
      funds: STARTING_FUNDS,
      carbonCredits: STARTING_CARBON,
      mistakes: 0,
      score: 0,
      activeStation: 1,
      completedStations: [],
      focusedStation: null,
      ceremonyTriggered: false,
    };
  }

  get snapshot(): Readonly<MissionSnapshot> {
    return this.snap;
  }

  setScreen(screen: ScreenState): void {
    this.snap.screen = screen;
    this.emit('stateChanged', this.snap);
  }

  startMission(): void {
    this.snap = this.createInitialSnapshot();
    this.snap.screen = 'playing';
    this.emit('reset', this.snap);
    this.emit('stateChanged', this.snap);
  }

  isStationUnlocked(id: StationId): boolean {
    return id <= this.snap.activeStation || this.snap.completedStations.includes(id);
  }

  isStationCompleted(id: StationId): boolean {
    return this.snap.completedStations.includes(id);
  }

  focusStation(id: StationId | null): void {
    if (id !== null && !this.isStationUnlocked(id)) return;
    this.snap.focusedStation = id;
    this.emit('stationFocused', id);
    this.emit('stateChanged', this.snap);
  }

  applyPenalty(fundsLoss: number, carbonLoss: number, reason: string): void {
    this.snap.mistakes += 1;
    this.snap.funds = Math.max(0, this.snap.funds - fundsLoss);
    this.snap.carbonCredits = Math.max(0, this.snap.carbonCredits - carbonLoss);
    this.snap.score = Math.max(0, this.snap.score - 50);
    const ev: MetricDeltaEvent = {
      fundsDelta: -fundsLoss,
      carbonDelta: -carbonLoss,
      reason,
    };
    this.emit('metricDelta', ev);
    this.emit('stateChanged', this.snap);
  }

  applyBonus(fundsGain: number, carbonGain: number, scoreGain: number, reason: string): void {
    this.snap.funds += fundsGain;
    this.snap.carbonCredits += carbonGain;
    this.snap.score += scoreGain;
    const ev: MetricDeltaEvent = {
      fundsDelta: fundsGain,
      carbonDelta: carbonGain,
      reason,
    };
    this.emit('metricDelta', ev);
    this.emit('stateChanged', this.snap);
  }

  completeStation1(output: Station1Output): void {
    if (!this.snap.completedStations.includes(1)) {
      this.snap.completedStations.push(1);
    }
    this.snap.station1 = output;
    this.snap.activeStation = Math.max(this.snap.activeStation, 2) as StationId;
    this.applyBonus(0, 20, 250, 'Environmental Brief Certified (+20 tCO2e)');
    this.emit('stationVerified', 1);
    this.emit('stateChanged', this.snap);
  }

  completeStation2(output: Station2Output, isOptimalCost: boolean): void {
    if (!this.snap.completedStations.includes(2)) {
      this.snap.completedStations.push(2);
    }
    this.snap.station2 = output;
    this.snap.activeStation = Math.max(this.snap.activeStation, 3) as StationId;
    const carbonBonus = isOptimalCost ? 15 : 8;
    const scoreGain = isOptimalCost ? 300 : 220;
    this.applyBonus(0, carbonBonus, scoreGain, `Microgrid Sized (+${carbonBonus} tCO2e)`);
    this.emit('stationVerified', 2);
    this.emit('stateChanged', this.snap);
  }

  completeStation3(output: Station3Output): void {
    if (!this.snap.completedStations.includes(3)) {
      this.snap.completedStations.push(3);
    }
    this.snap.station3 = output;
    this.snap.activeStation = Math.max(this.snap.activeStation, 4) as StationId;
    this.applyBonus(0, 10, 250, 'Survey Data Verified (+10 tCO2e)');
    this.emit('stationVerified', 3);
    this.emit('stateChanged', this.snap);
  }

  completeStation4(output: Station4Output, carbonDelta: number): void {
    if (!this.snap.completedStations.includes(4)) {
      this.snap.completedStations.push(4);
    }
    this.snap.station4 = output;
    // Deduct allocated reserve from liquid Project Funds
    this.snap.funds = Math.max(0, this.snap.funds - output.reserveAllocated);
    this.snap.carbonCredits = Math.max(0, this.snap.carbonCredits + carbonDelta);
    this.snap.score += 300;
    this.snap.activeStation = 5;
    this.emit('metricDelta', {
      fundsDelta: -output.reserveAllocated,
      carbonDelta,
      reason: '5-Year Budget Certified',
    } as MetricDeltaEvent);
    this.emit('stationVerified', 4);
    this.emit('stateChanged', this.snap);
  }

  completeStation5(recommendationId: string): Station5Output {
    if (!this.snap.completedStations.includes(5)) {
      this.snap.completedStations.push(5);
    }
    const grade = this.computeGrade();
    const gradeBonus = grade === 'S' ? 500 : grade === 'A' ? 350 : grade === 'B' ? 200 : 100;
    this.snap.score += gradeBonus;
    const output: Station5Output = { recommendationId, grade };
    this.snap.station5 = output;
    this.snap.focusedStation = null;
    this.snap.ceremonyTriggered = true;
    this.snap.screen = 'gameover';
    this.emit('stationVerified', 5);
    this.emit('ceremonyStarted', output);
    this.emit('stateChanged', this.snap);
    return output;
  }

  computeGrade(): 'S' | 'A' | 'B' | 'C' {
    let pts = 0;
    // Accuracy
    if (this.snap.mistakes === 0) pts += 40;
    else if (this.snap.mistakes <= 2) pts += 30;
    else if (this.snap.mistakes <= 4) pts += 20;
    else pts += 10;

    // Carbon neutrality
    if (this.snap.carbonCredits >= 150) pts += 35;
    else if (this.snap.carbonCredits >= CARBON_NEUTRAL_THRESHOLD) pts += 25;
    else pts += 10;

    // Financial health (remaining reserve + Year-5 surplus)
    const y5Net = this.snap.station4?.year5NetCash ?? 0;
    const totalLiquidity = this.snap.funds + Math.max(0, y5Net);
    if (totalLiquidity >= 220_000) pts += 25;
    else if (totalLiquidity >= 140_000) pts += 18;
    else if (totalLiquidity >= 80_000) pts += 12;
    else pts += 6;

    if (pts >= 90) return 'S';
    if (pts >= 75) return 'A';
    if (pts >= 58) return 'B';
    return 'C';
  }
}
