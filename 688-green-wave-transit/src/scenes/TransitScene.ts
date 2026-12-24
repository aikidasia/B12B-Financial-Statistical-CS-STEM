import Phaser from 'phaser';
import type { TrafficSimulation } from '../simulation';
import type { AudioController } from '../audio';
import type { JunctionState, VehicleEntity } from '../types';

export class TransitScene extends Phaser.Scene {
  private sim!: TrafficSimulation;
  private audio!: AudioController;
  private onReadyCallback?: () => void;

  private bgTile!: Phaser.GameObjects.TileSprite;
  private roadGraphics!: Phaser.GameObjects.Graphics;
  private dynamicGraphics!: Phaser.GameObjects.Graphics;

  private vehicleSprites = new Map<number, Phaser.GameObjects.Image>();
  private warningSprites = new Map<string, Phaser.GameObjects.Image>();
  private junctionLabels = new Map<string, Phaser.GameObjects.Text>();
  private pulseTexts = new Map<number, Phaser.GameObjects.Text>();
  private hitZones: Phaser.GameObjects.Zone[] = [];

  private hoveredJunctionId: string | null = null;
  private hoveredSegmentId: string | null = null;
  private sectorLoadedHandler?: () => void;
  private resizeHandler?: () => void;

  constructor() {
    super({ key: 'TransitScene' });
  }

  public bindSystems(sim: TrafficSimulation, audio: AudioController, onReady?: () => void): void {
    this.sim = sim;
    this.audio = audio;
    this.onReadyCallback = onReady;
  }

  public preload(): void {
    this.load.image('city_grid_bg', 'assets/backgrounds/city_grid_bg.png');
    this.load.image('car_sedan', 'assets/sprites/car_sedan.png');
    this.load.image('car_compact', 'assets/sprites/car_compact.png');
    this.load.image('bus_transit', 'assets/sprites/bus_transit.png');
    this.load.image('warning_triangle', 'assets/sprites/warning_triangle.png');
  }

  public create(): void {
    this.cameras.main.setBackgroundColor('#0a101b');

    // Subtle dark blueprint backdrop
    this.bgTile = this.add
      .tileSprite(0, 0, 2400, 1400, 'city_grid_bg')
      .setOrigin(0.5, 0.5)
      .setAlpha(0.32)
      .setDepth(0);

    this.roadGraphics = this.add.graphics().setDepth(2);
    this.dynamicGraphics = this.add.graphics().setDepth(6);

    this.rebuildSectorObjects();

    this.sectorLoadedHandler = () => {
      this.rebuildSectorObjects();
      this.updateCameraLayout();
    };
    this.sim.events.on('sectorLoaded', this.sectorLoadedHandler);

    this.resizeHandler = () => this.updateCameraLayout();
    this.scale.on('resize', this.resizeHandler);
    this.updateCameraLayout();

    this.events.once('shutdown', () => {
      if (this.sectorLoadedHandler) {
        this.sim.events.off('sectorLoaded', this.sectorLoadedHandler);
      }
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
      this.clearDynamicEntities();
    });

    if (this.onReadyCallback) {
      this.onReadyCallback();
    }
  }

  private clearDynamicEntities(): void {
    for (const s of this.vehicleSprites.values()) s.destroy();
    this.vehicleSprites.clear();
    for (const w of this.warningSprites.values()) w.destroy();
    this.warningSprites.clear();
    for (const t of this.junctionLabels.values()) t.destroy();
    this.junctionLabels.clear();
    for (const p of this.pulseTexts.values()) p.destroy();
    this.pulseTexts.clear();
    for (const z of this.hitZones) z.destroy();
    this.hitZones = [];
  }

  private rebuildSectorObjects(): void {
    this.clearDynamicEntities();

    const w = this.sim.sector.worldWidth;
    const h = this.sim.sector.worldHeight;
    this.bgTile.setPosition(w / 2, h / 2);
    this.bgTile.setSize(w + 900, h + 700);

    // Interactive corridor segment hit zones (tap segment between junctions to toggle BRT bus lane)
    for (const seg of this.sim.segments) {
      const cx = (seg.x1 + seg.x2) / 2;
      const cy = (seg.y1 + seg.y2) / 2;
      const len = Math.max(40, Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1) - 104);
      const zone = this.add
        .zone(cx, cy, seg.axis === 'H' ? len : 72, seg.axis === 'H' ? 72 : len)
        .setInteractive({ useHandCursor: true })
        .setDepth(14);

      zone.on('pointerover', () => {
        this.hoveredSegmentId = seg.id;
      });
      zone.on('pointerout', () => {
        if (this.hoveredSegmentId === seg.id) this.hoveredSegmentId = null;
      });
      zone.on('pointerdown', () => {
        if (this.sim.screen !== 'playing') return;
        this.audio.unlockAndStartBgm();
        const changed = this.sim.toggleBusLane(seg.id);
        if (changed) this.audio.playUpgrade();
        else this.audio.playClick();
      });
      this.hitZones.push(zone);
    }

