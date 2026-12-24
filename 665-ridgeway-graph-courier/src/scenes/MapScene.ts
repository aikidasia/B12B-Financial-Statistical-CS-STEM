import Phaser from 'phaser';
import type { AudioManager } from '@pillowfort/web-kit/audio';
import { LEVELS } from '../levels';
import {
  analyzeEuler,
  computeFrontier,
  getEdgeOtherNode,
  getIncidentUncrossedEdges,
  isEdgeBlocked,
  reconstructShortestPath,
} from '../graphLogic';
import type {
  EdgeDef,
  EulerAnalysis,
  FrontierState,
  GamePhase,
  GameStateSnapshot,
  LevelDef,
  NodeDef,
} from '../types';
import type { HudController } from '../ui';

interface ScreenPoint {
  x: number;
  y: number;
}

interface NodeVisual {
  def: NodeDef;
  container: Phaser.GameObjects.Container;
  padSprite: Phaser.GameObjects.Image;
  letterText: Phaser.GameObjects.Text;
  nameText: Phaser.GameObjects.Text;
  badgeBg: Phaser.GameObjects.Graphics;
  badgeText: Phaser.GameObjects.Text;
  tagText: Phaser.GameObjects.Text;
}

interface EdgeVisual {
  def: EdgeDef;
  pillContainer: Phaser.GameObjects.Container;
  pillBg: Phaser.GameObjects.Graphics;
  pillText: Phaser.GameObjects.Text;
}

interface FloatingPopup {
  text: Phaser.GameObjects.Text;
  elapsed: number;
  duration: number;
  startY: number;
}

export class MapScene extends Phaser.Scene {
  private audio!: AudioManager;
  private hud!: HudController;

  private bgImage!: Phaser.GameObjects.Image;
  private ambientGfx!: Phaser.GameObjects.Graphics;
  private edgeGfx!: Phaser.GameObjects.Graphics;
  private nodeRingGfx!: Phaser.GameObjects.Graphics;
  private trailGfx!: Phaser.GameObjects.Graphics;

  private supplyDrone!: Phaser.GameObjects.Image;
  private inspectionDrone!: Phaser.GameObjects.Image;

  private nodeVisuals = new Map<string, NodeVisual>();
  private edgeVisuals = new Map<string, EdgeVisual>();
  private popups: FloatingPopup[] = [];

  // Run state
  private phase: GamePhase = 'title';
  private levelIndex = 0;
  private score = 0;
  private battery = 100;
  private simTime = 0;

  // Phase 1: Dijkstra state
  private settledDistances = new Map<string, number>();
  private parentNodeMap = new Map<string, string>();
  private parentEdgeMap = new Map<string, string>();
  private clearedEdgeIds = new Set<string>();
  private frontier: FrontierState = {
    entries: new Map(),
    minDistance: Infinity,
    optimalFrontierIds: new Set(),
  };
  private shortestPathNodeIds: string[] = [];
  private shortestPathCost = 0;

  // Drone flight animation state (simulated cleanly in update/sim)
  private flyPath: ScreenPoint[] = [];
  private flySegmentIndex = 0;
  private flySegmentProgress = 0;
  private flyTrailPoints: ScreenPoint[] = [];
  private flyCompleteDelay = 0;
  private activeFlyType: 'none' | 'dijkstra' | 'euler' = 'none';

  // Phase 2: Euler state
  private eulerInfo!: EulerAnalysis;
  private eulerCurrentNodeId: string | null = null;
  private crossedEdgeIds = new Set<string>();
  private eulerStepHistory: Array<{ edgeId: string; fromNode: string }> = [];

  // Layout bounds
  private playRect = { x: 80, y: 90, w: 1120, h: 520 };
  private nodeScale = 0.25;
  private droneScale = 0.22;

  constructor() {
    super('MapScene');
  }

  setServices(audio: AudioManager, hud: HudController): void {
    this.audio = audio;
    this.hud = hud;
  }

  init(): void {
    this.simTime = 0;
    this.activeFlyType = 'none';
    this.flyPath = [];
    this.flyTrailPoints = [];
    this.popups = [];
  }

  preload(): void {
    this.load.image('topo_map', 'assets/backgrounds/topo_map.png');
    this.load.image('supply_drone', 'assets/sprites/supply_drone.png');
    this.load.image('inspection_drone', 'assets/sprites/inspection_drone.png');
    this.load.image('hub_pad', 'assets/sprites/hub_pad.png');
    this.load.image('village_pad', 'assets/sprites/village_pad.png');
  }

  create(): void {
    this.bgImage = this.add.image(0, 0, 'topo_map').setOrigin(0.5, 0.5).setDepth(0);
    this.ambientGfx = this.add.graphics().setDepth(1);
    this.edgeGfx = this.add.graphics().setDepth(3);
    this.trailGfx = this.add.graphics().setDepth(4);
    this.nodeRingGfx = this.add.graphics().setDepth(5);

    this.supplyDrone = this.add
      .image(0, 0, 'supply_drone')
      .setOrigin(0.5, 0.5)
      .setDepth(20)
      .setVisible(false);

    this.inspectionDrone = this.add
      .image(0, 0, 'inspection_drone')
      .setOrigin(0.5, 0.5)
      .setDepth(21)
      .setVisible(false);

    // Build initial preview network behind title screen
    this.loadLevelState(0, true);
    this.handleResize();

    this.scale.on('resize', this.handleResize, this);
    this.input.on('pointerdown', this.handlePointerDown, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
      this.input.off('pointerdown', this.handlePointerDown, this);
    });

