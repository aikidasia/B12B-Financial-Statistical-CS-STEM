import { createAudio, AudioManager } from '@pillowfort/web-kit/audio';
import { loadState, saveState, registerAutoSave } from '@pillowfort/web-kit/platform';
import {
  GameScreen,
  GhostMember,
  LevelConfig,
  Member,
  MemberType,
  Node2D,
  SaveData,
  SimMode,
  ToolMode,
  TruckState,
  TrussSolution,
} from './types';
import { LEVELS, MATERIAL_SPEC } from './levels';
import { computeBridgeCost, ExternalLoad, solveTruss } from './solver';
import { CollapseSimulation } from './collapse';
import { CadRenderer, DragPreview, getMemberMaxLength } from './renderer';

const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  unlockedLevel: 0,
  currentLevelIndex: 0,
  levels: {},
};

const SAVE_KEY = 'vector_bridge_truss_save_v1';

interface HistorySnapshot {
  nodes: Node2D[];
  members: Member[];
  nextNodeId: number;
  nextMemberId: number;
}

export class VectorBridgeGame {
  private canvas: HTMLCanvasElement;
  private renderer: CadRenderer;
  private audio: AudioManager;
  private collapse = new CollapseSimulation();

  private screen: GameScreen = 'title';
  private mode: SimMode = 'build';
  private tool: ToolMode = 'road';
  private levelIndex = 0;

  private nodes: Node2D[] = [];
  private members: Member[] = [];
  private nextNodeId = 1;
  private nextMemberId = 1;
  private history: HistorySnapshot[] = [];

  private solution: TrussSolution | null = null;
  private peakStressRun = 0;
  private currentCost = 0;
  private totalScore = 0;

  private showVectors = false;
  private showGuide = true;
  private hoveredNodeId: number | null = null;
  private hoveredMemberId: number | null = null;
  private selectedNodeId: number | null = null;
  private dragPreview: DragPreview | null = null;
  private isDragging = false;
  private dragStartScreen = { x: 0, y: 0 };

  private truck: TruckState = {
    x: -2.5,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    omega: 0,
    wheelSpin: 0,
    falling: false,
    splashed: false,
  };

  private saveData: SaveData = structuredClone(DEFAULT_SAVE);
  private paused = false;
  private time = 0;
  private lastFrameMs = 0;
  private rafId = 0;
  private collapseBannerShown = false;
  private creakCooldown = 0;
  private toastTimer = 0;
  private audioUnlocked = false;
  private isCoarsePointer = false;