    // Interactive intersection hit zones, labels, and gridlock warning triangles
    for (const j of this.sim.junctions) {
      const zone = this.add
        .zone(j.x, j.y, 96, 96)
        .setInteractive({ useHandCursor: true })
        .setDepth(16);

      zone.on('pointerover', () => {
        this.hoveredJunctionId = j.id;
      });
      zone.on('pointerout', () => {
        if (this.hoveredJunctionId === j.id) this.hoveredJunctionId = null;
      });
      zone.on('pointerdown', () => {
        if (this.sim.screen !== 'playing') return;
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.sim.selectJunction(j.id);
      });
      this.hitZones.push(zone);

      const label = this.add
        .text(j.x, j.y - 54, j.id, {
          fontFamily: 'SpaceMono, monospace',
          fontSize: '13px',
          color: '#e2e8f0',
          backgroundColor: 'rgba(10, 16, 27, 0.85)',
          padding: { x: 6, y: 2 }
        })
        .setOrigin(0.5, 0.5)
        .setDepth(15);
      this.junctionLabels.set(j.id, label);

      const warn = this.add
        .image(j.x, j.y - 4, 'warning_triangle')
        .setDisplaySize(54, 54)
        .setDepth(18)
        .setVisible(false);
      this.warningSprites.set(j.id, warn);
    }

