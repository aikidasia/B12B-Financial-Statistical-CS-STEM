import { createAudio } from '@pillowfort/web-kit/audio';
import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { ChartRenderer } from './chartRenderer';
import {
  BASE_AGE,
  computeVaultSeries,
  createDefaultShocks,
  DEFAULT_VAULT_A,
  DEFAULT_VAULT_B,
  detectMilestones,
  formatCurrency,
  frequencyLabel,
  PRESETS,
  ruleOf72,
  TOTAL_MONTHS,
  TOTAL_YEARS,
} from './finance';
import type {
  CompoundingFrequency,
  GameHandle,
  GameStateSnapshot,
  MilestoneEvent,
  MonthPoint,
  RateShockEvent,
  ScreenState,
  SnapshotCard,
  VaultConfig,
} from './types';

const SPEED_OPTIONS = [1, 2, 4];
const MONTHS_PER_SECOND_BASE = 24; // 2 years per second at 1x -> 20s full 40-yr race

class CompoundTimeVaultApp {
  private audio = createAudio({
    bgmVolume: 0.24,
    sfxVolume: 0.55,
    muteStorageKey: 'ctv_muted',
  });
  private audioReady = false;
  private audioUnlocked = false;

  private chart: ChartRenderer;

  private screen: ScreenState = 'title';
  private playing = false;
  private speedIdx = 0;
  private currentMonth = 0;
  private elapsedTime = 0;
  private bestScore = 0;
  private score = 0;

  private presetId = 'classic';
  private targetWealth = 750000;
  private showSimple = false;
  private showPrincipal = true;
  private rateShocksEnabled = false;

  private vaultA: VaultConfig = { ...DEFAULT_VAULT_A };
  private vaultB: VaultConfig = { ...DEFAULT_VAULT_B };
  private activeTab: 'A' | 'B' = 'A';

  private shocks: RateShockEvent[] = createDefaultShocks();
  private activeShock: RateShockEvent | null = null;
  private shocksResolvedCount = 0;

  private seriesA: MonthPoint[] = [];
  private seriesB: MonthPoint[] = [];
  private milestones: MilestoneEvent[] = [];
  private firedMilestoneIds = new Set<string>();
  private snapshots: SnapshotCard[] = [];
  private highlightYear: number | null = null;
  private hoverMonth: number | null = null;

  private rafId = 0;
  private lastTs = 0;
  private prevGamepadPlay = false;

  // DOM Elements
  private el = {
    canvas: document.getElementById('chart-canvas') as HTMLCanvasElement,
    chartFrame: document.getElementById('chart-frame') as HTMLElement,
    tooltip: document.getElementById('chart-tooltip') as HTMLElement,
    presetStrip: document.getElementById('preset-strip') as HTMLElement,
    presetSub: document.getElementById('preset-subtitle') as HTMLElement,
    btnMute: document.getElementById('btn-mute') as HTMLButtonElement,
    btnReset: document.getElementById('btn-reset') as HTMLButtonElement,
    btnPlay: document.getElementById('btn-play') as HTMLButtonElement,
    btnSpeed: document.getElementById('btn-speed') as HTMLButtonElement,
    scrubber: document.getElementById('timeline-scrubber') as HTMLInputElement,
    scrubCurrent: document.getElementById('scrub-current') as HTMLElement,
    togglePrincipal: document.getElementById('toggle-principal') as HTMLButtonElement,
    toggleSimple: document.getElementById('toggle-simple') as HTMLButtonElement,
    toggleShocks: document.getElementById('toggle-shocks') as HTMLButtonElement,
    btnSnapshot: document.getElementById('btn-snapshot') as HTMLButtonElement,
    legPrincipal: document.getElementById('leg-principal') as HTMLElement,
    legSimple: document.getElementById('leg-simple') as HTMLElement,
    kpiValA: document.getElementById('kpi-val-a') as HTMLElement,
    kpiPrinA: document.getElementById('kpi-prin-a') as HTMLElement,
    kpiIntA: document.getElementById('kpi-int-a') as HTMLElement,
    kpiR72A: document.getElementById('kpi-r72-a') as HTMLElement,
    kpiValB: document.getElementById('kpi-val-b') as HTMLElement,
    kpiPrinB: document.getElementById('kpi-prin-b') as HTMLElement,
    kpiIntB: document.getElementById('kpi-int-b') as HTMLElement,
    kpiR72B: document.getElementById('kpi-r72-b') as HTMLElement,
    kpiYear: document.getElementById('kpi-year') as HTMLElement,
    kpiAge: document.getElementById('kpi-age') as HTMLElement,
    kpiLead: document.getElementById('kpi-lead') as HTMLElement,
    tabA: document.getElementById('tab-vault-a') as HTMLButtonElement,
    tabB: document.getElementById('tab-vault-b') as HTMLButtonElement,
    tabMetaA: document.getElementById('tab-meta-a') as HTMLElement,
    tabMetaB: document.getElementById('tab-meta-b') as HTMLElement,
    controlCard: document.getElementById('vault-control-card') as HTMLElement,
    sliderDeposit: document.getElementById('slider-deposit') as HTMLInputElement,
    outDeposit: document.getElementById('out-deposit') as HTMLOutputElement,
    sliderApy: document.getElementById('slider-apy') as HTMLInputElement,
    outApy: document.getElementById('out-apy') as HTMLOutputElement,
    sliderStartAge: document.getElementById('slider-start-age') as HTMLInputElement,
    outStartAge: document.getElementById('out-start-age') as HTMLOutputElement,
    freqGrid: document.getElementById('freq-grid') as HTMLElement,
    r72Formula: document.getElementById('r72-formula') as HTMLElement,
    r72Note: document.getElementById('r72-note') as HTMLElement,
    snapCount: document.getElementById('snap-count') as HTMLElement,
    snapList: document.getElementById('snap-list') as HTMLElement,
    shockBanner: document.getElementById('shock-banner') as HTMLElement,
    shockTitle: document.getElementById('shock-title') as HTMLElement,
    shockDesc: document.getElementById('shock-desc') as HTMLElement,
    btnShockResume: document.getElementById('btn-shock-resume') as HTMLButtonElement,
    titleOverlay: document.getElementById('title-overlay') as HTMLElement,
    btnStartGame: document.getElementById('btn-start-game') as HTMLButtonElement,
    titleHint: document.getElementById('title-hint') as HTMLElement,
    summaryOverlay: document.getElementById('summary-overlay') as HTMLElement,
    summaryWinner: document.getElementById('summary-winner') as HTMLElement,
    summaryGrade: document.getElementById('summary-grade') as HTMLElement,
    summaryGrid: document.getElementById('summary-grid') as HTMLElement,
    summaryInsight: document.getElementById('summary-insight') as HTMLElement,
    btnSummaryInspect: document.getElementById('btn-summary-inspect') as HTMLButtonElement,
    btnSummaryShock: document.getElementById('btn-summary-shock') as HTMLButtonElement,
    btnSummaryReplay: document.getElementById('btn-summary-replay') as HTMLButtonElement,
  };

