import { loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';
import { StudioAudio } from './audio';
import { CHALLENGES } from './challenges';
import {
  IDENTITY,
  clampEntry,
  cloneMat2,
  detMat2,
  fmtNum,
  lerpMat2,
  mat2Distance,
  matricesCommute,
  mulMat2,
  presetMatrix,
  roundClean,
} from './math';
import { BenchRenderer } from './renderer';
import type {
  ActiveSlot,
  ComposeOrder,
  EditMode,
  GameMode,
  GameScreen,
  Mat2,
  Particle,
  SaveData,
} from './types';

const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  completedIds: [],
  score: 0,
  currentChallengeIdx: 0,
};

const SAVE_KEY = 'matrix_shader_bench_save_v1';

class MatrixShaderBenchApp {
  private renderer: BenchRenderer;
  private audio = new StudioAudio();
  private canvas: HTMLCanvasElement;

  private screen: GameScreen = 'title';
  private mode: GameMode = 'challenges';
  private editMode: EditMode = 'single';
  private composeOrder: ComposeOrder = 'AB';
  private activeSlot: ActiveSlot = 'A';

  private matM: Mat2 = cloneMat2(IDENTITY);
  private matA: Mat2 = { a: 2, b: 0, c: 0, d: 0.5 };
  private matB: Mat2 = { a: 0, b: -1, c: 1, d: 0 };
  private displayM: Mat2 = cloneMat2(IDENTITY);

  private challengeIdx = 0;
  private completedIds = new Set<number>();
  private score = 0;
  private currentCompiled = false;
  private matchAccuracy = 0;

  private warpEnabled = true;
  private morphAnimT = -1; // >= 0 when playing I -> activeM morph preview
  private compileFlash = 0;
  private time = 0;
  private paused = false;
  private particles: Particle[] = [];

  // Pointer drag state
  private dragTarget: 'i' | 'j' | 'pan' | null = null;
  private hoverTarget: 'i' | 'j' | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastTickVal = Number.NaN;

  // DOM elements
  private elTitleOverlay = document.getElementById('title-overlay') as HTMLDivElement;
  private elModeChallenges = document.getElementById('mode-challenges') as HTMLButtonElement;
  private elModeSandbox = document.getElementById('mode-sandbox') as HTMLButtonElement;
  private elHudLvl = document.getElementById('hud-lvl') as HTMLSpanElement;
  private elHudScore = document.getElementById('hud-score') as HTMLSpanElement;
  private elBtnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private elBtnReset = document.getElementById('btn-reset') as HTMLButtonElement;
  private elBtnMorph = document.getElementById('btn-morph') as HTMLButtonElement;
  private elBtnWarp = document.getElementById('btn-warp') as HTMLButtonElement;
  private elBtnRecenter = document.getElementById('btn-recenter') as HTMLButtonElement;
  private elCompileBanner = document.getElementById('compile-banner') as HTMLDivElement;
  private elCompileText = document.getElementById('compile-text') as HTMLSpanElement;
  private elBtnNextChallenge = document.getElementById('btn-next-challenge') as HTMLButtonElement;
  private elLegTarget = document.getElementById('leg-target') as HTMLSpanElement;

  private elChallengePanel = document.getElementById('challenge-panel') as HTMLDivElement;
  private elChBadge = document.getElementById('ch-badge') as HTMLSpanElement;
  private elChTitle = document.getElementById('ch-title') as HTMLDivElement;
  private elChDesc = document.getElementById('ch-desc') as HTMLDivElement;
  private elChHint = document.getElementById('ch-hint') as HTMLDivElement;
  private elMatchFill = document.getElementById('match-fill') as HTMLDivElement;
  private elMatchPct = document.getElementById('match-pct') as HTMLDivElement;

