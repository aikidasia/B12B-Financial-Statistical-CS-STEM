import * as THREE from 'three';
import type {
  DesignParams,
  GameScreen,
  SimState,
  ThermalViewMode,
} from './types';
import { INSULATION_TIERS, PCM_COST, ROOF_TIERS } from './physics';

export interface HudCallbacks {
  onStart: () => void;
  onRestart: () => void;
  onContinueSandbox: () => void;
  onCycleThermal: () => void;
  onCycleSpeed: () => void;
  onToggleMute: () => void;
  onDesignChange: (partial: Partial<DesignParams>, isSlider: boolean) => void;
  onPurchaseRoof: (tierId: number) => void;
  onPurchaseInsulation: (tierId: number) => void;
  onTogglePcm: () => void;
}

export class BlueprintHud {
  private titleOverlay = document.getElementById('title-overlay')!;
  private btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private hudRoot = document.getElementById('hud')!;
  private summaryOverlay = document.getElementById('summary-overlay')!;
  private irReticle = document.getElementById('ir-reticle')!;
  private irLegend = document.getElementById('ir-legend')!;
  private alarmLayer = document.getElementById('alarm-layer')!;
  private controlPanel = document.getElementById('control-panel')!;

  private lblDay = document.getElementById('lbl-day')!;
  private valClock = document.getElementById('val-clock')!;
  private valOutdoor = document.getElementById('val-outdoor')!;
  private valIndoor = document.getElementById('val-indoor')!;
  private valKwh = document.getElementById('val-kwh')!;
  private valBudget = document.getElementById('val-budget')!;
  private valScore = document.getElementById('val-score')!;

  private btnThermal = document.getElementById('btn-thermal') as HTMLButtonElement;
  private btnSpeed = document.getElementById('btn-speed') as HTMLButtonElement;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private btnToggleDrawer = document.getElementById('btn-toggle-drawer') as HTMLButtonElement;
  private heatwaveBanner = document.getElementById('heatwave-banner')!;

  private valSolarWm2 = document.getElementById('val-solar-wm2')!;
  private valFlowRad = document.getElementById('val-flow-rad')!;
  private valFlowCond = document.getElementById('val-flow-cond')!;
  private valFlowConv = document.getElementById('val-flow-conv')!;
  private valFlowAc = document.getElementById('val-flow-ac')!;

  private rngDepth = document.getElementById('rng-overhang-depth') as HTMLInputElement;
  private valDepth = document.getElementById('val-overhang-depth')!;
  private rngAngle = document.getElementById('rng-overhang-angle') as HTMLInputElement;
  private valAngle = document.getElementById('val-overhang-angle')!;
  private rngLouvers = document.getElementById('rng-louvers') as HTMLInputElement;
  private valLouvers = document.getElementById('val-louvers')!;
  private rngOrient = document.getElementById('rng-orient') as HTMLInputElement;
  private valOrient = document.getElementById('val-orient')!;

  private valAlbedo = document.getElementById('val-albedo')!;
  private valRval = document.getElementById('val-rval')!;
  private valPcmCharge = document.getElementById('val-pcm-charge')!;
  private roofGrid = document.getElementById('roof-tier-grid')!;
  private insGrid = document.getElementById('ins-tier-grid')!;
  private btnPcm = document.getElementById('btn-pcm') as HTMLButtonElement;
  private lblPcmCost = document.getElementById('lbl-pcm-cost')!;

  private roofButtons: HTMLButtonElement[] = [];
  private insButtons: HTMLButtonElement[] = [];
  private alarmElements = new Map<string, HTMLDivElement>();
  private projVec = new THREE.Vector3();

  constructor(private cb: HudCallbacks) {
    this.buildTierButtons();
    this.bindEvents();
  }

