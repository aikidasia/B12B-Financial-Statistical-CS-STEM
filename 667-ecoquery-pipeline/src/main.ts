import { loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';
import { renderInteractiveChart } from './charts';
import { CHALLENGES, TABLES } from './data';
import { PipelineCanvasRenderer, type CanvasSceneLinks, type JoinRibbonLink } from './pipelineCanvas';
import { evaluatePipeline } from './queryEngine';
import { SoundController } from './sound';
import type {
  CellValue,
  Challenge,
  DataRow,
  GameStateSnapshot,
  PipelineEvaluation,
  QueryBlock,
  SavedProgress,
  TableId,
} from './types';

const SAVE_KEY = 'ecoquery_progress_v1';
const DEFAULT_SAVE: SavedProgress = {
  schemaVersion: 1,
  completedChallengeIds: [],
  currentChallengeIndex: 0,
  score: 0,
};

const CATEGORY_COLORS: Record<string, string> = {
  JOIN: '#22D3EE',
  WHERE: '#F59E0B',
  GROUP: '#A78BFA',
  ORDER: '#34D399',
  SELECT: '#38BDF8',
};

class EcoQueryApp {
  private renderer: PipelineCanvasRenderer;
  private sound: SoundController;

  private screen: 'title' | 'playing' | 'report' | 'gameover' = 'title';
  private challengeIndex = 0;
  private completedIds = new Set<string>();
  private score = 0;
  private pipelineBlockIds: string[] = [];
  private historyStack: string[][] = [];
  private evaluation: PipelineEvaluation;
  private paused = false;
  private rafId = 0;
  private lastTimestamp = 0;
  private wasSolved = false;
  private unsubscribeAutoSave: (() => void) | null = null;

  // Drag state
  private draggingBlock: QueryBlock | null = null;
  private dragGhost: HTMLDivElement | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;

  // DOM references
  private titleOverlay: HTMLElement;
  private appRoot: HTMLElement;
  private startBtn: HTMLButtonElement;
  private challengeTabsEl: HTMLElement;
  private scoreBadgeEl: HTMLElement;
  private muteBtn: HTMLButtonElement;
  private objectiveTagEl: HTMLElement;
  private objectiveQuestionEl: HTMLElement;
  private verifyBtn: HTMLButtonElement;
  private sourceTablesCol: HTMLElement;
  private pipelineDropzone: HTMLElement;
  private safetyNetBanner: HTMLElement;
  private blockDock: HTMLElement;
  private dockHintEl: HTMLElement;
  private metricRowsEl: HTMLElement;
  private metricTablesEl: HTMLElement;
  private metricStatusEl: HTMLElement;
  private outputCardEl: HTMLElement;
  private outputColsBadgeEl: HTMLElement;
  private outputTableWrap: HTMLElement;
  private statusFooterEl: HTMLElement;
  private undoBtn: HTMLButtonElement;
  private clearBtn: HTMLButtonElement;
  private reportModal: HTMLElement;
  private reportKickerEl: HTMLElement;
  private reportTitleEl: HTMLElement;
  private reportNoteEl: HTMLElement;
  private reportStampEl: HTMLElement;
  private reportChartEl: HTMLElement;
  private reportCloseBtn: HTMLButtonElement;
  private reportNextBtn: HTMLButtonElement;

  constructor() {
    const canvas = document.getElementById('pipeline-canvas') as HTMLCanvasElement;
    const fxCanvas = document.getElementById('fx-canvas') as HTMLCanvasElement | null;
    this.renderer = new PipelineCanvasRenderer(canvas, fxCanvas);
    this.sound = new SoundController();

    this.titleOverlay = this.mustEl('title-overlay');
    this.appRoot = this.mustEl('app-root');
    this.startBtn = this.mustEl('start-btn') as HTMLButtonElement;
    this.challengeTabsEl = this.mustEl('challenge-tabs');
    this.scoreBadgeEl = this.mustEl('score-badge');
    this.muteBtn = this.mustEl('mute-btn') as HTMLButtonElement;
    this.objectiveTagEl = this.mustEl('objective-tag');
    this.objectiveQuestionEl = this.mustEl('objective-question');
    this.verifyBtn = this.mustEl('verify-btn') as HTMLButtonElement;
    this.sourceTablesCol = this.mustEl('source-tables-col');
    this.pipelineDropzone = this.mustEl('pipeline-dropzone');
    this.safetyNetBanner = this.mustEl('safety-net-banner');
    this.blockDock = this.mustEl('block-dock');
    this.dockHintEl = this.mustEl('dock-hint');
    this.metricRowsEl = this.mustEl('metric-rows');
    this.metricTablesEl = this.mustEl('metric-tables');
    this.metricStatusEl = this.mustEl('metric-status');
    this.outputCardEl = this.mustEl('output-card');
    this.outputColsBadgeEl = this.mustEl('output-cols-badge');
    this.outputTableWrap = this.mustEl('output-table-wrap');
    this.statusFooterEl = this.mustEl('status-footer');
    this.undoBtn = this.mustEl('undo-btn') as HTMLButtonElement;
    this.clearBtn = this.mustEl('clear-btn') as HTMLButtonElement;
    this.reportModal = this.mustEl('report-modal');
    this.reportKickerEl = this.mustEl('report-kicker');
    this.reportTitleEl = this.mustEl('report-title');
    this.reportNoteEl = this.mustEl('report-note');
    this.reportStampEl = this.mustEl('report-stamp');
    this.reportChartEl = this.mustEl('report-chart');
    this.reportCloseBtn = this.mustEl('report-close-btn') as HTMLButtonElement;
    this.reportNextBtn = this.mustEl('report-next-btn') as HTMLButtonElement;

    this.evaluation = evaluatePipeline(this.getCurrentChallenge(), []);
    this.bindEvents();
    this.registerWindowHandle();
    this.updateDockHint();
    this.startRenderLoop();
    void this.initAsync();
  }

  private mustEl(id: string): HTMLElement {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing required element #${id}`);
    return el;
  }

  private async initAsync(): Promise<void> {
    await this.sound.preload();
    this.updateMuteButton();

    try {
      const saved = await loadState<SavedProgress>(SAVE_KEY, DEFAULT_SAVE);
      if (saved && typeof saved === 'object') {
        if (Array.isArray(saved.completedChallengeIds)) {
          for (const id of saved.completedChallengeIds) {
            if (CHALLENGES.some((c) => c.id === id)) {
              this.completedIds.add(id);
            }
          }
        }
        if (Number.isFinite(saved.currentChallengeIndex)) {
          this.challengeIndex = Math.max(0, Math.min(CHALLENGES.length - 1, saved.currentChallengeIndex));
        }
        if (Number.isFinite(saved.score) && saved.score >= 0) {
          this.score = saved.score;
        }
      }
    } catch {
      // Ignore storage load failure and use defaults
    }

    this.unsubscribeAutoSave = registerAutoSave(
      () => ({
        [SAVE_KEY]: this.buildSaveSnapshot(),
      }),
      { intervalMs: 12000 }
    );

    if (this.screen !== 'title') {
      this.recomputeAndRender();
    }
  }

  private buildSaveSnapshot(): SavedProgress {
    return {
      schemaVersion: 1,
      completedChallengeIds: Array.from(this.completedIds),
      currentChallengeIndex: this.challengeIndex,
      score: this.score,
    };
  }

  private persistNow(): void {
    void saveState(SAVE_KEY, this.buildSaveSnapshot());
  }

  private getCurrentChallenge(): Challenge {
    return CHALLENGES[this.challengeIndex] ?? CHALLENGES[0];
  }

  private getPipelineBlocks(): QueryBlock[] {
    const challenge = this.getCurrentChallenge();
    const map = new Map(challenge.blocks.map((b) => [b.id, b]));
    return this.pipelineBlockIds
      .map((id) => map.get(id))
      .filter((b): b is QueryBlock => Boolean(b));
  }

  private updateDockHint(): void {
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    this.dockHintEl.textContent = isTouch ? 'Tap or Drag to Snap' : 'Drag or Click to Snap';
  }

  private bindEvents(): void {
    this.startBtn.addEventListener('click', () => this.startGame());
    this.titleOverlay.addEventListener('click', (e) => {
      if (e.target === this.titleOverlay) {
        this.startGame();
      }
    });

    this.muteBtn.addEventListener('click', () => {
      this.sound.toggleMute();
      this.updateMuteButton();
    });

    this.undoBtn.addEventListener('click', () => this.undo());
    this.clearBtn.addEventListener('click', () => this.clearPipeline());
    this.verifyBtn.addEventListener('click', () => this.openReportCard());
    this.reportCloseBtn.addEventListener('click', () => this.closeReportCard());
    this.reportNextBtn.addEventListener('click', () => this.advanceFromReport());

    window.addEventListener('resize', () => {
      this.renderer.resize();
      this.syncCanvasLinks();
    });

    window.addEventListener('pointermove', (e) => this.onPointerMove(e));
    window.addEventListener('pointerup', (e) => this.onPointerUp(e));
    window.addEventListener('pointercancel', () => this.cancelDrag());

    window.addEventListener('keydown', (e) => {
      if (this.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.startGame();
        return;
      }
      if (this.screen === 'playing') {
        if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey || !e.altKey)) {
          if (this.pipelineBlockIds.length > 0) {
            this.undo();
          }
        } else if (e.key === 'c' || e.key === 'C') {
          if (this.pipelineBlockIds.length > 0) {
            this.clearPipeline();
          }
        } else if (e.key === 'Enter' && this.evaluation.matchesTarget) {
          this.openReportCard();
        } else if (e.key === 'm' || e.key === 'M') {
          this.sound.toggleMute();
          this.updateMuteButton();
        }
      } else if (this.screen === 'report' && e.key === 'Enter') {
        this.advanceFromReport();
      }
    });

    window.addEventListener('beforeunload', () => {
      this.unsubscribeAutoSave?.();
    });
  }

  private startGame(): void {
    if (this.screen !== 'title') return;
    this.screen = 'playing';
    this.sound.unlockAndStartBgm();
    this.sound.play('click');
    this.titleOverlay.classList.add('hidden');
    this.appRoot.classList.remove('hidden');
    this.recomputeAndRender();
    this.renderer.spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.45, '#22D3EE', 22);
  }

  private updateMuteButton(): void {
    const muted = this.sound.isMuted();
    this.muteBtn.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
  }

  private pushHistory(): void {
    this.historyStack.push([...this.pipelineBlockIds]);
    if (this.historyStack.length > 30) {
      this.historyStack.shift();
    }
  }

  public selectChallenge(index: number): void {
    const clamped = Math.max(0, Math.min(CHALLENGES.length - 1, index));
    this.challengeIndex = clamped;
    this.pipelineBlockIds = [];
    this.historyStack = [];
    this.wasSolved = false;
    this.reportModal.classList.add('hidden');
    if (this.screen === 'report') {
      this.screen = 'playing';
    }
    this.sound.play('click');
    this.recomputeAndRender();
    this.persistNow();
  }

  public snapBlock(blockId: string): boolean {
    const challenge = this.getCurrentChallenge();
    const block = challenge.blocks.find((b) => b.id === blockId);
    if (!block) return false;
    if (this.pipelineBlockIds.includes(blockId)) return false;

    this.pushHistory();
    this.pipelineBlockIds.push(blockId);
    this.recomputeAndRender();

    const dropRect = this.pipelineDropzone.getBoundingClientRect();
    const cx = dropRect.left + dropRect.width * 0.5;
    const cy = dropRect.top + dropRect.height * 0.5;

    if (this.evaluation.error) {
      this.sound.play('error');
      this.renderer.spawnBurst(cx, cy, '#F43F5E', 14);
    } else if (block.category === 'JOIN') {
      this.sound.play('join');
      this.renderer.spawnBurst(cx, cy, '#22D3EE', 22);
    } else if (block.category === 'WHERE') {
      this.sound.play('filter');
      this.renderer.spawnBurst(cx, cy, '#F59E0B', 14);
    } else {
      this.sound.play('snap');
      this.renderer.spawnBurst(cx, cy, CATEGORY_COLORS[block.category] ?? '#22D3EE', 14);
    }

    if (this.evaluation.matchesTarget && !this.wasSolved) {
      this.wasSolved = true;
      const outRect = this.outputCardEl.getBoundingClientRect();
      this.renderer.spawnBurst(outRect.left + outRect.width * 0.5, outRect.top + 60, '#34D399', 26);
    } else if (!this.evaluation.matchesTarget) {
      this.wasSolved = false;
    }

    return true;
  }

  public removeBlockAt(index: number): void {
    if (index < 0 || index >= this.pipelineBlockIds.length) return;
    this.pushHistory();
    this.pipelineBlockIds.splice(index, 1);
    this.wasSolved = false;
    this.sound.play('undo');
    this.recomputeAndRender();
  }

  public undo(): void {
    if (this.historyStack.length > 0) {
      this.pipelineBlockIds = this.historyStack.pop() ?? [];
    } else if (this.pipelineBlockIds.length > 0) {
      this.pipelineBlockIds.pop();
    } else {
      return;
    }
    this.wasSolved = false;
    this.sound.play('undo');
    this.recomputeAndRender();
  }

  public clearPipeline(): void {
    if (this.pipelineBlockIds.length === 0) return;
    this.pushHistory();
    this.pipelineBlockIds = [];
    this.wasSolved = false;
    this.sound.play('undo');
    this.recomputeAndRender();
  }

  private autoFixOrder(suggestedIds: string[]): void {
    this.pushHistory();
    this.pipelineBlockIds = [...suggestedIds];
    this.sound.play('join');
    this.recomputeAndRender();
  }

  public openReportCard(): boolean {
    if (!this.evaluation.matchesTarget) return false;
    const challenge = this.getCurrentChallenge();
    if (!this.completedIds.has(challenge.id)) {
      this.completedIds.add(challenge.id);
      this.score += 250;
      this.persistNow();
    }

    this.screen = 'report';
    this.sound.play('stamp');
    this.renderer.spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.35, '#34D399', 30);

    this.reportKickerEl.textContent = `Conservation Report Card · Challenge ${challenge.number} of ${CHALLENGES.length}`;
    this.reportTitleEl.textContent = challenge.title;
    this.reportNoteEl.textContent = challenge.conservationNote;
    this.reportStampEl.textContent = challenge.stampLabel;

    // Retrigger stamp slam animation cleanly
    this.reportStampEl.style.animation = 'none';
    void this.reportStampEl.offsetWidth;
    this.reportStampEl.style.animation = '';

    renderInteractiveChart(this.reportChartEl, this.evaluation.rows, challenge.chart);

    const isLast = this.challengeIndex >= CHALLENGES.length - 1;
    this.reportNextBtn.textContent = isLast ? 'Replay Challenge 1' : `Next: Challenge ${challenge.number + 1}`;

    this.reportModal.classList.remove('hidden');
    this.renderHud();
    return true;
  }

  private closeReportCard(): void {
    this.sound.play('click');
    this.reportModal.classList.add('hidden');
    this.screen = 'playing';
  }

  private advanceFromReport(): void {
    const nextIdx = (this.challengeIndex + 1) % CHALLENGES.length;
    this.selectChallenge(nextIdx);
  }

  private recomputeAndRender(): void {
    const challenge = this.getCurrentChallenge();
    const blocks = this.getPipelineBlocks();
    this.evaluation = evaluatePipeline(challenge, blocks);

    this.renderHud();
    this.renderSourceTables();
    this.renderPipeline();
    this.renderBlockDock();
    this.renderOutputPanel();

    requestAnimationFrame(() => this.syncCanvasLinks());
  }

  private renderHud(): void {
    const challenge = this.getCurrentChallenge();
    this.scoreBadgeEl.textContent = `SCORE ${this.score}`;
    this.objectiveTagEl.textContent = `CH ${challenge.number} · ${challenge.badge}`;
    this.objectiveQuestionEl.textContent = challenge.question;
    this.verifyBtn.classList.toggle('hidden', !this.evaluation.matchesTarget);

    this.challengeTabsEl.innerHTML = '';
    CHALLENGES.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isDone = this.completedIds.has(ch.id);
      btn.className = `challenge-tab${idx === this.challengeIndex ? ' active' : ''}${isDone ? ' completed' : ''}`;
      btn.textContent = `${isDone ? '✓ ' : ''}C${ch.number}: ${ch.title}`;
      btn.addEventListener('click', () => this.selectChallenge(idx));
      this.challengeTabsEl.appendChild(btn);
    });
  }

  private renderSourceTables(): void {
    const challenge = this.getCurrentChallenge();
    this.sourceTablesCol.innerHTML = '';

    for (const tableId of challenge.availableTables) {
      const table = TABLES[tableId];
      const isBase = tableId === challenge.baseTable;
      const isJoined = !isBase && this.evaluation.joinedTables.includes(tableId);

      const card = document.createElement('section');
      card.className = `card source-table-card${isJoined ? ' is-joined' : ''}`;
      card.dataset.tableId = tableId;

      const badgeText = isBase ? `BASE · ${table.rows.length} rows` : isJoined ? 'JOINED' : `${table.rows.length} rows`;

      card.innerHTML = `
        <div class="card-header">
          <div class="card-title-group">
            <span class="table-dot" style="background:${table.accentColor}"></span>
            <h2 class="card-title">${table.title}</h2>
          </div>
          <span class="card-badge${isJoined ? ' joined' : ''}">${badgeText}</span>
        </div>
        <div class="table-scroll"></div>
      `;

      const scrollWrap = card.querySelector('.table-scroll') as HTMLElement;
      scrollWrap.appendChild(this.buildTableElement(table.columns, table.rows, table.primaryKey, table.foreignKey));
      this.sourceTablesCol.appendChild(card);
    }
  }

  private renderPipeline(): void {
    const blocks = this.getPipelineBlocks();
    this.pipelineDropzone.innerHTML = '';
    this.pipelineDropzone.classList.toggle('has-error', Boolean(this.evaluation.error));

    if (blocks.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'pipeline-empty';
      empty.innerHTML = `
        <strong>Pipeline Ready (${this.evaluation.totalSourceRows} source rows)</strong><br />
        Drag or click query blocks from the dock below to filter, join, group, and sort data.
      `;
      this.pipelineDropzone.appendChild(empty);
    } else {
      blocks.forEach((block, idx) => {
        const step = this.evaluation.steps[idx];
        const isErr = this.evaluation.error?.blockIndex === idx;
        const item = document.createElement('div');
        item.className = `pipeline-gate-item cat-${block.category}${isErr ? ' is-error' : ''}`;
        item.dataset.gateIndex = String(idx);

        const flowText = step
          ? isErr
            ? 'PAUSED'
            : `${step.inputCount} → ${step.outputCount}`
          : 'WAITING';

        item.innerHTML = `
          <div class="gate-left">
            <span class="gate-step-num">${idx + 1}</span>
            <span class="gate-code">${block.label}</span>
          </div>
          <div class="gate-right">
            <span class="gate-flow-badge">${flowText}</span>
            <button type="button" class="gate-remove-btn" aria-label="Remove ${block.label}">×</button>
          </div>
        `;

        const removeBtn = item.querySelector('.gate-remove-btn') as HTMLButtonElement;
        removeBtn.addEventListener('click', () => this.removeBlockAt(idx));
        this.pipelineDropzone.appendChild(item);
      });
    }

    // Safety Net Undo Helper Banner
    if (this.evaluation.error) {
      const err = this.evaluation.error;
      this.safetyNetBanner.classList.remove('hidden');
      this.safetyNetBanner.innerHTML = `
        <div class="safety-net-title">⚠ Safety Net Paused Pipeline — ${err.title}</div>
        <div class="safety-net-msg">${err.message} <strong>Tip:</strong> ${err.fixHint}</div>
        <div class="safety-net-actions">
          <button type="button" class="safety-btn" id="sn-undo-btn">Undo Broken Block</button>
          ${
            err.canAutoReorder && err.suggestedOrder
              ? '<button type="button" class="safety-btn autofix" id="sn-fix-btn">Auto-Fix Order</button>'
              : ''
          }
        </div>
      `;
      const snUndo = this.safetyNetBanner.querySelector('#sn-undo-btn') as HTMLButtonElement;
      snUndo.addEventListener('click', () => this.removeBlockAt(err.blockIndex));

      const snFix = this.safetyNetBanner.querySelector('#sn-fix-btn') as HTMLButtonElement | null;
      if (snFix && err.suggestedOrder) {
        const order = err.suggestedOrder;
        snFix.addEventListener('click', () => this.autoFixOrder(order));
      }
    } else {
      this.safetyNetBanner.classList.add('hidden');
      this.safetyNetBanner.innerHTML = '';
    }
  }

  private renderBlockDock(): void {
    const challenge = this.getCurrentChallenge();
    this.blockDock.innerHTML = '';

    for (const block of challenge.blocks) {
      const isUsed = this.pipelineBlockIds.includes(block.id);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `query-block-chip cat-${block.category}${isUsed ? ' used' : ''}`;
      chip.disabled = isUsed;
      chip.dataset.blockId = block.id;
      chip.innerHTML = `
        <span class="chip-cat">${block.category}</span>
        <span class="chip-label">${block.label}</span>
        <span class="chip-sub">${block.sublabel}</span>
      `;

      if (!isUsed) {
        chip.addEventListener('pointerdown', (e) => this.onBlockPointerDown(e, block));
      }
      this.blockDock.appendChild(chip);
    }
  }

  private renderOutputPanel(): void {
    const ev = this.evaluation;
    this.metricRowsEl.textContent = String(ev.rows.length);
    this.metricRowsEl.className = `metric-val${ev.matchesTarget ? ' solved' : ev.error ? ' error' : ''}`;

    this.metricTablesEl.textContent = String(ev.joinedTables.length);

    this.metricStatusEl.textContent = ev.error ? 'PAUSED' : ev.matchesTarget ? 'MATCH' : 'LIVE';
    this.metricStatusEl.className = `metric-val${ev.matchesTarget ? ' solved' : ev.error ? ' error' : ''}`;

    this.outputCardEl.classList.toggle('is-solved', ev.matchesTarget);
    this.outputColsBadgeEl.textContent = `${ev.columns.length} cols`;

    this.outputTableWrap.innerHTML = '';
    if (ev.rows.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'pipeline-empty';
      empty.textContent = '0 rows matched current pipeline filters.';
      this.outputTableWrap.appendChild(empty);
    } else {
      this.outputTableWrap.appendChild(this.buildTableElement(ev.columns, ev.rows, 'park_id'));
    }

    this.statusFooterEl.textContent = ev.progressHint;
    this.statusFooterEl.className = `status-footer${ev.matchesTarget ? ' solved' : ev.error ? ' error' : ''}`;
  }

  private buildTableElement(
    columns: string[],
    rows: DataRow[],
    primaryKey?: string,
    foreignKey?: string
  ): HTMLTableElement {
    const table = document.createElement('table');
    table.className = 'data-table';

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    for (const col of columns) {
      const th = document.createElement('th');
      th.textContent = col;
      if (col === primaryKey || col === foreignKey || col === 'park_id') {
        th.className = 'key-col';
      }
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const row of rows) {
      const tr = document.createElement('tr');
      for (const col of columns) {
        const td = document.createElement('td');
        const val = row[col];
        td.appendChild(this.formatCell(col, val));
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    return table;
  }

  private formatCell(col: string, val: CellValue | undefined): Node {
    if (val === undefined) return document.createTextNode('—');
    if (col === 'status' || col === 'conflict_risk') {
      const span = document.createElement('span');
      span.className = `cell-pill ${String(val).toLowerCase()}`;
      span.textContent = String(val);
      return span;
    }
    if (typeof val === 'boolean') {
      return document.createTextNode(val ? 'true' : 'false');
    }
    return document.createTextNode(String(val));
  }

  // ===== POINTER DRAG & CLICK-TO-SNAP =====
  private onBlockPointerDown(e: PointerEvent, block: QueryBlock): void {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.sound.unlockAndStartBgm();
    this.draggingBlock = block;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragMoved = false;
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.draggingBlock) return;
    const dist = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);
    if (!this.dragMoved && dist > 7) {
      this.dragMoved = true;
      this.dragGhost = document.createElement('div');
      this.dragGhost.className = 'drag-ghost';
      this.dragGhost.textContent = this.draggingBlock.label;
      document.body.appendChild(this.dragGhost);
    }
    if (this.dragGhost) {
      this.dragGhost.style.left = `${e.clientX}px`;
      this.dragGhost.style.top = `${e.clientY}px`;
      const overDrop = this.isPointInsideElement(e.clientX, e.clientY, this.pipelineDropzone);
      this.pipelineDropzone.classList.toggle('drag-over', overDrop);
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (!this.draggingBlock) return;
    const block = this.draggingBlock;
    const wasMoved = this.dragMoved;
    this.cancelDrag();

    if (!wasMoved) {
      // Crisp click/tap-to-snap
      this.snapBlock(block.id);
    } else if (this.isPointInsideElement(e.clientX, e.clientY, this.pipelineDropzone)) {
      this.snapBlock(block.id);
    }
  }

  private cancelDrag(): void {
    this.draggingBlock = null;
    this.dragMoved = false;
    this.pipelineDropzone.classList.remove('drag-over');
    if (this.dragGhost) {
      this.dragGhost.remove();
      this.dragGhost = null;
    }
  }

  private isPointInsideElement(x: number, y: number, el: HTMLElement): boolean {
    const r = el.getBoundingClientRect();
    return x >= r.left - 18 && x <= r.right + 18 && y >= r.top - 18 && y <= r.bottom + 18;
  }

  // ===== CANVAS ENERGY RIBBON & CONVEYOR SYNC =====
  private syncCanvasLinks(): void {
    if (this.screen === 'title') {
      this.renderer.setLinks({
        joinRibbons: [],
        pipelineStart: null,
        pipelineEnd: null,
        gatePoints: [],
        isPausedByError: false,
        isSolved: false,
        activeRowRatio: 1,
      });
      return;
    }

    const challenge = this.getCurrentChallenge();
    const baseCard = this.sourceTablesCol.querySelector(`[data-table-id="${challenge.baseTable}"]`) as HTMLElement | null;
    const dropRect = this.pipelineDropzone.getBoundingClientRect();
    const outRect = this.outputCardEl.getBoundingClientRect();

    const joinRibbons: JoinRibbonLink[] = [];
    if (baseCard) {
      const baseRect = baseCard.getBoundingClientRect();
      for (const joinedId of this.evaluation.joinedTables) {
        if (joinedId === challenge.baseTable) continue;
        const targetCard = this.sourceTablesCol.querySelector(`[data-table-id="${joinedId}"]`) as HTMLElement | null;
        if (!targetCard) continue;
        const targetRect = targetCard.getBoundingClientRect();
        joinRibbons.push({
          from: { x: baseRect.right - 2, y: baseRect.top + baseRect.height * 0.55 },
          to: { x: targetRect.right - 2, y: targetRect.top + targetRect.height * 0.45 },
          colorA: TABLES[challenge.baseTable].accentColor,
          colorB: TABLES[joinedId].accentColor,
          label: 'park_id',
        });
      }
    }

    const gatePoints: CanvasSceneLinks['gatePoints'] = [];
    const gateEls = this.pipelineDropzone.querySelectorAll<HTMLElement>('.pipeline-gate-item');
    gateEls.forEach((el, idx) => {
      const r = el.getBoundingClientRect();
      gatePoints.push({
        x: r.left + r.width * 0.5,
        y: r.top + r.height * 0.5,
        color: '#22D3EE',
        isError: this.evaluation.error?.blockIndex === idx,
      });
    });

    const sourceRight = baseCard ? baseCard.getBoundingClientRect().right : dropRect.left - 16;
    const ratio = this.evaluation.totalSourceRows > 0
      ? this.evaluation.rows.length / this.evaluation.totalSourceRows
      : 1;

    this.renderer.setLinks({
      joinRibbons,
      pipelineStart: { x: sourceRight, y: dropRect.top + dropRect.height * 0.5 },
      pipelineEnd: { x: outRect.left, y: dropRect.top + dropRect.height * 0.5 },
      gatePoints,
      isPausedByError: Boolean(this.evaluation.error),
      isSolved: this.evaluation.matchesTarget,
      activeRowRatio: ratio,
    });
  }

  private startRenderLoop(): void {
    const tick = (now: number) => {
      const dt = this.lastTimestamp === 0 ? 0.016 : (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      if (!this.paused) {
        this.renderer.update(dt);
      }
      this.renderer.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private getSnapshot(): GameStateSnapshot {
    const challenge = this.getCurrentChallenge();
    return {
      screen: this.screen,
      score: this.score,
      lives: 3,
      challengeIndex: this.challengeIndex,
      challengeId: challenge.id,
      completedCount: this.completedIds.size,
      pipelineBlockIds: [...this.pipelineBlockIds],
      resultRowCount: this.evaluation.rows.length,
      hasError: Boolean(this.evaluation.error),
      isSolved: this.evaluation.matchesTarget,
      muted: this.sound.isMuted(),
      player: { x: this.challengeIndex, y: this.pipelineBlockIds.length },
    };
  }

  private registerWindowHandle(): void {
    const self = this;
    window.game = {
      get state(): GameStateSnapshot {
        return self.getSnapshot();
      },
      sim(seconds: number): void {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          self.renderer.update(dt);
        }
        self.renderer.render();
      },
      pause(): void {
        self.paused = true;
      },
      resume(): void {
        self.paused = false;
      },
      snapBlock(blockId: string): boolean {
        if (self.screen === 'title') {
          self.startGame();
        }
        return self.snapBlock(blockId);
      },
      removeBlockAt(index: number): void {
        self.removeBlockAt(index);
      },
      undo(): void {
        self.undo();
      },
      clearPipeline(): void {
        self.clearPipeline();
      },
      selectChallenge(index: number): void {
        if (self.screen === 'title') {
          self.startGame();
        }
        self.selectChallenge(index);
      },
      submitReport(): boolean {
        return self.openReportCard();
      },
    };
  }
}

document.addEventListener('DOMContentLoaded', () => {
  void document.fonts?.ready.catch(() => undefined);
  new EcoQueryApp();
});
