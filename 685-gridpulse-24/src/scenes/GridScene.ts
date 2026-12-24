import Phaser from 'phaser';
import type { GridAudio } from '../audio';
import type { GridSimulation } from '../sim';
import type { SimSnapshot, SwitchState } from '../types';

type NodeId = 'solar' | 'wind' | 'backup' | 'hub' | 'storage' | 'hospital' | 'city';

interface NodeLayout {
  id: NodeId;
  label: string;
  texture: string;
  nx: number; // normalized 0..1 inside safe board
  ny: number;
  color: number;
  clickSwitch?: keyof SwitchState;
}

interface SwitchDef {
  key: keyof SwitchState;
  pipeId: string;
  t: number; // 0..1 along pipe path
}

interface PipeDef {
  id: string;
  from: NodeId;
  to: NodeId;
  color: number;
  waypoints: (ax: number, ay: number, bx: number, by: number) => Array<{ x: number; y: number }>;
}

const NODES: NodeLayout[] = [
  { id: 'solar', label: 'SOLAR ARRAY', texture: 'solar_array', nx: 0.14, ny: 0.20, color: 0xfbbf24, clickSwitch: 'solarToGrid' },
  { id: 'wind', label: 'WIND FARM', texture: 'wind_farm', nx: 0.14, ny: 0.52, color: 0x22d3ee, clickSwitch: 'windToGrid' },
  { id: 'backup', label: 'FAST BACKUP', texture: 'backup_gen', nx: 0.14, ny: 0.83, color: 0xf97316, clickSwitch: 'backupToGrid' },
  { id: 'hub', label: 'MAIN SUBSTATION', texture: 'substation_hub', nx: 0.50, ny: 0.44, color: 0x38bdf8 },
  { id: 'storage', label: 'HYDRO-BATTERY', texture: 'battery_hydro', nx: 0.50, ny: 0.82, color: 0x34d399, clickSwitch: 'storageMode' },
  { id: 'hospital', label: 'CRITICAL HOSPITAL', texture: 'hospital', nx: 0.86, ny: 0.28, color: 0xf43f5e },
  { id: 'city', label: 'CITY DISTRICT', texture: 'city_district', nx: 0.86, ny: 0.72, color: 0xc084fc, clickSwitch: 'cityFeeder' },
];

const PIPES: PipeDef[] = [
  {
    id: 'solarToHub',
    from: 'solar',
    to: 'hub',
    color: 0xfbbf24,
    waypoints: (ax, ay, bx, by) => [
      { x: ax, y: ay },
      { x: ax + (bx - ax) * 0.55, y: ay },
      { x: ax + (bx - ax) * 0.55, y: by - 22 },
      { x: bx, y: by - 22 },
    ],
  },
  {
    id: 'windToHub',
    from: 'wind',
    to: 'hub',
    color: 0x22d3ee,
    waypoints: (ax, ay, bx, by) => [
      { x: ax, y: ay },
      { x: ax + (bx - ax) * 0.5, y: ay },
      { x: ax + (bx - ax) * 0.5, y: by },
      { x: bx, y: by },
    ],
  },
  {
    id: 'backupToHub',
    from: 'backup',
    to: 'hub',
    color: 0xf97316,
    waypoints: (ax, ay, bx, by) => [
      { x: ax, y: ay },
      { x: ax + (bx - ax) * 0.55, y: ay },
      { x: ax + (bx - ax) * 0.55, y: by + 22 },
      { x: bx, y: by + 22 },
    ],
  },
  {
    id: 'hubToStorage',
    from: 'hub',
    to: 'storage',
    color: 0x34d399,
    waypoints: (ax, ay, bx, by) => [
      { x: ax, y: ay },
      { x: bx, y: by },
    ],
  },
  {
    id: 'hubToHospital',
    from: 'hub',
    to: 'hospital',
    color: 0xf43f5e,
    waypoints: (ax, ay, bx, by) => [
      { x: ax, y: ay - 16 },
      { x: ax + (bx - ax) * 0.45, y: ay - 16 },
      { x: ax + (bx - ax) * 0.45, y: by },
      { x: bx, y: by },
    ],
  },
  {
    id: 'hubToCity',
    from: 'hub',
    to: 'city',
    color: 0xc084fc,
    waypoints: (ax, ay, bx, by) => [
      { x: ax, y: ay + 16 },
      { x: ax + (bx - ax) * 0.45, y: ay + 16 },
      { x: ax + (bx - ax) * 0.45, y: by },
      { x: bx, y: by },
    ],
  },
  {
    id: 'storageToHospital',
    from: 'storage',
    to: 'hospital',
    color: 0x34d399,
    waypoints: (ax, ay, bx, by) => [
      { x: ax + 24, y: ay },
      { x: ax + (bx - ax) * 0.52, y: ay },
      { x: ax + (bx - ax) * 0.52, y: by + 26 },
      { x: bx, y: by + 26 },
    ],
  },
];

