import {
  ANNUAL_BUDGET,
  INSURANCE_TIERS,
  TIER_ORDER,
  YEAR_SCENARIOS,
  computeFinalSummary,
  formatMoney,
  getBudgetSplit,
} from './data';
import {
  GameStateSnapshot,
  MicroEvent,
  RiskLevel,
  TierId,
  YearBreakdown,
} from './types';

export interface UICallbacks {
  onStart: () => void;
  onSelectTier: (tier: TierId) => void;
  onChangeAlloc: (pct: number) => void;
  onSelectForecast: (risk: RiskLevel) => void;
  onSimulateYear: () => void;
  onMicroChoice: (useSavings: boolean) => void;
  onNextYear: () => void;
  onPlayAgain: () => void;
  onToggleMute: () => void;
}

export class DashboardUI {
  private callbacks: UICallbacks;

  private titleOverlay = document.getElementById('title-overlay')!;
  private btnStart = document.getElementById('btn-start-game') as HTMLButtonElement;
  private hudTop = document.getElementById('hud-top')!;
  private workspaceRow = document.getElementById('workspace-row')!;
  private simBanner = document.getElementById('sim-status-banner')!;

  private hudYear = document.getElementById('hud-year')!;
  private hudShieldLabel = document.getElementById('hud-shield-label')!;
  private hudShieldFill = document.getElementById('hud-shield-fill')!;
  private hudSavings = document.getElementById('hud-savings')!;
  private hudDebt = document.getElementById('hud-debt')!;
  private hudScore = document.getElementById('hud-score')!;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;

  private tierYearTag = document.getElementById('tier-year-tag')!;
  private tierList = document.getElementById('tier-list')!;

  private outlookTitle = document.getElementById('outlook-title')!;
  private outlookText = document.getElementById('outlook-text')!;
  private strainWarning = document.getElementById('strain-warning')!;
  private budgetPremium = document.getElementById('budget-premium')!;
  private budgetDeposit = document.getElementById('budget-deposit')!;
  private budgetProjected = document.getElementById('budget-projected')!;
  private budgetCushion = document.getElementById('budget-cushion')!;

  private allocSlider = document.getElementById('alloc-slider') as HTMLInputElement;
  private allocPctLabel = document.getElementById('alloc-pct-label')!;
  private btnAllocDown = document.getElementById('btn-alloc-down') as HTMLButtonElement;
  private btnAllocUp = document.getElementById('btn-alloc-up') as HTMLButtonElement;
  private forecastRow = document.getElementById('forecast-row')!;
  private btnSimAction = document.getElementById('sim-action-btn') as HTMLButtonElement;

  // Modals
  private modalMicro = document.getElementById('modal-micro')!;
  private microKicker = document.getElementById('micro-kicker')!;
  private microTitle = document.getElementById('micro-title')!;
  private microDesc = document.getElementById('micro-desc')!;
  private microCost = document.getElementById('micro-cost')!;
  private microSavings = document.getElementById('micro-savings')!;
  private microOpt1Sub = document.getElementById('micro-opt1-sub')!;
  private btnMicroSavings = document.getElementById('btn-micro-savings') as HTMLButtonElement;
  private btnMicroCredit = document.getElementById('btn-micro-credit') as HTMLButtonElement;

  private modalYear = document.getElementById('modal-year')!;
  private yrKicker = document.getElementById('yr-kicker')!;
  private yrTitle = document.getElementById('yr-title')!;
  private yrSummaryNote = document.getElementById('yr-summary-note')!;
  private yrMathTable = document.getElementById('yr-math-table')!;
  private yrBadges = document.getElementById('yr-badges')!;
  private btnNextYear = document.getElementById('btn-next-year') as HTMLButtonElement;

  private modalEnd = document.getElementById('modal-end')!;
  private endGrade = document.getElementById('end-grade')!;
  private endTotalCost = document.getElementById('end-total-cost')!;
  private endScore = document.getElementById('end-score')!;
  private endSavings = document.getElementById('end-savings')!;
  private endBonuses = document.getElementById('end-bonuses')!;
  private endCompTable = document.getElementById('end-comp-table')!;
  private btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;

  private tierCards: Map<TierId, HTMLButtonElement> = new Map();

  constructor(callbacks: UICallbacks) {
    this.callbacks = callbacks;
    this.buildTierCards();
    this.bindEvents();
  }

