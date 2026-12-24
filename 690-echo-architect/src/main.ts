import { loadState, saveState, registerAutoSave } from '@pillowfort/web-kit/platform';
import type {
  AcousticAnalysis,
  ActivePulse,
  PanelType,
  PlacedPanel,
  SaveData,
  Vec2,
  VenueConfig,
} from './types';
import { PANEL_ORDER, PANEL_SPECS, VENUES } from './simulation/venues';
import {
  analyzeAcoustics,
  dist,
  panelEndpoints,
  pointInPolygon,
  pointToSegment,
  snapPanelToWall,
} from './simulation/acoustics';
import { BlueprintRenderer, type ViewportTransform } from './rendering/blueprintRenderer';
import { sound } from './audio';

const SAVE_KEY = 'echo_architect_save_v1';
const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  unlockedVenues: 1,
  venueStars: {},
  bestScores: {},
  lastVenueId: VENUES[0].id,
};

const PULSE_VISUAL_SPEED_MPS = 18.5; // Slow-mo readable acoustic propagation speed

class EchoArchitectApp {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new BlueprintRenderer();
  private tf: ViewportTransform;

  private screen: 'title' | 'playing' | 'gameover' = 'title';
  private paused = false;
  private timeSec = 0;
  private lastRafMs = 0;
  private titleAutoPulseTimer = 0;

  private saveData: SaveData = structuredClone(DEFAULT_SAVE);
  private venueIndex = 0;
  private venue: VenueConfig = VENUES[0];
  private panels: PlacedPanel[] = [];
  private nextPanelId = 1;
  private analysis: AcousticAnalysis;

  private selectedTool: PanelType = 'fabric';
  private selectedPanelId: string | null = null;
  private heatMapVisible = true;

  private pulse: ActivePulse = {
    id: 0,
    elapsedSec: 0,
    waveDistM: 0,
    maxDistM: 54,
    active: false,
  };

  // Pointer interaction state
  private dragMode: 'none' | 'move-panel' | 'rotate-panel' = 'none';
  private dragPanelId: string | null = null;
  private hoverWorld: Vec2 | null = null;

  // DOM elements
  private hudLayer = document.getElementById('hud-layer')!;
  private titleOverlay = document.getElementById('title-overlay')!;
  private venuesModal = document.getElementById('venues-modal')!;
  private helpModal = document.getElementById('help-modal')!;
  private victoryModal = document.getElementById('victory-modal')!;
  private selectionBar = document.getElementById('selection-bar')!;
  private toolPalette = document.getElementById('tool-palette')!;

  constructor() {
    const canvas = document.getElementById('blueprint-canvas') as HTMLCanvasElement | null;
    if (!canvas) throw new Error('Missing #blueprint-canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Missing 2D canvas context');
    this.canvas = canvas;
    this.ctx = ctx;

    this.tf = this.renderer.computeTransform(window.innerWidth, window.innerHeight, this.venue, true);
    this.analysis = analyzeAcoustics(this.venue, this.panels);

    this.buildToolPalette();
    this.bindUIEvents();
    this.bindCanvasEvents();
    this.bindKeyboardEvents();
    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());

    this.exposeWindowGame();
    void this.initAsync();

    // Kick off live ambient wave pulse on title screen
    this.firePulse(true);
    this.lastRafMs = performance.now();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  private async initAsync(): Promise<void> {
    await sound.preload();
    const raw = await loadState<Partial<SaveData>>(SAVE_KEY, DEFAULT_SAVE);
    if (raw && typeof raw === 'object') {
      this.saveData = {
        ...structuredClone(DEFAULT_SAVE),
        ...raw,
        unlockedVenues: Number.isFinite(raw.unlockedVenues)
          ? Math.max(1, Math.min(VENUES.length, Number(raw.unlockedVenues)))
          : 1,
        venueStars: raw.venueStars && typeof raw.venueStars === 'object' ? { ...raw.venueStars } : {},
        bestScores: raw.bestScores && typeof raw.bestScores === 'object' ? { ...raw.bestScores } : {},
      };
    }

    registerAutoSave(() => ({ [SAVE_KEY]: this.saveData }), { intervalMs: 12000, key: SAVE_KEY });

    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    this.updateMuteButton();
    this.updateHUD();
  }

