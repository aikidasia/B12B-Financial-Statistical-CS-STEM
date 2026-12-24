import EventEmitter from 'eventemitter3';
import {
  COMMITMENT_CATEGORIES,
  MILESTONE_THRESHOLDS,
  MIN_GROCERIES,
  PAYCHECK,
  SAVINGS_GOAL,
  SLIDER_STEP,
  STARTING_CHECKING,
  STARTING_SAVINGS,
  SURPRISE_BILLS,
  TOTAL_MONTHS,
} from './data';
import {
  ActiveSurprise,
  Allocation,
  CommitmentsState,
  GamePhase,
  GameStateSnapshot,
  LedgerEntry,
  MonthRecord,
  ScreenType,
  SurpriseResolution,
} from './types';

interface ScheduledEvent {
  day: number;
  triggered: boolean;
  run: () => void;
}

export class BudgetEngine extends EventEmitter {
  private phase: GamePhase = 'title';
  private month = 1;
  private simDay = 1;
  private checking = STARTING_CHECKING;
  private savings = STARTING_SAVINGS;
  private overdraftCount = 0;
  private commitments: CommitmentsState = {
    housing: 'studio',
    transit: 'car',
    subscriptions: 'all',
  };
  private allocation: Allocation = {
    needs: 1650,
    wants: 750,
    savings: 600,
  };
  private ledger: LedgerEntry[] = [];
  private activeSurprise: ActiveSurprise | null = null;
  private history: MonthRecord[] = [];
  private unlockedMilestones: number[] = [];
  private lastMonthSaved = 0;
  private overdraftShortfall = 0;
  private overdraftCause = '';

  private simTimer = 0;
  private scheduled: ScheduledEvent[] = [];
  private wantsSecondHalfAmount = 0;
  private wantsSecondHalfCut = false;
  private monthSurprisePaid = 0;
  private paused = false;

  constructor() {
    super();
    this.resetInternal('title');
  }

  private resetInternal(initialPhase: GamePhase): void {
    this.phase = initialPhase;
    this.month = 1;
    this.simDay = 1;
    this.checking = STARTING_CHECKING;
    this.savings = STARTING_SAVINGS;
    this.overdraftCount = 0;
    this.commitments = {
      housing: 'studio',
      transit: 'car',
      subscriptions: 'all',
    };
    this.allocation = {
      needs: this.getMinNeedsTotal(),
      wants: PAYCHECK.netPay - this.getMinNeedsTotal() - 600,
      savings: 600,
    };
    this.ledger = [];
    this.activeSurprise = null;
    this.history = [];
    this.unlockedMilestones = [];
    this.lastMonthSaved = 0;
    this.overdraftShortfall = 0;
    this.overdraftCause = '';
    this.scheduled = [];
    this.simTimer = 0;
    this.wantsSecondHalfAmount = 0;
    this.wantsSecondHalfCut = false;
    this.monthSurprisePaid = 0;
    this.paused = false;
    this.emitChange();
  }

  public startGame(): void {
    this.resetInternal('allocate');
    this.emit('started');
  }

