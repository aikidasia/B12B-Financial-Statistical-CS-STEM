import { loadState, saveState } from '@pillowfort/web-kit/platform';
import type { ConsoleAudio } from './audio';
import {
  MAX_RADAR_R,
  checkSquallOverlap,
  isPointInLobe,
  normalizeAngleDeg,
  normalizeAngleRad,
  polarToRect,
} from './polarMath';
import type {
  BurstParticle,
  CurveMode,
  CurveParams,
  FloatingText,
  GameSnapshot,
  NoiseSquall,
  PersistedRecords,
  ScreenState,
  TargetSignal,
  UpgradeKey,
  UpgradeState,
} from './types';

const DEFAULT_RECORDS: PersistedRecords = {
  highScore: 0,
  bestSector: 1,
  totalLocked: 0,
};

export interface UpgradeInfo {
  key: UpgradeKey;
  label: string;
  desc: string;
  level: number;
  maxLevel: number;
  cost: number;
  canAfford: boolean;
  isMax: boolean;
}

export class PolarSimulation {
  screen: ScreenState = 'title';
  score = 0;
  highScore = 0;
  bestSector = 1;
  lifetimeLocked = 0;

  stability = 100;
  data = 0;
  sector = 1;
  sectorLocked = 0;
  sectorQuota = 4;
  totalLocked = 0;

  sweepAngleRad = 0;
  elapsed = 0;
  sectorBannerTimer = 0;
  sectorBannerText = '';
  interferenceFlash = 0;
  shieldGlow = 0;

  curve: CurveParams = {
    mode: 'cardioid',
    a: 1.8,
    b: 1.5,
    n: 3,
    theta0Deg: 35,
  };

  upgrades: UpgradeState = {
    amplifier: 1,
    shield: 1,
    optics: 1,
  };

  targets: TargetSignal[] = [];
  squalls: NoiseSquall[] = [];
  particles: BurstParticle[] = [];
  floatingTexts: FloatingText[] = [];

  private nextEntityId = 1;
  private audio: ConsoleAudio;
  private onStateChanged?: () => void;

  constructor(audio: ConsoleAudio, onStateChanged?: () => void) {
    this.audio = audio;
    this.onStateChanged = onStateChanged;
    this.setupTitleDemo();
  }

  async loadRecords(): Promise<void> {
    try {
      const raw = await loadState<Partial<PersistedRecords>>('polar_records', DEFAULT_RECORDS);
      if (raw && typeof raw === 'object') {
        this.highScore = Number.isFinite(raw.highScore) ? Math.max(0, Number(raw.highScore)) : 0;
        this.bestSector = Number.isFinite(raw.bestSector) ? Math.max(1, Number(raw.bestSector)) : 1;
        this.lifetimeLocked = Number.isFinite(raw.totalLocked) ? Math.max(0, Number(raw.totalLocked)) : 0;
      }
    } catch {
      // Fallback to defaults if storage unavailable
    }
    this.onStateChanged?.();
  }

  private persistRecords(): void {
    const updated =
      this.score > this.highScore ||
      this.sector > this.bestSector;
    this.highScore = Math.max(this.highScore, Math.floor(this.score));
    this.bestSector = Math.max(this.bestSector, this.sector);
    if (updated || this.totalLocked > 0) {
      void saveState<PersistedRecords>('polar_records', {
        highScore: this.highScore,
        bestSector: this.bestSector,
        totalLocked: this.lifetimeLocked,
      });
    }
  }

  private setupTitleDemo(): void {
    this.targets = [
      this.createTarget(2.8, Math.PI * 0.22, false, 0),
      this.createTarget(3.4, Math.PI * 0.85, true, 0),
      this.createTarget(2.3, Math.PI * 1.48, false, 0),
    ];
    this.squalls = [
      this.createSquall(3.2, Math.PI * 1.15, 0.72, 0.16),
    ];
    this.curve = {
      mode: 'cardioid',
      a: 1.9,
      b: 1.6,
      n: 3,
      theta0Deg: 40,
    };
  }

