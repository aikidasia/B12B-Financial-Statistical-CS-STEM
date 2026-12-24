import { getPriorityCardId, getScoreTier, calcMonthlyInterest } from './simulation';
import type { CreditCard, SimState, StrategyId } from './types';

function fmtCurrency(n: number, cents = false): string {
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
}

export interface UIActions {
  onStart: () => void;
  onTogglePlay: () => void;
  onStepMonth: () => void;
  onCycleSpeed: () => void;
  onReset: () => void;
  onToggleMute: () => void;
  onSelectStrategy: (strategy: StrategyId) => void;
  onExtraBudgetChange: (amount: number) => void;
  onPayFull: () => void;
  onHikeAvalanche: () => void;
  onHikeBoost: () => void;
  onHikeDismiss: () => void;
}

export class DashboardUI {
  private monthVal: HTMLElement;
  private btnPlay: HTMLButtonElement;
  private btnStep: HTMLButtonElement;
  private btnSpeed: HTMLButtonElement;
  private btnReset: HTMLButtonElement;
  private btnMute: HTMLButtonElement;
  private hikeBanner: HTMLElement;
  private hikeText: HTMLElement;
  private scoreArc: SVGPathElement;
  private scoreDot: SVGCircleElement;
  private scoreNum: HTMLElement;
  private scoreTier: HTMLElement;
  private scoreDelta: HTMLElement;
  private ficoStreak: HTMLElement;
  private ficoPaid: HTMLElement;
  private ficoDebt: HTMLElement;
  private utilStatusPill: HTMLElement;
  private utilPct: HTMLElement;
  private utilSub: HTMLElement;
  private utilBarFill: HTMLElement;
  private monthlyBurnPill: HTMLElement;
  private statPrincipal: HTMLElement;
  private statInterest: HTMLElement;
  private ratioPrincipal: HTMLElement;
  private ratioInterest: HTMLElement;
  private sparklineSvg: SVGSVGElement;
  private projEta: HTMLElement;
  private cardsGrid: HTMLElement;
  private totalPaymentPill: HTMLElement;
  private strategyBtns: NodeListOf<HTMLButtonElement>;
  private extraSlider: HTMLInputElement;
  private extraVal: HTMLElement;
  private btnPayFull: HTMLButtonElement;
  private advisorTip: HTMLElement;
  private titleOverlay: HTMLElement;
  private certOverlay: HTMLElement;
  private certGrade: HTMLElement;
  private certSub: HTMLElement;
  private certMonths: HTMLElement;
  private certScore: HTMLElement;
  private certInterest: HTMLElement;
  private certSaved: HTMLElement;

  private cardEls = new Map<string, HTMLElement>();

