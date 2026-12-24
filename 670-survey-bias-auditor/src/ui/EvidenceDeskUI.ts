import type {
  AuditVerdict,
  CaseOutcome,
  DrawResult,
  SamplingMethod,
  SurveyCase,
} from '../types';

export interface DeskUICallbacks {
  onStartGame: () => void;
  onRunSim: (method: SamplingMethod) => void;
  onSelectVerdict: (verdict: AuditVerdict) => void;
  onSelectPhraseOption: (segmentId: string, optionIndex: number) => void;
  onCertifyOversight: () => void;
  onSubmitAudit: () => void;
  onNextCase: () => void;
  onRestartGame: () => void;
  onToggleMute: () => boolean;
}

export class EvidenceDeskUI {
  private cb: DeskUICallbacks;
  private activeEditorId: string | null = null;
  private currentCase: SurveyCase | null = null;
  private currentSelections: Record<string, number> = {};

  // Cached DOM references
  private titleOverlay = document.getElementById('title-overlay')!;
  private hudBar = document.getElementById('hud-bar')!;
  private deskWorkspace = document.getElementById('desk-workspace')!;
  private newspaperModal = document.getElementById('newspaper-modal')!;
  private summaryModal = document.getElementById('summary-modal')!;

  private hudCaseLabel = document.getElementById('hud-case-label')!;
  private hudProbation = document.getElementById('hud-probation')!;
  private hudRepFill = document.getElementById('hud-rep-fill')!;
  private hudRepVal = document.getElementById('hud-rep-val')!;
  private hudTimer = document.getElementById('hud-timer')!;
  private hudScore = document.getElementById('hud-score')!;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;

  private caseTitle = document.getElementById('case-title')!;
  private caseAgency = document.getElementById('case-agency')!;
  private caseProposedBadge = document.getElementById('case-proposed-badge')!;
  private gridLegend = document.getElementById('grid-legend')!;
  private truePopPill = document.getElementById('true-pop-pill')!;

  private btnSimProposed = document.getElementById('btn-sim-proposed') as HTMLButtonElement;
  private lblSimProposed = document.getElementById('lbl-sim-proposed')!;
  private btnSimRandom = document.getElementById('btn-sim-random') as HTMLButtonElement;
  private btnSimStratified = document.getElementById('btn-sim-stratified') as HTMLButtonElement;

  private readoutSample = document.getElementById('readout-sample')!;
  private readoutTrue = document.getElementById('readout-true')!;
  private readoutError = document.getElementById('readout-error')!;
  private drawHistory = document.getElementById('draw-history')!;

  private onboardingBar = document.getElementById('onboarding-bar')!;
  private ob1 = document.getElementById('ob-1')!;
  private ob2 = document.getElementById('ob-2')!;
  private ob3 = document.getElementById('ob-3')!;

  private verdictStatus = document.getElementById('verdict-status')!;
  private verdictBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.verdict-btn'));

  private questionStatus = document.getElementById('question-status')!;
  private biasCountLabel = document.getElementById('bias-count-label')!;
  private questionText = document.getElementById('question-text')!;
  private phraseEditor = document.getElementById('phrase-editor')!;
  private phraseEditorReason = document.getElementById('phrase-editor-reason')!;
  private phraseOptions = document.getElementById('phrase-options')!;
  private neutralityFill = document.getElementById('neutrality-fill')!;
  private neutralityVal = document.getElementById('neutrality-val')!;

  private probationPanel = document.getElementById('probation-panel')!;
  private btnCertifyOversight = document.getElementById('btn-certify-oversight') as HTMLButtonElement;
  private submitHint = document.getElementById('submit-hint')!;
  private btnSubmitAudit = document.getElementById('btn-submit-audit') as HTMLButtonElement;

  constructor(cb: DeskUICallbacks) {
    this.cb = cb;
    this.bindEvents();
  }