  startGame(): void {
    this.screen = 'playing';
    this.score = 0;
    this.stability = 100;
    this.data = 0;
    this.sector = 1;
    this.sectorLocked = 0;
    this.sectorQuota = 4;
    this.totalLocked = 0;
    this.interferenceFlash = 0;
    this.shieldGlow = 0;
    this.particles = [];
    this.floatingTexts = [];

    this.upgrades = {
      amplifier: 1,
      shield: 1,
      optics: 1,
    };

    this.curve = {
      mode: 'cardioid',
      a: 1.8,
      b: 1.5,
      n: 3,
      theta0Deg: 35,
    };

    this.spawnSectorEntities(1);
    this.sectorBannerText = 'SECTOR 1 // CALIBRATE LOBE';
    this.sectorBannerTimer = 2.6;
    this.onStateChanged?.();
  }

  pause(): void {
    if (this.screen === 'playing') {
      this.screen = 'paused';
      this.onStateChanged?.();
    }
  }

  resume(): void {
    if (this.screen === 'paused') {
      this.screen = 'playing';
      this.onStateChanged?.();
    }
  }

  getMaxSliderA(): number {
    if (this.curve.mode === 'cardioid') {
      return 2.6 + (this.upgrades.optics - 1) * 0.4; // 2.6, 3.0, 3.4
    }
    return 3.8 + (this.upgrades.optics - 1) * 0.5; // 3.8, 4.3, 4.8
  }

  getMaxSliderB(): number {
    return 2.4 + (this.upgrades.optics - 1) * 0.4; // 2.4, 2.8, 3.2
  }

  getMaxRoseN(): number {
    return 3 + this.upgrades.optics; // 4, 5, 6
  }

  setCurveMode(mode: CurveMode): void {
    if (this.curve.mode === mode) return;
    this.curve.mode = mode;
    if (mode === 'rose') {
      this.curve.a = Math.min(this.getMaxSliderA(), Math.max(2.6, this.curve.a + 1.2));
      this.curve.n = Math.min(this.getMaxRoseN(), Math.max(2, this.curve.n));
    } else {
      this.curve.a = Math.min(this.getMaxSliderA(), Math.max(1.2, this.curve.a - 0.8));
      this.curve.b = Math.min(this.getMaxSliderB(), Math.max(0.8, this.curve.b));
    }
    this.audio.playUiTick(mode === 'rose' ? 780 : 620);
    this.onStateChanged?.();
  }

  setCurveParams(partial: Partial<CurveParams>, silent = false): void {
    if (partial.mode && partial.mode !== this.curve.mode) {
      this.curve.mode = partial.mode;
    }
    if (typeof partial.a === 'number' && Number.isFinite(partial.a)) {
      const minA = this.curve.mode === 'rose' ? 1.0 : 0.4;
      this.curve.a = Math.max(minA, Math.min(this.getMaxSliderA(), partial.a));
    }
    if (typeof partial.b === 'number' && Number.isFinite(partial.b)) {
      this.curve.b = Math.max(0, Math.min(this.getMaxSliderB(), partial.b));
    }
    if (typeof partial.n === 'number' && Number.isFinite(partial.n)) {
      this.curve.n = Math.max(2, Math.min(this.getMaxRoseN(), Math.round(partial.n)));
    }
    if (typeof partial.theta0Deg === 'number' && Number.isFinite(partial.theta0Deg)) {
      this.curve.theta0Deg = normalizeAngleDeg(partial.theta0Deg);
    }
    if (!silent) {
      this.audio.playUiTick(660);
    }
    this.onStateChanged?.();
  }

  getUpgradeList(): UpgradeInfo[] {
    const ampCost = this.upgrades.amplifier >= 4 ? 0 : 40 + (this.upgrades.amplifier - 1) * 35;
    const shieldCost = this.upgrades.shield >= 4 ? 0 : 45 + (this.upgrades.shield - 1) * 35;
    const opticsCost = this.upgrades.optics >= 3 ? 0 : 55 + (this.upgrades.optics - 1) * 50;
    const repairCost = 35;

    return [
      {
        key: 'amplifier',
        label: 'AMP LOCK',
        desc: '+25% Lock / -15% Decay',
        level: this.upgrades.amplifier,
        maxLevel: 4,
        cost: ampCost,
        canAfford: this.upgrades.amplifier < 4 && this.data >= ampCost,
        isMax: this.upgrades.amplifier >= 4,
      },
      {
        key: 'shield',
        label: 'NULL SHIELD',
        desc: '-20% Noise / +35% Block',
        level: this.upgrades.shield,
        maxLevel: 4,
        cost: shieldCost,
        canAfford: this.upgrades.shield < 4 && this.data >= shieldCost,
        isMax: this.upgrades.shield >= 4,
      },
      {
        key: 'optics',
        label: 'WIDE OPTICS',
        desc: '+Range & Higher Rose n',
        level: this.upgrades.optics,
        maxLevel: 3,
        cost: opticsCost,
        canAfford: this.upgrades.optics < 3 && this.data >= opticsCost,
        isMax: this.upgrades.optics >= 3,
      },
      {
        key: 'repair',
        label: 'STABILIZE',
        desc: '+25% Array Stability',
        level: Math.round(this.stability),
        maxLevel: 100,
        cost: repairCost,
        canAfford: this.stability < 99 && this.data >= repairCost,
        isMax: this.stability >= 99,
      },
    ];
  }

