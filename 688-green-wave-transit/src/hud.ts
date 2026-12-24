import type { TrafficSimulation } from './simulation';
import type { AudioController } from './audio';
import { SECTORS } from './levels';
import type { JunctionMode, SimSnapshot } from './types';

export class HudController {
  private sim: TrafficSimulation;
  private audio: AudioController;

  // Top HUD
  private hudTop = document.getElementById('hud-top')!;
  private hudBottom = document.getElementById('hud-bottom')!;
  private alertBanner = document.getElementById('alert-banner')!;
  private elSectorTag = document.getElementById('hud-sector-tag')!;
  private elSectorName = document.getElementById('hud-sector-name')!;
  private elPph = document.getElementById('hud-pph')!;
  private elPphTarget = document.getElementById('hud-pph-target')!;
  private elPlm = document.getElementById('hud-plm')!;
  private elBusShare = document.getElementById('hud-bus-share')!;
  private elRating = document.getElementById('hud-rating')!;
  private elRatingTarget = document.getElementById('hud-rating-target')!;
  private elProgPct = document.getElementById('hud-progress-pct')!;
  private elProgFill = document.getElementById('hud-progress-fill') as HTMLElement;

  // Top controls
  private btnSpeed = document.getElementById('btn-speed') as HTMLButtonElement;
  private btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private btnReset = document.getElementById('btn-reset') as HTMLButtonElement;

  // Quick Dock
  private dockJunctions = document.getElementById('dock-junctions')!;
  private dockSegments = document.getElementById('dock-segments')!;

  // Inspector
  private elInspTitle = document.getElementById('insp-title')!;
  private elInspStatus = document.getElementById('insp-status')!;
  private elInspQueue = document.getElementById('insp-queue')!;
  private elInspPlm = document.getElementById('insp-plm')!;
  private elInspBudget = document.getElementById('insp-budget')!;
  private elInspModeLabel = document.getElementById('insp-mode-label')!;
  private btnModeSignal = document.getElementById('btn-mode-signal') as HTMLButtonElement;
  private btnModeRdb1 = document.getElementById('btn-mode-rdb1') as HTMLButtonElement;
  private btnModeRdb2 = document.getElementById('btn-mode-rdb2') as HTMLButtonElement;
  private elSignalControls = document.getElementById('signal-controls')!;
  private elRoundaboutInfo = document.getElementById('roundabout-info')!;
  private elValOffset = document.getElementById('val-offset')!;
  private elValSplit = document.getElementById('val-split')!;
  private elHintWave = document.getElementById('hint-wave')!;
  private sliderOffset = document.getElementById('slider-offset') as HTMLInputElement;
  private sliderSplit = document.getElementById('slider-split') as HTMLInputElement;
  private btnOffsetDec = document.getElementById('btn-offset-dec') as HTMLButtonElement;
  private btnOffsetInc = document.getElementById('btn-offset-inc') as HTMLButtonElement;
  private btnSplitDec = document.getElementById('btn-split-dec') as HTMLButtonElement;
  private btnSplitInc = document.getElementById('btn-split-inc') as HTMLButtonElement;

  // Modals
  private titleModal = document.getElementById('title-modal')!;
  private btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private clearModal = document.getElementById('clear-modal')!;
  private elClearKicker = document.getElementById('clear-kicker')!;
  private elClearTitle = document.getElementById('clear-title')!;
  private elClearDesc = document.getElementById('clear-desc')!;
  private elClearPph = document.getElementById('clear-pph')!;
  private elClearPlm = document.getElementById('clear-plm')!;
  private elClearRating = document.getElementById('clear-rating')!;
  private btnNextSector = document.getElementById('btn-next-sector') as HTMLButtonElement;
  private gameoverModal = document.getElementById('gameover-modal')!;
  private elGoPph = document.getElementById('go-pph')!;
  private elGoBottleneck = document.getElementById('go-bottleneck')!;
  private btnRetry = document.getElementById('btn-retry') as HTMLButtonElement;

  constructor(sim: TrafficSimulation, audio: AudioController) {
    this.sim = sim;
    this.audio = audio;
    this.bindEvents();
    this.rebuildDock();
    this.render(this.sim.getSnapshot());
  }

  public markSceneReady(): void {
    this.btnStart.disabled = false;
    this.btnStart.textContent = 'LAUNCH CORRIDOR';
  }