  private bindEvents(): void {
    document.getElementById('btn-start-game')?.addEventListener('click', () => {
      this.cb.onStartGame();
    });

    this.btnMute.addEventListener('click', () => {
      const muted = this.cb.onToggleMute();
      this.setMuteLabel(muted);
    });

    this.btnSimProposed.addEventListener('click', () => {
      if (this.currentCase) this.cb.onRunSim(this.currentCase.proposedMethod);
    });
    this.btnSimRandom.addEventListener('click', () => {
      this.cb.onRunSim('simple_random');
    });
    this.btnSimStratified.addEventListener('click', () => {
      this.cb.onRunSim('stratified');
    });

    for (const btn of this.verdictBtns) {
      btn.addEventListener('click', () => {
        const v = btn.dataset.verdict as AuditVerdict;
        this.cb.onSelectVerdict(v);
      });
    }

    document.getElementById('btn-close-editor')?.addEventListener('click', () => {
      this.activeEditorId = null;
      this.phraseEditor.classList.add('hidden');
      this.renderQuestion();
    });

    this.btnCertifyOversight.addEventListener('click', () => {
      this.cb.onCertifyOversight();
    });

    this.btnSubmitAudit.addEventListener('click', () => {
      this.cb.onSubmitAudit();
    });

    document.getElementById('btn-next-case')?.addEventListener('click', () => {
      this.cb.onNextCase();
    });

    document.getElementById('btn-restart-game')?.addEventListener('click', () => {
      this.cb.onRestartGame();
    });
  }

  public setMuteLabel(muted: boolean): void {
    this.btnMute.textContent = muted ? 'MUTED' : 'SFX ON';
  }

  public showTitle(): void {
    this.titleOverlay.classList.remove('hidden');
    this.hudBar.classList.add('hidden');
    this.deskWorkspace.classList.add('hidden');
    this.newspaperModal.classList.add('hidden');
    this.summaryModal.classList.add('hidden');
  }

  public showDesk(): void {
    this.titleOverlay.classList.add('hidden');
    this.hudBar.classList.remove('hidden');
    this.deskWorkspace.classList.remove('hidden');
    this.newspaperModal.classList.add('hidden');
    this.summaryModal.classList.add('hidden');
  }

  public renderCase(
    surveyCase: SurveyCase,
    caseIndex: number,
    totalCases: number,
    trueSupportPct: number,
    selections: Record<string, number>,
  ): void {
    this.currentCase = surveyCase;
    this.currentSelections = selections;
    this.activeEditorId = null;
    this.phraseEditor.classList.add('hidden');

    this.hudCaseLabel.textContent = `CASE ${caseIndex + 1} OF ${totalCases}`;
    this.caseTitle.textContent = surveyCase.title;
    this.caseAgency.textContent = `${surveyCase.agency} • ${surveyCase.proposedDetail}`;
    this.caseProposedBadge.textContent = `Proposed: ${surveyCase.proposedLabel}`;
    this.lblSimProposed.textContent = surveyCase.proposedLabel;
    this.truePopPill.textContent = `True Pop Support: ${trueSupportPct}%`;

    // Legend
    this.gridLegend.innerHTML = '';
    for (const s of surveyCase.strata) {
      const pct = Math.round((s.count / 120) * 100);
      const span = document.createElement('span');
      span.className = 'legend-item';
      span.innerHTML = `<i class="legend-dot" style="background:${s.colorHex}"></i>${s.name} (${pct}%)`;
      this.gridLegend.appendChild(span);
    }

    // Reset simulator readouts
    this.readoutSample.textContent = '—';
    this.readoutSample.className = 'readout-num';
    this.readoutTrue.textContent = `${trueSupportPct}%`;
    this.readoutTrue.className = 'readout-num';
    this.readoutError.textContent = '—';
    this.readoutError.className = 'readout-num';
    this.drawHistory.innerHTML =
      '<span>Run a sampling draw above to expose bias on the 120-dot grid (white center = Yes, dark = No).</span>';

    this.btnSimProposed.classList.remove('active-sim');
    this.btnSimRandom.classList.remove('active-sim');
    this.btnSimStratified.classList.remove('active-sim');

    // Onboarding shown on Case 1 only
    if (caseIndex === 0) {
      this.onboardingBar.classList.remove('hidden');
    } else {
      this.onboardingBar.classList.add('hidden');
    }

    this.updateVerdictSelection(null);
    this.renderQuestion();
  }