  private buildTierCards(): void {
    this.tierList.innerHTML = '';
    for (const id of TIER_ORDER) {
      const t = INSURANCE_TIERS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tier-card';
      btn.dataset.tier = id;
      btn.innerHTML = `
        <div class="tier-header">
          <div class="tier-name-wrap">
            <span class="tier-dot ${id}"></span>
            <span class="tier-name">${t.name}</span>
          </div>
          <span class="tier-premium num">${formatMoney(t.annualPremium)}/yr</span>
        </div>
        <div class="tier-stats">
          <div class="tier-stat-item"><span class="tier-stat-k">Deduct</span><span class="num">${formatMoney(t.deductible)}</span></div>
          <div class="tier-stat-item"><span class="tier-stat-k">OOP Max</span><span class="num">${formatMoney(t.oopMax)}</span></div>
          <div class="tier-stat-item"><span class="tier-stat-k">Copay</span><span class="num">${formatMoney(t.copay)}</span></div>
          <div class="tier-stat-item"><span class="tier-stat-k">Coinsur</span><span class="num">${Math.round(t.coinsuranceRate * 100)}%</span></div>
        </div>
        <div class="tier-badge hidden">Coverage Gap — Locked</div>
      `;
      btn.addEventListener('click', () => {
        if (!btn.disabled) this.callbacks.onSelectTier(id);
      });
      this.tierList.appendChild(btn);
      this.tierCards.set(id, btn);
    }
  }

