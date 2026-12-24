import {
  ALGO_META,
  ALL_ALGOS,
  type AlgoId,
  type DataPattern,
  type GameStateSnapshot,
  type ManualSnapshot,
  type RaceLaneSnapshot,
  type ResultSummary,
  type SaveData,
} from '../types';
import type { ArenaScene } from '../scenes/ArenaScene';
import type { ArenaAudio } from '../audio';

export class HudController {
  private scene: ArenaScene;
  private audio: ArenaAudio;
  private save: SaveData;

  private titleOverlay: HTMLElement;
  private topHud: HTMLElement;
  private manualDock: HTMLElement;
  private raceDock: HTMLElement;
  private resultModal: HTMLElement;

  // Top HUD elements
  private hudModeBadge: HTMLElement;
  private hudScore: HTMLElement;
  private hudMult: HTMLElement;
  private hudRushFill: HTMLElement;
  private hudRushBadge: HTMLElement;
  private hudTimer: HTMLElement;
  private btnMute: HTMLButtonElement;

  // Title stats
  private titleBestScore: HTMLElement;
  private titleMasteryCount: HTMLElement;

  // Manual Dock elements
  private manualPromptHead: HTMLElement;
  private manualPromptHint: HTMLElement;
  private manualBtnPrimary: HTMLButtonElement;
  private manualBtnSecondary: HTMLButtonElement;
  private manualBtnTurbo: HTMLButtonElement;
  private manualTurboCount: HTMLElement;
  private manualCmpCount: HTMLElement;
  private manualSwpCount: HTMLElement;
  private manualProgressFill: HTMLElement;

  // Race Dock elements
  private raceCmpGraph: HTMLElement;
  private raceSwpGraph: HTMLElement;
  private raceBtnPlay: HTMLButtonElement;
  private raceSpeedLabel: HTMLElement;

  // Result Modal elements
  private resGrade: HTMLElement;
  private resHeadline: HTMLElement;
  private resInsight: HTMLElement;
  private resStats: HTMLElement;
  private resPrimaryCta: HTMLButtonElement;
  private resReplayBtn: HTMLButtonElement;

  private lastSummary: ResultSummary | null = null;
  private currentState: GameStateSnapshot | null = null;

  constructor(scene: ArenaScene, audio: ArenaAudio, save: SaveData) {
    this.scene = scene;
    this.audio = audio;
    this.save = save;

    this.titleOverlay = this.el('title-overlay');
    this.topHud = this.el('top-hud');
    this.manualDock = this.el('manual-dock');
    this.raceDock = this.el('race-dock');
    this.resultModal = this.el('result-modal');

    this.hudModeBadge = this.el('hud-mode-badge');
    this.hudScore = this.el('hud-score');
    this.hudMult = this.el('hud-mult');
    this.hudRushFill = this.el('hud-rush-fill');
    this.hudRushBadge = this.el('hud-rush-badge');
    this.hudTimer = this.el('hud-timer');
    this.btnMute = this.el('btn-mute') as HTMLButtonElement;

    this.titleBestScore = this.el('title-best-score');
    this.titleMasteryCount = this.el('title-mastery-count');

    this.manualPromptHead = this.el('manual-prompt-head');
    this.manualPromptHint = this.el('manual-prompt-hint');
    this.manualBtnPrimary = this.el('manual-btn-primary') as HTMLButtonElement;
    this.manualBtnSecondary = this.el('manual-btn-secondary') as HTMLButtonElement;
    this.manualBtnTurbo = this.el('manual-btn-turbo') as HTMLButtonElement;
    this.manualTurboCount = this.el('manual-turbo-count');
    this.manualCmpCount = this.el('manual-cmp-count');
    this.manualSwpCount = this.el('manual-swp-count');
    this.manualProgressFill = this.el('manual-progress-fill');

    this.raceCmpGraph = this.el('race-cmp-graph');
    this.raceSwpGraph = this.el('race-swp-graph');
    this.raceBtnPlay = this.el('race-btn-play') as HTMLButtonElement;
    this.raceSpeedLabel = this.el('race-speed-label');

    this.resGrade = this.el('res-grade');
    this.resHeadline = this.el('res-headline');
    this.resInsight = this.el('res-insight');
    this.resStats = this.el('res-stats');
    this.resPrimaryCta = this.el('res-primary-cta') as HTMLButtonElement;
    this.resReplayBtn = this.el('res-replay-btn') as HTMLButtonElement;

    this.bindEvents();
    this.refreshTitleMeta();
  }

  private el(id: string): HTMLElement {
    const node = document.getElementById(id);
    if (!node) throw new Error(`Missing HUD element #${id}`);
    return node;
  }

  public updateSave(save: SaveData): void {
    this.save = save;
    this.refreshTitleMeta();
  }