    this.hud.setReady();
    this.hud.showTitle();
  }

  get currentLevel(): LevelDef {
    return LEVELS[this.levelIndex] ?? LEVELS[0];
  }

  private toScreen(nx: number, ny: number): ScreenPoint {
    return {
      x: this.playRect.x + nx * this.playRect.w,
      y: this.playRect.y + ny * this.playRect.h,
    };
  }

  private computeLayout(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    // Cover background proportionally
    const bgTex = this.textures.get('topo_map').getSourceImage();
    const bgW = bgTex ? bgTex.width : 2048;
    const bgH = bgTex ? bgTex.height : 1024;
    const coverScale = Math.max(w / bgW, h / bgH);
    this.bgImage.setPosition(w / 2, h / 2).setScale(coverScale);

    // Reserve safe HUD top & bottom zones
    const compact = h < 480 || w < 860;
    const topPad = compact ? 76 : 76;
    const bottomPad = compact ? 72 : 96;
    const sidePad = compact ? 22 : 44;

    const availW = Math.max(240, w - sidePad * 2);
    const availH = Math.max(180, h - topPad - bottomPad);

    this.playRect = {
      x: sidePad,
      y: topPad,
      w: availW,
      h: availH,
    };

    const minDim = Math.min(availW, availH);
    this.nodeScale = Phaser.Math.Clamp(minDim / 2250, 0.17, 0.27);
    this.droneScale = Phaser.Math.Clamp(minDim / 2450, 0.16, 0.25);
  }

  private handleResize(): void {
    this.computeLayout();
    this.repositionEntities();
    this.redrawGraph();
  }

  public startNewCampaign(): void {
    this.score = 0;
    this.audio.unlock();
    this.audio.playBgm('bgm', { loop: true, volume: 0.36 });
    this.audio.playSfx('select');
    this.hud.showGameplay();
    this.loadLevelState(0, false);
  }

  public startLevel(index: number): void {
    const clamped = Phaser.Math.Clamp(index, 0, LEVELS.length - 1);
    this.hud.showGameplay();
    this.hud.hideModal();
    this.loadLevelState(clamped, false);
  }

  public restartCurrentLevel(): void {
    this.audio.playSfx('select');
    this.hud.hideModal();
    this.hud.showGameplay();
    this.loadLevelState(this.levelIndex, false);
  }

  public nextLevel(): void {
    this.audio.playSfx('select');
    if (this.levelIndex + 1 < LEVELS.length) {
      this.startLevel(this.levelIndex + 1);
    } else {
      this.startNewCampaign();
    }
  }

  private clearGraphVisuals(): void {
    for (const nv of this.nodeVisuals.values()) {
      nv.container.destroy(true);
    }
    this.nodeVisuals.clear();

    for (const ev of this.edgeVisuals.values()) {
      ev.pillContainer.destroy(true);
    }
    this.edgeVisuals.clear();

    for (const p of this.popups) {
      p.text.destroy();
    }
    this.popups = [];
  }

  private loadLevelState(index: number, isTitlePreview: boolean): void {
    this.levelIndex = index;
    const level = this.currentLevel;

    this.phase = isTitlePreview ? 'title' : 'dijkstra';
    this.battery = level.startBattery;
    this.settledDistances.clear();
    this.parentNodeMap.clear();
    this.parentEdgeMap.clear();
    this.clearedEdgeIds.clear();
    this.shortestPathNodeIds = [];
    this.shortestPathCost = 0;

    this.activeFlyType = 'none';
    this.flyPath = [];
    this.flyTrailPoints = [];
    this.flyCompleteDelay = 0;

    this.eulerInfo = analyzeEuler(level);
    this.eulerCurrentNodeId = null;
    this.crossedEdgeIds.clear();
    this.eulerStepHistory = [];

    const hub = level.nodes.find((n) => n.isHub) ?? level.nodes[0];
    this.settledDistances.set(hub.id, 0);
    this.frontier = computeFrontier(level, this.settledDistances, this.clearedEdgeIds);

    this.buildGraphVisuals(level);
    this.repositionEntities();

    const hubPos = this.toScreen(hub.x, hub.y);
    this.supplyDrone
      .setPosition(hubPos.x, hubPos.y)
      .setRotation(0)
      .setScale(this.droneScale)
      .setVisible(true);
    this.inspectionDrone.setVisible(false);

    if (!isTitlePreview) {
      this.syncHud();
      this.hud.setPrompt(
        'PHASE 1: DIJKSTRA SHORTEST-PATH DISPATCH',
        'Tap the glowing frontier village with the LOWEST cumulative cost (d). Tap amber crosswind badges to clear blocked routes using battery.',
        'info'
      );
      this.hud.setActionBar('dijkstra');
    }

    this.redrawGraph();
  }

  private buildGraphVisuals(level: LevelDef): void {
    this.clearGraphVisuals();

    // Edge midpoint weight / crosswind badges
    for (const edge of level.edges) {
      const container = this.add.container(0, 0).setDepth(8);
      const bg = this.add.graphics();
      const text = this.add
        .text(0, 0, String(edge.weight), {
          fontFamily: 'SpaceMono, monospace',
          fontSize: '13px',
          color: '#e2f1f8',
          fontStyle: 'bold',
        })
        .setOrigin(0.5, 0.5);
      container.add([bg, text]);
      this.edgeVisuals.set(edge.id, { def: edge, pillContainer: container, pillBg: bg, pillText: text });
    }

    // Nodes
    for (const node of level.nodes) {
      const container = this.add.container(0, 0).setDepth(12);
      const padKey = node.isHub ? 'hub_pad' : 'village_pad';
      const padSprite = this.add.image(0, 0, padKey).setOrigin(0.5, 0.5);

      const letterText = this.add
        .text(0, 0, node.label, {
          fontFamily: 'ChakraPetch, sans-serif',
          fontSize: '20px',
          color: '#ffffff',
          stroke: '#06101c',
          strokeThickness: 4,
        })
        .setOrigin(0.5, 0.5);

      const nameText = this.add
        .text(0, 34, node.name.toUpperCase(), {
          fontFamily: 'SpaceMono, monospace',
          fontSize: '11px',
          color: '#cfe8f5',
          backgroundColor: 'rgba(7, 17, 28, 0.82)',
          padding: { x: 5, y: 2 },
        })
        .setOrigin(0.5, 0);

      const badgeBg = this.add.graphics();
      const badgeText = this.add
        .text(24, -24, 'd=∞', {
          fontFamily: 'SpaceMono, monospace',
          fontSize: '12px',
          color: '#ffffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5, 0.5);

      const tagText = this.add
        .text(0, -39, node.isHub ? 'HUB' : node.isTarget ? 'TARGET' : '', {
          fontFamily: 'ChakraPetch, sans-serif',
          fontSize: '11px',
          color: node.isTarget ? '#34d399' : '#22d3ee',
          backgroundColor: 'rgba(7, 17, 28, 0.88)',
          padding: { x: 5, y: 1 },
        })
        .setOrigin(0.5, 0.5);
      tagText.setVisible(Boolean(node.isHub || node.isTarget));

      container.add([padSprite, letterText, nameText, badgeBg, badgeText, tagText]);
      this.nodeVisuals.set(node.id, {
        def: node,
        container,
        padSprite,
        letterText,
        nameText,
        badgeBg,
        badgeText,
        tagText,
      });
    }
  }

  private repositionEntities(): void {
    const level = this.currentLevel;
    const padRadius = 128 * this.nodeScale;

    for (const nv of this.nodeVisuals.values()) {
      const p = this.toScreen(nv.def.x, nv.def.y);
      nv.container.setPosition(p.x, p.y);
      nv.padSprite.setScale(this.nodeScale);
      nv.nameText.setPosition(0, padRadius + 6);
      nv.tagText.setPosition(0, -(padRadius + 12));
      nv.badgeText.setPosition(padRadius + 6, -(padRadius - 4));
    }

    for (const ev of this.edgeVisuals.values()) {
      const n1 = level.nodes.find((n) => n.id === ev.def.from)!;
      const n2 = level.nodes.find((n) => n.id === ev.def.to)!;
      const p1 = this.toScreen(n1.x, n1.y);
      const p2 = this.toScreen(n2.x, n2.y);
      ev.pillContainer.setPosition((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
    }

    this.supplyDrone.setScale(this.droneScale);
    this.inspectionDrone.setScale(this.droneScale);

    if (this.phase === 'dijkstra' || this.phase === 'title') {
      const hub = level.nodes.find((n) => n.isHub) ?? level.nodes[0];
      const hp = this.toScreen(hub.x, hub.y);
      this.supplyDrone.setPosition(hp.x, hp.y);
    } else if (this.phase === 'euler_trace' && this.eulerCurrentNodeId && this.activeFlyType === 'none') {
      const cur = level.nodes.find((n) => n.id === this.eulerCurrentNodeId);
      if (cur) {
        const cp = this.toScreen(cur.x, cur.y);
        this.inspectionDrone.setPosition(cp.x, cp.y);
      }
    }
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.phase === 'title' || this.phase === 'level_complete' || this.phase === 'signal_loss' || this.phase === 'campaign_complete') {
      return;
    }
    this.audio.unlock();

    const px = pointer.x;
    const py = pointer.y;

    if (this.phase === 'dijkstra') {
      // 1. Check nodes first (generous 40px+ hit radius)
      const hitRadius = Math.max(36, 128 * this.nodeScale + 12);
      for (const nv of this.nodeVisuals.values()) {
        const p = this.toScreen(nv.def.x, nv.def.y);
        if (Phaser.Math.Distance.Between(px, py, p.x, p.y) <= hitRadius) {
          this.onDijkstraNodeTap(nv.def);
          return;
        }
      }

      // 2. Check crosswind-blocked edges (midpoint badge or segment distance)
      const level = this.currentLevel;
      for (const edge of level.edges) {
        if (!isEdgeBlocked(edge, this.clearedEdgeIds)) continue;
        const n1 = level.nodes.find((n) => n.id === edge.from)!;
        const n2 = level.nodes.find((n) => n.id === edge.to)!;
        const p1 = this.toScreen(n1.x, n1.y);
        const p2 = this.toScreen(n2.x, n2.y);
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        const distMid = Phaser.Math.Distance.Between(px, py, midX, midY);
        const distSeg = this.pointToSegmentDist(px, py, p1.x, p1.y, p2.x, p2.y);
        if (distMid <= 42 || distSeg <= 22) {
          this.onClearCrosswindTap(edge, midX, midY);
          return;
        }
      }
    } else if (this.phase === 'euler_trace' && this.activeFlyType === 'none') {
      const hitRadius = Math.max(36, 128 * this.nodeScale + 12);
      for (const nv of this.nodeVisuals.values()) {
        const p = this.toScreen(nv.def.x, nv.def.y);
        if (Phaser.Math.Distance.Between(px, py, p.x, p.y) <= hitRadius) {
          this.onEulerNodeTap(nv.def);
          return;
        }
      }

      // Also allow tapping directly on an incident uncrossed bridge!
      if (this.eulerCurrentNodeId) {
        const level = this.currentLevel;
        const incident = getIncidentUncrossedEdges(level, this.eulerCurrentNodeId, this.crossedEdgeIds);
        for (const edge of incident) {
          const n1 = level.nodes.find((n) => n.id === edge.from)!;
          const n2 = level.nodes.find((n) => n.id === edge.to)!;
          const p1 = this.toScreen(n1.x, n1.y);
          const p2 = this.toScreen(n2.x, n2.y);
          if (this.pointToSegmentDist(px, py, p1.x, p1.y, p2.x, p2.y) <= 24) {
            const otherId = getEdgeOtherNode(edge, this.eulerCurrentNodeId);
            if (otherId) {
              const targetNode = level.nodes.find((n) => n.id === otherId);
              if (targetNode) this.onEulerNodeTap(targetNode);
            }
            return;
          }
        }
      }
    }
  }

  private pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  private onClearCrosswindTap(edge: EdgeDef, mx: number, my: number): void {
    const cost = edge.crosswindCost ?? 0;
    this.battery -= cost;
    this.clearedEdgeIds.add(edge.id);
    this.audio.playSfx('wind_clear');
    this.spawnPopup(mx, my - 12, `-${cost}% BATTERY`, '#f59e0b');

    if (this.battery <= 0) {
      this.battery = 0;
      this.triggerSignalLoss('Battery depleted while clearing crosswinds! Drone telemetry lost.');
      return;
    }

    this.frontier = computeFrontier(this.currentLevel, this.settledDistances, this.clearedEdgeIds);
    this.syncHud();
    this.hud.setPrompt(
      'CROSSWIND CLEARED',
      `Route ${edge.from}–${edge.to} (cost ${edge.weight}) is now open! Frontier distances updated.`,
      'success'
    );
    this.redrawGraph();
  }

  private onDijkstraNodeTap(node: NodeDef): void {
    if (this.settledDistances.has(node.id)) {
      this.audio.playSfx('select');
      this.hud.setPrompt(
        'ALREADY SETTLED',
        `Village ${node.label} (${node.name}) is already settled at shortest distance d=${this.settledDistances.get(node.id)}.`,
        'info'
      );
      return;
    }

    const entry = this.frontier.entries.get(node.id);
    if (!entry) {
      this.audio.playSfx('error');
      this.hud.setPrompt(
        'UNREACHABLE VILLAGE',
        `Village ${node.label} is not yet adjacent to a settled node via an open route. Expand closer frontier nodes or clear a crosswind first.`,
        'warn'
      );
      return;
    }

    if (!this.frontier.optimalFrontierIds.has(node.id)) {
      // Educational Dijkstra feedback + small telemetry scan penalty
      this.audio.playSfx('error');
      this.battery = Math.max(0, this.battery - 10);
      const bestIds = Array.from(this.frontier.optimalFrontierIds).join(' or ');
      const p = this.toScreen(node.x, node.y);
      this.spawnPopup(p.x, p.y - 26, '-10% SCAN', '#f43f5e');
      this.cameras.main.shake(140, 0.004);

      if (this.battery <= 0) {
        this.triggerSignalLoss('Battery depleted from repeated suboptimal route scans!');
        return;
      }

      this.syncHud();
      this.hud.setPrompt(
        'SUBOPTIMAL FRONTIER CHOICE (-10% BATTERY)',
        `Village ${node.label} has cumulative cost d=${entry.distance}, but frontier node ${bestIds} is lower (d=${this.frontier.minDistance}). Dijkstra always settles the lowest-cost frontier node!`,
        'error'
      );
      return;
    }

    // Valid greedy Dijkstra expansion!
    this.settledDistances.set(node.id, entry.distance);
    this.parentNodeMap.set(node.id, entry.parentNodeId);
    this.parentEdgeMap.set(node.id, entry.parentEdgeId);
    this.score += 50;
    this.audio.playSfx('relax');

    const p = this.toScreen(node.x, node.y);
    this.spawnPopup(p.x, p.y - 28, `SETTLED d=${entry.distance}`, '#34d399');

    // Check if Target Village reached!
    if (node.isTarget) {
      const hub = this.currentLevel.nodes.find((n) => n.isHub) ?? this.currentLevel.nodes[0];
      this.shortestPathNodeIds = reconstructShortestPath(this.parentNodeMap, hub.id, node.id);
      this.shortestPathCost = entry.distance;
      this.score += 150;
      this.beginDijkstraFlight();
      return;
    }

    this.frontier = computeFrontier(this.currentLevel, this.settledDistances, this.clearedEdgeIds);
    this.syncHud();

    if (this.frontier.entries.size === 0) {
      this.hud.setPrompt(
        'FRONTIER BLOCKED BY CROSSWINDS',
        'All remaining routes are blocked by amber crosswinds! Tap a crosswind badge to clear it with battery.',
        'warn'
      );
    } else {
      const nextBest = Array.from(this.frontier.optimalFrontierIds).join('/');
      this.hud.setPrompt(
        `SETTLED ${node.label} (d=${entry.distance})`,
        `Neighbors relaxed! Pick the next lowest-cost frontier village (lowest d=${this.frontier.minDistance}, e.g. ${nextBest}).`,
        'success'
      );
    }

    this.redrawGraph();
  }

  private beginDijkstraFlight(): void {
    this.phase = 'dijkstra_fly';
    this.activeFlyType = 'dijkstra';
    this.flyPath = this.shortestPathNodeIds.map((id) => {
      const n = this.currentLevel.nodes.find((nd) => nd.id === id)!;
      return this.toScreen(n.x, n.y);
    });
    this.flySegmentIndex = 0;
    this.flySegmentProgress = 0;
    this.flyTrailPoints = this.flyPath.length > 0 ? [{ ...this.flyPath[0] }] : [];
    this.flyCompleteDelay = 0;

    this.audio.playSfx('drone_fly');
    this.syncHud();
    this.hud.setPrompt(
      'SHORTEST PATH LOCKED — DISPATCHING SUPPLY DRONE',
      `Optimal route ${this.shortestPathNodeIds.join(' → ')} (total wind cost: ${this.shortestPathCost}). Preparing Phase 2 Euler inspection...`,
      'success'
    );
    this.redrawGraph();
  }

  private enterEulerCheckPhase(): void {
    this.phase = 'euler_check';
    this.activeFlyType = 'none';
    this.flyTrailPoints = [];
    this.supplyDrone.setVisible(false);
    this.inspectionDrone.setVisible(false);
    this.audio.playSfx('phase_clear');

    this.syncHud();
    this.hud.setActionBar('euler_check');
    this.hud.setPrompt(
      'PHASE 2: EULER BRIDGE INSPECTION CHECK',
      'Inspect the DEG badges on every village. Count ODD-degree vertices (amber). Can the inspection drone cross every bridge exactly once? (0 or 2 odd = Possible; >2 odd = Impossible)',
      'warn'
    );
    this.redrawGraph();
  }

  public submitEulerVerdict(claimedPossible: boolean): void {
    if (this.phase !== 'euler_check') return;

    const oddCount = this.eulerInfo.oddNodeIds.length;
    const oddList = this.eulerInfo.oddNodeIds.join(', ');

    if (claimedPossible !== this.eulerInfo.isPossible) {
      this.audio.playSfx('error');
      this.battery = Math.max(0, this.battery - 15);
      this.cameras.main.shake(160, 0.005);

      if (this.battery <= 0) {
        this.triggerSignalLoss('Battery depleted from failed Euler network diagnostics!');
        return;
      }

      this.syncHud();
      const reason = this.eulerInfo.isPossible
        ? `Check the amber badges again: there are ${oddCount} odd-degree vertices (${oddList || 'none'}). 0 or 2 odd vertices means an Euler tour IS possible!`
        : `Check the amber badges again: there are ${oddCount} odd-degree vertices (${oddList}). More than 2 odd vertices makes a one-stroke Euler tour IMPOSSIBLE!`;
      this.hud.setPrompt('INCORRECT EULER PROOF (-15% BATTERY)', reason, 'error');
      return;
    }

    // Correct Euler verdict!
    this.score += 200;
    this.audio.playSfx('phase_clear');

    if (!this.eulerInfo.isPossible) {
      // Proven impossible -> Level Complete!
      this.completeLevel(
        `Proven IMPOSSIBLE: ${oddCount} odd-degree vertices (${oddList}) prevent a one-stroke Euler tour.`
      );
      return;
    }

    // Possible! Transition to Phase 2B: Trace every bridge once!
    this.phase = 'euler_trace';
    this.eulerCurrentNodeId = null;
    this.crossedEdgeIds.clear();
    this.eulerStepHistory = [];
    this.syncHud();
    this.hud.setActionBar('euler_trace', 0, this.currentLevel.edges.length);

    if (this.eulerInfo.isCircuit) {
      this.hud.setPrompt(
        'EULER CIRCUIT CONFIRMED (0 ODD VERTICES)',
        'Tap ANY village to launch the inspection drone, then cross every bridge exactly once!',
        'success'
      );
    } else {
      this.hud.setPrompt(
        `EULER PATH CONFIRMED (2 ODD VERTICES: ${oddList})`,
        `Tap an ODD-degree village (${oddList}) to launch the inspection drone, then cross every bridge once!`,
        'success'
      );
    }
    this.redrawGraph();
  }

  private onEulerNodeTap(node: NodeDef): void {
    const level = this.currentLevel;

    // Launching the inspection drone on the first tap
    if (!this.eulerCurrentNodeId) {
      if (!this.eulerInfo.isCircuit && !this.eulerInfo.oddNodeIds.includes(node.id)) {
        this.audio.playSfx('error');
        this.hud.setPrompt(
          'START AT AN ODD-DEGREE VERTEX',
          `This island has 2 odd-degree vertices (${this.eulerInfo.oddNodeIds.join(' & ')}). An Euler path MUST start at one of them!`,
          'warn'
        );
        return;
      }

      this.eulerCurrentNodeId = node.id;
      const p = this.toScreen(node.x, node.y);
      this.inspectionDrone
        .setPosition(p.x, p.y)
        .setRotation(0)
        .setScale(this.droneScale)
        .setVisible(true);
      this.audio.playSfx('select');
      this.spawnPopup(p.x, p.y - 28, 'LAUNCHED', '#f59e0b');
      this.hud.setPrompt(
        `INSPECTION DRONE AT ${node.label} (${node.name})`,
        'Tap a glowing amber bridge or connected village to cross it. Cross every bridge exactly once!',
        'info'
      );
      this.redrawGraph();
      return;
    }

    if (node.id === this.eulerCurrentNodeId) return;

    // Find an uncrossed edge between eulerCurrentNodeId and node.id
    const edge = level.edges.find(
      (e) =>
        !this.crossedEdgeIds.has(e.id) &&
        ((e.from === this.eulerCurrentNodeId && e.to === node.id) ||
          (e.to === this.eulerCurrentNodeId && e.from === node.id))
    );

    if (!edge) {
      this.audio.playSfx('error');
      this.hud.setPrompt(
        'NO AVAILABLE BRIDGE',
        `There is no uncrossed bridge directly from ${this.eulerCurrentNodeId} to ${node.label}. Follow the pulsing amber bridges!`,
        'warn'
      );
      return;
    }

    // Cross the bridge!
    const fromNode = level.nodes.find((n) => n.id === this.eulerCurrentNodeId)!;
    this.crossedEdgeIds.add(edge.id);
    this.eulerStepHistory.push({ edgeId: edge.id, fromNode: fromNode.id });
    this.eulerCurrentNodeId = node.id;
    this.score += 40;
    this.audio.playSfx('bridge_cross');

    // Animate inspection drone flying across the bridge
    this.activeFlyType = 'euler';
    this.flyPath = [this.toScreen(fromNode.x, fromNode.y), this.toScreen(node.x, node.y)];
    this.flySegmentIndex = 0;
    this.flySegmentProgress = 0;
    this.flyCompleteDelay = 0;

    this.syncHud();
    this.hud.setActionBar('euler_trace', this.crossedEdgeIds.size, level.edges.length);
    this.redrawGraph();
  }

  public resetEulerTour(): void {
    if (this.phase !== 'euler_trace') return;
    this.audio.playSfx('select');
    this.eulerCurrentNodeId = null;
    this.crossedEdgeIds.clear();
    this.eulerStepHistory = [];
    this.activeFlyType = 'none';
    this.inspectionDrone.setVisible(false);
    this.syncHud();
    this.hud.setActionBar('euler_trace', 0, this.currentLevel.edges.length);
    this.hud.setPrompt(
      'TOUR RESET',
      this.eulerInfo.isCircuit
        ? 'Tap any village to relaunch the inspection drone.'
        : `Tap an odd-degree village (${this.eulerInfo.oddNodeIds.join(' or ')}) to relaunch the inspection drone.`,
      'info'
    );
    this.redrawGraph();
  }

  private triggerSignalLoss(reason: string): void {
    this.phase = 'signal_loss';
    this.activeFlyType = 'none';
    this.audio.playSfx('signal_loss');
    this.cameras.main.shake(260, 0.008);
    this.syncHud();
    this.hud.showModal({
      eyebrow: 'CRITICAL FAILURE — 0% BATTERY',
      title: 'SIGNAL LOSS',
      body: `${reason} Full network restart required for ${this.currentLevel.name}.`,
      tone: 'danger',
      stats: [
        { label: 'ISLAND', value: `${this.levelIndex + 1}/${LEVELS.length}` },
        { label: 'BATTERY', value: '0%' },
        { label: 'SCORE', value: String(this.score) },
      ],
      primaryLabel: 'RESTART NETWORK',
      primaryStyle: 'danger',
      onPrimary: () => this.restartCurrentLevel(),
    });
  }

  private completeLevel(eulerSummary: string): void {
    const batteryBonus = Math.round(this.battery * 3);
    this.score += batteryBonus;
    this.audio.playSfx('phase_clear');

    const isLast = this.levelIndex + 1 >= LEVELS.length;
    this.phase = isLast ? 'campaign_complete' : 'level_complete';
    this.syncHud();

    this.hud.showModal({
      eyebrow: isLast ? 'ALL ARCHIPELAGO NETWORKS VERIFIED' : `ISLAND ${this.levelIndex + 1} COMPLETE`,
      title: isLast ? 'CAMPAIGN COMPLETE!' : `${this.currentLevel.name} CLEARED`,
      body: `Shortest-path delivery completed (cost ${this.shortestPathCost}). ${eulerSummary}`,
      tone: 'success',
      stats: [
        { label: 'SHORTEST COST', value: String(this.shortestPathCost) },
        { label: 'BATTERY LEFT', value: `${Math.round(this.battery)}%` },
        { label: 'TOTAL SCORE', value: String(this.score) },
      ],
      primaryLabel: isLast ? 'PLAY AGAIN' : 'NEXT ISLAND',
      primaryStyle: 'primary',
      onPrimary: () => this.nextLevel(),
      secondaryLabel: 'REPLAY ISLAND',
      onSecondary: () => this.restartCurrentLevel(),
    });
  }

  private spawnPopup(x: number, y: number, label: string, color: string): void {
    const text = this.add
      .text(x, y, label, {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '14px',
        color,
        stroke: '#06101c',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(30);
    this.popups.push({ text, elapsed: 0, duration: 0.95, startY: y });
  }

  private syncHud(): void {
    const level = this.currentLevel;
    let metricLabel = 'LOWEST FRONTIER';
    let metricValue =
      this.frontier.minDistance < Infinity ? `d=${this.frontier.minDistance}` : 'BLOCKED';

    if (this.phase === 'dijkstra_fly') {
      metricLabel = 'SHORTEST COST';
      metricValue = String(this.shortestPathCost);
    } else if (this.phase === 'euler_check') {
      metricLabel = 'BRIDGES';
      metricValue = String(level.edges.length);
    } else if (this.phase === 'euler_trace') {
      metricLabel = 'CROSSED';
      metricValue = `${this.crossedEdgeIds.size}/${level.edges.length}`;
    }

    this.hud.updateHeader({
      levelIndex: this.levelIndex,
      totalLevels: LEVELS.length,
      levelName: level.name,
      phase: this.phase,
      battery: this.battery,
      metricLabel,
      metricValue,
      score: this.score,
    });
  }

  private redrawGraph(): void {
    const level = this.currentLevel;
    const isEuler = this.phase === 'euler_check' || this.phase === 'euler_trace';
    const pulse = 0.5 + 0.5 * Math.sin(this.simTime * 4.5);

    this.edgeGfx.clear();
    this.nodeRingGfx.clear();

    // Draw Edges
    for (const edge of level.edges) {
      const n1 = level.nodes.find((n) => n.id === edge.from)!;
      const n2 = level.nodes.find((n) => n.id === edge.to)!;
      const p1 = this.toScreen(n1.x, n1.y);
      const p2 = this.toScreen(n2.x, n2.y);

      const ev = this.edgeVisuals.get(edge.id)!;
      const blocked = !isEuler && isEdgeBlocked(edge, this.clearedEdgeIds);

      let lineColor = 0x2a5f7a;
      let glowColor = 0x164e63;
      let lineWidth = 3.5;
      let glowAlpha = 0.25;

      if (!isEuler) {
        const isSettledTree =
          this.parentEdgeMap.get(edge.from) === edge.id ||
          this.parentEdgeMap.get(edge.to) === edge.id;
        const isShortest =
          this.shortestPathNodeIds.length > 1 &&
          this.isEdgeInPath(edge, this.shortestPathNodeIds);
        const isFrontierEdge =
          !blocked &&
          ((this.settledDistances.has(edge.from) && this.frontier.entries.has(edge.to)) ||
            (this.settledDistances.has(edge.to) && this.frontier.entries.has(edge.from)));

        if (blocked) {
          lineColor = 0xf43f5e;
          glowColor = 0xf59e0b;
          lineWidth = 3;
          glowAlpha = 0.28 + 0.16 * pulse;
        } else if (isShortest) {
          lineColor = 0x34d399;
          glowColor = 0x22d3ee;
          lineWidth = 5;
          glowAlpha = 0.5;
        } else if (isSettledTree) {
          lineColor = 0x22d3ee;
          glowColor = 0x22d3ee;
          lineWidth = 4;
          glowAlpha = 0.35;
        } else if (isFrontierEdge) {
          lineColor = 0x38bdf8;
          glowColor = 0x22d3ee;
          lineWidth = 3.5;
          glowAlpha = 0.25 + 0.2 * pulse;
        }
      } else {
        const isCrossed = this.crossedEdgeIds.has(edge.id);
        const isNextValid =
          this.phase === 'euler_trace' &&
          !isCrossed &&
          this.eulerCurrentNodeId !== null &&
          (edge.from === this.eulerCurrentNodeId || edge.to === this.eulerCurrentNodeId);

        if (isCrossed) {
          lineColor = 0x34d399;
          glowColor = 0x10b981;
          lineWidth = 5;
          glowAlpha = 0.45;
        } else if (isNextValid) {
          lineColor = 0xfbbf24;
          glowColor = 0xf59e0b;
          lineWidth = 4.5;
          glowAlpha = 0.32 + 0.25 * pulse;
        } else {
          lineColor = 0x38bdf8;
          glowColor = 0x0284c7;
          lineWidth = 3.2;
          glowAlpha = 0.2;
        }
      }

      // Outer glow
      this.edgeGfx.lineStyle(lineWidth + 7, glowColor, glowAlpha);
      this.edgeGfx.lineBetween(p1.x, p1.y, p2.x, p2.y);

      if (blocked) {
        // Dashed hazard line + animated crosswind streaks
        this.drawDashedLine(this.edgeGfx, p1.x, p1.y, p2.x, p2.y, 10, 8, lineColor, lineWidth);
        this.drawCrosswindStreaks(this.edgeGfx, p1.x, p1.y, p2.x, p2.y);
      } else {
        this.edgeGfx.lineStyle(lineWidth, lineColor, 0.95);
        this.edgeGfx.lineBetween(p1.x, p1.y, p2.x, p2.y);
      }

      // Update midpoint pill
      const isCompact = this.scale.height < 480 || this.scale.width < 860;
      ev.pillContainer.setScale(isCompact ? 0.84 : 1);
      ev.pillBg.clear();
      if (!isEuler) {
        ev.pillContainer.setVisible(true);
        if (blocked) {
          ev.pillText.setText(isCompact ? `-${edge.crosswindCost}%|w:${edge.weight}` : `WIND -${edge.crosswindCost}% | w:${edge.weight}`);
          ev.pillText.setColor('#fef08a');
          const pw = Math.max(isCompact ? 82 : 118, ev.pillText.width + 14);
          ev.pillBg.fillStyle(0x45121d, 0.94);
          ev.pillBg.lineStyle(1.8, 0xf59e0b, 0.9);
          ev.pillBg.fillRoundedRect(-pw / 2, -13, pw, 26, 7);
          ev.pillBg.strokeRoundedRect(-pw / 2, -13, pw, 26, 7);
        } else {
          ev.pillText.setText(String(edge.weight));
          ev.pillText.setColor('#e2f1f8');
          ev.pillBg.fillStyle(0x0a1c2e, 0.94);
          ev.pillBg.lineStyle(1.5, lineColor, 0.9);
          ev.pillBg.fillRoundedRect(-15, -12, 30, 24, 6);
          ev.pillBg.strokeRoundedRect(-15, -12, 30, 24, 6);
        }
      } else {
        const isCrossed = this.crossedEdgeIds.has(edge.id);
        ev.pillContainer.setVisible(isCrossed);
        if (isCrossed) {
          ev.pillText.setText('✓');
          ev.pillText.setColor('#34d399');
          ev.pillBg.fillStyle(0x06291e, 0.95);
          ev.pillBg.lineStyle(1.5, 0x34d399, 0.9);
          ev.pillBg.fillRoundedRect(-12, -11, 24, 22, 6);
          ev.pillBg.strokeRoundedRect(-12, -11, 24, 22, 6);
        }
      }
    }

    // Draw Node Rings & Badges
    const padRadius = 128 * this.nodeScale;
    for (const nv of this.nodeVisuals.values()) {
      const p = this.toScreen(nv.def.x, nv.def.y);
      nv.badgeBg.clear();

      if (!isEuler) {
        const settled = this.settledDistances.has(nv.def.id);
        const front = this.frontier.entries.get(nv.def.id);

        if (settled) {
          this.nodeRingGfx.lineStyle(3, 0x22d3ee, 0.9);
          this.nodeRingGfx.strokeCircle(p.x, p.y, padRadius + 4);
        } else if (front) {
          this.nodeRingGfx.lineStyle(3.5, 0xfbbf24, 0.55 + 0.45 * pulse);
          this.nodeRingGfx.strokeCircle(p.x, p.y, padRadius + 5 + pulse * 4);
        }

        if (nv.def.isTarget) {
          this.nodeRingGfx.lineStyle(2.5, 0x34d399, 0.55 + 0.4 * pulse);
          this.nodeRingGfx.strokeCircle(p.x, p.y, padRadius + 11 + pulse * 3);
        }

        const dText = settled
          ? `d=${this.settledDistances.get(nv.def.id)}`
          : front
            ? `d=${front.distance}`
            : 'd=∞';
        nv.badgeText.setText(dText);
        nv.badgeText.setColor(settled ? '#67e8f9' : front ? '#fde68a' : '#7a9ab0');

        const bx = nv.badgeText.x;
        const by = nv.badgeText.y;
        const bw = Math.max(42, nv.badgeText.width + 12);
        nv.badgeBg.fillStyle(settled ? 0x0b2a3c : front ? 0x332207 : 0x0b1624, 0.94);
        nv.badgeBg.lineStyle(1.5, settled ? 0x22d3ee : front ? 0xf59e0b : 0x3a556a, 0.9);
        nv.badgeBg.fillRoundedRect(bx - bw / 2, by - 11, bw, 22, 6);
        nv.badgeBg.strokeRoundedRect(bx - bw / 2, by - 11, bw, 22, 6);
      } else {
        const deg = this.eulerInfo.degrees.get(nv.def.id) ?? 0;
        const isOdd = deg % 2 === 1;
        const isCurrent = this.eulerCurrentNodeId === nv.def.id;

        if (isCurrent) {
          this.nodeRingGfx.lineStyle(4, 0xfbbf24, 0.95);
          this.nodeRingGfx.strokeCircle(p.x, p.y, padRadius + 7);
        } else if (isOdd) {
          this.nodeRingGfx.lineStyle(3, 0xf59e0b, 0.55 + 0.35 * pulse);
          this.nodeRingGfx.strokeCircle(p.x, p.y, padRadius + 4 + pulse * 2);
        } else {
          this.nodeRingGfx.lineStyle(2, 0x22d3ee, 0.55);
          this.nodeRingGfx.strokeCircle(p.x, p.y, padRadius + 3);
        }

        nv.badgeText.setText(`DEG ${deg}`);
        nv.badgeText.setColor(isOdd ? '#fde68a' : '#67e8f9');
        const bx = nv.badgeText.x;
        const by = nv.badgeText.y;
        const bw = Math.max(54, nv.badgeText.width + 12);
        nv.badgeBg.fillStyle(isOdd ? 0x3d2206 : 0x092436, 0.96);
        nv.badgeBg.lineStyle(1.8, isOdd ? 0xf59e0b : 0x22d3ee, 0.95);
        nv.badgeBg.fillRoundedRect(bx - bw / 2, by - 11, bw, 22, 6);
        nv.badgeBg.strokeRoundedRect(bx - bw / 2, by - 11, bw, 22, 6);
      }
    }

    // Draw flight trail
    this.trailGfx.clear();
    if (this.flyTrailPoints.length >= 2) {
      this.trailGfx.lineStyle(4, 0x34d399, 0.8);
      this.trailGfx.beginPath();
      this.trailGfx.moveTo(this.flyTrailPoints[0].x, this.flyTrailPoints[0].y);
      for (let i = 1; i < this.flyTrailPoints.length; i++) {
        this.trailGfx.lineTo(this.flyTrailPoints[i].x, this.flyTrailPoints[i].y);
      }
      this.trailGfx.strokePath();
    }
  }

  private drawDashedLine(
    gfx: Phaser.GameObjects.Graphics,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    dashLen: number,
    gapLen: number,
    color: number,
    width: number
  ): void {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist <= 1) return;
    const dx = (x2 - x1) / dist;
    const dy = (y2 - y1) / dist;
    gfx.lineStyle(width, color, 0.9);
    for (let d = 0; d < dist; d += dashLen + gapLen) {
      const end = Math.min(dist, d + dashLen);
      gfx.lineBetween(x1 + dx * d, y1 + dy * d, x1 + dx * end, y1 + dy * end);
    }
  }

  private drawCrosswindStreaks(
    gfx: Phaser.GameObjects.Graphics,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): void {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const angle = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const tx = Math.cos(angle - Math.PI / 2);
    const ty = Math.sin(angle - Math.PI / 2);

    gfx.lineStyle(2, 0xfbbf24, 0.72);
    for (let i = -1; i <= 1; i++) {
      const drift = ((this.simTime * 42 + (i + 2) * 14) % 36) - 18;
      const ox = mx + tx * (i * 18) + cos * drift;
      const oy = my + ty * (i * 18) + sin * drift;
      gfx.lineBetween(ox - cos * 9, oy - sin * 9, ox + cos * 9, oy + sin * 9);
    }
  }

  private isEdgeInPath(edge: EdgeDef, path: string[]): boolean {
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      if ((edge.from === a && edge.to === b) || (edge.from === b && edge.to === a)) {
        return true;
      }
    }
    return false;
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.1);
    this.stepSimulation(dt);
  }

  public stepSimulation(dt: number): void {
    this.simTime += dt;

    // Subtle radar pulse on ambient layer
    this.ambientGfx.clear();
    const cx = this.scale.width / 2;
    const cy = this.scale.height / 2;
    const maxR = Math.max(this.scale.width, this.scale.height) * 0.55;
    const r = ((this.simTime * 75) % maxR);
    const alpha = Math.max(0, 0.12 * (1 - r / maxR));
    this.ambientGfx.lineStyle(1.5, 0x22d3ee, alpha);
    this.ambientGfx.strokeCircle(cx, cy, r);

    // Gentle hover bob for idle drones
    if (this.activeFlyType === 'none') {
      if (this.supplyDrone.visible) {
        this.supplyDrone.setScale(this.droneScale * (1 + 0.04 * Math.sin(this.simTime * 3.8)));
      }
      if (this.inspectionDrone.visible) {
        this.inspectionDrone.setScale(this.droneScale * (1 + 0.04 * Math.sin(this.simTime * 4.2)));
      }
    } else {
      this.stepDroneFlight(dt);
    }

    // Floating popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.elapsed += dt;
      const t = p.elapsed / p.duration;
      if (t >= 1) {
        p.text.destroy();
        this.popups.splice(i, 1);
      } else {
        p.text.y = p.startY - t * 28;
        p.text.setAlpha(1 - t * t);
      }
    }

    this.redrawGraph();
  }

  private stepDroneFlight(dt: number): void {
    const drone = this.activeFlyType === 'dijkstra' ? this.supplyDrone : this.inspectionDrone;
    if (this.flySegmentIndex < this.flyPath.length - 1) {
      const from = this.flyPath[this.flySegmentIndex];
      const to = this.flyPath[this.flySegmentIndex + 1];
      const speed = this.activeFlyType === 'dijkstra' ? 2.6 : 4.2;
      this.flySegmentProgress += dt * speed;

      const t = Math.min(1, this.flySegmentProgress);
      const x = Phaser.Math.Linear(from.x, to.x, t);
      const y = Phaser.Math.Linear(from.y, to.y, t);
      const angle = Math.atan2(to.y - from.y, to.x - from.x) + Math.PI / 2;

      drone.setPosition(x, y).setRotation(angle);

      if (this.activeFlyType === 'dijkstra') {
        this.flyTrailPoints.push({ x, y });
      }

      if (this.flySegmentProgress >= 1) {
        this.flySegmentProgress = 0;
        this.flySegmentIndex++;
      }
    } else {
      this.flyCompleteDelay += dt;
      if (this.activeFlyType === 'dijkstra' && this.flyCompleteDelay >= 0.45) {
        this.enterEulerCheckPhase();
      } else if (this.activeFlyType === 'euler' && this.flyCompleteDelay >= 0.05) {
        this.activeFlyType = 'none';
        this.checkEulerTourProgress();
      }
    }
  }

  private checkEulerTourProgress(): void {
    const level = this.currentLevel;
    if (this.crossedEdgeIds.size === level.edges.length) {
      this.completeLevel(
        `One-stroke Euler ${this.eulerInfo.isCircuit ? 'circuit' : 'path'} flown across all ${level.edges.length} bridges!`
      );
      return;
    }

    if (this.eulerCurrentNodeId) {
      const remaining = getIncidentUncrossedEdges(level, this.eulerCurrentNodeId, this.crossedEdgeIds);
      if (remaining.length === 0) {
        this.audio.playSfx('error');
        this.hud.setPrompt(
          'DEAD END REACHED',
          `No uncrossed bridges leave ${this.eulerCurrentNodeId}, with ${level.edges.length - this.crossedEdgeIds.size} bridges still uninspected. Tap RESET TOUR to try another one-stroke route!`,
          'warn'
        );
      } else {
        this.hud.setPrompt(
          `BRIDGES INSPECTED: ${this.crossedEdgeIds.size}/${level.edges.length}`,
          `Drone at ${this.eulerCurrentNodeId}. Tap a glowing amber bridge or connected village to continue.`,
          'info'
        );
      }
    }
  }

  public getStateSnapshot(): GameStateSnapshot {
    const level = this.currentLevel;
    const screen =
      this.phase === 'title'
        ? 'title'
        : this.phase === 'signal_loss' || this.phase === 'campaign_complete'
          ? 'gameover'
          : 'playing';

    const activeDrone = this.inspectionDrone.visible ? this.inspectionDrone : this.supplyDrone;
    const currentNode =
      this.eulerCurrentNodeId ??
      this.shortestPathNodeIds[this.shortestPathNodeIds.length - 1] ??
      level.nodes[0].id;

    return {
      screen,
      phase: this.phase,
      levelIndex: this.levelIndex,
      levelName: level.name,
      score: this.score,
      battery: Math.round(this.battery),
      lives: this.battery > 0 ? 1 : 0,
      settledCount: this.settledDistances.size,
      totalNodes: level.nodes.length,
      crossedCount: this.crossedEdgeIds.size,
      totalEdges: level.edges.length,
      oddDegreeCount: this.eulerInfo ? this.eulerInfo.oddNodeIds.length : 0,
      player: {
        x: Math.round(activeDrone.x),
        y: Math.round(activeDrone.y),
        nodeId: currentNode,
      },
    };
  }
}
