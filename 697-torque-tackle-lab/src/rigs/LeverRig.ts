import Phaser from 'phaser';
import { workshopAudio } from '../systems/audio';
import type { ChallengeDef, LeverClass, LeverConfig, RigTestResult, TelemetryData } from '../types';
import type { BaseRig } from './BaseRig';

type ActiveHandle = 'fulcrum' | 'load' | 'effort';

export class LeverRig implements BaseRig {
  readonly discipline = 'lever' as const;
  isJammed = false;

  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private gfx: Phaser.GameObjects.Graphics;
  private config!: LeverConfig;

  private fulcrumPos = 5; // 1..9
  private loadPos = 2;    // 1..9
  private effortPos = 8;  // 1..9
  private effortLbs = 100;
  private activeHandle: ActiveHandle = 'fulcrum';

  private fulcrumSprite!: Phaser.GameObjects.Image;
  private weightSprite!: Phaser.GameObjects.Image;
  private classBadgeText!: Phaser.GameObjects.Text;
  private armInfoText!: Phaser.GameObjects.Text;
  private weightLabel!: Phaser.GameObjects.Text;
  private notchHitZones: Phaser.GameObjects.Zone[] = [];

  private beamAngle = 0;
  private targetAngle = 0;
  private width = 1280;
  private height = 720;
  private onUiRefresh?: () => void;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.container = scene.add.container(0, 0).setDepth(20);
    this.gfx = scene.add.graphics();
    this.container.add(this.gfx);
  }

  mount(challenge: ChallengeDef, width: number, height: number): void {
    this.config = challenge.lever!;
    this.fulcrumPos = this.config.initialFulcrum;
    this.loadPos = this.config.initialLoad;
    this.effortPos = this.config.initialEffort;
    this.effortLbs = this.config.initialEffortLbs;
    this.activeHandle = 'fulcrum';
    this.beamAngle = 0;
    this.targetAngle = 0;
    this.width = width;
    this.height = height;

    this.fulcrumSprite = this.scene.add.image(0, 0, 'fulcrum_wedge').setOrigin(0.5, 0.9);
    this.weightSprite = this.scene.add.image(0, 0, 'weight_crate').setOrigin(0.5, 0.85);

    this.classBadgeText = this.scene.add
      .text(0, 0, '', {
        fontFamily: 'Space Mono, monospace',
        fontSize: '14px',
        color: '#f2c975',
        backgroundColor: 'rgba(16, 26, 38, 0.92)',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0.5, 0.5);

    this.armInfoText = this.scene.add
      .text(0, 0, '', {
        fontFamily: 'Space Mono, monospace',
        fontSize: '12px',
        color: '#bae6fd',
        backgroundColor: 'rgba(12, 22, 34, 0.88)',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5, 0.5);

    this.weightLabel = this.scene.add
      .text(0, 0, `${this.config.targetWeightLbs} LBS`, {
        fontFamily: 'Space Mono, monospace',
        fontSize: '13px',
        color: '#f2c975',
        stroke: '#0c131c',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5);

    this.container.add([
      this.fulcrumSprite,
      this.weightSprite,
      this.weightLabel,
      this.classBadgeText,
      this.armInfoText,
    ]);

    // Interactive notch zones (1..9) on the beam
    for (let notch = 1; notch <= 9; notch++) {
      const zone = this.scene.add.zone(0, 0, 48, 120).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => this.placeActiveAt(notch));
      this.notchHitZones.push(zone);
      this.container.add(zone);
    }

    this.updateRestingTilt();
    this.redraw();
  }

  private getLeverClass(): LeverClass {
    const f = this.fulcrumPos;
    const l = this.loadPos;
    const e = this.effortPos;
    // Fulcrum between Load and Effort -> 1st Class
    if ((f > l && f < e) || (f < l && f > e)) return 1;
    // Load between Fulcrum and Effort -> 2nd Class
    if ((l > f && l < e) || (l < f && l > e)) return 2;
    // Effort between Fulcrum and Load -> 3rd Class
    return 3;
  }

  private getMetrics() {
    const dLoad = Math.max(0.5, Math.abs(this.loadPos - this.fulcrumPos));
    const dEffort = Math.max(0.5, Math.abs(this.effortPos - this.fulcrumPos));
    const ma = dEffort / dLoad;
    const leverClass = this.getLeverClass();
    const outputForce = this.effortLbs * ma;
    return { dLoad, dEffort, ma, leverClass, outputForce };
  }

  private placeActiveAt(notch: number): void {
    const clamped = Math.max(1, Math.min(9, notch));
    if (this.activeHandle === 'fulcrum') {
      if (clamped === this.loadPos || clamped === this.effortPos) return;
      this.fulcrumPos = clamped;
    } else if (this.activeHandle === 'load') {
      if (clamped === this.fulcrumPos || clamped === this.effortPos) return;
      this.loadPos = clamped;
    } else {
      if (clamped === this.fulcrumPos || clamped === this.loadPos) return;
      this.effortPos = clamped;
    }
    workshopAudio.play('gear_clunk', 1.05, 0.7);
    this.updateRestingTilt();
    this.redraw();
    this.onUiRefresh?.();
  }

  private nudgeActive(delta: number): void {
    const cur =
      this.activeHandle === 'fulcrum'
        ? this.fulcrumPos
        : this.activeHandle === 'load'
          ? this.loadPos
          : this.effortPos;
    let next = cur + delta;
    while (next >= 1 && next <= 9) {
      const occupied =
        (this.activeHandle !== 'fulcrum' && next === this.fulcrumPos) ||
        (this.activeHandle !== 'load' && next === this.loadPos) ||
        (this.activeHandle !== 'effort' && next === this.effortPos);
      if (!occupied) {
        this.placeActiveAt(next);
        return;
      }
      next += delta;
    }
  }

  private updateRestingTilt(): void {
    // Load weighs down its side slightly until tested
    const loadDir = Math.sign(this.loadPos - this.fulcrumPos) || -1;
    this.targetAngle = loadDir * 0.08;
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.redraw();
  }

  update(dt: number): void {
    if (Math.abs(this.targetAngle - this.beamAngle) > 0.001) {
      this.beamAngle += (this.targetAngle - this.beamAngle) * Math.min(1, dt * 6.5);
      this.redraw();
    }
  }

  private redraw(): void {
    const g = this.gfx;
    g.clear();

    const w = this.width;
    const h = this.height;
    const scale = Phaser.Math.Clamp(Math.min(w / 1180, h / 660), 0.56, 1.05);
    const benchY = h - Math.max(96, h * 0.16);
    const beamLen = Math.min(w * 0.68, 660 * scale);
    const beamLeftX = w * 0.48 - beamLen * 0.5;
    const notchStep = beamLen / 10;

    const fulcrumX = beamLeftX + this.fulcrumPos * notchStep;
    const fulcrumApexY = benchY - 78 * scale;

    // Position fulcrum sprite on bench
    this.fulcrumSprite.setPosition(fulcrumX, benchY - 4).setScale(0.36 * scale);

    // Helper: transform a notch coordinate (0..10) around fulcrum pivot with current beamAngle
    const cos = Math.cos(this.beamAngle);
    const sin = Math.sin(this.beamAngle);
    const notchToWorld = (notch: number, offsetY = 0) => {
      const localX = (notch - this.fulcrumPos) * notchStep;
      return {
        x: fulcrumX + localX * cos - offsetY * sin,
        y: fulcrumApexY + localX * sin + offsetY * cos,
      };
    };

    // Draw graduated steel lever beam
    const p0 = notchToWorld(0, 0);
    const p10 = notchToWorld(10, 0);
    const beamThick = 16 * scale;

    g.lineStyle(beamThick + 4, 0x0f172a, 0.95);
    g.lineBetween(p0.x, p0.y, p10.x, p10.y);
    g.lineStyle(beamThick, 0x7a8fa6, 1);
    g.lineBetween(p0.x, p0.y, p10.x, p10.y);
    g.lineStyle(4, 0xcbd5e1, 0.65);
    g.lineBetween(p0.x, p0.y - 3 * scale, p10.x, p10.y - 3 * scale);

    // Draw notches 1..9 & update click zones
    for (let n = 1; n <= 9; n++) {
      const pt = notchToWorld(n, 0);
      const isF = n === this.fulcrumPos;
      const isL = n === this.loadPos;
      const isE = n === this.effortPos;

      g.fillStyle(isF ? 0xf2c975 : isL ? 0xf87171 : isE ? 0x38bdf8 : 0x1e293b, 1);
      g.fillCircle(pt.x, pt.y, isF || isL || isE ? 7 * scale : 4 * scale);
      g.lineStyle(1.5, 0xe2e8f0, 0.8);
      g.strokeCircle(pt.x, pt.y, isF || isL || isE ? 7 * scale : 4 * scale);

      this.notchHitZones[n - 1]?.setPosition(pt.x, pt.y).setSize(notchStep * 0.85, 110 * scale);
    }

    // Load weight sitting on Load notch
    const loadPt = notchToWorld(this.loadPos, -10 * scale);
    this.weightSprite
      .setPosition(loadPt.x, loadPt.y)
      .setScale(0.36 * scale)
      .setRotation(this.beamAngle);
    this.weightLabel
      .setPosition(loadPt.x, loadPt.y - 26 * scale)
      .setRotation(this.beamAngle);

    // Effort force arrow at Effort notch
    const leverClass = this.getLeverClass();
    // 1st class pushes DOWN, 2nd & 3rd class pull UP to lift the load!
    const pullUp = leverClass === 2 || leverClass === 3;
    const effPt = notchToWorld(this.effortPos, pullUp ? -14 * scale : 14 * scale);
    const arrowLen = 58 * scale;
    const tipY = pullUp ? effPt.y - arrowLen : effPt.y + arrowLen;

    g.lineStyle(4, 0x38bdf8, 1);
    g.lineBetween(effPt.x, effPt.y, effPt.x, tipY);
    g.fillStyle(0x38bdf8, 1);
    if (pullUp) {
      g.fillTriangle(effPt.x, tipY - 12 * scale, effPt.x - 9 * scale, tipY + 4 * scale, effPt.x + 9 * scale, tipY + 4 * scale);
    } else {
      g.fillTriangle(effPt.x, tipY + 12 * scale, effPt.x - 9 * scale, tipY - 4 * scale, effPt.x + 9 * scale, tipY - 4 * scale);
    }

    // Highlight active handle ring
    const activeNotch =
      this.activeHandle === 'fulcrum'
        ? this.fulcrumPos
        : this.activeHandle === 'load'
          ? this.loadPos
          : this.effortPos;
    const activePt = notchToWorld(activeNotch, 0);
    g.lineStyle(2.5, 0xf2c975, 0.95);
    g.strokeCircle(activePt.x, activePt.y, 16 * scale);

    // Dimension lines for Load Arm and Effort Arm under the beam
    const dimY = benchY + 18 * scale;
    const fWorldX = fulcrumX;
    const lWorldX = notchToWorld(this.loadPos, 0).x;
    const eWorldX = notchToWorld(this.effortPos, 0).x;

    g.lineStyle(2.5, 0xf87171, 0.85);
    g.lineBetween(fWorldX, dimY - 8, lWorldX, dimY - 8);
    g.lineStyle(2.5, 0x38bdf8, 0.85);
    g.lineBetween(fWorldX, dimY + 4, eWorldX, dimY + 4);

    const { dLoad, dEffort, ma } = this.getMetrics();
    const classNames: Record<LeverClass, string> = {
      1: '1ST-CLASS LEVER (L - F - E)',
      2: '2ND-CLASS LEVER (F - L - E)',
      3: '3RD-CLASS LEVER (F - E - L)',
    };
    this.classBadgeText
      .setText(classNames[leverClass])
      .setPosition(w * 0.46, Math.max(146, h * 0.24));

    this.armInfoText
      .setText(
        `Effort Arm: ${dEffort.toFixed(0)} ft  |  Load Arm: ${dLoad.toFixed(0)} ft  |  MA: ${ma.toFixed(2)}:1  |  Tap beam notches to move ${this.activeHandle.toUpperCase()}`
      )
      .setPosition(w * 0.46, Math.max(180, h * 0.30));
  }

  getTelemetry(): TelemetryData {
    const { dLoad, dEffort, ma, leverClass, outputForce } = this.getMetrics();
    const classOk = leverClass === this.config.requiredClass;
    const liftOk = outputForce >= this.config.targetWeightLbs;
    const maOk =
      (this.config.requiredMinMA === undefined || ma >= this.config.requiredMinMA - 0.01) &&
      (this.config.requiredMaxMA === undefined || ma <= this.config.requiredMaxMA + 0.01);

    return {
      label1: 'Lever Class & MA',
      val1: `Class ${leverClass} (${ma.toFixed(2)}:1)`,
      tone1: classOk && maOk ? 'good' : 'warn',
      label2: 'Lift Force at Load',
      val2: `${Math.round(outputForce)} / ${this.config.targetWeightLbs} lbs`,
      tone2: liftOk ? 'good' : 'warn',
      label3: 'Effort Applied',
      val3: `${this.effortLbs} / ${this.config.maxEffortLbs} lbs`,
      tone3: this.effortLbs <= this.config.maxEffortLbs ? 'good' : 'warn',
      formula: `MA = ${dEffort.toFixed(0)} / ${dLoad.toFixed(0)} = ${ma.toFixed(2)} | Tip Speed ${(1 / ma).toFixed(2)}x`,
    };
  }

  buildControls(container: HTMLElement, onChange: () => void): void {
    this.onUiRefresh = onChange;
    container.innerHTML = '';

    const selectGroup = document.createElement('div');
    selectGroup.className = 'ctrl-group';
    selectGroup.innerHTML = `
      <span class="ctrl-label">Move</span>
      <button class="btn-steel ${this.activeHandle === 'fulcrum' ? 'active' : ''}" data-sel="fulcrum" type="button">Fulcrum (F)</button>
      <button class="btn-steel ${this.activeHandle === 'load' ? 'active' : ''}" data-sel="load" type="button">Load (L)</button>
      <button class="btn-steel ${this.activeHandle === 'effort' ? 'active' : ''}" data-sel="effort" type="button">Effort (E)</button>
    `;

    const nudgeGroup = document.createElement('div');
    nudgeGroup.className = 'ctrl-group';
    nudgeGroup.innerHTML = `
      <span class="ctrl-label">Position</span>
      <button class="btn-steel step-btn" data-act="left" type="button">&lt;</button>
      <span class="ctrl-readout" data-val="pos">Notch ${this.fulcrumPos}</span>
      <button class="btn-steel step-btn" data-act="right" type="button">&gt;</button>
    `;

    container.appendChild(selectGroup);
    container.appendChild(nudgeGroup);

    const syncUi = () => {
      selectGroup.querySelectorAll('[data-sel]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-sel') === this.activeHandle);
      });
      const posVal =
        this.activeHandle === 'fulcrum'
          ? this.fulcrumPos
          : this.activeHandle === 'load'
            ? this.loadPos
            : this.effortPos;
      const pEl = nudgeGroup.querySelector('[data-val="pos"]');
      if (pEl) pEl.textContent = `Notch ${posVal}`;
    };

    selectGroup.querySelectorAll('[data-sel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeHandle = btn.getAttribute('data-sel') as ActiveHandle;
        workshopAudio.play('ratchet_click', 1.0, 0.6);
        syncUi();
        this.redraw();
      });
    });

    nudgeGroup.querySelector('[data-act="left"]')?.addEventListener('click', () => {
      this.nudgeActive(-1);
      syncUi();
    });
    nudgeGroup.querySelector('[data-act="right"]')?.addEventListener('click', () => {
      this.nudgeActive(1);
      syncUi();
    });

    this.onUiRefresh = () => {
      syncUi();
      onChange();
    };
  }

  test(): RigTestResult {
    const { ma, leverClass, outputForce } = this.getMetrics();
    const classOk = leverClass === this.config.requiredClass;
    const liftOk = outputForce >= this.config.targetWeightLbs - 0.5;
    const maMinOk = this.config.requiredMinMA === undefined || ma >= this.config.requiredMinMA - 0.01;
    const maMaxOk = this.config.requiredMaxMA === undefined || ma <= this.config.requiredMaxMA + 0.01;

    const loadDir = Math.sign(this.loadPos - this.fulcrumPos) || -1;

    if (!classOk) {
      this.targetAngle = loadDir * 0.14;
      workshopAudio.play('reset_clank', 0.85);
      return {
        passed: false,
        headline: `Wrong Lever Class (Currently Class ${leverClass})`,
        detail: `This job requires a Class ${this.config.requiredClass} lever. Reposition Fulcrum (F), Load (L), or Effort (E) along the beam.`,
      };
    }

    if (!maMinOk || !maMaxOk) {
      this.targetAngle = loadDir * 0.12;
      workshopAudio.play('rope_creak', 0.9);
      return {
        passed: false,
        headline: 'Mechanical Advantage Off Target',
        detail:
          this.config.requiredClass === 3
            ? `Speed ratio is ${(1 / ma).toFixed(2)}x. Move Effort closer to the Fulcrum for at least 3.0x tip speed!`
            : `Current MA is ${ma.toFixed(2)}:1. Adjust arm lengths to achieve MA >= ${this.config.requiredMinMA}:1.`,
      };
    }

    if (!liftOk) {
      this.targetAngle = loadDir * 0.14;
      workshopAudio.play('rope_creak', 0.85);
      return {
        passed: false,
        headline: 'Insufficient Torque!',
        detail: `Output force (${Math.round(outputForce)} lbs) is below the ${this.config.targetWeightLbs} lbs target.`,
      };
    }

    // Lift the load cleanly!
    this.targetAngle = -loadDir * 0.18;
    workshopAudio.play('gear_clunk', 1.15);
    return {
      passed: true,
      headline: `Class ${leverClass} Lever Balanced!`,
      detail: `Effort arm / Load arm achieved ${ma.toFixed(2)}:1 MA (${Math.round(outputForce)} lbs output force).`,
    };
  }

  reset(): void {
    this.fulcrumPos = this.config.initialFulcrum;
    this.loadPos = this.config.initialLoad;
    this.effortPos = this.config.initialEffort;
    this.effortLbs = this.config.initialEffortLbs;
    this.updateRestingTilt();
    workshopAudio.play('reset_clank');
    this.redraw();
    this.onUiRefresh?.();
  }

  destroy(): void {
    this.container.destroy(true);
  }
}
