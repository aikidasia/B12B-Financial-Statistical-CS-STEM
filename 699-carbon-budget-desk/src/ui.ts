import { AFFORDABLE_COST, LEVER_METADATA } from './sim';
import type { LeverId, SimSnapshot } from './types';

export interface UIHandlers {
  onStart: () => void;
  onToggleRun: () => void;
  onStep: () => void;
  onReset: () => void;
  onPreset: (preset: 'baseline' | 'balanced' | 'sprint') => void;
  onToggleMute: () => void;
  onLeverChange: (id: LeverId, value: number) => void;
}

interface LeverDOM {
  input: HTMLInputElement;
  valEl: HTMLElement;
  fillEl: HTMLElement;
  cardEl: HTMLElement;
}

export class DeskUI {
  private leversDom = new Map<LeverId, LeverDOM>();
  private handlers: UIHandlers;

  private titleOverlay: HTMLElement;
  private evalModal: HTMLElement;
  private evalGrade: HTMLElement;
  private evalHeadline: HTMLElement;
  private evalSubtext: HTMLElement;
  private evalStats: HTMLElement;

  private yearDisplay: HTMLElement;
  private emissionsReadout: HTMLElement;
  private playBtn: HTMLButtonElement;
  private muteBtn: HTMLButtonElement;
  private tickerList: HTMLElement;
  private protestMeter: HTMLElement;
  private wildfireMeter: HTMLElement;
  private protestCard: HTMLElement;
  private budgetCard: HTMLElement;
  private wildfireBadge: HTMLElement;
  private objectiveStrip: HTMLElement;

  private lastEventTopId = -1;

  constructor(handlers: UIHandlers) {
    this.handlers = handlers;

    this.titleOverlay = document.getElementById('title-overlay')!;
    this.evalModal = document.getElementById('eval-modal')!;
    this.evalGrade = document.getElementById('eval-grade')!;
    this.evalHeadline = document.getElementById('eval-headline')!;
    this.evalSubtext = document.getElementById('eval-subtext')!;
    this.evalStats = document.getElementById('eval-stats')!;

    this.yearDisplay = document.getElementById('year-display')!;
    this.emissionsReadout = document.getElementById('emissions-readout')!;
    this.playBtn = document.getElementById('btn-play') as HTMLButtonElement;
    this.muteBtn = document.getElementById('btn-mute') as HTMLButtonElement;
    this.tickerList = document.getElementById('ticker-list')!;
    this.protestMeter = document.getElementById('protest-meter-fill')!;
    this.wildfireMeter = document.getElementById('wildfire-meter-fill')!;
    this.protestCard = document.getElementById('gauge-cost-card')!;
    this.budgetCard = document.getElementById('gauge-budget-card')!;
    this.wildfireBadge = document.getElementById('wildfire-risk-val')!;
    this.objectiveStrip = document.getElementById('objective-strip')!;

    this.buildLeverDesk();
    this.bindControls();
  }

  private buildLeverDesk(): void {
    const container = document.getElementById('levers-container')!;
    container.innerHTML = '';

    for (const meta of LEVER_METADATA) {
      const card = document.createElement('div');
      card.className = 'lever-card';
      card.dataset.lever = meta.id;
      card.style.setProperty('--accent', meta.accent);

      card.innerHTML = `
        <div class="lever-head">
          <span class="lever-name">${meta.label}</span>
          <span class="lever-val" id="val-${meta.id}">0%</span>
        </div>
        <div class="slider-wrap">
          <div class="slider-track">
            <div class="slider-fill" id="fill-${meta.id}"></div>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value="10"
            class="lever-slider"
            id="slider-${meta.id}"
            aria-label="${meta.label}"
          />
        </div>
        <div class="lever-hint">${meta.tradeoff}</div>
      `;

      container.appendChild(card);

      const input = card.querySelector('input') as HTMLInputElement;
      const valEl = card.querySelector('.lever-val') as HTMLElement;
      const fillEl = card.querySelector('.slider-fill') as HTMLElement;

      input.addEventListener('input', () => {
        const v = Number(input.value);
        this.handlers.onLeverChange(meta.id, v);
      });

      this.leversDom.set(meta.id, { input, valEl, fillEl, cardEl: card });
    }
  }

  private bindControls(): void {
    const startBtn = document.getElementById('btn-start') as HTMLButtonElement;
    startBtn.addEventListener('click', () => this.handlers.onStart());

    // Also allow tapping anywhere on title backdrop to start cleanly
    this.titleOverlay.addEventListener('click', (e) => {
      if (e.target === this.titleOverlay) {
        this.handlers.onStart();
      }
    });

    this.playBtn.addEventListener('click', () => this.handlers.onToggleRun());

    document.getElementById('btn-step')!.addEventListener('click', () => {
      this.handlers.onStep();
    });

    document.getElementById('btn-reset')!.addEventListener('click', () => {
      this.handlers.onReset();
    });

    document.getElementById('btn-eval-restart')!.addEventListener('click', () => {
      this.handlers.onReset();
    });

    document.getElementById('btn-preset-balanced')!.addEventListener('click', () => {
      this.handlers.onPreset('balanced');
    });

    document.getElementById('btn-preset-sprint')!.addEventListener('click', () => {
      this.handlers.onPreset('sprint');
    });

    this.muteBtn.addEventListener('click', () => this.handlers.onToggleMute());

    const dismissObj = document.getElementById('btn-dismiss-obj');
    dismissObj?.addEventListener('click', () => {
      this.objectiveStrip.classList.add('hidden');
    });
  }

