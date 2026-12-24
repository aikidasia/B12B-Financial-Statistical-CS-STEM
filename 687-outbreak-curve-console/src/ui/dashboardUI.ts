import { INTERVENTIONS } from '../sim/config';
import type { EndReport, InterventionId, SimSnapshot } from '../types';

export interface UIHandlers {
  onStart: () => void;
  onPlayToggle: () => void;
  onStepWeek: () => void;
  onSpeedChange: (speed: 1 | 2 | 4) => void;
  onReset: () => void;
  onToggleMute: () => void;
  onSetIntervention: (id: InterventionId, level: number) => void;
}

export class DashboardUI {
  private handlers: UIHandlers;
  private bannerTimeout: number | null = null;
  private interventionEls = new Map<
    InterventionId,
    { card: HTMLElement; cost: HTMLElement; effect: HTMLElement; buttons: HTMLButtonElement[] }
  >();

  // Cached DOM refs
  private valRt = document.getElementById('val-rt')!;
  private badgeRt = document.getElementById('badge-rt')!;
  private kpiRtCard = document.getElementById('kpi-rt-card')!;
  private valWeek = document.getElementById('val-week')!;
  private valIcu = document.getElementById('val-icu')!;
  private kpiIcuCard = document.getElementById('kpi-icu-card')!;
  private valBudget = document.getElementById('val-budget')!;
  private valPanic = document.getElementById('val-panic')!;
  private barPanic = document.getElementById('bar-panic')!;
  private kpiPanicCard = document.getElementById('kpi-panic-card')!;

  private legS = document.getElementById('leg-s')!;
  private legI = document.getElementById('leg-i')!;
  private legR = document.getElementById('leg-r')!;
  private legHerd = document.getElementById('leg-herd')!;
  private rateReadout = document.getElementById('rate-readout')!;

  private btnPlay = document.getElementById('btn-play') as HTMLButtonElement;
  private playIcon = document.getElementById('play-icon')!;
  private playLabel = document.getElementById('play-label')!;
  private btnStep = document.getElementById('btn-step') as HTMLButtonElement;
  private btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private btnLegend = document.getElementById('btn-legend') as HTMLButtonElement;
  private btnCloseGuide = document.getElementById('btn-close-guide') as HTMLButtonElement;
  private btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;

  private speedBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.speed-btn'));
  private pillRestrictions = document.getElementById('pill-restrictions')!;
  private pillNextEvent = document.getElementById('pill-next-event')!;
  private deckStipend = document.getElementById('deck-stipend')!;
  private valStrain = document.getElementById('val-strain')!;
  private barStrain = document.getElementById('bar-strain')!;

  private eventBanner = document.getElementById('event-banner')!;
  private eventTag = document.getElementById('event-tag')!;
  private eventText = document.getElementById('event-text')!;

  private appShell = document.getElementById('app')!;
  private titleOverlay = document.getElementById('title-overlay')!;
  private guideOverlay = document.getElementById('guide-overlay')!;
  private endOverlay = document.getElementById('end-overlay')!;
  private endEyebrow = document.getElementById('end-eyebrow')!;
  private endTitle = document.getElementById('end-title')!;
  private endSummary = document.getElementById('end-summary')!;
  private endGrade = document.getElementById('end-grade')!;
  private endMetrics = document.getElementById('end-metrics')!;
  private titleHint = document.getElementById('title-hint')!;
  private lastTitleMode: boolean | null = null;

  constructor(handlers: UIHandlers) {
    this.handlers = handlers;
    this.buildInterventionDeck();
    this.bindEvents();
    this.updatePointerCopy();
  }

  private updatePointerCopy(): void {
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
    if (isCoarse) {
      this.titleHint.textContent = 'Tap interventions to tune Rt · Tap chart to inspect weeks';
    }
  }

