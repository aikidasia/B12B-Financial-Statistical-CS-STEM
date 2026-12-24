import { loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';
import { SoundController } from './audio';
import { BoardRenderer } from './boardRenderer';
import {
  evaluateCircuit,
  evaluateTruthTable,
  pinsEqual,
  validateWireConnection,
  type Point2D,
} from './circuit';
import { LEVELS } from './levels';
import type {
  FloatingToast,
  GameHandle,
  GateType,
  LevelDef,
  PinRef,
  PlacedGate,
  SaveData,
  SparkParticle,
  ToolMode,
  TruthRowResult,
  Wire,
} from './types';

const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  unlockedLevel: 1,
  totalScore: 0,
  levels: {},
};

interface UndoSnapshot {
  gates: PlacedGate[];
  wires: Wire[];
}

export class BinaryGreenhouseGame {
  private canvas: HTMLCanvasElement;
  private renderer: BoardRenderer;
  private sound: SoundController;

  private screen: 'title' | 'playing' | 'gameover' = 'title';
  private paused = false;
  private levelIdx = 0;
  private gates: PlacedGate[] = [];
  private wires: Wire[] = [];
  private undoStack: UndoSnapshot[] = [];
  private inputBits: number[] = [];
  private toolMode: ToolMode = 'select';
  private nextGateId = 1;
  private nextWireId = 1;

  private selectedGateId: string | null = null;
  private hoveredGateId: string | null = null;
  private hoveredWireId: string | null = null;
  private hoveredPin: PinRef | null = null;
  private hoveredCell: { col: number; row: number } | null = null;
  private activeWireStart: PinRef | null = null;
  private pointerPos: Point2D | null = null;
  private pointerDownPos: Point2D | null = null;
  private pointerDownPin: PinRef | null = null;
  private draggingGate: {
    gateId: string | null;
    type: GateType;
    x: number;
    y: number;
    snapCell: { col: number; row: number } | null;
    canDrop: boolean;
  } | null = null;

  private sparks: SparkParticle[] = [];
  private toasts: FloatingToast[] = [];
  private timeSec = 0;
  private levelElapsedSec = 0;
  private lastFrameMs = 0;
  private rafId = 0;

  // Verification animation state
  private verifying = false;
  private verifyRowIndex = 0;
  private verifyTimer = 0;
  private verifyResults: TruthRowResult[] = [];
  private verifyHighlightedRow = -1;
  private verifyRowStates: Array<'pending' | 'pass' | 'fail'> = [];

  private saveData: SaveData = structuredClone(DEFAULT_SAVE);
  private unsubscribeAutoSave: (() => void) | null = null;

