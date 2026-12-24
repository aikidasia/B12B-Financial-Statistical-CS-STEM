import { CarnivalAudio } from './audio';
import {
  AUDIT_CASES,
  computeTrueEv,
  formatMoney,
  getActiveOutcomes,
  getCaseById,
  getExpectedVerdict,
  parseNumericInput,
  verdictLabel,
} from './cases';
import { ConvergenceChartRenderer } from './chart';
import { ActuarialFxOverlay } from './fx';
import { SimVisualRenderer } from './simVisual';
import type {
  AuditCaseDef,
  CaseAuditState,
  CaseId,
  GameHandle,
  GameStateSnapshot,
  OutcomeDef,
  ScreenMode,
  SimSpeed,
  Verdict,
} from './types';

function createInitialAuditState(def: AuditCaseDef): CaseAuditState {
  const rowInputs: Record<string, string> = {};
  const outcomeCounts: Record<string, number> = {};
  for (const o of def.outcomes) {
    rowInputs[o.id] = '';
    outcomeCounts[o.id] = 0;
  }
  return {
    caseId: def.id,
    phase: 1,
    rowInputs,
    evInput: '',
    selectedVerdict: null,
    phase1Verified: false,
    phase2Verified: false,
    predictedEvPhase1: null,
    predictedEvPhase2: null,
    trialsRun: 0,
    maxTrials: 1000,
    totalNetProfit: 0,
    phase2TrialsRun: 0,
    phase2NetProfit: 0,
    avgHistory: [],
    phase2AvgHistory: [],
    outcomeCounts,
    lastOutcomeId: null,
    lastNetDelta: 0,
    weightShifted: false,
    awaitingRecalc: false,
    auditPassed: false,
    showHint: false,
  };
}

class HouseEdgeAuditorApp {
  private screen: ScreenMode = 'title';
  private activeCaseId: CaseId = 'spinner';
  private audits: Record<CaseId, CaseAuditState>;
  private score = 0;
  private exactCalculations = 0;
  private simRunning = false;
  private simSpeed: SimSpeed = 10;
  private simAccumulator = 0;
  private paused = false;
  private rafId: number | null = null;
  private lastFrameTime = 0;
  private gameoverDismissed = false;

  private audio: CarnivalAudio;
  private fx: ActuarialFxOverlay;
  private simVisual: SimVisualRenderer;
  private chart: ConvergenceChartRenderer;

  // DOM elements
  private titleOverlay: HTMLElement;
  private dashboard: HTMLElement;
  private gameoverOverlay: HTMLElement;
  private alertBanner: HTMLElement;
  private alertTitle: HTMLElement;
  private alertDetail: HTMLElement;
  private caseBadge: HTMLElement;
  private caseTitle: HTMLElement;
  private caseCost: HTMLElement;
  private caseDesc: HTMLElement;
  private evTableBody: HTMLElement;
  private totalEvInput: HTMLInputElement;
  private evCheckMark: HTMLElement;
  private calcFeedback: HTMLElement;
  private hintBox: HTMLElement;
  private btnPlaySim: HTMLButtonElement;
  private btnSubmitEv: HTMLButtonElement;
  private btnMute: HTMLButtonElement;
  private muteIcon: HTMLElement;
  private hudScore: HTMLElement;
  private hudProgress: HTMLElement;
  private hudRank: HTMLElement;
  private teleTrials: HTMLElement;
  private teleAvg: HTMLElement;
  private telePred: HTMLElement;
  private teleTotal: HTMLElement;
  private freqStrip: HTMLElement;

