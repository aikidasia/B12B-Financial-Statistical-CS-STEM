import { ClinicAudio } from './audio';
import { CASES, DEPARTMENTS, getCaseById, getCasesForDepartment, getDepartmentById } from './cases';
import { CohortGridCanvas, type GridInspectInfo } from './gridCanvas';
import { attachClinicAutoSave, DEFAULT_SAVE, loadClinicSave, persistClinicSave } from './storage';
import type {
  CaseDefinition,
  CasePhase,
  GameHandle,
  HighlightGroup,
  SaveData,
  ScreenState,
  TreeField,
  TreeValues,
} from './types';

const TREE_FIELDS: TreeField[] = ['sick', 'healthy', 'tp', 'fn', 'fp', 'tn'];

class BaseRateClinicApp {
  private audio = new ClinicAudio();
  private grid: CohortGridCanvas;
  private save: SaveData = { ...DEFAULT_SAVE, caseStars: {} };

  private screen: ScreenState = 'title';
  private phase: CasePhase = 'tree';
  private activeCase: CaseDefinition = CASES[0];
  private score = 0;
  private lives = 3;
  private mistakes = 0;
  private hintsUsed = 0;
  private highlight: HighlightGroup = 'all';

  private timeRemaining: number | null = null;
  private outbreakPulseAccum = 0;
  private paused = false;
  private rafId = 0;
  private lastTs = 0;
  private gamepadCooldown = 0;

  // DOM elements
  private elDeptLabel = document.getElementById('hud-dept-label')!;
  private elCaseName = document.getElementById('hud-case-name')!;
  private elStars = document.getElementById('hud-stars')!;
  private elScore = document.getElementById('hud-score')!;
  private elTimerPill = document.getElementById('hud-timer-pill')!;
  private elTimerVal = document.getElementById('hud-timer-value')!;
  private elMuteIcon = document.getElementById('mute-icon')!;

  private elMatrixTitle = document.getElementById('matrix-title')!;
  private elPhaseBadge = document.getElementById('matrix-phase-badge')!;
  private elCallout = document.getElementById('grid-callout')!;

  private elLegTp = document.getElementById('leg-tp')!;
  private elLegFp = document.getElementById('leg-fp')!;
  private elLegFn = document.getElementById('leg-fn')!;
  private elLegTn = document.getElementById('leg-tn')!;

  private elBriefPrev = document.getElementById('brief-prevalence')!;
  private elBriefSens = document.getElementById('brief-sensitivity')!;
  private elBriefSpec = document.getElementById('brief-specificity')!;
  private elRateSick = document.getElementById('rate-sick')!;
  private elRateHealthy = document.getElementById('rate-healthy')!;

  private elTreeSection = document.getElementById('tree-section')!;
  private elTreeActionBar = document.getElementById('tree-action-bar')!;
  private elPosteriorSection = document.getElementById('posterior-section')!;
  private elConfirmSection = document.getElementById('confirm-section')!;

  private elPostTp = document.getElementById('post-tp-num')!;
  private elPostFp = document.getElementById('post-fp-num')!;
  private elPostTot = document.getElementById('post-tot-num')!;
  private elInputPost = document.getElementById('input-posterior') as HTMLInputElement;

  private elFirstPostVal = document.getElementById('first-post-val')!;
  private elConfirmSpecVal = document.getElementById('confirm-spec-val')!;
  private elCertaintyPct = document.getElementById('certainty-pct')!;
  private elCertaintyFill = document.getElementById('certainty-fill') as HTMLElement;
  private elBtnRunConfirm = document.getElementById('btn-run-confirm') as HTMLButtonElement;
  private elBtnNextCase = document.getElementById('btn-next-case') as HTMLButtonElement;

  private elFeedbackBanner = document.getElementById('feedback-banner')!;
  private elFeedbackIcon = document.getElementById('feedback-icon')!;
  private elFeedbackText = document.getElementById('feedback-text')!;

