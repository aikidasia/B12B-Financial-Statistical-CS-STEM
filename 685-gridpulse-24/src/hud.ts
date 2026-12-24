import type { GridAudio } from './audio';
import type { GridSimulation } from './sim';
import type { SimSnapshot } from './types';

function formatClock(hour: number): string {
  const totalMins = Math.floor(((hour % 24) + 24) % 24 * 60);
  const hh = Math.floor(totalMins / 60);
  const mm = totalMins % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export class HudController {
  private readonly hudLayer = document.getElementById('hud-layer')!;
  private readonly titleOverlay = document.getElementById('title-overlay')!;
  private readonly summaryOverlay = document.getElementById('summary-overlay')!;

  private readonly elDay = document.getElementById('hud-day')!;
  private readonly elClock = document.getElementById('hud-clock')!;
  private readonly btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
  private readonly btn1x = document.getElementById('btn-1x') as HTMLButtonElement;
  private readonly btn2x = document.getElementById('btn-2x') as HTMLButtonElement;
  private readonly btnMute = document.getElementById('btn-mute') as HTMLButtonElement;

  private readonly kpiSupply = document.getElementById('kpi-supply')!;
  private readonly kpiDemand = document.getElementById('kpi-demand')!;
  private readonly kpiNet = document.getElementById('kpi-net')!;
  private readonly kpiCurtailed = document.getElementById('kpi-curtailed')!;
  private readonly alertBanner = document.getElementById('alert-banner')!;

  private readonly hudHospPct = document.getElementById('hud-hosp-pct')!;
  private readonly barHospital = document.getElementById('bar-hospital')!;
  private readonly hudStorageKwh = document.getElementById('hud-storage-kwh')!;
  private readonly barStorage = document.getElementById('bar-storage')!;
  private readonly hudGp = document.getElementById('hud-gp')!;
  private readonly hudHint = document.getElementById('hud-hint')!;

  private readonly btnAi = document.getElementById('btn-ai-assist') as HTMLButtonElement;
  private readonly btnInverter = document.getElementById('btn-inverter') as HTMLButtonElement;
  private readonly btnCapBank = document.getElementById('btn-capbank') as HTMLButtonElement;

  private readonly btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private readonly btnNextDay = document.getElementById('btn-next-day') as HTMLButtonElement;
  private readonly btnReplay = document.getElementById('btn-replay') as HTMLButtonElement;

  private readonly sumEyebrow = document.getElementById('sum-eyebrow')!;
  private readonly sumTitle = document.getElementById('sum-title')!;
  private readonly sumGrade = document.getElementById('sum-grade')!;
  private readonly sumStability = document.getElementById('sum-stability')!;
  private readonly sumEfficiency = document.getElementById('sum-efficiency')!;
  private readonly sumCurtailed = document.getElementById('sum-curtailed')!;
  private readonly sumBackup = document.getElementById('sum-backup')!;

  private readonly curveCanvas = document.getElementById('curve-canvas') as HTMLCanvasElement;
  private readonly curveCtx = this.curveCanvas.getContext('2d');

  private lastScreen: SimSnapshot['screen'] | null = null;
  private lastCurveDay = -1;
  private cachedCurvePoints: {
    solar: number[];
    wind: number[];
    load: number[];
  } | null = null;

  constructor(
    private readonly sim: GridSimulation,
    private readonly audio: GridAudio,
    private readonly onStartDay: (day: number) => void,
  ) {
    this.bindControls();
    this.updateMuteLabel();
    if (window.matchMedia('(pointer: coarse)').matches) {
      this.hudHint.textContent = 'Tap pipe switches or storage to route kW & store kWh';
    }
  }

  private bindControls(): void {
    this.btnStart.addEventListener('click', () => {
      this.audio.unlockAndPlayBgm();
      this.audio.play('switch_on');
      this.onStartDay(1);
    });

    this.btnNextDay.addEventListener('click', () => {
      this.audio.unlockAndPlayBgm();
      this.audio.play('switch_on');
      const nextDay = this.sim.getSnapshot().day + 1;
      this.onStartDay(nextDay);
    });

    this.btnReplay.addEventListener('click', () => {
      this.audio.unlockAndPlayBgm();
      this.audio.play('switch_on');
      this.onStartDay(this.sim.getSnapshot().day);
    });

    this.btnPause.addEventListener('click', () => {
      this.audio.unlockAndPlayBgm();
      this.sim.setSpeed(0);
      this.audio.play('switch_off');
    });
    this.btn1x.addEventListener('click', () => {
      this.audio.unlockAndPlayBgm();
      this.sim.setSpeed(1);
      this.audio.play('switch_on');
    });
    this.btn2x.addEventListener('click', () => {
      this.audio.unlockAndPlayBgm();
      this.sim.setSpeed(2);
      this.audio.play('switch_on');
    });

    this.btnMute.addEventListener('click', () => {
      this.audio.unlockAndPlayBgm();
      this.audio.toggleMute();
      this.updateMuteLabel();
    });

    this.btnAi.addEventListener('click', () => {
      this.audio.unlockAndPlayBgm();
      this.sim.buyOrToggleUpgrade('ai');
    });
    this.btnInverter.addEventListener('click', () => {
      this.audio.unlockAndPlayBgm();
      this.sim.buyOrToggleUpgrade('inverter');
    });
    this.btnCapBank.addEventListener('click', () => {
      this.audio.unlockAndPlayBgm();
      this.sim.buyOrToggleUpgrade('capbank');
    });
  }

  private updateMuteLabel(): void {
    const muted = this.audio.isMuted();
    this.btnMute.textContent = muted ? 'MUTED' : 'AUDIO';
    this.btnMute.classList.toggle('active', !muted);
  }

  private rebuildCurveCache(day: number): void {
    this.lastCurveDay = day;
    const steps = 72;
    const solar: number[] = [];
    const wind: number[] = [];
    const load: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const h = (i / steps) * 24;
      const sample = this.sim.sampleCurves(h, day);
      solar.push(sample.solarKw);
      wind.push(sample.windKw);
      load.push(sample.hospitalKw + sample.cityKw);
    }
    this.cachedCurvePoints = { solar, wind, load };
  }

  private drawCurve(snap: SimSnapshot): void {
    const ctx = this.curveCtx;
    if (!ctx) return;
    if (this.lastCurveDay !== snap.day || !this.cachedCurvePoints) {
      this.rebuildCurveCache(snap.day);
    }
    const pts = this.cachedCurvePoints!;
    const w = this.curveCanvas.width;
    const h = this.curveCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle time grid (6h intervals)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let q = 1; q < 4; q++) {
      const x = (q / 4) * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Cloud event shaded bands
    for (const ev of snap.cloudEvents) {
      const x0 = (ev.startHour / 24) * w;
      const x1 = (ev.endHour / 24) * w;
      ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      ctx.fillRect(x0, 0, Math.max(4, x1 - x0), h);
    }

    const maxKw = 520;
    const drawLine = (arr: number[], color: string, width: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = 0; i < arr.length; i++) {
        const x = (i / (arr.length - 1)) * w;
        const y = h - 3 - Math.min(1, arr[i] / maxKw) * (h - 6);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    drawLine(pts.solar, '#fbbf24', 1.8);
    drawLine(pts.wind, '#22d3ee', 1.6);
    drawLine(pts.load, '#f43f5e', 2.0);

    // Playhead
    const px = (snap.elapsedHours / 24) * w;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
  }

  update(snap: SimSnapshot): void {
    // Screen transitions
    if (snap.screen !== this.lastScreen) {
      this.lastScreen = snap.screen;
      this.titleOverlay.classList.toggle('hud-hidden', snap.screen !== 'title');
      this.hudLayer.classList.toggle('hud-hidden', snap.screen !== 'playing');
      this.summaryOverlay.classList.toggle(
        'hud-hidden',
        snap.screen !== 'victory' && snap.screen !== 'gameover',
      );
      if (snap.screen === 'victory' || snap.screen === 'gameover') {
        this.populateSummary(snap);
      }
    }

    if (snap.screen !== 'playing') return;

    this.elDay.textContent = `DAY ${snap.day}`;
    this.elClock.textContent = formatClock(snap.hour);

    this.btnPause.classList.toggle('active', snap.speed === 0);
    this.btn1x.classList.toggle('active', snap.speed === 1);
    this.btn2x.classList.toggle('active', snap.speed === 2);

    this.kpiSupply.textContent = `${Math.round(snap.totalSupplyKw)} kW`;
    this.kpiDemand.textContent = `${Math.round(snap.totalDemandKw)} kW`;
    const netRounded = Math.round(snap.netBalanceKw);
    this.kpiNet.textContent = `${netRounded >= 0 ? '+' : ''}${netRounded} kW`;
    this.kpiNet.className = `kpi-val ${netRounded < -12 ? 'demand' : netRounded > 40 ? 'solar' : 'storage'}`;
    this.kpiCurtailed.textContent = `${Math.round(snap.curtailedKwh)} kWh`;

    // Alert banner
    if (snap.activeEventText) {
      this.alertBanner.textContent = snap.activeEventText;
      this.alertBanner.className = `visible ${snap.activeEventType === 'storm' ? 'storm' : snap.activeEventType === 'info' ? 'info' : ''}`;
    } else {
      this.alertBanner.className = '';
    }

    // Bottom meters
    const hospPct = Math.round(snap.hospitalStability);
    this.hudHospPct.textContent = `${hospPct}%`;
    this.barHospital.style.width = `${hospPct}%`;

    const storPct = Math.round((snap.storedKwh / snap.storageCapacityKwh) * 100);
    this.hudStorageKwh.textContent = `${Math.round(snap.storedKwh)} / ${snap.storageCapacityKwh}`;
    this.barStorage.style.width = `${Math.min(100, storPct)}%`;

    // Upgrades & Grid Points
    const gp = Math.floor(snap.gridPoints);
    this.hudGp.textContent = `${gp} GP`;

    if (snap.upgrades.aiUnlocked) {
      this.btnAi.textContent = snap.upgrades.aiEnabled ? 'Grid AI: ON' : 'Grid AI: OFF';
      this.btnAi.disabled = false;
      this.btnAi.classList.toggle('emerald-active', snap.upgrades.aiEnabled);
    } else {
      this.btnAi.textContent = 'Grid AI (100 GP)';
      this.btnAi.disabled = gp < 100;
      this.btnAi.classList.remove('emerald-active');
    }

    if (snap.upgrades.inverterUnlocked) {
      this.btnInverter.textContent = 'Inverter 95%';
      this.btnInverter.disabled = true;
      this.btnInverter.classList.add('emerald-active');
    } else {
      this.btnInverter.textContent = 'Inverter 95% (80 GP)';
      this.btnInverter.disabled = gp < 80;
      this.btnInverter.classList.remove('emerald-active');
    }

    if (snap.upgrades.capBankUnlocked) {
      this.btnCapBank.textContent = '850 kWh Bank';
      this.btnCapBank.disabled = true;
      this.btnCapBank.classList.add('emerald-active');
    } else {
      this.btnCapBank.textContent = '+250 kWh (75 GP)';
      this.btnCapBank.disabled = gp < 75;
      this.btnCapBank.classList.remove('emerald-active');
    }

    this.drawCurve(snap);
  }

  private populateSummary(snap: SimSnapshot): void {
    const won = snap.screen === 'victory';
    this.sumEyebrow.textContent = won
      ? `DAY ${snap.day} — 24-HOUR CYCLE COMPLETE`
      : `DAY ${snap.day} — CRITICAL FAILURE AT ${formatClock(snap.hour)}`;
    this.sumTitle.textContent = won ? 'GRID STABILIZED' : 'HOSPITAL BLACKOUT';

    let grade = 'F';
    if (won) {
      const composite = snap.gridStability * 0.55 + snap.renewableEfficiencyPct * 0.45;
      if (composite >= 93) grade = 'S';
      else if (composite >= 84) grade = 'A';
      else if (composite >= 72) grade = 'B';
      else grade = 'C';
    }
    this.sumGrade.textContent = grade;
    this.sumGrade.classList.toggle('fail', !won);

    this.sumStability.textContent = `${snap.gridStability}%`;
    this.sumEfficiency.textContent = `${snap.renewableEfficiencyPct}%`;
    this.sumCurtailed.textContent = `${Math.round(snap.curtailedKwh)} kWh`;
    this.sumBackup.textContent = `${Math.round(snap.backupUsedKwh)} kWh`;

    this.btnNextDay.style.display = won ? 'inline-flex' : 'none';
  }
}
