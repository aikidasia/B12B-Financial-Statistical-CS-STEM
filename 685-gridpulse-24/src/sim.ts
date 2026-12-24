import { EventEmitter } from 'eventemitter3';
import type {
  CityFeederMode,
  CloudEvent,
  SimSnapshot,
  StorageMode,
  SwitchState,
  UpgradeState,
} from './types';

export interface SimEvents {
  stormStart: [label: string];
  warningPulse: [node: string];
  upgradeBought: [name: string];
  switchChanged: [name: string, active: boolean];
  storageModeChanged: [mode: StorageMode];
  victory: [snap: SimSnapshot];
  gameover: [snap: SimSnapshot];
}

export const HOURS_PER_REAL_SEC = 0.2; // 24h cycle = 120s at 1x, 60s at 2x
export const BACKUP_OUTPUT_KW = 220;
export const HUB_RATED_KW = 540;

export class GridSimulation extends EventEmitter<SimEvents> {
  private snap: SimSnapshot;
  private activeStormIndex = -1;
  private warnCooldown = 0;
  private aiCooldown = 0;

  constructor() {
    super();
    this.snap = this.createInitialState(1, 'title');
  }

  private buildCloudEvents(day: number): CloudEvent[] {
    if (day === 1) {
      return [
        { startHour: 11.2, endHour: 13.0, severity: 0.68, label: 'STORM FRONT: SOLAR DROP -68%' },
        { startHour: 14.8, endHour: 16.0, severity: 0.56, label: 'CLOUD SQUALL: SOLAR DROP -56%' },
      ];
    }
    if (day === 2) {
      return [
        { startHour: 10.3, endHour: 12.1, severity: 0.72, label: 'HEAVY STORM: SOLAR DROP -72%' },
        { startHour: 13.6, endHour: 15.5, severity: 0.76, label: 'SUPERCELL: SOLAR DROP -76%' },
      ];
    }
    return [
      { startHour: 9.8, endHour: 11.4, severity: 0.72, label: 'SQUALL LINE: SOLAR DROP -72%' },
      { startHour: 12.6, endHour: 14.5, severity: 0.80, label: 'SEVERE STORM: SOLAR DROP -80%' },
      { startHour: 15.5, endHour: 16.8, severity: 0.65, label: 'AFTERSHOCK CLOUD: SOLAR -65%' },
    ];
  }

  private createInitialState(day: number, screen: SimSnapshot['screen']): SimSnapshot {
    const cloudEvents = this.buildCloudEvents(day);
    const snap: SimSnapshot = {
      screen,
      day,
      hour: 0,
      elapsedHours: 0,
      speed: 1,
      score: 0,
      gridPoints: day > 1 ? 40 : 0,

      solarPotentialKw: 0,
      solarActiveKw: 0,
      windPotentialKw: 185,
      windActiveKw: 185,
      backupKw: 0,
      storageFlowKw: 0,
      totalSupplyKw: 185,
      hospitalDemandKw: 105,
      hospitalSuppliedKw: 105,
      cityDemandKw: 80,
      citySuppliedKw: 80,
      totalDemandKw: 185,
      netBalanceKw: 0,
      curtailedKw: 0,
      hubThroughputKw: 185,

      storedKwh: 260,
      storageCapacityKwh: 600,
      storageEfficiency: 0.88,
      maxChargeKw: 260,
      maxDischargeKw: 280,
      curtailedKwh: 0,
      backupUsedKwh: 0,
      renewableDeliveredKwh: 0,
      totalDeliveredKwh: 0,

      hospitalStability: 100,
      cityStability: 100,
      gridStability: 100,
      renewableEfficiencyPct: 100,

      cloudFactor: 0,
      activeEventText: null,
      activeEventType: null,
      cloudEvents,

      switches: {
        solarToGrid: true,
        windToGrid: true,
        backupToGrid: false,
        storageMode: 'charge',
        cityFeeder: 'full',
        emergencyTie: false,
      },
      upgrades: {
        aiUnlocked: false,
        aiEnabled: false,
        inverterUnlocked: false,
        capBankUnlocked: false,
      },
      strains: {
        solar: false,
        wind: false,
        backup: false,
        storage: false,
        hub: false,
        hospital: false,
        city: false,
      },
      flows: {
        solarToHub: 0,
        windToHub: 185,
        backupToHub: 0,
        hubToStorage: 0,
        hubToHospital: 105,
        hubToCity: 80,
        storageToHospital: 0,
      },
    };
    this.recomputeInstantaneous(snap, 0);
    return snap;
  }