const SWITCH_DEFS: SwitchDef[] = [
  { key: 'solarToGrid', pipeId: 'solarToHub', t: 0.34 },
  { key: 'windToGrid', pipeId: 'windToHub', t: 0.36 },
  { key: 'backupToGrid', pipeId: 'backupToHub', t: 0.34 },
  { key: 'storageMode', pipeId: 'hubToStorage', t: 0.50 },
  { key: 'cityFeeder', pipeId: 'hubToCity', t: 0.68 },
  { key: 'emergencyTie', pipeId: 'storageToHospital', t: 0.32 },
];

interface NodeVisual {
  def: NodeLayout;
  sprite: Phaser.GameObjects.Image;
  titleText: Phaser.GameObjects.Text;
  valueText: Phaser.GameObjects.Text;
  badgeBg: Phaser.GameObjects.Rectangle;
  x: number;
  y: number;
  radius: number;
}

interface SwitchVisual {
  def: SwitchDef;
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
}

export class GridScene extends Phaser.Scene {
  private sim!: GridSimulation;
  private audio!: GridAudio;
  private onFrameUpdate!: (snap: SimSnapshot) => void;

  private bgImage!: Phaser.GameObjects.Image;
  private pipeGfx!: Phaser.GameObjects.Graphics;
  private ringGfx!: Phaser.GameObjects.Graphics;
  private cloudGfx!: Phaser.GameObjects.Graphics;
  private warnGfx!: Phaser.GameObjects.Graphics;

  private nodeVisuals = new Map<NodeId, NodeVisual>();
  private switchVisuals = new Map<keyof SwitchState, SwitchVisual>();
  private pipePaths = new Map<string, Array<{ x: number; y: number }>>();

  private animTime = 0;
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;

  constructor() {
    super('GridScene');
  }

  init(data: {
    sim: GridSimulation;
    audio: GridAudio;
    onFrameUpdate: (snap: SimSnapshot) => void;
  }): void {
    this.sim = data.sim;
    this.audio = data.audio;
    this.onFrameUpdate = data.onFrameUpdate;
  }

  preload(): void {
    this.load.image('grid_bg', 'assets/backgrounds/grid_bg.png');
    for (const n of NODES) {
      this.load.image(n.texture, `assets/sprites/${n.texture}.png`);
    }
  }