  constructor() {
    this.chart = new ChartRenderer(this.el.canvas);
    this.buildPresetButtons();
    this.recomputeSeries();
    this.syncControlsFromVault();
    this.bindEvents();
    this.updateDeviceCopy();
    this.exposeWindowHandle();
    this.initAsync();

    // Show an engaging mid-curve preview behind the title screen
    this.currentMonth = 300;
    this.updateTelemetryUI();

    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private async initAsync(): Promise<void> {
    try {
      this.bestScore = await loadState<number>('ctv_best_score', 0);
    } catch {
      this.bestScore = 0;
    }

    try {
      await document.fonts.ready;
    } catch {
      // Ignore font load errors
    }

    try {
      await this.audio.load({
        bgm: 'assets/audio/bgm_fintech.mp3',
        click: 'assets/audio/sfx_click.wav',
        milestone: 'assets/audio/sfx_milestone.wav',
        crossover: 'assets/audio/sfx_crossover.wav',
        rateDrop: 'assets/audio/sfx_rate_drop.wav',
        snapshot: 'assets/audio/sfx_snapshot.wav',
        victory: 'assets/audio/sfx_victory.wav',
      });
      this.audioReady = true;
      this.updateMuteIcon();
    } catch {
      this.audioReady = false;
    }
  }

  private unlockAudio(): void {
    if (this.audioUnlocked) return;
    this.audioUnlocked = true;
    try {
      this.audio.unlock();
      if (this.audioReady && !this.audio.isMuted()) {
        this.audio.playBgm('bgm', { loop: true, volume: 0.24, fadeMs: 600 });
      }
    } catch {
      // Ignore audio unlock errors in headless browsers
    }
  }

  private playSfx(
    key: 'click' | 'milestone' | 'crossover' | 'rateDrop' | 'snapshot' | 'victory',
    volume = 0.55
  ): void {
    if (!this.audioUnlocked || !this.audioReady || this.audio.isMuted()) return;
    try {
      this.audio.playSfx(key, { volume, minGapMs: 40 });
    } catch {
      // Ignore playback errors
    }
  }

  private updateMuteIcon(): void {
    this.el.btnMute.textContent = this.audio.isMuted() ? 'Muted' : 'Audio On';
  }

  private updateDeviceCopy(): void {
    if (window.matchMedia('(pointer: coarse)').matches) {
      this.el.titleHint.textContent =
        'Tap sliders to tune vaults · Drag across chart to inspect values';
    }
  }

  private buildPresetButtons(): void {
    this.el.presetStrip.innerHTML = '';
    for (const preset of PRESETS) {
      const btn = document.createElement('button');
      btn.className = `preset-btn${preset.id === this.presetId ? ' active' : ''}`;
      btn.dataset.preset = preset.id;
      btn.textContent = preset.shortLabel;
      btn.title = preset.description;
      btn.addEventListener('click', () => {
        this.unlockAudio();
        this.playSfx('click', 0.4);
        this.selectPreset(preset.id);
      });
      this.el.presetStrip.appendChild(btn);
    }
  }

  public selectPreset(id: string): void {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    this.presetId = preset.id;
    this.targetWealth = preset.targetWealth;
    this.vaultA = { ...DEFAULT_VAULT_A, ...preset.vaultA };
    this.vaultB = { ...DEFAULT_VAULT_B, ...preset.vaultB };
    this.showSimple = preset.showSimple;
    this.showPrincipal = preset.showPrincipal;
    this.rateShocksEnabled = preset.rateShocksEnabled;
    this.el.presetSub.textContent = preset.label;

    const btns = this.el.presetStrip.querySelectorAll('.preset-btn');
    btns.forEach((b) => {
      const el = b as HTMLElement;
      el.classList.toggle('active', el.dataset.preset === id);
    });

    this.resetSimulation(true);
  }

  public startGame(): void {
    this.unlockAudio();
    this.playSfx('click', 0.5);
    if (this.audioReady && !this.audio.isMuted()) {
      this.audio.playBgm('bgm', { loop: true, volume: 0.24, fadeMs: 500 });
    }
    this.screen = 'playing';
    document.getElementById('app')?.classList.remove('title-mode');
    this.el.titleOverlay.classList.add('hidden');
    this.el.summaryOverlay.classList.add('hidden');
    this.chart.resize();
    this.resetSimulation(true);
  }

  public resetSimulation(autoPlay = false): void {
    this.currentMonth = 0;
    this.playing = autoPlay && this.screen === 'playing';
    this.activeShock = null;
    this.shocksResolvedCount = 0;
    this.shocks = createDefaultShocks();
    this.firedMilestoneIds.clear();
    this.snapshots = [];
    this.highlightYear = null;
    this.score = 0;
    this.chart.clearEffects();
    this.el.shockBanner.classList.add('hidden');
    this.el.summaryOverlay.classList.add('hidden');

    this.recomputeSeries();
    this.syncControlsFromVault();
    this.syncToggleButtons();
    this.renderSnapshotList();
    this.updateTelemetryUI();
    this.updatePlayButton();
  }

  private recomputeSeries(): void {
    this.seriesA = computeVaultSeries(
      this.vaultA,
      this.shocks,
      this.rateShocksEnabled
    );
    this.seriesB = computeVaultSeries(
      this.vaultB,
      this.shocks,
      this.rateShocksEnabled
    );
    this.milestones = detectMilestones(
      this.seriesA,
      this.seriesB,
      this.vaultA,
      this.vaultB,
      this.shocks,
      this.rateShocksEnabled
    );
  }

  private getActiveVault(): VaultConfig {
    return this.activeTab === 'A' ? this.vaultA : this.vaultB;
  }

  private syncControlsFromVault(): void {
    const v = this.getActiveVault();
    this.el.sliderDeposit.value = String(v.monthlyDeposit);
    this.el.outDeposit.textContent = formatCurrency(v.monthlyDeposit);

    this.el.sliderApy.value = String(v.apy);
    this.el.outApy.textContent = `${v.apy.toFixed(1)}%`;

    this.el.sliderStartAge.value = String(v.startAge);
    const startYr = v.startAge - BASE_AGE;
    this.el.outStartAge.textContent = `Age ${v.startAge} (Yr ${startYr})`;

    this.el.controlCard.classList.toggle('amber-mode', this.activeTab === 'B');
    this.el.tabA.classList.toggle('active', this.activeTab === 'A');
    this.el.tabB.classList.toggle('active', this.activeTab === 'B');
    this.el.tabA.setAttribute('aria-selected', String(this.activeTab === 'A'));
    this.el.tabB.setAttribute('aria-selected', String(this.activeTab === 'B'));

    this.el.tabMetaA.textContent = `$${this.vaultA.monthlyDeposit}/mo · ${this.vaultA.apy.toFixed(1)}%`;
    this.el.tabMetaB.textContent = `$${this.vaultB.monthlyDeposit}/mo · ${this.vaultB.apy.toFixed(1)}%`;

    const freqBtns = this.el.freqGrid.querySelectorAll('.freq-btn');
    freqBtns.forEach((b) => {
      const el = b as HTMLElement;
      el.classList.toggle('active', el.dataset.freq === v.frequency);
    });

    // Update Rule of 72 insight card
    const dYears = ruleOf72(v.apy);
    const activeYears = Math.max(1, TOTAL_YEARS - (v.startAge - BASE_AGE));
    const doublings = activeYears / dYears;
    this.el.r72Formula.textContent = `72 ÷ ${v.apy.toFixed(1)} = ${dYears.toFixed(1)} yrs`;
    this.el.r72Note.textContent = `${v.name} (${frequencyLabel(v.frequency)}) doubles ~${doublings.toFixed(1)}× over ${activeYears} active years.`;

    // KPI Rule of 72 badges
    this.el.kpiR72A.textContent = `72÷${this.vaultA.apy.toFixed(1)} = ${ruleOf72(this.vaultA.apy).toFixed(1)}y`;
    this.el.kpiR72B.textContent = `72÷${this.vaultB.apy.toFixed(1)} = ${ruleOf72(this.vaultB.apy).toFixed(1)}y`;
  }

  private syncToggleButtons(): void {
    this.el.togglePrincipal.classList.toggle('active', this.showPrincipal);
    this.el.toggleSimple.classList.toggle('active', this.showSimple);
    this.el.toggleShocks.classList.toggle('active', this.rateShocksEnabled);
    this.el.toggleShocks.classList.toggle('shock-on', this.rateShocksEnabled);
    this.el.legPrincipal.classList.toggle('hidden', !this.showPrincipal);
    this.el.legSimple.classList.toggle('hidden', !this.showSimple);
  }

  private updatePlayButton(): void {
    if (this.playing) {
      this.el.btnPlay.textContent = '❚❚ Pause';
      this.el.btnPlay.classList.add('paused');
    } else {
      this.el.btnPlay.textContent =
        this.currentMonth >= TOTAL_MONTHS ? '↺ Replay' : '▶ Play';
      this.el.btnPlay.classList.remove('paused');
    }
  }

  private updateTelemetryUI(): void {
    const m = Math.max(0, Math.min(TOTAL_MONTHS, Math.floor(this.currentMonth)));
    const ptA = this.seriesA[m];
    const ptB = this.seriesB[m];

    this.el.kpiValA.textContent = formatCurrency(ptA.balance);
    this.el.kpiPrinA.textContent = `Prin ${formatCurrency(ptA.principal, true)}`;
    this.el.kpiIntA.textContent = `Int +${formatCurrency(ptA.interest, true)}`;

    this.el.kpiValB.textContent = formatCurrency(ptB.balance);
    this.el.kpiPrinB.textContent = `Prin ${formatCurrency(ptB.principal, true)}`;
    this.el.kpiIntB.textContent = `Int +${formatCurrency(ptB.interest, true)}`;

    const yr = ptA.year;
    this.el.kpiYear.textContent = `YEAR ${yr.toFixed(1)}`;
    this.el.kpiAge.textContent = `AGE ${Math.floor(ptA.age)} · APY ${ptA.effectiveApy.toFixed(1)}%`;

    const diff = ptA.balance - ptB.balance;
    if (Math.abs(diff) < 50) {
      this.el.kpiLead.textContent = 'NECK & NECK';
      this.el.kpiLead.classList.remove('amber');
    } else if (diff > 0) {
      this.el.kpiLead.textContent = `VAULT A +${formatCurrency(diff, true)}`;
      this.el.kpiLead.classList.remove('amber');
    } else {
      this.el.kpiLead.textContent = `VAULT B +${formatCurrency(-diff, true)}`;
      this.el.kpiLead.classList.add('amber');
    }

    this.el.scrubber.value = String(m);
    this.el.scrubCurrent.textContent = `Year ${yr.toFixed(1)} (Age ${Math.floor(ptA.age)})`;
  }

  public captureSnapshot(
    customTitle?: string,
    badge = 'MANUAL',
    accent: SnapshotCard['accent'] = 'cyan',
    note?: string
  ): void {
    const m = Math.max(0, Math.min(TOTAL_MONTHS, Math.floor(this.currentMonth)));
    const ptA = this.seriesA[m];
    const ptB = this.seriesB[m];
    const card: SnapshotCard = {
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: customTitle ?? `Year ${ptA.year.toFixed(1)} Snapshot`,
      badge,
      year: ptA.year,
      age: Math.floor(ptA.age),
      vaultABalance: ptA.balance,
      vaultAPrincipal: ptA.principal,
      vaultAInterest: ptA.interest,
      vaultBBalance: ptB.balance,
      vaultBPrincipal: ptB.principal,
      vaultBInterest: ptB.interest,
      rule72A: ruleOf72(ptA.effectiveApy),
      rule72B: ruleOf72(ptB.effectiveApy),
      note:
        note ??
        `A: ${formatCurrency(ptA.interest, true)} interest · B: ${formatCurrency(ptB.interest, true)} interest`,
      accent,
    };
    this.snapshots.unshift(card);
    if (this.snapshots.length > 14) this.snapshots.pop();
    this.renderSnapshotList();
  }

  private renderSnapshotList(): void {
    this.el.snapCount.textContent = String(this.snapshots.length);
    if (this.snapshots.length === 0) {
      this.el.snapList.innerHTML =
        '<div class="snap-empty">Milestones &amp; crossovers auto-capture here.</div>';
      return;
    }
    this.el.snapList.innerHTML = '';
    for (const snap of this.snapshots) {
      const div = document.createElement('div');
      div.className = `snap-card ${snap.accent}`;
      div.innerHTML = `
        <div class="snap-card-top">
          <span>${snap.title}</span>
          <span>Yr ${snap.year.toFixed(1)}</span>
        </div>
        <div class="snap-card-vals">
          <span>A: ${formatCurrency(snap.vaultABalance, true)}</span>
          <span>B: ${formatCurrency(snap.vaultBBalance, true)}</span>
        </div>
        <div class="snap-card-note">${snap.note}</div>
      `;
      div.addEventListener('click', () => {
        this.unlockAudio();
        this.playSfx('click', 0.35);
        this.playing = false;
        this.currentMonth = Math.round(snap.year * 12);
        this.highlightYear = snap.year;
        this.updateTelemetryUI();
        this.updatePlayButton();
      });
      this.el.snapList.appendChild(div);
    }
  }

  private triggerRateShock(shock: RateShockEvent): void {
    shock.triggered = true;
    this.activeShock = shock;
    this.playing = false;
    this.updatePlayButton();
    this.playSfx('rateDrop', 0.7);
    this.chart.spawnMilestoneBurst(
      shock.year * 12,
      Math.max(
        this.seriesA[shock.year * 12].balance,
        this.seriesB[shock.year * 12].balance
      ),
      '#fb7185',
      `⚠ ${shock.deltaApy}% APY SHOCK!`,
      32
    );
    this.el.shockTitle.textContent = shock.headline;
    this.el.shockDesc.textContent = shock.description;
    this.el.shockBanner.classList.remove('hidden');
    this.captureSnapshot(
      shock.headline,
      'SHOCK',
      'rose',
      `APY shifted ${shock.deltaApy}% at Year ${shock.year}. Recalibrate deposits!`
    );
  }

  private finish40Years(): void {
    this.playing = false;
    this.currentMonth = TOTAL_MONTHS;
    this.screen = 'gameover';
    this.updatePlayButton();
    this.updateTelemetryUI();
    this.playSfx('victory', 0.65);

    const endA = this.seriesA[TOTAL_MONTHS];
    const endB = this.seriesB[TOTAL_MONTHS];
    const bestBalance = Math.max(endA.balance, endB.balance);

    // Compute Strategist Score
    const targetRatio = Math.min(1.5, bestBalance / Math.max(1, this.targetWealth));
    const interestRatioA = endA.principal > 0 ? endA.interest / endA.principal : 0;
    this.score = Math.round(
      targetRatio * 600 +
        Math.min(300, interestRatioA * 75) +
        this.shocksResolvedCount * 150
    );
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      saveState('ctv_best_score', this.bestScore).catch(() => {});
    }

    const grade =
      this.score >= 880
        ? 'S'
        : this.score >= 700
        ? 'A'
        : this.score >= 520
        ? 'B'
        : 'C';

    const winner =
      endA.balance >= endB.balance
        ? 'Vault A (Early Saver) Dominates!'
        : 'Vault B (Late High-Earner) Leads!';
    this.el.summaryWinner.textContent = winner;
    this.el.summaryGrade.textContent = grade;

    const multA =
      endA.principal > 0 ? (endA.balance / endA.principal).toFixed(2) : '0.00';
    const multB =
      endB.principal > 0 ? (endB.balance / endB.principal).toFixed(2) : '0.00';

    this.el.summaryGrid.innerHTML = `
      <div class="sum-box cyan">
        <h3>Vault A · ${this.vaultA.subtitle}</h3>
        <div class="sum-total">${formatCurrency(endA.balance)}</div>
        <div class="sum-meta">
          Deposited: ${formatCurrency(endA.principal)}<br/>
          Compound Interest: <strong>${formatCurrency(endA.interest)}</strong><br/>
          Wealth Multiplier: <strong>${multA}×</strong> · Rule of 72: ${ruleOf72(this.vaultA.apy).toFixed(1)}y
        </div>
      </div>
      <div class="sum-box amber">
        <h3>Vault B · ${this.vaultB.subtitle}</h3>
        <div class="sum-total">${formatCurrency(endB.balance)}</div>
        <div class="sum-meta">
          Deposited: ${formatCurrency(endB.principal)}<br/>
          Compound Interest: <strong>${formatCurrency(endB.interest)}</strong><br/>
          Wealth Multiplier: <strong>${multB}×</strong> · Rule of 72: ${ruleOf72(this.vaultB.apy).toFixed(1)}y
        </div>
      </div>
    `;

    const pctInterestA =
      endA.balance > 0 ? Math.round((endA.interest / endA.balance) * 100) : 0;
    const hitTarget = bestBalance >= this.targetWealth;
    this.el.summaryInsight.textContent = hitTarget
      ? `Target ${formatCurrency(this.targetWealth, true)} achieved! Strategist Score: ${this.score} (Best: ${this.bestScore}). ${pctInterestA}% of Vault A's final wealth came purely from compound interest!`
      : `Score: ${this.score}. Final vault reached ${formatCurrency(bestBalance, true)} vs. ${formatCurrency(this.targetWealth, true)} target. Try starting earlier or raising APY / monthly deposits!`;

    this.captureSnapshot(
      '40-Year Final Audit',
      'FINAL',
      'emerald',
      `A: ${formatCurrency(endA.balance, true)} (${multA}×) vs B: ${formatCurrency(endB.balance, true)} (${multB}×)`
    );

    this.el.summaryOverlay.classList.remove('hidden');
  }