  getSnapshot(): SimSnapshot {
    return this.snap;
  }

  startDay(day = 1): void {
    this.activeStormIndex = -1;
    this.warnCooldown = 0;
    this.aiCooldown = 0;
    this.snap = this.createInitialState(day, 'playing');
  }

  setSpeed(speed: 0 | 1 | 2): void {
    if (this.snap.screen !== 'playing') return;
    this.snap.speed = speed;
  }

  toggleSwitch(name: keyof SwitchState): void {
    if (this.snap.screen !== 'playing') return;
    const sw = this.snap.switches;
    if (name === 'storageMode') {
      const order: StorageMode[] = ['charge', 'hold', 'discharge'];
      const next = order[(order.indexOf(sw.storageMode) + 1) % order.length];
      sw.storageMode = next;
      this.emit('storageModeChanged', next);
    } else if (name === 'cityFeeder') {
      const order: CityFeederMode[] = ['full', 'eco', 'off'];
      const next = order[(order.indexOf(sw.cityFeeder) + 1) % order.length];
      sw.cityFeeder = next;
      this.emit('switchChanged', name, next !== 'off');
    } else {
      sw[name] = !sw[name];
      this.emit('switchChanged', name, sw[name]);
    }
    this.recomputeInstantaneous(this.snap, 0);
  }

  setStorageMode(mode: StorageMode): void {
    if (this.snap.screen !== 'playing') return;
    if (this.snap.switches.storageMode === mode) return;
    this.snap.switches.storageMode = mode;
    this.emit('storageModeChanged', mode);
    this.recomputeInstantaneous(this.snap, 0);
  }

  buyOrToggleUpgrade(kind: 'ai' | 'inverter' | 'capbank'): boolean {
    if (this.snap.screen !== 'playing') return false;
    const up = this.snap.upgrades;
    if (kind === 'ai') {
      if (up.aiUnlocked) {
        up.aiEnabled = !up.aiEnabled;
        this.emit('switchChanged', 'ai', up.aiEnabled);
        return true;
      }
      if (this.snap.gridPoints < 100) return false;
      this.snap.gridPoints -= 100;
      up.aiUnlocked = true;
      up.aiEnabled = true;
      this.emit('upgradeBought', 'Grid AI Assist');
      return true;
    }
    if (kind === 'inverter') {
      if (up.inverterUnlocked || this.snap.gridPoints < 80) return false;
      this.snap.gridPoints -= 80;
      up.inverterUnlocked = true;
      this.snap.storageEfficiency = 0.95;
      this.snap.maxDischargeKw = 340;
      this.snap.maxChargeKw = 310;
      this.emit('upgradeBought', 'High-Efficiency Inverter');
      return true;
    }
    if (kind === 'capbank') {
      if (up.capBankUnlocked || this.snap.gridPoints < 75) return false;
      this.snap.gridPoints -= 75;
      up.capBankUnlocked = true;
      this.snap.storageCapacityKwh = 850;
      this.emit('upgradeBought', 'Capacitor Bank');
      return true;
    }
    return false;
  }

  /** Supply/demand curves at any hour 0..24 (used both by sim and live 24h chart) */
  sampleCurves(hour: number, day = this.snap.day): {
    solarKw: number;
    windKw: number;
    hospitalKw: number;
    cityKw: number;
    cloudFactor: number;
  } {
    const h = ((hour % 24) + 24) % 24;
    const dayScale = 1 + (day - 1) * 0.08;

    // Cloud cover factor from active storm events (smooth ramp in/out over 0.25h)
    let cloudFactor = 0;
    const events = this.buildCloudEvents(day);
    for (const ev of events) {
      if (h >= ev.startHour && h <= ev.endHour) {
        const rampIn = Math.min(1, (h - ev.startHour) / 0.22);
        const rampOut = Math.min(1, (ev.endHour - h) / 0.22);
        cloudFactor = Math.max(cloudFactor, ev.severity * Math.min(rampIn, rampOut));
      }
    }

    // Solar: 05:30 to 19:30, peaks strongly at 12:30 (~435 kW)
    let solarRaw = 0;
    if (h > 5.5 && h < 19.5) {
      const phase = ((h - 5.5) / 14.0) * Math.PI;
      solarRaw = Math.pow(Math.sin(phase), 1.45) * 440;
    }
    const solarKw = Math.max(0, solarRaw * (1 - cloudFactor));

    // Wind: stronger evening/night (17:00-05:00), calmer midday, with realistic gusts
    const nightWave = 0.5 + 0.5 * Math.cos(((h - 23.0) / 24) * Math.PI * 2);
    const gust = 22 * Math.sin(h * 1.9 + day * 1.3) + 12 * Math.cos(h * 3.7);
    const windKw = Math.max(55, 85 + nightWave * 145 + gust);

    // Hospital: steady critical load 100..138 kW
    const hospitalKw =
      (104 + 14 * Math.sin(((h - 8) / 24) * Math.PI * 2) + 12 * Math.exp(-Math.pow((h - 19.5) / 3.5, 2))) *
      dayScale;

    // City District: low overnight (~85 kW), morning bump (~155 kW), strong evening peak (~305 kW at 19:30)
    const morningBump = 72 * Math.exp(-Math.pow((h - 8.5) / 2.1, 2));
    const middayBase = 60 * Math.exp(-Math.pow((h - 13.5) / 3.2, 2));
    const eveningPeak = 225 * Math.exp(-Math.pow((h - 19.8) / 2.6, 2));
    const cityKw = (82 + morningBump + middayBase + eveningPeak) * dayScale;

    return { solarKw, windKw, hospitalKw, cityKw, cloudFactor };
  }

