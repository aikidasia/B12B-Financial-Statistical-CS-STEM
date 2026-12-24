import { evaluateSetupChecks } from './levels';
import {
  GameScreen,
  HeaterState,
  LevelConfig,
  LevelPhase,
  PlotState,
  ToolMode,
  TrialResult,
} from './types';

export interface UIState {
  screen: GameScreen;
  level: LevelConfig;
  phase: LevelPhase;
  plots: PlotState[];
  activeTool: ToolMode;
  blindEnabled: boolean;
  score: number;
  muted: boolean;
  diagnoseFeedback: string;
  wrongChoiceIds: string[];
  trialProgress: number; // 0..1
  activeFrostRows: number[];
  warningFrostRows: number[];
  heaters: HeaterState[];
  result: TrialResult | null;
  harvestedCount: number;
  totalFestivalPlants: number;
}

export interface UIHandlers {
  onStartGame: () => void;
  onSelectChoice: (choiceId: string) => void;
  onSelectTool: (tool: ToolMode) => void;
  onToggleBlind: () => void;
  onAutoBlock: () => void;
  onRandomize: () => void;
  onRunTrial: () => void;
  onActivateHeater: (row: number) => void;
  onRetrySetup: () => void;
  onNextLevel: () => void;
  onEnterFestival: () => void;
  onPlayAgain: () => void;
  onToggleMute: () => void;
}

export class LabUI {
  private root: HTMLElement;
  private handlers: UIHandlers;
  private lastRenderKey = '';

  constructor(root: HTMLElement, handlers: UIHandlers) {
    this.root = root;
    this.handlers = handlers;
  }

  render(state: UIState, force = false): void {
    // Fast structural key to avoid re-creating DOM while dragging/clicking at 60Hz
    const heaterKey = state.heaters
      .map((h) => `${h.row}:${Math.ceil(h.activeRemaining)}:${Math.ceil(h.cooldownRemaining)}`)
      .join(',');
    const plotKey = state.plots.map((p) => `${p.assignment[0]}${p.block}${p.frozen ? 'F' : ''}`).join('');
    const key = [
      state.screen,
      state.level.index,
      state.phase,
      state.activeTool,
      state.blindEnabled,
      state.score,
      state.muted,
      state.diagnoseFeedback,
      state.wrongChoiceIds.join(','),
      Math.round(state.trialProgress * 25),
      state.activeFrostRows.join(','),
      state.warningFrostRows.join(','),
      heaterKey,
      plotKey,
      state.harvestedCount,
      state.result ? `${state.result.valid}:${state.result.bioMean}` : 'none',
    ].join('|');

    if (!force && key === this.lastRenderKey) return;
    this.lastRenderKey = key;

    if (state.screen === 'title') {
      this.renderTitle();
      return;
    }

    if (state.screen === 'festival') {
      this.renderFestival(state);
      return;
    }

    this.renderPlaying(state);
  }

  private renderTitle(): void {
    this.root.innerHTML = `
      <div class="title-overlay">
        <div class="title-plaque">
          <div class="title-badge">Botanical &amp; Clinical Trial Lab</div>
          <h1 class="title-heading">BLIND PLOT TRIALS</h1>
          <p class="title-sub">
            Prove whether the new <strong>Bio-Fertilizer</strong> truly boosts crop yield.
            Spot hidden confounders, wire double-blind placebo controls, block by sunlight &amp; soil,
            and shield delicate mutant petals from frost!
          </p>
          <div class="title-pills">
            <span class="title-pill">1. Spot Confounders</span>
            <span class="title-pill">2. Double-Blind Placebo</span>
            <span class="title-pill">3. Block &amp; Replicate</span>
            <span class="title-pill">4. Frost Heaters</span>
          </div>
          <button id="btn-start-game" class="btn-primary interactive" type="button">
            START TRIALS
          </button>
        </div>
      </div>
    `;
    const btn = this.root.querySelector<HTMLButtonElement>('#btn-start-game');
    btn?.addEventListener('click', () => this.handlers.onStartGame());
  }

