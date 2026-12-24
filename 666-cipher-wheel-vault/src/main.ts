import {
  loadState,
  registerAutoSave,
  saveState,
} from '@pillowfort/web-kit/platform';
import { VaultAudio } from './audio';
import {
  ALPHABET,
  buildCandidateSecrets,
  caesarDecrypt,
  computeLetterFrequencies,
  generateDiffieChallenge,
  generateFrequencyChallenge,
  generateWheelChallenge,
  mixPigments,
  mod,
  modPow,
  vigenereDecrypt,
} from './ciphers';
import { WorkbenchRenderer } from './renderer';
import type {
  DiffieStepState,
  FrequencyChallenge,
  GameStateSnapshot,
  ScreenState,
  StationMode,
  VaultSaveData,
  WheelChallenge,
} from './types';

const DEFAULT_SAVE: VaultSaveData = {
  schemaVersion: 1,
  highScore: 0,
  bestStreak: 0,
  totalCracked: 0,
  totalExchanges: 0,
};

class CipherWheelVaultGame {
  private canvas: HTMLCanvasElement;
  private renderer: WorkbenchRenderer;
  private audio: VaultAudio;

  // Core game state
  private screen: ScreenState = 'title';
  private station: StationMode = 'wheel';
  private paused = false;
  private time = 0;

  private score = 0;
  private highScore = 0;
  private streak = 0;
  private bestStreak = 0;
  private heat = 0;
  private crackedCount = 0;
  private exchangesCount = 0;
  private secureFeedRemaining = 0;

  // Station 1: Modular Cipher Wheel
  private wheelChallenge: WheelChallenge;
  private wheelShifts: number[] = [0];
  private activeWheelIndex = 0;
  private wheelDisplayAngle = 0; // smoothed radians

  // Station 2: Frequency Analysis Board
  private freqChallenge: FrequencyChallenge;
  private freqShift = 0;
  private freqDisplayShift = 0;

  // Station 3: Diffie-Hellman Paint Lab
  private diffie: DiffieStepState;

  // Pointer drag state for canvas wheel / histogram
  private draggingMode: 'none' | 'wheel' | 'histogram' = 'none';
  private dragStartAngle = 0;
  private dragStartShift = 0;
  private dragStartX = 0;

  // Gamepad polling state
  private lastGamepadActionTime = 0;

  // Timing
  private rafId = 0;
  private lastFrameTs = 0;

  // DOM references
  private titleOverlay: HTMLElement;
  private hudLayer: HTMLElement;
  private gameoverOverlay: HTMLElement;
  private topBar: HTMLElement;
  private consolePanel: HTMLElement;
  private feedbackToast: HTMLElement;