  public sim(dt: number): void {
    const safeDt = Math.max(0, Math.min(0.25, dt));
    this.elapsedTime += safeDt;
    this.chart.updateEffects(safeDt);

    if (this.screen === 'title') {
      // Gentle living animation behind the title card
      this.currentMonth = 180 + Math.sin(this.elapsedTime * 0.45) * 140 + 140;
      this.renderFrame();
      return;
    }

    if (this.playing && !this.activeShock) {
      const speed = SPEED_OPTIONS[this.speedIdx];
      const prevM = Math.floor(this.currentMonth);
      this.currentMonth = Math.min(
        TOTAL_MONTHS,
        this.currentMonth + MONTHS_PER_SECOND_BASE * speed * safeDt
      );
      const nextM = Math.floor(this.currentMonth);

      if (nextM > prevM) {
        // Check Rate Shocks first
        if (this.rateShocksEnabled) {
          for (const shock of this.shocks) {
            const shockM = shock.year * 12;
            if (!shock.triggered && prevM < shockM && nextM >= shockM) {
              this.currentMonth = shockM;
              this.triggerRateShock(shock);
              break;
            }
          }
        }

        // Check Milestone Events (Doublings, Crossovers)
        for (const ms of this.milestones) {
          if (
            ms.type !== 'rate_shock' &&
            !this.firedMilestoneIds.has(ms.id) &&
            ms.month <= nextM
          ) {
            this.firedMilestoneIds.add(ms.id);
            const isMajor =
              ms.type === 'vault_crossover' || ms.type === 'interest_crossover';
            this.playSfx(isMajor ? 'crossover' : 'milestone', isMajor ? 0.65 : 0.45);
            this.chart.spawnMilestoneBurst(
              ms.month,
              ms.value,
              ms.color,
              ms.shortLabel,
              isMajor ? 34 : 20
            );
            if (isMajor || ms.id === 'double_A_1' || ms.id === 'double_B_1') {
              this.captureSnapshot(
                ms.label,
                ms.shortLabel,
                ms.type === 'vault_crossover' || ms.type === 'interest_crossover'
                  ? 'emerald'
                  : ms.vaultId === 'A'
                  ? 'cyan'
                  : 'amber',
                ms.detail
              );
            }
          }
        }

        this.updateTelemetryUI();

        if (this.currentMonth >= TOTAL_MONTHS && !this.activeShock) {
          this.finish40Years();
        }
      }
    }

    this.pollGamepad();
    this.renderFrame();
  }

