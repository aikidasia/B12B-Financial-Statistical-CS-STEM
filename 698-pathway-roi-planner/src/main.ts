import { createAudio } from '@pillowfort/web-kit/audio';
import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { TimelineChart } from './chart';
import {
  createDefaultPathways,
  createDefaultScenario,
  evaluateMilestones,
  formatCurrency,
  PATHWAY_ORDER,
  projectAllPathways,
} from './model';
import {
  GameRuntimeState,
  MilestoneStatus,
  PathwayConfig,
  PathwayId,
  PathwayProjection,
  RiskLevel,
  ScenarioSettings,
  ScreenState,
} from './types';

interface SavedPlannerData {
  activeId: PathwayId;
  pathways: Record<PathwayId, PathwayConfig>;
  scenario: ScenarioSettings;
}

class PathwayROIApp {
  private pathways: Record<PathwayId, PathwayConfig> = createDefaultPathways();
  private scenario: ScenarioSettings = createDefaultScenario();
  private activeId: PathwayId = 'public_uni';
  private screen: ScreenState = 'title';
  private paused = false;

  private projections: Record<PathwayId, PathwayProjection>;
  private milestones: MilestoneStatus;
  private prevMilestoneCount = 0;
  private prevRiskLevel: RiskLevel = 'safe';

  private chart: TimelineChart;
  private audio = createAudio({
    bgmVolume: 0.24,
    sfxVolume: 0.55,
    muteStorageKey: 'pathway_roi_muted',
    defaultSfxMinGapMs: 70,
  });
  private audioUnlocked = false;
  private bgmStarted = false;

  private lastTimestamp = 0;
  private rafId = 0;
  private saveTimer = 0;
  private prevGamepadButtons: boolean[] = [];

  // DOM References
  private titleOverlay: HTMLElement;
  private reportOverlay: HTMLElement;
  private startBtn: HTMLButtonElement;
  private muteBtn: HTMLButtonElement;
  private resetBtn: HTMLButtonElement;
  private finalizeBtn: HTMLButtonElement;
  private restartBtn: HTMLButtonElement;
  private compareToggle: HTMLInputElement;

  private pathwayTabsEl: HTMLElement;
  private kpiBreakEven: HTMLElement;
  private kpiNetWorth: HTMLElement;
  private kpiNpv: HTMLElement;
  private kpiOppCost: HTMLElement;
  private dtiBadgeEl: HTMLElement;
  private dtiValueEl: HTMLElement;
  private riskBannerEl: HTMLElement;
  private riskBannerTextEl: HTMLElement;
  private readinessScoreEl: HTMLElement;
  private milestonesEl: HTMLElement;
  private yearStripEl: HTMLElement;
  private activeHeaderTitle: HTMLElement;
  private activeHeaderTag: HTMLElement;

  // Sliders
  private slTuition: HTMLInputElement;
  private valTuition: HTMLElement;
  private slGrants: HTMLInputElement;
  private valGrants: HTMLElement;
  private slLiving: HTMLInputElement;
  private valLiving: HTMLElement;
  private slSalary: HTMLInputElement;
  private valSalary: HTMLElement;
  private slGrowth: HTMLInputElement;
  private valGrowth: HTMLElement;
  private slHousingTrim: HTMLInputElement;
  private valHousingTrim: HTMLElement;
  private slTextbookTrim: HTMLInputElement;
  private valTextbookTrim: HTMLElement;

  private stressBtns: NodeListOf<HTMLButtonElement>;
  private chkInflation: HTMLInputElement;
  private chkCertBonus: HTMLInputElement;
  private certBonusNote: HTMLElement;

  private reportSummaryEl: HTMLElement;