  constructor() {
    this.audits = {
      spinner: createInitialAuditState(getCaseById('spinner')),
      raffle: createInitialAuditState(getCaseById('raffle')),
      warranty: createInitialAuditState(getCaseById('warranty')),
    };

    this.audio = new CarnivalAudio();
    this.fx = new ActuarialFxOverlay(document.getElementById('fx-canvas') as HTMLCanvasElement);
    this.simVisual = new SimVisualRenderer(
      document.getElementById('sim-visual-canvas') as HTMLCanvasElement
    );
    this.chart = new ConvergenceChartRenderer(
      document.getElementById('chart-canvas') as HTMLCanvasElement
    );

    this.titleOverlay = document.getElementById('title-overlay')!;
    this.dashboard = document.getElementById('dashboard')!;
    this.gameoverOverlay = document.getElementById('gameover-overlay')!;
    this.alertBanner = document.getElementById('alert-banner')!;
    this.alertTitle = document.getElementById('alert-title')!;
    this.alertDetail = document.getElementById('alert-detail')!;
    this.caseBadge = document.getElementById('case-badge')!;
    this.caseTitle = document.getElementById('case-title')!;
    this.caseCost = document.getElementById('case-cost')!;
    this.caseDesc = document.getElementById('case-desc')!;
    this.evTableBody = document.getElementById('ev-table-body')!;
    this.totalEvInput = document.getElementById('input-total-ev') as HTMLInputElement;
    this.evCheckMark = document.getElementById('ev-check-mark')!;
    this.calcFeedback = document.getElementById('calc-feedback')!;
    this.hintBox = document.getElementById('hint-box')!;
    this.btnPlaySim = document.getElementById('btn-play-sim') as HTMLButtonElement;
    this.btnSubmitEv = document.getElementById('btn-submit-ev') as HTMLButtonElement;
    this.btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
    this.muteIcon = document.getElementById('mute-icon')!;
    this.hudScore = document.getElementById('hud-score')!;
    this.hudProgress = document.getElementById('hud-progress')!;
    this.hudRank = document.getElementById('hud-rank')!;
    this.teleTrials = document.getElementById('tele-trials')!;
    this.teleAvg = document.getElementById('tele-avg')!;
    this.telePred = document.getElementById('tele-pred')!;
    this.teleTotal = document.getElementById('tele-total')!;
    this.freqStrip = document.getElementById('freq-strip')!;

    this.bindEvents();
    this.syncSpeedButtons();
    this.syncMuteButton();
    this.renderActiveCaseUI();
    this.registerWindowHandle();
    this.startLoop();
  }

  private get activeDef(): AuditCaseDef {
    return getCaseById(this.activeCaseId);
  }

  private get activeAudit(): CaseAuditState {
    return this.audits[this.activeCaseId];
  }