  private elEditSingle = document.getElementById('edit-single') as HTMLButtonElement;
  private elEditCompose = document.getElementById('edit-compose') as HTMLButtonElement;
  private elComposeControls = document.getElementById('compose-controls') as HTMLDivElement;
  private elTabA = document.getElementById('tab-mat-a') as HTMLButtonElement;
  private elTabB = document.getElementById('tab-mat-b') as HTMLButtonElement;
  private elOrderLabel = document.getElementById('order-label') as HTMLElement;
  private elProductEq = document.getElementById('product-eq') as HTMLSpanElement;
  private elCommuteBadge = document.getElementById('commute-badge') as HTMLSpanElement;

  private elInA = document.getElementById('in-a') as HTMLInputElement;
  private elInB = document.getElementById('in-b') as HTMLInputElement;
  private elInC = document.getElementById('in-c') as HTMLInputElement;
  private elInD = document.getElementById('in-d') as HTMLInputElement;
  private elColILabel = document.getElementById('col-i-label') as HTMLSpanElement;
  private elColJLabel = document.getElementById('col-j-label') as HTMLSpanElement;

  private elDetVal = document.getElementById('det-val') as HTMLSpanElement;
  private elDetEq = document.getElementById('det-eq') as HTMLSpanElement;
  private elDetArea = document.getElementById('det-area') as HTMLSpanElement;
  private elDetStatus = document.getElementById('det-status') as HTMLDivElement;
  private elDetExplain = document.getElementById('det-explain') as HTMLDivElement;

  private lastRafTime = 0;

  constructor() {
    this.canvas = document.getElementById('bench-canvas') as HTMLCanvasElement;
    this.renderer = new BenchRenderer(this.canvas);
    this.loadSprite();
    this.bindUI();
    this.bindPointer();
    this.bindKeyboard();
    this.exposeWindowHandle();

    window.addEventListener('resize', () => {
      this.renderer.resize();
      this.renderer.resetView();
    });

    this.renderer.resize();
    this.renderer.resetView();
    this.loadChallenge(0, false);
    this.syncUI();
    void this.hydrateSave();

    // Start loop immediately so live canvas renders behind title overlay
    this.lastRafTime = performance.now();
    requestAnimationFrame(this.loop);
  }

  private loadSprite(): void {
    const img = new Image();
    img.src = 'assets/sprites/mascot_4x1.png';
    img.onload = () => {
      this.renderer.setSpriteSheet(img);
    };
  }

  private async hydrateSave(): Promise<void> {
    try {
      const saved = await loadState<SaveData>(SAVE_KEY, DEFAULT_SAVE);
      if (saved && typeof saved === 'object') {
        if (Array.isArray(saved.completedIds)) {
          this.completedIds = new Set(saved.completedIds.filter((n) => Number.isFinite(n)));
        }
        if (Number.isFinite(saved.score)) {
          this.score = saved.score;
        }
        if (
          Number.isFinite(saved.currentChallengeIdx) &&
          saved.currentChallengeIdx >= 0 &&
          saved.currentChallengeIdx < CHALLENGES.length
        ) {
          this.loadChallenge(saved.currentChallengeIdx, false);
        }
        this.syncUI();
      }
      registerAutoSave(
        () => ({
          [SAVE_KEY]: this.buildSaveSnapshot(),
        }),
        { intervalMs: 12000 }
      );
    } catch {
      // Ignore storage errors in isolated previews
    }
  }

  private buildSaveSnapshot(): SaveData {
    return {
      schemaVersion: 1,
      completedIds: Array.from(this.completedIds),
      score: this.score,
      currentChallengeIdx: this.challengeIdx,
    };
  }

  private persistSave(): void {
    void saveState(SAVE_KEY, this.buildSaveSnapshot()).catch(() => {});
  }

  private getEffectiveMatrix(): Mat2 {
    if (this.editMode === 'single') {
      return this.matM;
    }
    return this.composeOrder === 'AB'
      ? mulMat2(this.matA, this.matB)
      : mulMat2(this.matB, this.matA);
  }

  private getEditedMatrix(): Mat2 {
    if (this.editMode === 'single') return this.matM;
    return this.activeSlot === 'A' ? this.matA : this.matB;
  }