  private bindEvents(): void {
    this.btnStart.addEventListener('click', () => this.callbacks.onStart());
    this.btnMute.addEventListener('click', () => this.callbacks.onToggleMute());

    this.allocSlider.addEventListener('input', () => {
      this.callbacks.onChangeAlloc(Number(this.allocSlider.value));
    });
    this.btnAllocDown.addEventListener('click', () => {
      const next = Math.max(0, Number(this.allocSlider.value) - 10);
      this.callbacks.onChangeAlloc(next);
    });
    this.btnAllocUp.addEventListener('click', () => {
      const next = Math.min(100, Number(this.allocSlider.value) + 10);
      this.callbacks.onChangeAlloc(next);
    });

    this.forecastRow.querySelectorAll<HTMLButtonElement>('.forecast-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const risk = btn.dataset.risk as RiskLevel;
        if (risk) this.callbacks.onSelectForecast(risk);
      });
    });

    this.btnSimAction.addEventListener('click', () => this.callbacks.onSimulateYear());
    this.btnMicroSavings.addEventListener('click', () => this.callbacks.onMicroChoice(true));
    this.btnMicroCredit.addEventListener('click', () => this.callbacks.onMicroChoice(false));
    this.btnNextYear.addEventListener('click', () => this.callbacks.onNextYear());
    this.btnPlayAgain.addEventListener('click', () => this.callbacks.onPlayAgain());
  }

  public setMutedLabel(muted: boolean): void {
    this.btnMute.textContent = muted ? '🔇 Muted' : '🔊 Sound';
  }

  public setSimBanner(text: string | null): void {
    if (!text) {
      this.simBanner.classList.add('hidden');
    } else {
      this.simBanner.textContent = text;
      this.simBanner.classList.remove('hidden');
    }
  }

  public renderState(state: GameStateSnapshot): void {
    const isTitle = state.phase === 'title';
    const isPlanning = state.phase === 'planning';
    const isSim = state.phase === 'simulating';

    this.titleOverlay.classList.toggle('hidden', !isTitle);
    this.hudTop.classList.toggle('hidden', isTitle);
    this.workspaceRow.classList.toggle('hidden', !isPlanning);

    if (!isSim) {
      this.simBanner.classList.add('hidden');
    }

    if (state.phase !== 'micro_event') {
      this.modalMicro.classList.add('hidden');
    }
    if (state.phase !== 'year_summary') {
      this.modalYear.classList.add('hidden');
    }
    if (state.phase !== 'gameover') {
      this.modalEnd.classList.add('hidden');
    }

    // Update Top HUD
    const scenario = YEAR_SCENARIOS[state.year - 1];
    this.hudYear.textContent = `Year ${state.year} / 3`;
    this.hudSavings.textContent = formatMoney(state.savings);
    this.hudSavings.className = `hud-value num ${state.savings >= 1000 ? 'good' : 'warn'}`;
    this.hudDebt.textContent = formatMoney(state.debt);
    this.hudDebt.className = `hud-value num ${state.debt > 0 ? 'danger' : ''}`;
    this.hudScore.textContent = `${state.score}`;

    // Shield Meter = Projected Emergency Savings / Active Deductible
    const tier = INSURANCE_TIERS[state.selectedTier];
    const split = getBudgetSplit(state.selectedTier, state.allocPct);
    const projectedFund = state.savings + split.deposit;
    const shieldPct = Math.min(100, Math.round((projectedFund / Math.max(1, tier.deductible)) * 100));
    this.hudShieldLabel.textContent = `Shield Buffer: ${shieldPct}% of Deductible`;
    this.hudShieldFill.style.width = `${Math.max(6, shieldPct)}%`;
    this.hudShieldFill.className = `meter-fill ${
      state.debt > 0 || shieldPct < 45 ? 'danger' : shieldPct < 85 ? 'warn' : ''
    }`;

    // Update Left Tier Cards
    this.tierYearTag.textContent = `YR ${state.year}`;
    const maxIdx = TIER_ORDER.indexOf(state.maxAllowedTier);
    for (let i = 0; i < TIER_ORDER.length; i++) {
      const id = TIER_ORDER[i];
      const card = this.tierCards.get(id)!;
      const locked = i > maxIdx;
      card.disabled = locked;
      card.classList.toggle('locked', locked);
      card.classList.toggle('selected', id === state.selectedTier);
      const badge = card.querySelector('.tier-badge')!;
      badge.classList.toggle('hidden', !locked);
    }

    // Update Right Workbench Panel
    this.outlookTitle.textContent = `Year ${state.year}: ${scenario.name}`;
    this.outlookText.textContent = scenario.outlookHint;

    if (state.debt > 0 || maxIdx < 2) {
      this.strainWarning.classList.remove('hidden');
      this.strainWarning.textContent =
        maxIdx < 2
          ? `Coverage Gap Active: High debt (${formatMoney(state.debt)}) limits you to ${INSURANCE_TIERS[state.maxAllowedTier].name} or lower until reserves recover.`
          : `Financial Strain: ${formatMoney(state.debt)} debt accruing 22% APR. Build liquid savings!`;
    } else {
      this.strainWarning.classList.add('hidden');
    }

    this.budgetPremium.textContent = formatMoney(split.premium);
    this.budgetDeposit.textContent = `+${formatMoney(split.deposit)}`;
    this.budgetProjected.textContent = formatMoney(projectedFund);
    this.budgetCushion.textContent = formatMoney(split.cushion);

    this.allocSlider.value = String(state.allocPct);
    this.allocPctLabel.textContent = `${state.allocPct}% of ${formatMoney(ANNUAL_BUDGET - split.premium)}`;

    this.forecastRow.querySelectorAll<HTMLButtonElement>('.forecast-btn').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.risk === state.forecast);
    });

    this.btnSimAction.textContent = `Simulate Year ${state.year}`;
  }

  public showMicroEvent(event: MicroEvent, currentSavings: number, year: number): void {
    this.microKicker.textContent = `Year ${year} · Month ${event.month} Pop-Up Event`;
    this.microTitle.textContent = event.title;
    this.microDesc.textContent = event.description;
    this.microCost.textContent = formatMoney(event.cost);
    this.microSavings.textContent = formatMoney(currentSavings);

    if (currentSavings >= event.cost) {
      this.microOpt1Sub.textContent = `Leaves ${formatMoney(currentSavings - event.cost)} liquid — zero debt.`;
    } else {
      const shortfall = event.cost - currentSavings;
      this.microOpt1Sub.textContent = `Drains savings and leaves ${formatMoney(shortfall)} shortfall in debt.`;
    }

    this.modalMicro.classList.remove('hidden');
  }

  public showYearBreakdown(breakdown: YearBreakdown): void {
    const tier = INSURANCE_TIERS[breakdown.tierId];
    const scenario = YEAR_SCENARIOS[breakdown.year - 1];

    this.yrKicker.textContent = `Year ${breakdown.year} Statement · ${tier.name}`;
    this.yrTitle.textContent = `${scenario.name} — Cost Breakdown`;
    this.yrSummaryNote.textContent =
      breakdown.totalInsurerPaid > 0
        ? `Total billed claims reached ${formatMoney(breakdown.totalBilled)}. Your ${tier.name} shield absorbed ${formatMoney(breakdown.totalInsurerPaid)}${breakdown.oopCappedAtMax ? ' (Out-of-Pocket Max reached!)' : ''}.`
        : `A calm year with ${formatMoney(breakdown.totalBilled)} in routine care billed.`;

    this.yrMathTable.innerHTML = `
      <tr><td>Total Claims Billed</td><td>${formatMoney(breakdown.totalBilled)}</td></tr>
      <tr class="shield-row"><td>Insurance Shield Paid</td><td>−${formatMoney(breakdown.totalInsurerPaid)}</td></tr>
      <tr><td>Annual Policy Premium</td><td>${formatMoney(breakdown.annualPremium)}</td></tr>
      <tr><td>Deductible Paid</td><td>${formatMoney(breakdown.deductiblePaid)}</td></tr>
      <tr><td>Copays + Coinsurance${breakdown.oopCappedAtMax ? ' (OOP Capped)' : ''}</td><td>${formatMoney(breakdown.copaysPaid + breakdown.coinsurancePaid)}</td></tr>
      <tr><td>Pop-Up Micro-Event (${breakdown.microEventPaidFromSavings ? 'Cash' : 'Credit'})</td><td>${formatMoney(breakdown.microEventCost)}</td></tr>
      ${breakdown.debtInterestPaid > 0 ? `<tr><td style="color:var(--coral)">Debt Interest (22% APR)</td><td style="color:var(--coral)">${formatMoney(breakdown.debtInterestPaid)}</td></tr>` : ''}
      <tr class="total-row"><td>Total Annual Cost</td><td>${formatMoney(breakdown.totalAnnualCost)}</td></tr>
      <tr><td>Ending Emergency Savings (+${formatMoney(breakdown.interestEarned)} APY)</td><td style="color:var(--teal)">${formatMoney(breakdown.endingSavings)}</td></tr>
      <tr><td>Ending Debt</td><td style="color:${breakdown.endingDebt > 0 ? 'var(--coral)' : 'var(--teal)'}">${formatMoney(breakdown.endingDebt)}</td></tr>
    `;

    const badges: string[] = [];
    if (breakdown.forecastCorrect) {
      badges.push('<span class="bonus-tag">✓ Accurate Risk Forecast (+50)</span>');
    } else {
      badges.push(`<span class="bonus-tag missed">Forecast: ${breakdown.forecast} (Actual: ${scenario.trueRisk})</span>`);
    }
    if (breakdown.endingDebt === 0) {
      badges.push('<span class="bonus-tag">✓ Zero Debt Maintained</span>');
    } else {
      badges.push(`<span class="bonus-tag" style="border-color:var(--coral);color:#fda4af;background:rgba(244,91,105,0.16)">! Financial Strain (${formatMoney(breakdown.endingDebt)} Debt)</span>`);
    }
    if (breakdown.oopCappedAtMax) {
      badges.push('<span class="bonus-tag">🛡 OOP Max Safety Net Triggered</span>');
    }
    this.yrBadges.innerHTML = badges.join('');

    this.btnNextYear.textContent =
      breakdown.year < 3 ? `Plan Year ${breakdown.year + 1}` : 'View 3-Year Summary';
    this.modalYear.classList.remove('hidden');
  }

  public showEndSummary(history: YearBreakdown[]): void {
    const summary = computeFinalSummary(history);
    this.endGrade.textContent = summary.grade;
    this.endTotalCost.textContent = formatMoney(summary.totalCost);
    this.endScore.textContent = `${summary.finalScore} / 1000`;
    this.endSavings.textContent = formatMoney(summary.endingSavings);

    const tags = [
      summary.zeroDebtBonus > 0
        ? `<span class="bonus-tag">✓ Zero-Debt Bonus +${summary.zeroDebtBonus}</span>`
        : `<span class="bonus-tag missed">Zero-Debt Bonus Missed (Peak Debt ${formatMoney(summary.peakDebt)})</span>`,
      summary.forecastBonus > 0
        ? `<span class="bonus-tag">✓ Risk Forecasting Bonus +${summary.forecastBonus}</span>`
        : `<span class="bonus-tag missed">Risk Forecasting +0</span>`,
      summary.efficiencyBonus > 0
        ? `<span class="bonus-tag">✓ Balanced Cost Bonus +${summary.efficiencyBonus}</span>`
        : `<span class="bonus-tag missed">Efficiency Bonus +0</span>`,
      `<span class="bonus-tag">🛡 Insurer Absorbed ${formatMoney(summary.totalInsurerPaid)}</span>`,
    ];
    this.endBonuses.innerHTML = tags.join('');

    const rowsHtml = summary.comparisons
      .map(
        (r) => `
        <tr class="${r.isPlayer ? 'player-row' : ''}">
          <td>${r.label}</td>
          <td>${formatMoney(r.totalPremiums)}</td>
          <td>${formatMoney(r.totalOop)}</td>
          <td>${formatMoney(r.totalCost)}</td>
          <td style="color:${r.peakDebt > 0 ? 'var(--coral)' : 'var(--teal)'}">${formatMoney(r.peakDebt)}</td>
        </tr>
      `
      )
      .join('');

    this.endCompTable.innerHTML = `
      <thead>
        <tr>
          <th>Strategy</th>
          <th>3-Yr Premiums</th>
          <th>3-Yr OOP</th>
          <th>Total Cost</th>
          <th>Peak Debt</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    `;

    this.modalEnd.classList.remove('hidden');
  }
}