  private renderFrame(): void {
    this.chart.render({
      seriesA: this.seriesA,
      seriesB: this.seriesB,
      configA: this.vaultA,
      configB: this.vaultB,
      currentMonth: this.currentMonth,
      milestones: this.milestones,
      shocks: this.shocks,
      showSimple: this.showSimple,
      showPrincipal: this.showPrincipal,
      rateShocksEnabled: this.rateShocksEnabled,
      targetWealth: this.targetWealth,
      highlightYear: this.highlightYear,
      hoverMonth: this.hoverMonth,
      time: this.elapsedTime,
    });
  }

  private loop = (ts: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.sim(dt);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private pollGamepad(): void {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const gp = pads?.[0];
    if (!gp) return;
    const aPressed = Boolean(gp.buttons[0]?.pressed);
    if (aPressed && !this.prevGamepadPlay) {
      if (this.screen === 'title') this.startGame();
      else this.togglePlay();
    }
    this.prevGamepadPlay = aPressed;

    const axisX = gp.axes[0] ?? 0;
    if (Math.abs(axisX) > 0.35 && this.screen === 'playing') {
      this.playing = false;
      this.currentMonth = Math.max(
        0,
        Math.min(TOTAL_MONTHS, this.currentMonth + axisX * 4)
      );
      this.updateTelemetryUI();
      this.updatePlayButton();
    }
  }

  private togglePlay(): void {
    this.unlockAudio();
    this.playSfx('click', 0.4);
    if (this.activeShock) {
      this.resolveActiveShock();
      return;
    }
    if (this.currentMonth >= TOTAL_MONTHS) {
      this.screen = 'playing';
      this.resetSimulation(true);
      return;
    }
    this.screen = 'playing';
    this.el.summaryOverlay.classList.add('hidden');
    this.playing = !this.playing;
    this.updatePlayButton();
  }

  private resolveActiveShock(): void {
    if (!this.activeShock) return;
    this.activeShock.resolved = true;
    this.activeShock = null;
    this.shocksResolvedCount += 1;
    this.el.shockBanner.classList.add('hidden');
    this.playing = true;
    this.playSfx('milestone', 0.55);
    this.updatePlayButton();
  }

  private showTooltip(month: number, canvasX: number, canvasY: number): void {
    const ptA = this.seriesA[month];
    const ptB = this.seriesB[month];
    const simpleHtml = this.showSimple
      ? `<div class="tt-sub">Simple A: ${formatCurrency(ptA.simpleBalance, true)} · B: ${formatCurrency(ptB.simpleBalance, true)}</div>`
      : '';

    this.el.tooltip.innerHTML = `
      <div class="tt-head">
        <span>Year ${ptA.year.toFixed(1)}</span>
        <span>Age ${Math.floor(ptA.age)}</span>
      </div>
      <div class="tt-row cyan">
        <span>Vault A Total</span>
        <strong>${formatCurrency(ptA.balance)}</strong>
      </div>
      <div class="tt-sub">Prin ${formatCurrency(ptA.principal, true)} · Int +${formatCurrency(ptA.interest, true)}</div>
      <div class="tt-row amber">
        <span>Vault B Total</span>
        <strong>${formatCurrency(ptB.balance)}</strong>
      </div>
      <div class="tt-sub">Prin ${formatCurrency(ptB.principal, true)} · Int +${formatCurrency(ptB.interest, true)}</div>
      ${simpleHtml}
    `;
    this.el.tooltip.classList.remove('hidden');

    const frameRect = this.el.chartFrame.getBoundingClientRect();
    const ttW = this.el.tooltip.offsetWidth || 200;
    const ttH = this.el.tooltip.offsetHeight || 110;
    let left = canvasX + 14;
    if (left + ttW > frameRect.width - 8) left = canvasX - ttW - 14;
    left = Math.max(8, left);
    let top = canvasY - ttH / 2;
    top = Math.max(8, Math.min(frameRect.height - ttH - 8, top));

    this.el.tooltip.style.left = `${left}px`;
    this.el.tooltip.style.top = `${top}px`;
  }

  private bindEvents(): void {
    // Resize
    window.addEventListener('resize', () => {
      this.chart.resize();
      this.renderFrame();
    });

    // Title Start CTA
    this.el.btnStartGame.addEventListener('click', () => this.startGame());

    // Header Actions
    this.el.btnMute.addEventListener('click', () => {
      this.unlockAudio();
      this.audio.toggleMute();
      this.updateMuteIcon();
      if (!this.audio.isMuted() && this.audioReady) {
        this.audio.playBgm('bgm', { loop: true, volume: 0.24, fadeMs: 300 });
      }
    });

    this.el.btnReset.addEventListener('click', () => {
      this.unlockAudio();
      this.playSfx('click', 0.4);
      this.screen = 'playing';
      this.resetSimulation(false);
    });

    // Transport Controls
    this.el.btnPlay.addEventListener('click', () => this.togglePlay());
    this.el.btnSpeed.addEventListener('click', () => {
      this.unlockAudio();
      this.playSfx('click', 0.35);
      this.speedIdx = (this.speedIdx + 1) % SPEED_OPTIONS.length;
      this.el.btnSpeed.textContent = `${SPEED_OPTIONS[this.speedIdx]}×`;
    });

    this.el.scrubber.addEventListener('input', () => {
      this.unlockAudio();
      this.playing = false;
      this.screen = 'playing';
      this.el.summaryOverlay.classList.add('hidden');
      this.currentMonth = Number(this.el.scrubber.value);
      this.highlightYear = null;
      this.updateTelemetryUI();
      this.updatePlayButton();
    });

    this.el.togglePrincipal.addEventListener('click', () => {
      this.unlockAudio();
      this.playSfx('click', 0.35);
      this.showPrincipal = !this.showPrincipal;
      this.syncToggleButtons();
    });

    this.el.toggleSimple.addEventListener('click', () => {
      this.unlockAudio();
      this.playSfx('click', 0.35);
      this.showSimple = !this.showSimple;
      this.syncToggleButtons();
    });

    this.el.toggleShocks.addEventListener('click', () => {
      this.unlockAudio();
      this.playSfx('click', 0.35);
      this.rateShocksEnabled = !this.rateShocksEnabled;
      this.shocks = createDefaultShocks();
      this.activeShock = null;
      this.el.shockBanner.classList.add('hidden');
      this.recomputeSeries();
      this.syncToggleButtons();
      this.updateTelemetryUI();
    });

    this.el.btnSnapshot.addEventListener('click', () => {
      this.unlockAudio();
      this.playSfx('snapshot', 0.5);
      this.captureSnapshot();
    });

    this.el.btnShockResume.addEventListener('click', () => {
      this.unlockAudio();
      this.resolveActiveShock();
    });

    // Vault Tabs
    this.el.tabA.addEventListener('click', () => {
      this.unlockAudio();
      this.playSfx('click', 0.3);
      this.activeTab = 'A';
      this.syncControlsFromVault();
    });

    this.el.tabB.addEventListener('click', () => {
      this.unlockAudio();
      this.playSfx('click', 0.3);
      this.activeTab = 'B';
      this.syncControlsFromVault();
    });

    // Vault Sliders
    const onParamChange = () => {
      this.unlockAudio();
      const v = this.getActiveVault();
      v.monthlyDeposit = Number(this.el.sliderDeposit.value);
      v.apy = Number(this.el.sliderApy.value);
      v.startAge = Number(this.el.sliderStartAge.value);
      this.recomputeSeries();
      this.syncControlsFromVault();
      this.updateTelemetryUI();
    };

    this.el.sliderDeposit.addEventListener('input', onParamChange);
    this.el.sliderApy.addEventListener('input', onParamChange);
    this.el.sliderStartAge.addEventListener('input', onParamChange);

    // Compounding Frequency Buttons
    this.el.freqGrid.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('.freq-btn') as HTMLElement | null;
      if (!btn || !btn.dataset.freq) return;
      this.unlockAudio();
      this.playSfx('click', 0.35);
      const v = this.getActiveVault();
      v.frequency = btn.dataset.freq as CompoundingFrequency;
      this.recomputeSeries();
      this.syncControlsFromVault();
      this.updateTelemetryUI();
    });