  /** Advance simulation by real seconds (respects speed when live; forceStep ignores pause for window.game.sim) */
  step(realSeconds: number, forceStep = false): void {
    const s = this.snap;
    if (s.screen !== 'playing') return;
    if (!forceStep && s.speed === 0) return;

    const speedMult = forceStep ? Math.max(1, s.speed) : s.speed;
    const clampedDt = Math.min(0.25, Math.max(0, realSeconds));
    const dtHours = clampedDt * HOURS_PER_REAL_SEC * speedMult;

    s.elapsedHours = Math.min(24, s.elapsedHours + dtHours);
    s.hour = s.elapsedHours % 24;

    if (this.warnCooldown > 0) this.warnCooldown = Math.max(0, this.warnCooldown - clampedDt);
    if (this.aiCooldown > 0) this.aiCooldown = Math.max(0, this.aiCooldown - clampedDt);

    this.recomputeInstantaneous(s, dtHours);

    // Grid AI Assist automation (runs every 0.35s when enabled)
    if (s.upgrades.aiUnlocked && s.upgrades.aiEnabled && this.aiCooldown <= 0) {
      this.runGridAi(s);
      this.aiCooldown = 0.35;
    }

    // Check storm event notifications
    let currentStormIdx = -1;
    for (let i = 0; i < s.cloudEvents.length; i++) {
      const ev = s.cloudEvents[i];
      if (s.hour >= ev.startHour && s.hour <= ev.endHour) {
        currentStormIdx = i;
        break;
      }
    }
    if (currentStormIdx !== -1 && currentStormIdx !== this.activeStormIndex) {
      this.activeStormIndex = currentStormIdx;
      this.emit('stormStart', s.cloudEvents[currentStormIdx].label);
    } else if (currentStormIdx === -1) {
      this.activeStormIndex = -1;
    }

    // Update active banner
    if (s.strains.hospital) {
      s.activeEventText = 'CRITICAL: HOSPITAL UNDERPOWERED — DISCHARGE STORAGE OR BACKUP!';
      s.activeEventType = 'danger';
    } else if (currentStormIdx !== -1) {
      s.activeEventText = s.cloudEvents[currentStormIdx].label;
      s.activeEventType = 'storm';
    } else if (s.curtailedKw > 75) {
      s.activeEventText = 'SURPLUS CURTAILMENT — SWITCH STORAGE TO CHARGE!';
      s.activeEventType = 'info';
    } else if (s.strains.hub) {
      s.activeEventText = 'SUBSTATION HUB NEARING THERMAL LIMIT!';
      s.activeEventType = 'storm';
    } else {
      s.activeEventText = null;
      s.activeEventType = null;
    }

    // Warning chime cooldown
    if ((s.strains.hospital || s.strains.hub) && this.warnCooldown <= 0) {
      this.emit('warningPulse', s.strains.hospital ? 'hospital' : 'hub');
      this.warnCooldown = 2.6;
    }

    // Stability & Grid Points integration
    const realStep = clampedDt * speedMult;
    if (s.strains.hospital) {
      const deficitRatio = Math.max(0.15, 1 - s.hospitalSuppliedKw / Math.max(1, s.hospitalDemandKw));
      s.hospitalStability = Math.max(0, s.hospitalStability - (12 + deficitRatio * 18) * realStep);
    } else {
      s.hospitalStability = Math.min(100, s.hospitalStability + 4.5 * realStep);
    }

    if (s.strains.city) {
      s.cityStability = Math.max(0, s.cityStability - 5.5 * realStep);
    } else {
      s.cityStability = Math.min(100, s.cityStability + 3.0 * realStep);
    }

    s.gridStability = Math.round(s.hospitalStability * 0.7 + s.cityStability * 0.3);

    // Earn Grid Points & Score for clean, balanced dispatch
    if (!s.strains.hospital) {
      let gpRate = 2.2;
      if (!s.strains.city) gpRate += 1.4;
      if (s.curtailedKw < 20) gpRate += 1.2;
      if (!s.switches.backupToGrid) gpRate += 0.9;
      s.gridPoints += gpRate * realStep;
      s.score += Math.round(gpRate * 12 * realStep);
    }

    // Renewable Efficiency %
    const totalEnergyAccounted = s.totalDeliveredKwh + s.curtailedKwh;
    if (totalEnergyAccounted > 1) {
      const cleanRatio = s.renewableDeliveredKwh / totalEnergyAccounted;
      s.renewableEfficiencyPct = Math.round(Math.max(0, Math.min(100, cleanRatio * 100)));
    } else {
      s.renewableEfficiencyPct = 100;
    }

    // Check loss / win
    if (s.hospitalStability <= 0) {
      s.screen = 'gameover';
      this.emit('gameover', s);
      return;
    }
    if (s.elapsedHours >= 24) {
      s.screen = 'victory';
      // Bonus score for high efficiency and stability
      s.score += Math.round(s.gridStability * 15 + s.renewableEfficiencyPct * 20);
      this.emit('victory', s);
    }
  }