  private renderFestival(state: UIState): void {
    const muteLabel = state.muted ? 'SFX: OFF' : 'SFX: ON';
    const allDone = state.harvestedCount >= state.totalFestivalPlants;
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-title-group interactive">
          <span class="hud-level-tag">CAUSATION PROVEN</span>
          <span class="hud-level-name">Mutant Crop Festival</span>
        </div>
        <div class="hud-controls interactive">
          <div class="hud-score-pill">SCORE ${state.score}</div>
          <button id="btn-mute" class="btn-icon" type="button">${muteLabel}</button>
        </div>
      </div>
      <div class="festival-banner interactive">
        <div>
          <h2 class="festival-title">CROP FESTIVAL CELEBRATION!</h2>
          <p class="festival-sub">
            ${
              allDone
                ? 'All 12 Mutant Super-Plants harvested! Bio-Fertilizer causation verified (p < 0.001).'
                : `Tap radiant mutant super-plants in the greenhouse to harvest! (${state.harvestedCount}/${state.totalFestivalPlants} harvested)`
            }
          </p>
        </div>
      </div>
      <div class="festival-footer interactive">
        <span style="font-family:var(--font-display);font-size:15px;color:var(--teal-deep);">
          4/4 Trials Validated &bull; Harvested ${state.harvestedCount}/${state.totalFestivalPlants}
        </span>
        <button id="btn-play-again" class="btn-primary" type="button" style="padding:8px 18px;font-size:15px;min-height:44px;">
          PLAY AGAIN
        </button>
      </div>
    `;
    this.root.querySelector('#btn-mute')?.addEventListener('click', () => this.handlers.onToggleMute());
    this.root.querySelector('#btn-play-again')?.addEventListener('click', () => this.handlers.onPlayAgain());
  }

  private renderPlaying(state: UIState): void {
    const muteLabel = state.muted ? 'SFX: OFF' : 'SFX: ON';
    let hintText = state.level.setupHint;
    if (state.phase === 'diagnose') {
      hintText = 'Inspect the greenhouse plots, then identify the hidden confounder on the right board.';
    } else if (state.phase === 'running') {
      hintText = state.level.hasFrost
        ? 'FROST WATCH: Tap Row Heaters (on board or in greenhouse) when icy warnings flash!'
        : 'Running randomized trial... Collecting yield measurements across all plots.';
    } else if (state.phase === 'results' && state.result) {
      hintText = state.result.valid
        ? 'Valid causal evidence recorded! Advance to the next lab trial.'
        : 'Trial was confounded or invalid — inspect the report and refine your design.';
    }

    let panelHtml = '';
    if (state.phase === 'diagnose') {
      panelHtml = this.buildDiagnosePanel(state);
    } else if (state.phase === 'setup') {
      panelHtml = this.buildSetupPanel(state);
    } else if (state.phase === 'running') {
      panelHtml = this.buildRunningPanel(state);
    } else if (state.phase === 'results' && state.result) {
      panelHtml = this.buildResultsPanel(state, state.result);
    }

    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-title-group interactive">
          <span class="hud-level-tag">${state.level.shortTitle}</span>
          <span class="hud-level-name">${state.level.title}</span>
        </div>
        <div class="hud-hint-bar">
          <strong>STEP:</strong> ${hintText}
        </div>
        <div class="hud-controls interactive">
          <div class="hud-score-pill">SCORE ${state.score}</div>
          <button id="btn-mute" class="btn-icon" type="button">${muteLabel}</button>
        </div>
      </div>
      <div class="hud-body">
        <aside class="board-panel interactive">
          ${panelHtml}
        </aside>
      </div>
    `;

    this.bindPlayingEvents(state);
  }

