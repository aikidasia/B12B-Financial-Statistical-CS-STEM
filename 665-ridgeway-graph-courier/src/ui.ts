import type { GamePhase, ModalStat } from './types';

export interface UiCallbacks {
  onStart: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onEulerVerdict: (possible: boolean) => void;
  onResetTour: () => void;
  onNextLevel: () => void;
  onReplayCampaign: () => void;
}

export class HudController {
  private hudLayer: HTMLElement;
  private titleOverlay: HTMLElement;
  private modalOverlay: HTMLElement;
  private modalCard: HTMLElement;
  private modalEyebrow: HTMLElement;
  private modalTitle: HTMLElement;
  private modalBody: HTMLElement;
  private modalStats: HTMLElement;
  private modalActions: HTMLElement;

  private islandNumEl: HTMLElement;
  private islandNameEl: HTMLElement;
  private phaseBadgeEl: HTMLElement;
  private batteryFillEl: HTMLElement;
  private batteryTextEl: HTMLElement;
  private metricLabelEl: HTMLElement;
  private metricValueEl: HTMLElement;
  private scoreValueEl: HTMLElement;

  private promptBoxEl: HTMLElement;
  private promptTitleEl: HTMLElement;
  private promptTextEl: HTMLElement;
  private actionBarEl: HTMLElement;

  private btnStart: HTMLButtonElement;
  private btnRestart: HTMLButtonElement;
  private btnMute: HTMLButtonElement;

  private callbacks: UiCallbacks;
  private isReady = false;

  constructor(callbacks: UiCallbacks) {
    this.callbacks = callbacks;

    this.hudLayer = this.mustEl('hud-layer');
    this.titleOverlay = this.mustEl('title-overlay');
    this.modalOverlay = this.mustEl('modal-overlay');
    this.modalCard = this.mustEl('modal-card');
    this.modalEyebrow = this.mustEl('modal-eyebrow');
    this.modalTitle = this.mustEl('modal-title');
    this.modalBody = this.mustEl('modal-body');
    this.modalStats = this.mustEl('modal-stats');
    this.modalActions = this.mustEl('modal-actions');

    this.islandNumEl = this.mustEl('hud-island-num');
    this.islandNameEl = this.mustEl('hud-island-name');
    this.phaseBadgeEl = this.mustEl('hud-phase-badge');
    this.batteryFillEl = this.mustEl('hud-battery-fill');
    this.batteryTextEl = this.mustEl('hud-battery-text');
    this.metricLabelEl = this.mustEl('hud-metric-label');
    this.metricValueEl = this.mustEl('hud-metric-value');
    this.scoreValueEl = this.mustEl('hud-score-value');

    this.promptBoxEl = this.mustEl('prompt-box');
    this.promptTitleEl = this.mustEl('prompt-title');
    this.promptTextEl = this.mustEl('prompt-text');
    this.actionBarEl = this.mustEl('action-bar');

    this.btnStart = this.mustEl('btn-start') as HTMLButtonElement;
    this.btnRestart = this.mustEl('btn-restart') as HTMLButtonElement;
    this.btnMute = this.mustEl('btn-mute') as HTMLButtonElement;

    this.btnStart.addEventListener('click', () => {
      if (!this.isReady) return;
      this.callbacks.onStart();
    });

    this.btnRestart.addEventListener('click', () => {
      this.callbacks.onRestart();
    });

    this.btnMute.addEventListener('click', () => {
      this.callbacks.onToggleMute();
    });

    window.addEventListener('keydown', this.handleKeyDown);
  }

