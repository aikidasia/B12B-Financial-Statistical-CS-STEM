import Phaser from 'phaser';
import { workshopAudio } from '../systems/audio';
import type { ChallengeDef, GearConfig, GearDirection, RigTestResult, TelemetryData } from '../types';
import type { BaseRig } from './BaseRig';

interface PlacedGear {
  col: number;
  row: number;
  teeth: number;
  fixed: boolean;
  sprite: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  rpm: number;
  dir: GearDirection | null;
  angle: number;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  isSpark: boolean;
}

export class GearRig implements BaseRig {
  readonly discipline = 'gears' as const;
  isJammed = false;

  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private gfx: Phaser.GameObjects.Graphics;
  private fxGfx: Phaser.GameObjects.Graphics;
  private config!: GearConfig;

  private readonly cols = 5;
  private readonly rows = 3;
  private selectedTeeth = 12;
  private gears = new Map<string, PlacedGear>();
  private pegZones: Array<{ col: number; row: number; zone: Phaser.GameObjects.Zone }> = [];
  private outputLabel!: Phaser.GameObjects.Text;
  private driverLabel!: Phaser.GameObjects.Text;

  private running = false;
  private jamPoint: { x: number; y: number } | null = null;
  private jamReason = '';
  private jamShakeTimer = 0;
  private smokePuffs: SmokePuff[] = [];