  private buildDiagnosePanel(state: UIState): string {
    const choicesHtml = state.level.choices
      .map((c) => {
        const isWrong = state.wrongChoiceIds.includes(c.id);
        return `
          <button class="choice-btn ${isWrong ? 'wrong' : ''}" data-choice="${c.id}" type="button">
            ${c.text}
          </button>
        `;
      })
      .join('');

    const fbHtml = state.diagnoseFeedback
      ? `<div class="feedback-note">${state.diagnoseFeedback}</div>`
      : '';

    return `
      <h2 class="panel-heading">
        <span>Spot the Confounder</span>
        <span style="font-size:12px;color:var(--amber);">DIAGNOSTIC</span>
      </h2>
      <div class="claim-box">
        <strong>Naive Claim Under Review</strong>
        ${state.level.naiveClaim}
      </div>
      <p class="panel-desc">${state.level.diagnosePrompt}</p>
      <div class="choice-list">
        ${choicesHtml}
      </div>
      ${fbHtml}
    `;
  }

  private buildSetupPanel(state: UIState): string {
    const lvl = state.level;
    const checks = evaluateSetupChecks(lvl, state.plots, state.blindEnabled);
    const bioCount = state.plots.filter((p) => p.assignment === 'bio').length;
    const ctrlCount = state.plots.filter(
      (p) => p.assignment === (lvl.requiresPlacebo ? 'placebo' : 'control')
    ).length;

    const ctrlTool: ToolMode = lvl.requiresPlacebo ? 'placebo' : 'control';
    const ctrlLabel = lvl.requiresPlacebo ? `Placebo (${ctrlCount})` : `Control (${ctrlCount})`;

    const blockToolsHtml = lvl.requiresBlocking
      ? `
        <div>
          <div class="tool-section-label">1. Homogeneous Blocks (Tap Plots or Auto)</div>
          <div class="tool-grid three">
            <button class="tool-btn ${state.activeTool === 'blockA' ? 'active' : ''}" data-tool="blockA" type="button">
              <span class="tool-dot" style="background:#f59e0b"></span>Blk A
            </button>
            <button class="tool-btn ${state.activeTool === 'blockB' ? 'active' : ''}" data-tool="blockB" type="button">
              <span class="tool-dot" style="background:#0ea5e9"></span>Blk B
            </button>
            <button class="tool-btn ${state.activeTool === 'blockC' ? 'active' : ''}" data-tool="blockC" type="button">
              <span class="tool-dot" style="background:#a855f7"></span>Blk C
            </button>
          </div>
          <button id="btn-auto-block" class="btn-secondary" type="button" style="width:100%;margin-top:6px;">
            Auto-Block by Sun &amp; Soil
          </button>
        </div>
      `
      : '';

    const blindToggleHtml = lvl.requiresBlinding
      ? `
        <button id="btn-toggle-blind" class="toggle-row ${state.blindEnabled ? 'active' : ''}" type="button">
          <span class="toggle-label">Double-Blind Coding</span>
          <span class="toggle-pill">${state.blindEnabled ? 'BLIND ON' : 'OFF'}</span>
        </button>
      `
      : '';

    const checkRow = (done: boolean, label: string) => `
      <div class="check-item ${done ? 'done' : ''}">
        <span class="check-badge">${done ? '✓' : '·'}</span>
        <span>${label}</span>
      </div>
    `;

    const checklistHtml = `
      <div class="checklist">
        ${lvl.requiresBlocking ? checkRow(checks.blocksHomogeneous, 'Homogeneous Sun+Soil Blocks (A, B, C)') : ''}
        ${lvl.requiresPlacebo ? checkRow(checks.placeboUsed, 'Placebo Mist Control Group Assigned') : ''}
        ${lvl.requiresBlinding ? checkRow(checks.blinded, 'Double-Blind Coding Enabled') : ''}
        ${checkRow(checks.randomizedOrBalanced, 'Balanced / Randomized Across Zones')}
        ${checkRow(checks.replicated, `Replication (≥${lvl.minReplicatesPerGroup} plots/group${lvl.requiresBlocking ? '/block' : ''})`)}
      </div>
    `;

    const canRun = bioCount > 0 && ctrlCount > 0;

    return `
      <h2 class="panel-heading">
        <span>Assignment Board</span>
        <span style="font-size:12px;color:var(--teal-bright);">${lvl.conceptTag}</span>
      </h2>
      ${blockToolsHtml}
      <div>
        <div class="tool-section-label">${lvl.requiresBlocking ? '2. ' : ''}Tap Plots to Assign Group</div>
        <div class="tool-grid">
          <button class="tool-btn ${state.activeTool === 'bio' ? 'active' : ''}" data-tool="bio" type="button">
            <span class="tool-dot" style="background:#10b981"></span>Bio-Fert (${bioCount})
          </button>
          <button class="tool-btn ${state.activeTool === ctrlTool ? 'active' : ''}" data-tool="${ctrlTool}" type="button">
            <span class="tool-dot" style="background:${lvl.requiresPlacebo ? '#0284c7' : '#64748b'}"></span>${ctrlLabel}
          </button>
        </div>
      </div>
      ${blindToggleHtml}
      ${checklistHtml}
      <div class="action-row">
        <button id="btn-randomize" class="btn-secondary" type="button">
          Randomize
        </button>
        <button id="btn-run-trial" class="btn-primary" type="button" ${canRun ? '' : 'disabled'} style="padding:10px 14px;font-size:15px;">
          Run Trial
        </button>
      </div>
    `;
  }