  private buildTierButtons() {
    this.roofGrid.innerHTML = '';
    this.roofButtons = ROOF_TIERS.map((tier) => {
      const btn = document.createElement('button');
      btn.className = 'tier-btn';
      btn.innerHTML = `<span>${tier.name}</span><span class="tier-cost">${tier.cost === 0 ? 'OWNED' : '$' + tier.cost.toLocaleString()}</span>`;
      btn.title = tier.desc;
      btn.addEventListener('click', () => this.cb.onPurchaseRoof(tier.id));
      this.roofGrid.appendChild(btn);
      return btn;
    });

    this.insGrid.innerHTML = '';
    this.insButtons = INSULATION_TIERS.map((tier) => {
      const btn = document.createElement('button');
      btn.className = 'tier-btn';
      btn.innerHTML = `<span>${tier.name}</span><span class="tier-cost">${tier.cost === 0 ? 'OWNED' : '$' + tier.cost.toLocaleString()}</span>`;
      btn.title = tier.desc;
      btn.addEventListener('click', () => this.cb.onPurchaseInsulation(tier.id));
      this.insGrid.appendChild(btn);
      return btn;
    });
  }

  private bindEvents() {
    this.btnStart.addEventListener('click', () => {
      if (this.btnStart.dataset.gate === 'loading') return;
      this.cb.onStart();
    });

    document.getElementById('btn-sandbox')!.addEventListener('click', () => {
      this.cb.onContinueSandbox();
    });
    document.getElementById('btn-restart')!.addEventListener('click', () => {
      this.cb.onRestart();
    });

    this.btnThermal.addEventListener('click', () => this.cb.onCycleThermal());
    this.btnSpeed.addEventListener('click', () => this.cb.onCycleSpeed());
    this.btnMute.addEventListener('click', () => this.cb.onToggleMute());
    this.btnPcm.addEventListener('click', () => this.cb.onTogglePcm());

    this.btnToggleDrawer.addEventListener('click', () => {
      this.controlPanel.classList.toggle('collapsed');
      const open = !this.controlPanel.classList.contains('collapsed');
      this.btnToggleDrawer.classList.toggle('active', open);
    });

    this.rngDepth.addEventListener('input', () => {
      this.cb.onDesignChange({ overhangDepth: parseFloat(this.rngDepth.value) }, true);
    });
    this.rngAngle.addEventListener('input', () => {
      this.cb.onDesignChange({ overhangAngle: parseFloat(this.rngAngle.value) }, true);
    });
    this.rngLouvers.addEventListener('input', () => {
      this.cb.onDesignChange({ louverOpenness: parseFloat(this.rngLouvers.value) / 100 }, true);
    });
    this.rngOrient.addEventListener('input', () => {
      this.cb.onDesignChange({ houseOrientation: parseFloat(this.rngOrient.value) }, true);
    });
  }

  public setReady() {
    this.btnStart.dataset.gate = 'ready';
    this.btnStart.textContent = 'START SIMULATION';
  }

  public setScreen(screen: GameScreen) {
    this.titleOverlay.classList.toggle('hidden', screen !== 'title');
    this.hudRoot.classList.toggle('hidden', screen !== 'playing');
    this.summaryOverlay.classList.toggle('visible', screen === 'summary');
    if (screen === 'playing' && window.innerHeight <= 460) {
      this.controlPanel.classList.add('collapsed');
      this.btnToggleDrawer.classList.remove('active');
    }
    if (screen !== 'playing') {
      this.alarmLayer.innerHTML = '';
      this.alarmElements.clear();
    }
  }

  public setMuteState(muted: boolean) {
    this.btnMute.textContent = muted ? 'MUTED' : 'SFX ON';
    this.btnMute.classList.toggle('active', !muted);
  }