  private mustEl(id: string): HTMLElement {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing HUD element #${id}`);
    return el;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'r' || e.key === 'R') {
      if (this.titleOverlay.classList.contains('hud-hidden')) {
        this.callbacks.onRestart();
      }
    } else if (e.key === 'm' || e.key === 'M') {
      this.callbacks.onToggleMute();
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (!this.titleOverlay.classList.contains('hud-hidden') && this.isReady) {
        e.preventDefault();
        this.callbacks.onStart();
      }
    }
  };

  setReady(): void {
    this.isReady = true;
    this.btnStart.disabled = false;
    this.btnStart.textContent = 'START DISPATCH';
  }

  setMuted(muted: boolean): void {
    this.btnMute.textContent = muted ? 'SFX OFF' : 'SFX ON';
  }

  showTitle(): void {
    this.titleOverlay.classList.remove('hud-hidden');
    this.hudLayer.classList.add('hud-hidden');
    this.modalOverlay.classList.add('hud-hidden');
  }

  showGameplay(): void {
    this.titleOverlay.classList.add('hud-hidden');
    this.hudLayer.classList.remove('hud-hidden');
    this.modalOverlay.classList.add('hud-hidden');
  }

  updateHeader(opts: {
    levelIndex: number;
    totalLevels: number;
    levelName: string;
    phase: GamePhase;
    battery: number;
    metricLabel: string;
    metricValue: string;
    score: number;
  }): void {
    this.islandNumEl.textContent = `ISLAND ${opts.levelIndex + 1}/${opts.totalLevels}`;
    this.islandNameEl.textContent = opts.levelName;

    const isEuler = opts.phase === 'euler_check' || opts.phase === 'euler_trace';
    this.phaseBadgeEl.textContent = isEuler
      ? 'PHASE 2: EULER TOUR'
      : 'PHASE 1: DIJKSTRA ROUTE';
    this.phaseBadgeEl.classList.toggle('euler', isEuler);

    const clamped = Math.max(0, Math.min(100, Math.round(opts.battery)));
    this.batteryFillEl.style.width = `${clamped}%`;
    this.batteryFillEl.classList.toggle('warn', clamped <= 45 && clamped > 20);
    this.batteryFillEl.classList.toggle('critical', clamped <= 20);
    this.batteryTextEl.textContent = `${clamped}%`;

    this.metricLabelEl.textContent = opts.metricLabel;
    this.metricValueEl.textContent = opts.metricValue;
    this.scoreValueEl.textContent = String(opts.score);
  }

  setPrompt(
    title: string,
    text: string,
    tone: 'info' | 'warn' | 'error' | 'success' = 'info'
  ): void {
    this.promptTitleEl.textContent = title;
    this.promptTextEl.textContent = text;
    this.promptBoxEl.classList.remove('warn', 'error', 'success');
    if (tone !== 'info') {
      this.promptBoxEl.classList.add(tone);
    }
  }

  setActionBar(phase: GamePhase, crossedCount = 0, totalEdges = 0): void {
    this.actionBarEl.innerHTML = '';

    if (phase === 'euler_check') {
      const btnPossible = document.createElement('button');
      btnPossible.className = 'hud-btn primary';
      btnPossible.textContent = 'EULER POSSIBLE (0 OR 2 ODD)';
      btnPossible.addEventListener('click', () => this.callbacks.onEulerVerdict(true));

      const btnImpossible = document.createElement('button');
      btnImpossible.className = 'hud-btn amber';
      btnImpossible.textContent = 'EULER IMPOSSIBLE (>2 ODD)';
      btnImpossible.addEventListener('click', () => this.callbacks.onEulerVerdict(false));

      this.actionBarEl.append(btnPossible, btnImpossible);
    } else if (phase === 'euler_trace') {
      const pill = document.createElement('div');
      pill.className = 'hud-pill';
      pill.innerHTML = `<span class="hud-label">BRIDGES</span><span class="hud-value">${crossedCount}/${totalEdges}</span>`;

      const btnReset = document.createElement('button');
      btnReset.className = 'hud-btn amber';
      btnReset.textContent = 'RESET TOUR';
      btnReset.addEventListener('click', () => this.callbacks.onResetTour());

      this.actionBarEl.append(pill, btnReset);
    }
  }

  showModal(opts: {
    eyebrow: string;
    title: string;
    body: string;
    tone: 'success' | 'danger' | 'info';
    stats?: ModalStat[];
    primaryLabel: string;
    primaryStyle?: 'primary' | 'danger' | 'amber';
    onPrimary: () => void;
    secondaryLabel?: string;
    onSecondary?: () => void;
  }): void {
    this.modalCard.classList.remove('success', 'danger');
    if (opts.tone !== 'info') this.modalCard.classList.add(opts.tone);

    this.modalEyebrow.textContent = opts.eyebrow;
    this.modalTitle.textContent = opts.title;
    this.modalBody.textContent = opts.body;

    this.modalStats.innerHTML = '';
    if (opts.stats && opts.stats.length > 0) {
      this.modalStats.style.display = 'grid';
      for (const s of opts.stats) {
        const box = document.createElement('div');
        box.className = 'stat-box';
        box.innerHTML = `<div class="k">${s.label}</div><div class="v">${s.value}</div>`;
        this.modalStats.appendChild(box);
      }
    } else {
      this.modalStats.style.display = 'none';
    }

    this.modalActions.innerHTML = '';
    const primaryBtn = document.createElement('button');
    primaryBtn.className = `hud-btn ${opts.primaryStyle ?? 'primary'}`;
    primaryBtn.textContent = opts.primaryLabel;
    primaryBtn.addEventListener('click', opts.onPrimary);
    this.modalActions.appendChild(primaryBtn);

    if (opts.secondaryLabel && opts.onSecondary) {
      const secBtn = document.createElement('button');
      secBtn.className = 'hud-btn';
      secBtn.textContent = opts.secondaryLabel;
      secBtn.addEventListener('click', opts.onSecondary);
      this.modalActions.appendChild(secBtn);
    }

    this.modalOverlay.classList.remove('hud-hidden');
  }

  hideModal(): void {
    this.modalOverlay.classList.add('hud-hidden');
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
  }
}