  private elTitleOverlay = document.getElementById('title-overlay')!;
  private elTitleContinueNote = document.getElementById('title-continue-note')!;
  private elDeptModal = document.getElementById('dept-modal')!;
  private elDeptGrid = document.getElementById('dept-grid')!;
  private elSummaryOverlay = document.getElementById('summary-overlay')!;

  private treeInputs: Record<TreeField, HTMLInputElement>;
  private treeNodes: Record<TreeField, HTMLElement>;

  constructor() {
    const canvas = document.getElementById('grid-canvas') as HTMLCanvasElement;
    this.grid = new CohortGridCanvas(canvas, (info) => this.handleGridInspect(info));

    this.treeInputs = {
      sick: document.getElementById('input-sick') as HTMLInputElement,
      healthy: document.getElementById('input-healthy') as HTMLInputElement,
      tp: document.getElementById('input-tp') as HTMLInputElement,
      fn: document.getElementById('input-fn') as HTMLInputElement,
      fp: document.getElementById('input-fp') as HTMLInputElement,
      tn: document.getElementById('input-tn') as HTMLInputElement,
    };

    this.treeNodes = {
      sick: document.getElementById('node-sick')!,
      healthy: document.getElementById('node-healthy')!,
      tp: document.getElementById('node-tp')!,
      fn: document.getElementById('node-fn')!,
      fp: document.getElementById('node-fp')!,
      tn: document.getElementById('node-tn')!,
    };

    this.bindUI();
    this.registerWindowHandle();
    this.initAsync();
    this.startLoop();
  }

