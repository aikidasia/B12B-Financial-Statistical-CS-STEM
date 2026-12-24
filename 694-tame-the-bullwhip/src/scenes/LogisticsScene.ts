import Phaser from 'phaser';
import { TIER_CONFIGS } from '../sim';
import type { SupplyChainSim } from '../sim';
import type { TierId, WeekSnapshot } from '../types';

interface TierVisual {
  id: TierId;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  cardBg: Phaser.GameObjects.Graphics;
  gaugeGfx: Phaser.GameObjects.Graphics;
  beaconGfx: Phaser.GameObjects.Graphics;
  titleText: Phaser.GameObjects.Text;
  invText: Phaser.GameObjects.Text;
  statsText: Phaser.GameObjects.Text;
  alertText: Phaser.GameObjects.Text;
  hitZone: Phaser.GameObjects.Zone;
  displayInv: number;
}

interface MovingTruck {
  sprite: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  startX: number;
  endX: number;
  y: number;
  progress: number;
  duration: number;
}

interface MovingOrderPacket {
  gfx: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  startX: number;
  endX: number;
  y: number;
  progress: number;
  duration: number;
  colorHex: number;
}

export class LogisticsScene extends Phaser.Scene {
  private sim!: SupplyChainSim;
  private onSelectTier?: (tier: TierId) => void;
  private onReady?: () => void;

  private bgImage?: Phaser.GameObjects.Image;
  private roadGfx?: Phaser.GameObjects.Graphics;
  private posArcGfx?: Phaser.GameObjects.Graphics;
  private customerGfx?: Phaser.GameObjects.Graphics;
  private rawGfx?: Phaser.GameObjects.Graphics;

  private customerLabel?: Phaser.GameObjects.Text;
  private customerDemandText?: Phaser.GameObjects.Text;
  private rawLabel?: Phaser.GameObjects.Text;
  private rawStatusText?: Phaser.GameObjects.Text;
  private flowHintText?: Phaser.GameObjects.Text;

  private tierVisuals: TierVisual[] = [];
  private trucks: MovingTruck[] = [];
  private packets: MovingOrderPacket[] = [];

  private selectedTier: TierId | 'all' = 'all';
  private elapsed = 0;

  // Dynamic layout coordinates
  private customerX = 80;
  private rawX = 1200;
  private centerY = 300;
  private cardW = 160;
  private cardH = 190;
  private topSafe = 54;
  private bottomSafe = 194;

  constructor() {
    super({ key: 'LogisticsScene' });
  }

  public bind(sim: SupplyChainSim, onSelectTier: (tier: TierId) => void, onReady: () => void): void {
    this.sim = sim;
    this.onSelectTier = onSelectTier;
    this.onReady = onReady;
  }

  public preload(): void {
    this.load.image('logistics_map', 'assets/backgrounds/logistics_map.png');
    this.load.image('retailer_store', 'assets/sprites/retailer_store.png');
    this.load.image('wholesaler_hub', 'assets/sprites/wholesaler_hub.png');
    this.load.image('distributor_depot', 'assets/sprites/distributor_depot.png');
    this.load.image('factory_plant', 'assets/sprites/factory_plant.png');
    this.load.image('cargo_truck', 'assets/sprites/cargo_truck.png');
  }