  constructor() {
    const canvas = document.getElementById('vault-canvas') as HTMLCanvasElement | null;
    if (!canvas) throw new Error('Missing #vault-canvas');
    this.canvas = canvas;
    this.renderer = new WorkbenchRenderer(canvas);
    this.audio = new VaultAudio();

    this.titleOverlay = document.getElementById('title-overlay')!;
    this.hudLayer = document.getElementById('hud-layer')!;
    this.gameoverOverlay = document.getElementById('gameover-overlay')!;
    this.topBar = document.getElementById('top-bar')!;
    this.consolePanel = document.getElementById('console-panel')!;
    this.feedbackToast = document.getElementById('feedback-toast')!;

    this.wheelChallenge = generateWheelChallenge(0);
    this.wheelShifts = this.wheelChallenge.keyShifts.map(() => 0);
    this.freqChallenge = generateFrequencyChallenge();
    this.diffie = generateDiffieChallenge();

    this.bindEvents();
    this.handleResize();
    this.syncAllUi();
    this.registerWindowHandle();
    this.hydrateSave();

    // Update touch hint copy for coarse pointers
    if (window.matchMedia?.('(pointer: coarse)').matches) {
      const hint = document.getElementById('wheel-input-hint');
      if (hint) hint.textContent = 'Drag wheel or tap ±';
    }

    this.audio.init().catch(() => {});
    this.lastFrameTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private async hydrateSave(): Promise<void> {
    try {
      const saved = await loadState<VaultSaveData>('vault_records', DEFAULT_SAVE);
      if (saved && typeof saved === 'object') {
        this.highScore = Number.isFinite(saved.highScore) ? saved.highScore : 0;
        this.bestStreak = Number.isFinite(saved.bestStreak) ? saved.bestStreak : 0;
      }
      registerAutoSave(
        () => ({
          vault_records: {
            schemaVersion: 1,
            highScore: Math.max(this.highScore, this.score),
            bestStreak: Math.max(this.bestStreak, this.streak),
            totalCracked: this.crackedCount,
            totalExchanges: this.exchangesCount,
          },
        }),
        { intervalMs: 12000, key: 'vault_records' },
      );
    } catch {
      // ignore storage errors in restricted contexts
    }
  }

  private persistRecords(): void {
    this.highScore = Math.max(this.highScore, this.score);
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    saveState<VaultSaveData>('vault_records', {
      schemaVersion: 1,
      highScore: this.highScore,
      bestStreak: this.bestStreak,
      totalCracked: this.crackedCount,
      totalExchanges: this.exchangesCount,
    }).catch(() => {});
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.handleResize());

    // Start CTA & tapping anywhere on title overlay
    const startAction = (e: Event) => {
      e.stopPropagation();
      this.startGame();
    };
    document.getElementById('start-btn')?.addEventListener('click', startAction);
    this.titleOverlay.addEventListener('click', startAction);

    // Restart CTA
    document.getElementById('btn-restart')?.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playUi();
      this.resetRun();
    });

    // Mute toggle
    document.getElementById('mute-btn')?.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      const muted = this.audio.toggleMute();
      const btn = document.getElementById('mute-btn');
      if (btn) btn.textContent = muted ? 'MUTED' : 'SFX ON';
    });

    // Station tabs
    document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const st = btn.dataset.station as StationMode | undefined;
        if (st) {
          this.audio.unlockAndStartBgm();
          this.audio.playUi();
          this.setStation(st);
        }
      });
    });

    // Station 1 wheel shift buttons
    document.getElementById('btn-shift-m5')?.addEventListener('click', () => this.stepCurrentShift(-5));
    document.getElementById('btn-shift-m1')?.addEventListener('click', () => this.stepCurrentShift(-1));
    document.getElementById('btn-shift-p1')?.addEventListener('click', () => this.stepCurrentShift(1));
    document.getElementById('btn-shift-p5')?.addEventListener('click', () => this.stepCurrentShift(5));
    document.getElementById('btn-wheel-lock')?.addEventListener('click', () => this.submitWheel());
    document.getElementById('btn-wheel-shuffle')?.addEventListener('click', () => this.shuffleCurrentPuzzle());

    // Station 2 frequency shift buttons
    document.getElementById('btn-freq-m5')?.addEventListener('click', () => this.stepCurrentShift(-5));
    document.getElementById('btn-freq-m1')?.addEventListener('click', () => this.stepCurrentShift(-1));
    document.getElementById('btn-freq-p1')?.addEventListener('click', () => this.stepCurrentShift(1));
    document.getElementById('btn-freq-p5')?.addEventListener('click', () => this.stepCurrentShift(5));
    document.getElementById('btn-freq-lock')?.addEventListener('click', () => this.submitFrequency());
    document.getElementById('btn-freq-shuffle')?.addEventListener('click', () => this.shuffleCurrentPuzzle());

    // Station 3 Diffie-Hellman buttons
    document.getElementById('btn-diffie-action')?.addEventListener('click', () => this.handleDiffiePrimaryAction());
    document.getElementById('btn-diffie-shuffle')?.addEventListener('click', () => this.shuffleCurrentPuzzle());

    // Canvas pointer drag (spin brass wheel or slide histogram)
    this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    window.addEventListener('pointermove', (e) => this.onPointerMove(e));
    window.addEventListener('pointerup', () => this.onPointerUp());
    window.addEventListener('pointercancel', () => this.onPointerUp());

    // Mouse wheel over canvas rotates shift
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.screen !== 'playing') return;
        if (this.station === 'wheel' || this.station === 'frequency') {
          e.preventDefault();
          this.stepCurrentShift(e.deltaY > 0 ? 1 : -1);
        }
      },
      { passive: false },
    );

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => this.onKeyDown(e));

    // Handle context loss gracefully
    this.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  }

  public startGame(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playSnap();
    this.screen = 'playing';
    this.titleOverlay.classList.add('hidden');
    this.gameoverOverlay.classList.add('hidden');
    this.hudLayer.classList.remove('hidden');
    this.handleResize();
    this.renderer.triggerGoldenFlash();
    this.setToast('Spin the brass dial to match (C − k) mod 26 and crack the intercept.', 'info');
    this.syncAllUi();
  }

  private resetRun(): void {
    this.screen = 'playing';
    this.score = 0;
    this.streak = 0;
    this.heat = 0;
    this.crackedCount = 0;
    this.exchangesCount = 0;
    this.secureFeedRemaining = 0;
    this.wheelChallenge = generateWheelChallenge(0);
    this.wheelShifts = this.wheelChallenge.keyShifts.map(() => 0);
    this.activeWheelIndex = 0;
    this.freqChallenge = generateFrequencyChallenge();
    this.freqShift = 0;
    this.diffie = generateDiffieChallenge();
    this.gameoverOverlay.classList.add('hidden');
    this.hudLayer.classList.remove('hidden');
    this.handleResize();
    this.setToast('Vault rebooted. Fresh line established.', 'info');
    this.syncAllUi();
  }

  public setStation(next: StationMode): void {
    this.station = next;
    document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.station === next);
    });
    document.getElementById('section-wheel')?.classList.toggle('active', next === 'wheel');
    document.getElementById('section-frequency')?.classList.toggle('active', next === 'frequency');
    document.getElementById('section-diffie')?.classList.toggle('active', next === 'diffie');
    if (next === 'wheel') {
      this.setToast('Spin the brass dial to compute (C − k) mod 26 and crack the intercept.', 'info');
    } else if (next === 'frequency') {
      this.setToast('Slide the histogram or spin the wheel to line up tallest bars with E, T, A, O.', 'info');
    } else {
      this.setToast('Mix a private pigment with the public base to establish a 2× Secure Feed.', 'info');
    }
    this.handleResize();
    this.syncAllUi();
  }

  private handleResize(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.renderer.resize(vw, vh);

    if (this.screen === 'title') {
      // On title screen, center wheel nicely on the left half
      this.renderer.setSafeArea(20, 24, Math.max(260, vw * 0.54), vh - 24);
      return;
    }

    const topRect = this.topBar.getBoundingClientRect();
    const consoleRect = this.consolePanel.getBoundingClientRect();
    const safeTop = Math.max(66, topRect.bottom + 8);
    const safeRight = consoleRect.width > 0 ? Math.max(220, consoleRect.left - 12) : vw - 20;
    this.renderer.setSafeArea(14, safeTop, safeRight, vh - 14);
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.screen !== 'playing') return;
    this.audio.unlockAndStartBgm();

    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Check histogram drag in Station 2
    if (this.station === 'frequency') {
      const h = this.renderer.histGeom;
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        this.draggingMode = 'histogram';
        this.dragStartX = x;
        this.dragStartShift = this.freqShift;
        this.canvas.classList.add('dragging');
        return;
      }
    }

    // Check brass wheel drag in Station 1 or 2
    if (this.station === 'wheel' || this.station === 'frequency') {
      const w = this.renderer.wheelGeom;
      const dist = Math.hypot(x - w.cx, y - w.cy);
      if (dist <= w.outerR * 1.15) {
        this.draggingMode = 'wheel';
        this.dragStartAngle = Math.atan2(y - w.cy, x - w.cx);
        this.dragStartShift =
          this.station === 'wheel'
            ? this.wheelShifts[this.activeWheelIndex]
            : this.freqShift;
        this.canvas.classList.add('dragging');
      }
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (this.draggingMode === 'none') return;
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (this.draggingMode === 'wheel') {
      const w = this.renderer.wheelGeom;
      const curAngle = Math.atan2(y - w.cy, x - w.cx);
      let delta = curAngle - this.dragStartAngle;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      // Inner wheel rotates counter-clockwise as shift increases
      const notchDelta = Math.round((-delta / (Math.PI * 2)) * 26);
      this.setCurrentShift(mod(this.dragStartShift + notchDelta, 26));
    } else if (this.draggingMode === 'histogram') {
      const dx = x - this.dragStartX;
      const colW = Math.max(12, this.renderer.histGeom.w / 26);
      const notchDelta = Math.round(-dx / colW);
      this.setCurrentShift(mod(this.dragStartShift + notchDelta, 26));
    }
  }

  private onPointerUp(): void {
    this.draggingMode = 'none';
    this.canvas.classList.remove('dragging');
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.screen === 'title') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }
    if (this.screen === 'gameover') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.resetRun();
      }
      return;
    }

    if (e.key === '1') {
      this.audio.playUi();
      this.setStation('wheel');
    } else if (e.key === '2') {
      this.audio.playUi();
      this.setStation('frequency');
    } else if (e.key === '3') {
      this.audio.playUi();
      this.setStation('diffie');
    } else if (e.key === 'm' || e.key === 'M') {
      const muted = this.audio.toggleMute();
      const btn = document.getElementById('mute-btn');
      if (btn) btn.textContent = muted ? 'MUTED' : 'SFX ON';
    } else if (e.key === 'r' || e.key === 'R') {
      this.shuffleCurrentPuzzle();
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      this.stepCurrentShift(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      this.stepCurrentShift(-1);
    } else if (
      (e.key === 'Tab' || e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
      this.station === 'wheel' &&
      this.wheelShifts.length > 1
    ) {
      e.preventDefault();
      this.activeWheelIndex = mod(this.activeWheelIndex + 1, this.wheelShifts.length);
      this.audio.playUi();
      this.syncWheelUi();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (this.station === 'wheel') this.submitWheel();
      else if (this.station === 'frequency') this.submitFrequency();
      else if (this.station === 'diffie') this.handleDiffiePrimaryAction();
    }
  }

  private setCurrentShift(val: number): void {
    const clean = mod(val, 26);
    if (this.station === 'wheel') {
      if (this.wheelShifts[this.activeWheelIndex] !== clean) {
        this.wheelShifts[this.activeWheelIndex] = clean;
        this.audio.playClick();
        this.syncWheelUi();
      }
    } else if (this.station === 'frequency') {
      if (this.freqShift !== clean) {
        this.freqShift = clean;
        this.audio.playClick();
        this.syncFrequencyUi();
      }
    }
  }

  private stepCurrentShift(delta: number): void {
    this.audio.unlockAndStartBgm();
    if (this.station === 'wheel') {
      this.setCurrentShift(this.wheelShifts[this.activeWheelIndex] + delta);
    } else if (this.station === 'frequency') {
      this.setCurrentShift(this.freqShift + delta);
    }
  }

  private submitWheel(): void {
    this.audio.unlockAndStartBgm();
    const isCorrect = this.wheelChallenge.keyShifts.every(
      (k, idx) => mod(this.wheelShifts[idx], 26) === mod(k, 26),
    );

    if (isCorrect) {
      this.onDecryptSuccess(
        this.wheelChallenge.cipherType === 'vigenere' ? 240 : 150,
        `DECRYPTED! Key "${this.wheelChallenge.keyWord}" snapped into place.`,
      );
      this.wheelChallenge = generateWheelChallenge(this.crackedCount, this.wheelChallenge.id);
      this.wheelShifts = this.wheelChallenge.keyShifts.map(() => 0);
      this.activeWheelIndex = 0;
      this.syncAllUi();
    } else {
      this.onWrongGuess('Incorrect modular alignment — Eavesdropper Heat spiked!');
    }
  }

  private submitFrequency(): void {
    this.audio.unlockAndStartBgm();
    if (mod(this.freqShift, 26) === mod(this.freqChallenge.shift, 26)) {
      this.onDecryptSuccess(
        200,
        `FREQUENCY LOCKED! Shift +${this.freqChallenge.shift} aligned with English E/T/A/O.`,
      );
      this.freqChallenge = generateFrequencyChallenge(this.freqChallenge.id);
      this.freqShift = 0;
      this.syncAllUi();
    } else {
      this.onWrongGuess('Spikes misaligned — line up the tallest cyan bars with E, T, A, O!');
    }
  }

  private handleDiffiePrimaryAction(): void {
    this.audio.unlockAndStartBgm();
    const d = this.diffie;
    if (d.stage === 'pick_secret') {
      if (d.selectedOptionIndex === null) {
        this.setToast('Pick one of the four private secret pigments first!', 'error');
        this.audio.playError();
        return;
      }
      const opt = d.options[d.selectedOptionIndex];
      d.playerSecretA = opt.secret;
      d.publicA = modPow(d.g, opt.secret, d.p);
      d.publicMixAHex = mixPigments([d.baseHex, opt.hex]);
      const trueShared = modPow(d.publicB, opt.secret, d.p);
      d.sharedSecret = trueShared;
      d.sharedHex = mixPigments([d.baseHex, opt.hex, d.partnerHex]);
      d.candidateSecrets = buildCandidateSecrets(trueShared, d.p, d.publicA, d.publicB);
      d.stage = 'verify_shared';
      d.flowProgress = 0.08;
      this.audio.playMix();
      this.setToast(
        `Public mix A=${d.publicA} sent! Now compute s = ${d.publicB}^${opt.secret} mod ${d.p}.`,
        'info',
      );
      this.syncDiffieUi();
    } else if (d.stage === 'locked') {
      this.diffie = generateDiffieChallenge();
      this.audio.playUi();
      this.setToast('Fresh public prime channel opened.', 'info');
      this.syncDiffieUi();
    }
  }

  private selectDiffieCandidate(val: number): void {
    const d = this.diffie;
    if (d.stage !== 'verify_shared' || d.sharedSecret === null) return;
    this.audio.unlockAndStartBgm();

    if (val === d.sharedSecret) {
      d.stage = 'locked';
      d.flowProgress = 1;
      this.exchangesCount++;
      this.secureFeedRemaining += 3;
      this.heat = 0;
      const bonus = 300 + this.streak * 35;
      this.score += bonus;
      this.streak++;
      this.persistRecords();
      this.audio.playSnap();
      this.renderer.triggerGoldenFlash();
      this.setToast(
        `SHARED SECRET s=${val} VERIFIED! +${bonus} pts & 2× SECURE FEED UNLOCKED!`,
        'success',
      );
      this.syncAllUi();
    } else {
      this.onWrongGuess(`s=${val} does not match B^a mod p! Eavesdropper Heat +18%.`, 18);
    }
  }

  private onDecryptSuccess(basePts: number, message: string): void {
    this.crackedCount++;
    this.streak++;
    const mult = this.secureFeedRemaining > 0 ? 2 : 1;
    if (this.secureFeedRemaining > 0) this.secureFeedRemaining--;
    const heatBonus = Math.round((100 - this.heat) * 0.5);
    const earned = (basePts + this.streak * 25 + heatBonus) * mult;
    this.score += earned;
    this.heat = Math.max(0, this.heat - 24);
    this.persistRecords();
    this.audio.playSnap();
    this.renderer.triggerGoldenFlash(this.renderer.wheelGeom.cx, this.renderer.wheelGeom.cy);
    this.setToast(`${message} (+${earned} pts${mult > 1 ? ' · 2× FEED' : ''})`, 'success');
  }

  private onWrongGuess(message: string, heatDelta = 22): void {
    this.heat = Math.min(100, this.heat + heatDelta);
    this.audio.playError();
    this.renderer.triggerErrorFlash();
    this.setToast(message, 'error');
    this.syncHudMetrics();
    if (this.heat >= 100) this.triggerGameOver();
  }

  private shuffleCurrentPuzzle(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playShuffle();
    // Quick puzzle shuffle clears eavesdropper heat and preserves streak!
    this.heat = 0;
    this.renderer.triggerShuffleBurst();

    if (this.station === 'wheel') {
      this.wheelChallenge = generateWheelChallenge(this.crackedCount, this.wheelChallenge.id);
      this.wheelShifts = this.wheelChallenge.keyShifts.map(() => 0);
      this.activeWheelIndex = 0;
    } else if (this.station === 'frequency') {
      this.freqChallenge = generateFrequencyChallenge(this.freqChallenge.id);
      this.freqShift = 0;
    } else {
      this.diffie = generateDiffieChallenge();
    }

    this.setToast('Puzzle shuffled — Eavesdropper Heat cleared & Streak saved!', 'info');
    this.syncAllUi();
  }

  private triggerGameOver(): void {
    this.screen = 'gameover';
    this.persistRecords();
    this.gameoverOverlay.classList.remove('hidden');
    document.getElementById('go-score')!.textContent = String(this.score);
    document.getElementById('go-high')!.textContent = String(this.highScore);
    document.getElementById('go-cracked')!.textContent = String(this.crackedCount);
    document.getElementById('go-streak')!.textContent = String(this.bestStreak);
  }

  private setToast(msg: string, tone: 'info' | 'success' | 'error'): void {
    this.feedbackToast.textContent = msg;
    this.feedbackToast.className = `feedback-toast ${tone === 'info' ? '' : tone}`;
  }

  private syncAllUi(): void {
    this.syncHudMetrics();
    this.syncWheelUi();
    this.syncFrequencyUi();
    this.syncDiffieUi();
  }

  private syncHudMetrics(): void {
    document.getElementById('hud-score')!.textContent = String(this.score);
    document.getElementById('hud-streak')!.textContent = String(this.streak);
    const heatRounded = Math.round(this.heat);
    document.getElementById('hud-heat-pct')!.textContent = `${heatRounded}%`;
    (document.getElementById('hud-heat-fill') as HTMLElement).style.width = `${heatRounded}%`;

    const badge = document.getElementById('secure-badge')!;
    badge.classList.toggle('active', this.secureFeedRemaining > 0);
    document.getElementById('secure-count')!.textContent = String(this.secureFeedRemaining);
  }

  private syncWheelUi(): void {
    const ch = this.wheelChallenge;
    document.getElementById('wheel-tag')!.textContent = ch.tag;
    document.getElementById('wheel-ciphertext')!.textContent = ch.ciphertext;

    const decoded =
      ch.cipherType === 'vigenere'
        ? vigenereDecrypt(ch.ciphertext, this.wheelShifts)
        : caesarDecrypt(ch.ciphertext, this.wheelShifts[0]);
    document.getElementById('wheel-plaintext')!.textContent = decoded;

    // Live modular arithmetic formula
    const activeShift = this.wheelShifts[this.activeWheelIndex] ?? 0;
    const sampleCipherCh = ch.ciphertext.replace(/[^A-Z]/g, '')[this.activeWheelIndex] ?? 'E';
    const cIdx = ALPHABET.indexOf(sampleCipherCh);
    const pIdx = mod(cIdx - activeShift, 26);
    const formulaEl = document.getElementById('wheel-formula')!;
    if (ch.cipherType === 'vigenere') {
      const keyPreview = this.wheelShifts.map((s) => ALPHABET[s]).join('');
      formulaEl.innerHTML = `VIGENÈRE KEY: <strong>${keyPreview}</strong> · Slot ${this.activeWheelIndex + 1}: <strong>(C − ${activeShift}) mod 26</strong> · ${sampleCipherCh}(${cIdx}) → ${ALPHABET[pIdx]}(${pIdx})`;
    } else {
      formulaEl.innerHTML = `DECRYPT: <strong>(C − ${activeShift}) mod 26</strong> · ${sampleCipherCh}(${cIdx}) − ${activeShift} ≡ <strong>${ALPHABET[pIdx]}(${pIdx})</strong>`;
    }

    // Vigenère multi-wheel slot buttons
    const slotsEl = document.getElementById('vigenere-slots')!;
    if (ch.cipherType === 'vigenere') {
      slotsEl.classList.add('visible');
      slotsEl.innerHTML = '';
      this.wheelShifts.forEach((s, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `key-slot-btn ${idx === this.activeWheelIndex ? 'active' : ''}`;
        btn.textContent = `DIAL ${idx + 1}: ${ALPHABET[s]} (+${s})`;
        btn.addEventListener('click', () => {
          this.activeWheelIndex = idx;
          this.audio.playUi();
          this.syncWheelUi();
        });
        slotsEl.appendChild(btn);
      });
    } else {
      slotsEl.classList.remove('visible');
      slotsEl.innerHTML = '';
    }
  }

  private syncFrequencyUi(): void {
    const ch = this.freqChallenge;
    document.getElementById('freq-tag')!.textContent = ch.tag;
    const decoded = caesarDecrypt(ch.ciphertext, this.freqShift);
    document.getElementById('freq-plaintext')!.textContent = decoded;

    // Find current tallest letter in decoded text
    const freqs = computeLetterFrequencies(decoded);
    let maxIdx = 0;
    for (let i = 1; i < 26; i++) {
      if (freqs[i] > freqs[maxIdx]) maxIdx = i;
    }
    document.getElementById('freq-formula')!.innerHTML =
      `SHIFT k = <strong>+${this.freqShift}</strong> · (C − ${this.freqShift}) mod 26 · Tallest Bar: <strong>${ALPHABET[maxIdx]} (${freqs[maxIdx].toFixed(1)}%)</strong>`;
  }

  private syncDiffieUi(): void {
    const d = this.diffie;
    const formulaEl = document.getElementById('diffie-formula')!;
    const pickWrap = document.getElementById('diffie-step-pick')!;
    const verifyWrap = document.getElementById('diffie-step-verify')!;
    const actionBtn = document.getElementById('btn-diffie-action') as HTMLButtonElement;

    if (d.stage === 'pick_secret') {
      pickWrap.style.display = 'block';
      verifyWrap.style.display = 'none';
      actionBtn.style.display = 'block';
      actionBtn.textContent = 'MIX & SEND PUBLIC KEY';
      const sel =
        d.selectedOptionIndex !== null ? d.options[d.selectedOptionIndex] : null;
      formulaEl.innerHTML = sel
        ? `PUBLIC: <strong>p=${d.p}, g=${d.g}</strong> · Secret <strong>a=${sel.secret}</strong> → A = ${d.g}^${sel.secret} mod ${d.p} = <strong>${modPow(d.g, sel.secret, d.p)}</strong>`
        : `PUBLIC: <strong>p=${d.p}, g=${d.g}</strong> · Select your private secret pigment <strong>a</strong>.`;

      const grid = document.getElementById('diffie-pigments')!;
      grid.innerHTML = '';
      d.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `pigment-btn ${d.selectedOptionIndex === idx ? 'selected' : ''}`;
        btn.innerHTML = `<span class="swatch-dot" style="background:${opt.hex}"></span><span>${opt.name} (a=${opt.secret})</span>`;
        btn.addEventListener('click', () => {
          this.audio.unlockAndStartBgm();
          this.audio.playClick();
          d.selectedOptionIndex = idx;
          this.syncDiffieUi();
        });
        grid.appendChild(btn);
      });
    } else if (d.stage === 'verify_shared') {
      pickWrap.style.display = 'none';
      verifyWrap.style.display = 'block';
      actionBtn.style.display = 'none';
      formulaEl.innerHTML = `PUBLIC CHANNEL: <strong>A=${d.publicA}</strong>, <strong>B=${d.publicB}</strong> (p=${d.p}).<br/>Mix B with your secret a=${d.playerSecretA}: <strong>s = ${d.publicB}^${d.playerSecretA} mod ${d.p}</strong>`;
      document.getElementById('diffie-verify-label')!.textContent =
        `Step 2 · Lock Shared Secret s = ${d.publicB}^${d.playerSecretA} mod ${d.p}`;

      const candGrid = document.getElementById('diffie-candidates')!;
      candGrid.innerHTML = '';
      d.candidateSecrets.forEach((cand) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'candidate-btn';
        btn.textContent = `s = ${cand}`;
        btn.addEventListener('click', () => this.selectDiffieCandidate(cand));
        candGrid.appendChild(btn);
      });
    } else {
      pickWrap.style.display = 'none';
      verifyWrap.style.display = 'none';
      actionBtn.style.display = 'block';
      actionBtn.textContent = 'START NEW KEY EXCHANGE';
      formulaEl.innerHTML = `<strong>SHARED SECRET s = ${d.sharedSecret} LOCKED!</strong><br/>Both labs share the same mixed paint without revealing a or b. 2× Secure Feed active!`;
    }
  }

  private pollGamepad(nowSec: number): void {
    if (this.screen !== 'playing' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const gp = pads?.[0];
    if (!gp) return;
    if (nowSec - this.lastGamepadActionTime < 0.16) return;

    const axisX = gp.axes[0] ?? 0;
    const dpadLeft = gp.buttons[14]?.pressed;
    const dpadRight = gp.buttons[15]?.pressed;
    const btnA = gp.buttons[0]?.pressed;
    const btnY = gp.buttons[3]?.pressed;

    if (dpadRight || axisX > 0.55) {
      this.lastGamepadActionTime = nowSec;
      this.stepCurrentShift(1);
    } else if (dpadLeft || axisX < -0.55) {
      this.lastGamepadActionTime = nowSec;
      this.stepCurrentShift(-1);
    } else if (btnA) {
      this.lastGamepadActionTime = nowSec;
      if (this.station === 'wheel') this.submitWheel();
      else if (this.station === 'frequency') this.submitFrequency();
      else this.handleDiffiePrimaryAction();
    } else if (btnY) {
      this.lastGamepadActionTime = nowSec;
      this.shuffleCurrentPuzzle();
    }
  }

  public stepSim(dt: number): void {
    const clampedDt = Math.min(0.1, Math.max(0, dt));
    this.time += clampedDt;
    this.renderer.updateVfx(clampedDt);

    if (this.screen === 'title') {
      // Gentle ambient wheel rotation on the live title workbench
      this.wheelDisplayAngle += clampedDt * 0.14;
      return;
    }

    if (this.screen !== 'playing' || this.paused) return;

    // Smooth spring interpolation for Station 1 brass wheel angle
    const targetShift = this.wheelShifts[this.activeWheelIndex] ?? 0;
    const targetRad = (-targetShift * Math.PI * 2) / 26;
    let diff = targetRad - this.wheelDisplayAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.wheelDisplayAngle += diff * Math.min(1, clampedDt * 14);

    // Smooth shift interpolation for Station 2 wheel
    let fDiff = this.freqShift - this.freqDisplayShift;
    if (fDiff > 13) fDiff -= 26;
    if (fDiff < -13) fDiff += 26;
    this.freqDisplayShift += fDiff * Math.min(1, clampedDt * 14);

    // Animate Diffie-Hellman liquid conduits
    if (this.diffie.stage === 'verify_shared' && this.diffie.flowProgress < 1) {
      this.diffie.flowProgress = Math.min(1, this.diffie.flowProgress + clampedDt * 0.85);
    }

    // Gradual Eavesdropper Heat rise while channel is open
    const heatRate = 1.05 + Math.min(1.6, this.streak * 0.14);
    this.heat = Math.min(100, this.heat + heatRate * clampedDt);
    this.syncHudMetrics();
    if (this.heat >= 100) {
      this.triggerGameOver();
    }
  }

  private renderFrame(): void {
    const activeShift = this.wheelShifts[this.activeWheelIndex] ?? 0;
    const freqDecoded = caesarDecrypt(this.freqChallenge.ciphertext, this.freqShift);
    this.renderer.render({
      station: this.station,
      time: this.time,
      heat: this.heat,
      secureFeedRemaining: this.secureFeedRemaining,
      targetShift: activeShift,
      displayAngleRad: this.wheelDisplayAngle,
      cipherType: this.wheelChallenge.cipherType,
      keyLength: this.wheelChallenge.keyShifts.length,
      activeWheelIndex: this.activeWheelIndex,
      samplePlainIdx: 0,
      freqShift: this.freqShift,
      freqDisplayShift: this.freqDisplayShift,
      freqDecryptedText: freqDecoded,
      diffie: this.diffie,
      isTitle: this.screen === 'title',
    });
  }

  private loop = (ts: number): void => {
    const dt = (ts - this.lastFrameTs) / 1000;
    this.lastFrameTs = ts;
    this.pollGamepad(this.time);
    this.stepSim(dt);
    this.renderFrame();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private getSnapshot(): GameStateSnapshot {
    return {
      screen: this.screen,
      station: this.station,
      score: this.score,
      highScore: this.highScore,
      streak: this.streak,
      bestStreak: this.bestStreak,
      heat: Math.round(this.heat * 10) / 10,
      crackedCount: this.crackedCount,
      exchangesCount: this.exchangesCount,
      secureFeedRemaining: this.secureFeedRemaining,
      wheelShifts: [...this.wheelShifts],
      activeWheelIndex: this.activeWheelIndex,
      freqShift: this.freqShift,
      diffieStage: this.diffie.stage,
      lives: this.screen === 'gameover' ? 0 : 1,
      player: {
        station: this.station,
        streak: this.streak,
        heat: Math.round(this.heat * 10) / 10,
      },
    };
  }

  private registerWindowHandle(): void {
    const self = this;
    window.game = {
      get state(): GameStateSnapshot {
        return self.getSnapshot();
      },
      sim(seconds: number): void {
        const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          self.stepSim(dt);
        }
        self.renderFrame();
      },
      pause(): void {
        self.paused = true;
      },
      resume(): void {
        self.paused = false;
      },
      setStation(st: StationMode): void {
        self.setStation(st);
        self.renderFrame();
      },
      startGame(): void {
        self.startGame();
        self.renderFrame();
      },
    };
  }
}

async function bootstrap(): Promise<void> {
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }
  new CipherWheelVaultGame();
}

bootstrap();