  private buildInterventionDeck(): void {
    const container = document.getElementById('interventions-list')!;
    container.innerHTML = '';

    for (const cfg of INTERVENTIONS) {
      const card = document.createElement('div');
      card.className = `int-card ${cfg.accentClass}`;

      const top = document.createElement('div');
      top.className = 'int-top';

      const name = document.createElement('div');
      name.className = 'int-name';
      name.textContent = cfg.name;

      const cost = document.createElement('div');
      cost.className = 'int-cost';
      cost.textContent = '$0/wk';

      top.append(name, cost);

      const effect = document.createElement('div');
      effect.className = 'int-effect';
      effect.textContent = cfg.tiers[0].summary;

      const tierRow = document.createElement('div');
      tierRow.className = 'tier-row';
      tierRow.style.gridTemplateColumns = `repeat(${cfg.tiers.length}, minmax(0, 1fr))`;

      const buttons: HTMLButtonElement[] = [];
      for (const tier of cfg.tiers) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tier-btn${tier.level === 0 ? ' selected' : ''}`;
        btn.textContent = tier.label;
        btn.title = `${tier.label} ($${tier.costPerWeek}k/wk): ${tier.summary}`;
        btn.addEventListener('click', () => {
          this.handlers.onSetIntervention(cfg.id, tier.level);
        });
        tierRow.appendChild(btn);
        buttons.push(btn);
      }

      card.append(top, effect, tierRow);
      container.appendChild(card);

      this.interventionEls.set(cfg.id, { card, cost, effect, buttons });
    }
  }

  private bindEvents(): void {
    this.btnStart.addEventListener('click', () => this.handlers.onStart());
    this.btnPlayAgain.addEventListener('click', () => this.handlers.onReset());
    this.btnPlay.addEventListener('click', () => this.handlers.onPlayToggle());
    this.btnStep.addEventListener('click', () => this.handlers.onStepWeek());
    this.btnReset.addEventListener('click', () => this.handlers.onReset());
    this.btnMute.addEventListener('click', () => this.handlers.onToggleMute());

    this.btnLegend.addEventListener('click', () => {
      this.guideOverlay.classList.remove('hidden');
    });
    this.btnCloseGuide.addEventListener('click', () => {
      this.guideOverlay.classList.add('hidden');
    });
    this.guideOverlay.addEventListener('click', (e) => {
      if (e.target === this.guideOverlay) {
        this.guideOverlay.classList.add('hidden');
      }
    });

    for (const btn of this.speedBtns) {
      btn.addEventListener('click', () => {
        const spd = Number(btn.dataset.speed) as 1 | 2 | 4;
        this.handlers.onSpeedChange(spd);
      });
    }
  }

  public showBanner(tag: string, text: string, tone: 'warn' | 'danger' | 'info' = 'warn'): void {
    this.eventTag.textContent = tag;
    this.eventText.textContent = text;
    this.eventBanner.classList.remove('hidden', 'danger', 'info');
    if (tone === 'danger') this.eventBanner.classList.add('danger');
    if (tone === 'info') this.eventBanner.classList.add('info');

    if (this.bannerTimeout !== null) {
      window.clearTimeout(this.bannerTimeout);
    }
    this.bannerTimeout = window.setTimeout(() => {
      this.eventBanner.classList.add('hidden');
      this.bannerTimeout = null;
    }, 5200);
  }

  public setMutedLabel(muted: boolean): void {
    this.btnMute.textContent = muted ? 'SFX OFF' : 'SFX ON';
  }

  public render(snap: SimSnapshot): void {
    // Screen overlays & title-mode full-bleed canvas toggle
    const isTitle = snap.screen === 'title';
    if (this.lastTitleMode !== isTitle) {
      this.lastTitleMode = isTitle;
      this.appShell.classList.toggle('title-mode', isTitle);
      window.dispatchEvent(new Event('resize'));
    }
    this.titleOverlay.classList.toggle('hidden', !isTitle);
    this.endOverlay.classList.toggle('hidden', snap.screen !== 'gameover');

    // Rt KPI
    this.valRt.textContent = snap.rt.toFixed(2);
    const shrinking = snap.rt < 1.0;
    this.badgeRt.textContent = shrinking ? 'CONTAINING' : 'GROWING';
    this.badgeRt.className = `rt-badge ${shrinking ? 'shrinking' : 'growing'}`;
    this.kpiRtCard.classList.toggle('alert-danger', snap.rt >= 1.6);

    // Week
    this.valWeek.textContent = `${snap.week.toFixed(1)} / ${snap.totalWeeks}`;

    // ICU
    const icuRounded = Math.round(snap.icu);
    this.valIcu.textContent = `${icuRounded} / ${snap.icuCapacity}`;
    this.kpiIcuCard.classList.toggle('alert-danger', snap.rollingRestrictions);
    this.kpiIcuCard.classList.toggle(
      'alert-warn',
      !snap.rollingRestrictions && snap.icu >= snap.icuCapacity * 0.78
    );

    // Budget
    const net = snap.weeklyStipend - snap.weeklySpend;
    const netSign = net >= 0 ? '+' : '';
    this.valBudget.innerHTML = `$${Math.round(snap.budget)}k <small>(${netSign}$${net}k/w)</small>`;
    this.kpiBudgetCardWarning(snap.budget < 18 && net < 0);

    // Panic
    const panicPct = Math.round(snap.panic);
    this.valPanic.textContent = `${panicPct}%`;
    this.barPanic.style.width = `${panicPct}%`;
    this.barPanic.style.background =
      panicPct >= 70 ? '#ef4444' : panicPct >= 40 ? '#f59e0b' : '#22c55e';
    this.kpiPanicCard.classList.toggle('alert-danger', panicPct >= 75);
    this.kpiPanicCard.classList.toggle('alert-warn', panicPct >= 45 && panicPct < 75);

    // Inline Curve Legend & Rates
    const N = snap.population;
    this.legS.textContent = `${((snap.S / N) * 100).toFixed(1)}%`;
    this.legI.textContent = `${((snap.I / N) * 100).toFixed(1)}%`;
    this.legR.textContent = `${((snap.R / N) * 100).toFixed(1)}%`;
    this.legHerd.textContent = `${Math.round(snap.herdThresholdPct)}%`;
    this.rateReadout.textContent = `β=${snap.betaEff.toFixed(3)} · γ=${snap.gammaEff.toFixed(3)} · R₀eff=${snap.r0Effective.toFixed(2)}`;

    // Playback Controls
    this.playIcon.textContent = snap.paused ? '▶' : '❚❚';
    this.playLabel.textContent = snap.paused ? 'PLAY' : 'PAUSE';
    this.btnPlay.classList.toggle('running', !snap.paused);

    for (const btn of this.speedBtns) {
      btn.classList.toggle('active', Number(btn.dataset.speed) === snap.speed);
    }

    // Status pills
    if (snap.rollingRestrictions) {
      this.pillRestrictions.textContent = 'RESTRICTIONS (-35%)';
      this.pillRestrictions.className = 'status-pill restricted';
      this.deckStipend.textContent = `+$${snap.weeklyStipend}k/wk (-35%)`;
      this.deckStipend.classList.add('cut');
    } else {
      this.pillRestrictions.textContent = 'ECONOMY: NORMAL';
      this.pillRestrictions.className = 'status-pill';
      this.deckStipend.textContent = `+$${snap.weeklyStipend}k/wk`;
      this.deckStipend.classList.remove('cut');
    }

    if (snap.activeShocks.length > 0) {
      const sh = snap.activeShocks[0];
      const rem = Math.max(0.1, sh.startWeek + sh.durationWeeks - snap.week);
      this.pillNextEvent.textContent = `${sh.shortLabel} (${rem.toFixed(1)}w)`;
      this.pillNextEvent.className = 'status-pill shock-soon';
    } else if (snap.upcomingShock) {
      const dist = snap.upcomingShock.startWeek - snap.week;
      this.pillNextEvent.textContent = `NEXT: ${snap.upcomingShock.shortLabel} (W${snap.upcomingShock.startWeek})`;
      this.pillNextEvent.className = `status-pill${dist <= 1.5 ? ' shock-soon' : ''}`;
    } else {
      this.pillNextEvent.textContent = 'NO FURTHER SHOCKS';
      this.pillNextEvent.className = 'status-pill';
    }

    // Interventions
    for (const cfg of INTERVENTIONS) {
      const el = this.interventionEls.get(cfg.id);
      if (!el) continue;
      const lvl = snap.interventions[cfg.id];
      const tier = cfg.tiers[lvl];
      el.card.classList.toggle('active', lvl > 0);
      el.cost.textContent = `$${tier.costPerWeek}k/wk`;
      el.effect.textContent = tier.summary;
      el.buttons.forEach((b, idx) => {
        b.classList.toggle('selected', idx === lvl);
      });
    }

    // Social strain meter
    this.valStrain.textContent = `${snap.socialStrain} / 100`;
    this.barStrain.style.width = `${snap.socialStrain}%`;
    this.barStrain.style.background =
      snap.socialStrain >= 40 ? '#ef4444' : snap.socialStrain >= 22 ? '#f59e0b' : '#2dd4bf';

    // End Report if finished
    if (snap.screen === 'gameover' && snap.endReport) {
      this.renderEndReport(snap.endReport);
    }
  }

  private kpiBudgetCardWarning(low: boolean): void {
    const card = document.getElementById('kpi-budget-card')!;
    card.classList.toggle('alert-warn', low);
  }

  private renderEndReport(rep: EndReport): void {
    this.endEyebrow.textContent =
      rep.outcome === 'collapsed'
        ? 'EMERGENCY INTERVENTION'
        : rep.outcome === 'contained'
        ? 'EARLY CONTAINMENT ACHIEVED'
        : '26-WEEK SEASON COMPLETE';
    this.endTitle.textContent = rep.title;
    this.endSummary.textContent = rep.summary;
    this.endGrade.textContent = rep.grade;
    this.endGrade.className = 'grade-badge';
    if (rep.grade === 'F' || rep.grade === 'D') {
      this.endGrade.classList.add('grade-bad');
    } else if (rep.grade === 'C' || rep.grade === 'B') {
      this.endGrade.classList.add('grade-mid');
    }

    this.endMetrics.innerHTML = `
      <div class="end-metric">
        <div class="end-metric-label">FINAL SCORE</div>
        <div class="end-metric-val">${rep.score} / 100</div>
      </div>
      <div class="end-metric">
        <div class="end-metric-label">PEAK ICU DEMAND</div>
        <div class="end-metric-val">${rep.peakIcu} / 160</div>
      </div>
      <div class="end-metric">
        <div class="end-metric-label">OVERLOAD WEEKS</div>
        <div class="end-metric-val">${rep.overloadWeeks} wks</div>
      </div>
      <div class="end-metric">
        <div class="end-metric-label">FINAL IMMUNITY</div>
        <div class="end-metric-val">${rep.finalImmunePct}%</div>
      </div>
      <div class="end-metric">
        <div class="end-metric-label">TOTAL INFECTED</div>
        <div class="end-metric-val">${rep.totalInfectedPct}%</div>
      </div>
      <div class="end-metric">
        <div class="end-metric-label">FINAL PANIC</div>
        <div class="end-metric-val">${rep.finalPanic}%</div>
      </div>
    `;
  }
}