  private bindEvents(): void {
    const startBtn = document.getElementById('btn-start')!;
    startBtn.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playClick();
      this.startAudit();
    });

    // Case tabs
    document.querySelectorAll<HTMLButtonElement>('.case-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playClick();
        const id = tab.dataset.case as CaseId;
        this.selectCase(id);
      });
    });

    // Mute button
    this.btnMute.addEventListener('click', () => {
      this.audio.toggleMute();
      this.syncMuteButton();
    });

    // Total EV input
    this.totalEvInput.addEventListener('input', () => {
      const audit = this.activeAudit;
      audit.evInput = this.totalEvInput.value;
      this.validateTotalEvInline();
    });

    this.totalEvInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.submitPrediction();
      }
    });

    // Verdict buttons
    document.querySelectorAll<HTMLButtonElement>('.verdict-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playClick();
        this.activeAudit.selectedVerdict = btn.dataset.verdict as Verdict;
        this.syncVerdictButtons();
      });
    });

    // Verify Prediction
    this.btnSubmitEv.addEventListener('click', () => {
      this.audio.unlock();
      this.submitPrediction();
    });

    // Hint button
    document.getElementById('btn-hint')!.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playClick();
      this.activeAudit.showHint = !this.activeAudit.showHint;
      this.renderHintBox();
    });

    // Simulator Play/Pause
    this.btnPlaySim.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playClick();
      this.toggleSim();
    });

    // Speed buttons
    document.querySelectorAll<HTMLButtonElement>('.speed-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playClick();
        const spd = Number(btn.dataset.speed) as SimSpeed;
        this.setSpeed(spd);
      });
    });

    // Reset simulator
    document.getElementById('btn-reset-sim')!.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playClick();
      this.resetActiveSimulation();
    });

    // Game Over actions
    document.getElementById('btn-replay')!.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playClick();
      this.resetAllAudits();
    });

    document.getElementById('btn-keep-exploring')!.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playClick();
      this.gameoverDismissed = true;
      this.screen = 'playing';
      this.gameoverOverlay.classList.add('hidden');
      this.updateHandleState();
    });

    // Keyboard shortcuts (ignored while typing in an input)
    window.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (this.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.audio.unlock();
        this.startAudit();
        return;
      }
      if (this.screen !== 'playing') return;

      if (e.key === ' ') {
        e.preventDefault();
        this.toggleSim();
      } else if (e.key === '1') {
        this.selectCase('spinner');
      } else if (e.key === '2') {
        this.selectCase('raffle');
      } else if (e.key === '3') {
        this.selectCase('warranty');
      } else if (e.key.toLowerCase() === 'm') {
        this.audio.toggleMute();
        this.syncMuteButton();
      }
    });

    // Responsive resize
    window.addEventListener('resize', () => {
      this.fx.resize();
      this.simVisual.resize();
      this.chart.resize();
    });
  }

  public startAudit(): void {
    this.screen = 'playing';
    this.titleOverlay.classList.add('hidden');
    this.dashboard.classList.remove('hidden');
    // Resize canvases now that dashboard is visible
    requestAnimationFrame(() => {
      this.fx.resize();
      this.simVisual.resize();
      this.chart.resize();
      this.simVisual.render(this.activeDef, this.activeAudit);
      this.chart.render(this.activeDef, this.activeAudit);
    });
    this.updateHandleState();
  }

  public selectCase(id: CaseId): void {
    if (!this.audits[id]) return;
    this.simRunning = false;
    this.updateCalliopeTempo();
    this.activeCaseId = id;
    this.renderActiveCaseUI();
    this.updateHandleState();
  }

  public setSpeed(speed: SimSpeed): void {
    this.simSpeed = speed;
    this.syncSpeedButtons();
    this.updateCalliopeTempo();
    this.updateHandleState();
  }

  public toggleSim(): void {
    const audit = this.activeAudit;
    if (audit.awaitingRecalc) {
      this.audio.playError();
      this.setFeedback(
        'Recalculate the new Phase 2 Expected Value & Verdict before resuming!',
        false
      );
      return;
    }
    if (audit.trialsRun >= audit.maxTrials) {
      this.resetActiveSimulation();
    }
    this.simRunning = !this.simRunning;
    this.syncPlayButton();
    this.updateCalliopeTempo();
    this.updateHandleState();
  }

  private resetActiveSimulation(): void {
    const def = this.activeDef;
    const audit = this.activeAudit;
    this.simRunning = false;
    this.simAccumulator = 0;
    audit.trialsRun = 0;
    audit.totalNetProfit = 0;
    audit.phase2TrialsRun = 0;
    audit.phase2NetProfit = 0;
    audit.avgHistory = [];
    audit.phase2AvgHistory = [];
    audit.lastOutcomeId = null;
    audit.lastNetDelta = 0;
    for (const o of def.outcomes) {
      audit.outcomeCounts[o.id] = 0;
    }

    // If resetting rigged spinner, revert to Phase 1 so the player can experience the Trial-500 twist again
    if (def.shiftAtTrial && audit.weightShifted) {
      audit.weightShifted = false;
      audit.awaitingRecalc = false;
      audit.phase = 1;
      // Restore phase 1 verified inputs if already verified
      if (audit.phase1Verified && audit.predictedEvPhase1 !== null) {
        for (const o of def.outcomes) {
          audit.rowInputs[o.id] = (o.netPayoff * o.probability).toFixed(2);
        }
        audit.evInput = audit.predictedEvPhase1.toFixed(2);
        audit.selectedVerdict = getExpectedVerdict(audit.predictedEvPhase1);
      }
      this.renderActiveCaseUI();
    } else {
      this.syncPlayButton();
      this.renderTelemetry();
      this.renderFreqStrip();
    }
    this.updateCalliopeTempo();
    this.updateHandleState();
  }

  private resetAllAudits(): void {
    this.audits = {
      spinner: createInitialAuditState(getCaseById('spinner')),
      raffle: createInitialAuditState(getCaseById('raffle')),
      warranty: createInitialAuditState(getCaseById('warranty')),
    };
    this.score = 0;
    this.exactCalculations = 0;
    this.simRunning = false;
    this.gameoverDismissed = false;
    this.activeCaseId = 'spinner';
    this.screen = 'playing';
    this.gameoverOverlay.classList.add('hidden');
    this.renderActiveCaseUI();
    this.updateHud();
    this.updateCalliopeTempo();
    this.updateHandleState();
  }

  private renderActiveCaseUI(): void {
    const def = this.activeDef;
    const audit = this.activeAudit;
    const outcomes = getActiveOutcomes(def, audit.phase);

    // Tabs active state
    document.querySelectorAll<HTMLButtonElement>('.case-tab').forEach((tab) => {
      const id = tab.dataset.case as CaseId;
      tab.classList.toggle('active', id === this.activeCaseId);
      const st = document.getElementById(`status-${id}`);
      if (st) {
        const a = this.audits[id];
        st.classList.remove('passed', 'alert');
        if (a.auditPassed) {
          st.textContent = 'PASS';
          st.classList.add('passed');
        } else if (a.awaitingRecalc) {
          st.textContent = 'RIGGED!';
          st.classList.add('alert');
        } else {
          st.textContent = 'AUDIT';
        }
      }
    });

    // Alert banner
    if (audit.awaitingRecalc && def.shiftAlertTitle) {
      this.alertBanner.classList.remove('hidden');
      this.alertTitle.textContent = def.shiftAlertTitle;
      this.alertDetail.textContent = def.shiftAlertDetail ?? '';
    } else {
      this.alertBanner.classList.add('hidden');
    }

    // Header copy
    this.caseBadge.textContent =
      audit.phase === 2 ? `${def.badgeText} • PHASE 2` : def.badgeText;
    this.caseTitle.textContent = def.title;
    this.caseCost.textContent = def.costLabel;
    this.caseDesc.textContent = def.description;

    // Build EV table rows
    this.evTableBody.innerHTML = '';
    outcomes.forEach((o) => {
      const tr = document.createElement('tr');
      const netClass = o.netPayoff > 0 ? 'pos-val' : o.netPayoff < 0 ? 'neg-val' : '';
      const probChanged =
        audit.phase === 2 &&
        def.outcomes.find((orig) => orig.id === o.id)?.probability !== o.probability;

      tr.innerHTML = `
        <td>
          <div class="outcome-cell">
            <span class="color-dot" style="background:${o.color}"></span>
            <span>${o.label}</span>
          </div>
        </td>
        <td class="num-col mono-val ${netClass}">${formatMoney(o.netPayoff)}</td>
        <td class="num-col mono-val">
          <span class="${probChanged ? 'shifted-prob' : ''}">${Math.round(o.probability * 1000) % 10 !== 0 ? o.probability.toFixed(3) : o.probability.toFixed(2)}</span>
        </td>
        <td class="num-col">
          <div class="row-input-wrap">
            <input
              type="text"
              inputmode="decimal"
              class="row-input"
              data-outcome="${o.id}"
              placeholder="0.00"
              autocomplete="off"
              value="${audit.rowInputs[o.id] ?? ''}"
            />
            <span class="row-check" id="check-${o.id}"></span>
          </div>
        </td>
      `;
      this.evTableBody.appendChild(tr);

      const inp = tr.querySelector<HTMLInputElement>('.row-input')!;
      inp.addEventListener('input', () => {
        audit.rowInputs[o.id] = inp.value;
        this.validateRowInline(o, inp, true);
      });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.submitPrediction();
        }
      });

      this.validateRowInline(o, inp, false);
    });

    // Total EV & verdict
    this.totalEvInput.value = audit.evInput;
    this.validateTotalEvInline();
    this.syncVerdictButtons();
    this.renderHintBox();
    this.syncPlayButton();
    this.renderTelemetry();
    this.renderFreqStrip();
    this.updateHud();

    // Feedback text
    const isVerified = audit.phase === 1 ? audit.phase1Verified : audit.phase2Verified;
    if (audit.auditPassed) {
      this.setFeedback('Audit Certified! 1,000 trials converged right onto your EV prediction.', true);
    } else if (audit.awaitingRecalc) {
      this.setFeedback(
        'Hidden Weight shifted the wheel! Recalculate x·P(x), Total EV, and Verdict for Phase 2.',
        false
      );
    } else if (isVerified) {
      this.setFeedback('Exact EV verified! Press PLAY to watch 1,000 trials converge.', true);
    } else {
      this.setFeedback('', true);
    }
  }

  private validateRowInline(o: OutcomeDef, inp: HTMLInputElement, playChime: boolean): boolean {
    const checkEl = document.getElementById(`check-${o.id}`);
    const parsed = parseNumericInput(inp.value);
    const expected = Math.round(o.netPayoff * o.probability * 1000) / 1000;

    if (parsed === null) {
      inp.classList.remove('exact', 'wrong');
      if (checkEl) {
        checkEl.textContent = '';
        checkEl.className = 'row-check';
      }
      return false;
    }

    const ok = Math.abs(parsed - expected) < 0.006;
    const wasExact = inp.classList.contains('exact');
    inp.classList.toggle('exact', ok);
    inp.classList.toggle('wrong', !ok);
    if (checkEl) {
      checkEl.textContent = ok ? '✓' : '✗';
      checkEl.className = ok ? 'row-check ok' : 'row-check bad';
    }
    if (ok && !wasExact && playChime) {
      this.audio.playRowExact();
      this.fx.triggerMiniSpark(0.32, 0.45, '#06d6a0');
    }
    return ok;
  }

  private validateTotalEvInline(): boolean {
    const audit = this.activeAudit;
    const outcomes = getActiveOutcomes(this.activeDef, audit.phase);
    const trueEv = computeTrueEv(outcomes);
    const parsed = parseNumericInput(this.totalEvInput.value);

    if (parsed === null) {
      this.totalEvInput.classList.remove('exact', 'wrong');
      this.evCheckMark.textContent = '';
      this.evCheckMark.className = 'row-check';
      return false;
    }

    const ok = Math.abs(parsed - trueEv) < 0.006;
    this.totalEvInput.classList.toggle('exact', ok);
    this.totalEvInput.classList.toggle('wrong', !ok);
    this.evCheckMark.textContent = ok ? '✓' : '✗';
    this.evCheckMark.className = ok ? 'row-check ok' : 'row-check bad';
    return ok;
  }

  private syncVerdictButtons(): void {
    const selected = this.activeAudit.selectedVerdict;
    document.querySelectorAll<HTMLButtonElement>('.verdict-btn').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.verdict === selected);
    });
  }

  private renderHintBox(): void {
    const audit = this.activeAudit;
    if (!audit.showHint) {
      this.hintBox.classList.add('hidden');
      return;
    }
    const outcomes = getActiveOutcomes(this.activeDef, audit.phase);
    const parts = outcomes.map(
      (o) => `(${formatMoney(o.netPayoff)} × ${o.probability}) = ${formatMoney(o.netPayoff * o.probability)}`
    );
    const trueEv = computeTrueEv(outcomes);
    this.hintBox.innerHTML = `Formula: EV = &Sigma; (Net Payoff &times; Probability)<br/>${parts.join(' + ')}<br/><strong>Exact EV = ${formatMoney(trueEv)} &rarr; ${verdictLabel(getExpectedVerdict(trueEv))}</strong>`;
    this.hintBox.classList.remove('hidden');
  }

  public autoFillCurrent(): void {
    const audit = this.activeAudit;
    const outcomes = getActiveOutcomes(this.activeDef, audit.phase);
    const trueEv = computeTrueEv(outcomes);
    for (const o of outcomes) {
      audit.rowInputs[o.id] = (o.netPayoff * o.probability).toFixed(2);
    }
    audit.evInput = trueEv.toFixed(2);
    audit.selectedVerdict = getExpectedVerdict(trueEv);
    this.renderActiveCaseUI();
  }

  public submitPrediction(): boolean {
    const def = this.activeDef;
    const audit = this.activeAudit;
    const outcomes = getActiveOutcomes(def, audit.phase);
    const trueEv = computeTrueEv(outcomes);
    const expectedVerdict = getExpectedVerdict(trueEv);

    // Check every row product
    let allRowsOk = true;
    for (const o of outcomes) {
      const val = parseNumericInput(audit.rowInputs[o.id] ?? '');
      const expected = Math.round(o.netPayoff * o.probability * 1000) / 1000;
      const inp = this.evTableBody.querySelector<HTMLInputElement>(`input[data-outcome="${o.id}"]`);
      if (val === null || Math.abs(val - expected) >= 0.006) {
        allRowsOk = false;
        if (inp) {
          inp.classList.add('wrong');
          inp.classList.remove('exact');
        }
      }
    }

    if (!allRowsOk) {
      this.audio.playError();
      this.setFeedback('Check each outcome row: multiply Net Payoff (x) by Probability P(x).', false);
      return false;
    }

    const totalVal = parseNumericInput(audit.evInput);
    if (totalVal === null || Math.abs(totalVal - trueEv) >= 0.006) {
      this.audio.playError();
      this.totalEvInput.classList.add('wrong');
      this.setFeedback('Sum all x·P(x) contributions carefully (watch negative signs!).', false);
      return false;
    }

    if (audit.selectedVerdict !== expectedVerdict) {
      this.audio.playError();
      this.setFeedback(
        `EV is ${formatMoney(trueEv)}—select the matching Audit Verdict button!`,
        false
      );
      return false;
    }

    // EXACT MATCH!
    const alreadyVerified = audit.phase === 1 ? audit.phase1Verified : audit.phase2Verified;
    if (audit.phase === 1) {
      audit.phase1Verified = true;
      audit.predictedEvPhase1 = trueEv;
    } else {
      audit.phase2Verified = true;
      audit.predictedEvPhase2 = trueEv;
      audit.awaitingRecalc = false;
    }

    if (!alreadyVerified) {
      this.exactCalculations += 1;
      this.score += audit.showHint ? 150 : 250;
    }

    this.audio.playCelebrate();
    this.fx.triggerExactEvShower(trueEv < 0);
    this.setFeedback(
      audit.phase === 2
        ? `Exact Phase 2 EV (${formatMoney(trueEv)}) locked in! Resume simulation to Trial 1,000!`
        : `Exact EV (${formatMoney(trueEv)}) verified! Press PLAY to run 1,000 Monte Carlo trials!`,
      true
    );

    this.checkCaseCompletion(audit);
    this.renderActiveCaseUI();
    this.updateHandleState();
    return true;
  }

  private setFeedback(msg: string, isOk: boolean): void {
    this.calcFeedback.textContent = msg;
    this.calcFeedback.className = msg
      ? isOk
        ? 'calc-feedback ok'
        : 'calc-feedback err'
      : 'calc-feedback';
  }

  private syncSpeedButtons(): void {
    document.querySelectorAll<HTMLButtonElement>('.speed-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.speed) === this.simSpeed);
    });
  }

  private syncPlayButton(): void {
    const audit = this.activeAudit;
    this.btnPlaySim.disabled = audit.awaitingRecalc;
    this.btnPlaySim.classList.toggle('running', this.simRunning);
    if (audit.awaitingRecalc) {
      this.btnPlaySim.textContent = 'LOCKED';
    } else if (this.simRunning) {
      this.btnPlaySim.textContent = 'PAUSE';
    } else if (audit.trialsRun >= audit.maxTrials) {
      this.btnPlaySim.textContent = 'RE-RUN';
    } else if (audit.trialsRun > 0) {
      this.btnPlaySim.textContent = 'RESUME';
    } else {
      this.btnPlaySim.textContent = 'PLAY';
    }
  }

  private syncMuteButton(): void {
    const muted = this.audio.isMuted();
    this.btnMute.classList.toggle('muted', muted);
    this.muteIcon.textContent = muted ? 'MUTED' : 'SFX ON';
  }

  private updateCalliopeTempo(): void {
    if (!this.simRunning) {
      this.audio.setTempoMultiplier(1.0);
      return;
    }
    const mult =
      this.simSpeed === 1
        ? 1.05
        : this.simSpeed === 10
          ? 1.28
          : this.simSpeed === 100
            ? 1.56
            : 1.88;
    this.audio.setTempoMultiplier(mult);
  }

  private sampleOutcome(outcomes: OutcomeDef[]): OutcomeDef {
    const r = Math.random();
    let acc = 0;
    for (const o of outcomes) {
      acc += o.probability;
      if (r <= acc) return o;
    }
    return outcomes[outcomes.length - 1];
  }

  private stepSimulation(dt: number): void {
    if (!this.simRunning) return;
    const def = this.activeDef;
    const audit = this.activeAudit;
    if (audit.awaitingRecalc) {
      this.simRunning = false;
      this.syncPlayButton();
      return;
    }

    // Trials per second by speed setting
    const trialsPerSec =
      this.simSpeed === 1
        ? 4
        : this.simSpeed === 10
          ? 36
          : this.simSpeed === 100
            ? 240
            : 1200;

    this.simAccumulator += dt * trialsPerSec;
    const toRun = Math.floor(this.simAccumulator);
    if (toRun <= 0) return;
    this.simAccumulator -= toRun;

    const outcomes = getActiveOutcomes(def, audit.phase);
    let ranAny = false;

    for (let i = 0; i < toRun; i++) {
      if (audit.trialsRun >= audit.maxTrials) {
        this.simRunning = false;
        break;
      }

      // Check Hidden Weight Shift right at Trial 500!
      if (def.shiftAtTrial && !audit.weightShifted && audit.trialsRun >= def.shiftAtTrial) {
        this.triggerHiddenWeightShift(def, audit);
        break;
      }

      const out = this.sampleOutcome(outcomes);
      audit.trialsRun += 1;
      audit.totalNetProfit += out.netPayoff;
      audit.outcomeCounts[out.id] = (audit.outcomeCounts[out.id] ?? 0) + 1;
      audit.lastOutcomeId = out.id;
      audit.lastNetDelta = out.netPayoff;
      audit.avgHistory.push(audit.totalNetProfit / audit.trialsRun);

      if (audit.weightShifted) {
        audit.phase2TrialsRun += 1;
        audit.phase2NetProfit += out.netPayoff;
        audit.phase2AvgHistory.push(audit.phase2NetProfit / audit.phase2TrialsRun);
      }

      ranAny = true;

      // Immediately pause when hitting shiftAtTrial
      if (def.shiftAtTrial && !audit.weightShifted && audit.trialsRun === def.shiftAtTrial) {
        this.triggerHiddenWeightShift(def, audit);
        break;
      }
    }

    if (ranAny) {
      this.simVisual.onTrialDrawn(def, audit, this.simSpeed);
      this.audio.playTick(1 + Math.min(0.45, Math.log10(this.simSpeed) * 0.14));
      this.renderTelemetry();
      this.renderFreqStrip();
    }

    if (audit.trialsRun >= audit.maxTrials) {
      this.simRunning = false;
      this.syncPlayButton();
      this.updateCalliopeTempo();
      this.checkCaseCompletion(audit);
      this.updateHandleState();
    }
  }

  private triggerHiddenWeightShift(def: AuditCaseDef, audit: CaseAuditState): void {
    this.simRunning = false;
    audit.weightShifted = true;
    audit.awaitingRecalc = true;
    audit.phase = 2;
    audit.phase2Verified = false;
    audit.predictedEvPhase2 = null;
    audit.evInput = '';
    audit.selectedVerdict = null;
    audit.showHint = false;
    for (const o of def.outcomes) {
      audit.rowInputs[o.id] = '';
    }

    this.audio.playAlarm();
    this.fx.triggerMiniSpark(0.62, 0.48, '#e63946');
    this.updateCalliopeTempo();
    this.renderActiveCaseUI();
    this.updateHandleState();
  }

  private checkCaseCompletion(audit: CaseAuditState): void {
    const def = getCaseById(audit.caseId);
    const evDone = def.shiftAtTrial
      ? audit.phase1Verified && audit.phase2Verified
      : audit.phase1Verified;
    const simDone = audit.trialsRun >= audit.maxTrials;

    if (evDone && simDone && !audit.auditPassed) {
      audit.auditPassed = true;
      this.score += 300;
      this.audio.playAuditComplete();
      this.fx.triggerExactEvShower(false);
      this.renderActiveCaseUI();
      this.updateHud();

      const allPassed = AUDIT_CASES.every((c) => this.audits[c.id].auditPassed);
      if (allPassed && !this.gameoverDismissed) {
        this.showGameOver();
      }
    }
  }

  private showGameOver(): void {
    this.screen = 'gameover';
    this.simRunning = false;
    this.updateCalliopeTempo();
    document.getElementById('final-score')!.textContent = String(this.score);
    document.getElementById('final-hits')!.textContent = `${this.exactCalculations} / 4`;
    document.getElementById('final-rank')!.textContent = this.computeRank();
    this.gameoverOverlay.classList.remove('hidden');
    this.updateHandleState();
  }

  private computeRank(): string {
    const completed = AUDIT_CASES.filter((c) => this.audits[c.id].auditPassed).length;
    if (completed >= 3) return 'Chief Carnival Actuary';
    if (completed === 2) return 'Senior Risk Inspector';
    if (completed === 1) return 'Certified Auditor';
    return 'Junior Actuary';
  }

  private updateHud(): void {
    const completed = AUDIT_CASES.filter((c) => this.audits[c.id].auditPassed).length;
    this.hudScore.textContent = String(this.score);
    this.hudProgress.textContent = `${completed}/${AUDIT_CASES.length}`;
    this.hudRank.textContent = this.computeRank();
  }

  private renderTelemetry(): void {
    const audit = this.activeAudit;
    this.teleTrials.textContent = `${audit.trialsRun.toLocaleString()} / ${audit.maxTrials.toLocaleString()}`;

    const avg =
      audit.weightShifted && audit.phase2TrialsRun > 0
        ? audit.phase2NetProfit / audit.phase2TrialsRun
        : audit.trialsRun > 0
          ? audit.totalNetProfit / audit.trialsRun
          : 0;

    this.teleAvg.textContent = audit.trialsRun > 0 ? formatMoney(avg) : '$0.00';
    this.teleAvg.className =
      audit.trialsRun === 0
        ? 'tele-val'
        : avg >= 0
          ? 'tele-val pos'
          : 'tele-val neg';

    const pred = audit.phase === 2 ? audit.predictedEvPhase2 : audit.predictedEvPhase1;
    this.telePred.textContent = pred !== null ? formatMoney(pred) : '--';

    this.teleTotal.textContent = formatMoney(audit.totalNetProfit);
    this.teleTotal.className =
      audit.trialsRun === 0
        ? 'tele-val'
        : audit.totalNetProfit >= 0
          ? 'tele-val pos'
          : 'tele-val neg';
  }

  private renderFreqStrip(): void {
    const def = this.activeDef;
    const audit = this.activeAudit;
    const outcomes = getActiveOutcomes(def, audit.phase);
    const total = Math.max(1, audit.trialsRun);

    this.freqStrip.innerHTML = '';
    for (const o of outcomes) {
      const count = audit.outcomeCounts[o.id] ?? 0;
      const pct = audit.trialsRun > 0 ? (count / total) * 100 : 0;
      const item = document.createElement('div');
      item.className = 'freq-item';
      item.innerHTML = `
        <div class="freq-top">
          <span style="color:${o.color}">${o.shortLabel}</span>
          <span>${count} (${pct.toFixed(1)}%)</span>
        </div>
        <div class="freq-bar-bg">
          <div class="freq-bar-fill" style="width:${Math.min(100, pct)}%; background:${o.color}"></div>
        </div>
      `;
      this.freqStrip.appendChild(item);
    }
  }

  private startLoop(): void {
    this.lastFrameTime = performance.now();
    const tick = (now: number): void => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      if (!this.paused) {
        this.stepFrame(dt);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stepFrame(dt: number): void {
    this.stepSimulation(dt);
    this.simVisual.update(dt, this.simRunning, this.simSpeed, this.activeAudit);
    this.fx.update(dt);

    if (this.screen !== 'title') {
      this.simVisual.render(this.activeDef, this.activeAudit);
      this.chart.render(this.activeDef, this.activeAudit);
    }
    this.fx.render();
  }

  private buildStateSnapshot(): GameStateSnapshot {
    const audit = this.activeAudit;
    const completedCases = AUDIT_CASES.filter((c) => this.audits[c.id].auditPassed).map(
      (c) => c.id
    );
    return {
      screen: this.screen,
      score: this.score,
      lives: 3,
      activeCaseId: this.activeCaseId,
      completedCases,
      simRunning: this.simRunning,
      simSpeed: this.simSpeed,
      trialsRun: audit.trialsRun,
      weightShifted: audit.weightShifted,
      awaitingRecalc: audit.awaitingRecalc,
      phase1Verified: audit.phase1Verified,
      phase2Verified: audit.phase2Verified,
      muted: this.audio.isMuted(),
      player: {
        rank: this.computeRank(),
        exactCalculations: this.exactCalculations,
        auditsCertified: completedCases.length,
      },
    };
  }

  private updateHandleState(): void {
    if (window.game) {
      window.game.state = this.buildStateSnapshot();
    }
  }

  private registerWindowHandle(): void {
    const handle: GameHandle = {
      state: this.buildStateSnapshot(),
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.stepFrame(dt);
        }
        this.updateHandleState();
      },
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      selectCase: (id: CaseId) => this.selectCase(id),
      startAudit: () => this.startAudit(),
      autoFillCurrent: () => this.autoFillCurrent(),
      submitPrediction: () => this.submitPrediction(),
      setSpeed: (speed: SimSpeed) => this.setSpeed(speed),
      toggleSim: () => this.toggleSim(),
    };
    window.game = handle;
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.audio.dispose();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  void document.fonts.ready.then(() => {
    new HouseEdgeAuditorApp();
  });
});
