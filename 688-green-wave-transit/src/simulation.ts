import EventEmitter from 'eventemitter3';
import { SECTORS } from './levels';
import type {
  Direction,
  JunctionMode,
  JunctionState,
  PulseEffect,
  ScreenState,
  SectorConfig,
  SegmentState,
  SignalPhase,
  SimSnapshot,
  VehicleEntity,
  VehicleKind
} from './types';

interface ThroughputRecord {
  time: number;
  pax: number;
  isBus: boolean;
  junctionId?: string;
}

const YELLOW_DURATION = 1.1; // seconds
const LANE_OFFSET_CAR = 14;
const LANE_OFFSET_BRT = 31;
const CAR_SPEED = 135;
const BUS_SPEED = 118;
const BUS_BRT_SPEED = 158;
const PPH_SCALE = 780; // maps sim-sec passenger throughput to realistic urban PPH

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class TrafficSimulation {
  public readonly events = new EventEmitter();

  public screen: ScreenState = 'title';
  public sectorIndex = 0;
  public sector: SectorConfig = SECTORS[0];

  public junctions: JunctionState[] = [];
  public segments: SegmentState[] = [];
  public vehicles: VehicleEntity[] = [];
  public pulses: PulseEffect[] = [];

  public selectedJunctionId = 'J1';
  public simTime = 0;
  public paused = false;
  public speedMult = 1;

  public pph = 0;
  public peakPph = 0;
  public paxPerLaneMin = 0;
  public busPaxShare = 0;
  public rating = 85;
  public stabilizeProgress = 0;
  public gridlockCount = 0;
  public bottleneckJunctionId: string | null = null;

  private rng: () => number = mulberry32(101);
  private nextVehicleId = 1;
  private nextPulseId = 1;
  private spawnAccumulators = new Map<string, number>();
  private exitRecords: ThroughputRecord[] = [];
  private junctionRecords: ThroughputRecord[] = [];
  private flushTimers = new Map<string, number>();
  private prevPhases = new Map<string, SignalPhase>();
  private prevGridlockSet = new Set<string>();
  private uiEmitAccum = 0;

  constructor() {
    this.loadSector(0, 'title');
  }

  public loadSector(index: number, nextScreen: ScreenState = 'playing'): void {
    const clamped = Math.max(0, Math.min(SECTORS.length - 1, index));
    this.sectorIndex = clamped;
    this.sector = SECTORS[clamped];
    this.screen = nextScreen;
    this.simTime = 0;
    this.paused = false;
    this.rng = mulberry32(1337 + clamped * 97);
    this.nextVehicleId = 1;
    this.nextPulseId = 1;
    this.spawnAccumulators.clear();
    this.exitRecords = [];
    this.junctionRecords = [];
    this.flushTimers.clear();
    this.prevPhases.clear();
    this.prevGridlockSet.clear();

    this.pph = 0;
    this.peakPph = 0;
    this.paxPerLaneMin = 0;
    this.busPaxShare = 0;
    this.rating = 86;
    this.stabilizeProgress = 0;
    this.gridlockCount = 0;
    this.bottleneckJunctionId = null;

    this.junctions = this.sector.junctions.map((jc) => ({
      id: jc.id,
      label: jc.label,
      x: jc.x,
      y: jc.y,
      mode: jc.initialMode,
      offset: jc.initialOffset,
      ewSplit: jc.initialEwSplit,
      phase: 'EW_GREEN',
      phaseProgress: 0,
      queueCount: 0,
      queueEw: 0,
      queueNs: 0,
      gridlocked: false,
      gridlockTimer: 0,
      isBottleneck: false,
      paxPerLaneMin: 0,
      clearedPaxWindow: 0,
      roundaboutCooldown: 0,
      idealWaveNote: jc.idealWaveNote
    }));

    const jMap = new Map(this.junctions.map((j) => [j.id, j]));
    this.segments = this.sector.segments.map((sc) => {
      const a = jMap.get(sc.fromId)!;
      const b = jMap.get(sc.toId)!;
      return {
        id: sc.id,
        label: sc.label,
        fromId: sc.fromId,
        toId: sc.toId,
        axis: sc.axis,
        busLane: sc.initialBusLane,
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y
      };
    });

    this.vehicles = [];
    this.pulses = [];
    this.selectedJunctionId = this.junctions[0]?.id ?? 'J1';

    // Pre-populate a lively corridor immediately so vehicles & telemetry are active on frame 1
    this.updateSignals(0);
    for (let i = 0; i < 150; i++) {
      this.stepFixed(1 / 15, true);
    }
    this.rating = 84;
    this.stabilizeProgress = 0;
    this.peakPph = this.pph;
    this.events.emit('sectorLoaded', this.getSnapshot());
  }

  public startGame(): void {
    if (this.screen === 'title') {
      this.screen = 'playing';
      this.rating = 86;
      this.stabilizeProgress = 0;
      this.events.emit('stateChanged', this.getSnapshot());
    }
  }

  public selectJunction(id: string): void {
    if (this.junctions.some((j) => j.id === id)) {
      this.selectedJunctionId = id;
      this.events.emit('selectionChanged', id);
    }
  }

  public getJunction(id: string): JunctionState | undefined {
    return this.junctions.find((j) => j.id === id);
  }

  public getUsedBusLanes(): number {
    return this.segments.filter((s) => s.busLane).length;
  }

  public getUsedRoundabouts(): number {
    return this.junctions.filter((j) => j.mode !== 'signal').length;
  }

  public setJunctionOffset(id: string, offset: number): void {
    const j = this.getJunction(id);
    if (!j) return;
    const cycle = this.sector.cycleDuration;
    j.offset = ((Math.round(offset) % cycle) + cycle) % cycle;
    this.grantReliefIfGridlocked(j);
    this.events.emit('configChanged', this.getSnapshot());
  }

  public setJunctionSplit(id: string, ewSplit: number): void {
    const j = this.getJunction(id);
    if (!j) return;
    j.ewSplit = Math.max(0.3, Math.min(0.75, Math.round(ewSplit * 20) / 20));
    this.grantReliefIfGridlocked(j);
    this.events.emit('configChanged', this.getSnapshot());
  }

  public setJunctionMode(id: string, mode: JunctionMode): boolean {
    const j = this.getJunction(id);
    if (!j || j.mode === mode) return false;
    const currentlyRoundabout = j.mode !== 'signal';
    const targetRoundabout = mode !== 'signal';
    if (!currentlyRoundabout && targetRoundabout) {
      if (this.getUsedRoundabouts() >= this.sector.maxRoundabouts) {
        return false;
      }
    }
    j.mode = mode;
    this.grantReliefIfGridlocked(j);
    this.events.emit('configChanged', this.getSnapshot());
    return true;
  }

  public toggleBusLane(segId: string): boolean {
    const seg = this.segments.find((s) => s.id === segId);
    if (!seg) return false;
    if (!seg.busLane && this.getUsedBusLanes() >= this.sector.maxBusLanes) {
      return false;
    }
    seg.busLane = !seg.busLane;
    // Relieve adjacent gridlocked junctions when bus lane is enabled
    if (seg.busLane) {
      const a = this.getJunction(seg.fromId);
      const b = this.getJunction(seg.toId);
      if (a) this.grantReliefIfGridlocked(a);
      if (b) this.grantReliefIfGridlocked(b);
    }
    this.events.emit('configChanged', this.getSnapshot());
    return true;
  }

  private grantReliefIfGridlocked(j: JunctionState): void {
    if (j.gridlocked) {
      j.gridlocked = false;
      j.gridlockTimer = 0;
      this.flushTimers.set(j.id, 4.5);
    }
  }

  public step(dtSeconds: number): void {
    if (this.paused) return;
    if (this.screen === 'clear' || this.screen === 'gameover') return;
    const clamped = Math.min(dtSeconds, 0.1) * this.speedMult;
    const fixedDt = 1 / 60;
    let remaining = clamped;
    while (remaining > 1e-6) {
      const slice = Math.min(remaining, fixedDt);
      this.stepFixed(slice, this.screen === 'title');
      remaining -= slice;
    }
    this.uiEmitAccum += dtSeconds;
    if (this.uiEmitAccum >= 0.12) {
      this.uiEmitAccum = 0;
      this.events.emit('tick', this.getSnapshot());
    }
  }

  /** Deterministic headless advance for automated playtesting (`window.game.sim`) */
  public sim(seconds: number): void {
    const steps = Math.max(1, Math.round(seconds * 60));
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      if (this.screen === 'clear' || this.screen === 'gameover') break;
      this.stepFixed(dt, this.screen === 'title');
    }
    this.events.emit('tick', this.getSnapshot());
  }

  private stepFixed(dt: number, demoMode: boolean): void {
    this.simTime += dt;

    // Decrement relief flush timers
    for (const [id, t] of this.flushTimers.entries()) {
      if (t <= dt) this.flushTimers.delete(id);
      else this.flushTimers.set(id, t - dt);
    }

    this.updateSignals(dt);
    this.spawnVehicles(dt);
    this.updateVehicles(dt, demoMode);
    this.updateQueuesAndMetrics(dt, demoMode);
    this.updatePulses(dt);
  }

  private updateSignals(dt: number): void {
    const cycle = this.sector.cycleDuration;
    for (const j of this.junctions) {
      if (j.roundaboutCooldown > 0) {
        j.roundaboutCooldown = Math.max(0, j.roundaboutCooldown - dt);
      }

      const t = ((this.simTime - j.offset) % cycle + cycle) % cycle;
      const ewTotal = cycle * j.ewSplit;
      const ewGreenEnd = Math.max(1.2, ewTotal - YELLOW_DURATION);
      const nsGreenEnd = Math.max(ewTotal + 1.2, cycle - YELLOW_DURATION);

      let phase: SignalPhase;
      let progress: number;
      if (t < ewGreenEnd) {
        phase = 'EW_GREEN';
        progress = t / ewGreenEnd;
      } else if (t < ewTotal) {
        phase = 'EW_YELLOW';
        progress = (t - ewGreenEnd) / Math.max(0.1, ewTotal - ewGreenEnd);
      } else if (t < nsGreenEnd) {
        phase = 'NS_GREEN';
        progress = (t - ewTotal) / Math.max(0.1, nsGreenEnd - ewTotal);
      } else {
        phase = 'NS_YELLOW';
        progress = (t - nsGreenEnd) / Math.max(0.1, cycle - nsGreenEnd);
      }

      const prev = this.prevPhases.get(j.id);
      if (prev && prev !== phase && j.mode === 'signal' && this.screen === 'playing') {
        if (phase === 'EW_GREEN' || phase === 'NS_GREEN') {
          this.events.emit('phaseTick', j.id);
        }
      }
      this.prevPhases.set(j.id, phase);
      j.phase = phase;
      j.phaseProgress = progress;
    }
  }

  private spawnVehicles(dt: number): void {
    // Hard cap on active vehicles to keep frame rate silky on mobile
    if (this.vehicles.length > 155) return;

    // 1. Main horizontal corridors (E & W)
    const rushMult = 1.2;
    for (const c of this.sector.corridors) {
      this.trySpawnOnEdge(`C_${c.id}_E`, c.demandForward * rushMult * dt, () =>
        this.spawnVehicle('E', c.coord, c.busRatio)
      );
      this.trySpawnOnEdge(`C_${c.id}_W`, c.demandBackward * rushMult * dt, () =>
        this.spawnVehicle('W', c.coord, c.busRatio)
      );
    }

    // 2. Vertical cross-streets through unique junction X columns
    const seenX = new Map<number, { demand: number; busRatio: number }>();
    for (const jc of this.sector.junctions) {
      const existing = seenX.get(jc.x);
      if (!existing || jc.nsDemand > existing.demand) {
        seenX.set(jc.x, { demand: jc.nsDemand, busRatio: jc.nsBusRatio });
      }
    }

    for (const [xCoord, info] of seenX.entries()) {
      this.trySpawnOnEdge(`V_${xCoord}_S`, info.demand * rushMult * dt, () =>
        this.spawnVehicle('S', xCoord, info.busRatio)
      );
      this.trySpawnOnEdge(`V_${xCoord}_N`, info.demand * rushMult * dt, () =>
        this.spawnVehicle('N', xCoord, info.busRatio)
      );
    }
  }

  private trySpawnOnEdge(key: string, delta: number, spawner: () => void): void {
    const acc = (this.spawnAccumulators.get(key) ?? this.rng() * 0.6) + delta;
    if (acc >= 1) {
      this.spawnAccumulators.set(key, acc - 1 + (this.rng() - 0.5) * 0.25);
      spawner();
    } else {
      this.spawnAccumulators.set(key, acc);
    }
  }

  private spawnVehicle(dir: Direction, corridorCoord: number, busRatio: number): void {
    const isBus = this.rng() < busRatio;
    const kind: VehicleKind = isBus ? 'bus' : this.rng() < 0.58 ? 'sedan' : 'compact';
    const passengers = isBus ? 35 : 1.35;
    const axis: 'H' | 'V' = dir === 'E' || dir === 'W' ? 'H' : 'V';
    const laneOffset = dir === 'E' || dir === 'N' ? LANE_OFFSET_CAR : -LANE_OFFSET_CAR;

    let x = 0;
    let y = 0;
    if (dir === 'E') {
      x = -36;
      y = corridorCoord + laneOffset;
    } else if (dir === 'W') {
      x = this.sector.worldWidth + 36;
      y = corridorCoord + laneOffset;
    } else if (dir === 'S') {
      x = corridorCoord + laneOffset;
      y = -36;
    } else {
      x = corridorCoord + laneOffset;
      y = this.sector.worldHeight + 36;
    }

    // Ensure spawn point isn't overlapping an existing vehicle
    for (const v of this.vehicles) {
      if (v.dir === dir && Math.abs(v.corridorCoord - corridorCoord) < 2) {
        const dist = Math.hypot(v.x - x, v.y - y);
        if (dist < 54) return;
      }
    }

    this.vehicles.push({
      id: this.nextVehicleId++,
      kind,
      passengers,
      dir,
      axis,
      corridorCoord,
      laneOffset,
      x,
      y,
      speed: isBus ? BUS_SPEED : CAR_SPEED,
      maxSpeed: isBus ? BUS_SPEED : CAR_SPEED,
      length: isBus ? 40 : 25,
      waiting: false,
      waitTime: 0,
      inBusLane: false,
      orbitingJunctionId: null,
      orbitAngle: 0,
      orbitProgress: 0,
      exited: false,
      clearedJunctionIds: new Set()
    });
  }

  private isInActiveBusLane(v: VehicleEntity): boolean {
    if (v.kind !== 'bus' || v.axis !== 'H') return false;
    for (const seg of this.segments) {
      if (!seg.busLane || seg.axis !== 'H') continue;
      if (Math.abs(seg.y1 - v.corridorCoord) > 6) continue;
      const minX = Math.min(seg.x1, seg.x2) - 95;
      const maxX = Math.max(seg.x1, seg.x2) + 95;
      if (v.x >= minX && v.x <= maxX) {
        return true;
      }
    }
    return false;
  }

  private updateVehicles(dt: number, demoMode: boolean): void {
    const w = this.sector.worldWidth;
    const h = this.sector.worldHeight;

    for (const v of this.vehicles) {
      const inBrt = this.isInActiveBusLane(v);
      v.inBusLane = inBrt;

      // Smoothly shift buses into/out of dedicated BRT lane
      const targetOffset =
        v.dir === 'E'
          ? inBrt
            ? LANE_OFFSET_BRT
            : LANE_OFFSET_CAR
          : v.dir === 'W'
            ? inBrt
              ? -LANE_OFFSET_BRT
              : -LANE_OFFSET_CAR
            : v.dir === 'N'
              ? LANE_OFFSET_CAR
              : -LANE_OFFSET_CAR;

      v.laneOffset += (targetOffset - v.laneOffset) * Math.min(1, dt * 10);
      v.maxSpeed = v.kind === 'bus' ? (inBrt ? BUS_BRT_SPEED : BUS_SPEED) : CAR_SPEED;

      let targetSpeed = v.maxSpeed;

      // 1. Check ahead vehicle in the same direction & compatible lane
      const minGap = v.length * 0.5 + 22;
      for (const other of this.vehicles) {
        if (other.id === v.id || other.dir !== v.dir) continue;
        if (Math.abs(other.corridorCoord - v.corridorCoord) > 6) continue;
        // Dedicated bus lane lets buses bypass regular car queues!
        if (Math.abs(other.laneOffset - v.laneOffset) > 10) continue;

        const aheadDist = this.signedForwardDist(v, other.x, other.y);
        if (aheadDist > 0 && aheadDist < minGap + other.length * 0.5 + 14) {
          const stopDist = minGap + other.length * 0.5;
          if (aheadDist <= stopDist) {
            targetSpeed = 0;
            break;
          } else {
            const ratio = (aheadDist - stopDist) / 14;
            targetSpeed = Math.min(targetSpeed, other.speed + (v.maxSpeed - other.speed) * ratio);
          }
        }
      }

      // 2. Check upcoming intersections along path
      for (const j of this.junctions) {
        const crossDist = v.axis === 'H' ? Math.abs(j.y - v.corridorCoord) : Math.abs(j.x - v.corridorCoord);
        if (crossDist > 12) continue;

        const distToCenter = this.signedForwardDist(v, j.x, j.y);

        // Record junction clearance
        if (distToCenter < -24 && !v.clearedJunctionIds.has(j.id)) {
          v.clearedJunctionIds.add(j.id);
          this.junctionRecords.push({
            time: this.simTime,
            pax: v.passengers,
            isBus: v.kind === 'bus',
            junctionId: j.id
          });
          if (v.kind === 'bus' && !demoMode) {
            this.pulses.push({
              id: this.nextPulseId++,
              x: j.x,
              y: j.y - 26,
              color: 0x10b981,
              text: '+35 PAX',
              age: 0,
              duration: 0.95
            });
            this.events.emit('busCleared', j.id);
          }
        }

        // If junction is gridlocked (and not under emergency flush), halt traffic inside/entering it!
        if (j.gridlocked && distToCenter > -36 && distToCenter < 95) {
          targetSpeed = 0;
          break;
        }

        // Stop-line approach zone (34px .. 68px before center)
        const stopLine = j.mode === 'signal' ? 45 : 50;
        if (distToCenter > stopLine - 10 && distToCenter < stopLine + 24) {
          if (j.mode === 'signal') {
            const isGreen =
              v.axis === 'H'
                ? j.phase === 'EW_GREEN' || (inBrt && j.phase === 'EW_YELLOW' && j.phaseProgress < 0.5)
                : j.phase === 'NS_GREEN';
            if (!isGreen) {
              targetSpeed = 0;
              break;
            }
          } else {
            // Roundabout gap-acceptance capacity
            if (j.roundaboutCooldown > 0 && !inBrt) {
              targetSpeed = 0;
              break;
            } else if (distToCenter < stopLine + 8 && j.roundaboutCooldown <= 0) {
              j.roundaboutCooldown = j.mode === 'roundabout_turbo' ? 0.11 : 0.22;
            }
          }
        }

        // Slight speed moderation & curved deflection inside a roundabout
        if (j.mode !== 'signal' && Math.abs(distToCenter) < 38) {
          const capBoost = j.mode === 'roundabout_turbo' ? 0.92 : 0.78;
          targetSpeed = Math.min(targetSpeed, v.maxSpeed * capBoost);
        }
      }

      // Smooth acceleration / braking
      const accel = targetSpeed > v.speed ? 260 : 480;
      if (v.speed < targetSpeed) {
        v.speed = Math.min(targetSpeed, v.speed + accel * dt);
      } else {
        v.speed = Math.max(targetSpeed, v.speed - accel * dt);
      }

      v.waiting = v.speed < 12;
      if (v.waiting) v.waitTime += dt;

      // Advance position
      const stepDist = v.speed * dt;
      if (v.dir === 'E') {
        v.x += stepDist;
        v.y = v.corridorCoord + v.laneOffset;
      } else if (v.dir === 'W') {
        v.x -= stepDist;
        v.y = v.corridorCoord + v.laneOffset;
      } else if (v.dir === 'S') {
        v.y += stepDist;
        v.x = v.corridorCoord + v.laneOffset;
      } else {
        v.y -= stepDist;
        v.x = v.corridorCoord + v.laneOffset;
      }

      // Roundabout visual arc bulge when crossing a roundabout center
      for (const j of this.junctions) {
        if (j.mode === 'signal') continue;
        const d = Math.hypot(v.x - j.x, v.y - j.y);
        if (d < 36) {
          const bulge = Math.sin((1 - d / 36) * Math.PI) * 9;
          if (v.dir === 'E') v.y += bulge;
          else if (v.dir === 'W') v.y -= bulge;
          else if (v.dir === 'S') v.x -= bulge;
          else v.x += bulge;
        }
      }

      // Check exit bounds
      if (v.x < -64 || v.x > w + 64 || v.y < -64 || v.y > h + 64) {
        v.exited = true;
        this.exitRecords.push({
          time: this.simTime,
          pax: v.passengers,
          isBus: v.kind === 'bus'
        });
      }
    }

    // Prune exited vehicles
    this.vehicles = this.vehicles.filter((v) => !v.exited);
  }

  private signedForwardDist(v: VehicleEntity, tx: number, ty: number): number {
    if (v.dir === 'E') return tx - v.x;
    if (v.dir === 'W') return v.x - tx;
    if (v.dir === 'S') return ty - v.y;
    return v.y - ty;
  }

  private updateQueuesAndMetrics(dt: number, demoMode: boolean): void {
    const windowSec = 10;
    const cutoff = this.simTime - windowSec;
    while (this.exitRecords.length > 0 && this.exitRecords[0].time < cutoff) {
      this.exitRecords.shift();
    }
    while (this.junctionRecords.length > 0 && this.junctionRecords[0].time < cutoff) {
      this.junctionRecords.shift();
    }

    // Per-junction queue counts & bottleneck analysis
    let worstScore = -1;
    let worstId: string | null = null;
    let activeGridlocks = 0;

    for (const j of this.junctions) {
      let qEw = 0;
      let qNs = 0;
      for (const v of this.vehicles) {
        if (!v.waiting) continue;
        const crossDist = v.axis === 'H' ? Math.abs(j.y - v.corridorCoord) : Math.abs(j.x - v.corridorCoord);
        if (crossDist > 12) continue;
        const d = this.signedForwardDist(v, j.x, j.y);
        if (d > 10 && d < 210) {
          if (v.axis === 'H') qEw++;
          else qNs++;
        }
      }

      j.queueEw = qEw;
      j.queueNs = qNs;
      j.queueCount = qEw + qNs;

      const isFlushing = this.flushTimers.has(j.id);
      if (!demoMode && !isFlushing && j.queueCount >= this.sector.gridlockThreshold) {
        j.gridlocked = true;
        j.gridlockTimer += dt;
      } else if (j.gridlocked && j.queueCount <= Math.max(2, this.sector.gridlockThreshold - 3)) {
        j.gridlocked = false;
        j.gridlockTimer = 0;
      }

      if (j.gridlocked) {
        activeGridlocks++;
        if (!this.prevGridlockSet.has(j.id)) {
          this.prevGridlockSet.add(j.id);
          this.events.emit('gridlock', j.id);
        }
      } else {
        this.prevGridlockSet.delete(j.id);
      }

      // Per-junction Pax / Lane-Minute (4 incoming lanes per 4-way junction)
      let jPax = 0;
      for (const r of this.junctionRecords) {
        if (r.junctionId === j.id) jPax += r.pax;
      }
      j.clearedPaxWindow = jPax;
      const elapsed = Math.min(windowSec, Math.max(2.5, this.simTime));
      j.paxPerLaneMin = (jPax / elapsed) * (60 / 4) * 0.6;

      // Bottleneck score prioritizes gridlocked or highest queued junctions
      const pressure = j.queueCount + (j.gridlocked ? 10 : 0);
      if (pressure > worstScore && pressure >= 3) {
        worstScore = pressure;
        worstId = j.id;
      }
    }

    this.gridlockCount = activeGridlocks;
    this.bottleneckJunctionId = worstId;
    for (const j of this.junctions) {
      j.isBottleneck = j.id === worstId;
    }

    // System-wide PPH, Bus Share, and Pax / Lane-Minute
    const elapsed = Math.min(windowSec, Math.max(3, this.simTime));
    let exitPax = 0;
    let exitBusPax = 0;
    for (const r of this.exitRecords) {
      exitPax += r.pax;
      if (r.isBus) exitBusPax += r.pax;
    }
    let juncPax = 0;
    let juncBusPax = 0;
    for (const r of this.junctionRecords) {
      juncPax += r.pax;
      if (r.isBus) juncBusPax += r.pax;
    }
    // Average across junctions + corridor exits so tuning gives crisp, real-time feedback
    const effectivePax = exitPax * 0.55 + (juncPax / Math.max(1, this.junctions.length)) * 0.95;
    const effectiveBusPax = exitBusPax * 0.55 + (juncBusPax / Math.max(1, this.junctions.length)) * 0.95;
    // Bonus multiplier for active green-wave / BRT efficiency (rewarding zero-stop bus throughput)
    const rawPph = (effectivePax / elapsed) * PPH_SCALE;
    this.pph = Math.round(this.pph + (rawPph - this.pph) * Math.min(1, dt * 3.5));
    if (!demoMode && this.pph > this.peakPph) {
      this.peakPph = this.pph;
    }

    const totalLanes = this.sector.corridors.length * 2 + this.junctions.length * 2 + this.getUsedBusLanes() * 2;
    this.paxPerLaneMin = Number((this.pph / (60 * Math.max(4, totalLanes))).toFixed(1));
    this.busPaxShare = effectivePax > 0 ? Math.round((effectiveBusPax / effectivePax) * 100) : 0;

    if (demoMode) return;

    // Transit Rating (%) dynamics: drops immediately on gridlock, rises when flowing smoothly
    const totalQueued = this.junctions.reduce((sum, j) => sum + j.queueCount, 0);
    if (activeGridlocks > 0) {
      this.rating = Math.max(0, this.rating - (6.5 + activeGridlocks * 3.5) * dt);
    } else {
      const targetFlowRating =
        this.pph >= this.sector.targetPph
          ? 96
          : Math.max(45, Math.min(92, (this.pph / this.sector.targetPph) * 90 - totalQueued * 0.6));
      const rate = targetFlowRating > this.rating ? 2.4 : 1.8;
      this.rating = Math.max(0, Math.min(100, this.rating + (targetFlowRating - this.rating) * Math.min(1, dt * rate * 0.35)));
    }

    // Check Gridlock Collapse (Game Over)
    if (this.rating <= 0.4) {
      this.rating = 0;
      this.screen = 'gameover';
      this.events.emit('gameover', this.getSnapshot());
      return;
    }

    // Check Sector Stabilization (Win Condition)
    const meetingGoal =
      this.pph >= this.sector.targetPph &&
      this.rating >= this.sector.targetRating &&
      this.gridlockCount === 0;

    if (meetingGoal) {
      this.stabilizeProgress = Math.min(100, this.stabilizeProgress + (100 / this.sector.stabilizeSeconds) * dt);
      if (this.stabilizeProgress >= 100) {
        this.screen = 'clear';
        this.events.emit('sectorClear', this.getSnapshot());
      }
    } else {
      const decay = this.gridlockCount > 0 ? 18 : 5;
      this.stabilizeProgress = Math.max(0, this.stabilizeProgress - decay * dt);
    }
  }

  private updatePulses(dt: number): void {
    for (const p of this.pulses) {
      p.age += dt;
      p.y -= 16 * dt;
    }
    this.pulses = this.pulses.filter((p) => p.age < p.duration);
  }

  public getSnapshot(): SimSnapshot {
    return {
      screen: this.screen,
      sectorIndex: this.sectorIndex,
      sectorCount: SECTORS.length,
      sectorName: this.sector.name,
      pph: this.pph,
      peakPph: this.peakPph,
      targetPph: this.sector.targetPph,
      paxPerLaneMin: this.paxPerLaneMin,
      busPaxShare: this.busPaxShare,
      rating: Math.round(this.rating),
      targetRating: this.sector.targetRating,
      stabilizeProgress: Math.round(this.stabilizeProgress),
      gridlockCount: this.gridlockCount,
      bottleneckJunctionId: this.bottleneckJunctionId,
      usedBusLanes: this.getUsedBusLanes(),
      maxBusLanes: this.sector.maxBusLanes,
      usedRoundabouts: this.getUsedRoundabouts(),
      maxRoundabouts: this.sector.maxRoundabouts,
      simTime: this.simTime,
      paused: this.paused,
      speedMult: this.speedMult
    };
  }
}
