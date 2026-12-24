import Phaser from 'phaser';
import { CROP_CONFIGS, SEASONS } from '../config';
import type { GameState, TerraceState } from '../types';

export interface FarmSceneCallbacks {
  getState: () => GameState;
  onSelectTerrace: (id: number) => void;
  onTapTank: () => void;
  onStep: (dtSeconds: number) => void;
}

interface TerraceVisual {
  id: number;
  container: Phaser.GameObjects.Container;
  badgeContainer: Phaser.GameObjects.Container;
  shadowGfx: Phaser.GameObjects.Graphics;
  cropSprite: Phaser.GameObjects.Image;
  dripGfx: Phaser.GameObjects.Graphics;
  sensorSprite: Phaser.GameObjects.Image;
  ringGfx: Phaser.GameObjects.Graphics;
  badgeBg: Phaser.GameObjects.Graphics;
  badgeText: Phaser.GameObjects.Text;
  hitZone: Phaser.GameObjects.Zone;
  hovered: boolean;
  baseScale: number;
}

interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
  size: number;
}

export class FarmScene extends Phaser.Scene {
  private cb!: FarmSceneCallbacks;
  private backdrop!: Phaser.GameObjects.Image;
  private atmosphereOverlay!: Phaser.GameObjects.Rectangle;
  private farmhouse!: Phaser.GameObjects.Image;
  private tankContainer!: Phaser.GameObjects.Container;
  private tankSprite!: Phaser.GameObjects.Image;
  private tankGaugeGfx!: Phaser.GameObjects.Graphics;
  private tankLabel!: Phaser.GameObjects.Text;
  private terraceVisuals: TerraceVisual[] = [];
  private weatherGfx!: Phaser.GameObjects.Graphics;
  private weatherParticles: WeatherParticle[] = [];
  private pulseTime = 0;
  private worldCenterX = 500;
  private worldCenterY = 360;
  private worldScale = 1;
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;

  constructor(callbacks: FarmSceneCallbacks) {
    super({ key: 'FarmScene' });
    this.cb = callbacks;
  }

  preload(): void {
    this.load.image('farm_backdrop', 'assets/backgrounds/farm_backdrop.png');
    this.load.image('crops_rice', 'assets/sprites/crops_rice.png');
    this.load.image('crops_veg', 'assets/sprites/crops_veg.png');
    this.load.image('crops_legumes', 'assets/sprites/crops_legumes.png');
    this.load.image('crops_wilted', 'assets/sprites/crops_wilted.png');
    this.load.image('iot_sensor', 'assets/sprites/iot_sensor.png');
    this.load.image('water_tank', 'assets/sprites/water_tank.png');
    this.load.image('farmhouse', 'assets/sprites/farmhouse.png');
  }