  public updateHud(reputation: number, probation: boolean, score: number, timeSec: number): void {
    this.hudRepVal.textContent = `${reputation}%`;
    this.hudRepFill.style.width = `${Math.max(0, Math.min(100, reputation))}%`;
    this.hudRepFill.style.background =
      reputation >= 65 ? '#22a87b' : reputation >= 50 ? '#e69d35' : '#d94b4b';

    if (probation) {
      this.hudProbation.classList.remove('hidden');
    } else {
      this.hudProbation.classList.add('hidden');
    }

    this.hudScore.textContent = String(score);

    const clamped = Math.max(0, Math.ceil(timeSec));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    this.hudTimer.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    if (clamped <= 20) {
      this.hudTimer.classList.add('urgent');
    } else {
      this.hudTimer.classList.remove('urgent');
    }
  }

  public updateDrawReadout(draw: DrawResult, history: DrawResult[]): void {
    this.btnSimProposed.classList.toggle(
      'active-sim',
      this.currentCase !== null && draw.method === this.currentCase.proposedMethod,
    );
    this.btnSimRandom.classList.toggle('active-sim', draw.method === 'simple_random');
    this.btnSimStratified.classList.toggle('active-sim', draw.method === 'stratified');

    this.readoutSample.textContent = `${draw.sampleSupportPct}%`;
    this.readoutTrue.textContent = `${draw.trueSupportPct}%`;

    const sign = draw.errorPct > 0 ? '+' : '';
    const errText = `${sign}${draw.errorPct}%`;
    this.readoutError.textContent =
      draw.absErrorPct >= 14 ? `${errText} SKEW` : draw.absErrorPct <= 7 ? `${errText} LOW` : errText;
    this.readoutError.className =
      draw.absErrorPct >= 14
        ? 'readout-num bad'
        : draw.absErrorPct <= 7
          ? 'readout-num good'
          : 'readout-num warn';

    this.drawHistory.innerHTML = '<span>Recent:</span>';
    const recent = history.slice(-4);
    for (const h of recent) {
      const chip = document.createElement('span');
      const s = h.errorPct > 0 ? '+' : '';
      chip.className = `hist-chip ${h.absErrorPct >= 14 ? 'skew' : 'ok'}`;
      chip.textContent = `${h.label} ${s}${h.errorPct}%`;
      this.drawHistory.appendChild(chip);
    }
  }

  public updateVerdictSelection(verdict: AuditVerdict | null): void {
    for (const btn of this.verdictBtns) {
      btn.classList.toggle('selected', btn.dataset.verdict === verdict);
    }
    if (!verdict) {
      this.verdictStatus.textContent = 'Select a ruling';
    } else if (verdict === 'approve') {
      this.verdictStatus.textContent = 'Ruling: Approve Proposed';
    } else if (verdict === 'switch_random') {
      this.verdictStatus.textContent = 'Ruling: Switch to Simple Random';
    } else {
      this.verdictStatus.textContent = 'Ruling: Switch to Stratified';
    }
  }

  public updatePhraseSelections(selections: Record<string, number>, neutralityPct: number): void {
    this.currentSelections = selections;
    this.renderQuestion();
    this.updateNeutralityBar(neutralityPct);
  }

  private renderQuestion(): void {
    if (!this.currentCase) return;
    this.questionText.innerHTML = '';

    let biasedRemaining = 0;
    for (const seg of this.currentCase.questionSegments) {
      if (seg.kind === 'static') {
        this.questionText.appendChild(document.createTextNode(seg.text ?? ''));
      } else if (seg.id && seg.options) {
        const chosenIdx = this.currentSelections[seg.id] ?? 0;
        const opt = seg.options[chosenIdx] ?? seg.options[0];
        if (opt.tone !== 'neutral') biasedRemaining++;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `phrase-chip ${opt.tone} ${this.activeEditorId === seg.id ? 'editing' : ''}`;
        btn.textContent = opt.text;
        btn.addEventListener('click', () => {
          this.openPhraseEditor(seg.id!);
        });
        this.questionText.appendChild(btn);
      }
    }

    if (biasedRemaining === 0) {
      this.biasCountLabel.textContent = 'All phrases neutral!';
      this.questionStatus.textContent = 'Balanced & ready';
    } else {
      this.biasCountLabel.textContent = `${biasedRemaining} biased phrase${biasedRemaining > 1 ? 's' : ''} left`;
      this.questionStatus.textContent = 'Tap highlighted phrases to rewrite';
    }
  }

