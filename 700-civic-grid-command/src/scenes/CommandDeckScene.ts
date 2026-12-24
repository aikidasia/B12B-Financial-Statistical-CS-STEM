import Phaser from 'phaser';
import { STATIONS } from '../data/stations';
import { MissionState } from '../state/missionState';
import { SoundManager } from '../audio/soundManager';
import { StationId } from '../types';

interface ConsoleNode {
  id: StationId;
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  badgeBg: Phaser.GameObjects.Graphics;
  labelText: Phaser.GameObjects.Text;
  statusText: Phaser.GameObjects.Text;
  worldX: number;
  worldY: number;
  baseScale: number;
}

interface DataPacket {
  fromIdx: number; // 0..4 (stations) or 5 (hub)
  toIdx: number;
  t: number;
  speed: number;
  color: number;
  burst: boolean;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  color: number;
  life: number;
}

export class CommandDeckScene extends Phaser.Scene {
  private mission!: MissionState;
  private soundMgr!: SoundManager;

  private deckBg!: Phaser.GameObjects.Image;
  private hubSprite!: Phaser.GameObjects.Image;
  private hubGlowGfx!: Phaser.GameObjects.Graphics;
  private conduitGfx!: Phaser.GameObjects.Graphics;
  private packetGfx!: Phaser.GameObjects.Graphics;
  private ceremonyGfx!: Phaser.GameObjects.Graphics;

  private nodes: ConsoleNode[] = [];
  private packets: DataPacket[] = [];
  private confetti: ConfettiPiece[] = [];

  private worldW = 1280;
  private worldH = 720;
  private hubX = 640;
  private hubY = 230;
  private elapsed = 0;

  // Ribbon-cutting animation state
  private ceremonyActive = false;
  private ceremonyTimer = 0;
  private ribbonSnipped = false;

  // Smooth camera zoom target
  private targetCamX = 640;
  private targetCamY = 360;
  private targetZoom = 1;

  private onResizeBound?: (gameSize: Phaser.Structs.Size) => void;
  private onStateChangedBound?: () => void;
  private onStationVerifiedBound?: (id: StationId) => void;
  private onStationFocusedBound?: (id: StationId | null) => void;
  private onCeremonyBound?: () => void;
  private onResetBound?: () => void;

  constructor(mission: MissionState, soundMgr: SoundManager) {
    super({ key: 'CommandDeckScene' });
    this.mission = mission;
    this.soundMgr = soundMgr;
  }

  init(data?: { mission?: MissionState; soundMgr?: SoundManager }): void {
    if (data?.mission) this.mission = data.mission;
    if (data?.soundMgr) this.soundMgr = data.soundMgr;
    this.nodes = [];
    this.packets = [];
    this.confetti = [];
    this.ceremonyActive = false;
    this.ceremonyTimer = 0;
    this.ribbonSnipped = false;
    this.elapsed = 0;
  }

  preload(): void {
    this.load.image('command_deck', 'assets/backgrounds/command_deck.png');
    this.load.image('hub_hologram', 'assets/sprites/hub_hologram.png');
    for (const s of STATIONS) {
      this.load.image(s.spriteKey, `assets/sprites/${s.spriteKey}.png`);
    }
  }