  private runGridAi(s: SimSnapshot): void {
    const sw = s.switches;
    const rawSupply =
      (sw.solarToGrid ? s.solarPotentialKw : 0) +
      (sw.windToGrid ? s.windPotentialKw : 0);
    const totalReq = s.hospitalDemandKw + (sw.cityFeeder === 'full' ? s.cityDemandKw : sw.cityFeeder === 'eco' ? s.cityDemandKw * 0.5 : 0);
    const gap = totalReq - rawSupply;

    if (gap > 10) {
      if (s.storedKwh > 18) {
        if (sw.storageMode !== 'discharge') sw.storageMode = 'discharge';
        if (sw.backupToGrid && s.maxDischargeKw >= gap + 20) {
          sw.backupToGrid = false;
        }
      } else if (!sw.backupToGrid) {
        sw.backupToGrid = true;
      }
      if (gap > s.maxDischargeKw + 40 && !sw.backupToGrid) {
        sw.backupToGrid = true;
      }
    } else {
      // Surplus renewables
      if (sw.backupToGrid) sw.backupToGrid = false;
      if (-gap > 15 && s.storedKwh < s.storageCapacityKwh - 4) {
        if (sw.storageMode !== 'charge') sw.storageMode = 'charge';
      } else if (sw.storageMode === 'discharge') {
        sw.storageMode = 'hold';
      }
    }
  }