  buyUpgrade(key: UpgradeKey): boolean {
    if (this.screen !== 'playing') return false;
    const item = this.getUpgradeList().find((u) => u.key === key);
    if (!item || !item.canAfford || item.isMax) return false;

    this.data -= item.cost;
    if (key === 'amplifier') {
      this.upgrades.amplifier++;
      this.spawnFloatingText(0, 0.8, 'AMP UPGRADED', '#38f2ff');
    } else if (key === 'shield') {
      this.upgrades.shield++;
      this.spawnFloatingText(0, 0.8, 'SHIELD UPGRADED', '#34f5a8');
    } else if (key === 'optics') {
      this.upgrades.optics++;
      this.spawnFloatingText(0, 0.8, 'OPTICS EXPANDED', '#fbbf24');
    } else if (key === 'repair') {
      this.stability = Math.min(100, this.stability + 25);
      this.spawnFloatingText(0, 0.8, '+25% STABILITY', '#34f5a8');
    }

    this.audio.playUpgradeFanfare(false);
    this.onStateChanged?.();
    return true;
  }

  private createTarget(r: number, thetaRad: number, isPriority: boolean, driftSpeed: number): TargetSignal {
    return {
      id: this.nextEntityId++,
      r: Math.max(0.8, Math.min(4.4, r)),
      thetaRad: normalizeAngleRad(thetaRad),
      lockProgress: 0,
      signalHealth: 100,
      locked: false,
      pingFlash: 0.6,
      age: 0,
      driftSpeed,
      isPriority,
    };
  }

  private createSquall(r: number, thetaRad: number, radius: number, angularVel: number): NoiseSquall {
    return {
      id: this.nextEntityId++,
      r,
      thetaRad: normalizeAngleRad(thetaRad),
      radius,
      angularVel,
      radialBase: r,
      radialAmp: 0.25 + (this.sector > 2 ? 0.15 : 0),
      radialFreq: 0.35 + Math.random() * 0.2,
      phase: Math.random() * Math.PI * 2,
      overlapping: false,
      blockedTime: 0,
      shieldPulse: 0,
    };
  }

  private spawnSectorEntities(sector: number): void {
    this.targets = [];
    this.squalls = [];
    this.sectorLocked = 0;
    this.sectorQuota = 3 + sector; // 4, 5, 6, 7...

    const targetCount = Math.min(3, 1 + Math.floor((sector + 1) / 2)); // S1: 2, S2: 2, S3+: 3
    const squallCount = Math.min(3, 1 + Math.floor(sector / 2)); // S1: 1, S2-3: 2, S4+: 3

    if (sector === 1) {
      // Friendly intro: two targets comfortably inside/near a cardioid lobe, 1 slow squall opposite
      this.targets.push(this.createTarget(2.6, 0.72, false, 0));
      this.targets.push(this.createTarget(2.1, 0.25, false, 0));
      this.squalls.push(this.createSquall(3.2, Math.PI * 1.18, 0.72, 0.14));
      return;
    }

    // Even sectors encourage Rose symmetry; odd sectors mix asymmetric clusters
    const baseAngle = Math.random() * Math.PI * 2;
    const useRoseLayout = sector % 2 === 0;
    const petalStep = (Math.PI * 2) / (sector === 2 ? 3 : 4);

    for (let i = 0; i < targetCount; i++) {
      const ang = useRoseLayout
        ? baseAngle + i * petalStep + (Math.random() - 0.5) * 0.14
        : baseAngle + (i - 0.5) * 0.85 + (Math.random() - 0.5) * 0.3;
      const r = 1.6 + Math.random() * Math.min(2.3, 1.5 + this.upgrades.optics * 0.35);
      const drift = sector >= 3 ? (Math.random() < 0.5 ? 1 : -1) * (0.04 + sector * 0.012) : 0;
      this.targets.push(this.createTarget(r, ang, i === targetCount - 1 && sector >= 2, drift));
    }

    for (let i = 0; i < squallCount; i++) {
      const ang = baseAngle + Math.PI + i * ((Math.PI * 1.3) / squallCount);
      const r = 2.1 + (i % 2) * 1.15;
      const dir = i % 2 === 0 ? 1 : -1;
      const speed = dir * (0.14 + Math.min(0.24, sector * 0.03));
      const size = Math.min(0.92, 0.68 + sector * 0.03);
      this.squalls.push(this.createSquall(r, ang, size, speed));
    }
  }

