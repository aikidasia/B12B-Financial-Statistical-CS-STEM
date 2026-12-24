import { ParamKey, SaveData } from '../types';
import { LEVELS } from '../data/levels';
import { formatEquation, formatPi, PI } from '../math/parametric';
import { ShowResultPayload, SkyShowScene } from '../scenes/SkyShowScene';
import { SoundManager } from '../audio/soundManager';

interface ParamMeta {
  label: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
}

const PARAM_META: Record<ParamKey, ParamMeta> = {
  ax: { label: 'Amp Ax', min: 1.0, max: 4.5, step: 0.25, format: (v) => v.toFixed(2).replace(/\.?0+$/, '') },
  ay: { label: 'Amp Ay', min: 1.0, max: 3.8, step: 0.25, format: (v) => v.toFixed(2).replace(/\.?0+$/, '') },
  wx: { label: 'Freq ωx', min: 1, max: 4, step: 1, format: (v) => `${Math.round(v)}` },
  wy: { label: 'Freq ωy', min: 1, max: 4, step: 1, format: (v) => `${Math.round(v)}` },
  phix: { label: 'Phase φx', min: -PI, max: PI, step: 0.25 * PI, format: (v) => formatPi(v) },
  phiy: { label: 'Phase φy', min: -PI, max: PI, step: 0.25 * PI, format: (v) => formatPi(v) },
  cx: { label: 'Offset cx', min: -2.0, max: 2.0, step: 0.2, format: (v) => (v >= 0 ? `+${v.toFixed(1)}` : v.toFixed(1)) },
  cy: { label: 'Offset cy', min: -1.6, max: 1.6, step: 0.2, format: (v) => (v >= 0 ? `+${v.toFixed(1)}` : v.toFixed(1)) },
};

export class HudController {
  private scene: SkyShowScene;
  private sound: SoundManager;
  private save: SaveData;
  private onSaveChanged: () => void;

  private activeTab: 'A' | 'B' = 'B';

  // DOM refs
  private titleOverlay = document.getElementById('title-overlay')!;
  private startBtn = document.getElementById('start-btn') as HTMLButtonElement;
  private titleMeta = document.getElementById('title-meta')!;
  private uiOverlay = document.getElementById('ui-overlay')!;

  private prevLevelBtn = document.getElementById('prev-level-btn') as HTMLButtonElement;
  private nextLevelBtn = document.getElementById('next-level-btn') as HTMLButtonElement;
  private levelKicker = document.getElementById('level-kicker')!;
  private levelName = document.getElementById('level-name')!;

  private pillCheckpoints = document.getElementById('pill-checkpoints')!;
  private pillCrossings = document.getElementById('pill-crossings')!;
  private pillCollisions = document.getElementById('pill-collisions')!;
  private pillMultiplier = document.getElementById('pill-multiplier')!;
  private pillWind = document.getElementById('pill-wind')!;
  private scoreReadout = document.getElementById('score-readout')!;

  private deckToggleBtn = document.getElementById('deck-toggle-btn') as HTMLButtonElement;
  private equationDeck = document.getElementById('equation-deck')!;
  private resetBtn = document.getElementById('reset-btn') as HTMLButtonElement;
  private muteBtn = document.getElementById('mute-btn') as HTMLButtonElement;

  private tabA = document.getElementById('tab-drone-a') as HTMLButtonElement;
  private tabB = document.getElementById('tab-drone-b') as HTMLButtonElement;
  private tagA = document.getElementById('tag-a')!;
  private tagB = document.getElementById('tag-b')!;
  private eqAX = document.getElementById('eq-a-x')!;
  private eqAY = document.getElementById('eq-a-y')!;
  private eqBX = document.getElementById('eq-b-x')!;
  private eqBY = document.getElementById('eq-b-y')!;
  private controlsList = document.getElementById('controls-list')!;
  private hintBox = document.getElementById('hint-box')!;

  private playPauseBtn = document.getElementById('play-pause-btn') as HTMLButtonElement;
  private clockReadout = document.getElementById('clock-readout')!;
  private timeScrubber = document.getElementById('time-scrubber') as HTMLInputElement;
  private scrubberMarkers = document.getElementById('scrubber-markers')!;
  private launchBtn = document.getElementById('launch-btn') as HTMLButtonElement;