  private openPhraseEditor(segmentId: string): void {
    if (!this.currentCase) return;
    const seg = this.currentCase.questionSegments.find((s) => s.id === segmentId);
    if (!seg || !seg.options) return;

    this.activeEditorId = segmentId;
    this.phraseEditorReason.textContent = `Audit Note: ${seg.reason ?? 'Choose the most neutral wording'}`;
    this.phraseOptions.innerHTML = '';

    const currentIdx = this.currentSelections[segmentId] ?? 0;
    seg.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `phrase-opt-btn ${idx === currentIdx ? 'active-opt' : ''}`;
      const tagBg =
        opt.tone === 'neutral' ? '#d8f5ea' : opt.tone === 'slanted' ? '#fef0d5' : '#fde2e2';
      const tagColor =
        opt.tone === 'neutral' ? '#0e523a' : opt.tone === 'slanted' ? '#7c4a08' : '#8f1d1d';
      btn.innerHTML = `<span>"${opt.text}"</span><span class="opt-tag" style="background:${tagBg};color:${tagColor}">${opt.biasTag}</span>`;
      btn.addEventListener('click', () => {
        this.cb.onSelectPhraseOption(segmentId, idx);
        this.activeEditorId = null;
        this.phraseEditor.classList.add('hidden');
      });
      this.phraseOptions.appendChild(btn);
    });

    this.phraseEditor.classList.remove('hidden');
    this.renderQuestion();
  }

  private updateNeutralityBar(pct: number): void {
    this.neutralityVal.textContent = `${pct}%`;
    this.neutralityFill.style.width = `${pct}%`;
    this.neutralityFill.style.background =
      pct >= 95 ? '#1f936b' : pct >= 60 ? '#d98d26' : '#d94b4b';
  }

  public updateActionGates(opts: {
    drawsRun: number;
    hasVerdict: boolean;
    neutralityPct: number;
    probation: boolean;
    oversightEligible: boolean;
    oversightCertified: boolean;
  }): void {
    this.ob1.classList.toggle('done', opts.drawsRun > 0);
    this.ob2.classList.toggle('done', opts.hasVerdict);
    this.ob3.classList.toggle('done', opts.neutralityPct >= 100);

    if (opts.probation) {
      this.probationPanel.classList.remove('hidden');
      this.btnCertifyOversight.disabled = !opts.oversightEligible || opts.oversightCertified;
      this.btnCertifyOversight.textContent = opts.oversightCertified ? 'Certified ✓' : 'Certify Log';
    } else {
      this.probationPanel.classList.add('hidden');
    }

    const canSubmit = opts.hasVerdict && (!opts.probation || opts.oversightCertified);
    this.btnSubmitAudit.disabled = !canSubmit;

    if (!opts.hasVerdict) {
      this.submitHint.textContent = 'Select a sampling verdict to submit.';
    } else if (opts.probation && !opts.oversightCertified) {
      this.submitHint.textContent = 'Probation: certify oversight log first.';
    } else if (opts.neutralityPct < 100) {
      this.submitHint.textContent = 'Warning: loaded wording remains! Ready to submit.';
    } else {
      this.submitHint.textContent = 'Audit ready for morning press run.';
    }
  }

  public showHeadlineModal(outcome: CaseOutcome, isLastCase: boolean, reputation: number): void {
    document.getElementById('ledger-edition')!.textContent = outcome.passed
      ? 'MORNING EDITION • VERIFIED POLL'
      : 'MORNING EDITION • CORRECTION DESK';
    document.getElementById('ledger-case-num')!.textContent = `CASE #${outcome.caseId}`;

    const stamp = document.getElementById('ledger-stamp')!;
    stamp.textContent = outcome.passed ? 'METHODOLOGY VERIFIED' : 'RETRACTION ISSUED';
    stamp.className = `stamp-banner ${outcome.passed ? 'verified' : 'retraction'}`;

    document.getElementById('ledger-headline')!.textContent = outcome.headline;
    document.getElementById('ledger-deck')!.textContent = outcome.deck;

    const repSign = outcome.reputationDelta >= 0 ? '+' : '';
    const bd = document.getElementById('ledger-breakdown')!;
    bd.innerHTML = `
      <div class="bd-row"><span>Sampling Verdict:</span><strong>${outcome.samplingCorrect ? 'PASS ✓' : 'FAILED ✗'}</strong></div>
      <div class="bd-row"><span>Question Neutrality:</span><strong>${outcome.questionNeutral ? 'NEUTRAL ✓' : 'BIASED ✗'}</strong></div>
      <div class="bd-row"><span>Audit Score Earned:</span><strong>+${outcome.scoreEarned} pts</strong></div>
      <div class="bd-row"><span>Institute Reputation:</span><strong>${repSign}${outcome.reputationDelta}% (Now ${reputation}%)</strong></div>
      <div class="bd-note">${outcome.diagnostic}</div>
    `;

    const nextBtn = document.getElementById('btn-next-case') as HTMLButtonElement;
    if (reputation <= 0) {
      nextBtn.textContent = 'View Final Inquiry';
    } else if (isLastCase) {
      nextBtn.textContent = 'View Shift Report';
    } else {
      nextBtn.textContent = 'Next Audit Case';
    }

    this.newspaperModal.classList.remove('hidden');
  }

  public showSummaryModal(opts: {
    shuttered: boolean;
    score: number;
    reputation: number;
    casesPassed: number;
    totalCases: number;
    outcomes: CaseOutcome[];
  }): void {
    this.newspaperModal.classList.add('hidden');
    const stamp = document.getElementById('summary-stamp')!;
    const headline = document.getElementById('summary-headline')!;
    const deck = document.getElementById('summary-deck')!;
    const tag = document.getElementById('summary-status-tag')!;

    if (opts.shuttered) {
      tag.textContent = 'INSTITUTE SHUTTERED';
      stamp.textContent = 'CHARTER REVOKED';
      stamp.className = 'stamp-banner retraction';
      headline.textContent = 'National Civic Polling Institute Suspended After Retractions';
      deck.textContent =
        'Repeated biased polls eroded public confidence to zero. Review your methodology notes and launch a fresh audit shift.';
    } else if (opts.casesPassed >= 4) {
      tag.textContent = 'DISTINGUISHED SHIFT';
      stamp.textContent = 'CHIEF METHODOLOGIST';
      stamp.className = 'stamp-banner verified';
      headline.textContent = 'Civic Ledger Praises Polling Institute’s Gold-Standard Accuracy';
      deck.textContent =
        'Your sharp eye caught convenience clusters, voluntary call-in bias, and leading wording before the morning presses rolled.';
    } else {
      tag.textContent = 'SHIFT COMPLETE';
      stamp.textContent = 'AUDIT REVIEWED';
      stamp.className = 'stamp-banner verified';
      headline.textContent = 'Institute Completes Morning Press Cycle Under Scrutiny';
      deck.textContent =
        'Several accurate reports made print, though a few methodology slips triggered corrections. Run another shift to aim for 5/5!';
    }

    const bd = document.getElementById('summary-breakdown')!;
    const rows = opts.outcomes
      .map(
        (o) =>
          `<div class="bd-row"><span>Case ${o.caseId}: ${o.title}</span><strong>${o.passed ? 'VERIFIED ✓' : 'RETRACTED ✗'}</strong></div>`,
      )
      .join('');
    bd.innerHTML = `
      <div class="bd-row"><span>Total Audit Score:</span><strong>${opts.score} pts</strong></div>
      <div class="bd-row"><span>Cases Verified:</span><strong>${opts.casesPassed} / ${opts.totalCases}</strong></div>
      <div class="bd-row"><span>Final Reputation:</span><strong>${opts.reputation}%</strong></div>
      <div class="bd-note">${rows}</div>
    `;

    this.summaryModal.classList.remove('hidden');
  }
}