  create(): void {
    this.terraceVisuals = [];
    this.weatherParticles = [];
    this.pulseTime = 0;

    // 1. Backdrop
    this.backdrop = this.add.image(0, 0, 'farm_backdrop').setOrigin(0.5, 0.5).setDepth(0);

    // 2. Subtle weather atmosphere tint overlay
    this.atmosphereOverlay = this.add
      .rectangle(0, 0, 1280, 720, 0x000000, 0)
      .setOrigin(0.5, 0.5)
      .setDepth(1);

    // 3. Farmhouse field station on upper ridge
    this.farmhouse = this.add.image(0, 0, 'farmhouse').setOrigin(0.5, 0.78).setDepth(4);

    // 4. Emergency Groundwater Tank (interactive in-world)
    this.tankContainer = this.add.container(0, 0).setDepth(18);
    this.tankSprite = this.add.image(0, 0, 'water_tank').setOrigin(0.5, 0.72).setScale(0.62);
    this.tankGaugeGfx = this.add.graphics();
    this.tankLabel = this.add
      .text(0, 52, 'BACKUP TANK\n600 m³', {
        fontFamily: '"Space Mono", monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#e8fbff',
        align: 'center',
        backgroundColor: 'rgba(18, 30, 26, 0.84)',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5, 0);

    const tankHit = this.add
      .zone(0, -10, 110, 130)
      .setInteractive({ useHandCursor: true });
    tankHit.on('pointerdown', () => {
      this.cb.onTapTank();
      this.tweens.add({
        targets: this.tankSprite,
        scaleX: 0.68,
        scaleY: 0.56,
        duration: 90,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    });
    this.tankContainer.add([this.tankSprite, this.tankGaugeGfx, this.tankLabel, tankHit]);

    // 5. Create 5 Isometric Terraces sorted back-to-front by isoY
    const state = this.cb.getState();
    const sortedTerraces = [...state.terraces].sort((a, b) => a.isoY - b.isoY);

    for (let idx = 0; idx < sortedTerraces.length; idx++) {
      const t = sortedTerraces[idx];
      const baseScale = this.computeAreaScale(t.areaHa);
      const depth = 6 + idx * 2;
      const container = this.add.container(0, 0).setDepth(depth);
      const badgeContainer = this.add.container(0, 0).setDepth(22);

      const shadowGfx = this.add.graphics();
      const cropSprite = this.add
        .image(0, 0, CROP_CONFIGS[t.crop].spriteKey)
        .setOrigin(0.5, 0.55)
        .setScale(baseScale);

      const dripGfx = this.add.graphics();

      const sensorSprite = this.add
        .image(baseScale * 95, -baseScale * 18, 'iot_sensor')
        .setOrigin(0.5, 0.88)
        .setScale(0.32);

      const ringGfx = this.add.graphics();
      const badgeBg = this.add.graphics();
      const badgeText = this.add
        .text(0, baseScale * 76, `${t.areaHa.toFixed(1)} ha · ${Math.round(t.moisture)}%`, {
          fontFamily: '"Space Mono", monospace',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffffff',
          align: 'center',
        })
        .setOrigin(0.5, 0.5);

      const hitW = 265 * baseScale;
      const hitH = 150 * baseScale;
      const hitZone = this.add
        .zone(0, 0, hitW, hitH)
        .setInteractive({ useHandCursor: true });

      const visual: TerraceVisual = {
        id: t.id,
        container,
        badgeContainer,
        shadowGfx,
        cropSprite,
        dripGfx,
        sensorSprite,
        ringGfx,
        badgeBg,
        badgeText,
        hitZone,
        hovered: false,
        baseScale,
      };

      hitZone.on('pointerover', () => {
        visual.hovered = true;
      });
      hitZone.on('pointerout', () => {
        visual.hovered = false;
      });
      hitZone.on('pointerdown', () => {
        this.cb.onSelectTerrace(t.id);
        this.tweens.add({
          targets: cropSprite,
          scaleX: baseScale * 1.05,
          scaleY: baseScale * 0.96,
          duration: 85,
          yoyo: true,
          ease: 'Quad.easeOut',
        });
      });

      container.add([shadowGfx, cropSprite, dripGfx, ringGfx, sensorSprite, hitZone]);
      badgeContainer.add([badgeBg, badgeText]);
      this.terraceVisuals.push(visual);
    }

    // 6. Weather particles graphics layer
    this.weatherGfx = this.add.graphics().setDepth(28);
    this.initWeatherParticles(this.scale.width, this.scale.height);

    // 7. Responsive layout
    this.layoutWorld(this.scale.width, this.scale.height);
    this.resizeHandler = (gameSize: Phaser.Structs.Size) => {
      this.layoutWorld(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
    });

    this.refreshVisuals();
  }

  private computeAreaScale(areaHa: number): number {
    // 1.0 ha -> 0.54, 1.5 ha -> 0.62, 2.0 ha -> 0.70, 2.5 ha -> 0.78
    return 0.42 + areaHa * 0.145;
  }

  public layoutWorld(width: number, height: number): void {
    if (!this.backdrop) return;
    const w = Math.max(320, width);
    const h = Math.max(240, height);

    // Cover-scale backdrop cleanly across any aspect ratio
    const bgScale = Math.max(w / 2048, h / 1024);
    this.backdrop.setPosition(w * 0.5, h * 0.5).setScale(bgScale);
    this.atmosphereOverlay.setPosition(w * 0.5, h * 0.5).setSize(w, h);

    // Reserve right panel width when playing so terraces sit squarely in the visible farm zone
    const panelReserve = w >= 920 ? 330 : w >= 720 ? 280 : 250;
    const farmAreaW = Math.max(260, w - panelReserve);
    const topReserve = h < 460 ? 64 : 96;
    const bottomReserve = h < 460 ? 48 : 66;
    const farmAreaH = Math.max(180, h - topReserve - bottomReserve);

    this.worldCenterX = farmAreaW * 0.52;
    this.worldCenterY = topReserve + farmAreaH * 0.53;
    this.worldScale = Math.min(farmAreaW / 760, farmAreaH / 480, 1.12);
    this.worldScale = Math.max(0.45, this.worldScale);

    // Position farmhouse on upper-left hillcrest
    this.farmhouse
      .setPosition(
        this.worldCenterX - 285 * this.worldScale,
        this.worldCenterY - 175 * this.worldScale
      )
      .setScale(0.54 * this.worldScale);

    // Position emergency groundwater tank on lower-left near the canal bend
    this.tankContainer
      .setPosition(
        this.worldCenterX - 290 * this.worldScale,
        this.worldCenterY + 125 * this.worldScale
      )
      .setScale(this.worldScale);

    // Position all 5 terraces relative to worldCenter
    const state = this.cb.getState();
    const spreadX = 212 * this.worldScale;
    const spreadY = 136 * this.worldScale;

    for (const vis of this.terraceVisuals) {
      const t = state.terraces.find((x) => x.id === vis.id);
      if (!t) continue;
      const px = this.worldCenterX + t.isoX * spreadX;
      const py = this.worldCenterY + t.isoY * spreadY;
      vis.container.setPosition(px, py).setScale(this.worldScale);
      vis.badgeContainer.setPosition(px, py).setScale(this.worldScale);
    }
  }

  private initWeatherParticles(w: number, h: number): void {
    this.weatherParticles = [];
    for (let i = 0; i < 42; i++) {
      this.weatherParticles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: -45 - Math.random() * 30,
        vy: 190 + Math.random() * 140,
        len: 12 + Math.random() * 14,
        alpha: 0.25 + Math.random() * 0.35,
        size: 2 + Math.random() * 2.5,
      });
    }
  }

  public spawnWorldToast(text: string, colorHex = '#fff6df', terraceId?: number): void {
    let x = this.worldCenterX;
    let y = this.worldCenterY - 60 * this.worldScale;
    if (terraceId !== undefined) {
      const vis = this.terraceVisuals.find((v) => v.id === terraceId);
      if (vis) {
        x = vis.container.x;
        y = vis.container.y - 45 * this.worldScale;
      }
    }
    const toast = this.add
      .text(x, y, text, {
        fontFamily: '"Space Mono", monospace',
        fontSize: `${Math.max(12, Math.round(14 * this.worldScale))}px`,
        fontStyle: 'bold',
        color: colorHex,
        backgroundColor: 'rgba(18, 28, 22, 0.88)',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5, 0.5)
      .setDepth(40);

    this.tweens.add({
      targets: toast,
      y: y - 42,
      alpha: 0,
      duration: 1350,
      ease: 'Cubic.easeOut',
      onComplete: () => toast.destroy(),
    });
  }

  public refreshVisuals(): void {
    if (!this.atmosphereOverlay || !this.tankGaugeGfx) return;
    const state = this.cb.getState();
    const season = SEASONS[state.seasonIndex];

    // Update atmosphere tint based on season & flash drought
    if (state.flashDroughtActive) {
      this.atmosphereOverlay.setFillStyle(0xd94f26, 0.2);
    } else if (season.weather === 'monsoon') {
      this.atmosphereOverlay.setFillStyle(0x1f4b6e, 0.14);
    } else if (season.weather === 'transition') {
      this.atmosphereOverlay.setFillStyle(0xf5c86b, 0.04);
    } else if (season.weather === 'dry_spell') {
      this.atmosphereOverlay.setFillStyle(0xe89b3c, 0.1);
    } else {
      this.atmosphereOverlay.setFillStyle(0xd65e24, 0.16);
    }

    // Update Emergency Tank gauge
    const tankRatio = Math.max(0, state.emergencyTankM3 / state.emergencyTankMaxM3);
    this.tankGaugeGfx.clear();
    this.tankGaugeGfx.fillStyle(0x102026, 0.85);
    this.tankGaugeGfx.fillRoundedRect(38, -46, 12, 68, 4);
    const fillH = Math.round(62 * tankRatio);
    const tankColor = tankRatio > 0.35 ? 0x4ad6b8 : tankRatio > 0.15 ? 0xf59e42 : 0xf25f5c;
    this.tankGaugeGfx.fillStyle(tankColor, 0.95);
    this.tankGaugeGfx.fillRoundedRect(40, -43 + (62 - fillH), 8, fillH, 3);
    this.tankLabel.setText(`BACKUP TANK\n${Math.round(state.emergencyTankM3)} m³`);

    // Update each terrace
    for (const vis of this.terraceVisuals) {
      const t = state.terraces.find((x) => x.id === vis.id);
      if (!t) continue;
      this.renderTerrace(vis, t, state);
    }
  }

  private renderTerrace(vis: TerraceVisual, t: TerraceState, state: GameState): void {
    const crop = CROP_CONFIGS[t.crop];
    const isSelected = state.screen === 'playing' && state.selectedTerraceId === t.id;
    const isWiltedVisual = t.wiltedThisSeason || t.moisture < crop.wiltThreshold;

    const targetKey = isWiltedVisual ? 'crops_wilted' : crop.spriteKey;
    if (vis.cropSprite.texture.key !== targetKey) {
      vis.cropSprite.setTexture(targetKey);
    }

    // Subtle tint if permanently damaged in an earlier season
    if (!isWiltedVisual && t.wiltPenalty > 0) {
      vis.cropSprite.setTint(0xe8cfa0);
    } else {
      vis.cropSprite.clearTint();
    }

    const s = vis.baseScale;
    const rx = 158 * s;
    const ry = 79 * s;
    const yOff = 14 * s;

    // 1. Terraced earthen base shadow & selection diamond
    vis.shadowGfx.clear();
    // Soft earthen terrace berm shadow
    vis.shadowGfx.fillStyle(0x2e2112, 0.36);
    vis.shadowGfx.beginPath();
    vis.shadowGfx.moveTo(0, yOff - ry + 12);
    vis.shadowGfx.lineTo(rx + 6, yOff + 12);
    vis.shadowGfx.lineTo(0, yOff + ry + 16);
    vis.shadowGfx.lineTo(-rx - 6, yOff + 12);
    vis.shadowGfx.closePath();
    vis.shadowGfx.fillPath();

    // Selection or hover highlight ring around diamond
    if (isSelected || vis.hovered) {
      const pulse = 0.72 + Math.sin(this.pulseTime * 5) * 0.28;
      vis.shadowGfx.lineStyle(isSelected ? 4 : 2.5, isSelected ? 0x4ad6b8 : 0xf0be59, isSelected ? pulse : 0.75);
      vis.shadowGfx.beginPath();
      vis.shadowGfx.moveTo(0, yOff - ry - 4);
      vis.shadowGfx.lineTo(rx + 6, yOff);
      vis.shadowGfx.lineTo(0, yOff + ry + 5);
      vis.shadowGfx.lineTo(-rx - 6, yOff);
      vis.shadowGfx.closePath();
      vis.shadowGfx.strokePath();
    }

    // 2. Drip irrigation lines & active water droplets during simulation
    vis.dripGfx.clear();
    if (t.hasDrip) {
      vis.dripGfx.lineStyle(2, 0x3ec6e8, 0.72);
      for (let i = -1; i <= 1; i++) {
        const offset = i * 26 * s;
        vis.dripGfx.lineBetween(-rx * 0.45 + offset * 0.4, yOff + offset * 0.45, rx * 0.45 + offset * 0.4, yOff - offset * 0.15);
      }
    }
    if (state.phase === 'simulating' && t.irrigationRateM3PerHa > 0 && state.canalWaterM3 > 0) {
      const dropPhase = (this.pulseTime * 3.5 + t.id) % 1;
      vis.dripGfx.fillStyle(0x6bd4ff, 0.85 * (1 - dropPhase));
      for (let d = 0; d < 4; d++) {
        const angle = (d / 4) * Math.PI * 2 + this.pulseTime;
        const dx = Math.cos(angle) * 48 * s;
        const dy = Math.sin(angle) * 22 * s - dropPhase * 18;
        vis.dripGfx.fillCircle(dx, yOff + dy, 3.2);
      }
    }

    // 3. IoT Sensor Moisture Ring (color-coded)
    let ringColor = 0x4ad6b8; // Optimal
    let urgentPulse = false;
    if (t.moisture < crop.wiltThreshold) {
      ringColor = 0xf25f5c; // Wilt danger!
      urgentPulse = true;
    } else if (t.moisture < crop.moistureMin) {
      ringColor = 0xf59e42; // Drying
    } else if (t.moisture > crop.moistureMax) {
      ringColor = 0x58b8f5; // Over-watered / runoff risk
    }

    const sx = vis.sensorSprite.x;
    const sy = vis.sensorSprite.y - 6;
    vis.ringGfx.clear();

    // Base isometric telemetry ellipse around sensor pole
    vis.ringGfx.lineStyle(3, ringColor, 0.92);
    vis.ringGfx.strokeEllipse(sx, sy + 12, 34, 17);

    // Expanding radar pulse wave
    const wave = (this.pulseTime * (urgentPulse ? 1.9 : 0.85) + t.id * 0.21) % 1;
    vis.ringGfx.lineStyle(2, ringColor, (1 - wave) * (urgentPulse ? 0.95 : 0.55));
    vis.ringGfx.strokeEllipse(sx, sy + 12, 34 + wave * 34, 17 + wave * 17);

    // 4. Diegetic Floating Telemetry Badge
    const dripTag = t.hasDrip ? ' · DRIP' : '';
    const wiltTag = t.wiltPenalty > 0 ? ' ⚠' : '';
    const labelStr = `${t.areaHa.toFixed(1)}ha · ${Math.round(t.moisture)}%${dripTag}${wiltTag}`;
    vis.badgeText.setText(labelStr);
    const bw = Math.max(92, vis.badgeText.width + 14);
    const bh = 22;
    const by = s * 86;
    vis.badgeText.setPosition(0, by);

    vis.badgeBg.clear();
    vis.badgeBg.fillStyle(isSelected ? 0x162b22 : 0x131e18, isSelected ? 0.94 : 0.82);
    vis.badgeBg.fillRoundedRect(-bw * 0.5, by - bh * 0.5, bw, bh, 7);
    vis.badgeBg.lineStyle(1.5, isSelected ? 0x4ad6b8 : ringColor, 0.9);
    vis.badgeBg.strokeRoundedRect(-bw * 0.5, by - bh * 0.5, bw, bh, 7);
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(0.1, delta / 1000);
    this.pulseTime += dt;

    // Advance gameplay simulation when running
    this.cb.onStep(dt);

    // Refresh terrace telemetry rings & sprites smoothly
    this.refreshVisuals();

    // Render weather particles
    this.updateWeatherParticles(dt);
  }

  private updateWeatherParticles(dt: number): void {
    const state = this.cb.getState();
    const season = SEASONS[state.seasonIndex];
    const w = this.scale.width;
    const h = this.scale.height;

    this.weatherGfx.clear();

    if (season.weather === 'monsoon') {
      // Diagonal monsoon rain streaks
      for (const p of this.weatherParticles) {
        p.x += p.vx * dt * 2.2;
        p.y += p.vy * dt * 2.2;
        if (p.y > h + 20 || p.x < -20) {
          p.x = Math.random() * (w + 180);
          p.y = -20 - Math.random() * 60;
        }
        this.weatherGfx.lineStyle(1.4, 0xbfe9ff, p.alpha);
        this.weatherGfx.lineBetween(p.x, p.y, p.x - p.len * 0.35, p.y + p.len);
      }
    } else if (season.weather === 'severe_drought' || state.flashDroughtActive) {
      // Warm shimmering heat dust motes drifting upward
      for (const p of this.weatherParticles) {
        p.x += Math.sin(this.pulseTime * 2 + p.size) * 14 * dt;
        p.y -= 28 * dt;
        if (p.y < -15) {
          p.x = Math.random() * w;
          p.y = h + 15;
        }
        this.weatherGfx.fillStyle(0xffc069, p.alpha * 0.75);
        this.weatherGfx.fillCircle(p.x, p.y, p.size);
      }
    } else {
      // Gentle golden sunlight pollen motes
      for (let i = 0; i < 20; i++) {
        const p = this.weatherParticles[i];
        p.x += 12 * dt;
        p.y += Math.sin(this.pulseTime + i) * 8 * dt;
        if (p.x > w + 10) p.x = -10;
        this.weatherGfx.fillStyle(0xfff3b8, p.alpha * 0.55);
        this.weatherGfx.fillCircle(p.x, p.y, p.size * 0.85);
      }
    }
  }
}