  private async initAsync(): Promise<void> {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready.catch(() => {});
    }
    this.save = await loadClinicSave();
    this.elStars.textContent = String(this.save.totalStars);
    if (this.save.totalStars > 0) {
      this.elTitleContinueNote.textContent = `Saved Progress: ${this.save.totalStars} ★ Public Trust • Best Score ${this.save.bestScore}`;
      this.elTitleContinueNote.classList.remove('hidden');
    }
    attachClinicAutoSave(() => this.save);
    this.updateMuteUI();
    this.grid.setTitleDemo(true);
    this.grid.render();
  }

  private bindUI(): void {
    // Start CTA
    const startBtn = document.getElementById('btn-start')!;
    startBtn.addEventListener('click', () => this.startGame());

    // Mute toggle
    document.getElementById('btn-mute')!.addEventListener('click', () => {
      this.audio.toggleMute();
      this.updateMuteUI();
    });

    // Departments modal
    document.getElementById('btn-departments')!.addEventListener('click', () => {
      this.audio.play('click', 0.55);
      this.openDeptModal();
    });
    document.getElementById('btn-close-dept')!.addEventListener('click', () => {
      this.audio.play('click', 0.5);
      this.elDeptModal.classList.add('hidden');
    });

    // Stepper +/- buttons
    document.querySelectorAll<HTMLButtonElement>('.step-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.phase !== 'tree') return;
        const field = btn.dataset.field as TreeField;
        const delta = Number(btn.dataset.delta || '0');
        const input = this.treeInputs[field];
        const current = input.value === '' ? 0 : Number(input.value);
        const next = Math.max(0, Math.min(1000, current + delta));
        input.value = String(next);
        this.audio.play('click', 0.45);
        this.syncTreePreview();
      });
    });

    // Direct numeric input changes
    for (const field of TREE_FIELDS) {
      const input = this.treeInputs[field];
      input.addEventListener('input', () => {
        this.treeNodes[field].classList.remove('wrong');
        this.syncTreePreview();
      });
      input.addEventListener('focus', () => {
        this.setHighlight(field);
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.verifyTree();
        }
      });
    }

    // Hover & click on tree nodes + formula card to highlight corresponding icons on the 1,000-person grid
    document.querySelectorAll<HTMLElement>('[data-group]').forEach((el) => {
      const grp = el.dataset.group as HighlightGroup;
      el.addEventListener('pointerenter', () => {
        if (this.screen === 'playing') this.setHighlight(grp);
      });
      el.addEventListener('pointerleave', () => {
        if (this.screen === 'playing') this.setHighlight('all');
      });
      el.addEventListener('click', () => {
        if (this.screen !== 'playing') return;
        const next = this.highlight === grp ? 'all' : grp;
        this.setHighlight(next);
      });
    });

    // Verify Tree
    document.getElementById('btn-verify-tree')!.addEventListener('click', () => this.verifyTree());

    // Hint button
    document.getElementById('btn-hint')!.addEventListener('click', () => this.giveHint());

    // Verify Posterior
    document.getElementById('btn-verify-posterior')!.addEventListener('click', () => this.verifyPosterior());
    this.elInputPost.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.verifyPosterior();
      }
    });

    // Second Confirmatory Test
    this.elBtnRunConfirm.addEventListener('click', () => this.runConfirmatoryTest());
    this.elBtnNextCase.addEventListener('click', () => this.openSummaryOrNext());

    // Summary overlay actions
    document.getElementById('btn-summary-retry')!.addEventListener('click', () => {
      this.audio.play('click', 0.55);
      this.elSummaryOverlay.classList.add('hidden');
      this.loadCase(this.activeCase.id);
    });
    document.getElementById('btn-summary-next')!.addEventListener('click', () => {
      this.audio.play('click', 0.55);
      this.elSummaryOverlay.classList.add('hidden');
      this.advanceToNextCase();
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() === 'm' && document.activeElement?.tagName !== 'INPUT') {
        this.audio.toggleMute();
        this.updateMuteUI();
      } else if (e.key === 'Escape') {
        this.elDeptModal.classList.add('hidden');
      }
    });
  }

  private startGame(): void {
    this.audio.unlockAndStartBgm();
    this.audio.play('branch_ok', 0.65);
    document.getElementById('app')?.classList.remove('is-title');
    this.elTitleOverlay.classList.add('hidden');
    this.screen = 'playing';
    this.loadCase(this.save.lastCaseId || CASES[0].id);
  }

  public loadCase(caseId: string): void {
    const c = getCaseById(caseId);
    const dept = getDepartmentById(c.departmentId);
    this.activeCase = c;
    this.screen = 'playing';
    this.phase = 'tree';
    this.mistakes = 0;
    this.hintsUsed = 0;
    this.highlight = 'all';
    this.timeRemaining = c.outbreakSeconds;
    this.outbreakPulseAccum = 0;

    // Update HUD & Brief
    this.elDeptLabel.textContent = dept.name;
    this.elCaseName.textContent = `${c.code}: ${c.title}`;
    this.elStars.textContent = String(this.save.totalStars);
    this.elScore.textContent = String(this.score);

    const fpPct = Math.round((100 - c.specificityPct) * 10) / 10;
    this.elBriefPrev.textContent = c.prevalenceLabel;
    this.elBriefSens.textContent = `${c.sensitivityPct}%`;
    this.elBriefSpec.textContent = `${c.specificityPct}% (${fpPct}% FP)`;
    this.elRateSick.textContent = `${c.prevalencePct}%`;
    this.elRateHealthy.textContent = `${(100 - c.prevalencePct).toFixed(c.prevalencePct < 1 ? 1 : 0)}%`;

    this.elMatrixTitle.textContent = '1,000-Person Cohort Grid';
    this.elPhaseBadge.textContent = 'STEP 1: FREQUENCY TREE';

    // Timer pill
    if (c.outbreakSeconds !== null) {
      this.elTimerPill.classList.remove('hidden');
      this.elTimerPill.classList.remove('urgent');
      this.updateTimerDisplay();
    } else {
      this.elTimerPill.classList.add('hidden');
    }

    // Reset inputs & sections
    for (const f of TREE_FIELDS) {
      this.treeInputs[f].value = '';
      this.treeInputs[f].disabled = false;
      this.treeNodes[f].classList.remove('correct', 'wrong');
    }
    this.elInputPost.value = '';

    this.elTreeSection.classList.remove('hidden');
    this.elPosteriorSection.classList.add('hidden');
    this.elConfirmSection.classList.add('hidden');
    this.elBtnRunConfirm.classList.remove('hidden');
    this.elBtnRunConfirm.disabled = false;
    this.elBtnNextCase.classList.add('hidden');
    this.elSummaryOverlay.classList.add('hidden');

    this.updateLegendCounts(null);
    this.grid.setCase(c);
    this.grid.render();

    this.setFeedback('info', 'i', `${c.clinicalNote} Fill the 1,000-person tree branches to map the grid.`);
    this.save.lastCaseId = c.id;
    persistClinicSave(this.save);
  }

  private syncTreePreview(): void {
    const vals: Partial<TreeValues> = {};
    for (const f of TREE_FIELDS) {
      const raw = this.treeInputs[f].value.trim();
      if (raw !== '' && Number.isFinite(Number(raw))) {
        vals[f] = Math.max(0, Math.min(1000, Math.round(Number(raw))));
      }
    }
    this.grid.setPreviewValues(vals, false);
    this.updateLegendCounts(vals);
  }

  private updateLegendCounts(vals: Partial<TreeValues> | null): void {
    this.elLegTp.textContent = vals?.tp !== undefined ? String(vals.tp) : '?';
    this.elLegFp.textContent = vals?.fp !== undefined ? String(vals.fp) : '?';
    this.elLegFn.textContent = vals?.fn !== undefined ? String(vals.fn) : '?';
    this.elLegTn.textContent = vals?.tn !== undefined ? String(vals.tn) : '?';
  }

  private setHighlight(group: HighlightGroup): void {
    this.highlight = group;
    this.grid.setHighlight(group);
    document.querySelectorAll<HTMLElement>('.legend-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.group === group);
    });
  }

  private handleGridInspect(info: GridInspectInfo | null): void {
    if (!info) {
      this.elCallout.classList.add('hidden');
      return;
    }
    this.elCallout.innerHTML = `<strong>${info.label}</strong> — ${info.detail}`;
    this.elCallout.classList.remove('hidden');
  }

  public autoFillTree(): void {
    const exp = this.activeCase.expected;
    for (const f of TREE_FIELDS) {
      this.treeInputs[f].value = String(exp[f]);
    }
    this.syncTreePreview();
  }

  private giveHint(): void {
    this.audio.play('click', 0.6);
    this.hintsUsed++;
    const c = this.activeCase;
    const exp = c.expected;
    const fpPct = Math.round((100 - c.specificityPct) * 10) / 10;

    if (this.phase === 'tree') {
      // Find the first missing or wrong field and explain how to compute it
      if (Number(this.treeInputs.sick.value) !== exp.sick) {
        this.setFeedback('warn', '?', `Hint: ${c.prevalencePct}% of 1,000 people = ${exp.sick} Sick, leaving ${exp.healthy} Healthy.`);
        this.treeInputs.sick.focus();
      } else if (Number(this.treeInputs.healthy.value) !== exp.healthy) {
        this.setFeedback('warn', '?', `Hint: Healthy = 1,000 − ${exp.sick} Sick = ${exp.healthy} Healthy.`);
        this.treeInputs.healthy.focus();
      } else if (Number(this.treeInputs.tp.value) !== exp.tp || Number(this.treeInputs.fn.value) !== exp.fn) {
        this.setFeedback('warn', '?', `Hint: Sensitivity is ${c.sensitivityPct}%, so ${c.sensitivityPct}% of ${exp.sick} Sick = ${exp.tp} True Positives and ${exp.fn} False Negatives.`);
        this.treeInputs.tp.focus();
      } else {
        this.setFeedback('warn', '?', `Hint: False-positive rate is ${fpPct}%. ${fpPct}% of ${exp.healthy} Healthy ≈ ${exp.fp} False Positives, leaving ${exp.tn} True Negatives.`);
        this.treeInputs.fp.focus();
      }
    }
  }

  private verifyTree(): void {
    if (this.phase !== 'tree') return;
    const exp = this.activeCase.expected;
    let allRight = true;
    const wrongFields: TreeField[] = [];

    for (const f of TREE_FIELDS) {
      const raw = this.treeInputs[f].value.trim();
      const val = raw === '' ? NaN : Math.round(Number(raw));
      // Allow ±1 tolerance on rounded FP/TN when prevalence is fractional (e.g., 998 * 1% = 9.98)
      const exactMatch = val === exp[f];
      if (exactMatch) {
        this.treeNodes[f].classList.remove('wrong');
        this.treeNodes[f].classList.add('correct');
      } else {
        this.treeNodes[f].classList.remove('correct');
        this.treeNodes[f].classList.add('wrong');
        allRight = false;
        wrongFields.push(f);
      }
    }

    if (!allRight) {
      this.mistakes++;
      this.audio.play('branch_err', 0.7);
      const first = wrongFields[0];
      const msg =
        first === 'sick' || first === 'healthy'
          ? `Check the first split: ${this.activeCase.prevalenceLabel} out of 1,000 people gives Sick and Healthy counts summing to 1,000.`
          : first === 'tp' || first === 'fn'
            ? `Check the Sick branch: apply ${this.activeCase.sensitivityPct}% sensitivity to the ${exp.sick} sick people.`
            : `Check the Healthy branch: ${100 - this.activeCase.specificityPct}% of ${exp.healthy} healthy people test False Positive (round to nearest whole person).`;
      this.setFeedback('error', '!', msg);
      return;
    }

    // Tree complete!
    this.audio.play('branch_ok', 0.75);
    this.grid.setPreviewValues(exp, true);
    this.grid.triggerScanWave();
    this.updateLegendCounts(exp);

    for (const f of TREE_FIELDS) {
      this.treeInputs[f].disabled = true;
    }

    this.phase = 'posterior';
    this.elPhaseBadge.textContent = 'STEP 2: BAYES POSTERIOR';
    this.elPostTp.textContent = String(exp.tp);
    this.elPostFp.textContent = String(exp.fp);
    this.elPostTot.textContent = String(exp.tp + exp.fp);
    this.elPosteriorSection.classList.remove('hidden');
    this.setHighlight('positives');
    this.elInputPost.focus();

    this.setFeedback(
      'success',
      '✓',
      `Frequency tree locked! Highlighted on the grid: ${exp.tp} True Positives vs. ${exp.fp} False Positives. Now compute P(Sick | Test +).`,
    );
  }

  private parsePosteriorInput(raw: string): number | null {
    const clean = raw.trim().replace(/%/g, '').replace(/\s+/g, '');
    if (!clean) return null;
    if (clean.includes('/')) {
      const [numStr, denStr] = clean.split('/');
      const num = Number(numStr);
      const den = Number(denStr);
      if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
        return (num / den) * 100;
      }
      return null;
    }
    const n = Number(clean);
    if (!Number.isFinite(n)) return null;
    // If user typed a decimal probability like 0.167 when expected is > 1%, convert to %
    if (n > 0 && n <= 1 && this.activeCase.posteriorPct > 1.5 && !raw.includes('%')) {
      return n * 100;
    }
    return n;
  }

  private verifyPosterior(): void {
    if (this.phase !== 'posterior') return;
    const val = this.parsePosteriorInput(this.elInputPost.value);
    const exp = this.activeCase.expected;
    const target = this.activeCase.posteriorPct;

    if (val === null) {
      this.audio.play('branch_err', 0.65);
      this.setFeedback('warn', '!', 'Enter a percentage (like 16.7%) or fraction (like 2/12).');
      return;
    }

    if (Math.abs(val - target) <= 0.65) {
      // Correct posterior!
      this.audio.play('branch_ok', 0.8);
      this.phase = 'confirm';
      this.elPhaseBadge.textContent = 'STEP 3: CONFIRMATORY TEST';
      this.elPosteriorSection.classList.add('hidden');
      this.elConfirmSection.classList.remove('hidden');

      this.elFirstPostVal.textContent = `${target.toFixed(1)}%`;
      this.elConfirmSpecVal.textContent = `${this.activeCase.confirmSensitivityPct}% Sens / ${this.activeCase.confirmSpecificityPct}% Spec`;
      this.elCertaintyPct.textContent = `${target.toFixed(1)}%`;
      this.elCertaintyFill.style.width = `${Math.max(4, Math.min(100, target))}%`;

      this.setFeedback(
        'success',
        '✓',
        `Spot on! Only ${target.toFixed(1)}% of first-screen positives are actually sick (${exp.tp} of ${exp.tp + exp.fp}). Run the ${this.activeCase.confirmTestName} to watch certainty jump!`,
      );
      return;
    }

    this.mistakes++;
    this.audio.play('branch_err', 0.7);

    // Base-rate neglect detector!
    if (val >= this.activeCase.specificityPct - 2 || val >= this.activeCase.sensitivityPct - 2) {
      this.setFeedback(
        'warn',
        '!',
        `Base-Rate Neglect alert! ${val.toFixed(0)}% is the test's lab accuracy, NOT P(Sick | +). Divide the ${exp.tp} True Positives by all ${exp.tp + exp.fp} positive tests (${exp.tp} ÷ ${exp.tp + exp.fp}).`,
      );
    } else {
      this.setFeedback(
        'error',
        '!',
        `Not quite (${val.toFixed(1)}%). Divide True Positives (${exp.tp}) by Total Positives (${exp.tp} + ${exp.fp} = ${exp.tp + exp.fp}), then multiply by 100.`,
      );
    }
  }

  private runConfirmatoryTest(): void {
    if (this.phase !== 'confirm') return;
    this.elBtnRunConfirm.disabled = true;
    this.audio.play('scan_whoosh', 0.8);
    this.elMatrixTitle.textContent = `Confirmatory Cohort Scan (${this.activeCase.confirmTestName})`;

    this.grid.startConfirmatoryAnimation(() => {
      this.phase = 'confirmed';
      this.audio.play('confirm_jump', 0.85);
      const jumped = this.activeCase.confirmPosteriorPct;
      this.elCertaintyPct.textContent = `${jumped.toFixed(1)}%`;
      this.elCertaintyFill.style.width = `${Math.min(100, jumped)}%`;
      this.elPhaseBadge.textContent = 'DIAGNOSIS CONFIRMED';
      this.elBtnRunConfirm.classList.add('hidden');
      this.elBtnNextCase.classList.remove('hidden');

      this.awardCaseCompletion();
      this.setFeedback(
        'success',
        '★',
        `Certainty jumped from ${this.activeCase.posteriorPct.toFixed(1)}% → ${jumped.toFixed(1)}%! Filtering out false positives on the positive cohort makes the 2nd test decisive.`,
      );
    });
  }

  private awardCaseCompletion(): void {
    const c = this.activeCase;
    let stars = 3;
    if (this.mistakes >= 2 || this.hintsUsed >= 2) stars = 2;
    if (this.mistakes >= 4 || this.hintsUsed >= 3) stars = 1;
    if (c.outbreakSeconds !== null && this.timeRemaining !== null && this.timeRemaining < 15) {
      stars = Math.min(stars, 2);
    }

    const timeBonus = c.outbreakSeconds && this.timeRemaining ? Math.round(this.timeRemaining * 4) : 0;
    const earnedScore = Math.max(150, 350 + stars * 100 + timeBonus - this.mistakes * 40 - this.hintsUsed * 30);
    this.score += earnedScore;

    const prevStars = this.save.caseStars[c.id] ?? 0;
    if (stars > prevStars) {
      this.save.caseStars[c.id] = stars;
      this.save.totalStars = Object.values(this.save.caseStars).reduce((a, b) => a + b, 0);
    }
    this.save.bestScore = Math.max(this.save.bestScore, this.score);
    persistClinicSave(this.save);

    this.elStars.textContent = String(this.save.totalStars);
    this.elScore.textContent = String(this.score);

    // Populate summary data for when player clicks Next
    document.getElementById('summary-kicker')!.textContent = `${c.code.toUpperCase()} COMPLETE`;
    document.getElementById('summary-title')!.textContent = c.title;
    document.getElementById('summary-stars')!.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    document.getElementById('sum-first')!.textContent = `${c.posteriorPct.toFixed(1)}%`;
    document.getElementById('sum-second')!.textContent = `${c.confirmPosteriorPct.toFixed(1)}%`;
    document.getElementById('sum-score')!.textContent = `+${earnedScore}`;
    document.getElementById('summary-text')!.textContent =
      `You mapped all 1,000 patients and proved how a second confirmatory screen boosts diagnostic certainty from ${c.posteriorPct.toFixed(1)}% to ${c.confirmPosteriorPct.toFixed(1)}%.`;
  }

  private openSummaryOrNext(): void {
    this.audio.play('star_fanfare', 0.75);
    this.elSummaryOverlay.classList.remove('hidden');
  }

  private advanceToNextCase(): void {
    const idx = CASES.findIndex((c) => c.id === this.activeCase.id);
    const next = CASES[idx + 1];
    if (next) {
      const nextDept = getDepartmentById(next.departmentId);
      if (this.save.totalStars >= nextDept.starsRequired) {
        this.loadCase(next.id);
        return;
      }
    }
    this.openDeptModal();
  }

  private openDeptModal(): void {
    this.elDeptGrid.innerHTML = '';
    for (const dept of DEPARTMENTS) {
      const unlocked = this.save.totalStars >= dept.starsRequired;
      const box = document.createElement('div');
      box.className = `dept-box${unlocked ? '' : ' locked'}`;

      const top = document.createElement('div');
      top.className = 'dept-top';
      top.innerHTML = `<span class="dept-name">${dept.name}</span>`;
      if (!unlocked) {
        top.innerHTML += `<span class="dept-lock-pill">Requires ${dept.starsRequired} ★</span>`;
      } else if (dept.isOutbreak) {
        top.innerHTML += `<span class="dept-lock-pill" style="background:#ffe4e6;color:#e11d48;">TIMED</span>`;
      }

      const desc = document.createElement('p');
      desc.className = 'dept-desc';
      desc.textContent = dept.description;

      const casesWrap = document.createElement('div');
      casesWrap.className = 'dept-cases';

      for (const c of getCasesForDepartment(dept.id)) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'case-btn';
        btn.disabled = !unlocked;
        const earned = this.save.caseStars[c.id] ?? 0;
        const starsStr = '★'.repeat(earned) + '☆'.repeat(3 - earned);
        btn.innerHTML = `<span>${c.code}: ${c.title}</span><span class="case-stars">${starsStr}</span>`;
        btn.addEventListener('click', () => {
          this.audio.play('click', 0.6);
          this.elDeptModal.classList.add('hidden');
          this.loadCase(c.id);
        });
        casesWrap.appendChild(btn);
      }

      box.appendChild(top);
      box.appendChild(desc);
      box.appendChild(casesWrap);
      this.elDeptGrid.appendChild(box);
    }

    this.elDeptModal.classList.remove('hidden');
  }

  private setFeedback(kind: 'info' | 'success' | 'warn' | 'error', icon: string, text: string): void {
    this.elFeedbackBanner.className = `feedback-banner ${kind}`;
    this.elFeedbackIcon.textContent = icon;
    this.elFeedbackText.textContent = text;
  }

  private updateMuteUI(): void {
    const muted = this.audio.isMuted();
    this.elMuteIcon.innerHTML = muted
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;
  }

  private updateTimerDisplay(): void {
    if (this.timeRemaining === null) return;
    const sec = Math.max(0, Math.ceil(this.timeRemaining));
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    this.elTimerVal.textContent = `${mm}:${ss}`;
    this.elTimerPill.classList.toggle('urgent', sec <= 20);
  }

  private handleOutbreakTimeout(): void {
    this.audio.play('timeout', 0.75);
    this.screen = 'gameover';
    document.getElementById('summary-kicker')!.textContent = 'OUTBREAK TIMER EXPIRED';
    document.getElementById('summary-title')!.textContent = 'Triage Surge Overwhelmed';
    document.getElementById('summary-stars')!.textContent = '☆☆☆';
    document.getElementById('sum-first')!.textContent = `${this.activeCase.posteriorPct.toFixed(1)}%`;
    document.getElementById('sum-second')!.textContent = `${this.activeCase.confirmPosteriorPct.toFixed(1)}%`;
    document.getElementById('sum-score')!.textContent = '+0';
    document.getElementById('summary-text')!.textContent =
      'The outbreak queue filled before triage completed. Review the base rate and try the batch again!';
    this.elSummaryOverlay.classList.remove('hidden');
  }

  private pollGamepad(dt: number): void {
    this.gamepadCooldown = Math.max(0, this.gamepadCooldown - dt);
    if (this.gamepadCooldown > 0 || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const pad = pads && pads[0];
    if (!pad) return;

    const aPressed = pad.buttons[0]?.pressed;
    const bPressed = pad.buttons[1]?.pressed;

    if (aPressed) {
      this.gamepadCooldown = 0.28;
      if (this.screen === 'title') {
        this.startGame();
      } else if (this.phase === 'tree') {
        this.verifyTree();
      } else if (this.phase === 'posterior') {
        this.verifyPosterior();
      } else if (this.phase === 'confirm') {
        this.runConfirmatoryTest();
      } else if (this.phase === 'confirmed') {
        this.openSummaryOrNext();
      }
    } else if (bPressed && !this.elDeptModal.classList.contains('hidden')) {
      this.gamepadCooldown = 0.28;
      this.elDeptModal.classList.add('hidden');
    }
  }

  public step(dt: number): void {
    if (this.paused) return;
    const clampedDt = Math.min(0.1, Math.max(0, dt));

    this.pollGamepad(clampedDt);

    if (this.screen === 'playing' && this.phase !== 'confirmed' && this.timeRemaining !== null) {
      this.timeRemaining = Math.max(0, this.timeRemaining - clampedDt);
      this.updateTimerDisplay();

      const total = this.activeCase.outbreakSeconds || 90;
      const urgency = 0.35 + (1 - this.timeRemaining / total) * 0.65;
      this.grid.setOutbreakUrgency(urgency);

      this.outbreakPulseAccum += clampedDt;
      const pulseInterval = this.timeRemaining <= 20 ? 1.5 : 3.5;
      if (this.outbreakPulseAccum >= pulseInterval) {
        this.outbreakPulseAccum = 0;
        this.audio.play('outbreak_pulse', this.timeRemaining <= 20 ? 0.5 : 0.28);
      }

      if (this.timeRemaining <= 0) {
        this.handleOutbreakTimeout();
      }
    }

    this.grid.step(clampedDt);
    this.grid.render();
  }

  private startLoop(): void {
    const tick = (ts: number) => {
      if (!this.lastTs) this.lastTs = ts;
      const dt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      this.step(dt);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private registerWindowHandle(): void {
    const self = this;
    const handle: GameHandle = {
      get state() {
        return {
          screen: self.screen,
          phase: self.phase,
          score: self.score,
          lives: self.lives,
          totalStars: self.save.totalStars,
          caseId: self.activeCase.id,
          departmentId: self.activeCase.departmentId,
          timeRemaining: self.timeRemaining,
          player: {
            caseIndex: CASES.findIndex((c) => c.id === self.activeCase.id),
            mistakes: self.mistakes,
            hintsUsed: self.hintsUsed,
            highlight: self.highlight,
          },
        };
      },
      sim(seconds: number) {
        const steps = Math.max(1, Math.ceil(seconds / 0.05));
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
      },
      loadCase(caseId: string) {
        self.loadCase(caseId);
      },
      autoFillTree() {
        self.autoFillTree();
      },
    };
    window.game = handle;
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.grid.dispose();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new BaseRateClinicApp();
});