  private refreshTitleMeta(): void {
    this.titleBestScore.textContent = this.save.highScore.toLocaleString();
    this.titleMasteryCount.textContent = `${this.save.masteredAlgos.length} / 4`;
    document.querySelectorAll<HTMLButtonElement>('[data-manual-algo]').forEach((btn) => {
      const algo = btn.dataset.manualAlgo as AlgoId;
      btn.classList.toggle('mastered', this.save.masteredAlgos.includes(algo));
    });
  }

  private bindEvents(): void {
    // Title CTAs
    this.el('btn-start-race').addEventListener('click', () => {
      this.scene.startRaceMode(['bubble', 'merge'], 16, true);
    });
    this.el('btn-start-manual').addEventListener('click', () => {
      this.scene.startManualMode('bubble', 8);
    });
    this.el('btn-start-race-128').addEventListener('click', () => {
      this.scene.setRaceSpeed(10);
      this.scene.startRaceMode(['bubble', 'insertion', 'merge', 'quick'], 128, true);
    });

    // Top bar
    this.el('btn-home').addEventListener('click', () => {
      this.audio.playClick();
      this.resultModal.classList.add('hidden');
      this.scene.returnToTitle();
    });
    this.btnMute.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.btnMute.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
      this.btnMute.classList.toggle('muted', muted);
    });

    // Manual dock controls
    document.querySelectorAll<HTMLButtonElement>('[data-manual-algo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const algo = btn.dataset.manualAlgo as AlgoId;
        this.resultModal.classList.add('hidden');
        this.scene.startManualMode(algo, this.currentState?.manualN ?? 8);
      });
    });
    document.querySelectorAll<HTMLButtonElement>('[data-manual-n]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const n = Number(btn.dataset.manualN);
        this.resultModal.classList.add('hidden');
        this.scene.startManualMode(this.currentState?.manualAlgo ?? 'bubble', n);
      });
    });
    this.manualBtnPrimary.addEventListener('click', () => this.scene.performManualPrimary());
    this.manualBtnSecondary.addEventListener('click', () => this.scene.performManualSecondary());
    this.manualBtnTurbo.addEventListener('click', () => this.scene.performManualTurbo());
    this.el('manual-btn-reset').addEventListener('click', () => {
      this.scene.startManualMode(this.currentState?.manualAlgo ?? 'bubble', this.currentState?.manualN ?? 8);
    });
    this.el('manual-btn-to-race').addEventListener('click', () => {
      this.scene.startRaceMode(['bubble', 'merge'], 16, true);
    });

    // Race dock controls
    document.querySelectorAll<HTMLButtonElement>('[data-race-algo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const algo = btn.dataset.raceAlgo as AlgoId;
        const cur = new Set(this.currentState?.raceAlgos ?? ['bubble', 'merge']);
        if (cur.has(algo) && cur.size > 1) cur.delete(algo);
        else cur.add(algo);
        const ordered = ALL_ALGOS.filter((a) => cur.has(a));
        this.scene.setRaceAlgos(ordered);
      });
    });
    this.el('race-preset-bm').addEventListener('click', () => {
      this.scene.setRaceAlgos(['bubble', 'merge']);
    });
    this.el('race-preset-all').addEventListener('click', () => {
      this.scene.setRaceAlgos(['bubble', 'insertion', 'merge', 'quick']);
    });

    document.querySelectorAll<HTMLButtonElement>('[data-race-n]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const n = Number(btn.dataset.raceN) as 16 | 128;
        this.resultModal.classList.add('hidden');
        this.scene.setRaceN(n);
      });
    });
    document.querySelectorAll<HTMLButtonElement>('[data-race-pattern]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.racePattern as DataPattern;
        this.scene.setRacePattern(p);
      });
    });

    this.raceBtnPlay.addEventListener('click', () => this.scene.toggleRacePause());
    this.el('race-btn-step').addEventListener('click', () => this.scene.stepRaceOnce());
    this.el('race-btn-turbo').addEventListener('click', () => this.scene.triggerRaceTurbo());
    this.el('race-btn-reset').addEventListener('click', () => {
      this.scene.startRaceMode(this.currentState?.raceAlgos, this.currentState?.raceN, true);
    });
    this.el('race-btn-speed').addEventListener('click', () => {
      const speeds = [1, 2, 5, 10, 25];
      const cur = this.currentState?.raceSpeed ?? 2;
      const idx = speeds.indexOf(cur);
      const next = speeds[(idx + 1) % speeds.length];
      this.scene.setRaceSpeed(next);
    });
    this.el('race-btn-to-manual').addEventListener('click', () => {
      this.scene.startManualMode(this.currentState?.manualAlgo ?? 'bubble', 8);
    });

    // Result Modal actions
    this.resPrimaryCta.addEventListener('click', () => {
      this.resultModal.classList.add('hidden');
      if (!this.lastSummary) return;
      if (this.lastSummary.mode === 'race') {
        if (this.lastSummary.n === 16) {
          this.scene.setRaceSpeed(10);
          this.scene.startRaceMode(this.currentState?.raceAlgos ?? ['bubble', 'merge'], 128, true);
        } else {
          this.scene.startRaceMode(['bubble', 'insertion', 'merge', 'quick'], 128, true);
        }
      } else {
        const curIdx = ALL_ALGOS.indexOf(this.lastSummary.algo ?? 'bubble');
        if (curIdx >= 0 && curIdx < ALL_ALGOS.length - 1) {
          this.scene.startManualMode(ALL_ALGOS[curIdx + 1], this.currentState?.manualN ?? 8);
        } else {
          this.scene.startRaceMode(['bubble', 'merge'], 16, true);
        }
      }
    });
    this.resReplayBtn.addEventListener('click', () => {
      this.resultModal.classList.add('hidden');
      if (!this.lastSummary) return;
      if (this.lastSummary.mode === 'race') {
        this.scene.startRaceMode(this.currentState?.raceAlgos, this.currentState?.raceN, true);
      } else {
        this.scene.startManualMode(this.lastSummary.algo ?? 'bubble', this.lastSummary.n);
      }
    });
    this.el('res-menu-btn').addEventListener('click', () => {
      this.resultModal.classList.add('hidden');
      this.scene.returnToTitle();
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();
      if (key === 'm') {
        const muted = this.audio.toggleMute();
        this.btnMute.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
        this.btnMute.classList.toggle('muted', muted);
        return;
      }
      if (!this.currentState || this.currentState.screen !== 'playing') return;

      if (this.currentState.mode === 'manual') {
        if (key === 's' || key === ' ' || key === 'arrowleft' || key === 'a') {
          e.preventDefault();
          this.scene.performManualPrimary();
        } else if (key === 'k' || key === 'arrowright' || key === 'd') {
          e.preventDefault();
          this.scene.performManualSecondary();
        } else if (key === 't') {
          e.preventDefault();
          this.scene.performManualTurbo();
        }
      } else if (this.currentState.mode === 'race') {
        if (key === ' ') {
          e.preventDefault();
          this.scene.toggleRacePause();
        } else if (key === 't') {
          e.preventDefault();
          this.scene.triggerRaceTurbo();
        }
      }
    });

    // Scene event listeners
    this.scene.bus.on('stateChanged', (st) => this.onStateChanged(st));
    this.scene.bus.on('manualUpdated', (snap) => this.onManualUpdated(snap));
    this.scene.bus.on('raceUpdated', (lanes) => this.onRaceUpdated(lanes));
    this.scene.bus.on('resultReady', (summary) => this.onResultReady(summary));
  }

  private onStateChanged(st: GameStateSnapshot): void {
    this.currentState = st;

    const isTitle = st.mode === 'title';
    this.titleOverlay.classList.toggle('hidden', !isTitle);
    this.topHud.classList.toggle('hidden', isTitle);
    this.manualDock.classList.toggle('hidden', st.mode !== 'manual');
    this.raceDock.classList.toggle('hidden', st.mode !== 'race');

    if (st.screen !== 'gameover') {
      this.resultModal.classList.add('hidden');
    }

    // Top HUD values
    this.hudModeBadge.textContent =
      st.mode === 'manual'
        ? `MANUAL • ${ALGO_META[st.manualAlgo].shortName} (N=${st.manualN})`
        : `BENCHMARK RACE • N=${st.raceN}`;
    this.hudScore.textContent = st.score.toLocaleString();
    this.hudMult.textContent = `${st.multiplier.toFixed(1)}×`;
    this.hudMult.classList.toggle('overtime', st.overtime);
    this.hudRushFill.style.width = `${Math.min(100, Math.max(0, st.rushMeter))}%`;
    this.hudRushBadge.textContent = st.overtime ? 'OVERTIME CRUNCH!' : `RUSH ${st.rushMeter}%`;
    this.hudRushBadge.classList.toggle('overtime', st.overtime);
    this.hudTimer.textContent = `${st.elapsedSec.toFixed(1)}s`;

    // Sync active toggle pills
    document.querySelectorAll<HTMLButtonElement>('[data-manual-algo]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.manualAlgo === st.manualAlgo);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-manual-n]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.manualN) === st.manualN);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-race-algo]').forEach((btn) => {
      btn.classList.toggle('active', st.raceAlgos.includes(btn.dataset.raceAlgo as AlgoId));
    });
    document.querySelectorAll<HTMLButtonElement>('[data-race-n]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.raceN) === st.raceN);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-race-pattern]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.racePattern === st.racePattern);
    });

    this.raceBtnPlay.textContent = st.racePaused || !st.raceRunning ? 'RESUME' : 'PAUSE';
    this.raceSpeedLabel.textContent = st.raceSpeed >= 25 ? 'MAX' : `${st.raceSpeed}×`;
  }

  private onManualUpdated(snap: ManualSnapshot): void {
    this.manualPromptHead.textContent = snap.prompt.headline;
    this.manualPromptHint.textContent = snap.prompt.hint;

    if (snap.prompt.primaryLabel) {
      this.manualBtnPrimary.textContent = snap.prompt.primaryLabel;
      this.manualBtnPrimary.classList.remove('hidden');
    } else {
      this.manualBtnPrimary.classList.add('hidden');
    }

    if (snap.prompt.secondaryLabel) {
      this.manualBtnSecondary.textContent = snap.prompt.secondaryLabel;
      this.manualBtnSecondary.classList.remove('hidden');
    } else {
      this.manualBtnSecondary.classList.add('hidden');
    }

    this.manualTurboCount.textContent = `×${snap.turboCharges}`;
    this.manualBtnTurbo.disabled = snap.turboCharges <= 0 || snap.phase === 'complete';
    this.manualCmpCount.textContent = String(snap.comparisons);
    this.manualSwpCount.textContent = String(snap.swaps);
    this.manualProgressFill.style.width = `${Math.round(snap.progress * 100)}%`;
  }

  private onRaceUpdated(lanes: RaceLaneSnapshot[]): void {
    const maxCmp = Math.max(10, ...lanes.map((l) => l.comparisons));
    const maxSwp = Math.max(10, ...lanes.map((l) => l.swaps));

    const buildRows = (metric: 'comparisons' | 'swaps', maxVal: number): string =>
      lanes
        .map((l) => {
          const meta = ALGO_META[l.algo];
          const val = l[metric];
          const pct = Math.min(100, (val / maxVal) * 100);
          return `<div class="bar-row">
            <span class="bar-label" style="color:${meta.colorHex}">${meta.shortName}</span>
            <div class="bar-track"><div class="bar-fill" style="width:${pct.toFixed(1)}%;background:${meta.colorHex}"></div></div>
            <span class="bar-val">${val.toLocaleString()}</span>
          </div>`;
        })
        .join('');

    this.raceCmpGraph.innerHTML = buildRows('comparisons', maxCmp);
    this.raceSwpGraph.innerHTML = buildRows('swaps', maxSwp);
  }

  private onResultReady(summary: ResultSummary): void {
    this.lastSummary = summary;
    this.resGrade.textContent = summary.grade;
    this.resHeadline.textContent = summary.headline;
    this.resInsight.textContent = summary.insight;

    if (summary.mode === 'race' && summary.lanes) {
      const sorted = [...summary.lanes].sort((a, b) => a.finishOrder - b.finishOrder);
      this.resStats.innerHTML = sorted
        .map((l) => {
          const meta = ALGO_META[l.algo];
          return `<div class="res-row">
            <span style="color:${meta.colorHex};font-weight:700">#${l.finishOrder} ${meta.name} (${meta.complexity})</span>
            <span>CMP: <b>${l.comparisons.toLocaleString()}</b> • SWP: <b>${l.swaps.toLocaleString()}</b></span>
          </div>`;
        })
        .join('') +
        `<div class="res-row res-score-row"><span>SCORE: <b>${summary.score.toLocaleString()}</b></span><span>OVERTIME BONUS: <b>+${summary.overtimeBonus.toLocaleString()}</b></span></div>`;

      this.resPrimaryCta.textContent =
        summary.n === 16 ? 'SCALE UP TO N=128 →' : 'RACE ALL 4 ON N=128 →';
    } else {
      this.resStats.innerHTML = `
        <div class="res-row"><span>COMPARISONS: <b>${summary.comparisons ?? 0}</b></span><span>SWAPS: <b>${summary.swaps ?? 0}</b></span></div>
        <div class="res-row"><span>TIME: <b>${summary.elapsedSec.toFixed(1)}s</b></span><span>MISTAKES: <b>${summary.mistakes ?? 0}</b></span></div>
        <div class="res-row res-score-row"><span>SCORE: <b>${summary.score.toLocaleString()}</b></span><span>OVERTIME BONUS: <b>+${summary.overtimeBonus.toLocaleString()}</b></span></div>
      `;
      const curIdx = ALL_ALGOS.indexOf(summary.algo ?? 'bubble');
      this.resPrimaryCta.textContent =
        curIdx >= 0 && curIdx < ALL_ALGOS.length - 1
          ? `MASTER ${ALGO_META[ALL_ALGOS[curIdx + 1]].shortName} →`
          : 'BENCHMARK RACE (16 vs 128) →';
    }

    this.resultModal.classList.remove('hidden');
  }
}