  public syncControls(
    design: DesignParams,
    ownedRoofMax: number,
    ownedInsMax: number,
    pcmOwned: boolean,
    budget: number
  ) {
    this.rngDepth.value = design.overhangDepth.toFixed(2);
    this.valDepth.textContent = `${design.overhangDepth.toFixed(2)} m`;

    this.rngAngle.value = String(Math.round(design.overhangAngle));
    this.valAngle.textContent = `${Math.round(design.overhangAngle)}°`;

    this.rngLouvers.value = String(Math.round(design.louverOpenness * 100));
    this.valLouvers.textContent = `${Math.round(design.louverOpenness * 100)}%`;

    this.rngOrient.value = String(Math.round(design.houseOrientation));
    this.valOrient.textContent = `${Math.round(design.houseOrientation)}°`;

    const roofCfg = ROOF_TIERS[design.roofTier] ?? ROOF_TIERS[0];
    this.valAlbedo.textContent = `ALB ${roofCfg.albedo.toFixed(2)}`;

    const insCfg = INSULATION_TIERS[design.insulationTier] ?? INSULATION_TIERS[0];
    this.valRval.textContent = `R-${insCfg.rValueWall}`;

    this.roofButtons.forEach((btn, idx) => {
      const tier = ROOF_TIERS[idx];
      const owned = idx <= ownedRoofMax;
      const active = design.roofTier === idx;
      btn.classList.toggle('owned', owned);
      btn.classList.toggle('active-tier', active);
      btn.disabled = !owned && budget < tier.cost;
      const costSpan = btn.querySelector('.tier-cost')!;
      costSpan.textContent = active ? 'ACTIVE' : owned ? 'OWNED' : `$${tier.cost.toLocaleString()}`;
    });

    this.insButtons.forEach((btn, idx) => {
      const tier = INSULATION_TIERS[idx];
      const owned = idx <= ownedInsMax;
      const active = design.insulationTier === idx;
      btn.classList.toggle('owned', owned);
      btn.classList.toggle('active-tier', active);
      btn.disabled = !owned && budget < tier.cost;
      const costSpan = btn.querySelector('.tier-cost')!;
      costSpan.textContent = active ? 'ACTIVE' : owned ? 'OWNED' : `$${tier.cost.toLocaleString()}`;
    });

    this.btnPcm.classList.toggle('active', design.pcmEnabled);
    this.btnPcm.disabled = !pcmOwned && budget < PCM_COST;
    this.lblPcmCost.textContent = pcmOwned
      ? design.pcmEnabled
        ? 'ACTIVE'
        : 'OFF'
      : `$${PCM_COST.toLocaleString()}`;
  }

  public updateTelemetry(
    state: SimState,
    design: DesignParams,
    thermalMode: ThermalViewMode
  ) {
    // Clock & Day
    this.lblDay.textContent = state.sandbox
      ? `DAY ${state.day} (SANDBOX)`
      : `DAY ${state.day} / ${state.maxDays}`;
    const hrs = Math.floor(state.timeOfDay) % 24;
    const mins = Math.floor((state.timeOfDay - Math.floor(state.timeOfDay)) * 60);
    this.valClock.textContent = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

    // Outdoor & Indoor Temps
    this.valOutdoor.textContent = `${state.outdoorTemp.toFixed(1)}°C`;
    this.valOutdoor.className = `metric-val ${
      state.outdoorTemp > 36 ? 'hot' : state.outdoorTemp > 29 ? 'warm' : 'cyan'
    }`;

    this.valIndoor.textContent = `${state.indoorTemp.toFixed(1)}°C`;
    this.valIndoor.className = `metric-val ${
      state.indoorTemp > 26.2 ? 'hot' : state.indoorTemp > 24.6 ? 'warm' : 'cool'
    }`;

    this.valKwh.textContent = `${state.totalKwh.toFixed(1)} kWh`;
    this.valBudget.textContent = `$${Math.round(state.budget).toLocaleString()}`;
    this.valScore.textContent = `${state.efficiencyScore}%`;

    // Thermal button & IR overlay chrome
    const modeLabel =
      thermalMode === 'arch' ? 'IR: ARCH' : thermalMode === 'hybrid' ? 'IR: HYBRID' : 'IR: THERMAL';
    this.btnThermal.textContent = modeLabel;
    this.btnThermal.classList.toggle('ir-active', thermalMode !== 'arch');
    this.irReticle.classList.toggle('active', thermalMode === 'ir');
    this.irLegend.classList.toggle('visible', thermalMode !== 'arch');

    // Speed button
    this.btnSpeed.textContent =
      state.simSpeed === 0 ? 'PAUSED' : state.simSpeed === 2 ? '2x' : '1x';
    this.btnSpeed.classList.toggle('active', state.simSpeed > 0);

    // Heatwave alert banner
    if (state.heatwave.active) {
      this.heatwaveBanner.className = 'active';
      this.heatwaveBanner.textContent = `HEATWAVE ACTIVE: ${state.heatwave.label} (+${state.heatwave.intensityC.toFixed(1)}°C) · ${state.heatwave.countdownHours.toFixed(1)}h LEFT`;
    } else if (state.heatwave.warning) {
      this.heatwaveBanner.className = 'warning';
      this.heatwaveBanner.textContent = `HEATWAVE WARNING: ${state.heatwave.label} IN ${state.heatwave.countdownHours.toFixed(1)}h`;
    } else {
      this.heatwaveBanner.className = '';
    }

    // Heat-Flow Telemetry
    this.valSolarWm2.textContent = `${Math.round(state.solarIrradiance)} W/m²`;
    const totalRad = state.flows.windowRadiationW + state.flows.roofRadiationW * 0.18;
    this.valFlowRad.textContent = `+${Math.round(totalRad)} W`;
    const condSign = state.flows.conductionW >= 0 ? '+' : '';
    this.valFlowCond.textContent = `${condSign}${Math.round(state.flows.conductionW)} W`;
    const convSign = state.flows.convectionW >= 0 ? '+' : '';
    this.valFlowConv.textContent = `${convSign}${Math.round(state.flows.convectionW)} W`;
    this.valFlowConv.style.color = state.flows.convectionW <= 0 ? '#38e8b0' : '#ff8c2e';
    this.valFlowAc.textContent = `-${Math.round(state.flows.acCoolingW)} W`;

    this.valPcmCharge.textContent = design.pcmEnabled
      ? `${Math.round((1 - state.pcmCharge) * 100)}% COOL CAP`
      : 'OFF';
  }

