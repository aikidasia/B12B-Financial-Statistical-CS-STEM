import EventEmitter from 'eventemitter3';
import { BullwhipChart } from './chart';
import { TOTAL_WEEKS } from './sim';
import type { SupplyChainSim } from './sim';
import type { RationingMode, RunResult, SavedRecords, TierId } from './types';

export interface UIEvents {
  start: () => void;
  togglePlay: () => void;
  step: () => void;
  toggleSpeed: () => void;
  reset: () => void;
  toggleMute: () => void;
  togglePos: () => void;
  setMa: (ma: 1 | 2 | 4 | 8) => void;
  setRationing: (mode: RationingMode) => void;
  selectTier: (tier: TierId | 'all') => void;
  setRop: (val: number) => void;
  setSafetyStock: (val: number) => void;
}

export class UIController extends EventEmitter<UIEvents> {
  private chart: BullwhipChart;
  private selectedTier: TierId | 'all' = 'all';

  private elWeek: HTMLElement;
  private elPlayBtn: HTMLButtonElement;
  private elSpeedBtn: HTMLButtonElement;
  private elMuteBtn: HTMLButtonElement;
  private elCost: HTMLElement;
  private elFulfill: HTMLElement;
  private elBullwhip: HTMLElement;
  private elBanner: HTMLElement;

  private elPosBtn: HTMLButtonElement;
  private elPosText: HTMLElement;
  private elSliderRop: HTMLInputElement;
  private elSliderSs: HTMLInputElement;
  private elRopVal: HTMLElement;
  private elSsVal: HTMLElement;

  private elTitleOverlay: HTMLElement;
  private elTitleBaseline: HTMLElement;
  private elHelpModal: HTMLElement;
  private elSummaryModal: HTMLElement;

  private maButtons: HTMLButtonElement[];
  private rationButtons: HTMLButtonElement[];
  private tierButtons: HTMLButtonElement[];

  constructor() {
    super();

    const chartCanvas = document.getElementById('bullwhip-chart') as HTMLCanvasElement;
    this.chart = new BullwhipChart(chartCanvas);

    this.elWeek = document.getElementById('week-pill')!;
    this.elPlayBtn = document.getElementById('btn-play') as HTMLButtonElement;
    this.elSpeedBtn = document.getElementById('btn-speed') as HTMLButtonElement;
    this.elMuteBtn = document.getElementById('btn-mute') as HTMLButtonElement;
    this.elCost = document.getElementById('kpi-cost')!;
    this.elFulfill = document.getElementById('kpi-fulfill')!;
    this.elBullwhip = document.getElementById('kpi-bullwhip')!;
    this.elBanner = document.getElementById('event-banner')!;

    this.elPosBtn = document.getElementById('btn-pos') as HTMLButtonElement;
    this.elPosText = document.getElementById('pos-text')!;
    this.elSliderRop = document.getElementById('slider-rop') as HTMLInputElement;
    this.elSliderSs = document.getElementById('slider-ss') as HTMLInputElement;
    this.elRopVal = document.getElementById('rop-val')!;
    this.elSsVal = document.getElementById('ss-val')!;

    this.elTitleOverlay = document.getElementById('title-overlay')!;
    this.elTitleBaseline = document.getElementById('title-baseline')!;
    this.elHelpModal = document.getElementById('help-modal')!;
    this.elSummaryModal = document.getElementById('summary-modal')!;

    this.maButtons = Array.from(document.querySelectorAll('#ma-group .seg-btn'));
    this.rationButtons = Array.from(document.querySelectorAll('#ration-group .seg-btn'));
    this.tierButtons = Array.from(document.querySelectorAll('#tier-tabs .tier-tab'));

    this.bindEvents();
  }

