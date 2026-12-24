import { loadState, saveState } from '@pillowfort/web-kit/platform';
import {
  AuditPhase,
  ChartMode,
  CompletedDealRecord,
  GameStateSnapshot,
  LoanInputs,
  MaintenanceEvent,
  ScenarioId,
} from './types';
import { SCENARIO_ORDER, SCENARIOS } from './scenarios';
import {
  computeAmortization,
  computeAuditGrade,
  formatCurrency,
  formatMonths,
} from './amortization';
import { LedgerChartRenderer } from './chartRenderer';
import { LedgerAudio } from './audio';

class TrueCostLedgerGame {
  private audio = new LedgerAudio();
  private renderer: LedgerChartRenderer;

  private screen: 'title' | 'playing' | 'gameover' = 'title';
  private paused = false;
  private activeScenarioId: ScenarioId = 'sedan';
  private chartMode: ChartMode = 'bars';
  private phase: AuditPhase = 'configuring';

  private inputsByScenario: Record<ScenarioId, LoanInputs> = {
    sedan: { downPct: 8, apr: 8.9, termMonths: 72, extraMonthly: 0 },
    suv: { downPct: 8, apr: 9.4, termMonths: 72, extraMonthly: 0 },
    home: { downPct: 8, apr: 7.4, termMonths: 360, extraMonthly: 0 },
  };

  private completedDeals: Partial<Record<ScenarioId, CompletedDealRecord>> = {};
  private auditProgress = 0;
  private stampTimer = 0;
  private activeEvent: MaintenanceEvent | null = null;
  private eventTriggered = false;
  private currentEmergencyFund = 0;
  private usedCreditPenalty = false;
  private creditPenaltyCost = 0;

  private lastFrameTime = 0;
  private rafId = 0;

  // Cached DOM references
  private titleOverlay = document.getElementById('title-overlay')!;
  private appShell = document.getElementById('app-shell')!;
  private btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private hudTotalSaved = document.getElementById('hud-total-saved')!;
  private scenarioTabsEl = document.getElementById('scenario-tabs')!;

  private assetImage = document.getElementById('asset-image') as HTMLImageElement;
  private assetCategory = document.getElementById('asset-category')!;
  private assetPrice = document.getElementById('asset-price')!;
  private assetTitle = document.getElementById('asset-title')!;
  private budgetCapVal = document.getElementById('budget-cap-val')!;

  private termButtonsEl = document.getElementById('term-buttons')!;
  private valTerm = document.getElementById('val-term')!;
  private sliderDown = document.getElementById('slider-down') as HTMLInputElement;
  private valDown = document.getElementById('val-down')!;
  private emergencyCard = document.getElementById('emergency-card')!;
  private valEmergency = document.getElementById('val-emergency')!;
  private emergencyBarFill = document.getElementById('emergency-bar-fill')!;
  private emergencyHint = document.getElementById('emergency-hint')!;
  private sliderApr = document.getElementById('slider-apr') as HTMLInputElement;
  private valApr = document.getElementById('val-apr')!;
  private sliderExtra = document.getElementById('slider-extra') as HTMLInputElement;
  private valExtra = document.getElementById('val-extra')!;
  private extraImpact = document.getElementById('extra-impact')!;

  private kpiMonthlyCard = document.getElementById('kpi-monthly-card')!;
  private kpiMonthly = document.getElementById('kpi-monthly')!;
  private kpiMonthlySub = document.getElementById('kpi-monthly-sub')!;
  private kpiInterest = document.getElementById('kpi-interest')!;
  private kpiInterestSub = document.getElementById('kpi-interest-sub')!;
  private kpiTotal = document.getElementById('kpi-total')!;
  private kpiTotalSub = document.getElementById('kpi-total-sub')!;
  private kpiPayoff = document.getElementById('kpi-payoff')!;
  private kpiPayoffSub = document.getElementById('kpi-payoff-sub')!;

  private btnModeBars = document.getElementById('btn-mode-bars') as HTMLButtonElement;
  private btnModeWave = document.getElementById('btn-mode-wave') as HTMLButtonElement;
  private auditVerdict = document.getElementById('audit-verdict')!;
  private verdictText = document.getElementById('verdict-text')!;
  private btnLockDeal = document.getElementById('btn-lock-deal') as HTMLButtonElement;