  private recomputeInstantaneous(s: SimSnapshot, dtHours: number): void {
    const c = this.sampleCurves(s.hour, s.day);
    s.cloudFactor = c.cloudFactor;
    s.solarPotentialKw = c.solarKw;
    s.windPotentialKw = c.windKw;
    s.hospitalDemandKw = c.hospitalKw;
    s.cityDemandKw = c.cityKw;

    const sw = s.switches;
    s.solarActiveKw = sw.solarToGrid ? c.solarKw : 0;
    s.windActiveKw = sw.windToGrid ? c.windKw : 0;
    s.backupKw = sw.backupToGrid ? BACKUP_OUTPUT_KW : 0;

    const effectiveCityDemand =
      sw.cityFeeder === 'full' ? c.cityKw : sw.cityFeeder === 'eco' ? c.cityKw * 0.5 : 0;

    // Direct Emergency Tie (Storage -> Hospital bypass)
    let tieKw = 0;
    if (sw.emergencyTie && s.storedKwh > 0.5) {
      const maxTieFromEnergy = dtHours > 0 ? s.storedKwh / dtHours : s.maxDischargeKw;
      tieKw = Math.min(c.hospitalKw, s.maxDischargeKw, maxTieFromEnergy);
    }

    const busHospitalReq = Math.max(0, c.hospitalKw - tieKw);
    const busTotalDemand = busHospitalReq + effectiveCityDemand;
    const busGenSupply = s.solarActiveKw + s.windActiveKw + s.backupKw;

    let busStorageDischargeKw = 0;
    let busStorageChargeKw = 0;

    const remainingDischargeCap = Math.max(0, s.maxDischargeKw - tieKw);
    const availableStoredKw = dtHours > 0 ? Math.max(0, s.storedKwh / dtHours - tieKw) : remainingDischargeCap;

    if (sw.storageMode === 'discharge' && s.storedKwh > 0.5 && busGenSupply < busTotalDemand) {
      const deficit = busTotalDemand - busGenSupply;
      busStorageDischargeKw = Math.min(deficit, remainingDischargeCap, availableStoredKw);
    } else if (sw.storageMode === 'charge' && s.storedKwh < s.storageCapacityKwh - 0.1 && busGenSupply > busTotalDemand) {
      const surplus = busGenSupply - busTotalDemand;
      const roomKw = dtHours > 0 ? (s.storageCapacityKwh - s.storedKwh) / (dtHours * s.storageEfficiency) : s.maxChargeKw;
      busStorageChargeKw = Math.min(surplus, s.maxChargeKw, roomKw);
    }

    const totalBusAvailable = busGenSupply + busStorageDischargeKw;

    // Priority 1: Hospital, Priority 2: City District
    const busHospitalSupplied = Math.min(busHospitalReq, totalBusAvailable);
    const afterHospital = Math.max(0, totalBusAvailable - busHospitalSupplied);
    const busCitySupplied = Math.min(effectiveCityDemand, afterHospital);
    const surplusAfterLoads = Math.max(0, afterHospital - busCitySupplied);

    const actualChargeKw = Math.min(busStorageChargeKw, surplusAfterLoads);
    const curtailedKw = Math.max(0, surplusAfterLoads - actualChargeKw);

    // Integrate kWh if dtHours > 0
    if (dtHours > 0) {
      const totalDischargeKw = tieKw + busStorageDischargeKw;
      if (totalDischargeKw > 0) {
        s.storedKwh = Math.max(0, s.storedKwh - totalDischargeKw * dtHours);
      }
      if (actualChargeKw > 0) {
        s.storedKwh = Math.min(
          s.storageCapacityKwh,
          s.storedKwh + actualChargeKw * dtHours * s.storageEfficiency,
        );
      }

      const deliveredKw = tieKw + busHospitalSupplied + busCitySupplied;
      s.totalDeliveredKwh += deliveredKw * dtHours;
      s.curtailedKwh += curtailedKw * dtHours;
      s.backupUsedKwh += s.backupKw * dtHours;

      // Renewable portion of delivered energy
      const renewableDeliveredKw = Math.max(0, deliveredKw - s.backupKw);
      s.renewableDeliveredKwh += renewableDeliveredKw * dtHours;
    }

    s.hospitalSuppliedKw = tieKw + busHospitalSupplied;
    s.citySuppliedKw = busCitySupplied;
    s.totalDemandKw = c.hospitalKw + c.cityKw;
    s.storageFlowKw = tieKw + busStorageDischargeKw - actualChargeKw;
    s.totalSupplyKw = busGenSupply + tieKw + busStorageDischargeKw;
    s.netBalanceKw = s.totalSupplyKw - (c.hospitalKw + effectiveCityDemand + actualChargeKw);
    s.curtailedKw = curtailedKw;
    s.hubThroughputKw = busGenSupply + busStorageDischargeKw;

    s.flows = {
      solarToHub: s.solarActiveKw,
      windToHub: s.windActiveKw,
      backupToHub: s.backupKw,
      hubToStorage: actualChargeKw > 0 ? actualChargeKw : -busStorageDischargeKw,
      hubToHospital: busHospitalSupplied,
      hubToCity: busCitySupplied,
      storageToHospital: tieKw,
    };

    s.strains = {
      solar: c.cloudFactor > 0.35,
      wind: false,
      backup: sw.backupToGrid,
      storage: s.storedKwh < 45 && (sw.storageMode === 'discharge' || sw.emergencyTie),
      hub: s.hubThroughputKw > HUB_RATED_KW || curtailedKw > 75,
      hospital: s.hospitalSuppliedKw < c.hospitalKw * 0.95,
      city: s.citySuppliedKw < c.cityKw * 0.85,
    };
  }
}