  private buildRunningPanel(state: UIState): string {
    const pct = Math.min(100, Math.round(state.trialProgress * 100));
    let frostHtml = '';

    if (state.level.hasFrost) {
      const hasDanger = state.activeFrostRows.length > 0;
      const hasWarn = state.warningFrostRows.length > 0;
      const alertText = hasDanger
        ? `FROST WAVE ACTIVE on Row ${state.activeFrostRows.map((r) => r + 1).join(', ')}! Activate Heater NOW!`
        : hasWarn
          ? `Frost Incoming on Row ${state.warningFrostRows.map((r) => r + 1).join(', ')} — get ready!`
          : 'Greenhouse temperature stable. Watch for frost alerts!';

      const heaterBtns = state.heaters
        .map((h) => {
          const isHot = h.activeRemaining > 0;
          const onCd = !isHot && h.cooldownRemaining > 0;
          const status = isHot
            ? `WARM (${h.activeRemaining.toFixed(1)}s)`
            : onCd
              ? `COOLING (${h.cooldownRemaining.toFixed(1)}s)`
              : 'ACTIVATE';
          return `
            <button class="heater-btn ${isHot ? 'hot' : ''}" data-heater-row="${h.row}" type="button" ${isHot || onCd ? 'disabled' : ''}>
              <span>Row ${h.row + 1} Heater</span>
              <span>${status}</span>
            </button>
          `;
        })
        .join('');

      frostHtml = `
        <div class="frost-alert ${hasDanger ? 'danger' : ''}">
          <strong>Thermal Defense</strong><br />
          ${alertText}
        </div>
        <div class="heater-btn-list">
          ${heaterBtns}
        </div>
      `;
    } else {
      frostHtml = `
        <p class="panel-desc">
          ${state.blindEnabled ? 'Double-Blind misting protocol active — evaluators cannot see group labels.' : 'Applying assigned treatments and measuring botanical growth...'}
        </p>
      `;
    }

    return `
      <h2 class="panel-heading">
        <span>Live Trial Simulation</span>
        <span style="font-size:13px;color:var(--emerald);">${pct}%</span>
      </h2>
      <div class="progress-track">
        <div class="progress-fill" style="width:${pct}%"></div>
      </div>
      ${frostHtml}
    `;
  }