  private eventModal = document.getElementById('event-modal')!;
  private eventTitle = document.getElementById('event-title')!;
  private eventDesc = document.getElementById('event-desc')!;
  private eventCost = document.getElementById('event-cost')!;
  private eventFund = document.getElementById('event-fund')!;
  private btnUseFund = document.getElementById('btn-use-fund') as HTMLButtonElement;
  private btnUseCredit = document.getElementById('btn-use-credit') as HTMLButtonElement;

  private summaryModal = document.getElementById('summary-modal')!;
  private summaryTitle = document.getElementById('summary-title')!;
  private summarySubtitle = document.getElementById('summary-subtitle')!;
  private summaryGrade = document.getElementById('summary-grade')!;
  private sumSaved = document.getElementById('sum-saved')!;
  private sumTotal = document.getElementById('sum-total')!;
  private sumTime = document.getElementById('sum-time')!;
  private sumFund = document.getElementById('sum-fund')!;
  private summaryTakeaway = document.getElementById('summary-takeaway')!;
  private btnRetryDeal = document.getElementById('btn-retry-deal') as HTMLButtonElement;
  private btnNextDeal = document.getElementById('btn-next-deal') as HTMLButtonElement;

  constructor() {
    const bgCanvas = document.getElementById('bg-canvas') as HTMLCanvasElement;
    const chartCanvas = document.getElementById('chart-canvas') as HTMLCanvasElement;
    const tooltipEl = document.getElementById('chart-tooltip')!;
    this.renderer = new LedgerChartRenderer(bgCanvas, chartCanvas, tooltipEl);

    this.bindEvents();
    this.buildScenarioTabs();
    this.loadScenario('sedan', false);
    this.hydrateSavedProgress();
    this.registerWindowHandle();

    window.addEventListener('resize', () => this.renderer.resize());
    document.fonts?.ready.then(() => {
      this.renderer.resize();
      this.refreshUI();
    });

    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  private async hydrateSavedProgress(): Promise<void> {
    try {
      const saved = await loadState<Partial<Record<ScenarioId, CompletedDealRecord>>>(
        'tcl_completed_deals_v1',
        {}
      );
      if (saved && typeof saved === 'object') {
        this.completedDeals = saved;
        this.buildScenarioTabs();
        this.updateTotalSavedHud();
      }
    } catch {
      // Ignore storage errors gracefully
    }
  }

  private persistProgress(): void {
    saveState('tcl_completed_deals_v1', this.completedDeals).catch(() => {});
  }

  private bindEvents(): void {
    const startGame = () => {
      if (this.screen !== 'title') return;
      this.audio.unlockAndStart();
      this.audio.playClick();
      this.screen = 'playing';
      this.titleOverlay.hidden = true;
      this.appShell.hidden = false;
      this.appShell.setAttribute('aria-hidden', 'false');
      this.renderer.resize();
      this.refreshUI();
    };

    this.btnStart.addEventListener('click', startGame);
    window.addEventListener('keydown', (e) => {
      if (this.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startGame();
      }
    });

    this.btnMute.addEventListener('click', () => {
      this.audio.unlockAndStart();
      const muted = this.audio.toggleMute();
      this.btnMute.textContent = muted ? '🔇' : '🔊';
    });

    // Presets
    document.querySelectorAll<HTMLButtonElement>('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.phase !== 'configuring') return;
        this.audio.unlockAndStart();
        this.audio.playClick();
        const presetId = btn.dataset.preset as 'trap' | 'balanced' | 'smart';
        const scenario = SCENARIOS[this.activeScenarioId];
        const preset = scenario.presets.find((p) => p.id === presetId);
        if (!preset) return;
        this.inputsByScenario[this.activeScenarioId] = {
          downPct: preset.downPct,
          apr: preset.apr,
          termMonths: preset.termMonths,
          extraMonthly: preset.extraMonthly,
        };
        this.syncControlsFromInputs();
        this.refreshUI();
      });
    });

    // Sliders
    this.sliderDown.addEventListener('input', () => {
      if (this.phase !== 'configuring') return;
      this.audio.unlockAndStart();
      this.audio.playTick();
      this.inputsByScenario[this.activeScenarioId].downPct = Number(this.sliderDown.value);
      this.refreshUI();
    });

    this.sliderApr.addEventListener('input', () => {
      if (this.phase !== 'configuring') return;
      this.audio.unlockAndStart();
      this.audio.playTick();
      this.inputsByScenario[this.activeScenarioId].apr = Number(this.sliderApr.value);
      this.refreshUI();
    });

    this.sliderExtra.addEventListener('input', () => {
      if (this.phase !== 'configuring') return;
      this.audio.unlockAndStart();
      this.audio.playTick();
      this.inputsByScenario[this.activeScenarioId].extraMonthly = Number(this.sliderExtra.value);
      this.refreshUI();
    });

    // Chart mode toggle
    this.btnModeBars.addEventListener('click', () => {
      this.audio.unlockAndStart();
      this.audio.playClick();
      this.chartMode = 'bars';
      this.btnModeBars.classList.add('active');
      this.btnModeWave.classList.remove('active');
      this.refreshUI();
    });

    this.btnModeWave.addEventListener('click', () => {
      this.audio.unlockAndStart();
      this.audio.playClick();
      this.chartMode = 'wave';
      this.btnModeWave.classList.add('active');
      this.btnModeBars.classList.remove('active');
      this.refreshUI();
    });

    // Lock & Run Audit
    this.btnLockDeal.addEventListener('click', () => {
      this.audio.unlockAndStart();
      this.startAuditRun();
    });

    // Maintenance Event choices
    this.btnUseFund.addEventListener('click', () => {
      if (this.phase !== 'event' || !this.activeEvent) return;
      this.audio.playFundUse();
      this.currentEmergencyFund = Math.max(0, this.currentEmergencyFund - this.activeEvent.cost);
      this.eventModal.hidden = true;
      this.phase = 'auditing';
      this.refreshUI();
    });

    this.btnUseCredit.addEventListener('click', () => {
      if (this.phase !== 'event' || !this.activeEvent) return;
      this.audio.playWarn();
      this.usedCreditPenalty = true;
      this.creditPenaltyCost = Math.round(this.activeEvent.cost * 0.22);
      this.eventModal.hidden = true;
      this.phase = 'auditing';
      this.refreshUI();
    });

    // Summary actions
    this.btnRetryDeal.addEventListener('click', () => {
      this.audio.playClick();
      this.summaryModal.hidden = true;
      this.resetPhase();
      this.refreshUI();
    });

    this.btnNextDeal.addEventListener('click', () => {
      this.audio.playClick();
      this.summaryModal.hidden = true;
      const idx = SCENARIO_ORDER.indexOf(this.activeScenarioId);
      const nextId = SCENARIO_ORDER[(idx + 1) % SCENARIO_ORDER.length];
      this.loadScenario(nextId, true);
    });
  }

  private buildScenarioTabs(): void {
    this.scenarioTabsEl.innerHTML = '';
    for (const id of SCENARIO_ORDER) {
      const s = SCENARIOS[id];
      const done = Boolean(this.completedDeals[id]);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tab-btn${id === this.activeScenarioId ? ' active' : ''}${done ? ' completed' : ''}`;
      btn.innerHTML = `${done ? '<span class="tab-check">✓</span>' : ''}${s.shortLabel}`;
      btn.addEventListener('click', () => {
        this.audio.unlockAndStart();
        this.audio.playClick();
        this.loadScenario(id, true);
      });
      this.scenarioTabsEl.appendChild(btn);
    }
  }

  public loadScenario(id: ScenarioId, clearModals: boolean): void {
    this.activeScenarioId = id;
    if (clearModals) {
      this.eventModal.hidden = true;
      this.summaryModal.hidden = true;
    }
    this.resetPhase();

    const scenario = SCENARIOS[id];
    this.assetImage.src = scenario.imagePath;
    this.assetImage.alt = scenario.title;
    this.assetCategory.textContent = scenario.category;
    this.assetPrice.textContent = formatCurrency(scenario.assetPrice);
    this.assetTitle.textContent = scenario.title;
    this.budgetCapVal.textContent = `${formatCurrency(scenario.monthlyBudgetCap)}/mo`;

    // Update preset labels
    document.querySelectorAll<HTMLButtonElement>('.preset-btn').forEach((btn) => {
      const pId = btn.dataset.preset as 'trap' | 'balanced' | 'smart';
      const p = scenario.presets.find((item) => item.id === pId);
      if (p) btn.textContent = p.label;
    });

    // Configure slider bounds
    this.sliderDown.min = String(scenario.minDownPct);
    this.sliderDown.max = String(scenario.maxDownPct);
    this.sliderDown.step = '1';

    this.sliderApr.min = String(scenario.minApr);
    this.sliderApr.max = String(scenario.maxApr);
    this.sliderApr.step = '0.1';

    this.sliderExtra.min = '0';
    this.sliderExtra.max = String(scenario.maxExtraMonthly);
    this.sliderExtra.step = String(scenario.extraStep);

    // Build term buttons
    this.termButtonsEl.innerHTML = '';
    const isMortgage = scenario.category === 'MORTGAGE';
    for (const term of scenario.termOptions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `term-btn${term === scenario.trapTermMonths ? ' trap-term' : ''}`;
      btn.dataset.term = String(term);
      btn.textContent = isMortgage ? `${term / 12} yr` : `${term} mo`;
      btn.addEventListener('click', () => {
        if (this.phase !== 'configuring') return;
        this.audio.unlockAndStart();
        this.audio.playClick();
        this.inputsByScenario[this.activeScenarioId].termMonths = term;
        this.syncControlsFromInputs();
        this.refreshUI();
      });
      this.termButtonsEl.appendChild(btn);
    }

    this.syncControlsFromInputs();
    this.buildScenarioTabs();
    this.refreshUI();
  }

  private resetPhase(): void {
    this.phase = 'configuring';
    this.auditProgress = 0;
    this.stampTimer = 0;
    this.activeEvent = null;
    this.eventTriggered = false;
    this.usedCreditPenalty = false;
    this.creditPenaltyCost = 0;
    this.renderer.clearStamp();
    this.setControlsDisabled(false);
  }

  private setControlsDisabled(disabled: boolean): void {
    this.sliderDown.disabled = disabled;
    this.sliderApr.disabled = disabled;
    this.sliderExtra.disabled = disabled;
    this.termButtonsEl.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
      b.disabled = disabled;
    });
    document.querySelectorAll<HTMLButtonElement>('.preset-btn').forEach((b) => {
      b.disabled = disabled;
    });
  }

  private syncControlsFromInputs(): void {
    const inputs = this.inputsByScenario[this.activeScenarioId];
    this.sliderDown.value = String(inputs.downPct);
    this.sliderApr.value = String(inputs.apr);
    this.sliderExtra.value = String(inputs.extraMonthly);
    this.termButtonsEl.querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.term) === inputs.termMonths);
    });
  }

  private refreshUI(): void {
    const scenario = SCENARIOS[this.activeScenarioId];
    const inputs = this.inputsByScenario[this.activeScenarioId];
    const res = computeAmortization(scenario, inputs);
    const isMortgage = scenario.category === 'MORTGAGE';

    if (this.phase === 'configuring') {
      this.currentEmergencyFund = res.remainingEmergencyFund;
    }

    // Control readouts
    this.valTerm.textContent = isMortgage
      ? `${inputs.termMonths / 12} years (${inputs.termMonths} mo)`
      : `${inputs.termMonths} months`;
    this.valDown.textContent = `${formatCurrency(res.downPayment)} (${inputs.downPct}%)`;
    this.valApr.textContent = `${inputs.apr.toFixed(1)}%`;
    this.valExtra.textContent = `+${formatCurrency(inputs.extraMonthly)} / mo`;

    if (res.monthsSaved > 0) {
      this.extraImpact.textContent = `Erases ${formatMonths(res.monthsSaved, isMortgage)} of debt early!`;
      this.extraImpact.style.color = 'var(--emerald)';
    } else {
      this.extraImpact.textContent = 'Add extra principal to erase months & interest early.';
      this.extraImpact.style.color = 'var(--ink-muted)';
    }

    // Emergency fund bar
    const fundPct = Math.max(0, Math.min(100, (this.currentEmergencyFund / scenario.liquidCash) * 100));
    const isLowFund = this.currentEmergencyFund < scenario.recommendedBuffer;
    this.valEmergency.textContent = formatCurrency(this.currentEmergencyFund);
    this.emergencyBarFill.style.width = `${fundPct}%`;
    this.emergencyCard.classList.toggle('low', isLowFund);
    this.emergencyHint.textContent = isLowFund
      ? `Low reserve! Keep at least ${formatCurrency(scenario.recommendedBuffer)} for surprise repairs.`
      : `Healthy cash buffer from ${formatCurrency(scenario.liquidCash)} liquid savings.`;

    // KPI Cards
    this.kpiMonthly.textContent = formatCurrency(res.totalMonthlyPayment);
    this.kpiMonthlyCard.classList.toggle('over-budget', !res.withinBudget);
    this.kpiMonthlyCard.classList.toggle('under-budget', res.withinBudget);
    this.kpiMonthlySub.textContent = res.withinBudget
      ? `${formatCurrency(res.budgetDelta)} under cap`
      : `Over cap by ${formatCurrency(-res.budgetDelta)}!`;

    this.kpiInterest.textContent = formatCurrency(res.totalInterest);
    if (res.interestSavedVsTrap > 25) {
      this.kpiInterestSub.textContent = `Saves ${formatCurrency(res.interestSavedVsTrap)} vs trap`;
    } else if (res.interestSavedVsTrap < -25) {
      this.kpiInterestSub.textContent = `+${formatCurrency(-res.interestSavedVsTrap)} more than trap`;
    } else {
      this.kpiInterestSub.textContent = 'Trap baseline';
    }

    this.kpiTotal.textContent = formatCurrency(res.trueTotalCost + this.creditPenaltyCost);
    this.kpiTotalSub.textContent = `Loan: ${formatCurrency(res.loanAmount)}`;

    this.kpiPayoff.textContent = formatMonths(res.payoffMonths, isMortgage);
    this.kpiPayoffSub.textContent =
      res.monthsSaved > 0
        ? `${formatMonths(res.monthsSaved, isMortgage)} erased`
        : `${(res.payoffMonths / 12).toFixed(1)} years`;

    // Audit Verdict & CTA button
    if (!res.withinBudget) {
      this.auditVerdict.className = 'verdict-box warn';
      this.verdictText.textContent = `Monthly payment exceeds ${formatCurrency(scenario.monthlyBudgetCap)} cap. Lower APR, trim extra principal, or adjust down payment.`;
      this.btnLockDeal.disabled = true;
      this.btnLockDeal.textContent = 'OVER BUDGET CAP';
    } else if (this.phase === 'auditing' || this.phase === 'event') {
      this.auditVerdict.className = 'verdict-box good';
      this.verdictText.textContent = 'Running amortization audit timeline...';
      this.btnLockDeal.disabled = true;
      this.btnLockDeal.textContent = 'AUDITING...';
    } else if (this.phase === 'stamped' || this.phase === 'summary') {
      this.auditVerdict.className = 'verdict-box good';
      this.verdictText.textContent = 'Ledger cleared and stamped PAID IN FULL!';
      this.btnLockDeal.disabled = true;
      this.btnLockDeal.textContent = 'PAID IN FULL';
    } else {
      this.btnLockDeal.disabled = false;
      this.btnLockDeal.textContent = 'LOCK & RUN AUDIT';
      if (res.interestSavedVsTrap > 500) {
        this.auditVerdict.className = 'verdict-box good';
        this.verdictText.textContent = `Smart deal! Saving ${formatCurrency(res.interestSavedVsTrap)} in interest vs. the ${isMortgage ? '30-yr' : '72-mo'} trap.`;
      } else {
        this.auditVerdict.className = 'verdict-box';
        this.verdictText.textContent = `Within budget. Try shortening the term or adding extra principal to slash interest!`;
      }
    }

    this.updateTotalSavedHud();

    // Feed renderer
    this.renderer.setData(
      res,
      this.chartMode,
      isMortgage,
      this.auditProgress,
      this.phase === 'auditing' || this.phase === 'event'
    );
  }

  private updateTotalSavedHud(): void {
    let total = 0;
    for (const key of SCENARIO_ORDER) {
      const rec = this.completedDeals[key];
      if (rec && rec.interestSaved > 0) total += rec.interestSaved;
    }
    this.hudTotalSaved.textContent = formatCurrency(total);
  }

  public startAuditRun(): void {
    if (this.phase !== 'configuring') return;
    const scenario = SCENARIOS[this.activeScenarioId];
    const inputs = this.inputsByScenario[this.activeScenarioId];
    const res = computeAmortization(scenario, inputs);

    if (!res.withinBudget) {
      this.audio.playWarn();
      return;
    }

    this.audio.playClick();
    this.phase = 'auditing';
    this.auditProgress = 0.01;
    this.eventTriggered = false;
    this.usedCreditPenalty = false;
    this.creditPenaltyCost = 0;
    this.currentEmergencyFund = res.remainingEmergencyFund;
    this.activeEvent = scenario.events[Math.floor(Math.random() * scenario.events.length)];
    this.setControlsDisabled(true);
    this.refreshUI();
  }

  private triggerMaintenanceEvent(): void {
    if (!this.activeEvent) return;
    this.phase = 'event';
    this.eventTriggered = true;
    this.audio.playAlert();

    const canCover = this.currentEmergencyFund >= this.activeEvent.cost;
    this.eventTitle.textContent = this.activeEvent.title;
    this.eventDesc.textContent = canCover
      ? this.activeEvent.description
      : `${this.activeEvent.description} Your emergency fund is too low to cover this bill in cash!`;
    this.eventCost.textContent = formatCurrency(this.activeEvent.cost);
    this.eventFund.textContent = formatCurrency(this.currentEmergencyFund);

    this.btnUseFund.hidden = !canCover;
    this.btnUseCredit.hidden = canCover;
    this.eventModal.hidden = false;
    this.refreshUI();
  }

  private completeAuditWithStamp(): void {
    this.phase = 'stamped';
    this.auditProgress = 1;
    this.stampTimer = 0;
    this.audio.playStamp();
    this.renderer.triggerPaidStamp();

    const scenario = SCENARIOS[this.activeScenarioId];
    const inputs = this.inputsByScenario[this.activeScenarioId];
    const res = computeAmortization(scenario, inputs);
    const grade = computeAuditGrade(
      { ...res, remainingEmergencyFund: this.currentEmergencyFund },
      scenario,
      this.usedCreditPenalty
    );

    const effectiveSaved = Math.round(res.interestSavedVsTrap - this.creditPenaltyCost);
    const prev = this.completedDeals[this.activeScenarioId];
    if (!prev || effectiveSaved >= prev.interestSaved) {
      this.completedDeals[this.activeScenarioId] = {
        scenarioId: this.activeScenarioId,
        interestSaved: Math.max(0, effectiveSaved),
        trueTotalCost: Math.round(res.trueTotalCost + this.creditPenaltyCost),
        monthsSaved: res.monthsSaved,
        grade,
        remainingFund: this.currentEmergencyFund,
        usedCreditPenalty: this.usedCreditPenalty,
      };
      this.persistProgress();
    }

    this.buildScenarioTabs();
    this.refreshUI();
  }

  private openSummaryModal(): void {
    this.phase = 'summary';
    const scenario = SCENARIOS[this.activeScenarioId];
    const inputs = this.inputsByScenario[this.activeScenarioId];
    const res = computeAmortization(scenario, inputs);
    const isMortgage = scenario.category === 'MORTGAGE';
    const grade = computeAuditGrade(
      { ...res, remainingEmergencyFund: this.currentEmergencyFund },
      scenario,
      this.usedCreditPenalty
    );
    const netSaved = Math.round(res.interestSavedVsTrap - this.creditPenaltyCost);

    this.summaryTitle.textContent = scenario.title;
    this.summarySubtitle.textContent = this.usedCreditPenalty
      ? 'Paid Off — Emergency Reserve Was Too Low'
      : 'Paid Off — Budget & Cash Flow Protected';
    this.summaryGrade.textContent = grade;
    this.sumSaved.textContent = netSaved >= 0 ? `+${formatCurrency(netSaved)}` : formatCurrency(netSaved);
    this.sumSaved.className = `mono ${netSaved >= 0 ? 'text-emerald' : 'text-coral'}`;
    this.sumTotal.textContent = formatCurrency(res.trueTotalCost + this.creditPenaltyCost);
    this.sumTime.textContent =
      res.monthsSaved > 0 ? formatMonths(res.monthsSaved, isMortgage) : 'On schedule';
    this.sumFund.textContent = formatCurrency(this.currentEmergencyFund);

    if (this.usedCreditPenalty) {
      this.summaryTakeaway.textContent = `Because the down payment left too little in your Emergency Fund, the surprise repair required a high-interest credit card (+${formatCurrency(this.creditPenaltyCost)} penalty). Balance your down payment with a cash buffer!`;
    } else if (netSaved > 500) {
      this.summaryTakeaway.textContent = `Excellent audit! You dodged the stretched ${isMortgage ? '30-year' : '72-month'} trap, saved ${formatCurrency(netSaved)} in interest, and absorbed the surprise repair smoothly from your Emergency Fund.`;
    } else {
      this.summaryTakeaway.textContent = `You cleared the debt within budget and handled the surprise repair. Try shortening the term or adding extra monthly principal to erase even more interest!`;
    }

    const allDone = SCENARIO_ORDER.every((id) => Boolean(this.completedDeals[id]));
    this.btnNextDeal.textContent = allDone ? 'Audit Another Deal →' : 'Next Deal →';
    this.summaryModal.hidden = false;
  }

  public step(dt: number): void {
    const clamped = Math.min(0.1, Math.max(0, dt));

    if (this.phase === 'auditing') {
      this.auditProgress += clamped * 0.42; // ~2.4s full timeline sweep
      if (!this.eventTriggered && this.activeEvent && this.auditProgress >= this.activeEvent.triggerProgress) {
        this.auditProgress = this.activeEvent.triggerProgress;
        this.triggerMaintenanceEvent();
      } else if (this.auditProgress >= 1) {
        this.completeAuditWithStamp();
      } else {
        const scenario = SCENARIOS[this.activeScenarioId];
        const inputs = this.inputsByScenario[this.activeScenarioId];
        const res = computeAmortization(scenario, inputs);
        this.renderer.setData(res, this.chartMode, scenario.category === 'MORTGAGE', this.auditProgress, true);
      }
    } else if (this.phase === 'stamped') {
      this.stampTimer += clamped;
      if (this.stampTimer >= 1.15) {
        this.openSummaryModal();
      }
    }

    this.renderer.update(clamped);
  }

  private loop(now: number): void {
    const dt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    if (!this.paused) {
      this.step(dt);
    }
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  private getSnapshot(): GameStateSnapshot {
    const scenario = SCENARIOS[this.activeScenarioId];
    const inputs = this.inputsByScenario[this.activeScenarioId];
    const res = computeAmortization(scenario, inputs);
    let score = 0;
    let dealsCompleted = 0;
    for (const id of SCENARIO_ORDER) {
      const rec = this.completedDeals[id];
      if (rec) {
        dealsCompleted += 1;
        score += rec.interestSaved;
      }
    }
    return {
      screen: this.screen,
      score,
      lives: 3,
      activeScenario: this.activeScenarioId,
      phase: this.phase,
      chartMode: this.chartMode,
      dealsCompleted,
      withinBudget: res.withinBudget,
      totalInterest: Math.round(res.totalInterest),
      trueTotalCost: Math.round(res.trueTotalCost),
      emergencyFund: this.currentEmergencyFund,
      auditProgress: Number(this.auditProgress.toFixed(3)),
      player: {
        scenarioId: this.activeScenarioId,
        downPct: inputs.downPct,
        apr: inputs.apr,
        termMonths: inputs.termMonths,
        extraMonthly: inputs.extraMonthly,
      },
    };
  }

  private registerWindowHandle(): void {
    const self = this;
    window.game = {
      get state() {
        return self.getSnapshot();
      },
      sim(seconds: number) {
        const steps = Math.max(1, Math.ceil(seconds / 0.016));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          self.step(dt);
        }
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
        self.lastFrameTime = performance.now();
      },
      selectScenario(id: ScenarioId) {
        self.loadScenario(id, true);
      },
      triggerAudit() {
        self.startAuditRun();
      },
    };
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new TrueCostLedgerGame();
});