  create(): void {
    this.worldW = this.scale.width || 1280;
    this.worldH = this.scale.height || 720;

    // 1. Background Command Deck
    this.deckBg = this.add.image(this.worldW / 2, this.worldH / 2, 'command_deck');
    this.deckBg.setDepth(0);

    // 2. Data Conduits Layer (under consoles)
    this.conduitGfx = this.add.graphics().setDepth(2);
    this.packetGfx = this.add.graphics().setDepth(3);

    // 3. Center Community Hub Hologram
    this.hubGlowGfx = this.add.graphics().setDepth(4);
    this.hubSprite = this.add.image(this.hubX, this.hubY, 'hub_hologram').setDepth(5);

    // 4. Five Mission Consoles
    for (const st of STATIONS) {
      const container = this.add.container(0, 0).setDepth(10);
      const ring = this.add.graphics();
      const sprite = this.add.image(0, 0, st.spriteKey);
      const badgeBg = this.add.graphics();

      const labelText = this.add
        .text(0, 0, `0${st.id} ${st.shortName.toUpperCase()}`, {
          fontFamily: '"Chakra Petch", sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#f8fafc',
          align: 'center',
        })
        .setOrigin(0.5, 0.5);

      const statusText = this.add
        .text(0, 0, 'LOCKED', {
          fontFamily: '"Space Mono", monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#94a3b8',
          align: 'center',
        })
        .setOrigin(0.5, 0.5);

      container.add([ring, sprite, badgeBg, labelText, statusText]);

      sprite.setInteractive({ useHandCursor: true });
      sprite.on('pointerdown', () => {
        if (this.mission.snapshot.screen !== 'playing') return;
        if (this.mission.isStationUnlocked(st.id)) {
          this.soundMgr.playOpen();
          this.mission.focusStation(st.id);
        } else {
          this.soundMgr.playError();
          this.tweens.add({
            targets: container,
            x: node.worldX + 6,
            duration: 50,
            yoyo: true,
            repeat: 2,
            onComplete: () => {
              container.x = node.worldX;
            },
          });
        }
      });

      sprite.on('pointerover', () => {
        if (this.mission.snapshot.screen === 'playing' && this.mission.isStationUnlocked(st.id)) {
          this.tweens.add({
            targets: sprite,
            scale: node.baseScale * 1.07,
            duration: 140,
            ease: 'Quad.easeOut',
          });
        }
      });

      sprite.on('pointerout', () => {
        this.tweens.add({
          targets: sprite,
          scale: node.baseScale,
          duration: 140,
          ease: 'Quad.easeOut',
        });
      });

      const node: ConsoleNode = {
        id: st.id,
        container,
        sprite,
        ring,
        badgeBg,
        labelText,
        statusText,
        worldX: 0,
        worldY: 0,
        baseScale: 0.45,
      };
      this.nodes.push(node);
    }

    // 5. Ceremony Overlay Graphics (Ribbon + Confetti)
    this.ceremonyGfx = this.add.graphics().setDepth(30);

    // Seed ambient data packets along conduits
    this.seedAmbientPackets();

    // Layout for current viewport
    this.layoutDeck(this.worldW, this.worldH);
    this.refreshNodeVisuals();

    // Wire Phaser resize & MissionState events
    this.onResizeBound = (gameSize: Phaser.Structs.Size) => {
      this.layoutDeck(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', this.onResizeBound);

    this.onStateChangedBound = () => this.refreshNodeVisuals();
    this.onStationVerifiedBound = (id: StationId) => this.spawnVerificationBurst(id);
    this.onStationFocusedBound = (id: StationId | null) => this.updateCameraFocus(id);
    this.onCeremonyBound = () => this.triggerCeremony();
    this.onResetBound = () => {
      this.ceremonyActive = false;
      this.ceremonyTimer = 0;
      this.ribbonSnipped = false;
      this.confetti = [];
      this.ceremonyGfx.clear();
      this.updateCameraFocus(null);
      this.refreshNodeVisuals();
    };

    this.mission.on('stateChanged', this.onStateChangedBound);
    this.mission.on('stationVerified', this.onStationVerifiedBound);
    this.mission.on('stationFocused', this.onStationFocusedBound);
    this.mission.on('ceremonyStarted', this.onCeremonyBound);
    this.mission.on('reset', this.onResetBound);

    this.events.once('shutdown', () => {
      if (this.onResizeBound) this.scale.off('resize', this.onResizeBound);
      if (this.onStateChangedBound) this.mission.off('stateChanged', this.onStateChangedBound);
      if (this.onStationVerifiedBound) this.mission.off('stationVerified', this.onStationVerifiedBound);
      if (this.onStationFocusedBound) this.mission.off('stationFocused', this.onStationFocusedBound);
      if (this.onCeremonyBound) this.mission.off('ceremonyStarted', this.onCeremonyBound);
      if (this.onResetBound) this.mission.off('reset', this.onResetBound);
    });

    // Notify main.ts that scene is fully ready
    this.game.events.emit('deck-ready');
  }

  private layoutDeck(w: number, h: number): void {
    this.worldW = Math.max(320, w);
    this.worldH = Math.max(240, h);

    // Cover-fit background image
    const bgTex = this.textures.get('command_deck').getSourceImage();
    const bgScale = Math.max(this.worldW / (bgTex.width || 2048), this.worldH / (bgTex.height || 1024));
    this.deckBg.setPosition(this.worldW / 2, this.worldH / 2).setScale(bgScale);

    // Safe vertical band below top Master HUD and above bottom prompt
    const isShortLandscape = this.worldH < 480 && this.worldW > this.worldH;
    const topSafe = isShortLandscape ? 54 : w < 700 ? 78 : 74;
    const bottomSafe = isShortLandscape ? 66 : 74;
    const usableH = Math.max(160, this.worldH - topSafe - bottomSafe);
    const minDim = Math.min(this.worldW, usableH);

    // Center Community Hub Hologram in top-center circular bay
    this.hubX = this.worldW * 0.5;
    this.hubY = topSafe + usableH * (isShortLandscape ? 0.28 : 0.27);
    const hubScale = Phaser.Math.Clamp((minDim * (isShortLandscape ? 0.44 : 0.48)) / 512, 0.22, 0.58);
    this.hubSprite.setPosition(this.hubX, this.hubY).setScale(hubScale);

    // 5 Consoles arranged in flagship semi-circular arc
    const isPortrait = this.worldH > this.worldW * 1.05;
    const consoleScale = Phaser.Math.Clamp((minDim * (isPortrait ? 0.24 : isShortLandscape ? 0.27 : 0.28)) / 256, 0.24, 0.56);
    const labelOffsetY = 128 * consoleScale + (isShortLandscape ? 18 : 22);

    for (let i = 0; i < STATIONS.length; i++) {
      const st = STATIONS[i];
      const node = this.nodes[i];
      if (!node) continue;

      if (isPortrait) {
        // 2-1-2 clean staggered layout for narrow portrait screens
        const portraitCoords: [number, number][] = [
          [0.24, 0.56],
          [0.76, 0.56],
          [0.50, 0.72],
          [0.24, 0.88],
          [0.76, 0.88],
        ];
        node.worldX = this.worldW * portraitCoords[i][0];
        node.worldY = topSafe + usableH * portraitCoords[i][1];
      } else {
        node.worldX = this.worldW * st.nx;
        const yNorm = isShortLandscape ? Math.min(st.ny - 0.1, 0.67) : st.ny - 0.04;
        node.worldY = topSafe + usableH * yNorm;
      }

      node.baseScale = consoleScale;
      node.container.setPosition(node.worldX, node.worldY);
      node.sprite.setScale(consoleScale);

      node.labelText.setPosition(0, labelOffsetY);
      node.statusText.setPosition(0, labelOffsetY + 15);
    }

    this.updateCameraFocus(this.mission.snapshot.focusedStation);
    this.refreshNodeVisuals();
  }

  private updateCameraFocus(id: StationId | null): void {
    if (id === null) {
      this.targetCamX = this.worldW / 2;
      this.targetCamY = this.worldH / 2;
      this.targetZoom = 1.0;
    } else {
      const node = this.nodes[id - 1];
      if (node) {
        this.targetCamX = node.worldX;
        this.targetCamY = node.worldY;
        this.targetZoom = 1.24;
      }
    }
  }

  private refreshNodeVisuals(): void {
    const snap = this.mission.snapshot;
    const completedCount = snap.completedStations.length;

    // Hub hologram powers up progressively from 0.42 -> 1.0 alpha as stations verify
    const hubAlpha = 0.45 + (completedCount / 5) * 0.55;
    this.hubSprite.setAlpha(hubAlpha);

    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      const st = STATIONS[i];
      const done = snap.completedStations.includes(st.id);
      const isActive = snap.activeStation === st.id && !done;
      const unlocked = this.mission.isStationUnlocked(st.id);

      node.sprite.setAlpha(unlocked ? 1 : 0.48);

      // Draw nameplate backing
      node.badgeBg.clear();
      const plateW = 132;
      const plateH = 34;
      const plateY = node.labelText.y - 10;
      const borderCol = done ? 0x10b981 : isActive ? 0x22d3ee : 0x475569;

      node.badgeBg.fillStyle(0x091224, 0.92);
      node.badgeBg.fillRoundedRect(-plateW / 2, plateY, plateW, plateH, 6);
      node.badgeBg.lineStyle(1.5, borderCol, unlocked ? 0.95 : 0.45);
      node.badgeBg.strokeRoundedRect(-plateW / 2, plateY, plateW, plateH, 6);

      if (done) {
        node.statusText.setText('✓ VERIFIED').setColor('#34d399');
      } else if (isActive) {
        node.statusText.setText('● ACTIVE').setColor('#22d3ee');
      } else {
        node.statusText.setText('LOCKED').setColor('#64748b');
      }
    }
  }

  private seedAmbientPackets(): void {
    this.packets = [];
    for (let i = 0; i < 4; i++) {
      this.packets.push({
        fromIdx: i,
        toIdx: i + 1,
        t: i * 0.25,
        speed: 0.32,
        color: 0x22d3ee,
        burst: false,
      });
    }
    // Station 5 to Hub
    this.packets.push({
      fromIdx: 4,
      toIdx: 5,
      t: 0.5,
      speed: 0.28,
      color: 0xfbbf24,
      burst: false,
    });
  }

  private spawnVerificationBurst(stationId: StationId): void {
    const idx = stationId - 1;
    const nextIdx = stationId < 5 ? idx + 1 : 5;
    this.soundMgr.playConduit();
    for (let k = 0; k < 5; k++) {
      this.packets.push({
        fromIdx: idx,
        toIdx: nextIdx,
        t: -k * 0.08,
        speed: 0.95,
        color: 0x34d399,
        burst: true,
      });
      // Also send telemetry packet straight to hub
      this.packets.push({
        fromIdx: idx,
        toIdx: 5,
        t: -k * 0.09,
        speed: 0.85,
        color: STATIONS[idx].accentHex,
        burst: true,
      });
    }
  }

  private triggerCeremony(): void {
    this.ceremonyActive = true;
    this.ceremonyTimer = 0;
    this.ribbonSnipped = false;
    this.updateCameraFocus(null);
    this.soundMgr.playFanfare();
  }

  private spawnConfetti(): void {
    const palette = [0x22d3ee, 0x10b981, 0xfbbf24, 0xf43f5e, 0xa78bfa, 0xf8fafc];
    for (let i = 0; i < 90; i++) {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const speed = Phaser.Math.FloatBetween(90, 340);
      this.confetti.push({
        x: this.hubX + Phaser.Math.FloatBetween(-40, 40),
        y: this.hubY + Phaser.Math.FloatBetween(-20, 20),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 120,
        rot: Phaser.Math.FloatBetween(0, Math.PI * 2),
        vrot: Phaser.Math.FloatBetween(-8, 8),
        size: Phaser.Math.FloatBetween(5, 10),
        color: palette[i % palette.length],
        life: Phaser.Math.FloatBetween(2.2, 4.0),
      });
    }
  }

  private getPointPos(idx: number): { x: number; y: number } {
    if (idx === 5) return { x: this.hubX, y: this.hubY };
    const n = this.nodes[idx];
    return n ? { x: n.worldX, y: n.worldY } : { x: this.hubX, y: this.hubY };
  }

  public stepSimulation(dtSec: number): void {
    this.elapsed += dtSec;

    // Smooth camera lerp
    const cam = this.cameras.main;
    const lerp = Math.min(1, dtSec * 6.5);
    cam.zoom = Phaser.Math.Linear(cam.zoom, this.targetZoom, lerp);
    const curX = cam.scrollX + cam.width / 2;
    const curY = cam.scrollY + cam.height / 2;
    cam.centerOn(
      Phaser.Math.Linear(curX, this.targetCamX, lerp),
      Phaser.Math.Linear(curY, this.targetCamY, lerp)
    );

    // Draw hub holographic pulse rings
    this.drawHubGlow();

    // Draw station rings (pulsing active / steady emerald verified)
    this.drawStationRings();

    // Draw conduits & update packets
    this.drawConduitsAndPackets(dtSec);

    // Update ceremony ribbon & confetti
    if (this.ceremonyActive) {
      this.updateCeremony(dtSec);
    }
  }

  update(_time: number, delta: number): void {
    const dtSec = Math.min(delta / 1000, 0.05);
    this.stepSimulation(dtSec);
  }

  private drawHubGlow(): void {
    this.hubGlowGfx.clear();
    const completed = this.mission.snapshot.completedStations.length;
    const baseR = 165 * this.hubSprite.scaleX;
    const pulse = Math.sin(this.elapsed * 2.2) * 5;

    // Outer architectural halo
    const ringCol = completed === 5 ? 0x34d399 : 0x22d3ee;
    this.hubGlowGfx.lineStyle(2.5, ringCol, 0.25 + (completed / 5) * 0.45);
    this.hubGlowGfx.strokeCircle(this.hubX, this.hubY, baseR + 12 + pulse);

    // Rotating dashed progress arc segments (5 segments for 5 stations)
    const segAngle = (Math.PI * 2) / 5;
    for (let i = 0; i < 5; i++) {
      const done = this.mission.snapshot.completedStations.includes((i + 1) as StationId);
      const startA = -Math.PI / 2 + i * segAngle + 0.08 + this.elapsed * 0.12;
      const endA = startA + segAngle - 0.16;
      this.hubGlowGfx.lineStyle(4, done ? 0x10b981 : 0x334155, done ? 0.9 : 0.45);
      this.hubGlowGfx.beginPath();
      this.hubGlowGfx.arc(this.hubX, this.hubY, baseR + 24, startA, endA);
      this.hubGlowGfx.strokePath();
    }
  }

  private drawStationRings(): void {
    const snap = this.mission.snapshot;
    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      const st = STATIONS[i];
      const done = snap.completedStations.includes(st.id);
      const isActive = snap.activeStation === st.id && !done;

      node.ring.clear();
      const r = 130 * node.baseScale;

      if (isActive) {
        const pulse = (Math.sin(this.elapsed * 4.2) + 1) * 0.5;
        node.ring.lineStyle(3.5, 0x22d3ee, 0.45 + pulse * 0.5);
        node.ring.strokeCircle(0, 0, r + 6 + pulse * 9);
        node.ring.fillStyle(0x22d3ee, 0.07 + pulse * 0.06);
        node.ring.fillCircle(0, 0, r + 4);
      } else if (done) {
        node.ring.lineStyle(3, 0x10b981, 0.85);
        node.ring.strokeCircle(0, 0, r + 5);
      }
    }
  }