  private spawnReplacementTarget(): void {
    const maxR = Math.min(4.3, 2.8 + this.upgrades.optics * 0.45);
    let bestAngle = Math.random() * Math.PI * 2;
    let bestR = 1.5 + Math.random() * (maxR - 1.5);

    // Pick a spot reasonably separated from existing targets and squalls
    for (let attempt = 0; attempt < 12; attempt++) {
      const candAng = Math.random() * Math.PI * 2;
      const candR = 1.3 + Math.random() * (maxR - 1.3);
      const cp = polarToRect(candR, candAng);

      let tooClose = false;
      for (const t of this.targets) {
        const tp = polarToRect(t.r, t.thetaRad);
        if (Math.hypot(cp.x - tp.x, cp.y - tp.y) < 1.35) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        for (const s of this.squalls) {
          const sp = polarToRect(s.r, s.thetaRad);
          if (Math.hypot(cp.x - sp.x, cp.y - sp.y) < s.radius + 0.85) {
            tooClose = true;
            break;
          }
        }
      }
      if (!tooClose) {
        bestAngle = candAng;
        bestR = candR;
        break;
      }
    }

    const drift = this.sector >= 3 ? (Math.random() < 0.5 ? 1 : -1) * (0.04 + this.sector * 0.01) : 0;
    const isPriority = Math.random() < 0.28 + this.sector * 0.04;
    this.targets.push(this.createTarget(bestR, bestAngle, isPriority, drift));
  }