  private resultOverlay = document.getElementById('result-overlay')!;
  private resultCard = document.getElementById('result-card')!;
  private resultHeading = document.getElementById('result-heading')!;
  private resultStars = document.getElementById('result-stars')!;
  private resultBody = document.getElementById('result-body')!;
  private statCrossings = document.getElementById('stat-crossings')!;
  private statMult = document.getElementById('stat-mult')!;
  private statScore = document.getElementById('stat-score')!;
  private resultSecondaryBtn = document.getElementById('result-secondary-btn') as HTMLButtonElement;
  private resultPrimaryBtn = document.getElementById('result-primary-btn') as HTMLButtonElement;

  private lastResultWon = false;

  constructor(
    scene: SkyShowScene,
    sound: SoundManager,
    save: SaveData,
    onSaveChanged: () => void,
  ) {
    this.scene = scene;
    this.sound = sound;
    this.save = save;
    this.onSaveChanged = onSaveChanged;

    this.bindDomEvents();
    this.bindSceneEvents();
    this.syncMuteButton();
    this.syncTitleMeta();
  }

  private bindDomEvents(): void {
    const startAction = () => {
      if (this.scene.screen !== 'title') return;
      this.sound.unlockAndStartBgm();
      this.sound.playSfx('launch', { volume: 0.65 });
      this.titleOverlay.classList.add('hidden');
      this.uiOverlay.classList.remove('hidden');
      this.scene.startFromTitle();
    };

    this.startBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      startAction();
    });

    this.titleOverlay.addEventListener('click', () => {
      startAction();
    });

    this.prevLevelBtn.addEventListener('click', () => {
      this.sound.playSfx('ui_click');
      if (this.scene.levelIndex > 0) {
        this.scene.loadLevel(this.scene.levelIndex - 1, true);
      }
    });

    this.nextLevelBtn.addEventListener('click', () => {
      this.sound.playSfx('ui_click');
      const maxIdx = Math.min(LEVELS.length - 1, Math.max(this.save.unlockedLevel, this.scene.levelIndex));
      if (this.scene.levelIndex < maxIdx) {
        this.scene.loadLevel(this.scene.levelIndex + 1, true);
      }
    });

    this.resetBtn.addEventListener('click', () => {
      this.sound.playSfx('ui_click');
      this.resultOverlay.classList.add('hidden');
      this.scene.resetLevel();
    });

    this.muteBtn.addEventListener('click', () => {
      const muted = this.sound.toggleMute();
      this.save.muted = muted;
      this.syncMuteButton();
      this.onSaveChanged();
    });

    this.deckToggleBtn.addEventListener('click', () => {
      this.sound.playSfx('ui_click');
      this.equationDeck.classList.toggle('collapsed');
    });

    this.tabA.addEventListener('click', () => {
      this.sound.playSfx('ui_click');
      this.activeTab = 'A';
      this.renderControls();
    });

    this.tabB.addEventListener('click', () => {
      this.sound.playSfx('ui_click');
      this.activeTab = 'B';
      this.renderControls();
    });

    this.playPauseBtn.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sound.playSfx('ui_click');
      this.scene.togglePlayPause();
    });

    this.timeScrubber.addEventListener('input', () => {
      if (this.scene.mode === 'show') return;
      this.sound.unlockAndStartBgm();
      if (this.scene.isPlaying) {
        this.scene.isPlaying = false;
        this.syncPlaybackButton(false);
      }
      this.scene.setTime(parseFloat(this.timeScrubber.value), true);
    });

    this.launchBtn.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.resultOverlay.classList.add('hidden');
      this.scene.launchShow();
    });

    this.resultSecondaryBtn.addEventListener('click', () => {
      this.sound.playSfx('ui_click');
      this.resultOverlay.classList.add('hidden');
      this.scene.returnToTuning();
    });

    this.resultPrimaryBtn.addEventListener('click', () => {
      this.sound.playSfx('ui_click');
      this.resultOverlay.classList.add('hidden');
      if (this.lastResultWon && this.scene.levelIndex < LEVELS.length - 1) {
        this.scene.loadLevel(this.scene.levelIndex + 1, true);
      } else {
        this.scene.returnToTuning();
      }
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return;
      if (this.scene.screen === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startAction();
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        this.scene.togglePlayPause();
      } else if (e.code === 'Enter') {
        e.preventDefault();
        if (!this.resultOverlay.classList.contains('hidden')) {
          this.resultPrimaryBtn.click();
        } else {
          this.scene.launchShow();
        }
      } else if (e.code === 'ArrowRight' && this.scene.mode !== 'show') {
        e.preventDefault();
        this.scene.isPlaying = false;
        this.syncPlaybackButton(false);
        this.scene.setTime((this.scene.t + 0.12) % this.scene.level.duration, true);
      } else if (e.code === 'ArrowLeft' && this.scene.mode !== 'show') {
        e.preventDefault();
        this.scene.isPlaying = false;
        this.syncPlaybackButton(false);
        const next = this.scene.t - 0.12;
        this.scene.setTime(next < 0 ? next + this.scene.level.duration : next, true);
      } else if (e.code === 'KeyR') {
        this.scene.resetLevel();
      } else if (e.code === 'KeyM') {
        this.muteBtn.click();
      }
    });
  }

  private bindSceneEvents(): void {
    this.scene.bus.on('levelLoaded', () => {
      this.activeTab = this.scene.level.editableB.length > 0 ? 'B' : 'A';
      this.syncLevelHeader();
      this.renderControls();
      this.syncAnalysis();
      this.syncMode(this.scene.mode);
      this.syncPlaybackButton(this.scene.isPlaying);
    });

    this.scene.bus.on('analysisUpdated', () => {
      this.syncEquations();
      this.syncAnalysis();
    });

    this.scene.bus.on('timeUpdated', (t: number) => {
      this.clockReadout.textContent = `t = ${t.toFixed(2)}s`;
      this.timeScrubber.value = t.toFixed(2);
    });

    this.scene.bus.on('playbackChanged', (playing: boolean) => {
      this.syncPlaybackButton(playing);
    });

    this.scene.bus.on('modeChanged', (mode: 'scrub' | 'show' | 'result') => {
      this.syncMode(mode);
    });

    this.scene.bus.on('showFinished', (payload: ShowResultPayload) => {
      this.showResultModal(payload);
    });
  }

  public syncTitleMeta(): void {
    if (this.save.highScore > 0) {
      this.titleMeta.textContent = `Best Score: ${this.save.highScore.toLocaleString()} • Shows Unlocked: ${Math.min(LEVELS.length, this.save.unlockedLevel + 1)}/${LEVELS.length}`;
    } else {
      const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
      this.titleMeta.textContent = isCoarse
        ? '5 Sky Shows • Drag Stage or Slider to Scrub t • Tap Launch'
        : '5 Sky Shows • Scrub Clock t • Space Play/Pause • Enter Launch';
    }
  }

  private syncMuteButton(): void {
    this.muteBtn.textContent = this.sound.isMuted() ? '🔇' : '🔊';
  }

  private syncPlaybackButton(playing: boolean): void {
    this.playPauseBtn.textContent = playing ? '❚❚' : '▶';
  }

  private syncMode(mode: 'scrub' | 'show' | 'result'): void {
    if (mode === 'show') {
      this.launchBtn.textContent = 'ABORT SHOW';
      this.launchBtn.classList.add('running');
      this.timeScrubber.disabled = true;
    } else {
      this.launchBtn.textContent = 'LAUNCH SHOW';
      this.launchBtn.classList.remove('running');
      this.timeScrubber.disabled = false;
    }
  }

  private syncLevelHeader(): void {
    const lvl = this.scene.level;
    this.levelKicker.textContent = `SHOW ${lvl.id} / ${LEVELS.length}`;
    this.levelName.textContent = lvl.name;
    this.timeScrubber.max = lvl.duration.toFixed(3);
    this.hintBox.textContent = lvl.hint;

    this.prevLevelBtn.disabled = this.scene.levelIndex <= 0;
    const maxUnlocked = Math.min(LEVELS.length - 1, Math.max(this.save.unlockedLevel, this.scene.levelIndex));
    this.nextLevelBtn.disabled = this.scene.levelIndex >= maxUnlocked;

    if (lvl.windGusts.length > 0) {
      this.pillWind.classList.remove('hidden');
      this.pillWind.textContent = `≈ ${lvl.windGusts.length} Gust${lvl.windGusts.length > 1 ? 's' : ''}`;
    } else {
      this.pillWind.classList.add('hidden');
    }

    this.tagA.textContent = lvl.editableA.length > 0 ? 'TUNE' : 'LOCKED';
    this.tagA.className = lvl.editableA.length > 0 ? 'tag-editable' : 'tag-locked';
    this.tagB.textContent = lvl.editableB.length > 0 ? 'TUNE' : 'LOCKED';
    this.tagB.className = lvl.editableB.length > 0 ? 'tag-editable' : 'tag-locked';

    this.syncEquations();
  }

  private syncEquations(): void {
    const hasWind = this.scene.level.windGusts.length > 0;
    this.eqAX.textContent = formatEquation('x', this.scene.paramsA, hasWind);
    this.eqAY.textContent = formatEquation('y', this.scene.paramsA, hasWind);
    this.eqBX.textContent = formatEquation('x', this.scene.paramsB, hasWind);
    this.eqBY.textContent = formatEquation('y', this.scene.paramsB, hasWind);
  }

  private renderControls(): void {
    const lvl = this.scene.level;
    this.tabA.className = `drone-tab ${this.activeTab === 'A' ? 'active-a' : ''}`;
    this.tabB.className = `drone-tab ${this.activeTab === 'B' ? 'active-b' : ''}`;

    const keys = this.activeTab === 'A' ? lvl.editableA : lvl.editableB;
    const params = this.activeTab === 'A' ? this.scene.paramsA : this.scene.paramsB;
    this.controlsList.innerHTML = '';

    if (keys.length === 0) {
      const msg = document.createElement('div');
      msg.className = 'param-row';
      msg.style.color = '#96adc9';
      msg.style.fontSize = '12px';
      msg.textContent = 'Drone A is locked on this show. Switch to Drone B to tune its parametric flight path!';
      this.controlsList.appendChild(msg);
      return;
    }

    for (const key of keys) {
      const meta = PARAM_META[key];
      const row = document.createElement('div');
      row.className = 'param-row';

      const head = document.createElement('div');
      head.className = 'param-head';
      const nameSpan = document.createElement('span');
      nameSpan.className = 'param-name';
      nameSpan.textContent = meta.label;
      const valSpan = document.createElement('span');
      valSpan.className = 'param-val';
      valSpan.textContent = meta.format(params[key]);
      head.append(nameSpan, valSpan);

      const ctrl = document.createElement('div');
      ctrl.className = 'param-controls';

      const minusBtn = document.createElement('button');
      minusBtn.type = 'button';
      minusBtn.className = 'step-btn';
      minusBtn.textContent = '−';

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.className = `param-slider ${this.activeTab === 'A' ? 'cyan-slider' : ''}`;
      slider.min = String(meta.min);
      slider.max = String(meta.max);
      slider.step = String(meta.step);
      slider.value = String(params[key]);

      const plusBtn = document.createElement('button');
      plusBtn.type = 'button';
      plusBtn.className = 'step-btn';
      plusBtn.textContent = '+';

      const applyVal = (raw: number) => {
        const clamped = Math.max(meta.min, Math.min(meta.max, raw));
        const snapped = Math.round(clamped / meta.step) * meta.step;
        slider.value = String(snapped);
        valSpan.textContent = meta.format(snapped);
        this.scene.setParam(this.activeTab, key, snapped);
      };

      slider.addEventListener('input', () => {
        applyVal(parseFloat(slider.value));
      });
      minusBtn.addEventListener('click', () => {
        this.sound.playSfx('ui_click', { volume: 0.45 });
        applyVal(parseFloat(slider.value) - meta.step);
      });
      plusBtn.addEventListener('click', () => {
        this.sound.playSfx('ui_click', { volume: 0.45 });
        applyVal(parseFloat(slider.value) + meta.step);
      });

      ctrl.append(minusBtn, slider, plusBtn);
      row.append(head, ctrl);
      this.controlsList.appendChild(row);
    }
  }

  private syncAnalysis(): void {
    const a = this.scene.analysis;
    if (!a) return;

    this.pillCheckpoints.textContent = `★ ${a.checkpointsHitCount}/${a.checkpointsTotal}`;
    this.pillCheckpoints.className = `pill ${a.checkpointsHitCount === a.checkpointsTotal ? 'ok' : ''}`;

    this.pillCrossings.textContent = `✦ ${a.safeCrossingsCount} Safe`;
    this.pillCrossings.className = `pill ${a.safeCrossingsCount >= this.scene.level.minSafeCrossings ? 'gold' : ''}`;

    if (a.collisions.length > 0) {
      this.pillCollisions.textContent = `⚠ ${a.collisions.length} Collision${a.collisions.length > 1 ? 's' : ''}`;
      this.pillCollisions.className = 'pill danger';
    } else {
      this.pillCollisions.textContent = '✓ 0 Collisions';
      this.pillCollisions.className = 'pill ok';
    }

    this.pillMultiplier.textContent = `×${a.multiplier.toFixed(2)}`;
    this.scoreReadout.textContent = `SCORE ${this.scene.score.toLocaleString()}`;

    // Render scrubber timeline markers (wind gusts, collisions, safe crossings)
    this.scrubberMarkers.innerHTML = '';
    const dur = this.scene.level.duration;

    for (const gust of this.scene.level.windGusts) {
      const band = document.createElement('div');
      band.className = 'wind-band';
      const leftPct = (gust.startT / dur) * 100;
      const widthPct = ((gust.endT - gust.startT) / dur) * 100;
      band.style.left = `${leftPct}%`;
      band.style.width = `${widthPct}%`;
      this.scrubberMarkers.appendChild(band);
    }

    for (const cr of a.crossings) {
      if (cr.isCollision) continue;
      const mk = document.createElement('div');
      mk.className = 't-marker safe';
      mk.style.left = `${(Math.max(cr.tA, cr.tB) / dur) * 100}%`;
      this.scrubberMarkers.appendChild(mk);
    }

    for (const col of a.collisions) {
      const mk = document.createElement('div');
      mk.className = 't-marker collision';
      mk.style.left = `${(col.t / dur) * 100}%`;
      this.scrubberMarkers.appendChild(mk);
    }
  }

  private showResultModal(payload: ShowResultPayload): void {
    this.lastResultWon = payload.won;
    this.resultOverlay.classList.remove('hidden');

    if (payload.won) {
      this.resultCard.classList.remove('collision-card');
      this.resultHeading.textContent =
        this.scene.levelIndex === LEVELS.length - 1 ? 'FINALE COMPLETE!' : 'SHOW SYNCED!';
      this.resultHeading.className = 'result-heading win';
      this.resultStars.textContent = '★'.repeat(payload.stars) + '☆'.repeat(3 - payload.stars);
      this.resultBody.textContent = `Zero timestamp collisions! Every clean second of separation amplified your choreography score.`;

      // Update save progress
      const lvlId = this.scene.level.id;
      this.save.unlockedLevel = Math.max(this.save.unlockedLevel, Math.min(LEVELS.length - 1, this.scene.levelIndex + 1));
      this.save.levelBestScores[lvlId] = Math.max(this.save.levelBestScores[lvlId] ?? 0, payload.score);
      this.save.levelStars[lvlId] = Math.max(this.save.levelStars[lvlId] ?? 0, payload.stars);
      this.save.highScore = Math.max(this.save.highScore, this.scene.score, payload.score);
      this.onSaveChanged();
      this.syncLevelHeader();

      this.resultSecondaryBtn.textContent = 'REPLAY';
      this.resultPrimaryBtn.textContent =
        this.scene.levelIndex < LEVELS.length - 1 ? 'NEXT SHOW' : 'FREE PLAY';
    } else {
      this.resultCard.classList.add('collision-card');
      this.resultHeading.textContent = payload.collisionT !== undefined ? 'COLLISION DETECTED!' : 'SHOW INCOMPLETE';
      this.resultHeading.className = 'result-heading fail';
      this.resultStars.textContent = '✕';
      this.resultBody.textContent = payload.reason ?? 'Tune your parametric equations and try again.';

      this.resultSecondaryBtn.textContent = 'RESET';
      this.resultPrimaryBtn.textContent = 'RE-TUNE';
    }

    this.statCrossings.textContent = `${payload.safeCrossings}`;
    this.statMult.textContent = `×${payload.multiplier.toFixed(2)}`;
    this.statScore.textContent = payload.score.toLocaleString();
    this.scoreReadout.textContent = `SCORE ${this.scene.score.toLocaleString()}`;
  }
}