  // UI Element refs
  private uiLayer!: HTMLElement;
  private titleOverlay!: HTMLElement;
  private resultOverlay!: HTMLElement;
  private resultCard!: HTMLElement;
  private levelsOverlay!: HTMLElement;
  private jointInspector!: HTMLElement;
  private statusToast!: HTMLElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new CadRenderer(canvas);
    this.audio = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.72,
      muteStorageKey: 'vbt_muted',
      defaultSfxMinGapMs: 45,
    });
    this.isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  }

  get currentLevel(): LevelConfig {
    return LEVELS[this.levelIndex] ?? LEVELS[0];
  }

  async init(): Promise<void> {
    this.cacheDom();
    this.bindUiEvents();
    this.bindCanvasEvents();
    this.bindKeyboardEvents();

    this.renderer.resize();
    window.addEventListener('resize', () => this.renderer.resize());

    // Load visual assets, audio, and saved progress in parallel
    const [, , loadedSave] = await Promise.all([
      this.renderer.loadAssets(),
      this.audio.load({
        bgm: 'assets/audio/bgm_drafting.mp3',
        node_snap: 'assets/audio/node_snap.wav',
        strut_place: 'assets/audio/strut_place.wav',
        erase: 'assets/audio/erase.wav',
        ui_click: 'assets/audio/ui_click.wav',
        stress_creak: 'assets/audio/stress_creak.wav',
        beam_snap: 'assets/audio/beam_snap.wav',
        splash: 'assets/audio/splash.wav',
        level_clear: 'assets/audio/level_clear.wav',
      }),
      loadState<SaveData>(SAVE_KEY, DEFAULT_SAVE),
    ]);

    this.hydrateSave(loadedSave);

    registerAutoSave(
      () => ({ [SAVE_KEY]: this.saveData }),
      { intervalMs: 12000 },
    );

    // Setup animated title showcase on Level 1
    this.levelIndex = 0;
    this.setupTitleDemo();
    this.updateMuteButton();
    this.exposeWindowGame();

    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  private hydrateSave(raw: SaveData | null): void {
    if (!raw || typeof raw !== 'object') {
      this.saveData = structuredClone(DEFAULT_SAVE);
      return;
    }
    const unlocked = Number.isFinite(raw.unlockedLevel)
      ? Math.max(0, Math.min(LEVELS.length - 1, raw.unlockedLevel))
      : 0;
    const cur = Number.isFinite(raw.currentLevelIndex)
      ? Math.max(0, Math.min(unlocked, raw.currentLevelIndex))
      : 0;
    this.saveData = {
      schemaVersion: 1,
      unlockedLevel: unlocked,
      currentLevelIndex: cur,
      levels: raw.levels && typeof raw.levels === 'object' ? { ...raw.levels } : {},
    };
    this.recomputeTotalScore();
  }

  private recomputeTotalScore(): void {
    let score = 0;
    for (const lvl of LEVELS) {
      const prog = this.saveData.levels[lvl.id];
      if (prog?.cleared) {
        score += 1000 + prog.stars * 500 + Math.max(0, lvl.budget - prog.bestCost);
      }
    }
    this.totalScore = score;
  }

  private cacheDom(): void {
    this.uiLayer = document.getElementById('ui-layer')!;
    this.titleOverlay = document.getElementById('title-overlay')!;
    this.resultOverlay = document.getElementById('result-overlay')!;
    this.resultCard = document.getElementById('result-card')!;
    this.levelsOverlay = document.getElementById('levels-overlay')!;
    this.jointInspector = document.getElementById('joint-inspector')!;
    this.statusToast = document.getElementById('status-toast')!;

    const hintEl = document.getElementById('hud-hint-short');
    if (hintEl && this.isCoarsePointer) {
      hintEl.textContent = 'TAP OR DRAG NODES';
    }
  }

  private unlockAudioOnce(): void {
    if (this.audioUnlocked) return;
    this.audioUnlocked = true;
    this.audio.unlock();
    this.audio.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 600 });
  }

  private bindUiEvents(): void {
    document.getElementById('btn-start')!.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.audio.playSfx('ui_click');
      this.startGame();
    });

    document.getElementById('tool-road')!.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.audio.playSfx('ui_click');
      this.setTool('road');
    });

    document.getElementById('tool-strut')!.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.audio.playSfx('ui_click');
      this.setTool('strut');
    });

    document.getElementById('tool-erase')!.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.audio.playSfx('ui_click');
      this.setTool('erase');
    });

    document.getElementById('btn-undo')!.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.undo();
    });

    document.getElementById('btn-clear')!.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.audio.playSfx('erase');
      this.clearBridge();
    });

    document.getElementById('btn-run')!.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.audio.playSfx('ui_click');
      if (this.mode === 'build') {
        this.runTest();
      } else {
        this.stopTest();
      }
    });

    document.getElementById('btn-vectors')!.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.audio.playSfx('ui_click');
      this.showVectors = !this.showVectors;
      document.getElementById('btn-vectors')!.classList.toggle('active', this.showVectors);
      this.showToast(this.showVectors ? 'FORCE VECTORS & ΣF ENABLED' : 'FORCE VECTORS HIDDEN');
    });

    document.getElementById('btn-guide')!.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.audio.playSfx('ui_click');
      this.showGuide = !this.showGuide;
      document.getElementById('btn-guide')!.classList.toggle('active', this.showGuide);
      this.showToast(this.showGuide ? 'TRUSS BLUEPRINT GUIDE ON' : 'BLUEPRINT GUIDE OFF');
    });

    document.getElementById('btn-mute')!.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.audio.toggleMute();
      this.updateMuteButton();
    });

    document.getElementById('btn-levels')!.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.audio.playSfx('ui_click');
      this.openLevelsModal();
    });

    document.getElementById('btn-levels-close')!.addEventListener('click', () => {
      this.audio.playSfx('ui_click');
      this.levelsOverlay.classList.add('hud-hidden');
    });

    document.getElementById('btn-res-edit')!.addEventListener('click', () => {
      this.audio.playSfx('ui_click');
      this.stopTest();
    });

    document.getElementById('btn-res-next')!.addEventListener('click', () => {
      this.audio.playSfx('ui_click');
      if (this.levelIndex + 1 < LEVELS.length) {
        this.loadLevel(this.levelIndex + 1);
      } else {
        this.openLevelsModal();
      }
    });
  }

  private bindKeyboardEvents(): void {
    window.addEventListener('keydown', (e) => {
      if (this.screen === 'title') {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          this.unlockAudioOnce();
          this.startGame();
        }
        return;
      }

      if (e.code === 'Digit1') this.setTool('road');
      else if (e.code === 'Digit2') this.setTool('strut');
      else if (e.code === 'Digit3' || e.code === 'KeyE') this.setTool('erase');
      else if (e.code === 'KeyZ') this.undo();
      else if (e.code === 'KeyV') {
        this.showVectors = !this.showVectors;
        document.getElementById('btn-vectors')!.classList.toggle('active', this.showVectors);
      } else if (e.code === 'KeyG') {
        this.showGuide = !this.showGuide;
        document.getElementById('btn-guide')!.classList.toggle('active', this.showGuide);
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (this.mode === 'build') this.runTest();
        else this.stopTest();
      } else if (e.code === 'Escape') {
        this.selectedNodeId = null;
        this.dragPreview = null;
        this.levelsOverlay.classList.add('hud-hidden');
      }
    });
  }

  private bindCanvasEvents(): void {
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointerdown', (e) => {
      this.unlockAudioOnce();
      if (this.screen !== 'playing') return;

      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      // In sim mode, tapping a node selects it for joint force inspection
      if (this.mode === 'sim') {
        const hitNode = this.findNodeAtScreen(sx, sy, 26);
        this.selectedNodeId = hitNode ? hitNode.id : null;
        this.updateJointInspector();
        return;
      }

      if (this.mode !== 'build') return;

      // Right-click always erases
      if (e.button === 2 || this.tool === 'erase') {
        this.handleEraseAt(sx, sy);
        return;
      }

      this.canvas.setPointerCapture(e.pointerId);
      const hitNode = this.findNodeAtScreen(sx, sy, this.isCoarsePointer ? 32 : 24);

      if (hitNode) {
        // If another node was already tap-selected and user tapped a different node, connect them!
        if (this.selectedNodeId !== null && this.selectedNodeId !== hitNode.id) {
          const fromNode = this.nodes.find((n) => n.id === this.selectedNodeId);
          if (fromNode && this.tryPlaceMember(fromNode, hitNode.x, hitNode.y)) {
            this.selectedNodeId = hitNode.id;
            return;
          }
        }
        this.selectedNodeId = hitNode.id;
        this.isDragging = true;
        this.dragStartScreen = { x: sx, y: sy };
        this.updateDragPreview(hitNode, sx, sy);
      } else if (this.selectedNodeId !== null) {
        // Tap-to-connect from currently selected node to an open grid point
        const fromNode = this.nodes.find((n) => n.id === this.selectedNodeId);
        if (fromNode) {
          const snapped = this.snapWorldPoint(sx, sy);
          if (this.tryPlaceMember(fromNode, snapped.x, snapped.y)) {
            const newNode = this.findNodeAtWorld(snapped.x, snapped.y, 0.2);
            this.selectedNodeId = newNode ? newNode.id : null;
            return;
          }
        }
        this.selectedNodeId = null;
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.screen !== 'playing') return;
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (this.isDragging && this.selectedNodeId !== null && this.mode === 'build') {
        const fromNode = this.nodes.find((n) => n.id === this.selectedNodeId);
        if (fromNode) {
          this.updateDragPreview(fromNode, sx, sy);
        }
        return;
      }

      // Hover detection
      const hitNode = this.findNodeAtScreen(sx, sy, 22);
      this.hoveredNodeId = hitNode ? hitNode.id : null;
      if (!hitNode && this.tool === 'erase' && this.mode === 'build') {
        const hitMem = this.findMemberAtScreen(sx, sy, 14);
        this.hoveredMemberId = hitMem ? hitMem.id : null;
      } else {
        this.hoveredMemberId = null;
      }
      this.updateJointInspector();
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;

      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }

      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const moved = Math.hypot(sx - this.dragStartScreen.x, sy - this.dragStartScreen.y);

      if (moved > 14 && this.dragPreview && this.dragPreview.valid) {
        const fromNode = this.dragPreview.fromNode;
        const tx = this.dragPreview.toX;
        const ty = this.dragPreview.toY;
        if (this.tryPlaceMember(fromNode, tx, ty)) {
          const endNode = this.findNodeAtWorld(tx, ty, 0.2);
          this.selectedNodeId = endNode ? endNode.id : null;
        }
      }
      this.dragPreview = null;
    });
  }

  private setupTitleDemo(): void {
    this.screen = 'title';
    this.mode = 'sim';
    this.levelIndex = 0;
    this.buildFromGhost(this.currentLevel.ghostGuide);
    this.resetTruckToStart();
  }

  startGame(): void {
    this.screen = 'playing';
    this.titleOverlay.classList.add('hud-hidden');
    this.uiLayer.classList.remove('hud-hidden');
    const targetLevel = Math.min(this.saveData.currentLevelIndex, this.saveData.unlockedLevel);
    this.loadLevel(targetLevel);
  }

  loadLevel(index: number): void {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    this.saveData.currentLevelIndex = this.levelIndex;
    this.mode = 'build';
    this.resultOverlay.classList.add('hud-hidden');
    this.levelsOverlay.classList.add('hud-hidden');
    this.selectedNodeId = null;
    this.hoveredNodeId = null;
    this.dragPreview = null;
    this.history = [];
    this.peakStressRun = 0;

    // Show ghost blueprint guide by default on Level 1, optional on later levels
    this.showGuide = this.levelIndex === 0;
    document.getElementById('btn-guide')!.classList.toggle('active', this.showGuide);

    this.resetBridgeToAnchors();
    this.resetTruckToStart();
    this.setTool('road');
    this.solveBuildStatic();
    this.syncHud();
    this.showToast(`${this.currentLevel.code}: ${this.currentLevel.subtitle}`);
  }

  private resetBridgeToAnchors(): void {
    this.nodes = [];
    this.members = [];
    this.nextNodeId = 1;
    this.nextMemberId = 1;
    for (const a of this.currentLevel.anchors) {
      this.nodes.push({
        id: this.nextNodeId++,
        x: a.x,
        y: a.y,
        anchor: true,
        label: a.label,
      });
    }
    this.currentCost = 0;
  }

  loadGhostBridge(): void {
    this.pushHistory();
    this.buildFromGhost(this.currentLevel.ghostGuide);
    this.solveBuildStatic();
    this.syncHud();
  }

  private buildFromGhost(ghost: GhostMember[]): void {
    this.resetBridgeToAnchors();
    const getOrCreateNode = (x: number, y: number): Node2D => {
      const existing = this.nodes.find((n) => Math.hypot(n.x - x, n.y - y) < 0.15);
      if (existing) return existing;
      const nd: Node2D = { id: this.nextNodeId++, x, y, anchor: false };
      this.nodes.push(nd);
      return nd;
    };

    for (const gm of ghost) {
      const a = getOrCreateNode(gm.x1, gm.y1);
      const b = getOrCreateNode(gm.x2, gm.y2);
      if (a.id === b.id) continue;
      const dup = this.members.some(
        (m) => (m.a === a.id && m.b === b.id) || (m.a === b.id && m.b === a.id),
      );
      if (!dup) {
        this.members.push({ id: this.nextMemberId++, a: a.id, b: b.id, type: gm.type });
      }
    }
    this.currentCost = computeBridgeCost(this.nodes, this.members);
  }

  private resetTruckToStart(): void {
    const spec = this.currentLevel.truck;
    this.truck = {
      x: -spec.widthMeters * 0.65 - 0.6,
      y: 0,
      vx: spec.speedMps,
      vy: 0,
      angle: 0,
      omega: 0,
      wheelSpin: 0,
      falling: false,
      splashed: false,
    };
  }

  setTool(tool: ToolMode): void {
    this.tool = tool;
    this.selectedNodeId = null;
    this.dragPreview = null;
    document.getElementById('tool-road')!.classList.toggle('active', tool === 'road');
    document.getElementById('tool-strut')!.classList.toggle('active', tool === 'strut');
    document.getElementById('tool-erase')!.classList.toggle('danger-active', tool === 'erase');
  }

  private pushHistory(): void {
    this.history.push({
      nodes: this.nodes.map((n) => ({ ...n })),
      members: this.members.map((m) => ({ ...m })),
      nextNodeId: this.nextNodeId,
      nextMemberId: this.nextMemberId,
    });
    if (this.history.length > 40) this.history.shift();
  }

  undo(): void {
    if (this.mode !== 'build' || this.history.length === 0) return;
    const prev = this.history.pop()!;
    this.nodes = prev.nodes;
    this.members = prev.members;
    this.nextNodeId = prev.nextNodeId;
    this.nextMemberId = prev.nextMemberId;
    this.selectedNodeId = null;
    this.audio.playSfx('erase');
    this.currentCost = computeBridgeCost(this.nodes, this.members);
    this.solveBuildStatic();
    this.syncHud();
  }

  clearBridge(): void {
    if (this.mode !== 'build') return;
    if (this.members.length === 0) return;
    this.pushHistory();
    this.resetBridgeToAnchors();
    this.selectedNodeId = null;
    this.solveBuildStatic();
    this.syncHud();
  }

  private snapWorldPoint(sx: number, sy: number): { x: number; y: number } {
    const existing = this.findNodeAtScreen(sx, sy, 22);
    if (existing) return { x: existing.x, y: existing.y };

    const w = this.renderer.screenToWorld(sx, sy);
    // Snap to 1m CAD grid (and keep inside playable canyon envelope)
    const rx = Math.round(w.x);
    const ry = Math.round(w.y);
    const span = this.currentLevel.spanMeters;
    return {
      x: Math.max(0, Math.min(span, rx)),
      y: Math.max(Math.ceil(this.currentLevel.waterY + 1), Math.min(7, ry)),
    };
  }

  private updateDragPreview(fromNode: Node2D, sx: number, sy: number): void {
    const target = this.snapWorldPoint(sx, sy);
    const dx = target.x - fromNode.x;
    const dy = target.y - fromNode.y;
    const len = Math.hypot(dx, dy);
    const mType: MemberType = this.tool === 'road' ? 'road' : 'strut';
    const maxLen = getMemberMaxLength(mType);
    const cost = Math.round(len * MATERIAL_SPEC[mType].costPerMeter);
    let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angleDeg < 0) angleDeg += 360;

    let valid = true;
    let reason: string | undefined;

    if (len < 0.4) {
      valid = false;
      reason = 'TOO SHORT';
    } else if (len > maxLen + 0.05) {
      valid = false;
      reason = `MAX ${maxLen.toFixed(1)}m`;
    } else if (this.currentCost + cost > this.currentLevel.budget) {
      valid = false;
      reason = 'OVER BUDGET';
    } else {
      const endNode = this.findNodeAtWorld(target.x, target.y, 0.15);
      if (endNode) {
        const dup = this.members.some(
          (m) =>
            (m.a === fromNode.id && m.b === endNode.id) ||
            (m.a === endNode.id && m.b === fromNode.id),
        );
        if (dup) {
          valid = false;
          reason = 'EXISTS';
        }
      }
    }

    this.dragPreview = {
      fromNode,
      toX: target.x,
      toY: target.y,
      valid,
      reason,
      length: len,
      cost,
      angleDeg,
    };
  }

  private tryPlaceMember(fromNode: Node2D, tx: number, ty: number): boolean {
    const dx = tx - fromNode.x;
    const dy = ty - fromNode.y;
    const len = Math.hypot(dx, dy);
    const mType: MemberType = this.tool === 'road' ? 'road' : 'strut';
    const maxLen = getMemberMaxLength(mType);
    const cost = Math.round(len * MATERIAL_SPEC[mType].costPerMeter);

    if (len < 0.4) return false;
    if (len > maxLen + 0.05) {
      this.showToast(`MEMBER TOO LONG (MAX ${maxLen.toFixed(1)}m)`);
      return false;
    }
    if (this.currentCost + cost > this.currentLevel.budget) {
      this.showToast('EXCEEDS MATERIAL BUDGET!');
      return false;
    }

    let endNode = this.findNodeAtWorld(tx, ty, 0.18);
    if (endNode) {
      const dup = this.members.some(
        (m) =>
          (m.a === fromNode.id && m.b === endNode!.id) ||
          (m.a === endNode!.id && m.b === fromNode.id),
      );
      if (dup) return false;
    }

    this.pushHistory();

    if (!endNode) {
      endNode = { id: this.nextNodeId++, x: tx, y: ty, anchor: false };
      this.nodes.push(endNode);
      this.audio.playSfx('node_snap', { jitter: 0.05 });
    }

    this.members.push({
      id: this.nextMemberId++,
      a: fromNode.id,
      b: endNode.id,
      type: mType,
    });
    this.audio.playSfx('strut_place', { jitter: 0.06 });

    this.currentCost = computeBridgeCost(this.nodes, this.members);
    this.solveBuildStatic();
    this.syncHud();
    return true;
  }

  private handleEraseAt(sx: number, sy: number): void {
    const hitMem = this.findMemberAtScreen(sx, sy, 16);
    if (hitMem) {
      this.pushHistory();
      this.members = this.members.filter((m) => m.id !== hitMem.id);
      this.pruneOrphanNodes();
      this.audio.playSfx('erase');
      this.currentCost = computeBridgeCost(this.nodes, this.members);
      this.solveBuildStatic();
      this.syncHud();
      return;
    }

    const hitNode = this.findNodeAtScreen(sx, sy, 22);
    if (hitNode && !hitNode.anchor) {
      this.pushHistory();
      this.members = this.members.filter((m) => m.a !== hitNode.id && m.b !== hitNode.id);
      this.nodes = this.nodes.filter((n) => n.id !== hitNode.id);
      this.pruneOrphanNodes();
      this.audio.playSfx('erase');
      this.currentCost = computeBridgeCost(this.nodes, this.members);
      this.solveBuildStatic();
      this.syncHud();
    }
  }

  private pruneOrphanNodes(): void {
    const used = new Set<number>();
    for (const m of this.members) {
      used.add(m.a);
      used.add(m.b);
    }
    this.nodes = this.nodes.filter((n) => n.anchor || used.has(n.id));
  }

  private findNodeAtScreen(sx: number, sy: number, radiusPx: number): Node2D | null {
    let best: Node2D | null = null;
    let bestDist = radiusPx;
    for (const nd of this.nodes) {
      const sp = this.renderer.worldToScreen(nd.x, nd.y);
      const d = Math.hypot(sp.x - sx, sp.y - sy);
      if (d < bestDist) {
        bestDist = d;
        best = nd;
      }
    }
    return best;
  }

  private findNodeAtWorld(wx: number, wy: number, tol: number): Node2D | null {
    for (const nd of this.nodes) {
      if (Math.hypot(nd.x - wx, nd.y - wy) <= tol) return nd;
    }
    return null;
  }

  private findMemberAtScreen(sx: number, sy: number, tolPx: number): Member | null {
    let best: Member | null = null;
    let bestDist = tolPx;
    for (const m of this.members) {
      const na = this.nodes.find((n) => n.id === m.a);
      const nb = this.nodes.find((n) => n.id === m.b);
      if (!na || !nb) continue;
      const p1 = this.renderer.worldToScreen(na.x, na.y);
      const p2 = this.renderer.worldToScreen(nb.x, nb.y);
      const d = distToSegment(sx, sy, p1.x, p1.y, p2.x, p2.y);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    return best;
  }

  private solveBuildStatic(): void {
    if (this.members.length === 0) {
      this.solution = null;
      return;
    }
    this.solution = solveTruss(this.nodes, this.members, [], true);
  }

  runTest(): void {
    if (this.mode !== 'build') return;
    const roadCount = this.members.filter((m) => m.type === 'road').length;
    if (roadCount === 0) {
      this.showToast('PLACE ROAD DECK BEAMS ACROSS THE GORGE FIRST');
      return;
    }

    this.mode = 'sim';
    this.selectedNodeId = null;
    this.dragPreview = null;
    this.peakStressRun = 0;
    this.collapseBannerShown = false;
    this.resultOverlay.classList.add('hud-hidden');
    this.resetTruckToStart();

    document.getElementById('build-tools')!.classList.add('hud-hidden');
    const runBtn = document.getElementById('btn-run')!;
    runBtn.textContent = '■ EDIT';
    runBtn.classList.remove('primary-run');
    runBtn.classList.add('primary-stop');
    this.syncHud();
  }

  stopTest(): void {
    this.mode = 'build';
    this.resultOverlay.classList.add('hud-hidden');
    this.resetTruckToStart();
    this.solveBuildStatic();

    document.getElementById('build-tools')!.classList.remove('hud-hidden');
    const runBtn = document.getElementById('btn-run')!;
    runBtn.textContent = '▶ RUN TEST';
    runBtn.classList.remove('primary-stop');
    runBtn.classList.add('primary-run');
    this.syncHud();
  }

  private loop(now: number): void {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;

    if (!this.paused) {
      this.stepSimulation(rawDt);
    }

    this.renderFrame(rawDt);
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  stepSimulation(dt: number): void {
    this.time += dt;
    if (this.creakCooldown > 0) this.creakCooldown -= dt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.statusToast.classList.add('hud-hidden');
      }
    }

    if (this.screen === 'title') {
      this.stepTitleDemo(dt);
      return;
    }

    if (this.mode === 'sim') {
      this.stepActiveSim(dt);
    } else if (this.mode === 'collapse') {
      const ev = this.collapse.step(
        dt,
        this.truck,
        this.currentLevel.waterY,
        this.currentLevel.spanMeters,
      );
      if (ev.beamSnapped) this.audio.playSfx('beam_snap', { jitter: 0.1 });
      if (ev.splashed) this.audio.playSfx('splash', { jitter: 0.08 });

      if (!this.collapseBannerShown && this.collapse.elapsed > 2.2) {
        this.collapseBannerShown = true;
        this.showResultOverlay(false, this.collapse.failureReason);
      }
    }
  }

  private stepTitleDemo(dt: number): void {
    const spec = this.currentLevel.truck;
    const span = this.currentLevel.spanMeters;
    this.truck.x += spec.speedMps * 0.85 * dt;
    if (this.truck.x > span + 4.5) {
      this.resetTruckToStart();
    }
    const { loads, surfaceY, slopeRad } = this.computeTruckLoadsAndDeckContact();
    this.solution = solveTruss(this.nodes, this.members, loads, true);
    this.truck.y = surfaceY;
    this.truck.angle = slopeRad;
  }

  private stepActiveSim(dt: number): void {
    const spec = this.currentLevel.truck;
    const span = this.currentLevel.spanMeters;

    this.truck.x += spec.speedMps * dt;
    this.truck.vx = spec.speedMps;

    const { loads, surfaceY, slopeRad, missingDeck } = this.computeTruckLoadsAndDeckContact();
    this.solution = solveTruss(this.nodes, this.members, loads, true);

    if (this.solution) {
      this.peakStressRun = Math.max(this.peakStressRun, this.solution.maxStressRatio);
    }

    // Re-evaluate deformed deck height at truck position
    this.truck.y = surfaceY;
    this.truck.angle = slopeRad;

    // Stress creak audio warning above 78%
    if (this.solution && this.solution.maxStressRatio > 0.78 && this.creakCooldown <= 0) {
      this.audio.playSfx('stress_creak', { volume: 0.55, jitter: 0.08 });
      this.creakCooldown = 0.65;
    }

    // Check failure: road deck gap
    if (missingDeck) {
      this.triggerCollapse(null, 'ROAD DECK GAP — UNSUPPORTED AXLE FELL INTO GORGE');
      return;
    }

    // Check failure: member exceeded 100% stress capacity
    if (this.solution && this.solution.maxStressRatio >= 1.0) {
      const failId = this.solution.mostStressedMemberId;
      const mf = failId !== null ? this.solution.memberForces.get(failId) : null;
      const pct = Math.round((mf?.stressRatio ?? this.solution.maxStressRatio) * 100);
      const modeTxt =
        mf && mf.axialForce < 0 ? 'COMPRESSION BUCKLING' : 'TENSION FRACTURE';
      this.triggerCollapse(failId, `${modeTxt} AT ${pct}% YIELD LIMIT`);
      return;
    }

    // Check victory: truck crossed to the right cliff safely
    if (this.truck.x >= span + 2.2) {
      this.triggerVictory();
      return;
    }

    this.syncHud();
    if (this.selectedNodeId !== null || this.hoveredNodeId !== null) {
      this.updateJointInspector();
    }
  }

  private computeTruckLoadsAndDeckContact(): {
    loads: ExternalLoad[];
    surfaceY: number;
    slopeRad: number;
    missingDeck: boolean;
  } {
    const spec = this.currentLevel.truck;
    const span = this.currentLevel.spanMeters;
    const totalWeightKN = spec.massTons * 9.81;
    const loads: ExternalLoad[] = [];

    const roadBeams = this.members.filter((m) => m.type === 'road');
    const nodeMap = new Map<number, Node2D>();
    this.nodes.forEach((n) => nodeMap.set(n.id, n));

    let missingDeck = false;
    const axleYs: number[] = [];
    const axleXs: number[] = [];

    for (let i = 0; i < spec.axleOffsets.length; i++) {
      const ax = this.truck.x + spec.axleOffsets[i];
      const aw = totalWeightKN * spec.axleWeights[i];
      axleXs.push(ax);

      // On solid left or right cliff approach
      if (ax <= 0.1 || ax >= span - 0.1) {
        axleYs.push(0);
        continue;
      }

      // Find road beam spanning ax
      let foundBeam: { a: Node2D; b: Node2D; t: number } | null = null;
      for (const m of roadBeams) {
        const na = nodeMap.get(m.a);
        const nb = nodeMap.get(m.b);
        if (!na || !nb) continue;
        const minX = Math.min(na.x, nb.x);
        const maxX = Math.max(na.x, nb.x);
        if (ax >= minX - 0.08 && ax <= maxX + 0.08 && maxX - minX > 0.25) {
          const left = na.x <= nb.x ? na : nb;
          const right = na.x <= nb.x ? nb : na;
          const t = Math.max(0, Math.min(1, (ax - left.x) / (right.x - left.x)));
          foundBeam = { a: left, b: right, t };
          break;
        }
      }

      if (!foundBeam) {
        missingDeck = true;
        axleYs.push(-0.2);
      } else {
        loads.push({ nodeId: foundBeam.a.id, fx: 0, fy: -aw * (1 - foundBeam.t) });
        loads.push({ nodeId: foundBeam.b.id, fx: 0, fy: -aw * foundBeam.t });

        const da = this.solution?.displacements.get(foundBeam.a.id);
        const db = this.solution?.displacements.get(foundBeam.b.id);
        const ya = foundBeam.a.y + (da ? da.uy * 2.6 : 0);
        const yb = foundBeam.b.y + (db ? db.uy * 2.6 : 0);
        axleYs.push(ya * (1 - foundBeam.t) + yb * foundBeam.t);
      }
    }

    const avgY = axleYs.reduce((a, b) => a + b, 0) / Math.max(1, axleYs.length);
    let slopeRad = 0;
    if (axleXs.length >= 2) {
      const dx = axleXs[axleXs.length - 1] - axleXs[0];
      const dy = axleYs[axleYs.length - 1] - axleYs[0];
      slopeRad = Math.atan2(dy, Math.max(0.5, dx));
    }

    return { loads, surfaceY: avgY, slopeRad, missingDeck };
  }

  private triggerCollapse(snappedMemberId: number | null, reason: string): void {
    this.mode = 'collapse';
    this.audio.playSfx('beam_snap');
    navigator.vibrate?.(35);
    this.collapse.init(
      this.nodes,
      this.members,
      this.solution,
      snappedMemberId,
      this.truck,
      reason,
    );
    this.syncHud();
  }

  private triggerVictory(): void {
    this.mode = 'victory';
    this.audio.playSfx('level_clear');

    const lvl = this.currentLevel;
    const budgetRatio = this.currentCost / lvl.budget;
    let stars = 1;
    if (budgetRatio <= 0.92 && this.peakStressRun <= 0.92) stars = 2;
    if (budgetRatio <= 0.82 && this.peakStressRun <= 0.85) stars = 3;

    const prev = this.saveData.levels[lvl.id];
    this.saveData.levels[lvl.id] = {
      cleared: true,
      bestCost: prev ? Math.min(prev.bestCost, this.currentCost) : this.currentCost,
      bestPeakStress: prev
        ? Math.min(prev.bestPeakStress, this.peakStressRun)
        : this.peakStressRun,
      stars: prev ? Math.max(prev.stars, stars) : stars,
    };

    if (this.levelIndex + 1 > this.saveData.unlockedLevel && this.levelIndex + 1 < LEVELS.length) {
      this.saveData.unlockedLevel = this.levelIndex + 1;
    }

    this.recomputeTotalScore();
    void saveState(SAVE_KEY, this.saveData);
    this.showResultOverlay(
      true,
      `${lvl.truck.name} (${lvl.truck.massTons}t) crossed safely with equilibrium maintained!`,
      stars,
    );
    this.syncHud();
  }

  private showResultOverlay(win: boolean, detail: string, stars = 0): void {
    this.resultOverlay.classList.remove('hud-hidden');
    this.resultCard.classList.toggle('is-win', win);
    this.resultCard.classList.toggle('is-fail', !win);

    document.getElementById('result-title')!.textContent = win
      ? 'SPAN CERTIFIED'
      : 'STRUCTURAL COLLAPSE';
    document.getElementById('result-detail')!.textContent = detail;
    document.getElementById('res-cost')!.textContent = `$${this.currentCost.toLocaleString()}`;
    document.getElementById('res-stress')!.textContent = `${Math.round(this.peakStressRun * 100)}%`;
    document.getElementById('res-rating')!.textContent = win
      ? '★'.repeat(stars) + '☆'.repeat(3 - stars)
      : 'FAIL';

    const nextBtn = document.getElementById('btn-res-next')!;
    if (win) {
      nextBtn.classList.remove('hud-hidden');
      nextBtn.textContent =
        this.levelIndex + 1 < LEVELS.length ? 'NEXT SPAN ▶' : 'ALL SPANS ★';
    } else {
      nextBtn.classList.add('hud-hidden');
    }
  }

  private openLevelsModal(): void {
    const grid = document.getElementById('levels-grid')!;
    grid.innerHTML = '';

    LEVELS.forEach((lvl, idx) => {
      const unlocked = idx <= this.saveData.unlockedLevel;
      const prog = this.saveData.levels[lvl.id];
      const btn = document.createElement('button');
      btn.className = `lvl-item${!unlocked ? ' locked' : ''}${idx === this.levelIndex ? ' current' : ''}`;
      const starsStr = prog?.cleared ? '★'.repeat(prog.stars) + '☆'.repeat(3 - prog.stars) : unlocked ? 'OPEN' : 'LOCKED';
      btn.innerHTML = `
        <div class="li-num">${lvl.code} · ${starsStr}</div>
        <div class="li-title">${lvl.name}</div>
        <div class="li-meta">Span: ${lvl.spanMeters}m · Load: ${lvl.truck.massTons}t<br/>Budget: $${lvl.budget.toLocaleString()}</div>
      `;
      if (unlocked) {
        btn.addEventListener('click', () => {
          this.audio.playSfx('ui_click');
          this.loadLevel(idx);
        });
      }
      grid.appendChild(btn);
    });

    this.levelsOverlay.classList.remove('hud-hidden');
  }

  private syncHud(): void {
    const lvl = this.currentLevel;
    document.getElementById('hud-level-code')!.textContent = lvl.code;
    document.getElementById('hud-level-name')!.textContent = lvl.name;

    const budgetEl = document.getElementById('hud-budget')!;
    budgetEl.textContent = `$${this.currentCost.toLocaleString()} / $${lvl.budget.toLocaleString()}`;
    budgetEl.classList.toggle('over-budget', this.currentCost > lvl.budget);

    const bar = document.getElementById('hud-budget-bar')!;
    const pct = Math.min(100, (this.currentCost / lvl.budget) * 100);
    bar.style.width = `${pct}%`;
    bar.style.background =
      pct > 95 ? '#ff4757' : pct > 80 ? '#ffbe3d' : '#29d3ff';

    document.getElementById('hud-load')!.textContent = `${lvl.truck.massTons} t`;

    const stressPct = Math.round(
      (this.mode === 'sim'
        ? this.solution?.maxStressRatio ?? 0
        : this.peakStressRun || (this.solution?.maxStressRatio ?? 0)) * 100,
    );
    const stressEl = document.getElementById('hud-stress')!;
    stressEl.textContent = `${stressPct}%`;
    stressEl.style.color =
      stressPct >= 95 ? '#ff4757' : stressPct >= 70 ? '#ffbe3d' : '#2ee59d';
  }

  private updateJointInspector(): void {
    const nid = this.hoveredNodeId ?? this.selectedNodeId;
    if (nid === null || !this.solution || this.mode === 'collapse') {
      this.jointInspector.classList.add('hud-hidden');
      return;
    }

    const info = this.solution.jointInfo.get(nid);
    if (!info || info.components.length === 0) {
      this.jointInspector.classList.add('hud-hidden');
      return;
    }

    const topComps = [...info.components]
      .sort((a, b) => Math.abs(b.axialForce) - Math.abs(a.axialForce))
      .slice(0, 4);

    let rowsHtml = '';
    for (const c of topComps) {
      const cls = c.axialForce >= 0 ? 'txt-tension' : 'txt-compress';
      const tag = c.axialForce >= 0 ? 'T' : 'C';
      rowsHtml += `
        <div class="ji-row">
          <span class="${cls}">${tag} ${Math.abs(c.axialForce).toFixed(0)}kN @ ${Math.round(c.angleDeg)}°</span>
          <span>cos=${c.cosTheta.toFixed(2)} sin=${c.sinTheta.toFixed(2)}</span>
        </div>
      `;
    }

    const reactRow = info.isAnchor
      ? `<div class="ji-row"><span class="txt-amber">ANCHOR R</span><span>Rx=${info.reactFx.toFixed(0)} Ry=${info.reactFy.toFixed(0)} kN</span></div>`
      : '';

    this.jointInspector.innerHTML = `
      <div class="ji-title">
        <span>JOINT #${nid} ${info.isAnchor ? '(ANCHOR)' : '(PIN)'}</span>
        <span>${info.components.length} MBRS</span>
      </div>
      <div class="ji-eq">ΣFx = ${info.sumFx.toFixed(1)} kN · ΣFy = ${info.sumFy.toFixed(1)} kN</div>
      ${rowsHtml}
      ${reactRow}
    `;
    this.jointInspector.classList.remove('hud-hidden');
  }

  private updateMuteButton(): void {
    const btn = document.getElementById('btn-mute');
    if (btn) btn.textContent = this.audio.isMuted() ? '🔇' : '🔊';
  }

  private showToast(msg: string): void {
    this.statusToast.textContent = msg;
    this.statusToast.classList.remove('hud-hidden');
    this.toastTimer = 2.8;
  }

  private renderFrame(dt: number): void {
    const state = {
      level: this.currentLevel,
      mode: this.mode,
      tool: this.tool,
      nodes: this.nodes,
      members: this.members,
      solution: this.solution,
      truck: this.truck,
      collapse: this.collapse,
      showVectors: this.showVectors,
      showGuide: this.showGuide,
      hoveredNodeId: this.hoveredNodeId,
      hoveredMemberId: this.hoveredMemberId,
      selectedNodeId: this.selectedNodeId,
      dragPreview: this.dragPreview,
      time: this.time,
    };

    this.renderer.updateCamera(state, dt);
    this.renderer.render(state);
  }

  private exposeWindowGame(): void {
    const self = this;
    window.game = {
      get state() {
        return {
          screen: self.screen,
          mode: self.mode,
          levelIndex: self.levelIndex,
          levelName: self.currentLevel.name,
          score: self.totalScore,
          lives: 1,
          cost: self.currentCost,
          budget: self.currentLevel.budget,
          peakStress: Math.round(self.peakStressRun * 100),
          nodeCount: self.nodes.length,
          memberCount: self.members.length,
          player: { x: Math.round(self.truck.x * 100) / 100, y: Math.round(self.truck.y * 100) / 100 },
        };
      },
      sim(seconds: number) {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          self.stepSimulation(dt);
        }
        self.renderFrame(dt);
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
        self.lastFrameMs = performance.now();
      },
      startGame() {
        self.startGame();
      },
      loadGhostBridge() {
        self.loadGhostBridge();
      },
      runTest() {
        self.runTest();
      },
      stopTest() {
        self.stopTest();
      },
      selectLevel(idx: number) {
        self.loadLevel(idx);
      },
    };
  }
}

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