  private drawConduitsAndPackets(dtSec: number): void {
    this.conduitGfx.clear();
    this.packetGfx.clear();
    const completed = this.mission.snapshot.completedStations;

    // Sequential conduits: 1->2->3->4->5->Hub
    for (let i = 0; i < 5; i++) {
      const a = this.getPointPos(i);
      const b = this.getPointPos(i + 1);
      const isVerified = completed.includes((i + 1) as StationId);
      const col = isVerified ? 0x10b981 : 0x1e3a5f;
      const alpha = isVerified ? 0.85 : 0.45;

      // Glow outer line
      this.conduitGfx.lineStyle(isVerified ? 7 : 4, col, alpha * 0.35);
      this.conduitGfx.lineBetween(a.x, a.y, b.x, b.y);
      // Core line
      this.conduitGfx.lineStyle(isVerified ? 2.5 : 1.5, isVerified ? 0x34d399 : 0x38bdf8, alpha);
      this.conduitGfx.lineBetween(a.x, a.y, b.x, b.y);
    }

    // Radial telemetry links from each verified station to Center Hub
    for (let i = 0; i < 4; i++) {
      if (!completed.includes((i + 1) as StationId)) continue;
      const a = this.getPointPos(i);
      this.conduitGfx.lineStyle(1.5, STATIONS[i].accentHex, 0.32);
      this.conduitGfx.lineBetween(a.x, a.y, this.hubX, this.hubY);
    }

    // Update & render traveling data packets
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const p = this.packets[i];
      p.t += p.speed * dtSec;

      if (p.t > 1) {
        if (p.burst) {
          this.packets.splice(i, 1);
          continue;
        } else {
          p.t = 0;
        }
      }
      if (p.t < 0) continue;

      const isLinkLit = p.burst || completed.includes((p.fromIdx + 1) as StationId);
      if (!isLinkLit && p.fromIdx > 0) continue;

      const a = this.getPointPos(p.fromIdx);
      const b = this.getPointPos(p.toIdx);
      const px = Phaser.Math.Linear(a.x, b.x, p.t);
      const py = Phaser.Math.Linear(a.y, b.y, p.t);

      this.packetGfx.fillStyle(p.color, p.burst ? 0.95 : 0.75);
      this.packetGfx.fillCircle(px, py, p.burst ? 5.5 : 3.5);
      this.packetGfx.fillStyle(0xffffff, 0.9);
      this.packetGfx.fillCircle(px, py, p.burst ? 2.5 : 1.6);
    }
  }

  private updateCeremony(dtSec: number): void {
    this.ceremonyTimer += dtSec;
    this.ceremonyGfx.clear();

    // Ribbon across hub during first 0.55s, then snips cleanly in half!
    const ribbonSpan = 190 * this.hubSprite.scaleX;
    if (this.ceremonyTimer < 0.55) {
      this.ceremonyGfx.lineStyle(12, 0xe11d48, 0.95);
      this.ceremonyGfx.lineBetween(this.hubX - ribbonSpan, this.hubY, this.hubX + ribbonSpan, this.hubY);
      this.ceremonyGfx.lineStyle(2, 0xfde047, 0.9);
      this.ceremonyGfx.lineBetween(this.hubX - ribbonSpan, this.hubY - 4, this.hubX + ribbonSpan, this.hubY - 4);
    } else {
      if (!this.ribbonSnipped) {
        this.ribbonSnipped = true;
        this.spawnConfetti();
      }
      const splitT = Math.min(1, (this.ceremonyTimer - 0.55) / 0.8);
      if (splitT < 1) {
        const gap = splitT * 90;
        const drop = splitT * 45;
        const alpha = 1 - splitT;
        this.ceremonyGfx.lineStyle(12, 0xe11d48, alpha);
        this.ceremonyGfx.lineBetween(
          this.hubX - ribbonSpan,
          this.hubY,
          this.hubX - gap,
          this.hubY + drop
        );
        this.ceremonyGfx.lineBetween(
          this.hubX + gap,
          this.hubY + drop,
          this.hubX + ribbonSpan,
          this.hubY
        );
      }
    }

    // Update & draw confetti
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life -= dtSec;
      if (c.life <= 0) {
        this.confetti.splice(i, 1);
        continue;
      }
      c.vy += 260 * dtSec;
      c.x += c.vx * dtSec;
      c.y += c.vy * dtSec;
      c.rot += c.vrot * dtSec;
      const a = Math.min(1, c.life);
      this.ceremonyGfx.fillStyle(c.color, a);
      this.ceremonyGfx.fillRect(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size * 0.65);
    }
  }
}
