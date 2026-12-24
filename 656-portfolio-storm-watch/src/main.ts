import { ObservatoryAudio } from './audio';
import { DualLineChartRenderer } from './chartCanvas';
import { PieChartRenderer } from './pieChart';
import {
  ASSET_KEYS,
  ASSET_META,
  LIFE_STAGES,
  MarketSimulator,
  PORTFOLIO_PRESETS,
  rebalanceAllocationSlider,
  REGIME_META,
  STARTING_CAPITAL,
} from './simulation';
import type {
  AssetKey,
  LifeStageId,
  SimulationSnapshot,
  StormDecisionType,
} from './types';
import { WeatherCanvasRenderer } from './weatherCanvas';

function fmtMoney(v: number): string {
  return `$${Math.round(v).toLocaleString('en-US')}`;
}

function fmtSignedPct(v: number): string {
  const sign = v >= 0 ? '+' : '';
  return `${sign}${v.toFixed(1)}%`;
}

class PortfolioStormWatchApp {
  private sim: MarketSimulator;
  private audio: ObservatoryAudio;
  private weatherRenderer: WeatherCanvasRenderer;
  private chartRenderer: DualLineChartRenderer;
  private pieRenderer: PieChartRenderer;

  private selectedTitleStage: LifeStageId = 'age25';
  private rafId = 0;
  private lastFrameMs = 0;
  private runCount = 1;

  // Cached DOM references
  private titleModal = document.getElementById('title-modal') as HTMLDivElement;
  private stormModal = document.getElementById('storm-modal') as HTMLDivElement;
  private reportModal = document.getElementById('report-modal') as HTMLDivElement;

  private btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private btnPlay = document.getElementById('btn-play') as HTMLButtonElement;
  private btnSpeed = document.getElementById('btn-speed') as HTMLButtonElement;
  private btnStep = document.getElementById('btn-step') as HTMLButtonElement;
  private btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;

  private btnStage25 = document.getElementById('btn-stage-25') as HTMLButtonElement;
  private btnStage60 = document.getElementById('btn-stage-60') as HTMLButtonElement;
  private titleStage25 = document.getElementById('title-stage-25') as HTMLButtonElement;
  private titleStage60 = document.getElementById('title-stage-60') as HTMLButtonElement;

  private hudYear = document.getElementById('hud-year') as HTMLSpanElement;
  private hudAge = document.getElementById('hud-age') as HTMLSpanElement;
  private hudProgress = document.getElementById('hud-progress') as HTMLDivElement;
  private hudInflation = document.getElementById('hud-inflation') as HTMLSpanElement;

  private weatherBanner = document.getElementById('weather-banner') as HTMLDivElement;
  private weatherIcon = document.getElementById('weather-icon') as HTMLDivElement;
  private weatherHeadline = document.getElementById('weather-headline') as HTMLDivElement;
  private weatherSubtitle = document.getElementById('weather-subtitle') as HTMLDivElement;

  private kpiReal = document.getElementById('kpi-real') as HTMLSpanElement;
  private kpiNominal = document.getElementById('kpi-nominal') as HTMLSpanElement;
  private kpiCpiSub = document.getElementById('kpi-cpi-sub') as HTMLSpanElement;
  private kpiReturn = document.getElementById('kpi-return') as HTMLSpanElement;
  private kpiDrawdown = document.getElementById('kpi-drawdown') as HTMLSpanElement;

  private stageNote = document.getElementById('stage-note') as HTMLDivElement;
  private presetsGrid = document.getElementById('presets-grid') as HTMLDivElement;
  private slidersList = document.getElementById('sliders-list') as HTMLDivElement;

  // Storm modal DOM
  private stormBadge = document.getElementById('storm-badge') as HTMLSpanElement;
  private stormTitle = document.getElementById('storm-title') as HTMLHeadingElement;
  private stormPrompt = document.getElementById('storm-prompt') as HTMLParagraphElement;
  private btnStormPanic = document.getElementById('btn-storm-panic') as HTMLButtonElement;
  private btnStormHold = document.getElementById('btn-storm-hold') as HTMLButtonElement;
  private btnStormRebalance = document.getElementById('btn-storm-rebalance') as HTMLButtonElement;