  public syncMute(muted: boolean): void {
    this.muteBtn.textContent = muted ? 'SFX: OFF' : 'SFX: ON';
    this.muteBtn.classList.toggle('muted', muted);
  }

  public sync(snap: SimSnapshot): void {
    // Title & Eval visibility
    const isTitle = snap.screen === 'title';
    document.body.classList.toggle('on-title', isTitle);
    this.titleOverlay.classList.toggle('hidden', !isTitle);
    this.evalModal.classList.toggle('hidden', snap.screen !== 'gameover');

    // Year & Emissions
    this.yearDisplay.textContent = String(Math.floor(snap.year));
    this.emissionsReadout.textContent = `${snap.netEmissionsNow.toFixed(1)} GtCO₂/yr`;

    // Play/Pause button
    this.playBtn.textContent = snap.running ? 'PAUSE' : snap.year >= 2100 ? 'DONE' : 'RUN';
    this.playBtn.classList.toggle('active', snap.running);

    // Sync sliders (important when Protests or Wildfires force rollbacks!)
    for (const meta of LEVER_METADATA) {
      const dom = this.leversDom.get(meta.id);
      if (!dom) continue;
      const val = snap.levers[meta.id];
      if (Number(dom.input.value) !== val) {
        dom.input.value = String(val);
      }
      dom.valEl.textContent = `${val}%`;
      dom.fillEl.style.width = `${val}%`;

      // Highlight stalled renewables or wildfire-hit reforestation
      const isStalled = meta.id === 'renewableSubsidies' && snap.renewablesStalledYears > 0;
      const isWildfireFlash = meta.id === 'reforestation' && snap.wildfireFlashTimer > 0;
      const isProtestFlash =
        (meta.id === 'transitElectrification' || meta.id === 'methaneCapture') &&
        snap.protestFlashTimer > 0;
      dom.cardEl.classList.toggle('alert-pulse', isStalled || isWildfireFlash || isProtestFlash);
    }

    // Risk meters
    this.protestMeter.style.width = `${Math.round(snap.protestPressure)}%`;
    this.wildfireMeter.style.width = `${Math.round(snap.wildfireRisk)}%`;
    this.wildfireBadge.textContent = `${Math.round(snap.wildfireRisk)}%`;
    this.wildfireBadge.style.color =
      snap.wildfireRisk >= 65 ? '#f87171' : snap.wildfireRisk >= 35 ? '#fbbf24' : '#34d399';

    this.protestCard.classList.toggle(
      'crisis-flash',
      snap.protestFlashTimer > 0 || snap.householdCost > AFFORDABLE_COST
    );
    this.budgetCard.classList.toggle(
      'crisis-flash',
      snap.budgetFlashTimer > 0 || snap.renewablesStalledYears > 0
    );

    // Update Crisis Ticker only when top event changes
    const topId = snap.events.length > 0 ? snap.events[0].id : -1;
    if (topId !== this.lastEventTopId) {
      this.lastEventTopId = topId;
      this.renderTicker(snap);
    }

    // Populate evaluation modal on gameover
    if (snap.screen === 'gameover' && snap.evaluation) {
      const ev = snap.evaluation;
      this.evalGrade.textContent = ev.grade;
      this.evalGrade.dataset.grade = ev.grade;
      this.evalHeadline.textContent = ev.headline;
      this.evalSubtext.textContent = ev.subtext;
      this.evalStats.innerHTML = `
        <div class="eval-stat"><span>2100 Warming</span><strong style="color:${ev.finalTemp2100 < 2.0 ? '#34d399' : '#f87171'}">+${ev.finalTemp2100.toFixed(2)}°C</strong></div>
        <div class="eval-stat"><span>Avg Power Bill</span><strong style="color:${ev.avgHouseholdCost <= 185 ? '#34d399' : '#fbbf24'}">$${ev.avgHouseholdCost}/mo</strong></div>
        <div class="eval-stat"><span>Policy Crises</span><strong>${ev.totalCrises}</strong></div>
        <div class="eval-stat"><span>Desk Score</span><strong style="color:#22d3ee">${ev.score}</strong></div>
      `;
    }
  }

  private renderTicker(snap: SimSnapshot): void {
    this.tickerList.innerHTML = '';
    for (const ev of snap.events.slice(0, 6)) {
      const item = document.createElement('div');
      item.className = `ticker-item sev-${ev.severity}`;
      item.innerHTML = `
        <div class="ticker-head">
          <span class="ticker-yr">${ev.year}</span>
          <span class="ticker-title">${ev.title}</span>
        </div>
        <div class="ticker-detail">${ev.detail}</div>
      `;
      this.tickerList.appendChild(item);
    }
  }
}