  private spawnCaptureBurst(r: number, thetaRad: number, color: string): void {
    const { x, y } = polarToRect(r, thetaRad);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.random() * 0.25;
      const spd = 0.7 + Math.random() * 1.9;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        size: 2.2 + Math.random() * 2.4,
        life: 0.65 + Math.random() * 0.35,
        maxLife: 1.0,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.35,
      maxLife: 1.35,
    });
  }

  step(dtRaw: number): void {
    const dt = Math.max(0, Math.min(dtRaw, 0.1));
    this.elapsed += dt;

    // Rotate radar sweep arm smoothly (even on title screen!)
    const prevSweep = this.sweepAngleRad;
    const sweepSpeed = this.screen === 'playing' ? 1.55 : 0.95; // rad/s
    this.sweepAngleRad = normalizeAngleRad(this.sweepAngleRad + sweepSpeed * dt);

    if (this.screen === 'title') {
      // Gentle living demo animation behind title overlay
      this.curve.theta0Deg = normalizeAngleDeg(this.curve.theta0Deg + 14 * dt);
      this.curve.a = 1.8 + Math.sin(this.elapsed * 0.7) * 0.35;
      for (const s of this.squalls) {
        s.thetaRad = normalizeAngleRad(s.thetaRad + s.angularVel * dt);
        s.overlapping = checkSquallOverlap(s, this.curve);
      }
      for (const t of this.targets) {
        t.locked = isPointInLobe(t.r, t.thetaRad, this.curve);
        if (this.didSweepCross(prevSweep, this.sweepAngleRad, t.thetaRad)) {
          t.pingFlash = 1.0;
        } else {
          t.pingFlash = Math.max(0, t.pingFlash - dt * 1.4);
        }
      }
      return;
    }

    if (this.screen !== 'playing') {
      return;
    }

    if (this.sectorBannerTimer > 0) {
      this.sectorBannerTimer = Math.max(0, this.sectorBannerTimer - dt);
    }
    this.interferenceFlash = Math.max(0, this.interferenceFlash - dt * 2.2);
    this.shieldGlow = Math.max(0, this.shieldGlow - dt * 1.6);

    // 1. Update squalls and detect overlap vs clean block
    let overlappingCount = 0;
    for (const s of this.squalls) {
      s.thetaRad = normalizeAngleRad(s.thetaRad + s.angularVel * dt);
      s.r = Math.max(
        1.1,
        Math.min(4.4, s.radialBase + Math.sin(this.elapsed * s.radialFreq + s.phase) * s.radialAmp),
      );
      s.overlapping = checkSquallOverlap(s, this.curve);
      s.shieldPulse = Math.max(0, s.shieldPulse - dt * 1.2);

      if (s.overlapping) {
        overlappingCount++;
        s.blockedTime = Math.max(0, s.blockedTime - dt * 2);
      } else {
        s.blockedTime += dt;
      }
    }

    if (overlappingCount > 0) {
      const shieldReduction = 1 - (this.upgrades.shield - 1) * 0.2; // 1.0, 0.8, 0.6, 0.4
      const drain = overlappingCount * 7.8 * shieldReduction * dt;
      this.stability = Math.max(0, this.stability - drain);
      this.interferenceFlash = Math.min(1, this.interferenceFlash + dt * 4.5);
      this.audio.playInterferenceBuzz();
    }

    // 2. Evaluate targets (lock-on progress, decay, radar sweep ping)
    let activeLocks = 0;
    for (const t of this.targets) {
      t.age += dt;
      if (t.driftSpeed !== 0) {
        t.thetaRad = normalizeAngleRad(t.thetaRad + t.driftSpeed * dt);
      }
      t.locked = isPointInLobe(t.r, t.thetaRad, this.curve);
      if (t.locked) activeLocks++;

      if (this.didSweepCross(prevSweep, this.sweepAngleRad, t.thetaRad)) {
        t.pingFlash = 1.0;
        this.audio.playSweepPing(t.r / MAX_RADAR_R, t.locked);
      } else {
        t.pingFlash = Math.max(0, t.pingFlash - dt * 1.6);
      }
    }

    // Clean-block shield reward when actively locking targets while keeping squalls out!
    for (const s of this.squalls) {
      if (!s.overlapping && s.blockedTime >= 3.2 && (activeLocks > 0 || s.r <= 3.8)) {
        s.blockedTime = 0;
        s.shieldPulse = 1.0;
        this.shieldGlow = 1.0;
        const shieldBonus = Math.round(5 * (1 + (this.upgrades.shield - 1) * 0.35));
        this.data += shieldBonus;
        this.score += 35 + this.sector * 10;
        this.stability = Math.min(100, this.stability + 1.5);
        const pos = polarToRect(s.r, s.thetaRad);
        this.spawnFloatingText(pos.x, pos.y + 0.35, `SHIELD +${shieldBonus} DATA`, '#34f5a8');
        this.audio.playShieldBlock();
      }
    }

    const ampLockMult = 1 + (this.upgrades.amplifier - 1) * 0.25;
    const ampDecayMult = 1 - (this.upgrades.amplifier - 1) * 0.15;
    const multiLockBonus = activeLocks >= 2 ? 1.22 : 1.0;
    const interferencePenalty = overlappingCount > 0 ? 0.45 : 1.0;

    const capturedIds = new Set<number>();
    const lostIds = new Set<number>();

    for (const t of this.targets) {
      if (t.locked) {
        const rate = (t.isPriority ? 21 : 25) * ampLockMult * multiLockBonus * interferencePenalty;
        t.lockProgress = Math.min(100, t.lockProgress + rate * dt);
        t.signalHealth = Math.min(100, t.signalHealth + 24 * dt);

        if (t.lockProgress >= 100) {
          capturedIds.add(t.id);
        }
      } else {
        const baseDecay = (4.6 + Math.min(3.5, (this.sector - 1) * 0.65)) * ampDecayMult;
        t.signalHealth = Math.max(0, t.signalHealth - baseDecay * dt);
        t.lockProgress = Math.max(0, t.lockProgress - 6.5 * dt);

        if (t.signalHealth <= 0) {
          lostIds.add(t.id);
        }
      }
    }

    // Process captured targets
    if (capturedIds.size > 0) {
      for (const t of this.targets) {
        if (!capturedIds.has(t.id)) continue;
        const baseData = t.isPriority ? 35 : 22;
        const bonusData = activeLocks >= 2 ? 8 : 0;
        const gainedData = baseData + bonusData + (this.sector - 1) * 3;
        const gainedScore = (t.isPriority ? 180 : 120) * (activeLocks >= 2 ? 1.5 : 1) + this.sector * 30;

        this.data += gainedData;
        this.score += Math.round(gainedScore);
        this.sectorLocked++;
        this.totalLocked++;
        this.lifetimeLocked++;
        this.stability = Math.min(100, this.stability + 4);

        const color = t.isPriority ? '#fbbf24' : '#38f2ff';
        const pos = polarToRect(t.r, t.thetaRad);
        this.spawnCaptureBurst(t.r, t.thetaRad, color);
        this.spawnFloatingText(pos.x, pos.y + 0.25, `+${gainedData} DATA`, color);
        this.audio.playLockChime(activeLocks);
      }

      this.targets = this.targets.filter((t) => !capturedIds.has(t.id));
      this.persistRecords();

      // Check Sector Clear
      if (this.sectorLocked >= this.sectorQuota) {
        this.advanceSector();
      } else {
        const desiredTargets = Math.min(3, 1 + Math.floor((this.sector + 1) / 2));
        while (this.targets.length < desiredTargets) {
          this.spawnReplacementTarget();
        }
      }
    }

    // Process decayed/lost targets
    if (lostIds.size > 0) {
      for (const t of this.targets) {
        if (!lostIds.has(t.id)) continue;
        this.stability = Math.max(0, this.stability - 12);
        const pos = polarToRect(t.r, t.thetaRad);
        this.spawnFloatingText(pos.x, pos.y + 0.2, 'SIGNAL FADED -12%', '#ff5c5c');
        this.audio.playSignalLost();
      }
      this.targets = this.targets.filter((t) => !lostIds.has(t.id));
      const desiredTargets = Math.min(3, 1 + Math.floor((this.sector + 1) / 2));
      while (this.targets.length < desiredTargets) {
        this.spawnReplacementTarget();
      }
    }

    // Update particles & floating texts
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.y += 0.48 * dt;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);

    // Check game over
    if (this.stability <= 0) {
      this.stability = 0;
      this.screen = 'gameover';
      this.persistRecords();
      this.audio.playSignalLost();
      this.onStateChanged?.();
    }
  }

  private advanceSector(): void {
    const clearBonusData = 25 + this.sector * 5;
    this.data += clearBonusData;
    this.score += 250 * this.sector;
    this.stability = Math.min(100, this.stability + 15);
    this.sector++;
    this.spawnSectorEntities(this.sector);
    this.sectorBannerText = `SECTOR ${this.sector} // ${this.sector % 2 === 0 ? 'MULTI-PETAL RECOMMENDED' : 'NEW SIGNAL ARRAY'}`;
    this.sectorBannerTimer = 3.0;
    this.spawnFloatingText(0, 0.3, `SECTOR CLEAR +${clearBonusData} DATA`, '#34f5a8');
    this.audio.playUpgradeFanfare(true);
    this.persistRecords();
    this.onStateChanged?.();
  }

  private didSweepCross(prevRad: number, nextRad: number, targetRad: number): boolean {
    if (nextRad >= prevRad) {
      return targetRad >= prevRad && targetRad < nextRad;
    }
    return targetRad >= prevRad || targetRad < nextRad;
  }

  getSnapshot(): GameSnapshot {
    const activeLocks = this.targets.filter((t) => t.locked).length;
    const overlappingSqualls = this.squalls.filter((s) => s.overlapping).length;
    const blockedSqualls = this.squalls.length - overlappingSqualls;
    return {
      screen: this.screen,
      score: Math.floor(this.score),
      highScore: Math.max(this.highScore, Math.floor(this.score)),
      lives: Math.max(0, Math.ceil(this.stability / 20)),
      stability: Math.round(this.stability),
      data: this.data,
      sector: this.sector,
      sectorLocked: this.sectorLocked,
      sectorQuota: this.sectorQuota,
      totalLocked: this.totalLocked,
      activeLocks,
      overlappingSqualls,
      blockedSqualls,
      sweepAngleRad: this.sweepAngleRad,
      curve: { ...this.curve },
      upgrades: { ...this.upgrades },
      player: {
        mode: this.curve.mode,
        a: this.curve.a,
        b: this.curve.b,
        n: this.curve.n,
        theta0Deg: this.curve.theta0Deg,
      },
    };
  }
}