  constructor() {
    this.titleOverlay = this.mustEl('title-overlay');
    this.reportOverlay = this.mustEl('report-overlay');
    this.startBtn = this.mustEl('btn-start') as HTMLButtonElement;
    this.muteBtn = this.mustEl('btn-mute') as HTMLButtonElement;
    this.resetBtn = this.mustEl('btn-reset') as HTMLButtonElement;
    this.finalizeBtn = this.mustEl('btn-finalize') as HTMLButtonElement;
    this.restartBtn = this.mustEl('btn-restart') as HTMLButtonElement;
    this.compareToggle = this.mustEl('chk-compare-all') as HTMLInputElement;

    this.pathwayTabsEl = this.mustEl('pathway-tabs');
    this.kpiBreakEven = this.mustEl('kpi-breakeven');
    this.kpiNetWorth = this.mustEl('kpi-networth');
    this.kpiNpv = this.mustEl('kpi-npv');
    this.kpiOppCost = this.mustEl('kpi-oppcost');
    this.dtiBadgeEl = this.mustEl('dti-badge');
    this.dtiValueEl = this.mustEl('dti-value');
    this.riskBannerEl = this.mustEl('risk-banner');
    this.riskBannerTextEl = this.mustEl('risk-banner-text');
    this.readinessScoreEl = this.mustEl('readiness-score');
    this.milestonesEl = this.mustEl('milestone-list');
    this.yearStripEl = this.mustEl('year-inspector-strip');
    this.activeHeaderTitle = this.mustEl('active-pathway-title');
    this.activeHeaderTag = this.mustEl('active-pathway-tagline');

    this.slTuition = this.mustEl('sl-tuition') as HTMLInputElement;
    this.valTuition = this.mustEl('val-tuition');
    this.slGrants = this.mustEl('sl-grants') as HTMLInputElement;
    this.valGrants = this.mustEl('val-grants');
    this.slLiving = this.mustEl('sl-living') as HTMLInputElement;
    this.valLiving = this.mustEl('val-living');
    this.slSalary = this.mustEl('sl-salary') as HTMLInputElement;
    this.valSalary = this.mustEl('val-salary');
    this.slGrowth = this.mustEl('sl-growth') as HTMLInputElement;
    this.valGrowth = this.mustEl('val-growth');
    this.slHousingTrim = this.mustEl('sl-housing-trim') as HTMLInputElement;
    this.valHousingTrim = this.mustEl('val-housing-trim');
    this.slTextbookTrim = this.mustEl('sl-textbook-trim') as HTMLInputElement;
    this.valTextbookTrim = this.mustEl('val-textbook-trim');

    this.stressBtns = document.querySelectorAll<HTMLButtonElement>('[data-stress]');
    this.chkInflation = this.mustEl('chk-inflation') as HTMLInputElement;
    this.chkCertBonus = this.mustEl('chk-cert-bonus') as HTMLInputElement;
    this.certBonusNote = this.mustEl('cert-bonus-note');
    this.reportSummaryEl = this.mustEl('report-summary');

    const canvas = this.mustEl('timeline-canvas') as HTMLCanvasElement;
    this.chart = new TimelineChart(canvas, (yr) => {
      this.playSfx('click');
      this.renderYearStrip(yr);
      this.syncWindowHandle();
    });

    this.projections = projectAllPathways(this.pathways, this.scenario);
    this.milestones = evaluateMilestones(
      this.pathways[this.activeId],
      this.projections[this.activeId],
      this.scenario
    );
    this.prevMilestoneCount = this.milestones.completedCount;
    this.prevRiskLevel = this.projections[this.activeId].riskLevel;

    this.initAudioAssets();
    this.bindUIEvents();
    this.renderPathwayTabs();
    this.syncSlidersFromActive();
    this.recomputeAndRender(false);
    this.updateMuteButton();
    this.registerWindowGame();
    this.hydrateSavedState();

    window.addEventListener('resize', () => this.chart.resize());
    document.fonts?.ready?.then(() => {
      this.chart.resize();
      this.chart.render();
    });

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private mustEl(id: string): HTMLElement {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing required element #${id}`);
    return el;
  }

  private async initAudioAssets(): Promise<void> {
    await this.audio.load({
      bgm: 'assets/audio/bgm_advisory.mp3',
      click: 'assets/audio/sfx_click.wav',
      chime: 'assets/audio/sfx_chime.wav',
      bonus: 'assets/audio/sfx_bonus.wav',
      warning: 'assets/audio/sfx_warning.wav',
      complete: 'assets/audio/sfx_complete.wav',
    });
  }

  private ensureAudioUnlocked(): void {
    if (!this.audioUnlocked) {
      this.audio.unlock();
      this.audioUnlocked = true;
    }
    if (!this.bgmStarted && this.screen !== 'title') {
      this.audio.playBgm('bgm', { loop: true, volume: 0.22, fadeMs: 600 });
      this.bgmStarted = true;
    }
  }

  private playSfx(key: string): void {
    if (!this.audioUnlocked) return;
    this.audio.playSfx(key);
  }

  private async hydrateSavedState(): Promise<void> {
    try {
      const saved = await loadState<SavedPlannerData | null>('planner_v1', null);
      if (saved && saved.pathways && saved.scenario && saved.activeId) {
        const defaults = createDefaultPathways();
        for (const id of PATHWAY_ORDER) {
          if (saved.pathways[id]) {
            this.pathways[id] = { ...defaults[id], ...saved.pathways[id] };
          }
        }
        this.scenario = { ...createDefaultScenario(), ...saved.scenario };
        if (PATHWAY_ORDER.includes(saved.activeId)) {
          this.activeId = saved.activeId;
        }
        this.syncSlidersFromActive();
        this.recomputeAndRender(false);
      }
    } catch {
      // Ignore storage failures and keep defaults
    }
  }

  private scheduleSave(): void {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      const payload: SavedPlannerData = {
        activeId: this.activeId,
        pathways: this.pathways,
        scenario: this.scenario,
      };
      saveState('planner_v1', payload).catch(() => {});
    }, 600);
  }

  private bindUIEvents(): void {
    const startPlanning = () => {
      this.screen = 'playing';
      document.body.classList.remove('screen-title');
      this.titleOverlay.classList.add('hidden');
      this.reportOverlay.classList.add('hidden');
      this.ensureAudioUnlocked();
      this.playSfx('chime');
      this.chart.resize();
      this.syncWindowHandle();
    };

    this.startBtn.addEventListener('click', startPlanning);

    // Allow tapping anywhere on title overlay to start cleanly on phones
    this.titleOverlay.addEventListener('click', (e) => {
      if (e.target === this.titleOverlay) {
        startPlanning();
      }
    });

    this.muteBtn.addEventListener('click', () => {
      this.ensureAudioUnlocked();
      this.audio.toggleMute();
      this.updateMuteButton();
      this.syncWindowHandle();
    });

    this.resetBtn.addEventListener('click', () => {
      this.ensureAudioUnlocked();
      this.playSfx('click');
      this.resetDefaults();
    });

    this.finalizeBtn.addEventListener('click', () => {
      this.ensureAudioUnlocked();
      this.openDecisionReport();
    });

    this.restartBtn.addEventListener('click', () => {
      this.ensureAudioUnlocked();
      this.playSfx('click');
      this.screen = 'playing';
      this.reportOverlay.classList.add('hidden');
      this.syncWindowHandle();
    });

    this.compareToggle.addEventListener('change', () => {
      this.ensureAudioUnlocked();
      this.playSfx('click');
      this.scenario.showAllCurves = this.compareToggle.checked;
      this.recomputeAndRender(false);
      this.scheduleSave();
    });

    // Pathway parameter sliders
    const bindSlider = (
      input: HTMLInputElement,
      onChange: (val: number) => void
    ) => {
      input.addEventListener('input', () => {
        this.ensureAudioUnlocked();
        onChange(Number(input.value));
        this.recomputeAndRender(true);
        this.scheduleSave();
      });
      input.addEventListener('change', () => {
        this.playSfx('click');
      });
    };

    bindSlider(this.slTuition, (v) => {
      this.pathways[this.activeId].tuitionPerYear = v;
    });
    bindSlider(this.slGrants, (v) => {
      this.pathways[this.activeId].grantsPerYear = v;
    });
    bindSlider(this.slLiving, (v) => {
      this.pathways[this.activeId].livingPerYear = v;
    });
    bindSlider(this.slSalary, (v) => {
      this.pathways[this.activeId].startingSalary = v;
    });
    bindSlider(this.slGrowth, (v) => {
      this.pathways[this.activeId].salaryGrowthPct = v;
    });
    bindSlider(this.slHousingTrim, (v) => {
      this.scenario.housingTrimPct = v;
    });
    bindSlider(this.slTextbookTrim, (v) => {
      this.scenario.textbookTrimPerYear = v;
    });

    // Stress-Test buttons
    this.stressBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.ensureAudioUnlocked();
        const pct = Number(btn.dataset.stress || '0');
        this.setStressTest(pct);
      });
    });

    // Mid-decade event checkboxes
    this.chkInflation.addEventListener('change', () => {
      this.ensureAudioUnlocked();
      this.playSfx('click');
      this.scenario.inflationCrunch = this.chkInflation.checked;
      this.recomputeAndRender(true);
      this.scheduleSave();
    });

    this.chkCertBonus.addEventListener('change', () => {
      this.ensureAudioUnlocked();
      this.scenario.certBonusEnabled = this.chkCertBonus.checked;
      if (this.scenario.certBonusEnabled && this.pathways[this.activeId].hasCertBonus) {
        this.playSfx('bonus');
        this.chart.spawnCelebration('#2dd4bf');
      } else {
        this.playSfx('click');
      }
      this.recomputeAndRender(true);
      this.scheduleSave();
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (this.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startPlanning();
        return;
      }
      if (this.screen !== 'playing') {
        if (this.screen === 'gameover' && e.key === 'Escape') {
          this.screen = 'playing';
          this.reportOverlay.classList.add('hidden');
          this.syncWindowHandle();
        }
        return;
      }

      if (e.key === '1') this.selectPathway('public_uni');
      else if (e.key === '2') this.selectPathway('abroad');
      else if (e.key === '3') this.selectPathway('vocational');
      else if (e.key === '4') this.selectPathway('apprenticeship');
      else if (e.key.toLowerCase() === 's') {
        const next = this.scenario.stressTestPct === 0 ? 15 : this.scenario.stressTestPct === 15 ? 20 : 0;
        this.setStressTest(next);
      } else if (e.key.toLowerCase() === 'm') {
        this.ensureAudioUnlocked();
        this.audio.toggleMute();
        this.updateMuteButton();
      }
    });
  }

  public selectPathway(id: PathwayId): void {
    this.ensureAudioUnlocked();
    this.activeId = id;
    this.playSfx('click');
    this.syncSlidersFromActive();
    this.recomputeAndRender(false);
    this.scheduleSave();
  }

  public setStressTest(pct: number): void {
    this.scenario.stressTestPct = pct;
    this.playSfx('click');
    this.syncSlidersFromActive();
    this.recomputeAndRender(true);
    this.scheduleSave();
  }

  public resetDefaults(): void {
    this.pathways = createDefaultPathways();
    this.scenario = createDefaultScenario();
    this.syncSlidersFromActive();
    this.recomputeAndRender(false);
    this.scheduleSave();
  }

  private renderPathwayTabs(): void {
    this.pathwayTabsEl.innerHTML = '';
    for (const id of PATHWAY_ORDER) {
      const cfg = this.pathways[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pathway-tab';
      btn.dataset.pathway = id;
      btn.innerHTML = `
        <span class="tab-top">
          <span class="tab-dot" style="background:${cfg.color}"></span>
          <span class="tab-name">${cfg.shortName}</span>
          <span class="tab-yr">${cfg.studyYears}y</span>
        </span>
        <span class="tab-networth" data-tab-nw="${id}">--</span>
      `;
      btn.addEventListener('click', () => this.selectPathway(id));
      this.pathwayTabsEl.appendChild(btn);
    }
  }

  private syncSlidersFromActive(): void {
    const cfg = this.pathways[this.activeId];
    this.slTuition.value = String(cfg.tuitionPerYear);
    this.slGrants.value = String(cfg.grantsPerYear);
    this.slLiving.value = String(cfg.livingPerYear);
    this.slSalary.value = String(cfg.startingSalary);
    this.slGrowth.value = String(cfg.salaryGrowthPct);
    this.slHousingTrim.value = String(this.scenario.housingTrimPct);
    this.slTextbookTrim.value = String(this.scenario.textbookTrimPerYear);
    this.chkInflation.checked = this.scenario.inflationCrunch;
    this.chkCertBonus.checked = this.scenario.certBonusEnabled;
    this.compareToggle.checked = this.scenario.showAllCurves;

    this.stressBtns.forEach((btn) => {
      const pct = Number(btn.dataset.stress || '0');
      btn.classList.toggle('active', pct === this.scenario.stressTestPct);
    });
  }

  private recomputeAndRender(triggerAudioFeedback: boolean): void {
    this.projections = projectAllPathways(this.pathways, this.scenario);
    const activeCfg = this.pathways[this.activeId];
    const activeProj = this.projections[this.activeId];
    this.milestones = evaluateMilestones(activeCfg, activeProj, this.scenario);

    // Trigger celebratory chime or amber warning SFX on meaningful state transitions
    if (triggerAudioFeedback) {
      if (this.milestones.completedCount > this.prevMilestoneCount) {
        this.playSfx('chime');
        this.chart.spawnCelebration('#10b981');
      } else if (
        activeProj.riskLevel === 'high_risk' &&
        this.prevRiskLevel !== 'high_risk'
      ) {
        this.playSfx('warning');
      }
    }
    this.prevMilestoneCount = this.milestones.completedCount;
    this.prevRiskLevel = activeProj.riskLevel;

    // Update slider value readouts
    this.valTuition.textContent = formatCurrency(activeCfg.tuitionPerYear);
    this.valGrants.textContent = formatCurrency(activeCfg.grantsPerYear);
    this.valLiving.textContent = formatCurrency(activeCfg.livingPerYear);
    this.valSalary.textContent = formatCurrency(activeCfg.startingSalary);
    this.valGrowth.textContent = `${activeCfg.salaryGrowthPct.toFixed(1)}%`;
    this.valHousingTrim.textContent = `-${this.scenario.housingTrimPct}%`;
    this.valTextbookTrim.textContent = `-${formatCurrency(this.scenario.textbookTrimPerYear)}/yr`;

    // Active Pathway Header
    this.activeHeaderTitle.textContent = activeCfg.name;
    this.activeHeaderTitle.style.color = activeCfg.color;
    this.activeHeaderTag.textContent = activeCfg.tagline;

    // Cert bonus note
    if (activeCfg.hasCertBonus) {
      this.certBonusNote.textContent = this.scenario.certBonusEnabled
        ? `Active Yr 5+: ${activeCfg.certBonusLabel}`
        : `Available Yr 5+: ${activeCfg.certBonusLabel}`;
      this.certBonusNote.classList.add('eligible');
    } else {
      this.certBonusNote.textContent = 'Applies to Vocational & Apprenticeship tracks';
      this.certBonusNote.classList.remove('eligible');
    }

    // Update Pathway Tabs
    for (const id of PATHWAY_ORDER) {
      const proj = this.projections[id];
      const tabBtn = this.pathwayTabsEl.querySelector<HTMLButtonElement>(`[data-pathway="${id}"]`);
      if (tabBtn) {
        tabBtn.classList.toggle('active', id === this.activeId);
        tabBtn.style.borderColor = id === this.activeId ? this.pathways[id].color : '';
      }
      const nwEl = this.pathwayTabsEl.querySelector<HTMLElement>(`[data-tab-nw="${id}"]`);
      if (nwEl) {
        nwEl.textContent = formatCurrency(proj.year10NetWorth, true);
        nwEl.className = `tab-networth ${proj.year10NetWorth >= 0 ? 'pos' : 'neg'}`;
      }
    }

    // Update KPI Cards
    this.kpiBreakEven.textContent =
      activeProj.breakEvenYear !== null ? `Year ${activeProj.breakEvenYear}` : 'Never (>10y)';
    this.kpiBreakEven.className = `kpi-value ${
      activeProj.breakEvenYear !== null && activeProj.breakEvenYear <= 5
        ? 'pos'
        : activeProj.breakEvenYear === null
        ? 'neg'
        : ''
    }`;

    this.kpiNetWorth.textContent = formatCurrency(activeProj.year10NetWorth, true);
    this.kpiNetWorth.className = `kpi-value ${activeProj.year10NetWorth >= 0 ? 'pos' : 'neg'}`;

    this.kpiNpv.textContent = formatCurrency(activeProj.npv, true);
    this.kpiOppCost.textContent =
      activeProj.opportunityCost === 0
        ? 'Top ROI'
        : `-${formatCurrency(activeProj.opportunityCost, true)}`;
    this.kpiOppCost.className = `kpi-value ${activeProj.opportunityCost === 0 ? 'pos' : 'warn'}`;

    // DTI Comfort Badge
    this.dtiValueEl.textContent = `${activeProj.dtiRatioPct.toFixed(1)}% DTI`;
    this.dtiBadgeEl.className = `dti-badge ${activeProj.riskLevel}`;
    if (activeProj.riskLevel === 'safe') {
      this.dtiBadgeEl.textContent = 'SAFE';
    } else if (activeProj.riskLevel === 'caution') {
      this.dtiBadgeEl.textContent = 'CAUTION';
    } else {
      this.dtiBadgeEl.textContent = 'HIGH RISK';
    }

    // Flashing Amber Warning Banner
    if (activeProj.hasNegativeTrendAlert) {
      this.riskBannerEl.classList.remove('hidden');
      this.riskBannerTextEl.textContent = `Risk Alert: ${activeProj.riskReasons.join(' · ')} — Trim housing/textbooks or add grants.`;
    } else {
      this.riskBannerEl.classList.add('hidden');
    }

    // Readiness Score & Milestones
    this.readinessScoreEl.textContent = `${this.milestones.readinessScore}/100`;
    this.milestonesEl.innerHTML = `
      <div class="milestone-chip ${this.milestones.stressTestSafe ? 'done' : ''}">
        <span class="ms-icon">${this.milestones.stressTestSafe ? '✓' : '○'}</span>
        <span>Stress-Test Safe (-15%)</span>
      </div>
      <div class="milestone-chip ${this.milestones.fastBreakEven ? 'done' : ''}">
        <span class="ms-icon">${this.milestones.fastBreakEven ? '✓' : '○'}</span>
        <span>Break-Even ≤ Yr 5</span>
      </div>
      <div class="milestone-chip ${this.milestones.inflationResilient ? 'done' : ''}">
        <span class="ms-icon">${this.milestones.inflationResilient ? '✓' : '○'}</span>
        <span>Inflation Resilient</span>
      </div>
    `;

    this.renderYearStrip(this.chart.getSelectedYear());
    this.chart.setData(this.projections, this.activeId, this.scenario);
    this.syncWindowHandle();
  }

  private renderYearStrip(year: number): void {
    const proj = this.projections[this.activeId];
    const snap = proj.years[year - 1];
    if (!snap) return;

    this.yearStripEl.innerHTML = `
      <span class="ys-tag">Year ${snap.year} (${snap.isStudyYear ? 'Study' : 'Career'})</span>
      <span>Income: <strong>${formatCurrency(snap.grossIncome)}</strong></span>
      <span>Living: <strong>${formatCurrency(snap.livingOutflow)}</strong></span>
      <span>Debt Bal: <strong class="${snap.debtBalance > 0 ? 'warn' : 'pos'}">${formatCurrency(snap.debtBalance)}</strong></span>
      <span>Net Worth: <strong class="${snap.cumulativeNetWorth >= 0 ? 'pos' : 'neg'}">${formatCurrency(snap.cumulativeNetWorth)}</strong></span>
    `;
  }

  private openDecisionReport(): void {
    this.screen = 'gameover';
    this.playSfx('complete');
    const activeProj = this.projections[this.activeId];
    const sorted = PATHWAY_ORDER.map((id) => this.projections[id]).sort(
      (a, b) => b.year10NetWorth - a.year10NetWorth
    );

    const rowsHtml = sorted
      .map((p, idx) => {
        const isSelected = p.id === this.activeId;
        return `
          <div class="report-row ${isSelected ? 'selected' : ''}">
            <span class="rr-rank">#${idx + 1}</span>
            <span class="rr-name" style="color:${p.config.color}">${p.config.name}${isSelected ? ' ★' : ''}</span>
            <span class="rr-be">${p.breakEvenYear ? `Yr ${p.breakEvenYear}` : '>10y'}</span>
            <span class="rr-dti ${p.riskLevel}">${p.dtiRatioPct.toFixed(1)}%</span>
            <span class="rr-nw ${p.year10NetWorth >= 0 ? 'pos' : 'neg'}">${formatCurrency(p.year10NetWorth, true)}</span>
          </div>
        `;
      })
      .join('');

    this.reportSummaryEl.innerHTML = `
      <div class="report-hero">
        <div>
          <div class="report-label">Selected Pathway</div>
          <div class="report-title" style="color:${activeProj.config.color}">${activeProj.config.name}</div>
          <div class="report-sub">Stress Test: -${this.scenario.stressTestPct}% · Readiness Score: <strong>${this.milestones.readinessScore}/100</strong></div>
        </div>
        <div class="report-badge ${activeProj.riskLevel}">${activeProj.riskLevel.replace('_', ' ').toUpperCase()}</div>
      </div>
      <div class="report-table-head">
        <span>Rank</span><span>Pathway</span><span>Break-Even</span><span>DTI</span><span>10-Yr Net Worth</span>
      </div>
      <div class="report-table">${rowsHtml}</div>
    `;

    this.reportOverlay.classList.remove('hidden');
    this.syncWindowHandle();
  }

  private updateMuteButton(): void {
    const muted = this.audio.isMuted();
    this.muteBtn.textContent = muted ? 'Muted' : 'Audio On';
    this.muteBtn.classList.toggle('muted', muted);
  }

  private pollGamepad(): void {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (!pad) return;

    const pressed = (idx: number): boolean => Boolean(pad.buttons[idx]?.pressed);
    const justPressed = (idx: number): boolean =>
      pressed(idx) && !this.prevGamepadButtons[idx];

    if (this.screen === 'title' && (justPressed(0) || justPressed(9))) {
      this.startBtn.click();
    } else if (this.screen === 'playing') {
      const currentIdx = PATHWAY_ORDER.indexOf(this.activeId);
      if (justPressed(4) || justPressed(14)) {
        const nextIdx = (currentIdx + PATHWAY_ORDER.length - 1) % PATHWAY_ORDER.length;
        this.selectPathway(PATHWAY_ORDER[nextIdx]);
      } else if (justPressed(5) || justPressed(15)) {
        const nextIdx = (currentIdx + 1) % PATHWAY_ORDER.length;
        this.selectPathway(PATHWAY_ORDER[nextIdx]);
      } else if (justPressed(2)) {
        const next = this.scenario.stressTestPct === 0 ? 15 : this.scenario.stressTestPct === 15 ? 20 : 0;
        this.setStressTest(next);
      } else if (justPressed(0)) {
        this.openDecisionReport();
      }
    } else if (this.screen === 'gameover' && (justPressed(0) || justPressed(1))) {
      this.restartBtn.click();
    }

    this.prevGamepadButtons = pad.buttons.map((b) => b.pressed);
  }

  private step(dt: number): void {
    if (this.paused) return;
    this.pollGamepad();
    this.chart.update(dt);
    this.chart.render();
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;
    this.step(dt);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private getRuntimeState(): GameRuntimeState {
    const activeProj = this.projections[this.activeId];
    return {
      screen: this.screen,
      score: this.milestones.readinessScore,
      lives: activeProj.riskLevel === 'safe' ? 3 : activeProj.riskLevel === 'caution' ? 2 : 1,
      player: {
        activePathway: this.activeId,
        selectedYear: this.chart.getSelectedYear(),
      },
      activePathway: this.activeId,
      breakEvenYear: activeProj.breakEvenYear,
      dtiRatioPct: activeProj.dtiRatioPct,
      riskLevel: activeProj.riskLevel,
      stressTestPct: this.scenario.stressTestPct,
      year10NetWorth: activeProj.year10NetWorth,
      npv: activeProj.npv,
      milestonesCompleted: this.milestones.completedCount,
      muted: this.audio.isMuted(),
    };
  }

  private syncWindowHandle(): void {
    if (window.game) {
      window.game.state = this.getRuntimeState();
    }
  }

  private registerWindowGame(): void {
    window.game = {
      state: this.getRuntimeState(),
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.step(dt);
        }
        this.syncWindowHandle();
      },
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      selectPathway: (id: PathwayId) => this.selectPathway(id),
      setStressTest: (pct: number) => this.setStressTest(pct),
      resetDefaults: () => this.resetDefaults(),
    };
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.audio.dispose();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new PathwayROIApp();
});