    this.drawStaticRoads();
  }

  public updateCameraLayout(): void {
    const cam = this.cameras?.main;
    if (!cam || !this.sim) return;

    const vw = this.scale.width;
    const vh = this.scale.height;
    const worldW = this.sim.sector.worldWidth;
    const worldH = this.sim.sector.worldHeight;

    // Reserve clean visual breathing room for top HUD and bottom inspector/dock
    const topPad = vh < 500 ? 60 : 78;
    const bottomPad = vh < 500 ? 150 : 255;
    const sidePad = vw < 900 ? 24 : 48;

    const availW = Math.max(240, vw - sidePad * 2);
    const availH = Math.max(160, vh - topPad - bottomPad);
    const zoom = Math.min(availW / worldW, availH / worldH, 1.18);

    cam.setZoom(zoom);
    // Position world center squarely inside the open band between top HUD and bottom inspector
    const yOffsetWorld = (bottomPad - topPad) / (2 * zoom);
    cam.centerOn(worldW / 2, worldH / 2 + yOffsetWorld);
  }

  public update(_time: number, delta: number): void {
    if (!this.sim) return;
    this.sim.step(delta / 1000);
    this.drawStaticRoads();
    this.drawDynamicOverlay();
    this.syncVehicleSprites();
    this.syncPulseTexts();
  }

  private drawStaticRoads(): void {
    const g = this.roadGraphics;
    g.clear();

    const w = this.sim.sector.worldWidth;
    const h = this.sim.sector.worldHeight;

    // Draw vertical cross-streets
    const drawnX = new Set<number>();
    for (const j of this.sim.junctions) {
      if (drawnX.has(j.x)) continue;
      drawnX.add(j.x);

      // Asphalt surface
      g.fillStyle(0x162133, 0.96);
      g.fillRect(j.x - 28, -80, 56, h + 160);

      // Crisp road borders
      g.lineStyle(2, 0x334155, 0.9);
      g.lineBetween(j.x - 28, -80, j.x - 28, h + 80);
      g.lineBetween(j.x + 28, -80, j.x + 28, h + 80);

      // Dashed center divider
      g.lineStyle(1.5, 0x64748b, 0.65);
      for (let y = -60; y < h + 60; y += 22) {
        g.lineBetween(j.x, y, j.x, y + 10);
      }
    }

    // Draw horizontal main corridors
    for (const c of this.sim.sector.corridors) {
      // Wide corridor footprint (accommodates outer BRT lanes cleanly)
      g.fillStyle(0x192538, 0.98);
      g.fillRect(-80, c.coord - 40, w + 160, 80);

      // Road outer curbs
      g.lineStyle(2, 0x38bdf8, 0.35);
      g.lineBetween(-80, c.coord - 40, w + 80, c.coord - 40);
      g.lineBetween(-80, c.coord + 40, w + 80, c.coord + 40);

      // Subtle inner lane divider
      g.lineStyle(1, 0x475569, 0.5);
      g.lineBetween(-80, c.coord - 23, w + 80, c.coord - 23);
      g.lineBetween(-80, c.coord + 23, w + 80, c.coord + 23);

      // Double amber median line
      g.lineStyle(1.5, 0xf59e0b, 0.55);
      g.lineBetween(-80, c.coord - 1.5, w + 80, c.coord - 1.5);
      g.lineBetween(-80, c.coord + 1.5, w + 80, c.coord + 1.5);
    }

    // Draw Dedicated Bus Lanes (BRT) on active segments
    const pulseShift = (this.sim.simTime * 48) % 28;
    for (const seg of this.sim.segments) {
      const minX = Math.min(seg.x1, seg.x2) + 38;
      const maxX = Math.max(seg.x1, seg.x2) - 38;
      const hovered = this.hoveredSegmentId === seg.id;

      if (seg.busLane) {
        // Glowing emerald BRT outer lanes (both Westbound top and Eastbound bottom)
        g.fillStyle(0x10b981, 0.28);
        g.fillRect(minX, seg.y1 - 39, maxX - minX, 16);
        g.fillRect(minX, seg.y1 + 23, maxX - minX, 16);

        g.lineStyle(2, 0x34d399, 0.9);
        g.lineBetween(minX, seg.y1 - 23, maxX, seg.y1 - 23);
        g.lineBetween(minX, seg.y1 + 23, maxX, seg.y1 + 23);

        // Animated transit chevrons along BRT lanes
        g.lineStyle(2, 0x6ee7b7, 0.8);
        for (let x = minX + pulseShift; x < maxX - 10; x += 28) {
          // Eastbound chevron (bottom lane)
          g.lineBetween(x - 4, seg.y1 + 27, x + 2, seg.y1 + 31);
          g.lineBetween(x - 4, seg.y1 + 35, x + 2, seg.y1 + 31);
        }
        for (let x = maxX - pulseShift; x > minX + 10; x -= 28) {
          // Westbound chevron (top lane)
          g.lineBetween(x + 4, seg.y1 - 35, x - 2, seg.y1 - 31);
          g.lineBetween(x + 4, seg.y1 - 27, x - 2, seg.y1 - 31);
        }
      } else if (hovered) {
        g.fillStyle(0x38bdf8, 0.14);
        g.fillRect(minX, seg.y1 - 39, maxX - minX, 16);
        g.fillRect(minX, seg.y1 + 23, maxX - minX, 16);
      }
    }
  }

  private drawDynamicOverlay(): void {
    const g = this.dynamicGraphics;
    g.clear();

    const t = this.sim.simTime;

    // 1. Animated Green-Wave Pulses along corridors where upstream junction is EW_GREEN
    for (const seg of this.sim.segments) {
      const fromJ = this.sim.getJunction(seg.fromId);
      const toJ = this.sim.getJunction(seg.toId);
      if (!fromJ || !toJ) continue;

      const waveActive =
        (fromJ.mode !== 'signal' || fromJ.phase === 'EW_GREEN') &&
        (toJ.mode !== 'signal' || toJ.phase === 'EW_GREEN') &&
        !fromJ.gridlocked &&
        !toJ.gridlocked;

      if (waveActive) {
        const waveFrac = (t * 0.75) % 1;
        const px = Phaser.Math.Linear(seg.x1 + 42, seg.x2 - 42, waveFrac);
        g.lineStyle(3, 0x10b981, 0.55);
        g.lineBetween(px - 16, seg.y1, px + 16, seg.y1);
      }
    }

    // 2. Render each Intersection (Signalized or Roundabout)
    for (const j of this.sim.junctions) {
      this.drawJunction(g, j, t);
    }

    // 3. Subtle emerald transit halo around active buses
    for (const v of this.sim.vehicles) {
      if (v.kind === 'bus') {
        const pulseR = 19 + Math.sin(t * 7 + v.id) * 2.5;
        g.lineStyle(2, v.inBusLane ? 0x34d399 : 0x10b981, v.inBusLane ? 0.65 : 0.32);
        g.strokeCircle(v.x, v.y, pulseR);
      }
    }
  }

  private drawJunction(g: Phaser.GameObjects.Graphics, j: JunctionState, t: number): void {
    const selected = this.sim.selectedJunctionId === j.id;
    const hovered = this.hoveredJunctionId === j.id;

    // Intersection box pad
    g.fillStyle(0x1e293b, 0.98);
    g.fillRect(j.x - 38, j.y - 38, 76, 76);

    // Selection or Bottleneck halo
    if (j.gridlocked) {
      const flash = 0.45 + 0.5 * Math.abs(Math.sin(t * 8));
      g.lineStyle(4, 0xef4444, flash);
      g.strokeCircle(j.x, j.y, 50);
      g.fillStyle(0xef4444, 0.18 * flash);
      g.fillCircle(j.x, j.y, 48);
    } else if (j.isBottleneck) {
      const pulse = 0.55 + 0.35 * Math.sin(t * 5);
      g.lineStyle(3, 0xf59e0b, pulse);
      g.strokeCircle(j.x, j.y, 48);
    }

    if (selected) {
      g.lineStyle(3, 0x38bdf8, 0.95);
      g.strokeCircle(j.x, j.y, 44);
    } else if (hovered) {
      g.lineStyle(2, 0x38bdf8, 0.55);
      g.strokeCircle(j.x, j.y, 44);
    }

    if (j.mode === 'signal') {
      // Signalized stop-bars (color-coded E-W and N-S phases)
      const ewColor =
        j.phase === 'EW_GREEN' ? 0x10b981 : j.phase === 'EW_YELLOW' ? 0xf59e0b : 0xef4444;
      const nsColor =
        j.phase === 'NS_GREEN' ? 0x10b981 : j.phase === 'NS_YELLOW' ? 0xf59e0b : 0xef4444;

      // E-W stop bars (left & right approaches)
      g.lineStyle(4, ewColor, 0.95);
      g.lineBetween(j.x - 41, j.y + 4, j.x - 41, j.y + 36);
      g.lineBetween(j.x + 41, j.y - 36, j.x + 41, j.y - 4);

      // N-S stop bars (top & bottom approaches)
      g.lineStyle(4, nsColor, 0.95);
      g.lineBetween(j.x - 24, j.y - 41, j.x - 4, j.y - 41);
      g.lineBetween(j.x + 4, j.y + 41, j.x + 24, j.y + 41);

      // Central schematic signal phase dial
      g.fillStyle(0x0f172a, 0.95);
      g.fillCircle(j.x, j.y, 17);
      g.lineStyle(2, 0x334155, 0.9);
      g.strokeCircle(j.x, j.y, 17);

      const activeColor = j.phase === 'EW_GREEN' || j.phase === 'NS_GREEN' ? 0x10b981 : 0xf59e0b;
      const startAngle = -Math.PI / 2;
      const endAngle = startAngle + (1 - j.phaseProgress) * Math.PI * 2;
      g.lineStyle(3.5, activeColor, 0.95);
      g.beginPath();
      g.arc(j.x, j.y, 13, startAngle, endAngle, false);
      g.strokePath();

      // Directional green arrow indicator inside dial
      g.lineStyle(2.5, j.phase.startsWith('EW') ? ewColor : nsColor, 1);
      if (j.phase.startsWith('EW')) {
        g.lineBetween(j.x - 6, j.y, j.x + 6, j.y);
      } else {
        g.lineBetween(j.x, j.y - 6, j.x, j.y + 6);
      }
    } else {
      // Roundabout geometry (Standard 1-Lane vs Turbo 2-Lane)
      const isTurbo = j.mode === 'roundabout_turbo';
      const outerR = isTurbo ? 39 : 34;
      const innerR = isTurbo ? 16 : 14;

      g.fillStyle(0x162133, 1);
      g.fillCircle(j.x, j.y, outerR);
      g.lineStyle(2.5, isTurbo ? 0x38bdf8 : 0x10b981, 0.85);
      g.strokeCircle(j.x, j.y, outerR);

      if (isTurbo) {
        g.lineStyle(1.5, 0x94a3b8, 0.55);
        g.strokeCircle(j.x, j.y, (outerR + innerR) / 2);
      }

      // Central plaza island
      g.fillStyle(isTurbo ? 0x0ea5e9 : 0x10b981, 0.25);
      g.fillCircle(j.x, j.y, innerR);
      g.lineStyle(2, isTurbo ? 0x38bdf8 : 0x34d399, 0.95);
      g.strokeCircle(j.x, j.y, innerR);

      // Rotating flow arc around roundabout
      const spin = (t * (isTurbo ? 2.4 : 1.5)) % (Math.PI * 2);
      g.lineStyle(2.5, isTurbo ? 0x7dd3fc : 0x6ee7b7, 0.85);
      g.beginPath();
      g.arc(j.x, j.y, innerR + 6, spin, spin + Math.PI * 0.75, false);
      g.strokePath();
    }

    // Update label text & warning triangle sprite
    const label = this.junctionLabels.get(j.id);
    if (label) {
      const modeTag =
        j.mode === 'signal'
          ? `+${j.offset}s`
          : j.mode === 'roundabout_turbo'
            ? 'TURBO'
            : 'RDB';
      const statusTag = j.gridlocked ? ' [LOCK]' : j.isBottleneck ? ' [!]' : '';
      label.setText(`${j.id} ${modeTag}${statusTag}`);
      label.setColor(j.gridlocked ? '#fca5a5' : j.isBottleneck ? '#fcd34d' : selected ? '#38bdf8' : '#e2e8f0');
    }

    const warn = this.warningSprites.get(j.id);
    if (warn) {
      warn.setVisible(j.gridlocked);
      if (j.gridlocked) {
        const blink = 0.65 + 0.35 * Math.sin(t * 11);
        const bob = Math.sin(t * 7) * 3;
        warn.setAlpha(blink);
        warn.setPosition(j.x, j.y - 4 + bob);
        const s = 0.21 + 0.025 * Math.sin(t * 11);
        warn.setScale(s);
      }
    }
  }

  private syncVehicleSprites(): void {
    const activeIds = new Set<number>();

    for (const v of this.sim.vehicles) {
      activeIds.add(v.id);
      let sprite = this.vehicleSprites.get(v.id);
      if (!sprite) {
        const key = v.kind === 'bus' ? 'bus_transit' : v.kind === 'sedan' ? 'car_sedan' : 'car_compact';
        sprite = this.add.image(v.x, v.y, key).setDepth(v.kind === 'bus' ? 10 : 8);
        // Uniform scale based on 512x256 source sprites (crisp with LINEAR_MIPMAP_LINEAR)
        const scale = v.kind === 'bus' ? 0.088 : v.kind === 'sedan' ? 0.058 : 0.053;
        sprite.setScale(scale);
        this.vehicleSprites.set(v.id, sprite);
      }

      sprite.setPosition(v.x, v.y);
      sprite.setRotation(this.dirToAngle(v.dir));
    }

    for (const [id, sprite] of this.vehicleSprites.entries()) {
      if (!activeIds.has(id)) {
        sprite.destroy();
        this.vehicleSprites.delete(id);
      }
    }
  }

  private syncPulseTexts(): void {
    const activeIds = new Set<number>();
    for (const p of this.sim.pulses) {
      activeIds.add(p.id);
      let txt = this.pulseTexts.get(p.id);
      if (!txt) {
        txt = this.add
          .text(p.x, p.y, p.text, {
            fontFamily: 'SpaceMono, monospace',
            fontSize: '12px',
            color: '#6ee7b7',
            stroke: '#06101a',
            strokeThickness: 3
          })
          .setOrigin(0.5, 0.5)
          .setDepth(17);
        this.pulseTexts.set(p.id, txt);
      }
      txt.setPosition(p.x, p.y);
      txt.setAlpha(Math.max(0, 1 - p.age / p.duration));
    }

    for (const [id, txt] of this.pulseTexts.entries()) {
      if (!activeIds.has(id)) {
        txt.destroy();
        this.pulseTexts.delete(id);
      }
    }
  }

  private dirToAngle(dir: VehicleEntity['dir']): number {
    switch (dir) {
      case 'E':
        return 0;
      case 'S':
        return Math.PI / 2;
      case 'W':
        return Math.PI;
      case 'N':
        return -Math.PI / 2;
    }
  }
}