  private width = 1280;
  private height = 720;
  private onUiRefresh?: () => void;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.container = scene.add.container(0, 0).setDepth(20);
    this.gfx = scene.add.graphics();
    this.fxGfx = scene.add.graphics().setDepth(30);
    this.container.add([this.gfx, this.fxGfx]);
  }

  private key(col: number, row: number): string {
    return `${col},${row}`;
  }

  mount(challenge: ChallengeDef, width: number, height: number): void {
    this.config = challenge.gears!;
    this.selectedTeeth = this.config.availableTeeth[0] ?? 12;
    this.running = false;
    this.isJammed = false;
    this.jamPoint = null;
    this.jamReason = '';
    this.jamShakeTimer = 0;
    this.smokePuffs = [];
    this.width = width;
    this.height = height;

    this.driverLabel = this.scene.add
      .text(0, 0, `INPUT\n${this.config.inputRpm} RPM ${this.config.inputDir}`, {
        fontFamily: 'Space Mono, monospace',
        fontSize: '12px',
        color: '#f2c975',
        align: 'center',
        backgroundColor: 'rgba(15, 25, 36, 0.9)',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5, 0.5);

    this.outputLabel = this.scene.add
      .text(0, 0, `TARGET OUTPUT\n${this.config.targetRpm} RPM ${this.config.targetDir}`, {
        fontFamily: 'Space Mono, monospace',
        fontSize: '12px',
        color: '#34d399',
        align: 'center',
        backgroundColor: 'rgba(12, 34, 28, 0.9)',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5, 0.5);

    this.container.add([this.driverLabel, this.outputLabel]);

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const zone = this.scene.add.zone(0, 0, 74, 74).setInteractive({ useHandCursor: true });
        zone.on('pointerdown', () => this.handlePegClick(c, r));
        this.pegZones.push({ col: c, row: r, zone });
        this.container.add(zone);
      }
    }

    // Place fixed Input Driver gear
    this.placeGear(this.config.driverPeg.col, this.config.driverPeg.row, this.config.inputTeeth, true);

    if (this.config.presetGears) {
      for (const pg of this.config.presetGears) {
        this.placeGear(pg.col, pg.row, pg.teeth, false);
      }
    }

    this.solveTrain();
    this.layoutAndDraw();
  }

  private getGridMetrics() {
    const w = this.width;
    const h = this.height;
    const scale = Phaser.Math.Clamp(Math.min(w / 1180, h / 660), 0.56, 1.02);
    const cell = 94 * scale;
    const originX = w * 0.44 - ((this.cols - 1) * cell) / 2;
    const originY = h * 0.51 - ((this.rows - 1) * cell) / 2;
    return { scale, cell, originX, originY };
  }

  private pegToWorld(col: number, row: number): { x: number; y: number } {
    const { cell, originX, originY } = this.getGridMetrics();
    return {
      x: originX + col * cell,
      y: originY + row * cell,
    };
  }

  private gearRadius(teeth: number, scale: number): number {
    // Visual radius scales smoothly with tooth count (12T -> 33px, 18T -> 41px, 24T -> 49px, 36T -> 63px)
    return (19 + teeth * 1.22) * scale;
  }

  private placeGear(col: number, row: number, teeth: number, fixed: boolean): void {
    const k = this.key(col, row);
    const existing = this.gears.get(k);
    if (existing) {
      existing.sprite.destroy();
      existing.label.destroy();
      this.gears.delete(k);
    }

    const sprite = this.scene.add.image(0, 0, 'gear_steel').setOrigin(0.5, 0.5);
    if (fixed) {
      sprite.setTint(0xf2c975);
    } else if (col === this.config.outputPeg.col && row === this.config.outputPeg.row) {
      sprite.setTint(0x93f5d0);
    }

    const label = this.scene.add
      .text(0, 0, `${teeth}T`, {
        fontFamily: 'Space Mono, monospace',
        fontSize: '12px',
        color: '#ffffff',
        stroke: '#0b121c',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5);

    this.container.add([sprite, label]);
    this.container.bringToTop(this.fxGfx);

    this.gears.set(k, {
      col,
      row,
      teeth,
      fixed,
      sprite,
      label,
      rpm: 0,
      dir: null,
      angle: 0,
    });
  }

  private handlePegClick(col: number, row: number): void {
    const k = this.key(col, row);
    const existing = this.gears.get(k);
    if (existing?.fixed) {
      workshopAudio.play('ratchet_click', 0.8, 0.5);
      return;
    }

    if (this.isJammed) {
      // Allow clicking jammed gears or Reset to clear jam
      if (existing) {
        existing.sprite.destroy();
        existing.label.destroy();
        this.gears.delete(k);
        this.isJammed = false;
        this.running = false;
        this.jamPoint = null;
        workshopAudio.play('reset_clank', 1.05);
        this.solveTrain();
        this.layoutAndDraw();
        this.onUiRefresh?.();
      }
      return;
    }

    this.running = false;
    if (existing && existing.teeth === this.selectedTeeth) {
      existing.sprite.destroy();
      existing.label.destroy();
      this.gears.delete(k);
      workshopAudio.play('ratchet_click', 0.85);
    } else {
      this.placeGear(col, row, this.selectedTeeth, false);
      workshopAudio.play('gear_clunk', 0.95 + (36 - this.selectedTeeth) * 0.01);
    }

    this.solveTrain();
    this.layoutAndDraw();
    this.onUiRefresh?.();
  }

  /**
   * Computes gear meshing, RPM propagation, and detects tooth lock-up jams:
   * - Adjacent orthogonal gears (Manhattan dist 1) mesh if T1 + T2 is in [30, 60].
   * - If T1 + T2 > 60 (e.g. 36T next to 36T), teeth collide & lock up!
   * - If a gear receives conflicting rotation directions (odd cycle lock-up), teeth jam!
   */
  private solveTrain(): { jammed: boolean; reason: string; jamWorld: { x: number; y: number } | null } {
    for (const g of this.gears.values()) {
      g.rpm = 0;
      g.dir = null;
    }

    const driverKey = this.key(this.config.driverPeg.col, this.config.driverPeg.row);
    const driver = this.gears.get(driverKey);
    if (!driver) return { jammed: false, reason: '', jamWorld: null };

    driver.rpm = this.config.inputRpm;
    driver.dir = this.config.inputDir;

    const queue: PlacedGear[] = [driver];
    const visited = new Set<string>([driverKey]);

    let jammed = false;
    let reason = '';
    let jamWorld: { x: number; y: number } | null = null;

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ];

    while (queue.length > 0 && !jammed) {
      const cur = queue.shift()!;
      for (const [dc, dr] of dirs) {
        const nk = this.key(cur.col + dc, cur.row + dr);
        const nb = this.gears.get(nk);
        if (!nb) continue;

        const isDiag = dc !== 0 && dr !== 0;
        const toothSum = cur.teeth + nb.teeth;

        // Diagonal pegs are sqrt(2) farther apart: only huge gears (sum >= 60) engage diagonally
        if (isDiag) {
          if (toothSum < 54) continue;
        } else {
          // Orthogonal adjacent pegs
          if (toothSum < 30) continue; // Gap, teeth don't reach
          if (toothSum > 60) {
            jammed = true;
            reason = `Teeth over-meshed (${cur.teeth}T + ${nb.teeth}T collide)! Manual reset required.`;
            const p1 = this.pegToWorld(cur.col, cur.row);
            const p2 = this.pegToWorld(nb.col, nb.row);
            jamWorld = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
            break;
          }
        }

        const nextDir: GearDirection = cur.dir === 'CW' ? 'CCW' : 'CW';
        const nextRpm = (cur.rpm * cur.teeth) / nb.teeth;

        if (nb.dir !== null) {
          if (nb.dir !== nextDir || Math.abs(nb.rpm - nextRpm) > 0.5) {
            jammed = true;
            reason = 'Gear loop lock-up! Conflicting tooth rotation jammed the train.';
            const p1 = this.pegToWorld(cur.col, cur.row);
            const p2 = this.pegToWorld(nb.col, nb.row);
            jamWorld = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
            break;
          }
        } else {
          nb.dir = nextDir;
          nb.rpm = nextRpm;
          if (!visited.has(nk)) {
            visited.add(nk);
            queue.push(nb);
          }
        }
      }
    }

    return { jammed, reason, jamWorld };
  }

  private spawnJamSmoke(x: number, y: number): void {
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 85;
      this.smokePuffs.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 28,
        r: 7 + Math.random() * 11,
        alpha: 0.92,
        isSpark: false,
      });
    }
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 140;
      this.smokePuffs.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        r: 2.5 + Math.random() * 2,
        alpha: 1.0,
        isSpark: true,
      });
    }
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.layoutAndDraw();
  }

  update(dt: number): void {
    if (this.jamShakeTimer > 0) {
      this.jamShakeTimer = Math.max(0, this.jamShakeTimer - dt);
    }

    // Rotate active gears
    for (const g of this.gears.values()) {
      if (this.running && !this.isJammed && g.rpm > 0 && g.dir) {
        const radPerSec = (g.rpm / 60) * Math.PI * 1.4;
        g.angle += (g.dir === 'CW' ? 1 : -1) * radPerSec * dt;
        g.sprite.setRotation(g.angle);
      } else if (this.isJammed && this.jamShakeTimer > 0) {
        const shudder = Math.sin(this.jamShakeTimer * 85) * 0.09;
        g.sprite.setRotation(g.angle + shudder);
      }
    }

    // Update smoke puffs & sparks at jam point
    if (this.smokePuffs.length > 0) {
      this.fxGfx.clear();
      for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
        const p = this.smokePuffs[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.95;
        p.vy = p.isSpark ? p.vy + 220 * dt : p.vy - 18 * dt;
        p.r += p.isSpark ? 0 : 12 * dt;
        p.alpha -= (p.isSpark ? 1.8 : 0.85) * dt;
        if (p.alpha <= 0.02) {
          this.smokePuffs.splice(i, 1);
          continue;
        }
        if (p.isSpark) {
          this.fxGfx.fillStyle(0xfbbf24, p.alpha);
          this.fxGfx.fillCircle(p.x, p.y, p.r);
        } else {
          this.fxGfx.fillStyle(0x94a3b8, p.alpha * 0.72);
          this.fxGfx.fillCircle(p.x, p.y, p.r);
        }
      }
      if (this.isJammed && this.jamPoint) {
        this.fxGfx.lineStyle(3, 0xf87171, 0.9);
        this.fxGfx.strokeCircle(this.jamPoint.x, this.jamPoint.y, 18);
      }
    } else if (this.isJammed && this.jamPoint) {
      this.fxGfx.clear();
      this.fxGfx.lineStyle(3, 0xf87171, 0.85);
      this.fxGfx.strokeCircle(this.jamPoint.x, this.jamPoint.y, 18);
    } else {
      this.fxGfx.clear();
    }
  }

  private layoutAndDraw(): void {
    const g = this.gfx;
    g.clear();

    const { scale, cell, originX, originY } = this.getGridMetrics();
    const boardW = (this.cols - 1) * cell + 140 * scale;
    const boardH = (this.rows - 1) * cell + 130 * scale;
    const boardX = originX - 70 * scale;
    const boardY = originY - 65 * scale;

    // Blueprint gearbox mounting plate
    g.fillStyle(0x102235, 0.88);
    g.fillRoundedRect(boardX, boardY, boardW, boardH, 10);
    g.lineStyle(2, 0x38bdf8, 0.45);
    g.strokeRoundedRect(boardX, boardY, boardW, boardH, 10);

    // Subtle blueprint grid lines
    g.lineStyle(1, 0x38bdf8, 0.14);
    for (let c = 0; c < this.cols; c++) {
      const x = originX + c * cell;
      g.lineBetween(x, boardY + 8, x, boardY + boardH - 8);
    }
    for (let r = 0; r < this.rows; r++) {
      const y = originY + r * cell;
      g.lineBetween(boardX + 8, y, boardX + boardW - 8, y);
    }

    // Draw pegs and update hit zones
    for (const pz of this.pegZones) {
      const pt = this.pegToWorld(pz.col, pz.row);
      pz.zone.setPosition(pt.x, pt.y).setSize(cell * 0.82, cell * 0.82);

      const isDriver = pz.col === this.config.driverPeg.col && pz.row === this.config.driverPeg.row;
      const isOutput = pz.col === this.config.outputPeg.col && pz.row === this.config.outputPeg.row;

      if (isOutput) {
        g.lineStyle(2.5, 0x34d399, 0.9);
        g.strokeCircle(pt.x, pt.y, 26 * scale);
      }
      if (isDriver) {
        g.lineStyle(2.5, 0xf2c975, 0.9);
        g.strokeCircle(pt.x, pt.y, 26 * scale);
      }

      g.fillStyle(0x475569, 1);
      g.fillCircle(pt.x, pt.y, 7 * scale);
      g.lineStyle(1.5, 0xcbd5e1, 0.8);
      g.strokeCircle(pt.x, pt.y, 7 * scale);
    }

    // Position placed gears
    for (const gear of this.gears.values()) {
      const pt = this.pegToWorld(gear.col, gear.row);
      const rad = this.gearRadius(gear.teeth, scale);
      gear.sprite.setPosition(pt.x, pt.y).setDisplaySize(rad * 2, rad * 2).setRotation(gear.angle);
      const dirStr = gear.dir ? ` ${gear.dir}` : '';
      gear.label.setPosition(pt.x, pt.y).setText(`${gear.teeth}T${dirStr}`);
    }

    // Position driver & output labels
    const dPt = this.pegToWorld(this.config.driverPeg.col, this.config.driverPeg.row);
    const oPt = this.pegToWorld(this.config.outputPeg.col, this.config.outputPeg.row);
    this.driverLabel.setPosition(dPt.x, boardY - 22 * scale);
    this.outputLabel.setPosition(oPt.x, boardY - 22 * scale);
  }

  getTelemetry(): TelemetryData {
    const outGear = this.gears.get(this.key(this.config.outputPeg.col, this.config.outputPeg.row));
    const rpmOk = outGear && Math.abs(outGear.rpm - this.config.targetRpm) < 0.6;
    const dirOk = outGear && outGear.dir === this.config.targetDir;

    return {
      label1: 'Output Shaft Speed',
      val1: this.isJammed
        ? 'JAMMED!'
        : outGear && outGear.rpm > 0
          ? `${Math.round(outGear.rpm)} RPM ${outGear.dir}`
          : '0 RPM (Idle)',
      tone1: this.isJammed ? 'warn' : rpmOk && dirOk ? 'good' : 'normal',
      label2: 'Target Spec',
      val2: `${this.config.targetRpm} RPM ${this.config.targetDir}`,
      tone2: 'normal',
      label3: 'Train Status',
      val3: this.isJammed ? 'LOCKED — RESET' : outGear && outGear.rpm > 0 ? 'MESHED' : 'UNLINKED',
      tone3: this.isJammed ? 'warn' : outGear && outGear.rpm > 0 ? 'good' : 'normal',
      formula: `RPM_out = ${this.config.inputRpm} x (${this.config.inputTeeth}T / T_out)`,
    };
  }

  buildControls(container: HTMLElement, onChange: () => void): void {
    this.onUiRefresh = onChange;
    container.innerHTML = '';

    const tray = document.createElement('div');
    tray.className = 'ctrl-group';
    tray.innerHTML = `<span class="ctrl-label">Gear Size</span>`;

    for (const teeth of this.config.availableTeeth) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn-steel ${this.selectedTeeth === teeth ? 'active' : ''}`;
      btn.textContent = `${teeth}T`;
      btn.addEventListener('click', () => {
        this.selectedTeeth = teeth;
        workshopAudio.play('ratchet_click', 1.0, 0.65);
        tray.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
      tray.appendChild(btn);
    }

    const hint = document.createElement('span');
    hint.className = 'ctrl-label';
    hint.style.marginLeft = '4px';
    hint.textContent = 'Tap any peg to place/remove';

    container.appendChild(tray);
    container.appendChild(hint);
  }

  test(): RigTestResult {
    const res = this.solveTrain();
    if (res.jammed) {
      this.isJammed = true;
      this.running = false;
      this.jamPoint = res.jamWorld;
      this.jamReason = res.reason;
      this.jamShakeTimer = 0.65;
      if (this.jamPoint) {
        this.spawnJamSmoke(this.jamPoint.x, this.jamPoint.y);
      }
      workshopAudio.play('gear_jam', 1.0, 0.95);
      this.layoutAndDraw();
      return {
        passed: false,
        jammed: true,
        headline: 'GEAR JAM! TEETH LOCKED!',
        detail: this.jamReason,
      };
    }

    this.isJammed = false;
    this.running = true;
    this.layoutAndDraw();

    const outGear = this.gears.get(this.key(this.config.outputPeg.col, this.config.outputPeg.row));
    if (!outGear || outGear.rpm <= 0) {
      workshopAudio.play('ratchet_click', 0.8);
      return {
        passed: false,
        headline: 'Output Shaft Disconnected',
        detail: 'Mesh a continuous train of steel gears from the brass Input Gear to the green Output Shaft.',
      };
    }

    const rpmOk = Math.abs(outGear.rpm - this.config.targetRpm) < 0.6;
    const dirOk = outGear.dir === this.config.targetDir;

    if (!rpmOk || !dirOk) {
      workshopAudio.play('gear_clunk', 0.95);
      return {
        passed: false,
        headline: `Output Running at ${Math.round(outGear.rpm)} RPM ${outGear.dir}`,
        detail: `Target is ${this.config.targetRpm} RPM ${this.config.targetDir}. Check gear tooth ratio and idler count!`,
      };
    }

    workshopAudio.play('gear_clunk', 1.2);
    return {
      passed: true,
      headline: `Gear Train Certified! (${Math.round(outGear.rpm)} RPM ${outGear.dir})`,
      detail: `Clean tooth mesh achieved exact ${this.config.targetRpm} RPM ${this.config.targetDir} output with zero backlash.`,
    };
  }

  reset(): void {
    for (const [k, gear] of Array.from(this.gears.entries())) {
      if (!gear.fixed) {
        gear.sprite.destroy();
        gear.label.destroy();
        this.gears.delete(k);
      }
    }
    this.isJammed = false;
    this.running = false;
    this.jamPoint = null;
    this.jamReason = '';
    this.smokePuffs = [];
    this.fxGfx.clear();
    workshopAudio.play('reset_clank');
    this.solveTrain();
    this.layoutAndDraw();
    this.onUiRefresh?.();
  }

  destroy(): void {
    this.container.destroy(true);
  }
}
