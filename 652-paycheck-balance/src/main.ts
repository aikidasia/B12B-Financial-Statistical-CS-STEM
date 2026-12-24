import {
  initAudio,
  isMuted,
  playAlert,
  playClick,
  playCoin,
  playFail,
  playMonthDone,
  playTick,
  playWin,
  toggleMute,
  unlockAndStartBgm,
} from './audio';
import {
  COMMITMENT_CATEGORIES,
  MILESTONE_THRESHOLDS,
  MONTH_THEMES,
  PAYCHECK,
  SAVINGS_GOAL,
  SLIDER_STEP,
} from './data';
import { BudgetEngine } from './engine';
import { FxCanvas } from './fx';
import { Allocation, CommitmentsState, GamePhase, GameStateSnapshot, SurpriseResolution } from './types';

function fmt(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(amount)).toLocaleString('en-US')}`;
}

function pct(amount: number): number {
  return Math.round((amount / PAYCHECK.netPay) * 100);
}

class PaycheckBalanceApp {
  private root: HTMLElement;
  private engine: BudgetEngine;
  private fx: FxCanvas;
  private lastPhase: GamePhase | null = null;
  private lastMonth = 0;
  private lastTime = performance.now();
  private rafId = 0;

  constructor(root: HTMLElement, canvas: HTMLCanvasElement) {
    this.root = root;
    this.engine = new BudgetEngine();
    this.fx = new FxCanvas(canvas);

    this.bindEngineEvents();
    this.registerWindowHandle();
    this.renderFull(this.engine.getSnapshot());
    void initAudio();

    window.addEventListener('keydown', (e) => {
      const snap = this.engine.getSnapshot();
      if (e.key === 'm' || e.key === 'M') {
        toggleMute();
        this.updateMuteButton();
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (snap.phase === 'title') {
          e.preventDefault();
          this.handleStart();
        } else if (snap.phase === 'allocate' && snap.remainingToAllocate === 0 && e.key === 'Enter') {
          e.preventDefault();
          unlockAndStartBgm();
          playClick();
          this.engine.runMonth();
        } else if (snap.phase === 'month_summary') {
          e.preventDefault();
          this.handleNextMonth();
        }
      } else if (snap.phase === 'allocate') {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'd' || e.key === 'D' || e.key === 'w' || e.key === 'W') {
          if (snap.allocation.wants - SLIDER_STEP >= snap.fixedWants) {
            this.engine.setBucket('wants', snap.allocation.wants - SLIDER_STEP);
            this.engine.setBucket('savings', snap.allocation.savings + SLIDER_STEP);
          }
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'a' || e.key === 'A' || e.key === 's' || e.key === 'S') {
          if (snap.allocation.savings - SLIDER_STEP >= 0) {
            this.engine.setBucket('savings', snap.allocation.savings - SLIDER_STEP);
            this.engine.setBucket('wants', snap.allocation.wants + SLIDER_STEP);
          }
        }
      }
    });

    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  private bindEngineEvents(): void {
    this.engine.on('change', (snap: GameStateSnapshot) => {
      if (window.game) {
        window.game.state = snap;
      }
      if (snap.phase === 'allocate' && this.lastPhase === 'allocate' && snap.month === this.lastMonth) {
        this.patchAllocateUI(snap);
      } else {
        this.renderFull(snap);
      }
    });

    this.engine.on('allocationTick', () => {
      playTick();
    });

    this.engine.on('surpriseAlert', () => {
      playAlert();
      this.fx.pulseAlert();
    });

    this.engine.on('savingsDeposit', (amount: number) => {
      if (amount > 0) {
        playCoin();
        const piggyEl = this.root.querySelector('.piggy-img') as HTMLElement | null;
        if (piggyEl) {
          const rect = piggyEl.getBoundingClientRect();
          this.fx.burstCoins(rect.left + rect.width * 0.5, rect.top + rect.height * 0.35, 16);
        } else {
          this.fx.burstCoins();
        }
      }
    });

    this.engine.on('milestoneUnlocked', () => {
      this.fx.burstConfetti(55);
    });

    this.engine.on('monthComplete', () => {
      playMonthDone();
    });

    this.engine.on('gameComplete', (hitGoal: boolean) => {
      if (hitGoal) {
        playWin();
        this.fx.burstConfetti(110);
      } else {
        playMonthDone();
      }
    });

    this.engine.on('overdraft', () => {
      playFail();
      this.fx.pulseAlert();
    });
  }

  private registerWindowHandle(): void {
    window.game = {
      state: this.engine.getSnapshot(),
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.ceil(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.engine.step(dt);
          this.fx.step(dt);
        }
        if (window.game) {
          window.game.state = this.engine.getSnapshot();
        }
      },
      pause: () => this.engine.setPaused(true),
      resume: () => this.engine.setPaused(false),
      startGame: () => this.handleStart(),
      snap503020: () => {
        this.engine.snap503020();
      },
      runMonth: () => {
        this.engine.runMonth();
      },
      resolveSurprise: (method: SurpriseResolution) => {
        this.engine.resolveSurprise(method);
      },
      nextMonth: () => {
        this.engine.nextMonth();
      },
    };
  }

  private loop(now: number): void {
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.engine.step(dt);
    this.fx.step(dt);
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  private handleStart(): void {
    unlockAndStartBgm();
    playClick();
    this.engine.startGame();
  }

  private handleRestart(): void {
    unlockAndStartBgm();
    playClick();
    this.engine.restartGame();
  }

  private handleNextMonth(): void {
    unlockAndStartBgm();
    playClick();
    this.engine.nextMonth();
  }

  private getPiggyMood(snap: GameStateSnapshot): {
    img: string;
    bubble: string;
    warn: boolean;
  } {
    if (snap.phase === 'overdraft') {
      return {
        img: 'assets/sprites/piggy_worried.png',
        bubble: 'Oh no! Overdraft triggered. Keep a stronger Emergency Buffer next run!',
        warn: true,
      };
    }
    if (snap.phase === 'surprise') {
      return {
        img: 'assets/sprites/piggy_worried.png',
        bubble: 'Surprise bill alert! Use your Emergency Buffer or trim Wants to avoid overdraft.',
        warn: true,
      };
    }
    if (snap.savings >= SAVINGS_GOAL || snap.phase === 'victory') {
      return {
        img: 'assets/sprites/piggy_celebrate.png',
        bubble: 'Financial Freedom Goal unlocked! Your savings cushion is unstoppable!',
        warn: false,
      };
    }
    const savPct = pct(snap.allocation.savings);
    if (snap.phase === 'allocate' && savPct < 12) {
      return {
        img: 'assets/sprites/piggy_worried.png',
        bubble: 'Savings is under 12%! Try optimizing Rent or Commute to build your buffer.',
        warn: true,
      };
    }
    if (snap.unlockedMilestones.length >= 2 || savPct >= 25) {
      return {
        img: 'assets/sprites/piggy_celebrate.png',
        bubble: 'Awesome savings rate! You are right on track for the 6-month trophy.',
        warn: false,
      };
    }
    return {
      img: 'assets/sprites/piggy_happy.png',
      bubble: 'Aim for 50% Needs, 30% Wants, and 20%+ Savings with $0 left unallocated!',
      warn: false,
    };
  }

  private renderTopBar(snap: GameStateSnapshot): string {
    const pips = MONTH_THEMES.map((m) => {
      const isDone = m.month < snap.month || (snap.phase === 'victory' && m.month <= snap.month);
      const isActive = m.month === snap.month && snap.phase !== 'victory';
      const isAlert = isActive && (snap.phase === 'surprise' || snap.phase === 'overdraft');
      const cls = isAlert ? 'alert' : isActive ? 'active' : isDone ? 'done' : '';
      const icon = isAlert ? '!' : isDone ? '✓' : '';
      return `<div class="month-pip ${cls}" title="${m.name}: ${m.subtitle}">M${m.month}${icon ? ` <span>${icon}</span>` : ''}</div>`;
    }).join('');

    const muted = isMuted();
    return `
      <header class="top-bar">
        <div class="brand-group">
          <span class="brand-title display-font">Paycheck Balance</span>
          <span class="tag teal">Month ${snap.month}/${snap.totalMonths}</span>
        </div>
        <div class="month-strip" aria-label="6-Month Calendar Progress">${pips}</div>
        <div class="hud-stats">
          <div class="stat-chip">
            <span class="stat-label">Checking</span>
            <span class="stat-val mono" data-bind="checking">${fmt(snap.checking)}</span>
          </div>
          <div class="stat-chip savings-chip">
            <span class="stat-label">Buffer / Goal</span>
            <span class="stat-val mono" data-bind="savings">${fmt(snap.savings)} / ${fmt(snap.savingsGoal)}</span>
          </div>
          <button class="icon-btn" id="btn-mute" title="Toggle Sound (M)" aria-label="Toggle Sound">
            ${muted ? '🔇' : '🔊'}
          </button>
        </div>
      </header>
    `;
  }

  private renderLeftColumn(snap: GameStateSnapshot): string {
    const deductRows = PAYCHECK.deductions
      .map(
        (d) => `
        <div class="stub-row deduct">
          <span>${d.label} (${d.pctLabel})</span>
          <span class="mono">-${fmt(d.amount)}</span>
        </div>`
      )
      .join('');

    const canEditCommit = snap.phase === 'allocate';
    const commitCards = COMMITMENT_CATEGORIES.map((cat) => {
      const selectedId = snap.commitments[cat.key];
      const buttons = cat.choices
        .map((ch) => {
          const sel = ch.id === selectedId ? 'selected' : '';
          const saver = ch.isSaver ? 'saving-opt' : '';
          return `
            <button
              type="button"
              class="commit-opt ${sel} ${saver}"
              data-commit-key="${cat.key}"
              data-commit-id="${ch.id}"
              ${canEditCommit ? '' : 'disabled'}
            >
              <strong>${ch.label}</strong>
              <span class="opt-price mono">${fmt(ch.cost)}/mo</span>
              <span>${ch.note}</span>
            </button>
          `;
        })
        .join('');

      return `
        <div class="commit-item">
          <div class="commit-top">
            <span>${cat.title}</span>
            <span class="tag ${cat.bucket === 'needs' ? 'teal' : 'amber'}">${cat.bucket === 'needs' ? 'Needs' : 'Wants'}</span>
          </div>
          <div class="commit-toggle-row">${buttons}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="left-col">
        <section class="card paystub-card">
          <div class="card-head">
            <h2 class="card-title">Paycheck Stub</h2>
            <span class="tag green">Gross → Net</span>
          </div>
          <div class="stub-rows">
            <div class="stub-row gross">
              <span>Monthly Gross Pay</span>
              <span class="mono">${fmt(PAYCHECK.grossPay)}</span>
            </div>
            ${deductRows}
            <div class="stub-row net">
              <span>Net Take-Home Pay</span>
              <span class="mono">${fmt(PAYCHECK.netPay)}</span>
            </div>
          </div>
        </section>

        <section class="card commitments-card">
          <div class="card-head">
            <h2 class="card-title">Fixed Commitments</h2>
            <span class="tag ${canEditCommit ? 'teal' : ''}">${canEditCommit ? 'Optimize' : 'Locked'}</span>
          </div>
          <div class="commit-list">${commitCards}</div>
        </section>
      </div>
    `;
  }

  private renderSliderRow(
    key: keyof Allocation,
    title: string,
    targetPct: number,
    value: number,
    minVal: number,
    subLeft: string,
    subRight: string
  ): string {
    const floorPct = Math.round((minVal / PAYCHECK.netPay) * 100);
    return `
      <div class="bucket-box ${key}">
        <div class="bucket-top">
          <span class="bucket-name">${title}</span>
          <div class="bucket-nums">
            <span class="bucket-dollar mono" data-dollar="${key}">${fmt(value)}</span>
            <span class="bucket-pct mono" data-pct="${key}">${pct(value)}%</span>
          </div>
        </div>
        <div class="bucket-sub">
          <span data-sub-left="${key}">${subLeft}</span>
          <span data-sub-right="${key}">${subRight}</span>
        </div>
        <div class="slider-track-wrap">
          ${floorPct > 0 ? `<div class="floor-zone" data-floor="${key}" style="width:${floorPct}%"></div>` : ''}
          <div class="target-marker" style="left:${targetPct}%">
            <span class="target-label">${targetPct}%</span>
          </div>
          <input
            type="range"
            class="bucket-slider ${key}"
            data-slider="${key}"
            min="0"
            max="${PAYCHECK.netPay}"
            step="${SLIDER_STEP}"
            value="${value}"
            aria-label="${title} Allocation"
          />
        </div>
      </div>
    `;
  }

  private renderCenterColumn(snap: GameStateSnapshot): string {
    const theme = MONTH_THEMES[Math.min(MONTH_THEMES.length - 1, snap.month - 1)];

    if (snap.phase === 'allocate') {
      const rem = snap.remainingToAllocate;
      const barCls = rem === 0 ? 'balanced' : rem > 0 ? 'unallocated' : 'over';
      const zeroText =
        rem === 0
          ? 'Remaining: $0 — Balanced!'
          : rem > 0
            ? `Remaining to Allocate: ${fmt(rem)}`
            : `Over-Allocated by ${fmt(-rem)}`;
      const zeroHint =
        rem === 0
          ? 'Every dollar of your $3,000 net pay has a job.'
          : rem > 0
            ? 'Assign every leftover dollar before running the month.'
            : 'Lower a slider or tap Auto-Balance to fit your $3,000 net pay.';

      const varGroceries = Math.max(0, snap.allocation.needs - snap.fixedNeeds);
      const varWants = Math.max(0, snap.allocation.wants - snap.fixedWants);

      return `
        <div class="center-col">
          <section class="card allocator-card">
            <div class="card-head">
              <h2 class="card-title">${theme.name}: ${theme.subtitle}</h2>
              <span class="tag teal">50 / 30 / 20 Rule</span>
            </div>

            <div class="zero-bar ${barCls}" data-bind="zero-bar">
              <div class="zero-status">
                <span class="zero-main mono" data-bind="zero-main">${zeroText}</span>
                <span class="zero-hint" data-bind="zero-hint">${zeroHint}</span>
              </div>
              <div class="quick-actions">
                <button type="button" class="btn-secondary" id="btn-snap-503020">Snap 50/30/20</button>
                <button type="button" class="btn-secondary" id="btn-balance-savings" ${rem === 0 ? 'disabled' : ''}>
                  ${rem >= 0 ? 'Put Rest in Savings' : 'Auto-Trim'}
                </button>
              </div>
            </div>

            <div class="buckets-wrap">
              ${this.renderSliderRow(
                'needs',
                'Needs (Target 50%)',
                50,
                snap.allocation.needs,
                snap.minNeedsTotal,
                `Fixed ${fmt(snap.fixedNeeds)} + Groceries ${fmt(varGroceries)}`,
                `Min ${fmt(snap.minNeedsTotal)}`
              )}
              ${this.renderSliderRow(
                'wants',
                'Wants (Target 30%)',
                30,
                snap.allocation.wants,
                snap.fixedWants,
                `Subscriptions ${fmt(snap.fixedWants)} + Fun ${fmt(varWants)}`,
                `Min ${fmt(snap.fixedWants)}`
              )}
              ${this.renderSliderRow(
                'savings',
                'Savings & Emergency Buffer (Target 20%+)',
                20,
                snap.allocation.savings,
                0,
                `Projected Buffer: ${fmt(snap.savings + snap.allocation.savings)}`,
                `Goal ${fmt(snap.savingsGoal)}`
              )}
            </div>

            <div class="allocator-footer">
              <p class="footer-tip">Tip: Optimize Housing, Commute, or Subscriptions on the left to lower fixed floors and boost savings!</p>
              <button type="button" class="btn-primary" id="btn-run-month" ${rem !== 0 ? 'disabled' : ''}>
                Run Month ${snap.month} →
              </button>
            </div>
          </section>
        </div>
      `;
    }

    // Simulating, Surprise Alert, or Month Summary view
    const dayPct = Math.round((snap.simDay / 30) * 100);
    const ledgerHtml = snap.ledger
      .map((row) => {
        const cls =
          row.kind === 'income'
            ? 'income'
            : row.kind === 'savings'
              ? 'savings-in'
              : row.kind === 'surprise'
                ? 'surprise'
                : '';
        const amtCls = row.kind === 'surprise' ? 'danger' : row.amount > 0 ? 'pos' : 'neg';
        const amtStr = row.amount === 0 ? 'COVERED' : `${row.amount > 0 ? '+' : ''}${fmt(row.amount)}`;
        return `
          <div class="ledger-row ${cls}">
            <div class="ledger-left">
              <span class="ledger-day mono">Day ${row.day}</span>
              <span>${row.label}</span>
            </div>
            <span class="ledger-amt mono ${amtCls}">${amtStr}</span>
          </div>
        `;
      })
      .join('');

    let actionPanel = '';
    if (snap.phase === 'surprise' && snap.activeSurprise) {
      const opts = this.engine.getSurpriseOptions();
      const { bill, actualCost, discountApplied } = snap.activeSurprise;
      const discountLine = discountApplied && bill.discountNote ? `<br/><strong>Smart Plan Bonus:</strong> ${bill.discountNote}` : '';
      actionPanel = `
        <div class="surprise-panel" role="alert">
          <div class="surprise-title">
            <span>🚨 Red Ledger Alert: ${bill.title}</span>
            <span class="mono">${fmt(actualCost)}</span>
          </div>
          <p class="surprise-desc">${bill.description}${discountLine}</p>
          <div class="surprise-actions">
            ${
              opts.canBuffer
                ? `<button type="button" class="surprise-btn recommended" data-resolve="buffer">
                    <span>Pay from Emergency Buffer</span>
                    <small>Buffer left: ${fmt(snap.savings - actualCost)} • Keeps Wants & Savings</small>
                  </button>`
                : ''
            }
            ${
              opts.canWantsCut
                ? `<button type="button" class="surprise-btn" data-resolve="wants_cut">
                    <span>Cut Wants & Use Checking</span>
                    <small>Keeps Emergency Buffer untouched (${fmt(snap.savings)})</small>
                  </button>`
                : ''
            }
            ${
              opts.canSplit
                ? `<button type="button" class="surprise-btn recommended" data-resolve="split">
                    <span>Split: Checking + Buffer</span>
                    <small>${fmt(opts.splitCheckingPart)} Checking + ${fmt(opts.splitBufferPart)} Buffer</small>
                  </button>`
                : ''
            }
            ${
              opts.mustOverdraft
                ? `<button type="button" class="surprise-btn overdraft-opt" data-resolve="overdraft">
                    <span>Overdraft Account (Insufficient Funds)</span>
                    <small>Short by ${fmt(actualCost - (opts.availableCheckingPlusWants + snap.savings))}</small>
                  </button>`
                : ''
            }
          </div>
        </div>
      `;
    } else if (snap.phase === 'month_summary') {
      actionPanel = `
        <div class="summary-panel">
          <div class="summary-text">
            <h4>Month ${snap.month} Complete — $0 Overdraft!</h4>
            <p>Added <strong class="mono">+${fmt(snap.lastMonthSaved)}</strong> to Savings. Emergency Buffer is now <strong class="mono">${fmt(snap.savings)}</strong>.</p>
          </div>
          <button type="button" class="btn-primary" id="btn-next-month">
            Next: Month ${snap.month + 1} →
          </button>
        </div>
      `;
    }

    return `
      <div class="center-col">
        <section class="card allocator-card">
          <div class="sim-header">
            <h2 class="card-title">${theme.name} Cash-Flow Ledger</h2>
            <span class="tag ${snap.phase === 'surprise' ? 'red' : 'teal'} mono">Day ${snap.simDay} / 30</span>
          </div>
          <div class="day-progress-track">
            <div class="day-progress-fill" style="width:${dayPct}%"></div>
          </div>
          <div class="ledger-list" id="ledger-list">${ledgerHtml}</div>
          ${actionPanel}
        </section>
      </div>
    `;
  }

  private renderRightColumn(snap: GameStateSnapshot): string {
    const mood = this.getPiggyMood(snap);
    const goalPct = Math.min(100, Math.round((snap.savings / snap.savingsGoal) * 100));

    const milestonesHtml = MILESTONE_THRESHOLDS.map((m) => {
      const unlocked = snap.unlockedMilestones.includes(m.amount);
      return `
        <div class="milestone-slot ${unlocked ? 'unlocked' : ''}">
          <img src="assets/sprites/badge_milestone.png" alt="${m.title}" />
          <span>${m.title}</span>
        </div>
      `;
    }).join('');

    return `
      <div class="right-col">
        <section class="card piggy-card">
          <div class="card-head" style="width:100%">
            <h2 class="card-title">Savings Piggy</h2>
            <span class="tag green mono">${goalPct}%</span>
          </div>

          <div class="piggy-stage">
            <img class="piggy-img" data-bind="piggy-img" src="${mood.img}" alt="Savings Piggy Mascot" />
            <div class="piggy-bubble ${mood.warn ? 'warn' : ''}" data-bind="piggy-bubble">${mood.bubble}</div>
          </div>

          <div class="goal-block">
            <div class="goal-row">
              <span>6-Month Goal</span>
              <span class="mono" data-bind="goal-text">${fmt(snap.savings)} / ${fmt(snap.savingsGoal)}</span>
            </div>
            <div class="goal-bar">
              <div class="goal-fill" data-bind="goal-fill" style="width:${goalPct}%"></div>
            </div>
          </div>

          <div class="milestones-grid" aria-label="Savings Milestone Badges">
            ${milestonesHtml}
          </div>
        </section>
      </div>
    `;
  }

  private renderTitleOverlay(): string {
    return `
      <div class="title-screen" id="title-overlay">
        <div class="title-card">
          <span class="title-badge">Financial Literacy • 50/30/20 Console</span>
          <div class="title-art-row">
            <img class="title-piggy" src="assets/sprites/piggy_happy.png" alt="Smiling Savings Piggy" />
            <img class="title-trophy" src="assets/sprites/trophy.png" alt="Financial Freedom Trophy" />
          </div>
          <h1 class="title-heading display-font">Paycheck Balance</h1>
          <p class="title-sub">
            Your first graduate paycheck has arrived! Inspect your Gross-to-Net tax withholdings,
            allocate 100% of your <strong>$3,000</strong> take-home pay into Needs, Wants, and Savings,
            and survive 6 months of surprise bills to hit your <strong>$3,600</strong> savings goal with zero overdrafts.
          </p>
          <div class="title-pills">
            <span class="title-pill">📄 Gross vs. Net Paystub</span>
            <span class="title-pill">🎚️ Zero-Based 50/30/20 Sliders</span>
            <span class="title-pill">🚨 Emergency Buffer Alerts</span>
          </div>
          <button type="button" class="btn-primary" id="btn-start-game">Start Budgeting</button>
        </div>
      </div>
    `;
  }

  private renderEndModal(snap: GameStateSnapshot): string {
    if (snap.phase === 'victory') {
      const hitGoal = snap.savings >= snap.savingsGoal;
      const grade =
        snap.savings >= 4200
          ? 'A+ Budget Master'
          : hitGoal
            ? 'A Financial Pro'
            : 'B+ Debt-Free Survivor';

      return `
        <div class="modal-backdrop">
          <div class="modal-card">
            <span class="title-badge">${grade}</span>
            <div class="modal-hero-row">
              <img class="modal-hero-img" src="assets/sprites/piggy_celebrate.png" alt="Celebrating Piggy" />
              <img class="modal-hero-img" src="${hitGoal ? 'assets/sprites/trophy.png' : 'assets/sprites/badge_milestone.png'}" alt="Trophy" />
            </div>
            <h2 class="modal-title display-font">
              ${hitGoal ? 'Financial Freedom Unlocked!' : '6 Months Completed!'}
            </h2>
            <p class="modal-sub">
              ${
                hitGoal
                  ? `You navigated all 6 months with zero overdrafts and crushed your ${fmt(snap.savingsGoal)} savings goal! Your smiling savings piggy unlocked the Financial Freedom Trophy.`
                  : `You finished all 6 months without overdrafting, reaching ${fmt(snap.savings)} of your ${fmt(snap.savingsGoal)} goal. Optimize Rent or Commute early to unlock the golden trophy!`
              }
            </p>
            <div class="modal-stats">
              <div class="modal-stat">
                <span class="modal-stat-label">Final Savings</span>
                <span class="modal-stat-val mono" style="color:#047857">${fmt(snap.savings)}</span>
              </div>
              <div class="modal-stat">
                <span class="modal-stat-label">Overdrafts</span>
                <span class="modal-stat-val mono">0</span>
              </div>
              <div class="modal-stat">
                <span class="modal-stat-label">Badges</span>
                <span class="modal-stat-val mono">${snap.unlockedMilestones.length} / 3</span>
              </div>
            </div>
            <button type="button" class="btn-primary" id="btn-play-again">Play Again</button>
          </div>
        </div>
      `;
    }

    if (snap.phase === 'overdraft') {
      return `
        <div class="modal-backdrop">
          <div class="modal-card loss">
            <span class="tag red">OVERDRAFT ALERT • MONTH ${snap.month}</span>
            <div class="modal-hero-row">
              <img class="modal-hero-img" src="assets/sprites/piggy_worried.png" alt="Worried Piggy" />
            </div>
            <h2 class="modal-title display-font">Account Overdrawn</h2>
            <p class="modal-sub">
              <strong>${snap.overdraftCause}</strong> exceeded your available Checking and Emergency Buffer by
              <strong class="mono">${fmt(snap.overdraftShortfall)}</strong>.
              Tip: Build your Emergency Buffer in Month 1 and trim fixed commitments to absorb surprise bills!
            </p>
            <div class="modal-stats">
              <div class="modal-stat">
                <span class="modal-stat-label">Reached</span>
                <span class="modal-stat-val mono">Month ${snap.month}</span>
              </div>
              <div class="modal-stat">
                <span class="modal-stat-label">Shortfall</span>
                <span class="modal-stat-val mono" style="color:#dc2626">-${fmt(snap.overdraftShortfall)}</span>
              </div>
              <div class="modal-stat">
                <span class="modal-stat-label">Goal</span>
                <span class="modal-stat-val mono">${fmt(snap.savingsGoal)}</span>
              </div>
            </div>
            <button type="button" class="btn-danger" id="btn-play-again">Try Again</button>
          </div>
        </div>
      `;
    }

    return '';
  }

  private renderFull(snap: GameStateSnapshot): void {
    this.lastPhase = snap.phase;
    this.lastMonth = snap.month;

    if (snap.phase === 'title') {
      this.root.innerHTML = this.renderTitleOverlay();
      this.wireInteractiveEvents(snap);
      return;
    }

    const endModal = this.renderEndModal(snap);

    this.root.innerHTML = `
      ${this.renderTopBar(snap)}
      <main class="console-grid">
        ${this.renderLeftColumn(snap)}
        ${this.renderCenterColumn(snap)}
        ${this.renderRightColumn(snap)}
      </main>
      ${endModal}
    `;

    this.wireInteractiveEvents(snap);

    const ledgerEl = this.root.querySelector('#ledger-list');
    if (ledgerEl) {
      ledgerEl.scrollTop = ledgerEl.scrollHeight;
    }
  }

  private patchAllocateUI(snap: GameStateSnapshot): void {
    const rem = snap.remainingToAllocate;
    const bar = this.root.querySelector('[data-bind="zero-bar"]');
    if (bar) {
      bar.className = `zero-bar ${rem === 0 ? 'balanced' : rem > 0 ? 'unallocated' : 'over'}`;
    }
    const zeroMain = this.root.querySelector('[data-bind="zero-main"]');
    if (zeroMain) {
      zeroMain.textContent =
        rem === 0
          ? 'Remaining: $0 — Balanced!'
          : rem > 0
            ? `Remaining to Allocate: ${fmt(rem)}`
            : `Over-Allocated by ${fmt(-rem)}`;
    }
    const zeroHint = this.root.querySelector('[data-bind="zero-hint"]');
    if (zeroHint) {
      zeroHint.textContent =
        rem === 0
          ? 'Every dollar of your $3,000 net pay has a job.'
          : rem > 0
            ? 'Assign every leftover dollar before running the month.'
            : 'Lower a slider or tap Auto-Balance to fit your $3,000 net pay.';
    }

    const balBtn = this.root.querySelector('#btn-balance-savings') as HTMLButtonElement | null;
    if (balBtn) {
      balBtn.disabled = rem === 0;
      balBtn.textContent = rem >= 0 ? 'Put Rest in Savings' : 'Auto-Trim';
    }

    const runBtn = this.root.querySelector('#btn-run-month') as HTMLButtonElement | null;
    if (runBtn) {
      runBtn.disabled = rem !== 0;
    }

    const keys: (keyof Allocation)[] = ['needs', 'wants', 'savings'];
    for (const k of keys) {
      const val = snap.allocation[k];
      const dollarEl = this.root.querySelector(`[data-dollar="${k}"]`);
      if (dollarEl) dollarEl.textContent = fmt(val);
      const pctEl = this.root.querySelector(`[data-pct="${k}"]`);
      if (pctEl) pctEl.textContent = `${pct(val)}%`;

      const slider = this.root.querySelector(`[data-slider="${k}"]`) as HTMLInputElement | null;
      if (slider) {
        slider.min = '0';
        if (Number(slider.value) !== val) {
          slider.value = String(val);
        }
      }

      const floorEl = this.root.querySelector(`[data-floor="${k}"]`) as HTMLElement | null;
      if (floorEl) {
        const minVal = k === 'needs' ? snap.minNeedsTotal : k === 'wants' ? snap.fixedWants : 0;
        floorEl.style.width = `${Math.round((minVal / PAYCHECK.netPay) * 100)}%`;
      }
    }

    const varGroceries = Math.max(0, snap.allocation.needs - snap.fixedNeeds);
    const varWants = Math.max(0, snap.allocation.wants - snap.fixedWants);

    const setSub = (sel: string, text: string) => {
      const el = this.root.querySelector(sel);
      if (el) el.textContent = text;
    };
    setSub('[data-sub-left="needs"]', `Fixed ${fmt(snap.fixedNeeds)} + Groceries ${fmt(varGroceries)}`);
    setSub('[data-sub-right="needs"]', `Min ${fmt(snap.minNeedsTotal)}`);
    setSub('[data-sub-left="wants"]', `Subscriptions ${fmt(snap.fixedWants)} + Fun ${fmt(varWants)}`);
    setSub('[data-sub-right="wants"]', `Min ${fmt(snap.fixedWants)}`);
    setSub('[data-sub-left="savings"]', `Projected Buffer: ${fmt(snap.savings + snap.allocation.savings)}`);

    // Update commitment active classes
    this.root.querySelectorAll<HTMLButtonElement>('[data-commit-key]').forEach((btn) => {
      const key = btn.dataset.commitKey as keyof CommitmentsState;
      const id = btn.dataset.commitId;
      btn.classList.toggle('selected', snap.commitments[key] === id);
    });

    // Update piggy expression live
    const mood = this.getPiggyMood(snap);
    const piggyImg = this.root.querySelector('[data-bind="piggy-img"]') as HTMLImageElement | null;
    if (piggyImg && !piggyImg.src.endsWith(mood.img)) {
      piggyImg.src = mood.img;
    }
    const piggyBubble = this.root.querySelector('[data-bind="piggy-bubble"]');
    if (piggyBubble) {
      piggyBubble.textContent = mood.bubble;
      piggyBubble.className = `piggy-bubble ${mood.warn ? 'warn' : ''}`;
    }
  }

  private updateMuteButton(): void {
    const btn = this.root.querySelector('#btn-mute');
    if (btn) {
      btn.textContent = isMuted() ? '🔇' : '🔊';
    }
  }

  private wireInteractiveEvents(snap: GameStateSnapshot): void {
    const muteBtn = this.root.querySelector('#btn-mute');
    muteBtn?.addEventListener('click', () => {
      toggleMute();
      this.updateMuteButton();
    });

    const startBtn = this.root.querySelector('#btn-start-game');
    startBtn?.addEventListener('click', () => this.handleStart());

    const playAgainBtn = this.root.querySelector('#btn-play-again');
    playAgainBtn?.addEventListener('click', () => this.handleRestart());

    const nextMonthBtn = this.root.querySelector('#btn-next-month');
    nextMonthBtn?.addEventListener('click', () => this.handleNextMonth());

    if (snap.phase === 'allocate') {
      this.root.querySelectorAll<HTMLInputElement>('[data-slider]').forEach((input) => {
        const key = input.dataset.slider as keyof Allocation;
        input.addEventListener('input', () => {
          unlockAndStartBgm();
          this.engine.setBucket(key, Number(input.value));
          const clamped = this.engine.getSnapshot().allocation[key];
          if (Number(input.value) !== clamped) {
            input.value = String(clamped);
          }
        });
      });

      this.root.querySelectorAll<HTMLButtonElement>('[data-commit-key]').forEach((btn) => {
        btn.addEventListener('click', () => {
          unlockAndStartBgm();
          playClick();
          const key = btn.dataset.commitKey as keyof CommitmentsState;
          const id = btn.dataset.commitId as string;
          this.engine.setCommitment(key, id);
        });
      });

      this.root.querySelector('#btn-snap-503020')?.addEventListener('click', () => {
        unlockAndStartBgm();
        playClick();
        this.engine.snap503020();
      });

      this.root.querySelector('#btn-balance-savings')?.addEventListener('click', () => {
        unlockAndStartBgm();
        playClick();
        this.engine.balanceIntoSavings();
      });

      this.root.querySelector('#btn-run-month')?.addEventListener('click', () => {
        unlockAndStartBgm();
        playClick();
        this.engine.runMonth();
      });
    }

    if (snap.phase === 'surprise') {
      this.root.querySelectorAll<HTMLButtonElement>('[data-resolve]').forEach((btn) => {
        btn.addEventListener('click', () => {
          unlockAndStartBgm();
          playClick();
          const method = btn.dataset.resolve as SurpriseResolution;
          this.engine.resolveSurprise(method);
        });
      });
    }
  }
}

async function boot(): Promise<void> {
  try {
    await document.fonts.ready;
  } catch {
    // Continue even if font readiness check isn't supported
  }
  const root = document.getElementById('app');
  const canvas = document.getElementById('fx-canvas') as HTMLCanvasElement | null;
  if (root && canvas) {
    new PaycheckBalanceApp(root, canvas);
  }
}

void boot();