  private buildResultsPanel(state: UIState, res: TrialResult): string {
    const maxYield = Math.max(18, res.bioMean, res.controlMean);
    const bioPct = Math.round((res.bioMean / maxYield) * 100);
    const ctrlPct = Math.round((res.controlMean / maxYield) * 100);
    const ctrlName = state.level.requiresPlacebo ? 'Placebo Mist' : 'Control';
    const isFinal = state.level.index === 3;
    const pText = res.pValue < 0.001 ? 'p < 0.001' : `p = ${res.pValue.toFixed(3)}`;

    const ctaHtml = res.valid
      ? isFinal
        ? `<button id="btn-festival" class="btn-primary" type="button" style="width:100%;font-size:15px;">ENTER CROP FESTIVAL!</button>`
        : `<button id="btn-next-level" class="btn-primary" type="button" style="width:100%;font-size:15px;">NEXT TRIAL &rarr;</button>`
      : `<button id="btn-retry-setup" class="btn-primary" type="button" style="width:100%;font-size:15px;">REFINE DESIGN</button>`;

    return `
      <h2 class="panel-heading">
        <span>Trial Data Report</span>
        <span style="font-size:12px;color:${res.valid ? 'var(--emerald)' : 'var(--crimson)'};">${res.valid ? 'VALID' : 'INVALID'}</span>
      </h2>
      <div class="chart-card">
        <div class="bar-row">
          <div class="bar-header">
            <span>Bio-Fertilizer Mean</span>
            <span style="color:var(--emerald);">${res.bioMean.toFixed(1)} kg</span>
          </div>
          <div class="bar-track"><div class="bar-fill bio" style="width:${bioPct}%"></div></div>
        </div>
        <div class="bar-row">
          <div class="bar-header">
            <span>${ctrlName} Mean</span>
            <span style="color:var(--sky);">${res.controlMean.toFixed(1)} kg</span>
          </div>
          <div class="bar-track"><div class="bar-fill ${state.level.requiresPlacebo ? 'placebo' : 'ctrl'}" style="width:${ctrlPct}%"></div></div>
        </div>
      </div>
      <div class="stat-grid">
        <div class="stat-box">
          <div class="stat-label">Yield Lift</div>
          <div class="stat-val">${res.diffKg >= 0 ? '+' : ''}${res.diffKg.toFixed(1)} kg</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Significance</div>
          <div class="stat-val">${pText}</div>
        </div>
      </div>
      <div class="verdict-banner ${res.valid ? 'valid' : 'invalid'}">
        <div class="verdict-title">${res.verdictTitle}</div>
        <div>${res.verdictReason}</div>
      </div>
      <div class="action-row">
        ${ctaHtml}
      </div>
    `;
  }

  private bindPlayingEvents(_state: UIState): void {
    this.root.querySelector('#btn-mute')?.addEventListener('click', () => this.handlers.onToggleMute());

    this.root.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.choice;
        if (id) this.handlers.onSelectChoice(id);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.tool as ToolMode | undefined;
        if (t) this.handlers.onSelectTool(t);
      });
    });

    this.root.querySelector('#btn-toggle-blind')?.addEventListener('click', () => this.handlers.onToggleBlind());
    this.root.querySelector('#btn-auto-block')?.addEventListener('click', () => this.handlers.onAutoBlock());
    this.root.querySelector('#btn-randomize')?.addEventListener('click', () => this.handlers.onRandomize());
    this.root.querySelector('#btn-run-trial')?.addEventListener('click', () => this.handlers.onRunTrial());
    this.root.querySelector('#btn-retry-setup')?.addEventListener('click', () => this.handlers.onRetrySetup());
    this.root.querySelector('#btn-next-level')?.addEventListener('click', () => this.handlers.onNextLevel());
    this.root.querySelector('#btn-festival')?.addEventListener('click', () => this.handlers.onEnterFestival());

    this.root.querySelectorAll<HTMLButtonElement>('[data-heater-row]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = Number(btn.dataset.heaterRow);
        if (!Number.isNaN(row)) this.handlers.onActivateHeater(row);
      });
    });
  }
}