  create(): void {
    this.nodeVisuals.clear();
    this.switchVisuals.clear();
    this.pipePaths.clear();
    this.animTime = 0;

    // Background image
    this.bgImage = this.add.image(0, 0, 'grid_bg').setOrigin(0.5, 0.5).setDepth(0);

    // Layered graphics
    this.pipeGfx = this.add.graphics().setDepth(2);
    this.ringGfx = this.add.graphics().setDepth(4);
    this.cloudGfx = this.add.graphics().setDepth(8);
    this.warnGfx = this.add.graphics().setDepth(10);

    // Create facility nodes
    for (const def of NODES) {
      const sprite = this.add
        .image(0, 0, def.texture)
        .setOrigin(0.5, 0.5)
        .setDepth(5)
        .setInteractive({ useHandCursor: Boolean(def.clickSwitch) });

      if (def.clickSwitch) {
        const swKey = def.clickSwitch;
        sprite.on('pointerdown', () => {
          this.audio.unlockAndPlayBgm();
          this.sim.toggleSwitch(swKey);
          this.tweens.add({
            targets: sprite,
            scaleX: sprite.scaleX * 0.92,
            scaleY: sprite.scaleY * 0.92,
            duration: 65,
            yoyo: true,
          });
        });
      }

      const badgeBg = this.add
        .rectangle(0, 0, 126, 34, 0x091324, 0.9)
        .setStrokeStyle(1, def.color, 0.55)
        .setDepth(6);

      const titleText = this.add
        .text(0, 0, def.label, {
          fontFamily: '"Chakra Petch", sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#9fb7d4',
        })
        .setOrigin(0.5, 0.5)
        .setDepth(7);

      const valueText = this.add
        .text(0, 0, '0 kW', {
          fontFamily: '"Space Mono", monospace',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#f8fafc',
        })
        .setOrigin(0.5, 0.5)
        .setDepth(7);

      this.nodeVisuals.set(def.id, {
        def,
        sprite,
        titleText,
        valueText,
        badgeBg,
        x: 0,
        y: 0,
        radius: 44,
      });
    }

    // Create interactive circuit breaker switches on pipes
    for (const sdef of SWITCH_DEFS) {
      const container = this.add.container(0, 0).setDepth(9);
      const bg = this.add
        .rectangle(0, 0, 74, 28, 0x0b172b, 0.96)
        .setStrokeStyle(2, 0x38bdf8, 0.85);
      const label = this.add
        .text(0, 0, 'ON', {
          fontFamily: '"Chakra Petch", sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#f8fafc',
        })
        .setOrigin(0.5, 0.5);

      container.add([bg, label]);
      container.setSize(78, 34);
      container.setInteractive({ useHandCursor: true });
      container.on('pointerdown', () => {
        this.audio.unlockAndPlayBgm();
        this.sim.toggleSwitch(sdef.key);
        this.tweens.add({
          targets: container,
          scaleX: 0.9,
          scaleY: 0.9,
          duration: 60,
          yoyo: true,
        });
      });

      this.switchVisuals.set(sdef.key, { def: sdef, container, bg, label });
    }

    this.layoutBoard(this.scale.width, this.scale.height);

    this.resizeHandler = (gameSize: Phaser.Structs.Size) => {
      this.layoutBoard(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
    });
  }

  private layoutBoard(width: number, height: number): void {
    const w = Math.max(320, width);
    const h = Math.max(240, height);

    // Cover background proportionally
    const bgScale = Math.max(w / 2048, h / 1024);
    this.bgImage.setPosition(w * 0.5, h * 0.5).setScale(bgScale);

    // Safe board rectangle clear of top HUD and bottom dock
    const compact = h < 480;
    const topSafe = compact ? 64 : 88;
    const bottomSafe = compact ? 82 : 82;
    const sideSafe = compact ? 22 : 44;

    const boardW = Math.max(260, w - sideSafe * 2);
    const boardH = Math.max(180, h - topSafe - bottomSafe);

    const spritePx = Phaser.Math.Clamp(Math.min(boardW * 0.105, boardH * 0.21), 54, 108);
    const radius = spritePx * 0.56;
    const badgeW = compact ? 104 : 132;
    const badgeH = compact ? 28 : 34;

    for (const nv of this.nodeVisuals.values()) {
      nv.x = sideSafe + nv.def.nx * boardW;
      nv.y = topSafe + nv.def.ny * boardH;
      nv.radius = radius;

      nv.sprite.setPosition(nv.x, nv.y).setDisplaySize(spritePx, spritePx);
      const offset = radius + (compact ? 15 : 21);
      const badgeY = nv.def.id === 'hub' ? nv.y - offset : nv.y + offset;
      nv.badgeBg.setPosition(nv.x, badgeY).setSize(badgeW, badgeH);
      nv.titleText
        .setPosition(nv.x, badgeY - (compact ? 6 : 8))
        .setFontSize(compact ? '9px' : '10px');
      nv.valueText
        .setPosition(nv.x, badgeY + (compact ? 6 : 8))
        .setFontSize(compact ? '10px' : '12px');
    }

    // Recompute pipe waypoints & switch positions
    for (const p of PIPES) {
      const a = this.nodeVisuals.get(p.from)!;
      const b = this.nodeVisuals.get(p.to)!;
      const pts = p.waypoints(a.x, a.y, b.x, b.y);
      this.pipePaths.set(p.id, pts);
    }

    for (const sv of this.switchVisuals.values()) {
      const pts = this.pipePaths.get(sv.def.pipeId);
      if (!pts) continue;
      const pos = this.samplePolyline(pts, sv.def.t);
      sv.container.setPosition(pos.x, pos.y);
      const swScale = compact ? 0.85 : 1;
      sv.container.setScale(swScale);
    }
  }