    // Summary Modal Actions
    this.el.btnSummaryInspect.addEventListener('click', () => {
      this.playSfx('click', 0.4);
      this.screen = 'playing';
      this.el.summaryOverlay.classList.add('hidden');
    });

    this.el.btnSummaryShock.addEventListener('click', () => {
      this.playSfx('click', 0.45);
      this.screen = 'playing';
      this.selectPreset('shock');
    });

    this.el.btnSummaryReplay.addEventListener('click', () => {
      this.playSfx('click', 0.45);
      this.screen = 'playing';
      this.resetSimulation(true);
    });

    // Interactive Chart Hover / Touch Inspection
    const handlePointer = (clientX: number, clientY: number) => {
      if (this.screen === 'title') return;
      const hover = this.chart.getHoverFromClient(clientX, clientY);
      if (!hover) {
        this.hoverMonth = null;
        this.el.tooltip.classList.add('hidden');
        return;
      }
      this.hoverMonth = hover.month;
      this.showTooltip(hover.month, hover.canvasX, hover.canvasY);
    };

    this.el.canvas.addEventListener('pointermove', (e) => {
      handlePointer(e.clientX, e.clientY);
    });
    this.el.canvas.addEventListener('pointerdown', (e) => {
      this.unlockAudio();
      handlePointer(e.clientX, e.clientY);
    });
    this.el.canvas.addEventListener('pointerleave', () => {
      this.hoverMonth = null;
      this.el.tooltip.classList.add('hidden');
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.screen === 'title') this.startGame();
        else this.togglePlay();
      } else if (e.code === 'Enter' && this.screen === 'title') {
        e.preventDefault();
        this.startGame();
      } else if (e.key === 'r' || e.key === 'R') {
        if (this.screen !== 'title') this.resetSimulation(false);
      } else if (e.key === 's' || e.key === 'S') {
        if (this.screen === 'playing') {
          this.playSfx('snapshot', 0.5);
          this.captureSnapshot();
        }
      } else if (e.key === 'm' || e.key === 'M') {
        this.unlockAudio();
        this.audio.toggleMute();
        this.updateMuteIcon();
      } else if (e.key === 'ArrowRight' && this.screen === 'playing') {
        this.playing = false;
        this.currentMonth = Math.min(TOTAL_MONTHS, this.currentMonth + 12);
        this.updateTelemetryUI();
        this.updatePlayButton();
      } else if (e.key === 'ArrowLeft' && this.screen === 'playing') {
        this.playing = false;
        this.currentMonth = Math.max(0, this.currentMonth - 12);
        this.updateTelemetryUI();
        this.updatePlayButton();
      } else if (['1', '2', '3', '4'].includes(e.key) && this.screen !== 'title') {
        const idx = Number(e.key) - 1;
        if (PRESETS[idx]) this.selectPreset(PRESETS[idx].id);
      }
    });
  }

  private getStateSnapshot(): GameStateSnapshot {
    const m = Math.max(0, Math.min(TOTAL_MONTHS, Math.floor(this.currentMonth)));
    const ptA = this.seriesA[m];
    const ptB = this.seriesB[m];
    return {
      screen: this.screen,
      score: this.score,
      lives: Math.max(0, 2 - this.shocks.filter((s) => s.triggered && !s.resolved).length),
      player: {
        vaultA: { ...this.vaultA },
        vaultB: { ...this.vaultB },
        currentYear: ptA.year,
        targetWealth: this.targetWealth,
      },
      playing: this.playing,
      speed: SPEED_OPTIONS[this.speedIdx],
      currentMonth: m,
      currentYear: Number(ptA.year.toFixed(2)),
      presetId: this.presetId,
      showSimple: this.showSimple,
      showPrincipal: this.showPrincipal,
      rateShocksEnabled: this.rateShocksEnabled,
      activeShock: this.activeShock ? { ...this.activeShock } : null,
      snapshotCount: this.snapshots.length,
      vaultABalance: Math.round(ptA.balance),
      vaultBBalance: Math.round(ptB.balance),
    };
  }

  private exposeWindowHandle(): void {
    const app = this;
    const handle: GameHandle = {
      get state() {
        return app.getStateSnapshot();
      },
      sim(seconds: number) {
        const steps = Math.max(1, Math.ceil(seconds / 0.05));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          app.sim(dt);
        }
      },
      pause() {
        app.playing = false;
        app.updatePlayButton();
      },
      resume() {
        if (app.screen === 'title') app.startGame();
        else {
          app.playing = true;
          app.updatePlayButton();
        }
      },
      start() {
        app.startGame();
      },
      reset() {
        app.resetSimulation(false);
      },
      selectPreset(id: string) {
        app.selectPreset(id);
      },
      captureSnapshot() {
        app.captureSnapshot();
      },
    };
    window.game = handle;
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.audio.dispose();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new CompoundTimeVaultApp();
});