  // Report modal DOM
  private reportEyebrow = document.getElementById('report-eyebrow') as HTMLSpanElement;
  private reportHeadline = document.getElementById('report-headline') as HTMLHeadingElement;
  private repReal = document.getElementById('rep-real') as HTMLDivElement;
  private repReturn = document.getElementById('rep-return') as HTMLDivElement;
  private repNominal = document.getElementById('rep-nominal') as HTMLDivElement;
  private repDrawdown = document.getElementById('rep-drawdown') as HTMLDivElement;
  private reportInsight = document.getElementById('report-insight') as HTMLDivElement;
  private benchList = document.getElementById('bench-list') as HTMLDivElement;
  private btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;
  private btnTryOtherStage = document.getElementById('btn-try-other-stage') as HTMLButtonElement;

  private sliderInputs: Record<AssetKey, HTMLInputElement> = {} as Record<AssetKey, HTMLInputElement>;
  private sliderPctLabels: Record<AssetKey, HTMLSpanElement> = {} as Record<AssetKey, HTMLSpanElement>;
  private presetButtons: Map<string, HTMLButtonElement> = new Map();

  constructor() {
    this.sim = new MarketSimulator(202604);
    this.audio = new ObservatoryAudio();
    this.audio.preload();

    const weatherCanvas = document.getElementById('weather-canvas') as HTMLCanvasElement;
    const chartCanvas = document.getElementById('dual-chart') as HTMLCanvasElement;
    const pieCanvas = document.getElementById('pie-canvas') as HTMLCanvasElement;

    this.weatherRenderer = new WeatherCanvasRenderer(weatherCanvas);
    this.chartRenderer = new DualLineChartRenderer(chartCanvas);
    this.pieRenderer = new PieChartRenderer(pieCanvas);

    this.buildPresetButtons();
    this.buildAllocationSliders();
    this.bindEvents();
    this.registerWindowGameHandle();

    // Ensure fonts are loaded before first canvas paint
    document.fonts.ready.then(() => {
      this.handleResize();
      this.syncUI();
    });

    this.handleResize();
    this.syncUI();
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private buildPresetButtons(): void {
    this.presetsGrid.innerHTML = '';
    for (const preset of PORTFOLIO_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-btn';
      btn.title = preset.tagline;
      btn.innerHTML = `<span class="preset-dot" style="background:${preset.color}"></span><span>${preset.shortName}</span>`;
      btn.addEventListener('click', () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.sim.applyPreset(preset.id);
        this.syncUI();
      });
      this.presetsGrid.appendChild(btn);
      this.presetButtons.set(preset.id, btn);
    }
  }

  private buildAllocationSliders(): void {
    this.slidersList.innerHTML = '';
    for (const key of ASSET_KEYS) {
      const meta = ASSET_META[key];
      const row = document.createElement('div');
      row.className = 'asset-row';
      row.title = meta.summary;
      row.addEventListener('pointerenter', () => this.pieRenderer.setHighlight(key));
      row.addEventListener('pointerleave', () => this.pieRenderer.setHighlight(null));

      const top = document.createElement('div');
      top.className = 'asset-row-top';

      const nameWrap = document.createElement('div');
      nameWrap.className = 'asset-name-wrap';
      nameWrap.innerHTML = `
        <span class="preset-dot" style="background:${meta.color}"></span>
        <span class="asset-name">${meta.shortLabel}</span>
        <span class="asset-risk">${meta.riskTag}</span>
      `;

      const pctLabel = document.createElement('span');
      pctLabel.className = 'asset-pct';
      pctLabel.textContent = '0%';
      this.sliderPctLabels[key] = pctLabel;

      top.appendChild(nameWrap);
      top.appendChild(pctLabel);

      const controls = document.createElement('div');
      controls.className = 'asset-controls';

      const minusBtn = document.createElement('button');
      minusBtn.type = 'button';
      minusBtn.className = 'step-btn';
      minusBtn.textContent = '−';
      minusBtn.setAttribute('aria-label', `Decrease ${meta.shortLabel}`);
      minusBtn.addEventListener('click', () => this.adjustAsset(key, -5));

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.min = '0';
      slider.max = '100';
      slider.step = '1';
      slider.className = 'asset-slider';
      slider.setAttribute('aria-label', `${meta.label} percentage`);
      slider.addEventListener('input', () => {
        this.audio.unlockAndStartBgm();
        const val = Number(slider.value);
        this.audio.playSliderTick(val / 100);
        const snap = this.sim.getSnapshot();
        const nextAlloc = rebalanceAllocationSlider(snap.currentAllocation, key, val);
        this.sim.setTargetAllocation(nextAlloc, true);
        this.syncUI();
      });
      this.sliderInputs[key] = slider;

      const plusBtn = document.createElement('button');
      plusBtn.type = 'button';
      plusBtn.className = 'step-btn';
      plusBtn.textContent = '+';
      plusBtn.setAttribute('aria-label', `Increase ${meta.shortLabel}`);
      plusBtn.addEventListener('click', () => this.adjustAsset(key, 5));

      controls.appendChild(minusBtn);
      controls.appendChild(slider);
      controls.appendChild(plusBtn);

      row.appendChild(top);
      row.appendChild(controls);
      this.slidersList.appendChild(row);
    }
  }