  private samplePolyline(
    pts: Array<{ x: number; y: number }>,
    t: number,
  ): { x: number; y: number } {
    if (pts.length === 0) return { x: 0, y: 0 };
    if (pts.length === 1) return pts[0];
    let total = 0;
    const segs: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const d = Phaser.Math.Distance.Between(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      segs.push(d);
      total += d;
    }
    if (total <= 0.001) return pts[0];
    let target = Phaser.Math.Clamp(t, 0, 1) * total;
    for (let i = 0; i < segs.length; i++) {
      if (target <= segs[i] || i === segs.length - 1) {
        const localT = segs[i] > 0 ? target / segs[i] : 0;
        return {
          x: Phaser.Math.Linear(pts[i].x, pts[i + 1].x, localT),
          y: Phaser.Math.Linear(pts[i].y, pts[i + 1].y, localT),
        };
      }
      target -= segs[i];
    }
    return pts[pts.length - 1];
  }

  update(_time: number, delta: number): void {
    const dtSec = Math.min(0.1, delta / 1000);
    this.animTime += dtSec;

    this.sim.step(dtSec);
    const snap = this.sim.getSnapshot();

    this.renderPipes(snap);
    this.renderNodeRingsAndLabels(snap);
    this.renderSwitches(snap);
    this.renderStormClouds(snap);
    this.renderWarnings(snap);

    this.onFrameUpdate(snap);
  }

  private renderPipes(snap: SimSnapshot): void {
    const g = this.pipeGfx;
    g.clear();

    const flowMap: Record<string, number> = {
      solarToHub: snap.flows.solarToHub,
      windToHub: snap.flows.windToHub,
      backupToHub: snap.flows.backupToHub,
      hubToStorage: snap.flows.hubToStorage,
      hubToHospital: snap.flows.hubToHospital,
      hubToCity: snap.flows.hubToCity,
      storageToHospital: snap.flows.storageToHospital,
    };

    const enabledMap: Record<string, boolean> = {
      solarToHub: snap.switches.solarToGrid,
      windToHub: snap.switches.windToGrid,
      backupToHub: snap.switches.backupToGrid,
      hubToStorage: snap.switches.storageMode !== 'hold',
      hubToHospital: true,
      hubToCity: snap.switches.cityFeeder !== 'off',
      storageToHospital: snap.switches.emergencyTie,
    };

    for (const p of PIPES) {
      const pts = this.pipePaths.get(p.id);
      if (!pts || pts.length < 2) continue;

      const rawFlow = snap.screen === 'title' ? 140 : flowMap[p.id] ?? 0;
      const absFlow = Math.abs(rawFlow);
      const isEnabled = snap.screen === 'title' ? true : enabledMap[p.id];
      const active = isEnabled && absFlow > 2;

      // Pipe casing
      g.lineStyle(10, 0x0b1628, 0.9);
      this.strokePath(g, pts);

      if (!isEnabled) {
        g.lineStyle(2.5, 0x334155, 0.45);
        this.strokePath(g, pts);
        continue;
      }

      // Outer glow
      const glowAlpha = active ? Phaser.Math.Clamp(0.18 + (absFlow / 340) * 0.35, 0.18, 0.55) : 0.1;
      const glowWidth = active ? Phaser.Math.Clamp(7 + (absFlow / 300) * 6, 7, 13) : 5;
      g.lineStyle(glowWidth, p.color, glowAlpha);
      this.strokePath(g, pts);

      // Core conduit line
      g.lineStyle(active ? 3.2 : 2, p.color, active ? 0.95 : 0.35);
      this.strokePath(g, pts);

      // Animated directional energy pulses
      if (active) {
        const dir = rawFlow >= 0 ? 1 : -1;
        const speed = 0.22 + Math.min(0.65, absFlow / 420);
        const count = Math.max(2, Math.min(7, Math.ceil(absFlow / 60)));
        for (let i = 0; i < count; i++) {
          let t = (this.animTime * speed * dir + i / count) % 1;
          if (t < 0) t += 1;
          const pos = this.samplePolyline(pts, t);
          g.fillStyle(p.color, 0.35);
          g.fillCircle(pos.x, pos.y, 7.5);
          g.fillStyle(0xffffff, 0.95);
          g.fillCircle(pos.x, pos.y, 3.6);
        }
      }
    }
  }