  public create(): void {
    this.tierVisuals = [];
    this.trucks = [];
    this.packets = [];
    this.elapsed = 0;

    // 1. Background blueprint map
    this.bgImage = this.add.image(0, 0, 'logistics_map').setOrigin(0.5, 0.5).setDepth(0);
    this.bgImage.setAlpha(0.75);

    // 2. Trade corridors & POS telemetry arcs
    this.roadGfx = this.add.graphics().setDepth(2);
    this.posArcGfx = this.add.graphics().setDepth(3);

    // 3. Customer node (far left) & Raw Material node (far right)
    this.customerGfx = this.add.graphics().setDepth(4);
    this.customerLabel = this.add
      .text(0, 0, 'CUSTOMER', {
        fontFamily: '"Chakra Petch", sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0.5)
      .setDepth(6);

    this.customerDemandText = this.add
      .text(0, 0, '100\nu/wk', {
        fontFamily: '"Space Mono", monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(6);

    this.rawGfx = this.add.graphics().setDepth(4);
    this.rawLabel = this.add
      .text(0, 0, 'RAW MAT', {
        fontFamily: '"Chakra Petch", sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setDepth(6);

    this.rawStatusText = this.add
      .text(0, 0, 'OPEN\n100%', {
        fontFamily: '"Space Mono", monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#34d399',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(6);

    this.flowHintText = this.add
      .text(0, 0, 'ORDERS  -->   |   <--  SHIPMENTS (2W LEAD TIME)', {
        fontFamily: '"Space Mono", monospace',
        fontSize: '11px',
        color: '#64748b',
      })
      .setOrigin(0.5)
      .setDepth(5);

    // 4. Create the 4 Tier Visuals
    for (let i = 0; i < 4; i++) {
      const cfg = TIER_CONFIGS[i];
      const cardBg = this.add.graphics().setDepth(4);
      const sprite = this.add.image(0, 0, cfg.spriteKey).setOrigin(0.5).setDepth(6);
      const gaugeGfx = this.add.graphics().setDepth(7);
      const beaconGfx = this.add.graphics().setDepth(8);

      const titleText = this.add
        .text(0, 0, cfg.name.toUpperCase(), {
          fontFamily: '"Chakra Petch", sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: cfg.color,
        })
        .setOrigin(0.5)
        .setDepth(8);

      const invText = this.add
        .text(0, 0, '110 u', {
          fontFamily: '"Space Mono", monospace',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#f8fafc',
        })
        .setOrigin(0.5)
        .setDepth(8);

      const statsText = this.add
        .text(0, 0, 'ORD 100 | SHP 100', {
          fontFamily: '"Space Mono", monospace',
          fontSize: '10px',
          color: '#cbd5e1',
        })
        .setOrigin(0.5)
        .setDepth(8);

      const alertText = this.add
        .text(0, 0, '', {
          fontFamily: '"Space Mono", monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#fecaca',
        })
        .setOrigin(0.5)
        .setDepth(9);

      const hitZone = this.add.zone(0, 0, 140, 170).setInteractive({ useHandCursor: true }).setDepth(10);
      hitZone.on('pointerdown', () => {
        this.onSelectTier?.(cfg.id);
      });

      this.tierVisuals.push({
        id: cfg.id,
        x: 0,
        y: 0,
        sprite,
        cardBg,
        gaugeGfx,
        beaconGfx,
        titleText,
        invText,
        statsText,
        alertText,
        hitZone,
        displayInv: 110,
      });
    }

    this.layout();

    const handleResize = () => this.layout();
    this.scale.on('resize', handleResize);
    this.events.once('shutdown', () => {
      this.scale.off('resize', handleResize);
      this.clearTransits();
    });

    this.onReady?.();
  }

  public setSelectedTier(tier: TierId | 'all'): void {
    this.selectedTier = tier;
  }

  public triggerWeekVisuals(snapshot: WeekSnapshot): void {
    if (!this.scene || !this.scene.isActive()) return;

    const laneOrderY = this.centerY - this.cardH * 0.34;
    const laneShipY = this.centerY + this.cardH * 0.36;

    // Spawn upstream order packets (Left -> Right)
    for (let i = 0; i < 3; i++) {
      const fromX = this.tierVisuals[i].x + this.cardW * 0.42;
      const toX = this.tierVisuals[i + 1].x - this.cardW * 0.42;
      const qty = snapshot.orders[i];
      this.spawnOrderPacket(fromX, toX, laneOrderY, qty, TIER_CONFIGS[i].colorHex);
    }

    // Spawn downstream cargo trucks (Right -> Left)
    // Factory -> Distributor -> Wholesaler -> Retailer -> Customer
    for (let i = 3; i >= 0; i--) {
      const fromX = this.tierVisuals[i].x - this.cardW * 0.4;
      const toX = i === 0 ? this.customerX + 34 : this.tierVisuals[i - 1].x + this.cardW * 0.4;
      const qty = snapshot.shipments[i];
      if (qty > 0) {
        this.spawnTruck(fromX, toX, laneShipY, qty);
      }
    }
  }

  private spawnTruck(startX: number, endX: number, y: number, qty: number): void {
    const compact = this.scale.width < 920 || this.scale.height < 460;
    const sprite = this.add
      .image(startX, y, 'cargo_truck')
      .setScale(compact ? 0.16 : 0.21)
      .setDepth(12);
    const label = this.add
      .text(startX, y - (compact ? 14 : 18), `${qty}`, {
        fontFamily: '"Space Mono", monospace',
        fontSize: compact ? '9px' : '10px',
        fontStyle: 'bold',
        color: '#e0f2fe',
        backgroundColor: 'rgba(15,23,42,0.82)',
        padding: { x: 3, y: 1 },
      })
      .setOrigin(0.5)
      .setDepth(13);

    this.trucks.push({
      sprite,
      label,
      startX,
      endX,
      y,
      progress: 0,
      duration: 0.72,
    });
  }

  private spawnOrderPacket(
    startX: number,
    endX: number,
    y: number,
    qty: number,
    colorHex: number
  ): void {
    const gfx = this.add.graphics().setDepth(11);
    const label = this.add
      .text(startX, y, `O:${qty}`, {
        fontFamily: '"Space Mono", monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#0b1320',
      })
      .setOrigin(0.5)
      .setDepth(12);

    this.packets.push({
      gfx,
      label,
      startX,
      endX,
      y,
      progress: 0,
      duration: 0.58,
      colorHex,
    });
  }

  public clearTransits(): void {
    for (const t of this.trucks) {
      t.sprite.destroy();
      t.label.destroy();
    }
    this.trucks = [];
    for (const p of this.packets) {
      p.gfx.destroy();
      p.label.destroy();
    }
    this.packets = [];
  }

  private layout(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    const compactW = w < 920;
    const compactH = h < 460;
    this.topSafe = compactH ? 64 : compactW ? 76 : 92;
    this.bottomSafe = compactH ? 132 : compactW ? 162 : 192;

    const availH = Math.max(120, h - this.topSafe - this.bottomSafe);
    this.centerY = this.topSafe + availH * 0.52;

    if (this.bgImage) {
      this.bgImage.setPosition(w / 2, h / 2);
      const scaleX = w / this.bgImage.width;
      const scaleY = h / this.bgImage.height;
      this.bgImage.setScale(Math.max(scaleX, scaleY));
    }

    const sideMargin = compactW ? 44 : 68;
    this.customerX = sideMargin;
    this.rawX = w - sideMargin;

    const usableW = Math.max(320, this.rawX - this.customerX - (compactW ? 88 : 136));
    const slotW = usableW / 4;

    this.cardW = Math.min(compactW ? 132 : 186, slotW * 0.82);
    this.cardH = Math.min(compactH ? 148 : 210, availH * 0.84);

    const startX = this.customerX + (compactW ? 44 : 68) + slotW * 0.5;
    for (let i = 0; i < 4; i++) {
      const tv = this.tierVisuals[i];
      tv.x = startX + i * slotW;
      tv.y = this.centerY;

      const spriteSize = Math.min(this.cardW * 0.48, this.cardH * 0.44);
      const spriteScale = spriteSize / 256;
      tv.sprite.setPosition(tv.x - this.cardW * 0.16, tv.y - this.cardH * 0.04);
      tv.sprite.setScale(spriteScale);

      tv.titleText
        .setPosition(tv.x - this.cardW * 0.12, tv.y - this.cardH * 0.4)
        .setFontSize(compactH ? '10px' : compactW ? '11px' : '13px');

      tv.invText
        .setPosition(tv.x + this.cardW * 0.25, tv.y + this.cardH * 0.27)
        .setFontSize(compactH ? '10px' : '11px');

      tv.statsText
        .setPosition(tv.x, tv.y + this.cardH * 0.41)
        .setFontSize(compactH ? '8px' : compactW ? '9px' : '10px');

      tv.alertText
        .setPosition(tv.x - this.cardW * 0.16, tv.y + this.cardH * 0.24)
        .setFontSize(compactH ? '9px' : '10px');

      tv.hitZone.setPosition(tv.x, tv.y).setSize(this.cardW, this.cardH);
    }

    this.customerLabel
      ?.setPosition(this.customerX, this.centerY - (compactH ? 24 : 32))
      .setFontSize(compactW ? '10px' : '12px');
    this.customerDemandText
      ?.setPosition(this.customerX, this.centerY + 6)
      .setFontSize(compactW ? '12px' : '14px');

    this.rawLabel
      ?.setPosition(this.rawX, this.centerY - (compactH ? 24 : 32))
      .setFontSize(compactW ? '10px' : '12px');
    this.rawStatusText
      ?.setPosition(this.rawX, this.centerY + 6)
      .setFontSize(compactW ? '10px' : '12px');

    this.flowHintText
      ?.setPosition(w * 0.5, this.centerY + this.cardH * 0.5 + (compactH ? 10 : 15))
      .setVisible(!compactH);

    this.drawStaticRoads();
  }

  private drawStaticRoads(): void {
    const g = this.roadGfx;
    if (!g || this.tierVisuals.length < 4) return;
    g.clear();

    const laneOrderY = this.centerY - this.cardH * 0.34;
    const laneShipY = this.centerY + this.cardH * 0.36;

    // Horizontal main logistics tracks
    g.lineStyle(3, 0x1e293b, 0.9);
    g.beginPath();
    g.moveTo(this.customerX + 30, laneShipY);
    g.lineTo(this.rawX - 30, laneShipY);
    g.strokePath();

    g.lineStyle(2, 0x38bdf8, 0.25);
    g.beginPath();
    g.moveTo(this.customerX + 30, laneOrderY);
    g.lineTo(this.rawX - 30, laneOrderY);
    g.strokePath();

    // Directional chevron arrows between tiers
    for (let i = 0; i < 3; i++) {
      const midX = (this.tierVisuals[i].x + this.tierVisuals[i + 1].x) * 0.5;
      // Order arrow (->)
      g.lineStyle(2, 0x38bdf8, 0.55);
      g.beginPath();
      g.moveTo(midX - 5, laneOrderY - 4);
      g.lineTo(midX + 3, laneOrderY);
      g.lineTo(midX - 5, laneOrderY + 4);
      g.strokePath();

      // Shipment arrow (<-)
      g.lineStyle(2, 0x34d399, 0.65);
      g.beginPath();
      g.moveTo(midX + 5, laneShipY - 4);
      g.lineTo(midX - 3, laneShipY);
      g.lineTo(midX + 5, laneShipY + 4);
      g.strokePath();
    }
  }

  public update(_time: number, delta: number): void {
    if (!this.sim || this.tierVisuals.length < 4) return;
    const dt = Math.min(0.05, delta / 1000);
    this.elapsed += dt;

    this.updateTransits(dt);
    this.drawSideNodes();
    this.drawPosArcs();
    this.drawTierCardsAndGauges(dt);
  }

  private updateTransits(dt: number): void {
    for (let i = this.trucks.length - 1; i >= 0; i--) {
      const tr = this.trucks[i];
      tr.progress += dt / tr.duration;
      if (tr.progress >= 1) {
        tr.sprite.destroy();
        tr.label.destroy();
        this.trucks.splice(i, 1);
      } else {
        const eased = tr.progress;
        const x = Phaser.Math.Linear(tr.startX, tr.endX, eased);
        const bob = Math.sin(tr.progress * Math.PI * 6) * 1.4;
        tr.sprite.setPosition(x, tr.y + bob);
        tr.label.setPosition(x, tr.y - 16 + bob);
      }
    }

    for (let i = this.packets.length - 1; i >= 0; i--) {
      const pk = this.packets[i];
      pk.progress += dt / pk.duration;
      if (pk.progress >= 1) {
        pk.gfx.destroy();
        pk.label.destroy();
        this.packets.splice(i, 1);
      } else {
        const x = Phaser.Math.Linear(pk.startX, pk.endX, pk.progress);
        pk.gfx.clear();
        pk.gfx.fillStyle(pk.colorHex, 0.95);
        pk.gfx.fillRoundedRect(x - 17, pk.y - 8, 34, 16, 6);
        pk.label.setPosition(x, pk.y);
      }
    }
  }

  private drawSideNodes(): void {
    const cg = this.customerGfx;
    const rg = this.rawGfx;
    if (!cg || !rg) return;

    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4);
    const boxW = this.scale.width < 920 ? 64 : 84;
    const boxH = this.scale.height < 460 ? 78 : 102;

    // Customer Node
    cg.clear();
    cg.fillStyle(0x0f172a, 0.9);
    cg.fillRoundedRect(this.customerX - boxW / 2, this.centerY - boxH / 2, boxW, boxH, 10);
    cg.lineStyle(2, 0x38bdf8, 0.65 + pulse * 0.25);
    cg.strokeRoundedRect(this.customerX - boxW / 2, this.centerY - boxH / 2, boxW, boxH, 10);

    const lastSnap = this.sim.history[this.sim.history.length - 1];
    const demand = lastSnap ? lastSnap.customerDemand : 100;
    this.customerDemandText?.setText(`${demand}\nu/wk`);

    // Raw Material Supplier Node
    const bottleneck = this.sim.currentRawCap !== null;
    rg.clear();
    rg.fillStyle(bottleneck ? 0x450a0a : 0x0f172a, 0.92);
    rg.fillRoundedRect(this.rawX - boxW / 2, this.centerY - boxH / 2, boxW, boxH, 10);
    rg.lineStyle(2, bottleneck ? 0xef4444 : 0x64748b, bottleneck ? 0.55 + pulse * 0.45 : 0.65);
    rg.strokeRoundedRect(this.rawX - boxW / 2, this.centerY - boxH / 2, boxW, boxH, 10);

    if (bottleneck) {
      this.rawStatusText?.setText(`CAP\n${this.sim.currentRawCap} u`).setColor('#fca5a5');
    } else {
      this.rawStatusText?.setText('OPEN\n100%').setColor('#34d399');
    }
  }

  private drawPosArcs(): void {
    const g = this.posArcGfx;
    if (!g) return;
    g.clear();
    if (!this.sim.settings.posSharing) return;

    const topY = this.centerY - this.cardH * 0.54;
    const pulse = 0.55 + 0.45 * Math.sin(this.elapsed * 5);

    for (let i = 0; i < 4; i++) {
      const tx = this.tierVisuals[i].x;
      const archLift = 12 + i * 7;
      g.lineStyle(2, 0x38bdf8, 0.35 + pulse * 0.35);

      // Draw clean quadratic-like segmented telemetry arc from Customer to each tier
      const steps = 16;
      g.beginPath();
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = Phaser.Math.Linear(this.customerX, tx, t);
        const py = topY - Math.sin(t * Math.PI) * archLift;
        if (s === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.strokePath();

      // Traveling cyan data pulse dot along the arc
      const dotT = (this.elapsed * 0.65 + i * 0.22) % 1;
      const dx = Phaser.Math.Linear(this.customerX, tx, dotT);
      const dy = topY - Math.sin(dotT * Math.PI) * archLift;
      g.fillStyle(0x7dd3fc, 0.95);
      g.fillCircle(dx, dy, 3.2);
    }
  }

  private drawTierCardsAndGauges(dt: number): void {
    const redFlash = 0.35 + 0.65 * Math.abs(Math.sin(this.elapsed * 7.5));
    const amberPulse = 0.45 + 0.55 * Math.abs(Math.sin(this.elapsed * 3.8));

    for (let i = 0; i < 4; i++) {
      const tv = this.tierVisuals[i];
      const state = this.sim.tiers[i];
      const cfg = TIER_CONFIGS[i];
      const policy = this.sim.settings.tiers[i];

      // Smoothly interpolate visual inventory level
      tv.displayInv = Phaser.Math.Linear(tv.displayInv, state.inventory, Math.min(1, dt * 8));

      const x0 = tv.x - this.cardW / 2;
      const y0 = tv.y - this.cardH / 2;
      const isSelected = this.selectedTier === i;

      // Card background & alert border
      tv.cardBg.clear();
      tv.cardBg.fillStyle(0x0d1729, 0.88);
      tv.cardBg.fillRoundedRect(x0, y0, this.cardW, this.cardH, 10);

      let borderColor = isSelected ? 0x38bdf8 : cfg.colorHex;
      let borderAlpha = isSelected ? 0.95 : 0.45;
      let borderW = isSelected ? 2.5 : 1.5;

      if (state.alert === 'stockout') {
        borderColor = 0xef4444;
        borderAlpha = redFlash;
        borderW = 2.6;
      } else if (state.alert === 'overstock') {
        borderColor = 0xf59e0b;
        borderAlpha = amberPulse;
        borderW = 2.2;
      }

      tv.cardBg.lineStyle(borderW, borderColor, borderAlpha);
      tv.cardBg.strokeRoundedRect(x0, y0, this.cardW, this.cardH, 10);

      // Synchronized Vertical Warehouse Level Gauge (right side inside card)
      const gaugeW = Math.max(16, this.cardW * 0.14);
      const gaugeH = this.cardH * 0.5;
      const gx = tv.x + this.cardW * 0.25 - gaugeW / 2;
      const gy = tv.y - gaugeH * 0.58;
      const maxCap = 260;

      tv.gaugeGfx.clear();
      // Gauge track
      tv.gaugeGfx.fillStyle(0x070d18, 0.95);
      tv.gaugeGfx.fillRoundedRect(gx, gy, gaugeW, gaugeH, 4);
      tv.gaugeGfx.lineStyle(1, 0x334155, 0.9);
      tv.gaugeGfx.strokeRoundedRect(gx, gy, gaugeW, gaugeH, 4);

      // Gauge fill bar
      const fillFrac = Phaser.Math.Clamp(tv.displayInv / maxCap, 0, 1);
      const fillH = Math.max(0, (gaugeH - 4) * fillFrac);
      let fillColor = 0x34d399;
      let fillAlpha = 0.92;
      if (state.alert === 'stockout') {
        fillColor = 0xef4444;
        fillAlpha = redFlash;
      } else if (state.alert === 'overstock') {
        fillColor = 0xf59e0b;
        fillAlpha = amberPulse;
      } else if (state.inventory < policy.safetyStock) {
        fillColor = 0xf97316;
      }

      if (fillH > 1) {
        tv.gaugeGfx.fillStyle(fillColor, fillAlpha);
        tv.gaugeGfx.fillRoundedRect(gx + 2, gy + gaugeH - 2 - fillH, gaugeW - 4, fillH, 3);
      }

      // Safety Stock marker tick (cyan horizontal line)
      const ssFrac = Phaser.Math.Clamp(policy.safetyStock / maxCap, 0, 1);
      const ssY = gy + gaugeH - gaugeH * ssFrac;
      tv.gaugeGfx.lineStyle(2, 0x38bdf8, 0.95);
      tv.gaugeGfx.beginPath();
      tv.gaugeGfx.moveTo(gx - 3, ssY);
      tv.gaugeGfx.lineTo(gx + gaugeW + 3, ssY);
      tv.gaugeGfx.strokePath();

      // Reorder Point (ROP) marker tick (amber dashed/solid line)
      const ropFrac = Phaser.Math.Clamp(policy.reorderPoint / maxCap, 0, 1);
      const ropY = gy + gaugeH - gaugeH * ropFrac;
      tv.gaugeGfx.lineStyle(2, 0xfbbf24, 0.9);
      tv.gaugeGfx.beginPath();
      tv.gaugeGfx.moveTo(gx - 4, ropY);
      tv.gaugeGfx.lineTo(gx + gaugeW + 4, ropY);
      tv.gaugeGfx.strokePath();

      // Flashing Alert Beacon Light (top-right corner of card)
      const bx = x0 + this.cardW - 14;
      const by = y0 + 14;
      tv.beaconGfx.clear();
      if (state.alert === 'stockout') {
        tv.beaconGfx.fillStyle(0xef4444, redFlash * 0.35);
        tv.beaconGfx.fillCircle(bx, by, 10);
        tv.beaconGfx.fillStyle(0xef4444, 0.4 + redFlash * 0.6);
        tv.beaconGfx.fillCircle(bx, by, 5.2);
      } else if (state.alert === 'overstock') {
        tv.beaconGfx.fillStyle(0xf59e0b, amberPulse * 0.32);
        tv.beaconGfx.fillCircle(bx, by, 9);
        tv.beaconGfx.fillStyle(0xf59e0b, 0.45 + amberPulse * 0.55);
        tv.beaconGfx.fillCircle(bx, by, 5);
      } else {
        tv.beaconGfx.fillStyle(0x34d399, 0.85);
        tv.beaconGfx.fillCircle(bx, by, 4);
      }

      // Text readouts
      tv.invText.setText(`${Math.round(state.inventory)}u`);
      tv.statsText.setText(`O:${state.lastOrderPlaced} S:${state.lastShipped}`);

      if (state.alert === 'stockout') {
        tv.alertText.setText(`SHORT -${state.backlog}`).setColor('#fca5a5').setVisible(true);
      } else if (state.alert === 'overstock') {
        tv.alertText.setText('OVERSTOCK').setColor('#fcd34d').setVisible(true);
      } else {
        tv.alertText.setVisible(false);
      }
    }
  }
}