  // DOM Elements
  private elTitleOverlay!: HTMLElement;
  private elLevelBadge!: HTMLElement;
  private elLevelTitle!: HTMLElement;
  private elSpecFormula!: HTMLElement;
  private elTimer!: HTMLElement;
  private elWireLen!: HTMLElement;
  private elScore!: HTMLElement;
  private elTruthBody!: HTMLElement;
  private elTruthHead!: HTMLElement;
  private elTruthSummary!: HTMLElement;
  private elVerifyBtn!: HTMLButtonElement;
  private elGateDock!: HTMLElement;
  private elMuteBtn!: HTMLButtonElement;
  private elHintBox!: HTMLElement;
  private elVictoryModal!: HTMLElement;
  private elLevelsModal!: HTMLElement;
  private elLevelsGrid!: HTMLElement;
  private elTruthPanel!: HTMLElement;
  private elTruthToggleBtn!: HTMLButtonElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new BoardRenderer(canvas);
    this.sound = new SoundController();
    this.bindDom();
    this.setupDemoBoard();
    this.bindEvents();
    this.registerWindowHandle();
  }

  private get currentLevel(): LevelDef {
    return LEVELS[this.levelIdx];
  }

  private bindDom(): void {
    const q = <T extends HTMLElement>(id: string): T => {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing DOM element #${id}`);
      return el as T;
    };
    this.elTitleOverlay = q('title-overlay');
    this.elLevelBadge = q('hud-level-badge');
    this.elLevelTitle = q('hud-level-title');
    this.elSpecFormula = q('hud-spec-formula');
    this.elTimer = q('hud-timer');
    this.elWireLen = q('hud-wire-len');
    this.elScore = q('hud-score');
    this.elTruthHead = q('truth-thead');
    this.elTruthBody = q('truth-tbody');
    this.elTruthSummary = q('truth-summary');
    this.elVerifyBtn = q<HTMLButtonElement>('btn-verify');
    this.elGateDock = q('gate-dock');
    this.elMuteBtn = q<HTMLButtonElement>('btn-mute');
    this.elHintBox = q('hint-banner');
    this.elVictoryModal = q('victory-modal');
    this.elLevelsModal = q('levels-modal');
    this.elLevelsGrid = q('levels-grid');
    this.elTruthPanel = q('truth-panel');
    this.elTruthToggleBtn = q<HTMLButtonElement>('btn-truth-toggle');
  }

  async init(): Promise<void> {
    await this.sound.init();
    await this.hydrateSave();
    this.updateMuteUi();

    this.unsubscribeAutoSave = registerAutoSave(() => ({
      binary_greenhouse_save: this.saveData,
    }), { intervalMs: 10000 });

    const stage = this.canvas.parentElement;
    if (stage && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => this.handleResize());
      ro.observe(stage);
    }

    this.handleResize();
    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private async hydrateSave(): Promise<void> {
    try {
      const raw = await loadState<Partial<SaveData>>('binary_greenhouse_save', DEFAULT_SAVE);
      if (raw && typeof raw === 'object') {
        this.saveData = {
          schemaVersion: 1,
          unlockedLevel: Number.isFinite(raw.unlockedLevel)
            ? Math.max(1, Math.min(LEVELS.length, Number(raw.unlockedLevel)))
            : 1,
          totalScore: Number.isFinite(raw.totalScore) ? Number(raw.totalScore) : 0,
          levels: raw.levels && typeof raw.levels === 'object' ? { ...raw.levels } : {},
        };
      }
    } catch {
      this.saveData = structuredClone(DEFAULT_SAVE);
    }
    this.elScore.textContent = String(this.saveData.totalScore);
  }

  private persistSave(): void {
    saveState('binary_greenhouse_save', this.saveData).catch(() => {});
  }

  /** Sets up a live animated demo circuit on the board behind the title overlay */
  private setupDemoBoard(): void {
    document.body.classList.add('on-title');
    this.levelIdx = 0;
    this.inputBits = [1, 0];
    this.gates = [
      { id: 'demo_not', type: 'NOT', col: 1, row: 2 },
      { id: 'demo_and', type: 'AND', col: 3, row: 1 },
    ];
    this.wires = [
      {
        id: 'dw1',
        from: { kind: 'board_in', nodeId: '0', pinIndex: 0 },
        to: { kind: 'gate_in', nodeId: 'demo_and', pinIndex: 0 },
      },
      {
        id: 'dw2',
        from: { kind: 'board_in', nodeId: '1', pinIndex: 0 },
        to: { kind: 'gate_in', nodeId: 'demo_not', pinIndex: 0 },
      },
      {
        id: 'dw3',
        from: { kind: 'gate_out', nodeId: 'demo_not', pinIndex: 0 },
        to: { kind: 'gate_in', nodeId: 'demo_and', pinIndex: 1 },
      },
      {
        id: 'dw4',
        from: { kind: 'gate_out', nodeId: 'demo_and', pinIndex: 0 },
        to: { kind: 'board_out', nodeId: '0', pinIndex: 0 },
      },
    ];
    this.refreshHudAndTruthTable();
  }

  startGame(levelIndex?: number): void {
    this.sound.unlockAndStartBgm();
    this.sound.playUi();
    this.screen = 'playing';
    document.body.classList.remove('on-title');
    this.elTitleOverlay.classList.add('hidden');
    this.elVictoryModal.classList.add('hidden');
    this.elLevelsModal.classList.add('hidden');
    const idx = levelIndex ?? Math.min(this.saveData.unlockedLevel - 1, LEVELS.length - 1);
    this.loadLevel(Math.max(0, Math.min(LEVELS.length - 1, idx)));
  }

  loadLevel(index: number): void {
    this.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, index));
    const lvl = this.currentLevel;
    this.gates = [];
    this.wires = [];
    this.undoStack = [];
    this.inputBits = lvl.inputs.map(() => 0);
    // Start level 1 with DRY=1, RAIN=0 so player immediately sees live cyan vs amber inputs
    if (lvl.id === 1 && this.inputBits.length >= 2) {
      this.inputBits[0] = 1;
      this.inputBits[1] = 0;
    }
    this.selectedGateId = null;
    this.activeWireStart = null;
    this.draggingGate = null;
    this.toolMode = 'select';
    this.levelElapsedSec = 0;
    this.verifying = false;
    this.verifyHighlightedRow = -1;
    this.verifyRowStates = [];
    this.sparks = [];
    this.toasts = [];
    this.elHintBox.classList.add('hidden');
    this.elVictoryModal.classList.add('hidden');
    this.elLevelsModal.classList.add('hidden');
    this.screen = 'playing';

    this.handleResize();
    this.renderGateDock();
    this.refreshHudAndTruthTable();
  }

  private pushUndo(): void {
    this.undoStack.push({
      gates: this.gates.map((g) => ({ ...g })),
      wires: this.wires.map((w) => ({
        id: w.id,
        from: { ...w.from },
        to: { ...w.to },
      })),
    });
    if (this.undoStack.length > 40) this.undoStack.shift();
  }

  private undo(): void {
    if (this.verifying || this.undoStack.length === 0) return;
    const prev = this.undoStack.pop()!;
    this.gates = prev.gates;
    this.wires = prev.wires;
    this.selectedGateId = null;
    this.activeWireStart = null;
    this.resetVerifyVisuals();
    this.sound.playWireRemove();
    this.refreshHudAndTruthTable();
  }

  private clearBoard(): void {
    if (this.verifying) return;
    if (this.gates.length === 0 && this.wires.length === 0) return;
    this.pushUndo();
    this.gates = [];
    this.wires = [];
    this.selectedGateId = null;
    this.activeWireStart = null;
    this.resetVerifyVisuals();
    this.sound.playWireRemove();
    this.refreshHudAndTruthTable();
  }

  private resetVerifyVisuals(): void {
    this.verifying = false;
    this.verifyHighlightedRow = -1;
    this.verifyRowStates = [];
    this.elVerifyBtn.disabled = false;
    this.elVerifyBtn.textContent = 'VERIFY CIRCUIT';
  }

  private renderGateDock(): void {
    const lvl = this.currentLevel;
    this.elGateDock.innerHTML = '';

    // Pointer / Wire select tool
    const selectBtn = this.makeToolButton('select', 'WIRE', 'Connect pins & drag gates');
    this.elGateDock.appendChild(selectBtn);

    // Allowed logic gates
    for (const gt of lvl.allowedGates) {
      const btn = this.makeGateButton(gt);
      this.elGateDock.appendChild(btn);
    }

    // Divider
    const div = document.createElement('div');
    div.className = 'dock-divider';
    this.elGateDock.appendChild(div);

    // Erase tool
    const eraseBtn = this.makeToolButton('erase', 'ERASE', 'Click gate or wire to remove');
    this.elGateDock.appendChild(eraseBtn);

    // Undo & Clear action buttons
    const undoBtn = document.createElement('button');
    undoBtn.className = 'dock-btn action-btn';
    undoBtn.textContent = 'UNDO';
    undoBtn.title = 'Undo last edit (Ctrl+Z)';
    undoBtn.addEventListener('click', () => this.undo());
    this.elGateDock.appendChild(undoBtn);

    const clearBtn = document.createElement('button');
    clearBtn.className = 'dock-btn action-btn';
    clearBtn.textContent = 'CLEAR';
    clearBtn.title = 'Clear breadboard';
    clearBtn.addEventListener('click', () => this.clearBoard());
    this.elGateDock.appendChild(clearBtn);

    this.updateDockActiveStyles();
  }

  private makeToolButton(mode: ToolMode, label: string, title: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.className = 'dock-btn';
    btn.dataset.mode = mode;
    btn.title = title;
    btn.innerHTML = `<span class="dock-label">${label}</span>`;
    btn.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sound.playUi();
      this.toolMode = mode;
      this.activeWireStart = null;
      this.updateDockActiveStyles();
    });
    return btn;
  }

  private makeGateButton(type: GateType): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.className = 'dock-btn gate-btn';
    btn.dataset.mode = type;
    btn.title = `Place ${type} gate (click or drag onto board)`;
    btn.innerHTML = `<span class="gate-chip-mini">${this.gateMiniSvg(type)}</span><span class="dock-label">${type}</span>`;

    // Support both click-to-select AND direct drag-to-board
    btn.addEventListener('pointerdown', (e) => {
      if (this.screen !== 'playing' || this.verifying) return;
      this.sound.unlockAndStartBgm();
      this.toolMode = type;
      this.activeWireStart = null;
      this.updateDockActiveStyles();
      const pt = this.clientToCanvas(e.clientX, e.clientY);
      this.draggingGate = {
        gateId: null,
        type,
        x: pt.x,
        y: pt.y,
        snapCell: this.renderer.pointToCell(pt, this.currentLevel),
        canDrop: false,
      };
      this.updateDragSnap(pt);
    });

    return btn;
  }

  private gateMiniSvg(type: GateType): string {
    switch (type) {
      case 'AND':
        return `<svg viewBox="0 0 36 22" width="28" height="17"><path d="M5 3 H18 A8 8 0 0 1 18 19 H5 Z" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
      case 'NAND':
        return `<svg viewBox="0 0 38 22" width="30" height="17"><path d="M4 3 H16 A8 8 0 0 1 16 19 H4 Z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="28" cy="11" r="3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
      case 'OR':
        return `<svg viewBox="0 0 36 22" width="28" height="17"><path d="M5 3 Q19 3 30 11 Q19 19 5 19 Q12 11 5 3 Z" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
      case 'XOR':
        return `<svg viewBox="0 0 38 22" width="30" height="17"><path d="M4 3 Q10 11 4 19" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M9 3 Q22 3 32 11 Q22 19 9 19 Q15 11 9 3 Z" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
      case 'NOT':
        return `<svg viewBox="0 0 36 22" width="28" height="17"><path d="M6 3 L23 11 L6 19 Z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="27" cy="11" r="3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
    }
  }

  private updateDockActiveStyles(): void {
    const btns = this.elGateDock.querySelectorAll<HTMLButtonElement>('.dock-btn[data-mode]');
    btns.forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === this.toolMode);
    });
  }

  private bindEvents(): void {
    // Title CTA
    const startBtn = document.getElementById('btn-start');
    startBtn?.addEventListener('click', () => this.startGame());
    this.elTitleOverlay.addEventListener('click', (e) => {
      if (e.target === this.elTitleOverlay) this.startGame();
    });

    // Top bar controls
    this.elMuteBtn.addEventListener('click', () => {
      this.sound.toggleMute();
      this.updateMuteUi();
    });

    document.getElementById('btn-levels')?.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sound.playUi();
      this.openLevelsModal();
    });

    document.getElementById('btn-hint')?.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sound.playUi();
      this.elHintBox.textContent = `HINT: ${this.currentLevel.hint}`;
      this.elHintBox.classList.toggle('hidden');
    });

    this.elVerifyBtn.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.startVerification();
    });

    this.elTruthToggleBtn.addEventListener('click', () => {
      this.sound.playUi();
      this.elTruthPanel.classList.toggle('drawer-open');
    });

    // Victory modal buttons
    document.getElementById('btn-next-level')?.addEventListener('click', () => {
      this.sound.playUi();
      if (this.levelIdx + 1 < LEVELS.length) {
        this.loadLevel(this.levelIdx + 1);
      } else {
        this.openLevelsModal();
      }
    });
    document.getElementById('btn-replay-level')?.addEventListener('click', () => {
      this.sound.playUi();
      this.loadLevel(this.levelIdx);
    });

    // Close levels modal
    document.getElementById('btn-close-levels')?.addEventListener('click', () => {
      this.sound.playUi();
      this.elLevelsModal.classList.add('hidden');
    });

    // Canvas pointer events
    this.canvas.addEventListener('pointerdown', (e) => this.onCanvasPointerDown(e));
    window.addEventListener('pointermove', (e) => this.onWindowPointerMove(e));
    window.addEventListener('pointerup', (e) => this.onWindowPointerUp(e));
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.onCanvasRightClick(e);
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (this.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.startGame();
        return;
      }
      if (this.screen !== 'playing') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        this.undo();
      } else if (e.key === 'Escape') {
        this.activeWireStart = null;
        this.draggingGate = null;
        this.toolMode = 'select';
        this.updateDockActiveStyles();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && this.selectedGateId) {
        this.removeGate(this.selectedGateId);
      } else if (e.key === 'Enter' && !this.verifying) {
        this.startVerification();
      }
    });

    window.addEventListener('resize', () => this.handleResize());
  }

  private handleResize(): void {
    const stage = this.canvas.parentElement;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    this.renderer.resize(rect.width, rect.height, this.currentLevel);
    this.updateWireLengthDisplay();
  }

  private clientToCanvas(clientX: number, clientY: number): Point2D {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  private isCellOccupied(col: number, row: number, ignoreGateId: string | null = null): boolean {
    return this.gates.some(
      (g) => g.col === col && g.row === row && g.id !== ignoreGateId,
    );
  }

  private updateDragSnap(pt: Point2D): void {
    if (!this.draggingGate) return;
    this.draggingGate.x = pt.x;
    this.draggingGate.y = pt.y;
    const cell = this.renderer.pointToCell(pt, this.currentLevel);
    this.draggingGate.snapCell = cell;
    this.draggingGate.canDrop =
      cell !== null && !this.isCellOccupied(cell.col, cell.row, this.draggingGate.gateId);
  }

  private onCanvasPointerDown(e: PointerEvent): void {
    if (e.button === 2) return; // handled by contextmenu
    if (this.screen !== 'playing' || this.verifying) return;
    this.sound.unlockAndStartBgm();

    const pt = this.clientToCanvas(e.clientX, e.clientY);
    this.pointerPos = pt;
    this.pointerDownPos = pt;

    // 1. Check pin hit first (always allows wiring even if a gate tool was selected, unless Erase mode)
    const pin = this.renderer.hitTestPin(pt, this.currentLevel, this.gates);
    if (pin && this.toolMode !== 'erase') {
      if (this.activeWireStart) {
        this.attemptConnectPins(this.activeWireStart, pin, pt);
        this.activeWireStart = null;
        this.pointerDownPin = null;
      } else {
        this.activeWireStart = pin;
        this.pointerDownPin = pin;
        this.sound.playWireStart();
      }
      return;
    }

    // 2. Check left-rail input switch toggle
    const switchIdx = this.renderer.hitTestInputSwitch(pt, this.currentLevel);
    if (switchIdx >= 0) {
      this.activeWireStart = null;
      this.inputBits[switchIdx] = this.inputBits[switchIdx] ? 0 : 1;
      this.sound.playToggle(this.inputBits[switchIdx] === 1);
      this.refreshHudAndTruthTable();
      return;
    }

    // 3. Erase mode: remove gate or wire
    if (this.toolMode === 'erase') {
      const hitGate = this.renderer.hitTestGate(pt, this.gates);
      if (hitGate) {
        this.removeGate(hitGate.id);
        return;
      }
      const hitWire = this.renderer.hitTestWire(pt, this.currentLevel, this.gates, this.wires);
      if (hitWire) {
        this.removeWire(hitWire.id);
        return;
      }
      return;
    }

    // 4. Clicking an existing gate -> select & begin drag move
    const hitGate = this.renderer.hitTestGate(pt, this.gates);
    if (hitGate) {
      this.activeWireStart = null;
      this.selectedGateId = hitGate.id;
      this.draggingGate = {
        gateId: hitGate.id,
        type: hitGate.type,
        x: pt.x,
        y: pt.y,
        snapCell: { col: hitGate.col, row: hitGate.row },
        canDrop: true,
      };
      return;
    }

    // 5. Clicking a wire in select mode when no wire is active? Cancel active wire, or place gate if gate tool active
    if (this.activeWireStart) {
      this.activeWireStart = null;
      return;
    }

    if (this.toolMode !== 'select') {
      const cell = this.renderer.pointToCell(pt, this.currentLevel);
      if (cell && !this.isCellOccupied(cell.col, cell.row)) {
        this.placeNewGate(this.toolMode, cell.col, cell.row);
      } else if (cell) {
        this.spawnSparks(pt.x, pt.y, 'CELL OCCUPIED', '#ff9e2c');
        this.sound.playSpark();
      }
      return;
    }

    this.selectedGateId = null;
  }

  private onWindowPointerMove(e: PointerEvent): void {
    if (this.screen !== 'playing') return;
    const pt = this.clientToCanvas(e.clientX, e.clientY);
    this.pointerPos = pt;

    if (this.draggingGate) {
      this.updateDragSnap(pt);
      return;
    }

    this.hoveredPin = this.renderer.hitTestPin(pt, this.currentLevel, this.gates);
    this.hoveredGateId = this.hoveredPin
      ? null
      : (this.renderer.hitTestGate(pt, this.gates)?.id ?? null);
    this.hoveredWireId =
      this.hoveredPin || this.hoveredGateId
        ? null
        : (this.renderer.hitTestWire(pt, this.currentLevel, this.gates, this.wires)?.id ?? null);
    this.hoveredCell = this.renderer.pointToCell(pt, this.currentLevel);
  }

  private onWindowPointerUp(e: PointerEvent): void {
    if (this.screen !== 'playing') return;
    const pt = this.clientToCanvas(e.clientX, e.clientY);

    // Finish gate drag-and-drop
    if (this.draggingGate) {
      this.updateDragSnap(pt);
      const drag = this.draggingGate;
      this.draggingGate = null;

      if (drag.snapCell && drag.canDrop) {
        if (drag.gateId) {
          const existing = this.gates.find((g) => g.id === drag.gateId);
          if (existing && (existing.col !== drag.snapCell.col || existing.row !== drag.snapCell.row)) {
            this.pushUndo();
            existing.col = drag.snapCell.col;
            existing.row = drag.snapCell.row;
            this.sound.playSnap();
            this.refreshHudAndTruthTable();
          }
        } else {
          this.placeNewGate(drag.type, drag.snapCell.col, drag.snapCell.row);
        }
      }
      return;
    }

    // Finish drag-to-wire if pointer moved to another pin
    if (this.activeWireStart && this.pointerDownPin) {
      const targetPin = this.renderer.hitTestPin(pt, this.currentLevel, this.gates);
      const movedDist = this.pointerDownPos
        ? Math.hypot(pt.x - this.pointerDownPos.x, pt.y - this.pointerDownPos.y)
        : 0;
      if (targetPin && !pinsEqual(targetPin, this.activeWireStart)) {
        this.attemptConnectPins(this.activeWireStart, targetPin, pt);
        this.activeWireStart = null;
      } else if (movedDist > 22 && !targetPin) {
        // Released drag in empty space -> cancel wire drag cleanly
        this.activeWireStart = null;
      }
      this.pointerDownPin = null;
    }
  }

  private onCanvasRightClick(e: MouseEvent): void {
    if (this.screen !== 'playing' || this.verifying) return;
    const pt = this.clientToCanvas(e.clientX, e.clientY);
    if (this.activeWireStart) {
      this.activeWireStart = null;
      return;
    }
    const hitGate = this.renderer.hitTestGate(pt, this.gates);
    if (hitGate) {
      this.removeGate(hitGate.id);
      return;
    }
    const hitWire = this.renderer.hitTestWire(pt, this.currentLevel, this.gates, this.wires);
    if (hitWire) {
      this.removeWire(hitWire.id);
    }
  }

  private placeNewGate(type: GateType, col: number, row: number): void {
    this.pushUndo();
    const id = `g_${this.nextGateId++}`;
    this.gates.push({ id, type, col, row });
    this.selectedGateId = id;
    this.resetVerifyVisuals();
    this.sound.playSnap();
    this.refreshHudAndTruthTable();
  }

  private removeGate(gateId: string): void {
    this.pushUndo();
    this.gates = this.gates.filter((g) => g.id !== gateId);
    this.wires = this.wires.filter(
      (w) => w.from.nodeId !== gateId && w.to.nodeId !== gateId,
    );
    if (this.selectedGateId === gateId) this.selectedGateId = null;
    this.resetVerifyVisuals();
    this.sound.playWireRemove();
    this.refreshHudAndTruthTable();
  }

  private removeWire(wireId: string): void {
    this.pushUndo();
    this.wires = this.wires.filter((w) => w.id !== wireId);
    this.resetVerifyVisuals();
    this.sound.playWireRemove();
    this.refreshHudAndTruthTable();
  }

  private attemptConnectPins(a: PinRef, b: PinRef, fallbackPt: Point2D): void {
    const res = validateWireConnection(a, b, this.wires);
    if (!res.ok || !res.normalizedFrom || !res.normalizedTo) {
      const pos = this.renderer.getPinPosition(b, this.currentLevel, this.gates) ?? fallbackPt;
      this.spawnSparks(pos.x, pos.y, res.message ?? 'SHORT CIRCUIT', '#ff8c3a');
      this.sound.playSpark();
      navigator.vibrate?.(20);
      return;
    }

    this.pushUndo();
    // Replace any existing wire feeding the exact same input pin (clean single-driver rule)
    this.wires = this.wires.filter((w) => !pinsEqual(w.to, res.normalizedTo!));
    this.wires.push({
      id: `w_${this.nextWireId++}`,
      from: res.normalizedFrom,
      to: res.normalizedTo,
    });
    this.resetVerifyVisuals();
    this.sound.playWireConnect();
    this.refreshHudAndTruthTable();
  }

  private spawnSparks(x: number, y: number, message: string, color: string): void {
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.4;
      const speed = 55 + Math.random() * 115;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.32 + Math.random() * 0.24,
        maxLife: 0.56,
        size: 2.2 + Math.random() * 2.5,
        color: i % 3 === 0 ? '#ffffff' : color,
      });
    }
    this.toasts.push({
      x,
      y: y - 16,
      text: message,
      color,
      life: 1.45,
      maxLife: 1.45,
    });
  }

  startVerification(): void {
    if (this.screen !== 'playing' || this.verifying) return;
    this.activeWireStart = null;
    this.draggingGate = null;
    this.verifyResults = evaluateTruthTable(this.currentLevel, this.gates, this.wires);
    this.verifying = true;
    this.verifyRowIndex = 0;
    this.verifyTimer = 0;
    this.verifyHighlightedRow = -1;
    this.verifyRowStates = this.verifyResults.map(() => 'pending');
    this.elVerifyBtn.disabled = true;
    this.elVerifyBtn.textContent = 'TESTING...';
    this.stepVerificationRow();
  }

  private stepVerificationRow(): void {
    if (this.verifyRowIndex >= this.verifyResults.length) {
      // Finished all rows
      const allPassed = this.verifyResults.every((r) => r.passed);
      this.verifying = false;
      this.verifyHighlightedRow = -1;
      this.elVerifyBtn.disabled = false;
      this.elVerifyBtn.textContent = 'VERIFY CIRCUIT';
      if (allPassed) {
        this.onLevelComplete();
      } else {
        this.sound.playVerifyFail();
        const layout = this.renderer.getLayout();
        this.toasts.push({
          x: layout.width * 0.5,
          y: layout.gridY + 26,
          text: 'OUTPUT MISMATCH — CHECK RED ROWS',
          color: '#ff6b6b',
          life: 1.8,
          maxLife: 1.8,
        });
      }
      this.refreshHudAndTruthTable();
      return;
    }

    const row = this.verifyResults[this.verifyRowIndex];
    this.inputBits = [...row.inputs];
    this.verifyHighlightedRow = this.verifyRowIndex;
    this.verifyRowStates[this.verifyRowIndex] = row.passed ? 'pass' : 'fail';
    if (row.passed) {
      this.sound.playVerifyPass(this.verifyRowIndex);
    } else {
      this.sound.playVerifyFail();
    }
    this.refreshHudAndTruthTable();
    this.verifyRowIndex++;
    this.verifyTimer = 0.28;
  }

  private onLevelComplete(): void {
    this.sound.playWin();
    const lvl = this.currentLevel;
    const wireUnits = this.renderer.computeTotalWireUnits(lvl, this.gates, this.wires);
    const timeSec = Math.round(this.levelElapsedSec * 10) / 10;

    // 1 star for solving, +1 for par time, +1 for compact wire length
    let stars = 1;
    if (timeSec <= lvl.parTimeSec) stars++;
    if (wireUnits <= lvl.parWireUnits) stars++;

    const timeBonus = Math.max(0, Math.round((lvl.parTimeSec - timeSec) * 10));
    const wireBonus = Math.max(0, Math.round((lvl.parWireUnits - wireUnits) * 15));
    const levelPoints = 500 + timeBonus + wireBonus + stars * 100;

    const prev = this.saveData.levels[lvl.id];
    const prevStars = prev?.bestStars ?? 0;
    if (!prev?.completed) {
      this.saveData.totalScore += levelPoints;
    } else if (stars > prevStars) {
      this.saveData.totalScore += (stars - prevStars) * 100;
    }
    this.saveData.unlockedLevel = Math.max(
      this.saveData.unlockedLevel,
      Math.min(LEVELS.length, lvl.id + 1),
    );
    this.saveData.levels[lvl.id] = {
      completed: true,
      bestStars: Math.max(prevStars, stars),
      bestTimeSec: prev?.bestTimeSec != null ? Math.min(prev.bestTimeSec, timeSec) : timeSec,
      bestWireUnits:
        prev?.bestWireUnits != null ? Math.min(prev.bestWireUnits, wireUnits) : wireUnits,
    };
    this.persistSave();
    this.elScore.textContent = String(this.saveData.totalScore);

    // Populate victory modal
    const elTitle = document.getElementById('vic-title');
    const elStars = document.getElementById('vic-stars');
    const elTime = document.getElementById('vic-time');
    const elWire = document.getElementById('vic-wire');
    const elBonus = document.getElementById('vic-bonus');
    const elNext = document.getElementById('btn-next-level') as HTMLButtonElement | null;

    if (elTitle) elTitle.textContent = `CIRCUIT VERIFIED: ${lvl.title.toUpperCase()}`;
    if (elStars) elStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    if (elTime) {
      elTime.textContent = `${timeSec.toFixed(1)}s (Par ${lvl.parTimeSec}s)`;
    }
    if (elWire) {
      elWire.textContent = `${wireUnits.toFixed(1)}u (Par ${lvl.parWireUnits}u)`;
    }
    if (elBonus) elBonus.textContent = `+${levelPoints} PTS`;
    if (elNext) {
      elNext.textContent =
        this.levelIdx + 1 < LEVELS.length ? 'NEXT CIRCUIT →' : 'ALL CIRCUITS';
    }

    this.elVictoryModal.classList.remove('hidden');
  }

  private openLevelsModal(): void {
    this.elLevelsGrid.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const prog = this.saveData.levels[lvl.id];
      const unlocked = lvl.id <= this.saveData.unlockedLevel || Boolean(prog?.completed);
      const card = document.createElement('button');
      card.className = `level-card${idx === this.levelIdx ? ' current' : ''}${prog?.completed ? ' done' : ''}`;
      card.disabled = !unlocked;
      const stars = prog?.bestStars ?? 0;
      card.innerHTML = `
        <div class="lc-top">
          <span class="lc-num">0${lvl.id}</span>
          <span class="lc-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>
        </div>
        <div class="lc-title">${lvl.title}</div>
        <div class="lc-formula">${lvl.specFormula}</div>
      `;
      card.addEventListener('click', () => {
        this.sound.playUi();
        this.loadLevel(idx);
      });
      this.elLevelsGrid.appendChild(card);
    });
    this.elLevelsModal.classList.remove('hidden');
  }

  private refreshHudAndTruthTable(): void {
    const lvl = this.currentLevel;
    this.elLevelBadge.textContent = `LVL ${lvl.id}/${LEVELS.length}`;
    this.elLevelTitle.textContent = lvl.title;
    this.elSpecFormula.textContent = lvl.specFormula;
    this.elScore.textContent = String(this.saveData.totalScore);
    this.updateWireLengthDisplay();

    // Truth table header
    const inHeaders = lvl.inputs.map((inp) => `<th>${inp.shortLabel}</th>`).join('');
    this.elTruthHead.innerHTML = `<tr>${inHeaders}<th>EXP</th><th>OUT</th><th>OK</th></tr>`;

    // Truth table rows
    const rows = evaluateTruthTable(lvl, this.gates, this.wires);
    const passCount = rows.filter((r) => r.passed).length;
    this.elTruthSummary.textContent = `${passCount}/${rows.length} PASS`;
    this.elTruthSummary.className = `truth-badge ${passCount === rows.length ? 'all-pass' : ''}`;
    this.elTruthToggleBtn.textContent = `TABLE ${passCount}/${rows.length}`;

    const activeBitsKey = this.inputBits.join(',');
    this.elTruthBody.innerHTML = rows
      .map((row, idx) => {
        const isCurrent = row.inputs.join(',') === activeBitsKey;
        const verifyState = this.verifyRowStates[idx];
        let rowClass = isCurrent ? 'active-row ' : '';
        if (this.verifyHighlightedRow === idx) rowClass += 'testing-row ';
        if (verifyState === 'pass') rowClass += 'row-pass';
        else if (verifyState === 'fail') rowClass += 'row-fail';

        const inCells = row.inputs
          .map((b) => `<td class="${b ? 'bit-hi' : 'bit-lo'}">${b}</td>`)
          .join('');
        const expVal = row.expected[0];
        const actVal = row.actual[0];
        const okIcon = row.passed ? '✓' : '·';
        return `<tr class="${rowClass}" data-row-idx="${idx}">
          ${inCells}
          <td class="${expVal ? 'bit-hi' : 'bit-lo'}">${expVal}</td>
          <td class="${actVal ? 'bit-hi' : 'bit-lo'}">${actVal}</td>
          <td class="${row.passed ? 'ok-pass' : 'ok-miss'}">${okIcon}</td>
        </tr>`;
      })
      .join('');

    // Clicking any truth-table row loads those input bits onto the board for instant testing!
    this.elTruthBody.querySelectorAll<HTMLTableRowElement>('tr').forEach((tr) => {
      tr.addEventListener('click', () => {
        if (this.verifying || this.screen !== 'playing') return;
        const rIdx = Number(tr.dataset.rowIdx);
        if (rows[rIdx]) {
          this.sound.unlockAndStartBgm();
          this.inputBits = [...rows[rIdx].inputs];
          this.sound.playToggle(true);
          this.refreshHudAndTruthTable();
        }
      });
    });
  }

  private updateWireLengthDisplay(): void {
    const units = this.renderer.computeTotalWireUnits(
      this.currentLevel,
      this.gates,
      this.wires,
    );
    this.elWireLen.textContent = `${units.toFixed(1)}u`;
  }

  private updateMuteUi(): void {
    const muted = this.sound.isMuted();
    this.elMuteBtn.textContent = muted ? 'AUDIO: OFF' : 'AUDIO: ON';
    this.elMuteBtn.classList.toggle('muted', muted);
  }

  private step(dt: number): void {
    if (this.paused) return;
    this.timeSec += dt;

    if (this.screen === 'playing' && !this.verifying && this.elVictoryModal.classList.contains('hidden')) {
      this.levelElapsedSec += dt;
      this.elTimer.textContent = `${this.levelElapsedSec.toFixed(1)}s`;
    }

    // Animate title demo inputs every 2.2s so live pulses shift between cyan & amber
    if (this.screen === 'title') {
      const phase = Math.floor(this.timeSec / 2.2) % 4;
      this.inputBits = [(phase >> 1) & 1, phase & 1];
    }

    // Step verification wave
    if (this.verifying) {
      this.verifyTimer -= dt;
      if (this.verifyTimer <= 0) {
        this.stepVerificationRow();
      }
    }

    // Update spark particles
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.pow(0.08, dt);
      s.vy *= Math.pow(0.08, dt);
    }

    // Update floating toasts
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      this.toasts[i].life -= dt;
      if (this.toasts[i].life <= 0) {
        this.toasts.splice(i, 1);
      }
    }
  }

  private renderFrame(): void {
    const snapshot = evaluateCircuit(
      this.currentLevel,
      this.inputBits,
      this.gates,
      this.wires,
    );

    let wirePreviewValid: boolean | null = null;
    if (
      this.activeWireStart &&
      this.hoveredPin &&
      !pinsEqual(this.hoveredPin, this.activeWireStart)
    ) {
      wirePreviewValid = validateWireConnection(
        this.activeWireStart,
        this.hoveredPin,
        this.wires,
      ).ok;
    }

    this.renderer.render({
      level: this.currentLevel,
      gates: this.gates,
      wires: this.wires,
      inputBits: this.inputBits,
      snapshot,
      timeSec: this.timeSec,
      toolMode: this.toolMode,
      selectedGateId: this.selectedGateId,
      hoveredGateId: this.hoveredGateId,
      hoveredWireId: this.hoveredWireId,
      hoveredPin: this.hoveredPin,
      hoveredCell: this.hoveredCell,
      activeWireStart: this.activeWireStart,
      pointerPos: this.pointerPos,
      wirePreviewValid,
      draggingGate: this.draggingGate,
      sparks: this.sparks,
      toasts: this.toasts,
      verifyPulseProgress: this.verifying ? 1 : 0,
      verifying: this.verifying,
      titleDemoMode: this.screen === 'title',
    });
  }

  private loop = (nowMs: number): void => {
    const dt = Math.min(0.05, Math.max(0, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.step(dt);
    this.renderFrame();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private registerWindowHandle(): void {
    const self = this;
    const handle: GameHandle = {
      get state() {
        const rows = evaluateTruthTable(self.currentLevel, self.gates, self.wires);
        return {
          screen: self.screen,
          score: self.saveData.totalScore,
          lives: 3,
          level: self.currentLevel.id,
          levelTitle: self.currentLevel.title,
          gateCount: self.gates.length,
          wireCount: self.wires.length,
          wireLength: self.renderer.computeTotalWireUnits(
            self.currentLevel,
            self.gates,
            self.wires,
          ),
          elapsedSec: Math.round(self.levelElapsedSec * 10) / 10,
          verifying: self.verifying,
          passingRows: rows.filter((r) => r.passed).length,
          totalRows: rows.length,
          muted: self.sound.isMuted(),
          player: { x: 0, y: 0 },
        };
      },
      sim(seconds: number) {
        const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          self.step(dt);
        }
        self.renderFrame();
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
      },
      loadLevel(idx: number) {
        self.loadLevel(idx);
      },
      verify() {
        self.startVerification();
      },
      startGame() {
        self.startGame();
      },
    };
    window.game = handle;
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.unsubscribeAutoSave?.();
    this.sound.dispose();
  }
}