  private handleResize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.tf = this.renderer.computeTransform(w, h, this.venue, this.screen === 'title');
  }

  private buildToolPalette(): void {
    this.toolPalette.innerHTML = '';
    for (let i = 0; i < PANEL_ORDER.length; i++) {
      const type = PANEL_ORDER[i];
      const spec = PANEL_SPECS[type];
      const btn = document.createElement('button');
      btn.className = `tool-card${type === this.selectedTool ? ' selected' : ''}`;
      btn.dataset.tool = type;
      btn.title = `${spec.name} (${i + 1}): ${spec.summary}`;
      btn.innerHTML = `
        <span class="tool-swatch" style="background:${spec.color}28; border-color:${spec.color}; color:${spec.accentColor};">${i + 1}</span>
        <span class="tool-info">
          <span class="tool-name">${spec.shortName}</span>
          <span class="tool-meta">${spec.badge}</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        sound.unlockAndStartBgm();
        sound.playClick();
        this.selectTool(type);
      });
      this.toolPalette.appendChild(btn);
    }
  }

  private selectTool(type: PanelType): void {
    this.selectedTool = type;
    this.selectedPanelId = null;
    this.toolPalette.querySelectorAll<HTMLButtonElement>('.tool-card').forEach((el) => {
      el.classList.toggle('selected', el.dataset.tool === type);
    });
    this.updateSelectionBar();
  }

  private bindUIEvents(): void {
    document.getElementById('btn-start')!.addEventListener('click', () => {
      sound.unlockAndStartBgm();
      sound.playClick();
      this.startPlaying(this.venueIndex);
    });

    document.getElementById('btn-title-venues')!.addEventListener('click', () => {
      sound.unlockAndStartBgm();
      sound.playClick();
      this.openVenuesModal();
    });

    document.getElementById('btn-heatmap')!.addEventListener('click', () => {
      sound.unlockAndStartBgm();
      sound.playClick();
      this.heatMapVisible = !this.heatMapVisible;
      document.getElementById('btn-heatmap')!.classList.toggle('active', this.heatMapVisible);
      this.syncWindowState();
    });

    document.getElementById('btn-venues')!.addEventListener('click', () => {
      sound.unlockAndStartBgm();
      sound.playClick();
      this.openVenuesModal();
    });

    document.getElementById('btn-close-venues')!.addEventListener('click', () => {
      sound.playClick();
      this.venuesModal.classList.add('hidden');
    });

    document.getElementById('btn-help')!.addEventListener('click', () => {
      sound.unlockAndStartBgm();
      sound.playClick();
      this.helpModal.classList.remove('hidden');
    });

    const closeHelp = () => {
      sound.playClick();
      this.helpModal.classList.add('hidden');
    };
    document.getElementById('btn-close-help')!.addEventListener('click', closeHelp);
    document.getElementById('btn-help-ok')!.addEventListener('click', closeHelp);

    document.getElementById('btn-mute')!.addEventListener('click', () => {
      sound.unlockAndStartBgm();
      sound.toggleMute();
      this.updateMuteButton();
    });

    document.getElementById('btn-clear')!.addEventListener('click', () => {
      sound.unlockAndStartBgm();
      sound.playRemove();
      this.clearPanels();
    });

    document.getElementById('btn-fire-pulse')!.addEventListener('click', () => {
      sound.unlockAndStartBgm();
      this.firePulse(false);
    });

    document.getElementById('btn-certify')!.addEventListener('click', () => {
      sound.unlockAndStartBgm();
      this.certifyVenue();
    });

    // Selection bar controls
    document.getElementById('sel-rot-ccw')!.addEventListener('click', () => {
      this.rotateSelectedPanel(-10);
    });
    document.getElementById('sel-rot-cw')!.addEventListener('click', () => {
      this.rotateSelectedPanel(10);
    });
    document.getElementById('sel-delete')!.addEventListener('click', () => {
      this.deleteSelectedPanel();
    });

    // Victory modal controls
    document.getElementById('btn-vic-replay')!.addEventListener('click', () => {
      sound.playClick();
      this.victoryModal.classList.add('hidden');
      this.screen = 'playing';
      this.syncWindowState();
    });

    document.getElementById('btn-vic-next')!.addEventListener('click', () => {
      sound.playClick();
      this.victoryModal.classList.add('hidden');
      const nextIdx = (this.venueIndex + 1) % VENUES.length;
      this.startPlaying(nextIdx);
    });
  }

  private bindKeyboardEvents(): void {
    window.addEventListener('keydown', (e) => {
      if (this.screen === 'title') {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          sound.unlockAndStartBgm();
          this.startPlaying(this.venueIndex);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        sound.unlockAndStartBgm();
        this.firePulse(false);
      } else if (e.key === 'h' || e.key === 'H') {
        this.heatMapVisible = !this.heatMapVisible;
        document.getElementById('btn-heatmap')!.classList.toggle('active', this.heatMapVisible);
        sound.playClick();
        this.syncWindowState();
      } else if (e.key === '1') {
        this.selectTool('fabric');
        sound.playClick();
      } else if (e.key === '2') {
        this.selectTool('diffuser');
        sound.playClick();
      } else if (e.key === '3') {
        this.selectTool('baffle');
        sound.playClick();
      } else if (e.key === '4') {
        this.selectTool('basstrap');
        sound.playClick();
      } else if (e.key === 'q' || e.key === 'Q') {
        this.rotateSelectedPanel(-8);
      } else if (e.key === 'e' || e.key === 'E') {
        this.rotateSelectedPanel(8);
      } else if (e.code === 'Delete' || e.code === 'Backspace') {
        if (this.selectedPanelId) {
          e.preventDefault();
          this.deleteSelectedPanel();
        }
      } else if (e.code === 'Escape') {
        this.selectedPanelId = null;
        this.updateSelectionBar();
        this.helpModal.classList.add('hidden');
        this.venuesModal.classList.add('hidden');
      }
    });
  }

  private bindCanvasEvents(): void {
    const getCanvasPos = (ev: PointerEvent): { sx: number; sy: number; world: Vec2 } => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = ev.clientX - rect.left;
      const sy = ev.clientY - rect.top;
      return { sx, sy, world: this.renderer.screenToWorld(sx, sy, this.tf) };
    };

    this.canvas.addEventListener('pointerdown', (ev) => {
      if (this.screen !== 'playing') return;
      sound.unlockAndStartBgm();

      const { sx, sy, world } = getCanvasPos(ev);

      // 1. Check rotation handle of currently selected panel
      if (this.selectedPanelId) {
        const sel = this.panels.find((p) => p.id === this.selectedPanelId);
        if (sel && PANEL_SPECS[sel.type].rotatable) {
          const center = this.renderer.worldToScreen(sel, this.tf);
          const handleDistPx = sel.lengthM * this.tf.scale * 0.5 + 22;
          const hx = center.x + Math.cos(sel.angleRad) * handleDistPx;
          const hy = center.y + Math.sin(sel.angleRad) * handleDistPx;
          if (Math.hypot(sx - hx, sy - hy) <= 20) {
            this.dragMode = 'rotate-panel';
            this.dragPanelId = sel.id;
            this.canvas.setPointerCapture(ev.pointerId);
            return;
          }
        }
      }

      // 2. Check clicking an existing panel to select / drag it
      const hitPanel = this.findPanelAtWorld(world);
      if (hitPanel) {
        this.selectedPanelId = hitPanel.id;
        this.dragMode = 'move-panel';
        this.dragPanelId = hitPanel.id;
        this.canvas.setPointerCapture(ev.pointerId);
        sound.playClick();
        this.updateSelectionBar();
        return;
      }

      // 3. Otherwise place a new panel of selectedTool
      const placed = this.placePanelAt(this.selectedTool, world.x, world.y);
      if (placed) {
        this.selectedPanelId = placed.id;
        this.dragMode = 'move-panel';
        this.dragPanelId = placed.id;
        this.canvas.setPointerCapture(ev.pointerId);
        this.updateSelectionBar();
      } else {
        this.selectedPanelId = null;
        this.updateSelectionBar();
      }
    });

    this.canvas.addEventListener('pointermove', (ev) => {
      if (this.screen !== 'playing') return;
      const { world } = getCanvasPos(ev);
      this.hoverWorld = world;

      if (this.dragMode === 'rotate-panel' && this.dragPanelId) {
        const p = this.panels.find((item) => item.id === this.dragPanelId);
        if (p) {
          const ang = Math.atan2(world.y - p.y, world.x - p.x);
          // Clamp baffle angle gently to [-75°, 75°]
          const deg = Math.max(-75, Math.min(75, (ang * 180) / Math.PI));
          p.angleRad = (deg * Math.PI) / 180;
          this.recomputeAcoustics();
        }
        return;
      }

      if (this.dragMode === 'move-panel' && this.dragPanelId) {
        const p = this.panels.find((item) => item.id === this.dragPanelId);
        if (p) {
          this.movePanelTo(p, world);
          this.recomputeAcoustics();
        }
      }
    });

    const endDrag = (ev: PointerEvent) => {
      if (this.dragMode !== 'none') {
        if (this.canvas.hasPointerCapture(ev.pointerId)) {
          this.canvas.releasePointerCapture(ev.pointerId);
        }
        this.dragMode = 'none';
        this.dragPanelId = null;
        this.firePulse(true);
      }
    };

    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener('pointerleave', () => {
      this.hoverWorld = null;
    });

    // Mouse wheel rotates selected baffle cleanly
    this.canvas.addEventListener(
      'wheel',
      (ev) => {
        if (this.screen !== 'playing' || !this.selectedPanelId) return;
        const p = this.panels.find((item) => item.id === this.selectedPanelId);
        if (p && PANEL_SPECS[p.type].rotatable) {
          ev.preventDefault();
          this.rotateSelectedPanel(ev.deltaY > 0 ? 6 : -6);
        }
      },
      { passive: false }
    );
  }

  private findPanelAtWorld(world: Vec2): PlacedPanel | null {
    let best: PlacedPanel | null = null;
    let bestDist = 0.95;
    for (const p of this.panels) {
      const { a, b } = panelEndpoints(p);
      const d = pointToSegment(world, a, b).dist;
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private movePanelTo(p: PlacedPanel, world: Vec2): void {
    const spec = PANEL_SPECS[p.type];
    if (spec.surfaceSnap) {
      const snapped = snapPanelToWall(this.venue, world, p.lengthM, 6.0);
      if (snapped) {
        p.x = snapped.x;
        p.y = snapped.y;
        p.angleRad = snapped.angleRad;
        p.wallId = snapped.wallId;
      }
    } else {
      // Ceiling baffle: keep inside auditorium upper/mid airspace
      const cx = Math.max(2.2, Math.min(this.venue.widthM - 2.2, world.x));
      const cy = Math.max(1.8, Math.min(this.venue.heightM - 3.0, world.y));
      if (pointInPolygon({ x: cx, y: cy }, this.venue.polygon)) {
        p.x = cx;
        p.y = cy;
      }
    }
  }

  private placePanelAt(
    type: PanelType,
    xM: number,
    yM: number,
    angleDeg?: number
  ): PlacedPanel | null {
    if (this.panels.length >= this.venue.budgetPanels) return null;
    const spec = PANEL_SPECS[type];

    let x = xM;
    let y = yM;
    let angleRad = ((angleDeg ?? (type === 'baffle' ? 14 : 0)) * Math.PI) / 180;
    let wallId: string | undefined;

    if (spec.surfaceSnap) {
      const snapped = snapPanelToWall(this.venue, { x: xM, y: yM }, spec.lengthM, 4.2);
      if (!snapped) return null;
      x = snapped.x;
      y = snapped.y;
      angleRad = snapped.angleRad;
      wallId = snapped.wallId;
    } else {
      x = Math.max(2.2, Math.min(this.venue.widthM - 2.2, xM));
      y = Math.max(1.8, Math.min(this.venue.heightM - 3.0, yM));
      if (!pointInPolygon({ x, y }, this.venue.polygon)) return null;
    }

    const panel: PlacedPanel = {
      id: `p_${this.nextPanelId++}`,
      type,
      x,
      y,
      angleRad,
      lengthM: spec.lengthM,
      wallId,
    };

    this.panels.push(panel);
    sound.playPlace();
    this.recomputeAcoustics();
    return panel;
  }

  private rotateSelectedPanel(deltaDeg: number): void {
    if (!this.selectedPanelId) return;
    const p = this.panels.find((item) => item.id === this.selectedPanelId);
    if (!p || !PANEL_SPECS[p.type].rotatable) return;
    const curDeg = (p.angleRad * 180) / Math.PI;
    const nextDeg = Math.max(-75, Math.min(75, curDeg + deltaDeg));
    p.angleRad = (nextDeg * Math.PI) / 180;
    sound.playRotate();
    this.recomputeAcoustics();
  }

  private deleteSelectedPanel(): void {
    if (!this.selectedPanelId) return;
    this.panels = this.panels.filter((p) => p.id !== this.selectedPanelId);
    this.selectedPanelId = null;
    sound.playRemove();
    this.updateSelectionBar();
    this.recomputeAcoustics();
  }

  private clearPanels(): void {
    this.panels = [];
    this.selectedPanelId = null;
    this.updateSelectionBar();
    this.recomputeAcoustics();
  }

  private recomputeAcoustics(): void {
    this.analysis = analyzeAcoustics(this.venue, this.panels);
    this.updateHUD();
    this.syncWindowState();
  }

  private startPlaying(index: number): void {
    const safeIndex = Math.max(0, Math.min(VENUES.length - 1, index));
    this.venueIndex = safeIndex;
    this.venue = VENUES[safeIndex];
    this.panels = [];
    this.selectedPanelId = null;
    this.screen = 'playing';

    this.titleOverlay.classList.add('hidden');
    this.venuesModal.classList.add('hidden');
    this.victoryModal.classList.add('hidden');
    this.hudLayer.classList.remove('hidden');

    this.tf = this.renderer.computeTransform(
      window.innerWidth,
      window.innerHeight,
      this.venue,
      false
    );
    this.updateSelectionBar();
    this.recomputeAcoustics();
    this.firePulse(false);
  }

  private firePulse(silent = false): void {
    this.pulse = {
      id: this.pulse.id + 1,
      elapsedSec: 0,
      waveDistM: 0,
      maxDistM: this.venue.widthM * 2.5,
      active: true,
    };
    if (!silent) {
      sound.playPulse();
      if (this.analysis.slapBackZones > 0) {
        setTimeout(() => sound.playEchoWarn(), 320);
      } else if (this.analysis.allTargetsMet) {
        setTimeout(() => sound.playClear(), 260);
      }
    }
    this.syncWindowState();
  }

  private certifyVenue(): boolean {
    if (!this.analysis.allTargetsMet) {
      sound.playEchoWarn();
      return false;
    }

    sound.playClear();
    const stars = Math.max(1, this.analysis.starsEarned);
    const prevStars = this.saveData.venueStars[this.venue.id] ?? 0;
    const prevScore = this.saveData.bestScores[this.venue.id] ?? 0;

    this.saveData.venueStars[this.venue.id] = Math.max(prevStars, stars);
    this.saveData.bestScores[this.venue.id] = Math.max(prevScore, this.analysis.overallScore);
    if (this.venueIndex + 1 >= this.saveData.unlockedVenues && this.venueIndex + 1 < VENUES.length) {
      this.saveData.unlockedVenues = this.venueIndex + 2;
    }
    this.saveData.lastVenueId = this.venue.id;
    void saveState(SAVE_KEY, this.saveData);

    // Populate Victory Modal
    document.getElementById('vic-title')!.textContent = `${this.venue.name} Certified!`;
    document.getElementById('vic-stars')!.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    document.getElementById('vic-summary')!.textContent =
      `Booked for: ${this.venue.bookingTitle} • Acoustic Score ${this.analysis.overallScore}/100`;

    const statsEl = document.getElementById('vic-stats')!;
    statsEl.innerHTML = `
      <div class="v-stat"><div class="v-stat-k">Reverb Time (RT60)</div><div class="v-stat-v">${this.analysis.rt60.toFixed(2)}s</div></div>
      <div class="v-stat"><div class="v-stat-k">Speech Clarity (C50)</div><div class="v-stat-v">${this.analysis.avgClarityPct}% (${this.analysis.avgC50Db >= 0 ? '+' : ''}${this.analysis.avgC50Db} dB)</div></div>
      <div class="v-stat"><div class="v-stat-k">Rumble Isolation</div><div class="v-stat-v">${this.analysis.rumbleDb} dB</div></div>
      <div class="v-stat"><div class="v-stat-k">Panels Installed</div><div class="v-stat-v">${this.panels.length} / ${this.venue.budgetPanels} (Par ${this.venue.parPanels})</div></div>
    `;

    const nextBtn = document.getElementById('btn-vic-next')!;
    nextBtn.textContent =
      this.venueIndex + 1 < VENUES.length ? 'NEXT COMMISSION →' : 'PLAY AGAIN (HALL 01)';

    this.victoryModal.classList.remove('hidden');
    this.syncWindowState();
    return true;
  }

  private openVenuesModal(): void {
    const list = document.getElementById('venue-list')!;
    list.innerHTML = '';

    for (const v of VENUES) {
      const unlocked = v.index < this.saveData.unlockedVenues;
      const stars = this.saveData.venueStars[v.id] ?? 0;
      const card = document.createElement('button');
      card.className = `venue-card${v.index === this.venueIndex ? ' current' : ''}${unlocked ? '' : ' locked'}`;
      card.disabled = !unlocked;
      card.innerHTML = `
        <div class="vc-top">
          <span class="venue-badge">${v.code}</span>
          <span class="vc-stars">${unlocked ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : 'LOCKED'}</span>
        </div>
        <div class="vc-name">${v.name}</div>
        <div class="vc-desc">${v.description}</div>
        <div class="vc-targets">RT60 ${v.targets.rt60Min}–${v.targets.rt60Max}s · Clarity ≥${v.targets.clarityMin}% · Rumble ≤${v.targets.maxRumbleDb} dB</div>
      `;
      if (unlocked) {
        card.addEventListener('click', () => {
          sound.playClick();
          this.startPlaying(v.index);
        });
      }
      list.appendChild(card);
    }

    this.venuesModal.classList.remove('hidden');
  }

  private updateSelectionBar(): void {
    const sel = this.selectedPanelId
      ? this.panels.find((p) => p.id === this.selectedPanelId)
      : null;

    if (!sel) {
      this.selectionBar.classList.remove('visible');
      return;
    }

    const spec = PANEL_SPECS[sel.type];
    document.getElementById('sel-name')!.textContent = spec.name;
    document.getElementById('sel-rot-ccw')!.style.display = spec.rotatable ? 'inline-block' : 'none';
    document.getElementById('sel-rot-cw')!.style.display = spec.rotatable ? 'inline-block' : 'none';
    this.selectionBar.classList.add('visible');
  }

  private updateMuteButton(): void {
    const btn = document.getElementById('btn-mute')!;
    btn.textContent = sound.isMuted() ? 'Muted' : 'SFX On';
    btn.classList.toggle('active', !sound.isMuted());
  }

  private updateHUD(): void {
    const a = this.analysis;
    const t = this.venue.targets;

    document.getElementById('hud-venue-badge')!.textContent = this.venue.code;
    document.getElementById('hud-venue-name')!.textContent = this.venue.name;
    document.getElementById('hud-venue-goal')!.textContent = this.venue.goalSummary;

    // RT60
    const rtBox = document.getElementById('metric-rt60')!;
    rtBox.className = `metric-box ${a.rt60Ok ? 'ok' : 'warn'}`;
    document.getElementById('val-rt60')!.textContent = `${a.rt60.toFixed(2)}s`;
    document.getElementById('tgt-rt60')!.textContent = `${t.rt60Min.toFixed(1)}–${t.rt60Max.toFixed(1)}s`;

    // Clarity
    const clBox = document.getElementById('metric-clarity')!;
    clBox.className = `metric-box ${a.clarityOk ? 'ok' : 'warn'}`;
    document.getElementById('val-clarity')!.textContent = `${a.avgClarityPct}%`;
    document.getElementById('tgt-clarity')!.textContent = `≥ ${t.clarityMin}%`;

    // Zones (Slap-back / Dead spots)
    const issueCount = a.slapBackZones + a.deadSpotZones;
    const znBox = document.getElementById('metric-issues')!;
    znBox.className = `metric-box ${a.zonesOk ? 'ok' : 'warn'}`;
    document.getElementById('val-issues')!.textContent =
      issueCount === 0
        ? 'Optimal'
        : `${a.slapBackZones > 0 ? `${a.slapBackZones} Echo` : ''}${a.slapBackZones > 0 && a.deadSpotZones > 0 ? ' · ' : ''}${a.deadSpotZones > 0 ? `${a.deadSpotZones} Dead` : ''}`;
    document.getElementById('tgt-issues')!.textContent = '0 Echo/Dead';

    // Rumble
    const rmBox = document.getElementById('metric-rumble')!;
    rmBox.className = `metric-box ${a.rumbleOk ? 'ok' : 'warn'}`;
    document.getElementById('val-rumble')!.textContent = `${a.rumbleDb} dB`;
    document.getElementById('tgt-rumble')!.textContent = `≤ ${t.maxRumbleDb} dB`;

    // Budget
    document.getElementById('val-budget')!.textContent =
      `${this.panels.length} / ${this.venue.budgetPanels}`;

    // Certify CTA
    const certBtn = document.getElementById('btn-certify')!;
    certBtn.classList.toggle('locked', !a.allTargetsMet);
    certBtn.textContent = a.allTargetsMet ? '★ CERTIFY HALL' : '★ CERTIFY';
  }

  private getHoverGhost(): {
    type: PanelType;
    x: number;
    y: number;
    angleRad: number;
    valid: boolean;
  } | null {
    if (!this.hoverWorld || this.dragMode !== 'none' || this.screen !== 'playing') return null;
    if (this.panels.length >= this.venue.budgetPanels) return null;
    if (this.findPanelAtWorld(this.hoverWorld)) return null;

    const spec = PANEL_SPECS[this.selectedTool];
    if (spec.surfaceSnap) {
      const snapped = snapPanelToWall(this.venue, this.hoverWorld, spec.lengthM, 4.0);
      if (!snapped) return null;
      return {
        type: this.selectedTool,
        x: snapped.x,
        y: snapped.y,
        angleRad: snapped.angleRad,
        valid: true,
      };
    } else {
      const inside = pointInPolygon(this.hoverWorld, this.venue.polygon);
      if (!inside) return null;
      return {
        type: this.selectedTool,
        x: this.hoverWorld.x,
        y: this.hoverWorld.y,
        angleRad: (14 * Math.PI) / 180,
        valid: true,
      };
    }
  }

  private step(dt: number): void {
    const clampedDt = Math.min(0.1, Math.max(0, dt));
    this.timeSec += clampedDt;

    if (this.pulse.active) {
      this.pulse.elapsedSec += clampedDt;
      this.pulse.waveDistM = this.pulse.elapsedSec * PULSE_VISUAL_SPEED_MPS;
      if (this.pulse.waveDistM > this.pulse.maxDistM) {
        this.pulse.active = false;
      }
    }

    if (this.screen === 'title') {
      this.titleAutoPulseTimer += clampedDt;
      if (this.titleAutoPulseTimer >= 3.2) {
        this.titleAutoPulseTimer = 0;
        this.firePulse(true);
      }
    }
  }

  private renderFrame(): void {
    this.renderer.render(this.ctx, this.tf, {
      venue: this.venue,
      panels: this.panels,
      analysis: this.analysis,
      pulse: this.pulse,
      timeSec: this.timeSec,
      heatMapVisible: this.heatMapVisible,
      selectedPanelId: this.selectedPanelId,
      hoverGhost: this.getHoverGhost(),
      isTitleMode: this.screen === 'title',
    });
  }

  private loop(nowMs: number): void {
    const dt = (nowMs - this.lastRafMs) / 1000;
    this.lastRafMs = nowMs;
    if (!this.paused) {
      this.step(dt);
    }
    this.renderFrame();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  private syncWindowState(): void {
    if (!window.game) return;
    window.game.state.screen = this.screen;
    window.game.state.score = this.analysis.overallScore;
    window.game.state.venueId = this.venue.id;
    window.game.state.venueIndex = this.venueIndex;
    window.game.state.panelCount = this.panels.length;
    window.game.state.rt60 = this.analysis.rt60;
    window.game.state.clarityPct = this.analysis.avgClarityPct;
    window.game.state.rumbleDb = this.analysis.rumbleDb;
    window.game.state.slapBackZones = this.analysis.slapBackZones;
    window.game.state.deadSpotZones = this.analysis.deadSpotZones;
    window.game.state.allTargetsMet = this.analysis.allTargetsMet;
    window.game.state.heatMapVisible = this.heatMapVisible;
    window.game.state.pulseActive = this.pulse.active;
    window.game.state.player = {
      x: this.venue.stageSource.x,
      y: this.venue.stageSource.y,
    };
  }

  private exposeWindowGame(): void {
    window.game = {
      state: {
        screen: this.screen,
        score: this.analysis.overallScore,
        lives: 3,
        venueId: this.venue.id,
        venueIndex: this.venueIndex,
        panelCount: this.panels.length,
        rt60: this.analysis.rt60,
        clarityPct: this.analysis.avgClarityPct,
        rumbleDb: this.analysis.rumbleDb,
        slapBackZones: this.analysis.slapBackZones,
        deadSpotZones: this.analysis.deadSpotZones,
        allTargetsMet: this.analysis.allTargetsMet,
        heatMapVisible: this.heatMapVisible,
        pulseActive: this.pulse.active,
        player: { x: this.venue.stageSource.x, y: this.venue.stageSource.y },
      },
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.step(dt);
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
      firePulse: () => {
        this.firePulse(true);
      },
      loadVenue: (index: number) => {
        this.startPlaying(index);
      },
      placePanel: (type: PanelType, xM: number, yM: number, angleDeg?: number) => {
        return this.placePanelAt(type, xM, yM, angleDeg) !== null;
      },
      clearPanels: () => {
        this.clearPanels();
      },
      certify: () => {
        return this.certifyVenue();
      },
    };
  }
}

new EchoArchitectApp();