  public updateAlarmPins(
    state: SimState,
    camera: THREE.Camera,
    getWorldPoint: (localPos: [number, number, number], target: THREE.Vector3) => THREE.Vector3
  ) {
    const activeIds = new Set(state.alarms.map((a) => a.id));

    // Remove cleared alarms
    for (const [id, el] of this.alarmElements.entries()) {
      if (!activeIds.has(id as typeof state.alarms[number]['id'])) {
        el.remove();
        this.alarmElements.delete(id);
      }
    }

    const w = window.innerWidth;
    const h = window.innerHeight;

    for (const alarm of state.alarms) {
      let el = this.alarmElements.get(alarm.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'alarm-pin';
        el.innerHTML = `<span class="alarm-icon">!</span><div><div class="alarm-title"></div><span class="alarm-hint"></span></div>`;
        this.alarmLayer.appendChild(el);
        this.alarmElements.set(alarm.id, el);
      }

      el.classList.toggle('critical', alarm.severity === 'critical');
      el.querySelector('.alarm-title')!.textContent = alarm.label;
      el.querySelector('.alarm-hint')!.textContent = alarm.hint;

      getWorldPoint(alarm.localPos, this.projVec);
      this.projVec.project(camera);

      if (this.projVec.z > 1) {
        el.style.display = 'none';
      } else {
        const sx = (this.projVec.x * 0.5 + 0.5) * w;
        const sy = (-this.projVec.y * 0.5 + 0.5) * h;
        // Clamp within safe screen margins so alarm pins stay readable
        const clampedX = Math.max(90, Math.min(w - 90, sx));
        const clampedY = Math.max(88, Math.min(h - 36, sy));
        el.style.display = 'flex';
        el.style.left = `${clampedX}px`;
        el.style.top = `${clampedY}px`;
      }
    }
  }

  public showSummary(state: SimState) {
    const savedPct =
      state.baselineKwh > 0.1
        ? Math.max(0, Math.round((1 - state.totalKwh / state.baselineKwh) * 100))
        : 0;
    document.getElementById('sum-title')!.textContent =
      state.stars === 3
        ? 'NET-ZERO PASSIVE MASTER'
        : state.stars === 2
        ? 'PASSIVE HOUSE CERTIFIED'
        : 'THERMAL AUDIT COMPLETE';
    document.getElementById('sum-stars')!.textContent =
      '★'.repeat(state.stars) + '☆'.repeat(3 - state.stars);
    document.getElementById('sum-kwh')!.textContent = `${state.totalKwh.toFixed(1)} kWh`;
    document.getElementById('sum-saved')!.textContent = `${savedPct}%`;
    document.getElementById('sum-peak')!.textContent = `${state.peakIndoorTemp.toFixed(1)}°C`;
    document.getElementById('sum-score')!.textContent = `${state.efficiencyScore}%`;
    this.setScreen('summary');
  }
}