  private bindEvents(): void {
    // Title CTA
    const launch = () => {
      if (this.btnStart.disabled) return;
      this.audio.unlockAndStartBgm();
      this.audio.playUpgrade();
      this.sim.startGame();
      this.render(this.sim.getSnapshot());
    };
    this.btnStart.addEventListener('click', launch);

    // Top controls
    this.btnSpeed.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.sim.speedMult = this.sim.speedMult === 1 ? 2 : 1;
      this.btnSpeed.textContent = `${this.sim.speedMult}×`;
      this.btnSpeed.classList.toggle('active', this.sim.speedMult > 1);
    });

    this.btnPause.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.sim.paused = !this.sim.paused;
      this.btnPause.textContent = this.sim.paused ? 'PLAY' : 'PAUSE';
      this.btnPause.classList.toggle('active', this.sim.paused);
    });

    this.btnMute.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      const muted = this.audio.toggleMute();
      this.btnMute.textContent = muted ? 'MUTED' : 'SFX ON';
      this.btnMute.classList.toggle('active', muted);
    });

    this.btnReset.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.sim.loadSector(this.sim.sectorIndex, 'playing');
    });

    // Mode buttons
    const setMode = (mode: JunctionMode) => {
      this.audio.unlockAndStartBgm();
      const ok = this.sim.setJunctionMode(this.sim.selectedJunctionId, mode);
      if (ok) this.audio.playUpgrade();
      else this.audio.playClick();
      this.render(this.sim.getSnapshot());
    };
    this.btnModeSignal.addEventListener('click', () => setMode('signal'));
    this.btnModeRdb1.addEventListener('click', () => setMode('roundabout_std'));
    this.btnModeRdb2.addEventListener('click', () => setMode('roundabout_turbo'));

    // Offset slider & steppers
    const applyOffset = (val: number) => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.sim.setJunctionOffset(this.sim.selectedJunctionId, val);
      this.renderInspector();
    };
    this.sliderOffset.addEventListener('input', () => applyOffset(Number(this.sliderOffset.value)));
    this.btnOffsetDec.addEventListener('click', () => {
      const j = this.sim.getJunction(this.sim.selectedJunctionId);
      if (j) applyOffset(j.offset - 1);
    });
    this.btnOffsetInc.addEventListener('click', () => {
      const j = this.sim.getJunction(this.sim.selectedJunctionId);
      if (j) applyOffset(j.offset + 1);
    });

    // Split slider & steppers
    const applySplit = (pct: number) => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.sim.setJunctionSplit(this.sim.selectedJunctionId, pct / 100);
      this.renderInspector();
    };
    this.sliderSplit.addEventListener('input', () => applySplit(Number(this.sliderSplit.value)));
    this.btnSplitDec.addEventListener('click', () => {
      const j = this.sim.getJunction(this.sim.selectedJunctionId);
      if (j) applySplit(Math.round(j.ewSplit * 100) - 5);
    });
    this.btnSplitInc.addEventListener('click', () => {
      const j = this.sim.getJunction(this.sim.selectedJunctionId);
      if (j) applySplit(Math.round(j.ewSplit * 100) + 5);
    });

    // Next Sector / Retry
    this.btnNextSector.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playUpgrade();
      const next = (this.sim.sectorIndex + 1) % SECTORS.length;
      this.sim.loadSector(next, 'playing');
    });

    this.btnRetry.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.sim.loadSector(this.sim.sectorIndex, 'playing');
    });

    // Simulation events
    this.sim.events.on('sectorLoaded', (snap: SimSnapshot) => {
      this.rebuildDock();
      this.render(snap);
    });
    this.sim.events.on('stateChanged', (snap: SimSnapshot) => this.render(snap));
    this.sim.events.on('configChanged', (snap: SimSnapshot) => {
      this.updateDockStates();
      this.render(snap);
    });
    this.sim.events.on('selectionChanged', () => {
      this.updateDockStates();
      this.renderInspector();
    });
    this.sim.events.on('tick', (snap: SimSnapshot) => this.render(snap));

    this.sim.events.on('phaseTick', () => this.audio.playPhaseTick());
    this.sim.events.on('busCleared', () => this.audio.playBusChime());
    this.sim.events.on('gridlock', () => this.audio.playGridlock());
    this.sim.events.on('sectorClear', (snap: SimSnapshot) => {
      this.audio.playClear();
      this.render(snap);
    });
    this.sim.events.on('gameover', (snap: SimSnapshot) => {
      this.audio.playGridlock();
      this.render(snap);
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (this.sim.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        launch();
        return;
      }
      if (this.sim.screen !== 'playing') return;

      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < this.sim.junctions.length) {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.sim.selectJunction(this.sim.junctions[idx].id);
        return;
      }

      const j = this.sim.getJunction(this.sim.selectedJunctionId);
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (j && j.mode === 'signal') applyOffset(j.offset - 1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (j && j.mode === 'signal') applyOffset(j.offset + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (j && j.mode === 'signal') applySplit(Math.round(j.ewSplit * 100) + 5);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        if (j && j.mode === 'signal') applySplit(Math.round(j.ewSplit * 100) - 5);
      } else if (e.key === ' ') {
        e.preventDefault();
        this.btnPause.click();
      } else if (e.key === 'm' || e.key === 'M') {
        this.btnMute.click();
      }
    });
  }

  private rebuildDock(): void {
    this.dockJunctions.innerHTML = '<span class="dock-title">Junctions</span>';
    for (const j of this.sim.junctions) {
      const btn = document.createElement('button');
      btn.className = 'chip-btn';
      btn.dataset.jid = j.id;
      btn.innerHTML = `<span class="status-dot"></span><span>${j.id}</span>`;
      btn.addEventListener('click', () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.sim.selectJunction(j.id);
      });
      this.dockJunctions.appendChild(btn);
    }

    this.dockSegments.innerHTML = '<span class="dock-title">Bus Lanes</span>';
    for (const seg of this.sim.segments) {
      const btn = document.createElement('button');
      btn.className = 'chip-btn';
      btn.dataset.segid = seg.id;
      btn.textContent = seg.label;
      btn.addEventListener('click', () => {
        this.audio.unlockAndStartBgm();
        const ok = this.sim.toggleBusLane(seg.id);
        if (ok) this.audio.playUpgrade();
        else this.audio.playClick();
      });
      this.dockSegments.appendChild(btn);
    }

    this.updateDockStates();
  }

  private updateDockStates(): void {
    const jBtns = this.dockJunctions.querySelectorAll<HTMLButtonElement>('[data-jid]');
    jBtns.forEach((btn) => {
      const j = this.sim.getJunction(btn.dataset.jid!);
      if (!j) return;
      btn.classList.toggle('selected', j.id === this.sim.selectedJunctionId);
      const dot = btn.querySelector('.status-dot');
      if (dot) {
        dot.classList.toggle('danger', j.gridlocked);
        dot.classList.toggle('warn', !j.gridlocked && (j.isBottleneck || j.queueCount >= 4));
      }
    });

    const sBtns = this.dockSegments.querySelectorAll<HTMLButtonElement>('[data-segid]');
    sBtns.forEach((btn) => {
      const seg = this.sim.segments.find((s) => s.id === btn.dataset.segid);
      if (!seg) return;
      btn.classList.toggle('brt-on', seg.busLane);
      btn.textContent = seg.busLane ? `${seg.label} ON` : seg.label;
    });
  }

  private render(snap: SimSnapshot): void {
    const isPlaying = snap.screen === 'playing';
    this.titleModal.classList.toggle('hidden', snap.screen !== 'title');
    this.clearModal.classList.toggle('hidden', snap.screen !== 'clear');
    this.gameoverModal.classList.toggle('hidden', snap.screen !== 'gameover');

    this.hudTop.classList.toggle('hidden', snap.screen === 'title');
    this.hudBottom.classList.toggle('hidden', !isPlaying);
    this.alertBanner.classList.toggle('hidden', !isPlaying || snap.gridlockCount === 0);

    // Top telemetry
    this.elSectorTag.textContent = this.sim.sector.code;
    this.elSectorName.textContent = snap.sectorName;
    this.elPph.textContent = snap.pph.toLocaleString();
    this.elPph.className = `metric-val ${snap.pph >= snap.targetPph ? 'good' : snap.pph >= snap.targetPph * 0.78 ? 'warn' : ''}`;
    this.elPphTarget.textContent = `Goal ${snap.targetPph.toLocaleString()}`;

    this.elPlm.textContent = snap.paxPerLaneMin.toFixed(1);
    this.elBusShare.textContent = `Bus ${snap.busPaxShare}%`;

    this.elRating.textContent = `${snap.rating}%`;
    this.elRating.className = `metric-val ${snap.rating >= snap.targetRating ? 'good' : snap.rating >= 45 ? 'warn' : 'danger'}`;
    this.elRatingTarget.textContent = `Min ${snap.targetRating}%`;

    this.elProgPct.textContent = `${snap.stabilizeProgress}%`;
    this.elProgFill.style.width = `${snap.stabilizeProgress}%`;

    if (snap.screen === 'clear') {
      const isFinal = snap.sectorIndex >= snap.sectorCount - 1;
      this.elClearKicker.textContent = isFinal ? 'ALL SECTORS MASTERED' : 'SECTOR OPTIMIZED';
      this.elClearTitle.textContent = isFinal ? 'CITY TRANSIT MASTERED' : `${snap.sectorName.toUpperCase()} CLEARED`;
      this.elClearDesc.textContent = isFinal
        ? 'You eliminated rush-hour gridlock across every downtown corridor and maximized commuter throughput.'
        : 'Bottlenecks cleared and commuter throughput stabilized! Unlock the next four-way junction layout.';
      this.elClearPph.textContent = snap.peakPph.toLocaleString();
      this.elClearPlm.textContent = snap.paxPerLaneMin.toFixed(1);
      this.elClearRating.textContent = `${snap.rating}%`;
      this.btnNextSector.textContent = isFinal ? 'REPLAY FROM SECTOR 1' : 'UNLOCK NEXT SECTOR';
    } else if (snap.screen === 'gameover') {
      this.elGoPph.textContent = snap.peakPph.toLocaleString();
      this.elGoBottleneck.textContent = snap.bottleneckJunctionId ?? 'ALL';
    }

    this.updateDockStates();
    this.renderInspector();
  }

  private renderInspector(): void {
    const j = this.sim.getJunction(this.sim.selectedJunctionId);
    if (!j) return;

    this.elInspTitle.textContent = j.label;
    if (j.gridlocked) {
      this.elInspStatus.textContent = 'GRIDLOCK';
      this.elInspStatus.className = 'status-badge danger';
    } else if (j.isBottleneck) {
      this.elInspStatus.textContent = 'BOTTLENECK';
      this.elInspStatus.className = 'status-badge warn';
    } else {
      this.elInspStatus.textContent = 'FLOWING';
      this.elInspStatus.className = 'status-badge';
    }

    this.elInspQueue.textContent = `${j.queueCount} / ${this.sim.sector.gridlockThreshold}`;
    this.elInspPlm.textContent = j.paxPerLaneMin.toFixed(1);
    const remBrt = this.sim.sector.maxBusLanes - this.sim.getUsedBusLanes();
    const remRdb = this.sim.sector.maxRoundabouts - this.sim.getUsedRoundabouts();
    this.elInspBudget.textContent = `${remBrt} BRT · ${remRdb} RDB`;

    const isSignal = j.mode === 'signal';
    this.elInspModeLabel.textContent =
      j.mode === 'signal' ? 'Signalized' : j.mode === 'roundabout_std' ? '1-Lane RDB' : '2-Lane Turbo';

    const canAddRdb = !isSignal || remRdb > 0;
    this.btnModeSignal.classList.toggle('active', j.mode === 'signal');
    this.btnModeRdb1.classList.toggle('active', j.mode === 'roundabout_std');
    this.btnModeRdb2.classList.toggle('active', j.mode === 'roundabout_turbo');
    this.btnModeRdb1.disabled = !canAddRdb;
    this.btnModeRdb2.disabled = !canAddRdb;

    this.elSignalControls.classList.toggle('hidden', !isSignal);
    this.elRoundaboutInfo.classList.toggle('hidden', isSignal);

    if (isSignal) {
      this.sliderOffset.max = String(this.sim.sector.cycleDuration - 1);
      this.sliderOffset.value = String(j.offset);
      this.elValOffset.textContent = `${j.offset}s / ${this.sim.sector.cycleDuration}s`;

      const ewPct = Math.round(j.ewSplit * 100);
      this.sliderSplit.value = String(ewPct);
      this.elValSplit.textContent = `${ewPct}% E-W / ${100 - ewPct}% N-S`;
      this.elHintWave.textContent = j.idealWaveNote;
    }
  }
}