  private setEditedMatrix(next: Mat2): void {
    const clean: Mat2 = {
      a: roundClean(clampEntry(next.a)),
      b: roundClean(clampEntry(next.b)),
      c: roundClean(clampEntry(next.c)),
      d: roundClean(clampEntry(next.d)),
    };
    if (this.editMode === 'single') {
      this.matM = clean;
    } else if (this.activeSlot === 'A') {
      this.matA = clean;
    } else {
      this.matB = clean;
    }
    this.morphAnimT = -1;
    this.checkChallengeMatch();
    this.syncUI();
  }

  public startBench(): void {
    if (this.screen === 'playing') return;
    this.screen = 'playing';
    document.getElementById('app')?.classList.remove('on-title');
    this.elTitleOverlay.classList.add('hidden');
    this.audio.unlockAndStartBgm();
    this.audio.playPresetSnap();
    this.displayM = cloneMat2(this.getEffectiveMatrix());
    this.syncUI();
  }

  private loadChallenge(idx: number, animate = true): void {
    const safeIdx = ((idx % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length;
    this.challengeIdx = safeIdx;
    const ch = CHALLENGES[safeIdx];
    this.editMode = ch.editMode;
    this.currentCompiled = false;
    this.elChHint.classList.add('hidden-el');
    this.elCompileBanner.classList.remove('visible');

    if (ch.editMode === 'compose') {
      this.matA = cloneMat2(ch.initialA ?? { a: 2, b: 0, c: 0, d: 0.5 });
      this.matB = cloneMat2(ch.initialB ?? { a: 0, b: -1, c: 1, d: 0 });
      this.composeOrder = ch.initialOrder ?? 'BA';
      this.activeSlot = 'A';
    } else {
      this.matM = cloneMat2(ch.initialM ?? IDENTITY);
    }
    if (!animate) {
      this.displayM = cloneMat2(this.getEffectiveMatrix());
    }
    this.checkChallengeMatch();
    this.syncUI();
  }

  private checkChallengeMatch(): void {
    if (this.mode !== 'challenges') {
      this.matchAccuracy = 0;
      return;
    }
    const ch = CHALLENGES[this.challengeIdx];
    const eff = this.getEffectiveMatrix();
    const dist = mat2Distance(eff, ch.target);
    const acc = Math.max(0, Math.min(100, Math.round((1 - dist / 2.2) * 100)));
    this.matchAccuracy = dist <= ch.tolerance ? 100 : acc;

    if (this.screen === 'playing' && !this.currentCompiled && dist <= ch.tolerance) {
      this.currentCompiled = true;
      const isNew = !this.completedIds.has(ch.id);
      if (isNew) {
        this.completedIds.add(ch.id);
        this.score += ch.points;
        this.persistSave();
      }
      this.compileFlash = 1.0;
      this.spawnCompileBurst();
      this.audio.playCompileSuccess();
      navigator.vibrate?.(20);
      this.elCompileText.textContent = isNew
        ? `COMPILED! +${ch.points} PTS`
        : 'SHADER COMPILED!';
      this.elBtnNextChallenge.textContent =
        this.challengeIdx < CHALLENGES.length - 1 ? 'NEXT LVL →' : 'ALL CLEAR ↺';
      this.elCompileBanner.classList.add('visible');
    }
  }

  private spawnCompileBurst(): void {
    const eff = this.getEffectiveMatrix();
    const center = this.renderer.mathToScreen((eff.a + eff.b) * 0.5, (eff.c + eff.d) * 0.5);
    const colors = ['#10b981', '#22d3ee', '#f59e0b', '#f43f9b', '#a7f3d0'];
    for (let i = 0; i < 42; i++) {
      const ang = (Math.PI * 2 * i) / 42 + (Math.random() - 0.5) * 0.35;
      const speed = 75 + Math.random() * 210;
      this.particles.push({
        x: center.sx,
        y: center.sy,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        life: 0.65 + Math.random() * 0.45,
        maxLife: 1.1,
        size: 4 + Math.random() * 5,
        color: colors[i % colors.length],
      });
    }
  }

  public swapOrder(): void {
    this.composeOrder = this.composeOrder === 'AB' ? 'BA' : 'AB';
    this.morphAnimT = -1;
    this.audio.playOrderSwap();
    this.checkChallengeMatch();
    this.syncUI();
  }

  private bindUI(): void {
    const btnStart = document.getElementById('btn-start') as HTMLButtonElement;
    btnStart.addEventListener('click', () => this.startBench());

    this.elModeChallenges.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.mode = 'challenges';
      this.loadChallenge(this.challengeIdx, true);
    });

    this.elModeSandbox.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.mode = 'sandbox';
      this.elCompileBanner.classList.remove('visible');
      this.syncUI();
    });

    this.elBtnMute.addEventListener('click', () => {
      this.audio.toggleMute();
      this.syncUI();
    });

    this.elBtnReset.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playPresetSnap();
      this.setEditedMatrix(IDENTITY);
    });

    this.elBtnMorph.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playOrderSwap();
      this.morphAnimT = 0;
    });

    this.elBtnWarp.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.warpEnabled = !this.warpEnabled;
      this.syncUI();
    });

    this.elBtnRecenter.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.renderer.resetView();
    });

    // Challenge controls
    (document.getElementById('ch-prev') as HTMLButtonElement).addEventListener('click', () => {
      this.audio.playClick();
      this.loadChallenge(this.challengeIdx - 1, true);
    });

    (document.getElementById('ch-next') as HTMLButtonElement).addEventListener('click', () => {
      this.audio.playClick();
      this.loadChallenge(this.challengeIdx + 1, true);
    });

    (document.getElementById('ch-hint-btn') as HTMLButtonElement).addEventListener('click', () => {
      this.audio.playClick();
      this.elChHint.classList.toggle('hidden-el');
    });

    this.elBtnNextChallenge.addEventListener('click', () => {
      this.audio.playClick();
      this.loadChallenge(this.challengeIdx + 1, true);
    });

    // Edit mode toggle (M vs A·B)
    this.elEditSingle.addEventListener('click', () => {
      this.audio.playClick();
      this.editMode = 'single';
      this.checkChallengeMatch();
      this.syncUI();
    });

    this.elEditCompose.addEventListener('click', () => {
      this.audio.playClick();
      this.editMode = 'compose';
      this.checkChallengeMatch();
      this.syncUI();
    });

    this.elTabA.addEventListener('click', () => {
      this.audio.playClick();
      this.activeSlot = 'A';
      this.syncUI();
    });

    this.elTabB.addEventListener('click', () => {
      this.audio.playClick();
      this.activeSlot = 'B';
      this.syncUI();
    });

    (document.getElementById('btn-swap-order') as HTMLButtonElement).addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.swapOrder();
    });

    // Matrix entry inputs
    const entries: Array<[keyof Mat2, HTMLInputElement]> = [
      ['a', this.elInA],
      ['b', this.elInB],
      ['c', this.elInC],
      ['d', this.elInD],
    ];
    for (const [key, input] of entries) {
      input.addEventListener('input', () => {
        const val = parseFloat(input.value);
        if (!Number.isFinite(val)) return;
        const cur = cloneMat2(this.getEditedMatrix());
        cur[key] = val;
        this.audio.playEditTick(val);
        this.setEditedMatrix(cur);
      });
    }

    // +/- steppers
    document.querySelectorAll<HTMLButtonElement>('.step-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlockAndStartBgm();
        const key = btn.dataset.entry as keyof Mat2;
        const delta = parseFloat(btn.dataset.delta || '0.5');
        const cur = cloneMat2(this.getEditedMatrix());
        cur[key] = roundClean(clampEntry(cur[key] + delta));
        this.audio.playEditTick(cur[key]);
        this.setEditedMatrix(cur);
      });
    });

    // Presets
    document.querySelectorAll<HTMLButtonElement>('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlockAndStartBgm();
        const preset = btn.dataset.preset || 'identity';
        this.audio.playPresetSnap();
        this.setEditedMatrix(presetMatrix(preset));
      });
    });
  }

  private bindPointer(): void {
    const getPos = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      return { sx: e.clientX - rect.left, sy: e.clientY - rect.top };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.screen !== 'playing') return;
      this.audio.unlockAndStartBgm();
      const { sx, sy } = getPos(e);
      const eff = this.getEffectiveMatrix();
      const hit = this.renderer.hitTestBasisHandle(sx, sy, eff);

      if (hit && this.editMode === 'single') {
        this.dragTarget = hit;
      } else {
        this.dragTarget = 'pan';
      }
      this.lastPointerX = sx;
      this.lastPointerY = sy;
      this.canvas.classList.add('dragging');
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const { sx, sy } = getPos(e);
      if (!this.dragTarget) {
        if (this.editMode === 'single') {
          this.hoverTarget = this.renderer.hitTestBasisHandle(sx, sy, this.getEffectiveMatrix());
          this.canvas.style.cursor = this.hoverTarget ? 'pointer' : 'grab';
        } else {
          this.hoverTarget = null;
          this.canvas.style.cursor = 'grab';
        }
        return;
      }

      if (this.dragTarget === 'pan') {
        this.renderer.panX += sx - this.lastPointerX;
        this.renderer.panY += sy - this.lastPointerY;
        this.lastPointerX = sx;
        this.lastPointerY = sy;
        return;
      }

      // Direct basis vector dragging in single mode
      const mathPt = this.renderer.screenToMath(sx, sy);
      const snap = e.shiftKey ? 0.1 : 0.5;
      const nx = roundClean(clampEntry(Math.round(mathPt.x / snap) * snap));
      const ny = roundClean(clampEntry(Math.round(mathPt.y / snap) * snap));
      const cur = cloneMat2(this.matM);
      if (this.dragTarget === 'i') {
        if (cur.a !== nx || cur.c !== ny) {
          cur.a = nx;
          cur.c = ny;
          if (this.lastTickVal !== nx + ny) {
            this.lastTickVal = nx + ny;
            this.audio.playEditTick(nx + ny);
          }
          this.setEditedMatrix(cur);
        }
      } else if (this.dragTarget === 'j') {
        if (cur.b !== nx || cur.d !== ny) {
          cur.b = nx;
          cur.d = ny;
          if (this.lastTickVal !== nx + ny) {
            this.lastTickVal = nx + ny;
            this.audio.playEditTick(nx + ny);
          }
          this.setEditedMatrix(cur);
        }
      }
    });

    const endDrag = () => {
      this.dragTarget = null;
      this.canvas.classList.remove('dragging');
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.91;
        this.renderer.scale = Math.max(38, Math.min(200, this.renderer.scale * factor));
      },
      { passive: false }
    );
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (this.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.startBench();
        return;
      }
      if (this.screen !== 'playing') return;
      if (e.key === 'r' || e.key === 'R') {
        this.audio.playPresetSnap();
        this.setEditedMatrix(IDENTITY);
      } else if (e.key === 's' || e.key === 'S') {
        if (this.editMode === 'compose') this.swapOrder();
      } else if (e.key === 'm' || e.key === 'M') {
        this.audio.toggleMute();
        this.syncUI();
      } else if (e.key === ' ') {
        e.preventDefault();
        this.audio.playOrderSwap();
        this.morphAnimT = 0;
      }
    });
  }

  private syncUI(): void {
    // Top bar
    this.elModeChallenges.classList.toggle('active', this.mode === 'challenges');
    this.elModeSandbox.classList.toggle('active', this.mode === 'sandbox');
    this.elHudLvl.textContent = `${this.challengeIdx + 1}/${CHALLENGES.length}`;
    this.elHudScore.textContent = String(this.score);

    const muted = this.audio.isMuted();
    this.elBtnMute.textContent = muted ? 'MUTED' : 'SFX ON';
    this.elBtnMute.classList.toggle('muted', muted);
    this.elBtnWarp.classList.toggle('active', this.warpEnabled);

    // Challenge card
    const isChallenges = this.mode === 'challenges';
    this.elChallengePanel.classList.toggle('hidden-el', !isChallenges);
    this.elLegTarget.classList.toggle('hidden-el', !isChallenges);
    if (isChallenges) {
      const ch = CHALLENGES[this.challengeIdx];
      const doneTag = this.completedIds.has(ch.id) ? ' ✓' : '';
      this.elChBadge.textContent = `CHALLENGE ${ch.id} / ${CHALLENGES.length}${doneTag}`;
      this.elChTitle.textContent = ch.title;
      this.elChDesc.textContent = ch.description;
      this.elChHint.textContent = ch.hint;
      this.elMatchFill.style.width = `${this.matchAccuracy}%`;
      this.elMatchPct.textContent = `${this.matchAccuracy}%`;
    }

    // Edit mode & Compose controls
    this.elEditSingle.classList.toggle('active', this.editMode === 'single');
    this.elEditCompose.classList.toggle('active', this.editMode === 'compose');
    this.elComposeControls.classList.toggle('hidden-el', this.editMode !== 'compose');

    const edited = this.getEditedMatrix();
    const eff = this.getEffectiveMatrix();

    if (this.editMode === 'compose') {
      this.elTabA.className = `mat-tab ${this.activeSlot === 'A' ? 'active-a' : ''}`;
      this.elTabB.className = `mat-tab ${this.activeSlot === 'B' ? 'active-b' : ''}`;
      this.elOrderLabel.textContent = this.composeOrder === 'AB' ? 'A · B' : 'B · A';
      this.elProductEq.textContent = `M=${this.composeOrder === 'AB' ? 'A·B' : 'B·A'}=[${fmtNum(eff.a, 1)},${fmtNum(eff.b, 1)}; ${fmtNum(eff.c, 1)},${fmtNum(eff.d, 1)}]`;
      const commutes = matricesCommute(this.matA, this.matB);
      this.elCommuteBadge.textContent = commutes ? 'AB = BA' : 'AB ≠ BA';
      this.elCommuteBadge.className = `commute-pill ${commutes ? 'eq' : 'neq'}`;
      this.elColILabel.textContent = `${this.activeSlot} Col 1`;
      this.elColJLabel.textContent = `${this.activeSlot} Col 2`;
    } else {
      this.elColILabel.textContent = 'î (a, c)';
      this.elColJLabel.textContent = 'ĵ (b, d)';
    }

    // Only update inputs if not actively focused (prevents typing jump)
    if (document.activeElement !== this.elInA) this.elInA.value = fmtNum(edited.a, 2);
    if (document.activeElement !== this.elInB) this.elInB.value = fmtNum(edited.b, 2);
    if (document.activeElement !== this.elInC) this.elInC.value = fmtNum(edited.c, 2);
    if (document.activeElement !== this.elInD) this.elInD.value = fmtNum(edited.d, 2);

    // Determinant panel (always reflects effective matrix M)
    const det = detMat2(eff);
    const absDet = Math.abs(det);
    this.elDetVal.textContent = fmtNum(det, 2);
    this.elDetEq.textContent = `det(M) = (${fmtNum(eff.a, 1)})(${fmtNum(eff.d, 1)}) − (${fmtNum(eff.b, 1)})(${fmtNum(eff.c, 1)})`;
    this.elDetArea.textContent = `Area ×${fmtNum(absDet, 2)}`;

    if (absDet < 0.005) {
      this.elDetVal.className = 'det-big zero';
      this.elDetStatus.className = 'det-status zero';
      this.elDetStatus.textContent = 'SINGULAR / COLLAPSED (det = 0)';
      this.elDetExplain.textContent = 'Space collapses to a 1D line or point — area shrinks to 0×.';
    } else if (det < 0) {
      this.elDetVal.className = 'det-big neg';
      this.elDetStatus.className = 'det-status neg';
      this.elDetStatus.textContent = 'ORIENTATION FLIPPED (det < 0)';
      this.elDetExplain.textContent = `Mirrored! Unit square flips and scales area by ${fmtNum(absDet, 2)}×.`;
    } else {
      this.elDetVal.className = 'det-big';
      this.elDetStatus.className = 'det-status';
      this.elDetStatus.textContent = 'PRESERVES ORIENTATION';
      this.elDetExplain.textContent = `Unit square area scales by exactly |det(M)| = ${fmtNum(absDet, 2)}×.`;
    }

    this.syncWindowState();
  }

  private stepSimulation(dt: number): void {
    this.time += dt;

    if (this.screen === 'title') {
      // Live animated showcase behind title screen
      const phase = this.time * 0.55;
      const s = 1.25 + 0.35 * Math.sin(phase);
      const ang = Math.sin(phase * 0.7) * 0.48;
      const sh = Math.sin(phase * 1.1) * 0.45;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      this.displayM = {
        a: s * c,
        b: -s * sn + sh,
        c: s * sn,
        d: s * c,
      };
    } else {
      const targetEff = this.getEffectiveMatrix();
      if (this.morphAnimT >= 0) {
        this.morphAnimT += dt * 1.15;
        const clamped = Math.min(1, this.morphAnimT);
        // Smoothstep easing from I -> targetEff
        const ease = clamped * clamped * (3 - 2 * clamped);
        this.displayM = lerpMat2(IDENTITY, targetEff, ease);
        if (clamped >= 1) {
          this.morphAnimT = -1;
        }
      } else {
        const blend = 1 - Math.exp(-dt * 14);
        this.displayM = lerpMat2(this.displayM, targetEff, blend);
      }
    }

    // Update compile flash & particles
    if (this.compileFlash > 0) {
      this.compileFlash = Math.max(0, this.compileFlash - dt * 1.6);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - dt * 2.5;
      p.vy *= 1 - dt * 2.5;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  private renderFrame(): void {
    const targetM =
      this.screen === 'playing' && this.mode === 'challenges'
        ? CHALLENGES[this.challengeIdx].target
        : null;
    this.renderer.render({
      matrix: this.displayM,
      targetMatrix: targetM,
      time: this.time,
      warpEnabled: this.warpEnabled,
      compileFlash: this.compileFlash,
      particles: this.particles,
      dragTarget: this.dragTarget === 'i' || this.dragTarget === 'j' ? this.dragTarget : null,
      hoverTarget: this.hoverTarget,
    });
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastRafTime) / 1000));
    this.lastRafTime = now;
    if (!this.paused) {
      this.stepSimulation(dt);
    }
    this.renderFrame();
    requestAnimationFrame(this.loop);
  };

  private syncWindowState(): void {
    if (!window.game) return;
    const eff = this.getEffectiveMatrix();
    window.game.state = {
      screen: this.screen,
      mode: this.mode,
      editMode: this.editMode,
      composeOrder: this.composeOrder,
      score: this.score,
      lives: 3,
      challengeIndex: this.challengeIdx,
      completedCount: this.completedIds.size,
      matchAccuracy: this.matchAccuracy,
      determinant: roundClean(detMat2(eff)),
      matrix: cloneMat2(eff),
      player: { x: eff.a, y: eff.c },
    };
  }

  private exposeWindowHandle(): void {
    window.game = {
      state: {
        screen: this.screen,
        mode: this.mode,
        editMode: this.editMode,
        composeOrder: this.composeOrder,
        score: this.score,
        lives: 3,
        challengeIndex: this.challengeIdx,
        completedCount: this.completedIds.size,
        matchAccuracy: this.matchAccuracy,
        determinant: 1,
        matrix: cloneMat2(IDENTITY),
        player: { x: 1, y: 0 },
      },
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.stepSimulation(dt);
        }
        this.renderFrame();
        this.syncWindowState();
      },
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      setMatrix: (m: Mat2) => {
        this.setEditedMatrix(m);
      },
      swapOrder: () => {
        this.swapOrder();
      },
      startBench: () => {
        this.startBench();
      },
    };
  }
}

void document.fonts.ready.then(() => {
  new MatrixShaderBenchApp();
});