  public restartGame(): void {
    this.resetInternal('allocate');
    this.emit('started');
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public getCommitmentCost(key: keyof CommitmentsState): number {
    const cat = COMMITMENT_CATEGORIES.find((c) => c.key === key);
    if (!cat) return 0;
    const choice = cat.choices.find((ch) => ch.id === this.commitments[key]);
    return choice ? choice.cost : cat.choices[0].cost;
  }

  public getFixedNeeds(): number {
    return this.getCommitmentCost('housing') + this.getCommitmentCost('transit');
  }

  public getMinNeedsTotal(): number {
    return this.getFixedNeeds() + MIN_GROCERIES;
  }

  public getFixedWants(): number {
    return this.getCommitmentCost('subscriptions');
  }

  public getRemainingToAllocate(): number {
    return PAYCHECK.netPay - (this.allocation.needs + this.allocation.wants + this.allocation.savings);
  }

  public setCommitment(key: keyof CommitmentsState, choiceId: string): void {
    if (this.phase !== 'allocate') return;
    if (this.commitments[key] === choiceId) return;

    const prevFixedNeeds = this.getFixedNeeds();
    const prevFixedWants = this.getFixedWants();

    this.commitments[key] = choiceId;

    const nextMinNeeds = this.getMinNeedsTotal();
    const nextFixedWants = this.getFixedWants();
    const needsDelta = this.getFixedNeeds() - prevFixedNeeds;
    const wantsDelta = nextFixedWants - prevFixedWants;

    if (needsDelta < 0) {
      // Lowering fixed needs frees money into unallocated pool
      this.allocation.needs = Math.max(nextMinNeeds, this.allocation.needs + needsDelta);
    } else if (this.allocation.needs < nextMinNeeds) {
      this.allocation.needs = nextMinNeeds;
    }

    if (wantsDelta < 0) {
      this.allocation.wants = Math.max(nextFixedWants, this.allocation.wants + wantsDelta);
    } else if (this.allocation.wants < nextFixedWants) {
      this.allocation.wants = nextFixedWants;
    }

    this.emitChange();
  }

  public setBucket(bucket: keyof Allocation, rawValue: number): void {
    if (this.phase !== 'allocate') return;
    const snapped = Math.round(rawValue / SLIDER_STEP) * SLIDER_STEP;
    const minVal =
      bucket === 'needs'
        ? this.getMinNeedsTotal()
        : bucket === 'wants'
          ? this.getFixedWants()
          : 0;
    const clamped = Math.max(minVal, Math.min(PAYCHECK.netPay, snapped));
    if (this.allocation[bucket] === clamped) return;
    this.allocation[bucket] = clamped;
    this.emit('allocationTick');
    this.emitChange();
  }

  public balanceIntoSavings(): void {
    if (this.phase !== 'allocate') return;
    const rem = this.getRemainingToAllocate();
    if (rem === 0) return;

    if (rem > 0) {
      this.allocation.savings += rem;
    } else {
      // Over-allocated: trim savings first, then variable wants, then variable needs
      let excess = -rem;
      const trimSav = Math.min(this.allocation.savings, excess);
      this.allocation.savings -= trimSav;
      excess -= trimSav;

      if (excess > 0) {
        const varWants = Math.max(0, this.allocation.wants - this.getFixedWants());
        const trimWants = Math.min(varWants, excess);
        this.allocation.wants -= trimWants;
        excess -= trimWants;
      }

      if (excess > 0) {
        const varNeeds = Math.max(0, this.allocation.needs - this.getMinNeedsTotal());
        const trimNeeds = Math.min(varNeeds, excess);
        this.allocation.needs -= trimNeeds;
      }
    }
    this.emitChange();
  }

  public snap503020(): void {
    if (this.phase !== 'allocate') return;
    const minNeeds = this.getMinNeedsTotal();
    const minWants = this.getFixedWants();
    const targetNeeds = Math.max(minNeeds, Math.round((PAYCHECK.netPay * 0.5) / SLIDER_STEP) * SLIDER_STEP);
    const targetSavings = Math.round((PAYCHECK.netPay * 0.2) / SLIDER_STEP) * SLIDER_STEP;
    let targetWants = PAYCHECK.netPay - targetNeeds - targetSavings;

    if (targetWants < minWants) {
      targetWants = minWants;
      const remSavings = Math.max(0, PAYCHECK.netPay - targetNeeds - targetWants);
      this.allocation = { needs: targetNeeds, wants: targetWants, savings: remSavings };
    } else {
      this.allocation = { needs: targetNeeds, wants: targetWants, savings: targetSavings };
    }
    this.emitChange();
  }

  public runMonth(): void {
    if (this.phase !== 'allocate') return;
    if (this.getRemainingToAllocate() !== 0) return;

    this.phase = 'simulating';
    this.simDay = 1;
    this.simTimer = 0;
    this.ledger = [];
    this.activeSurprise = null;
    this.monthSurprisePaid = 0;
    this.wantsSecondHalfCut = false;

    const fixedNeeds = this.getFixedNeeds();
    const varNeeds = Math.max(0, this.allocation.needs - fixedNeeds);
    const fixedWants = this.getFixedWants();
    const varWants = Math.max(0, this.allocation.wants - fixedWants);
    const wantsFirstHalf = Math.round(varWants * 0.5);
    this.wantsSecondHalfAmount = varWants - wantsFirstHalf;
    const plannedSavings = this.allocation.savings;

    const events: ScheduledEvent[] = [
      {
        day: 1,
        triggered: false,
        run: () => {
          this.checking += PAYCHECK.netPay;
          this.pushLedger(1, 'Paycheck Deposited (Net Take-Home)', PAYCHECK.netPay, 'income');
        },
      },
      {
        day: 3,
        triggered: false,
        run: () => {
          this.checking -= fixedNeeds;
          this.pushLedger(3, 'Fixed Needs (Rent & Commute)', -fixedNeeds, 'fixed');
        },
      },
      {
        day: 7,
        triggered: false,
        run: () => {
          this.checking -= fixedWants;
          this.pushLedger(7, 'Fixed Wants (Subscriptions)', -fixedWants, 'fixed');
        },
      },
      {
        day: 12,
        triggered: false,
        run: () => {
          this.checking -= varNeeds;
          this.pushLedger(12, 'Groceries & Household Essentials', -varNeeds, 'variable');
        },
      },
      {
        day: 15,
        triggered: false,
        run: () => {
          if (wantsFirstHalf > 0) {
            this.checking -= wantsFirstHalf;
            this.pushLedger(15, 'Dining & Entertainment (1st Half)', -wantsFirstHalf, 'variable');
          }
        },
      },
    ];

    const surprise = SURPRISE_BILLS[this.month];
    if (surprise) {
      const discountApplied = Boolean(
        surprise.discountKey &&
        surprise.discountChoiceId &&
        this.commitments[surprise.discountKey] === surprise.discountChoiceId &&
        surprise.discountedCost !== undefined
      );
      const actualCost = discountApplied ? (surprise.discountedCost as number) : surprise.baseCost;

      events.push({
        day: surprise.day,
        triggered: false,
        run: () => {
          this.activeSurprise = { bill: surprise, actualCost, discountApplied };
          this.pushLedger(surprise.day, `ALERT: ${surprise.title}`, -actualCost, 'surprise');
          this.phase = 'surprise';
          this.emit('surpriseAlert', this.activeSurprise);
        },
      });
    }

    events.push(
      {
        day: 26,
        triggered: false,
        run: () => {
          if (this.wantsSecondHalfCut) {
            this.pushLedger(26, 'Dining & Fun (Trimmed for Emergency)', 0, 'variable');
          } else if (this.wantsSecondHalfAmount > 0) {
            this.checking -= this.wantsSecondHalfAmount;
            this.pushLedger(26, 'Dining & Entertainment (2nd Half)', -this.wantsSecondHalfAmount, 'variable');
          }
        },
      },
      {
        day: 29,
        triggered: false,
        run: () => {
          // Transfer planned savings (clamped to checking >= 0 so we never self-overdraft on transfer)
          const transfer = Math.min(plannedSavings, Math.max(0, this.checking));
          this.checking -= transfer;
          this.savings += transfer;
          this.lastMonthSaved = transfer;
          this.pushLedger(29, 'Monthly Transfer to Savings Piggy', transfer, 'savings');
          this.checkMilestones();
          this.emit('savingsDeposit', transfer);
        },
      },
      {
        day: 30,
        triggered: false,
        run: () => {
          this.finishMonth();
        },
      }
    );

    this.scheduled = events.sort((a, b) => a.day - b.day);
    // Trigger Day 1 immediately so feedback is instant
    this.processDueEvents();
    this.emitChange();
  }

  public getSurpriseOptions(): {
    canBuffer: boolean;
    canWantsCut: boolean;
    canSplit: boolean;
    mustOverdraft: boolean;
    availableCheckingPlusWants: number;
    splitCheckingPart: number;
    splitBufferPart: number;
    cost: number;
  } {
    const cost = this.activeSurprise?.actualCost ?? 0;
    // Checking currently holds: startingChecking + unspent wantsSecondHalf + plannedSavings
    // Spending from checking without touching plannedSavings leaves plannedSavings intact if possible.
    const availableCheckingPlusWants = Math.max(0, this.checking - this.allocation.savings);
    const canBuffer = this.savings >= cost;
    const canWantsCut = availableCheckingPlusWants >= cost;
    const totalAvailable = availableCheckingPlusWants + this.savings;
    const canSplit = !canBuffer && !canWantsCut && totalAvailable >= cost;
    const mustOverdraft = totalAvailable < cost;
    const splitCheckingPart = Math.min(availableCheckingPlusWants, cost);
    const splitBufferPart = Math.max(0, cost - splitCheckingPart);

    return {
      canBuffer,
      canWantsCut,
      canSplit,
      mustOverdraft,
      availableCheckingPlusWants,
      splitCheckingPart,
      splitBufferPart,
      cost,
    };
  }

  public resolveSurprise(method: SurpriseResolution): void {
    if (this.phase !== 'surprise' || !this.activeSurprise) return;
    const opts = this.getSurpriseOptions();
    const { bill, actualCost } = this.activeSurprise;

    if (method === 'buffer' && opts.canBuffer) {
      this.savings -= actualCost;
      this.monthSurprisePaid = actualCost;
      this.pushLedger(bill.day, `Paid from Emergency Buffer`, 0, 'fixed');
    } else if (method === 'wants_cut' && opts.canWantsCut) {
      this.wantsSecondHalfCut = true;
      this.checking -= actualCost;
      this.monthSurprisePaid = actualCost;
      this.pushLedger(bill.day, `Paid via Checking & Trimmed Wants`, 0, 'fixed');
    } else if (method === 'split' && (opts.canSplit || opts.availableCheckingPlusWants + this.savings >= actualCost)) {
      this.wantsSecondHalfCut = true;
      this.checking -= opts.splitCheckingPart;
      this.savings -= opts.splitBufferPart;
      this.monthSurprisePaid = actualCost;
      this.pushLedger(
        bill.day,
        `Split: $${opts.splitCheckingPart} Checking + $${opts.splitBufferPart} Buffer`,
        0,
        'fixed'
      );
    } else {
      // Overdraft loss!
      const totalAvail = opts.availableCheckingPlusWants + this.savings;
      this.overdraftShortfall = Math.max(1, actualCost - totalAvail);
      this.overdraftCause = `${bill.title} ($${actualCost})`;
      this.overdraftCount += 1;
      this.checking -= actualCost;
      this.phase = 'overdraft';
      this.emit('overdraft');
      this.emitChange();
      return;
    }

    this.activeSurprise = null;
    this.phase = 'simulating';
    this.emit('surpriseResolved');
    this.emitChange();
  }

  private checkMilestones(): void {
    let newlyUnlocked = false;
    for (const m of MILESTONE_THRESHOLDS) {
      if (this.savings >= m.amount && !this.unlockedMilestones.includes(m.amount)) {
        this.unlockedMilestones.push(m.amount);
        newlyUnlocked = true;
      }
    }
    if (newlyUnlocked) {
      this.emit('milestoneUnlocked', this.unlockedMilestones);
    }
  }

  private finishMonth(): void {
    this.history.push({
      month: this.month,
      saved: this.lastMonthSaved,
      surprisePaid: this.monthSurprisePaid,
      endedChecking: this.checking,
      endedSavings: this.savings,
    });

    if (this.month >= TOTAL_MONTHS) {
      this.phase = 'victory';
      this.emit('gameComplete', this.savings >= SAVINGS_GOAL);
    } else {
      this.phase = 'month_summary';
      this.emit('monthComplete', this.month);
    }
    this.emitChange();
  }

  public nextMonth(): void {
    if (this.phase !== 'month_summary') return;
    this.month += 1;
    this.simDay = 1;
    this.ledger = [];
    this.phase = 'allocate';
    this.emitChange();
  }

  public step(dt: number): void {
    if (this.paused || this.phase !== 'simulating') return;
    const clamped = Math.min(Math.max(dt, 0), 0.1);
    // ~14 simulated days per real second => ~2.1s full month playback
    this.simTimer += clamped * 14.0;
    const nextDay = Math.min(30, 1 + Math.floor(this.simTimer));
    if (nextDay !== this.simDay) {
      this.simDay = nextDay;
      this.processDueEvents();
      this.emitChange();
    }
  }

  private processDueEvents(): void {
    for (const ev of this.scheduled) {
      if (!ev.triggered && ev.day <= this.simDay) {
        ev.triggered = true;
        ev.run();
        if (this.phase !== 'simulating') {
          break;
        }
      }
    }
  }

  private pushLedger(day: number, label: string, amount: number, kind: LedgerEntry['kind']): void {
    this.ledger.push({
      id: `m${this.month}_d${day}_${this.ledger.length}`,
      day,
      label,
      amount,
      kind,
    });
  }

  public getSnapshot(): GameStateSnapshot {
    const screen: ScreenType =
      this.phase === 'title'
        ? 'title'
        : this.phase === 'victory' || this.phase === 'overdraft'
          ? 'gameover'
          : 'playing';

    return {
      screen,
      phase: this.phase,
      score: this.savings,
      lives: this.overdraftCount === 0 ? 1 : 0,
      month: this.month,
      totalMonths: TOTAL_MONTHS,
      simDay: this.simDay,
      checking: this.checking,
      savings: this.savings,
      savingsGoal: SAVINGS_GOAL,
      overdraftCount: this.overdraftCount,
      allocation: { ...this.allocation },
      commitments: { ...this.commitments },
      fixedNeeds: this.getFixedNeeds(),
      minGroceries: MIN_GROCERIES,
      minNeedsTotal: this.getMinNeedsTotal(),
      fixedWants: this.getFixedWants(),
      remainingToAllocate: this.getRemainingToAllocate(),
      ledger: this.ledger.slice(),
      activeSurprise: this.activeSurprise,
      history: this.history.slice(),
      unlockedMilestones: this.unlockedMilestones.slice(),
      lastMonthSaved: this.lastMonthSaved,
      overdraftShortfall: this.overdraftShortfall,
      overdraftCause: this.overdraftCause,
      player: {
        month: this.month,
        savings: this.savings,
        checking: this.checking,
        phase: this.phase,
      },
    };
  }

  private emitChange(): void {
    this.emit('change', this.getSnapshot());
  }
}