  private bindEvents(): void {
    document.getElementById('btn-start')?.addEventListener('click', () => this.emit('start'));
    this.elPlayBtn.addEventListener('click', () => this.emit('togglePlay'));
    document.getElementById('btn-step')?.addEventListener('click', () => this.emit('step'));
    this.elSpeedBtn.addEventListener('click', () => this.emit('toggleSpeed'));
    document.getElementById('btn-reset')?.addEventListener('click', () => this.emit('reset'));
    this.elMuteBtn.addEventListener('click', () => this.emit('toggleMute'));

    // Help modal
    document.getElementById('btn-help')?.addEventListener('click', () => {
      this.elHelpModal.classList.remove('hidden');
    });
    document.getElementById('btn-close-help')?.addEventListener('click', () => {
      this.elHelpModal.classList.add('hidden');
    });

    // Summary modal
    document.getElementById('btn-play-again')?.addEventListener('click', () => {
      this.elSummaryModal.classList.add('hidden');
      this.emit('reset');
    });
    document.getElementById('btn-inspect-board')?.addEventListener('click', () => {
      this.elSummaryModal.classList.add('hidden');
    });

    // Chart mode toggle
    const btnOrders = document.getElementById('chart-mode-orders')!;
    const btnInv = document.getElementById('chart-mode-inv')!;
    btnOrders.addEventListener('click', () => {
      btnOrders.classList.add('active');
      btnInv.classList.remove('active');
      this.chart.setMode('orders');
    });
    btnInv.addEventListener('click', () => {
      btnInv.classList.add('active');
      btnOrders.classList.remove('active');
      this.chart.setMode('inventory');
    });

    // POS Sharing toggle
    this.elPosBtn.addEventListener('click', () => this.emit('togglePos'));

    // Moving Average buttons
    for (const btn of this.maButtons) {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.ma) as 1 | 2 | 4 | 8;
        this.emit('setMa', val);
      });
    }

    // Rationing mode buttons
    for (const btn of this.rationButtons) {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.ration as RationingMode;
        this.emit('setRationing', mode);
      });
    }

    // Tier selector tabs
    for (const btn of this.tierButtons) {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.tier;
        const t = raw === 'all' ? 'all' : (Number(raw) as TierId);
        this.emit('selectTier', t);
      });
    }

    // Sliders
    this.elSliderRop.addEventListener('input', () => {
      const val = Number(this.elSliderRop.value);
      this.elRopVal.textContent = `${val} u`;
      this.emit('setRop', val);
    });
    this.elSliderSs.addEventListener('input', () => {
      const val = Number(this.elSliderSs.value);
      this.elSsVal.textContent = `${val} u`;
      this.emit('setSafetyStock', val);
    });

    window.addEventListener('resize', () => this.chart.resize());
  }

  public resizeChart(): void {
    this.chart.resize();
  }

  public showTitle(visible: boolean): void {
    this.elTitleOverlay.classList.toggle('hidden', !visible);
    document.getElementById('hud-root')?.classList.toggle('hidden', visible);
    if (!visible) {
      this.chart.resize();
    }
  }

  public setTitleBaseline(sim: SupplyChainSim, records: SavedRecords): void {
    const baseStr = `$${sim.baseline.totalCost.toLocaleString()}`;
    const bestStr = records.bestCost !== null ? ` | Best: $${records.bestCost.toLocaleString()}` : '';
    this.elTitleBaseline.textContent = `${baseStr} (Target <= $${sim.baseline.targetCost.toLocaleString()})${bestStr}`;
  }

  public setSelectedTier(tier: TierId | 'all', sim: SupplyChainSim): void {
    this.selectedTier = tier;
    for (const btn of this.tierButtons) {
      const match = String(tier) === btn.dataset.tier;
      btn.classList.toggle('active', match);
    }
    this.syncSliders(sim);
  }

  public syncSliders(sim: SupplyChainSim): void {
    const idx = this.selectedTier === 'all' ? 0 : this.selectedTier;
    const policy = sim.settings.tiers[idx];
    this.elSliderRop.value = String(policy.reorderPoint);
    this.elRopVal.textContent = `${policy.reorderPoint} u`;
    this.elSliderSs.value = String(policy.safetyStock);
    this.elSsVal.textContent = `${policy.safetyStock} u`;
  }

  public syncPlayback(isPlaying: boolean, speed: 1 | 2): void {
    this.elPlayBtn.innerHTML = isPlaying ? '&#10074;&#10074; Pause' : '&#9654; Play';
    this.elPlayBtn.classList.toggle('btn-primary', !isPlaying);
    this.elPlayBtn.classList.toggle('btn-amber', isPlaying);
    this.elSpeedBtn.textContent = `${speed}x`;
    this.elSpeedBtn.classList.toggle('btn-active', speed === 2);
  }

  public syncMute(muted: boolean): void {
    this.elMuteBtn.textContent = muted ? 'Muted' : 'SFX On';
    this.elMuteBtn.classList.toggle('btn-amber', muted);
  }

  public syncControls(sim: SupplyChainSim): void {
    const pos = sim.settings.posSharing;
    this.elPosBtn.classList.toggle('on', pos);
    this.elPosText.textContent = pos ? 'POS Sharing: ON' : 'POS Sharing: OFF';

    for (const btn of this.maButtons) {
      btn.classList.toggle('active', Number(btn.dataset.ma) === sim.settings.maWindow);
    }

    for (const btn of this.rationButtons) {
      btn.classList.toggle('active', btn.dataset.ration === sim.settings.rationing);
    }

    this.syncSliders(sim);
  }

  public updateTelemetry(sim: SupplyChainSim): void {
    const wkStr = String(sim.week).padStart(2, '0');
    this.elWeek.textContent = `W${wkStr} / ${TOTAL_WEEKS}`;

    const targetCost = sim.baseline.targetCost;
    const costCls =
      sim.totalCost <= targetCost * 0.85
        ? 'val-good'
        : sim.totalCost <= targetCost
          ? 'val-warn'
          : 'val-bad';
    this.elCost.innerHTML = `<span class="${costCls}">$${sim.totalCost.toLocaleString()}</span><span class="kpi-sub">/ $${(targetCost / 1000).toFixed(1)}k</span>`;

    const fulfill = Math.round(sim.getFulfillmentRate() * 10) / 10;
    this.elFulfill.textContent = `${fulfill.toFixed(1)}%`;
    this.elFulfill.className = `kpi-val ${fulfill >= 95 ? 'val-good' : fulfill >= 88 ? 'val-warn' : 'val-bad'}`;

    const bw = sim.getBullwhipIndex();
    this.elBullwhip.textContent = `${bw.toFixed(1)}x`;
    this.elBullwhip.className = `kpi-val ${bw <= 1.8 ? 'val-good' : bw <= 3.2 ? 'val-warn' : 'val-bad'}`;

    this.elBanner.textContent = sim.latestEventText;
    this.elBanner.classList.remove('banner-warn', 'banner-alert');
    if (sim.latestEventSeverity === 'warn') this.elBanner.classList.add('banner-warn');
    if (sim.latestEventSeverity === 'alert') this.elBanner.classList.add('banner-alert');

    this.chart.render(sim.history);
  }

  public showSummary(result: RunResult): void {
    const title = document.getElementById('summary-title')!;
    const grade = document.getElementById('summary-grade')!;
    const desc = document.getElementById('summary-desc')!;
    const cost = document.getElementById('sum-cost')!;
    const savings = document.getElementById('sum-savings')!;
    const fulfill = document.getElementById('sum-fulfill')!;
    const bw = document.getElementById('sum-bullwhip')!;

    title.textContent = result.passed ? 'Supply Chain Stabilized!' : 'Bullwhip Overwhelmed Network';
    grade.textContent = result.grade;
    grade.className = `grade-badge${result.passed ? '' : ' fail'}`;
    desc.textContent = result.summaryText;

    cost.textContent = `$${result.totalCost.toLocaleString()}`;
    cost.className = `big ${result.totalCost <= result.targetCost ? 'val-good' : 'val-bad'}`;
    savings.textContent =
      result.savingsPct >= 0
        ? `-${result.savingsPct}% vs $${result.baselineCost.toLocaleString()} base`
        : `+${Math.abs(result.savingsPct)}% vs baseline`;

    fulfill.textContent = `${result.fulfillmentRate.toFixed(1)}%`;
    fulfill.className = `big ${result.fulfillmentRate >= 95 ? 'val-good' : 'val-bad'}`;

    bw.textContent = `${result.bullwhipIndex.toFixed(1)}x`;
    bw.className = `big ${result.bullwhipIndex <= 1.8 ? 'val-good' : result.bullwhipIndex <= 3.2 ? 'val-warn' : 'val-bad'}`;

    this.elSummaryModal.classList.remove('hidden');
  }

  public hideSummary(): void {
    this.elSummaryModal.classList.add('hidden');
  }
}