  private adjustAsset(key: AssetKey, delta: number): void {
    this.audio.unlockAndStartBgm();
    const snap = this.sim.getSnapshot();
    const nextVal = Math.max(0, Math.min(100, snap.currentAllocation[key] + delta));
    this.audio.playSliderTick(nextVal / 100);
    const nextAlloc = rebalanceAllocationSlider(snap.currentAllocation, key, nextVal);
    this.sim.setTargetAllocation(nextAlloc, true);
    this.syncUI();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);

    // Title stage selection
    const selectTitleStage = (stage: LifeStageId) => {
      this.selectedTitleStage = stage;
      this.titleStage25.classList.toggle('active', stage === 'age25');
      this.titleStage60.classList.toggle('active', stage === 'age60');
      this.sim.setLifeStage(stage);
      this.audio.playClick();
      this.syncUI();
    };
    this.titleStage25.addEventListener('click', () => selectTitleStage('age25'));
    this.titleStage60.addEventListener('click', () => selectTitleStage('age60'));

    // Start CTA
    this.btnStart.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playRebalance();
      this.sim.startFromTitle(this.selectedTitleStage);
      this.syncUI();
    });

    // Header Life-Stage switcher
    const switchHeaderStage = (stage: LifeStageId) => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.selectedTitleStage = stage;
      this.sim.setLifeStage(stage);
      this.syncUI();
    };
    this.btnStage25.addEventListener('click', () => switchHeaderStage('age25'));
    this.btnStage60.addEventListener('click', () => switchHeaderStage('age60'));

    // Transport buttons
    this.btnPlay.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      const snap = this.sim.getSnapshot();
      if (snap.screen === 'title') {
        this.sim.startFromTitle(this.selectedTitleStage);
      } else {
        this.sim.setPlaying(!snap.isPlaying);
      }
      this.syncUI();
    });

    this.btnSpeed.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      const snap = this.sim.getSnapshot();
      this.sim.setSpeed(snap.speed === 1 ? 2 : 1);
      this.syncUI();
    });

    this.btnStep.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      const res = this.sim.stepOneYear();
      this.handleSimEvents(res.triggeredStorm, res.finished, res.regimeChanged);
      this.syncUI();
    });

    this.btnReset.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      const snap = this.sim.getSnapshot();
      this.sim.reset(snap.lifeStage, snap.targetAllocation, snap.seed, 'playing');
      this.syncUI();
    });

    this.btnMute.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      const muted = this.audio.toggleMute();
      this.btnMute.textContent = muted ? 'Audio: OFF' : 'Audio: ON';
    });

    // Storm tactical decisions
    this.btnStormPanic.addEventListener('click', () => this.onStormDecision('panic_sell'));
    this.btnStormHold.addEventListener('click', () => this.onStormDecision('ride_out'));
    this.btnStormRebalance.addEventListener('click', () => this.onStormDecision('rebalance'));

    // Report CTAs
    this.btnPlayAgain.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playRebalance();
      this.runCount += 1;
      const snap = this.sim.getSnapshot();
      this.sim.reset(snap.lifeStage, snap.targetAllocation, 202604 + this.runCount * 7919, 'playing');
      this.sim.setPlaying(true);
      this.syncUI();
    });

    this.btnTryOtherStage.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playRebalance();
      const snap = this.sim.getSnapshot();
      const nextStage: LifeStageId = snap.lifeStage === 'age25' ? 'age60' : 'age25';
      this.selectedTitleStage = nextStage;
      this.sim.reset(nextStage, snap.targetAllocation, snap.seed, 'playing');
      this.sim.setPlaying(true);
      this.syncUI();
    });

    // Keyboard shortcuts (Space = play/pause or start, Enter = start, Right = step +1Y, 1/2/3 during storm)
    window.addEventListener('keydown', (e) => {
      const snap = this.sim.getSnapshot();
      if (snap.screen === 'title' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        this.btnStart.click();
        return;
      }
      if (snap.screen === 'storm') {
        if (e.key === '1') this.onStormDecision('panic_sell');
        else if (e.key === '2') this.onStormDecision('ride_out');
        else if (e.key === '3') this.onStormDecision('rebalance');
        return;
      }
      if (snap.screen === 'playing') {
        if (e.code === 'Space') {
          e.preventDefault();
          this.btnPlay.click();
        } else if (e.code === 'ArrowRight') {
          e.preventDefault();
          this.btnStep.click();
        }
      }
    });
  }

  private onStormDecision(choice: StormDecisionType): void {
    this.audio.unlockAndStartBgm();
    if (choice === 'panic_sell') this.audio.playPanicLock();
    else if (choice === 'rebalance') this.audio.playRebalance();
    else this.audio.playClick();

    this.sim.resolveStorm(choice);
    this.syncUI();
  }

  private handleSimEvents(
    triggeredStorm: boolean,
    finished: boolean,
    regimeChanged: string | null
  ): void {
    if (triggeredStorm) {
      this.weatherRenderer.triggerLightningFlash();
      this.audio.playStormAlert();
    } else if (finished) {
      this.audio.playVictoryFanfare();
    } else if (regimeChanged === 'bull') {
      this.audio.playBullChime();
    } else if (regimeChanged === 'crash' || regimeChanged === 'rate_shock') {
      this.audio.playStormAlert();
    }
  }

  private handleResize = (): void => {
    this.weatherRenderer.resize();
    this.chartRenderer.resize();
    this.pieRenderer.resize();
  };

  private loop = (nowMs: number): void => {
    const dt = Math.min(0.05, Math.max(0, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    const tickRes = this.sim.tick(dt);
    if (tickRes.advancedQuarter || tickRes.triggeredStorm || tickRes.finished) {
      this.handleSimEvents(tickRes.triggeredStorm, tickRes.finished, tickRes.regimeChanged);
      this.syncUI();
    }

    this.weatherRenderer.updateAndRender(dt);
    this.syncWindowGameState();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private syncUI(): void {
    const snap = this.sim.getSnapshot();
    const regimeMeta = REGIME_META[snap.currentWeather.regime];
    const stageCfg = LIFE_STAGES[snap.lifeStage];

    // Weather canvas regime
    this.weatherRenderer.setRegime(snap.currentWeather.regime);

    // Header
    const yrStr = String(snap.year).padStart(2, '0');
    this.hudYear.textContent = `YR ${yrStr} / 20`;
    this.hudAge.textContent = `AGE ${Math.floor(snap.currentAge)}`;
    this.hudProgress.style.width = `${(snap.quarterIndex / snap.totalQuarters) * 100}%`;

    this.btnStage25.classList.toggle('active', snap.lifeStage === 'age25');
    this.btnStage60.classList.toggle('active', snap.lifeStage === 'age60');

    this.btnPlay.textContent = snap.isPlaying ? '❚❚ Pause' : '▶ Play';
    this.btnSpeed.textContent = `${snap.speed}×`;
    this.btnSpeed.classList.toggle('active-speed', snap.speed === 2);

    // Weather banner
    this.weatherBanner.style.borderLeftColor = regimeMeta.color;
    this.weatherIcon.textContent = regimeMeta.icon;
    this.weatherIcon.style.color = regimeMeta.color;
    this.weatherIcon.style.background = regimeMeta.bg;
    this.weatherHeadline.textContent =
      snap.quarterIndex === 0 ? 'Observatory Ready — Steady Winds' : snap.currentWeather.headline;
    this.weatherSubtitle.textContent =
      snap.quarterIndex === 0
        ? 'Pick a preset or drag allocation sliders, then press Play or Step +1Y.'
        : snap.currentWeather.subtitle;
    this.hudInflation.textContent = `${snap.annualizedInflationPct.toFixed(1)}%/yr`;
    this.hudInflation.style.color = snap.annualizedInflationPct >= 5.5 ? '#fb7185' : '#fbbf24';

    // KPIs
    this.kpiReal.textContent = fmtMoney(snap.realValue);
    this.kpiReal.className = `kpi-value ${snap.realValue >= STARTING_CAPITAL ? 'emerald' : 'crimson'}`;
    this.kpiNominal.textContent = fmtMoney(snap.nominalValue);
    this.kpiCpiSub.textContent = `CPI: ${snap.cpi.toFixed(2)}× (+${snap.cumulativeInflationPct.toFixed(0)}%)`;
    this.kpiReturn.textContent = fmtSignedPct(snap.realReturnPct);
    this.kpiReturn.className = `kpi-value ${snap.realReturnPct >= 0 ? 'emerald' : 'crimson'}`;
    this.kpiDrawdown.textContent = `-${snap.maxDrawdownPct.toFixed(1)}%`;

    // Stage Note
    this.stageNote.innerHTML = `<strong>${stageCfg.label}</strong>${stageCfg.description}`;

    // Presets active state
    for (const [id, btn] of this.presetButtons.entries()) {
      btn.classList.toggle('active', snap.activePresetId === id);
    }

    // Allocation sliders & Pie chart
    for (const key of ASSET_KEYS) {
      const pct = snap.currentAllocation[key];
      this.sliderInputs[key].value = String(pct);
      this.sliderPctLabels[key].textContent = `${pct}%`;
    }
    this.pieRenderer.render(snap.currentAllocation);

    // Dual-line chart
    this.chartRenderer.render(snap);

    // Modals visibility
    const appShell = document.getElementById('app-shell');
    if (appShell) {
      appShell.classList.toggle('title-open', snap.screen === 'title');
    }
    this.titleModal.classList.toggle('hidden', snap.screen !== 'title');
    this.stormModal.classList.toggle('hidden', snap.screen !== 'storm');
    this.reportModal.classList.toggle('hidden', snap.screen !== 'gameover');

    if (snap.screen === 'storm') {
      this.stormBadge.textContent = `⚡ YEAR ${snap.currentWeather.year} · AGE ${Math.floor(
        snap.currentAge
      )} · MARKET STORM`;
      this.stormTitle.textContent = snap.currentWeather.stormTitle ?? 'Market Storm Alert';
      this.stormPrompt.textContent = `${snap.currentWeather.stormPrompt ?? ''} Current real purchasing power: ${fmtMoney(
        snap.realValue
      )}.`;
    }

    if (snap.screen === 'gameover') {
      this.renderReport(snap);
    }

    this.syncWindowGameState();
  }

  private renderReport(snap: SimulationSnapshot): void {
    const stageCfg = LIFE_STAGES[snap.lifeStage];
    this.reportEyebrow.textContent = `20-YEAR OBSERVATORY REPORT · ${stageCfg.shortLabel.toUpperCase()}`;

    let headline = 'Steady Purchasing Power';
    if (snap.realReturnPct >= 90) headline = 'Master of Long-Horizon Compounding!';
    else if (snap.realReturnPct >= 35) headline = 'Strong Inflation-Beating Growth!';
    else if (snap.realReturnPct >= 0) headline = 'Purchasing Power Preserved';
    else headline = 'Purchasing Power Eroded by Storms & Inflation';
    this.reportHeadline.textContent = headline;

    this.repReal.textContent = fmtMoney(snap.realValue);
    this.repReal.className = `kpi-value ${snap.realValue >= STARTING_CAPITAL ? 'emerald' : 'crimson'}`;
    this.repReturn.textContent = fmtSignedPct(snap.realReturnPct);
    this.repReturn.className = `kpi-value ${snap.realReturnPct >= 0 ? 'emerald' : 'crimson'}`;
    this.repNominal.textContent = fmtMoney(snap.nominalValue);
    this.repDrawdown.textContent = `-${snap.maxDrawdownPct.toFixed(1)}%`;

    // Tailored educational takeaway
    const indexBench = snap.benchmarks.find((b) => b.presetId === 'diversified_index');
    const cashBench = snap.benchmarks.find((b) => b.presetId === 'cash_mattress');
    let insight = '';
    if (snap.panicSoldCount > 0) {
      insight = `You panic-sold ${snap.panicSoldCount} time${snap.panicSoldCount > 1 ? 's' : ''}, locking in losses in Cash while markets later recovered. Notice how Cash lost purchasing power to +${snap.cumulativeInflationPct.toFixed(
        0
      )}% cumulative inflation.`;
    } else if (snap.currentAllocation.cash >= 80) {
      insight = `Holding mostly Cash avoided market volatility, but +${snap.cumulativeInflationPct.toFixed(
        0
      )}% cumulative inflation silently eroded your real purchasing power to ${fmtMoney(snap.realValue)}.`;
    } else if (snap.rebalancedCount > 0) {
      insight = `Great discipline! By rebalancing into discounted assets ${snap.rebalancedCount} time${
        snap.rebalancedCount > 1 ? 's' : ''
      } during market storms instead of panic-selling, you harnessed long-term compounding.`;
    } else if (indexBench && cashBench) {
      insight = `Over these 20 years (+${snap.cumulativeInflationPct.toFixed(
        0
      )}% cumulative inflation), a Diversified Index Mix reached ${fmtMoney(
        indexBench.finalReal
      )} real value vs. ${fmtMoney(cashBench.finalReal)} for Cash under a mattress.`;
    }
    this.reportInsight.textContent = insight;

    // Archetype comparison bars (player + 4 archetypes)
    const rows = [
      {
        name: 'Your Portfolio',
        color: '#10b981',
        real: snap.realValue,
        isPlayer: true,
      },
      ...snap.benchmarks.map((b) => ({
        name: b.name,
        color: b.color,
        real: b.finalReal,
        isPlayer: false,
      })),
    ];

    const maxReal = Math.max(STARTING_CAPITAL * 1.2, ...rows.map((r) => r.real));
    this.benchList.innerHTML = '';
    for (const r of rows) {
      const pctWidth = Math.max(4, Math.min(100, (r.real / maxReal) * 100));
      const rowEl = document.createElement('div');
      rowEl.className = `bench-row ${r.isPlayer ? 'player-row' : ''}`;
      rowEl.innerHTML = `
        <span style="font-weight:${r.isPlayer ? '700' : '400'};color:${r.isPlayer ? '#6ee7b7' : '#e2e8f0'}">${r.name}</span>
        <div class="bench-bar-track">
          <div class="bench-bar-fill" style="width:${pctWidth.toFixed(1)}%;background:${r.color}"></div>
        </div>
        <span class="bench-val">${fmtMoney(r.real)}</span>
      `;
      this.benchList.appendChild(rowEl);
    }

    this.btnTryOtherStage.textContent =
      snap.lifeStage === 'age25' ? 'Try Age 60 → 80' : 'Try Age 25 → 45';
  }

  private registerWindowGameHandle(): void {
    const snap = this.sim.getSnapshot();
    window.game = {
      state: {
        screen: snap.screen === 'storm' ? 'playing' : snap.screen,
        score: Math.round(snap.realValue),
        lives: Math.max(0, 3 - snap.panicSoldCount),
        player: {
          age: Math.floor(snap.currentAge),
          realValue: Math.round(snap.realValue),
          nominalValue: Math.round(snap.nominalValue),
          allocation: snap.currentAllocation,
        },
        year: snap.year,
        quarterIndex: snap.quarterIndex,
        regime: snap.currentWeather.regime,
        stormActive: snap.screen === 'storm',
      },
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.ceil(seconds / 0.05));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.sim.tick(dt);
          this.weatherRenderer.updateAndRender(dt);
        }
        this.syncUI();
      },
      pause: () => {
        this.sim.setPlaying(false);
        this.syncUI();
      },
      resume: () => {
        this.sim.setPlaying(true);
        this.syncUI();
      },
      startRun: (stage?: LifeStageId) => {
        this.sim.startFromTitle(stage ?? this.selectedTitleStage);
        this.syncUI();
      },
      chooseStorm: (choice: StormDecisionType) => {
        this.onStormDecision(choice);
      },
      stepYear: () => {
        this.sim.stepOneYear();
        this.syncUI();
      },
    };
  }

  private syncWindowGameState(): void {
    if (!window.game) return;
    const snap = this.sim.getSnapshot();
    window.game.state.screen = snap.screen === 'storm' ? 'playing' : snap.screen;
    window.game.state.score = Math.round(snap.realValue);
    window.game.state.lives = Math.max(0, 3 - snap.panicSoldCount);
    window.game.state.player = {
      age: Math.floor(snap.currentAge),
      realValue: Math.round(snap.realValue),
      nominalValue: Math.round(snap.nominalValue),
      allocation: snap.currentAllocation,
    };
    window.game.state.year = snap.year;
    window.game.state.quarterIndex = snap.quarterIndex;
    window.game.state.regime = snap.currentWeather.regime;
    window.game.state.stormActive = snap.screen === 'storm';
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new PortfolioStormWatchApp();
});