  private strokePath(g: Phaser.GameObjects.Graphics, pts: Array<{ x: number; y: number }>): void {
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      g.lineTo(pts[i].x, pts[i].y);
    }
    g.strokePath();
  }

  private renderNodeRingsAndLabels(snap: SimSnapshot): void {
    const g = this.ringGfx;
    g.clear();

    const drawRing = (id: NodeId, ratio: number, color: number, text: string) => {
      const nv = this.nodeVisuals.get(id)!;
      const r = nv.radius + 4;
      g.lineStyle(4, 0x16253d, 0.85);
      g.strokeCircle(nv.x, nv.y, r);

      const clamped = Phaser.Math.Clamp(ratio, 0, 1);
      if (clamped > 0.01) {
        g.lineStyle(4, color, 0.95);
        g.beginPath();
        g.arc(nv.x, nv.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamped, false);
        g.strokePath();
      }
      nv.valueText.setText(text);
    };

    drawRing(
      'solar',
      snap.solarActiveKw / 440,
      0xfbbf24,
      `${Math.round(snap.solarActiveKw)} kW`,
    );
    drawRing(
      'wind',
      snap.windActiveKw / 260,
      0x22d3ee,
      `${Math.round(snap.windActiveKw)} kW`,
    );
    drawRing(
      'backup',
      snap.backupKw / 220,
      snap.backupKw > 0 ? 0xf97316 : 0x64748b,
      snap.backupKw > 0 ? `+${Math.round(snap.backupKw)} kW` : 'STANDBY',
    );
    drawRing(
      'hub',
      snap.hubThroughputKw / 600,
      snap.strains.hub ? 0xf97316 : 0x38bdf8,
      `${Math.round(snap.hubThroughputKw)} kW BUS`,
    );

    const storPct = snap.storedKwh / snap.storageCapacityKwh;
    const storFlowStr =
      snap.storageFlowKw > 2
        ? `-${Math.round(snap.storageFlowKw)}kW`
        : snap.storageFlowKw < -2
          ? `+${Math.round(-snap.storageFlowKw)}kW`
          : 'IDLE';
    drawRing(
      'storage',
      storPct,
      0x34d399,
      `${Math.round(snap.storedKwh)}kWh ${storFlowStr}`,
    );

    const hospRatio = snap.hospitalSuppliedKw / Math.max(1, snap.hospitalDemandKw);
    drawRing(
      'hospital',
      hospRatio,
      snap.strains.hospital ? 0xff2244 : 0xf43f5e,
      `${Math.round(snap.hospitalSuppliedKw)}/${Math.round(snap.hospitalDemandKw)} kW`,
    );

    const cityRatio = snap.citySuppliedKw / Math.max(1, snap.cityDemandKw);
    drawRing(
      'city',
      cityRatio,
      snap.strains.city ? 0xf59e0b : 0xc084fc,
      `${Math.round(snap.citySuppliedKw)}/${Math.round(snap.cityDemandKw)} kW`,
    );
  }

  private renderSwitches(snap: SimSnapshot): void {
    const sw = snap.switches;
    const styleSwitch = (key: keyof SwitchState, text: string, active: boolean, accent: number) => {
      const sv = this.switchVisuals.get(key);
      if (!sv) return;
      sv.label.setText(text);
      sv.bg.setFillStyle(active ? 0x0f2542 : 0x111827, 0.96);
      sv.bg.setStrokeStyle(2, active ? accent : 0x475569, active ? 0.95 : 0.7);
      sv.label.setColor(active ? '#ffffff' : '#94a3b8');
    };

    styleSwitch('solarToGrid', sw.solarToGrid ? 'SOLAR ON' : 'SOLAR OFF', sw.solarToGrid, 0xfbbf24);
    styleSwitch('windToGrid', sw.windToGrid ? 'WIND ON' : 'WIND OFF', sw.windToGrid, 0x22d3ee);
    styleSwitch('backupToGrid', sw.backupToGrid ? 'GEN ACTIVE' : 'GEN OFF', sw.backupToGrid, 0xf97316);

    const modeLabel =
      sw.storageMode === 'charge'
        ? 'CHARGE'
        : sw.storageMode === 'discharge'
          ? 'DISCHARGE'
          : 'HOLD';
    const modeColor =
      sw.storageMode === 'charge'
        ? 0x34d399
        : sw.storageMode === 'discharge'
          ? 0x38bdf8
          : 0x94a3b8;
    styleSwitch('storageMode', modeLabel, sw.storageMode !== 'hold', modeColor);

    const cityLabel =
      sw.cityFeeder === 'full' ? 'CITY 100%' : sw.cityFeeder === 'eco' ? 'ECO 50%' : 'CITY OFF';
    styleSwitch(
      'cityFeeder',
      cityLabel,
      sw.cityFeeder !== 'off',
      sw.cityFeeder === 'eco' ? 0xfbbf24 : 0xc084fc,
    );

    styleSwitch(
      'emergencyTie',
      sw.emergencyTie ? 'EMERG TIE' : 'TIE OFF',
      sw.emergencyTie,
      0x34d399,
    );
  }

  private renderStormClouds(snap: SimSnapshot): void {
    const g = this.cloudGfx;
    g.clear();
    if (snap.cloudFactor <= 0.04) return;

    const solar = this.nodeVisuals.get('solar')!;
    const alpha = Math.min(0.82, snap.cloudFactor * 1.05);
    const drift = Math.sin(this.animTime * 1.6) * 14;

    // Sweeping dark storm cloud silhouettes over Solar Array
    g.fillStyle(0x1e293b, alpha * 0.85);
    g.fillEllipse(solar.x + drift - 18, solar.y - 12, 92, 46);
    g.fillEllipse(solar.x + drift + 22, solar.y + 4, 84, 42);
    g.fillStyle(0x0f172a, alpha * 0.9);
    g.fillEllipse(solar.x - drift * 0.6, solar.y + 10, 74, 34);

    // Subtle storm lightning flicker
    if (Math.sin(this.animTime * 19) > 0.86) {
      g.lineStyle(2.5, 0xfef08a, 0.9);
      g.beginPath();
      g.moveTo(solar.x + drift, solar.y - 8);
      g.lineTo(solar.x + drift - 7, solar.y + 5);
      g.lineTo(solar.x + drift + 4, solar.y + 7);
      g.lineTo(solar.x + drift - 3, solar.y + 22);
      g.strokePath();
    }
  }

  private renderWarnings(snap: SimSnapshot): void {
    const g = this.warnGfx;
    g.clear();
    if (snap.screen !== 'playing') return;

    const pulse = 0.55 + 0.45 * Math.sin(this.animTime * 9);
    const drawTriangle = (nodeId: NodeId, color: number) => {
      const nv = this.nodeVisuals.get(nodeId)!;
      const wx = nv.x + nv.radius + 10;
      const wy = nv.y - nv.radius + 4;
      const s = 13;

      g.fillStyle(color, 0.25 + pulse * 0.7);
      g.lineStyle(2, 0xffffff, 0.95);
      g.beginPath();
      g.moveTo(wx, wy - s);
      g.lineTo(wx + s, wy + s * 0.85);
      g.lineTo(wx - s, wy + s * 0.85);
      g.closePath();
      g.fillPath();
      g.strokePath();

      // Exclamation mark inside triangle
      g.fillStyle(0x0b1220, 1);
      g.fillRect(wx - 1.5, wy - 5, 3, 7);
      g.fillRect(wx - 1.5, wy + 4, 3, 3);
    };

    if (snap.strains.hospital) drawTriangle('hospital', 0xf43f5e);
    if (snap.strains.city) drawTriangle('city', 0xf59e0b);
    if (snap.strains.hub) drawTriangle('hub', 0xf97316);
    if (snap.strains.solar) drawTriangle('solar', 0xfbbf24);
    if (snap.strains.storage) drawTriangle('storage', 0xf59e0b);
  }
}