  constructor(actions: UIActions) {
    this.monthVal = document.getElementById('month-val')!;
    this.btnPlay = document.getElementById('btn-play') as HTMLButtonElement;
    this.btnStep = document.getElementById('btn-step') as HTMLButtonElement;
    this.btnSpeed = document.getElementById('btn-speed') as HTMLButtonElement;
    this.btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
    this.btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
    this.hikeBanner = document.getElementById('hike-banner')!;
    this.hikeText = document.getElementById('hike-text')!;
    this.scoreArc = document.getElementById('score-arc') as unknown as SVGPathElement;
    this.scoreDot = document.getElementById('score-dot') as unknown as SVGCircleElement;
    this.scoreNum = document.getElementById('score-num')!;
    this.scoreTier = document.getElementById('score-tier')!;
    this.scoreDelta = document.getElementById('score-delta')!;
    this.ficoStreak = document.getElementById('fico-streak')!;
    this.ficoPaid = document.getElementById('fico-paid')!;
    this.ficoDebt = document.getElementById('fico-debt')!;
    this.utilStatusPill = document.getElementById('util-status-pill')!;
    this.utilPct = document.getElementById('util-pct')!;
    this.utilSub = document.getElementById('util-sub')!;
    this.utilBarFill = document.getElementById('util-bar-fill')!;
    this.monthlyBurnPill = document.getElementById('monthly-burn-pill')!;
    this.statPrincipal = document.getElementById('stat-principal')!;
    this.statInterest = document.getElementById('stat-interest')!;
    this.ratioPrincipal = document.getElementById('ratio-principal')!;
    this.ratioInterest = document.getElementById('ratio-interest')!;
    this.sparklineSvg = document.getElementById('sparkline-svg') as unknown as SVGSVGElement;
    this.projEta = document.getElementById('proj-eta')!;
    this.cardsGrid = document.getElementById('cards-grid')!;
    this.totalPaymentPill = document.getElementById('total-payment-pill')!;
    this.strategyBtns = document.querySelectorAll<HTMLButtonElement>('#strategy-buttons .strat-btn');
    this.extraSlider = document.getElementById('extra-slider') as HTMLInputElement;
    this.extraVal = document.getElementById('extra-val')!;
    this.btnPayFull = document.getElementById('btn-pay-full') as HTMLButtonElement;
    this.advisorTip = document.getElementById('advisor-tip')!;
    this.titleOverlay = document.getElementById('title-overlay')!;
    this.certOverlay = document.getElementById('cert-overlay')!;
    this.certGrade = document.getElementById('cert-grade')!;
    this.certSub = document.getElementById('cert-sub')!;
    this.certMonths = document.getElementById('cert-months')!;
    this.certScore = document.getElementById('cert-score')!;
    this.certInterest = document.getElementById('cert-interest')!;
    this.certSaved = document.getElementById('cert-saved')!;

    // Wire interactions
    const btnStart = document.getElementById('btn-start')!;
    btnStart.addEventListener('click', () => actions.onStart());
    this.titleOverlay.addEventListener('click', (e) => {
      if (e.target === this.titleOverlay) actions.onStart();
    });

    this.btnPlay.addEventListener('click', () => actions.onTogglePlay());
    this.btnStep.addEventListener('click', () => actions.onStepMonth());
    this.btnSpeed.addEventListener('click', () => actions.onCycleSpeed());
    this.btnReset.addEventListener('click', () => actions.onReset());
    this.btnMute.addEventListener('click', () => actions.onToggleMute());

    this.strategyBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const strat = btn.dataset.strategy as StrategyId;
        if (strat) actions.onSelectStrategy(strat);
      });
    });

    this.extraSlider.addEventListener('input', () => {
      actions.onExtraBudgetChange(Number(this.extraSlider.value));
    });

    this.btnPayFull.addEventListener('click', () => actions.onPayFull());

    document.getElementById('btn-hike-avalanche')!.addEventListener('click', () => actions.onHikeAvalanche());
    document.getElementById('btn-hike-boost')!.addEventListener('click', () => actions.onHikeBoost());
    document.getElementById('btn-hike-dismiss')!.addEventListener('click', () => actions.onHikeDismiss());
    document.getElementById('btn-cert-restart')!.addEventListener('click', () => actions.onReset());
  }

  private ensureCardElements(cards: CreditCard[]): void {
    if (this.cardEls.size === cards.length) return;
    this.cardsGrid.innerHTML = '';
    this.cardEls.clear();

    for (const c of cards) {
      const el = document.createElement('article');
      el.className = 'credit-card';
      el.style.setProperty('--card-accent', c.accent);
      el.innerHTML = `
        <div class="card-top">
          <div>
            <div class="card-name">${c.name}</div>
            <div class="card-tag">${c.tag}</div>
          </div>
          <div class="apr-badge" data-role="apr">${c.apr.toFixed(2)}% APR</div>
        </div>
        <div class="card-balance-block">
          <div class="card-balance-row">
            <span class="card-balance" data-role="balance">${fmtCurrency(c.balance)}</span>
            <span class="card-limit">/ ${fmtCurrency(c.limit)} lim</span>
          </div>
          <span class="card-status-pill normal" data-role="status">ACTIVE</span>
        </div>
        <div class="burn-section">
          <div class="burn-labels">
            <span>Paid vs. Balance</span>
            <span class="burn-val" data-role="burn">Burn: $0/mo</span>
          </div>
          <div class="burn-track">
            <div class="burn-paid" data-role="bar-paid" style="width: 0%"></div>
            <div class="burn-rem" data-role="bar-rem" style="width: 88%"></div>
            <div class="burn-fire" data-role="bar-fire" style="width: 12%"></div>
          </div>
        </div>
        <div class="card-metrics">
          <div class="cm-item">
            <span class="k">Last Payment</span>
            <span class="v emerald" data-role="last-pay">$0.00</span>
          </div>
          <div class="cm-item">
            <span class="k">Total Interest</span>
            <span class="v amber" data-role="tot-int">$0.00</span>
          </div>
        </div>
      `;
      this.cardsGrid.appendChild(el);
      this.cardEls.set(c.id, el);
    }
  }

  render(state: SimState, muted: boolean): void {
    this.ensureCardElements(state.cards);

    // Overlays — keep underlying dashboard hidden during modal overlays for clean hit-testing & zero overlap
    const appShell = document.getElementById('app-shell');
    if (appShell) {
      appShell.classList.toggle('screen-hidden', state.screen !== 'playing');
    }
    this.titleOverlay.classList.toggle('hidden', state.screen !== 'title');
    this.certOverlay.classList.toggle('visible', state.screen === 'gameover');

    // Topbar
    this.monthVal.textContent = String(state.month).padStart(2, '0');
    this.btnPlay.innerHTML = state.running ? '&#9646;&#9646; Pause' : '&#9654; Play';
    this.btnPlay.classList.toggle('paused-active', state.running);
    this.btnSpeed.textContent = `${state.speed}x`;
    this.btnMute.innerHTML = muted ? '&#128263;' : '&#128266;';

    // APR Hike Banner
    if (state.activeHike && state.activeHike.active) {
      this.hikeBanner.classList.add('visible');
      this.hikeText.innerHTML = `<strong>${state.activeHike.cardName}</strong> APR spiked from <strong>${state.activeHike.oldApr.toFixed(2)}%</strong> to <strong>${state.activeHike.newApr.toFixed(2)}%</strong> (+$${state.activeHike.extraMonthlyInterest.toFixed(2)}/mo interest burn)!`;
    } else {
      this.hikeBanner.classList.remove('visible');
    }

    // Credit Score Gauge (300..850)
    const pct = Math.max(0, Math.min(1, (state.creditScore - 300) / 550));
    const arcLen = 276.46;
    this.scoreArc.setAttribute('stroke-dashoffset', (arcLen * (1 - pct)).toFixed(2));
    const angle = Math.PI * (1 - pct); // PI (left) to 0 (right)
    const dotX = 110 + Math.cos(angle) * 88;
    const dotY = 104 - Math.sin(angle) * 88;
    this.scoreDot.setAttribute('cx', dotX.toFixed(1));
    this.scoreDot.setAttribute('cy', dotY.toFixed(1));

    const tier = getScoreTier(state.creditScore);
    this.scoreNum.textContent = String(state.creditScore);
    this.scoreNum.style.color = tier.color;
    this.scoreTier.textContent = tier.label;
    this.scoreTier.style.color = tier.color;

    const delta = state.creditScore - state.prevCreditScore;
    this.scoreDelta.textContent = `${delta >= 0 ? '+' : ''}${delta}`;
    this.scoreDelta.classList.toggle('neg', delta < 0);

    const cardsPaid = state.cards.filter((c) => c.balance <= 0.005).length;
    this.ficoStreak.textContent = `${state.onTimeStreak} mo`;
    this.ficoPaid.textContent = `${cardsPaid} / ${state.cards.length}`;
    this.ficoDebt.textContent = fmtCurrency(state.totalBalance);

    // Credit Utilization Ratio
    const utilPercent = Math.min(100, Math.max(0, state.utilization * 100));
    this.utilPct.textContent = `${utilPercent.toFixed(1)}%`;
    this.utilSub.textContent = `${fmtCurrency(state.totalBalance)} / ${fmtCurrency(state.totalLimit)} limit`;
    this.utilBarFill.style.width = `${utilPercent.toFixed(1)}%`;

    if (utilPercent <= 10) {
      this.utilBarFill.style.background = 'linear-gradient(90deg, #059669, #34d399)';
      this.utilPct.style.color = '#34d399';
      this.utilStatusPill.textContent = 'IDEAL (<10%)';
      this.utilStatusPill.style.color = '#34d399';
    } else if (utilPercent <= 30) {
      this.utilBarFill.style.background = 'linear-gradient(90deg, #0891b2, #22d3ee)';
      this.utilPct.style.color = '#22d3ee';
      this.utilStatusPill.textContent = 'HEALTHY (<30%)';
      this.utilStatusPill.style.color = '#22d3ee';
    } else if (utilPercent <= 50) {
      this.utilBarFill.style.background = 'linear-gradient(90deg, #d97706, #fbbf24)';
      this.utilPct.style.color = '#fbbf24';
      this.utilStatusPill.textContent = 'ELEVATED';
      this.utilStatusPill.style.color = '#fbbf24';
    } else {
      this.utilBarFill.style.background = 'linear-gradient(90deg, #dc2626, #f59e0b)';
      this.utilPct.style.color = '#f87171';
      this.utilStatusPill.textContent = 'HIGH RISK';
      this.utilStatusPill.style.color = '#f87171';
    }

    // Principal vs Interest & Projection
    this.monthlyBurnPill.textContent = `${fmtCurrency(state.monthlyInterestBurn, true)}/mo APR`;
    this.statPrincipal.textContent = fmtCurrency(state.totalPrincipalPaid);
    this.statInterest.textContent = fmtCurrency(state.totalInterestPaid);

    const sumPI = state.totalPrincipalPaid + state.totalInterestPaid;
    const pShare = sumPI > 0 ? (state.totalPrincipalPaid / sumPI) * 100 : 50;
    this.ratioPrincipal.style.width = `${pShare.toFixed(1)}%`;
    this.ratioInterest.style.width = `${(100 - pShare).toFixed(1)}%`;

    if (state.totalBalance <= 0.005) {
      this.projEta.textContent = 'DEBT FREE!';
      this.projEta.className = 'proj-eta good';
    } else if (state.projection.isDebtTrap) {
      this.projEta.textContent = '240+ mo (DEBT TRAP!)';
      this.projEta.className = 'proj-eta trap';
    } else {
      this.projEta.textContent = `${state.projection.monthsRemaining} mo (+${fmtCurrency(state.projection.projectedExtraInterest)} int)`;
      this.projEta.className = 'proj-eta good';
    }

    this.renderSparkline(state);

    // 3 Credit Cards
    const priorityId = getPriorityCardId(state.cards, state.strategy);
    for (const c of state.cards) {
      const el = this.cardEls.get(c.id);
      if (!el) continue;

      const isPaid = c.balance <= 0.005;
      const isPriority = !isPaid && c.id === priorityId;
      const monthlyInt = calcMonthlyInterest(c.balance, c.apr);

      el.classList.toggle('paid-off', isPaid);
      el.classList.toggle('priority', isPriority);
      el.classList.toggle('hiked', c.hiked && !isPaid);

      const aprEl = el.querySelector('[data-role="apr"]') as HTMLElement;
      aprEl.textContent = `${c.apr.toFixed(2)}% APR`;
      aprEl.classList.toggle('high', c.apr >= 23 || c.hiked);

      const balEl = el.querySelector('[data-role="balance"]') as HTMLElement;
      balEl.textContent = fmtCurrency(c.balance, c.balance > 0 && c.balance < 100);

      const statusEl = el.querySelector('[data-role="status"]') as HTMLElement;
      if (isPaid) {
        statusEl.textContent = `PAID OFF • MO ${c.paidOffMonth ?? state.month}`;
        statusEl.className = 'card-status-pill paid';
      } else if (c.hiked) {
        statusEl.textContent = 'RATE HIKE ALERT';
        statusEl.className = 'card-status-pill trap';
      } else if (isPriority) {
        statusEl.textContent = state.strategy === 'snowball' ? 'SNOWBALL TARGET #1' : 'AVALANCHE TARGET #1';
        statusEl.className = 'card-status-pill target';
      } else if (state.strategy === 'minimum' && c.apr >= 24) {
        statusEl.textContent = '2% DEBT TRAP';
        statusEl.className = 'card-status-pill trap';
      } else {
        statusEl.textContent = 'ACTIVE BALANCE';
        statusEl.className = 'card-status-pill normal';
      }

      const burnEl = el.querySelector('[data-role="burn"]') as HTMLElement;
      burnEl.textContent = isPaid ? 'Burn: $0.00/mo' : `Burn: ${fmtCurrency(monthlyInt, true)}/mo`;

      // Glowing APR interest-burn bar proportions
      const paidPct = isPaid
        ? 100
        : Math.max(0, Math.min(100, ((c.initialBalance - c.balance) / c.initialBalance) * 100));
      const firePct = isPaid ? 0 : Math.min(34, Math.max(6, (monthlyInt / Math.max(1, c.balance)) * 900));
      const remPct = Math.max(0, 100 - paidPct - firePct);

      (el.querySelector('[data-role="bar-paid"]') as HTMLElement).style.width = `${paidPct.toFixed(1)}%`;
      (el.querySelector('[data-role="bar-rem"]') as HTMLElement).style.width = `${remPct.toFixed(1)}%`;
      (el.querySelector('[data-role="bar-fire"]') as HTMLElement).style.width = `${firePct.toFixed(1)}%`;

      (el.querySelector('[data-role="last-pay"]') as HTMLElement).textContent = fmtCurrency(c.lastPayment, true);
      (el.querySelector('[data-role="tot-int"]') as HTMLElement).textContent = fmtCurrency(c.totalInterestPaid, true);
    }

    // Strategy & Budget Deck
    this.totalPaymentPill.textContent = `Outflow: ${fmtCurrency(state.monthlyTotalPayment)}/mo`;
    this.strategyBtns.forEach((btn) => {
      const strat = btn.dataset.strategy as StrategyId;
      const active = strat === state.strategy;
      btn.classList.toggle('active', active);
      btn.classList.toggle('trap-mode', active && strat === 'minimum');
    });

    this.extraSlider.value = String(state.extraBudget);
    this.extraSlider.disabled = state.strategy === 'minimum';
    this.extraVal.textContent =
      state.strategy === 'minimum' ? '$0/mo' : `+${fmtCurrency(state.extraBudget)}/mo`;
    this.extraVal.style.color = state.strategy === 'minimum' ? '#f87171' : '#34d399';
    this.advisorTip.textContent = state.lastEventMessage;

    // Certificate stats when debt-free
    if (state.screen === 'gameover') {
      const saved = Math.max(0, state.minBaselineInterest - state.totalInterestPaid);
      this.certGrade.textContent = state.advisorGrade;
      this.certMonths.textContent = `${state.month} Month${state.month === 1 ? '' : 's'}`;
      this.certScore.textContent = String(state.creditScore);
      this.certInterest.textContent = fmtCurrency(state.totalInterestPaid);
      this.certSaved.textContent = fmtCurrency(saved);
      this.certSub.textContent = `You wiped out $4,500 in revolving credit card debt with ${state.hikesTriggered} APR shock${state.hikesTriggered === 1 ? '' : 's'} navigated!`;
    }
  }

  private renderSparkline(state: SimState): void {
    const pts = state.history;
    const w = 280;
    const h = 54;
    const pad = 5;

    if (pts.length < 2) {
      this.sparklineSvg.innerHTML = `
        <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="rgba(148,163,184,0.2)" stroke-width="1" />
        <text x="140" y="30" text-anchor="middle" fill="#64748b" font-size="10" font-family="Space Mono, monospace">PRESS PLAY OR +1 MO TO TRACK CURVE</text>
      `;
      return;
    }

    const maxVal = Math.max(
      state.totalInitialDebt,
      ...pts.map((p) => Math.max(p.totalBalance, p.cumulativeInterest))
    );

    const toX = (i: number) => pad + (i / (pts.length - 1)) * (w - pad * 2);
    const toY = (v: number) => h - pad - (v / Math.max(1, maxVal)) * (h - pad * 2);

    const balPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.totalBalance).toFixed(1)}`)
      .join(' ');
    const intPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.cumulativeInterest).toFixed(1)}`)
      .join(' ');

    this.sparklineSvg.innerHTML = `
      <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="rgba(148,163,184,0.18)" stroke-width="1" />
      <path d="${balPath}" fill="none" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round" />
      <path d="${intPath}" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4 2" stroke-linecap="round" />
    `;
  }
}
