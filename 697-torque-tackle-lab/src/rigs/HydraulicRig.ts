import Phaser from 'phaser';
import { workshopAudio } from '../systems/audio';
import type { ChallengeDef, HydraulicConfig, RigTestResult, TelemetryData } from '../types';
import type { BaseRig } from './BaseRig';

const A1_OPTIONS = [1, 2, 4, 5, 10];
const A2_OPTIONS = [4, 8, 10, 20, 40, 50];

export class HydraulicRig implements BaseRig {
  readonly discipline = 'hydraulic' as const;
  isJammed = false;

  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private gfx: Phaser.GameObjects.Graphics;
  private config!: HydraulicConfig;

  private a1 = 2;
  private a2 = 10;
  private f1 = 100;

  private gaugeLeft!: Phaser.GameObjects.Image;
  private gaugeRight!: Phaser.GameObjects.Image;
  private weightSprite!: Phaser.GameObjects.Image;
  private weightText!: Phaser.GameObjects.Text;
  private leftPsiText!: Phaser.GameObjects.Text;
  private rightPsiText!: Phaser.GameObjects.Text;
  private targetLineText!: Phaser.GameObjects.Text;

  private pressureAnim = 0; // 0..1
  private targetPressureAnim = 0;
  private liftProgress = 0;
  private targetLiftProgress = 0;
  private flowPhase = 0;
  private overpressureTimer = 0;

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
    this.config = challenge.hydraulic!;
    this.a1 = this.config.initialA1;
    this.a2 = this.config.initialA2;
    this.f1 = this.config.initialF1;
    this.pressureAnim = 0;
    this.targetPressureAnim = 0;
    this.liftProgress = 0;
    this.targetLiftProgress = 0;
    this.overpressureTimer = 0;
    this.width = width;
    this.height = height;

    this.gaugeLeft = this.scene.add.image(0, 0, 'pressure_gauge').setOrigin(0.5, 0.5);
    this.gaugeRight = this.scene.add.image(0, 0, 'pressure_gauge').setOrigin(0.5, 0.5);
    this.weightSprite = this.scene.add.image(0, 0, 'weight_crate').setOrigin(0.5, 0.85);

    this.weightText = this.scene.add
      .text(0, 0, `${this.config.targetWeightLbs} LBS`, {
        fontFamily: 'Space Mono, monospace',
        fontSize: '14px',
        color: '#f2c975',
        stroke: '#0c131c',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5);

    this.leftPsiText = this.scene.add
      .text(0, 0, '0 PSI', {
        fontFamily: 'Space Mono, monospace',
        fontSize: '12px',
        color: '#f2c975',
        backgroundColor: 'rgba(14, 24, 36, 0.9)',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5, 0.5);

    this.rightPsiText = this.scene.add
      .text(0, 0, '0 PSI', {
        fontFamily: 'Space Mono, monospace',
        fontSize: '12px',
        color: '#f2c975',
        backgroundColor: 'rgba(14, 24, 36, 0.9)',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5, 0.5);

    this.targetLineText = this.scene.add
      .text(0, 0, 'TARGET LIFT', {
        fontFamily: 'Space Mono, monospace',
        fontSize: '11px',
        color: '#34d399',
        backgroundColor: 'rgba(10, 24, 32, 0.85)',
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0, 0.5);

    this.container.add([
      this.gaugeLeft,
      this.gaugeRight,
      this.weightSprite,
      this.weightText,
      this.leftPsiText,
      this.rightPsiText,
      this.targetLineText,
    ]);
    this.redraw();
  }

  private getMetrics() {
    const psi = this.f1 / this.a1;
    const ma = this.a2 / this.a1;
    const f2 = this.f1 * ma;
    return { psi, ma, f2 };
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.redraw();
  }

  update(dt: number): void {
    let dirty = false;
    if (Math.abs(this.targetPressureAnim - this.pressureAnim) > 0.002) {
      this.pressureAnim += (this.targetPressureAnim - this.pressureAnim) * Math.min(1, dt * 5.2);
      dirty = true;
    }
    if (Math.abs(this.targetLiftProgress - this.liftProgress) > 0.002) {
      this.liftProgress += (this.targetLiftProgress - this.liftProgress) * Math.min(1, dt * 4.0);
      dirty = true;
    }
    if (this.pressureAnim > 0.05) {
      this.flowPhase = (this.flowPhase + dt * (55 + this.pressureAnim * 90)) % 32;
      dirty = true;
    }
    if (this.overpressureTimer > 0) {
      this.overpressureTimer = Math.max(0, this.overpressureTimer - dt);
      dirty = true;
    }
    if (dirty) this.redraw();
  }

  private redraw(): void {
    const g = this.gfx;
    g.clear();

    const w = this.width;
    const h = this.height;
    const scale = Phaser.Math.Clamp(Math.min(w / 1180, h / 660), 0.56, 1.02);
    const benchY = h - Math.max(96, h * 0.16);
    const centerX = w * 0.45;

    const leftX = centerX - 155 * scale;
    const rightX = centerX + 135 * scale;
    const pipeY = benchY - 26 * scale;
    const cylH = 165 * scale;
    const cylTopY = pipeY - cylH;

    // Cylinder widths scale visually with piston area A1 and A2
    const leftW = Phaser.Math.Clamp(34 + Math.sqrt(this.a1) * 14, 42, 86) * scale;
    const rightW = Phaser.Math.Clamp(52 + Math.sqrt(this.a2) * 14, 68, 146) * scale;

    const { psi } = this.getMetrics();
    const livePsi = psi * this.pressureAnim;
    const isOver = livePsi > this.config.maxSafePsi + 0.1;

    // Fluid levels
    const strokeDown = this.pressureAnim * 56 * scale;
    const leftPistonY = cylTopY + 24 * scale + strokeDown;
    const rightLiftPx = this.liftProgress * 76 * scale;
    const rightPistonY = cylTopY + 90 * scale - rightLiftPx;

    // Target lift line above right cylinder
    const targetY = cylTopY + 14 * scale - 40 * scale;
    g.lineStyle(2, 0x34d399, 0.8);
    for (let x = rightX - rightW * 0.85; x < rightX + rightW * 0.85; x += 12) {
      g.lineBetween(x, targetY, x + 7, targetY);
    }
    this.targetLineText.setPosition(rightX + rightW * 0.65, targetY);

    // Hydraulic fluid fill (glowing amber/cyan oil)
    const fluidColor = isOver ? 0xf87171 : 0x38bdf8;
    g.fillStyle(fluidColor, 0.52);
    // Left cylinder oil
    g.fillRect(leftX - leftW / 2 + 5, leftPistonY, leftW - 10, pipeY - leftPistonY + 10);
    // Right cylinder oil
    g.fillRect(rightX - rightW / 2 + 5, rightPistonY, rightW - 10, pipeY - rightPistonY + 10);
    // Bottom connecting pipe oil
    g.fillRect(leftX, pipeY - 12 * scale, rightX - leftX, 24 * scale);

    // Animated fluid flow particles streaming along bottom pipe
    g.fillStyle(0xe0f2fe, 0.88);
    for (let fx = leftX + this.flowPhase; fx < rightX - 8; fx += 32) {
      g.fillTriangle(fx + 6, pipeY, fx - 4, pipeY - 4, fx - 4, pipeY + 4);
    }

    // Steel cylinder walls (cutaway frame)
    g.lineStyle(5, 0x94a3b8, 1);
    // Left U-wall
    g.strokeRect(leftX - leftW / 2, cylTopY, leftW, cylH + 14 * scale);
    // Right U-wall
    g.strokeRect(rightX - rightW / 2, cylTopY, rightW, cylH + 14 * scale);
    // Connecting conduit wall
    g.lineStyle(4, 0x64748b, 1);
    g.lineBetween(leftX + leftW / 2, pipeY - 13 * scale, rightX - rightW / 2, pipeY - 13 * scale);
    g.lineBetween(leftX + leftW / 2, pipeY + 13 * scale, rightX - rightW / 2, pipeY + 13 * scale);

    // Left Input Piston Head & Push Rod
    g.fillStyle(0xd4a24c, 1);
    g.fillRoundedRect(leftX - leftW / 2 + 4, leftPistonY - 12 * scale, leftW - 8, 14 * scale, 3);
    g.fillStyle(0xcbd5e1, 1);
    g.fillRect(leftX - 6 * scale, leftPistonY - 64 * scale, 12 * scale, 54 * scale);
    g.fillStyle(0xd4a24c, 1);
    g.fillRoundedRect(leftX - 28 * scale, leftPistonY - 74 * scale, 56 * scale, 12 * scale, 4);

    // Right Output Piston Head & Lift Platen
    g.fillStyle(0xd4a24c, 1);
    g.fillRoundedRect(rightX - rightW / 2 + 4, rightPistonY - 14 * scale, rightW - 8, 16 * scale, 3);
    g.fillStyle(0xcbd5e1, 1);
    g.fillRect(rightX - 10 * scale, rightPistonY - 56 * scale, 20 * scale, 44 * scale);
    g.fillStyle(0x475569, 1);
    g.fillRoundedRect(rightX - rightW * 0.56, rightPistonY - 64 * scale, rightW * 1.12, 12 * scale, 3);

    // Calibration weight on right platen
    this.weightSprite.setPosition(rightX, rightPistonY - 62 * scale).setScale(0.38 * scale);
    this.weightText.setPosition(rightX, rightPistonY - 86 * scale);

    // Analog Pressure Gauges (left & right) with animated needles!
    const gaugeScale = 0.34 * scale;
    const gaugeY = cylTopY - 68 * scale;
    const gaugeLX = leftX - 40 * scale;
    const gaugeRX = centerX - 10 * scale;

    this.gaugeLeft.setPosition(gaugeLX, gaugeY).setScale(gaugeScale);
    this.gaugeRight.setPosition(gaugeRX, gaugeY).setScale(gaugeScale);

    // Draw connecting brass pressure tubes from gauges
    g.lineStyle(3, 0xd4a24c, 0.9);
    g.lineBetween(gaugeLX, gaugeY + 42 * scale, gaugeLX, pipeY);
    g.lineBetween(gaugeLX, pipeY, leftX - leftW / 2, pipeY);
    g.lineBetween(gaugeRX, gaugeY + 42 * scale, gaugeRX, pipeY - 13 * scale);

    // Draw dynamic gauge needles (sweep from -135 deg to +135 deg over 0..120 PSI)
    const maxDialPsi = Math.max(100, this.config.maxSafePsi * 1.4);
    const jitter = this.overpressureTimer > 0 ? Math.sin(this.overpressureTimer * 70) * 0.08 : 0;
    const normPsi = Phaser.Math.Clamp(livePsi / maxDialPsi, 0, 1.08);
    const needleAngle = Phaser.Math.DegToRad(-135 + normPsi * 270) + jitter;

    for (const gx of [gaugeLX, gaugeRX]) {
      const nLen = 28 * scale;
      const nx = gx + Math.sin(needleAngle) * nLen;
      const ny = gaugeY - Math.cos(needleAngle) * nLen;
      g.lineStyle(3, isOver ? 0xef4444 : 0x1e293b, 1);
      g.lineBetween(gx, gaugeY, nx, ny);
      g.fillStyle(0xd4a24c, 1);
      g.fillCircle(gx, gaugeY, 4.5 * scale);
    }

    // Overpressure relief steam puff
    if (this.overpressureTimer > 0) {
      g.fillStyle(0xe2e8f0, Math.min(0.8, this.overpressureTimer));
      g.fillCircle(gaugeRX + 22 * scale, pipeY - 26 * scale, 12 * scale);
      g.fillCircle(gaugeRX + 34 * scale, pipeY - 38 * scale, 16 * scale);
    }

    const psiStr = `${Math.round(livePsi)} PSI`;
    this.leftPsiText.setPosition(gaugeLX, gaugeY + 52 * scale).setText(`P1: ${psiStr}`);
    this.rightPsiText.setPosition(gaugeRX, gaugeY + 52 * scale).setText(`P2: ${psiStr}`);
  }

  getTelemetry(): TelemetryData {
    const { psi, ma, f2 } = this.getMetrics();
    const psiOk = psi <= this.config.maxSafePsi + 0.05;
    const liftOk = f2 >= this.config.targetWeightLbs - 0.5;
    const effortOk = this.f1 <= this.config.maxEffortLbs;

    return {
      label1: 'System Pressure (P)',
      val1: `${psi.toFixed(1)} / ${this.config.maxSafePsi} PSI`,
      tone1: psiOk ? 'good' : 'warn',
      label2: 'Output Lift (F2)',
      val2: `${Math.round(f2)} / ${this.config.targetWeightLbs} lbs`,
      tone2: liftOk ? 'good' : 'warn',
      label3: 'Hydraulic Ratio (A2/A1)',
      val3: `${ma.toFixed(1)} : 1`,
      tone3: effortOk && liftOk && psiOk ? 'good' : 'normal',
      formula: `${this.f1} / ${this.a1} in² = ${psi.toFixed(1)} PSI -> F2 = ${Math.round(f2)} lbs`,
    };
  }

  buildControls(container: HTMLElement, onChange: () => void): void {
    this.onUiRefresh = onChange;
    container.innerHTML = '';

    const a1Group = document.createElement('div');
    a1Group.className = 'ctrl-group';
    a1Group.innerHTML = `
      <span class="ctrl-label">Input A1</span>
      <button class="btn-steel step-btn" data-act="a1-m" type="button">-</button>
      <span class="ctrl-readout" data-val="a1">${this.a1} in²</span>
      <button class="btn-steel step-btn" data-act="a1-p" type="button">+</button>
    `;

    const a2Group = document.createElement('div');
    a2Group.className = 'ctrl-group';
    a2Group.innerHTML = `
      <span class="ctrl-label">Output A2</span>
      <button class="btn-steel step-btn" data-act="a2-m" type="button">-</button>
      <span class="ctrl-readout" data-val="a2">${this.a2} in²</span>
      <button class="btn-steel step-btn" data-act="a2-p" type="button">+</button>
    `;

    const f1Group = document.createElement('div');
    f1Group.className = 'ctrl-group';
    f1Group.innerHTML = `
      <span class="ctrl-label">Input F1</span>
      <button class="btn-steel step-btn" data-act="f1-m" type="button">-</button>
      <span class="ctrl-readout" data-val="f1">${this.f1} lb</span>
      <button class="btn-steel step-btn" data-act="f1-p" type="button">+</button>
    `;

    container.appendChild(a1Group);
    container.appendChild(a2Group);
    container.appendChild(f1Group);

    const sync = () => {
      const e1 = container.querySelector('[data-val="a1"]');
      const e2 = container.querySelector('[data-val="a2"]');
      const ef = container.querySelector('[data-val="f1"]');
      if (e1) e1.textContent = `${this.a1} in²`;
      if (e2) e2.textContent = `${this.a2} in²`;
      if (ef) ef.textContent = `${this.f1} lb`;
    };

    const stepOption = (arr: number[], cur: number, dir: number) => {
      const idx = arr.indexOf(cur);
      const nextIdx = Math.max(0, Math.min(arr.length - 1, (idx === -1 ? 0 : idx) + dir));
      return arr[nextIdx];
    };

    const onAdjust = () => {
      this.targetPressureAnim = 0;
      this.targetLiftProgress = 0;
      workshopAudio.play('ratchet_click', 1.05, 0.65);
      sync();
      this.redraw();
      onChange();
    };

    container.querySelector('[data-act="a1-m"]')?.addEventListener('click', () => {
      this.a1 = stepOption(A1_OPTIONS, this.a1, -1);
      onAdjust();
    });
    container.querySelector('[data-act="a1-p"]')?.addEventListener('click', () => {
      this.a1 = stepOption(A1_OPTIONS, this.a1, 1);
      onAdjust();
    });
    container.querySelector('[data-act="a2-m"]')?.addEventListener('click', () => {
      this.a2 = stepOption(A2_OPTIONS, this.a2, -1);
      onAdjust();
    });
    container.querySelector('[data-act="a2-p"]')?.addEventListener('click', () => {
      this.a2 = stepOption(A2_OPTIONS, this.a2, 1);
      onAdjust();
    });
    container.querySelector('[data-act="f1-m"]')?.addEventListener('click', () => {
      this.f1 = Math.max(20, this.f1 - 20);
      onAdjust();
    });
    container.querySelector('[data-act="f1-p"]')?.addEventListener('click', () => {
      this.f1 = Math.min(300, this.f1 + 20);
      onAdjust();
    });

    this.onUiRefresh = () => {
      sync();
      onChange();
    };
  }

  test(): RigTestResult {
    const { psi, ma, f2 } = this.getMetrics();
    this.targetPressureAnim = 1.0;
    workshopAudio.play('hydraulic_hiss', 1.0, 0.85);

    if (this.f1 > this.config.maxEffortLbs) {
      this.targetLiftProgress = 0.25;
      return {
        passed: false,
        headline: 'Input Force Too High',
        detail: `Input force (${this.f1} lbs) exceeds the ${this.config.maxEffortLbs} lbs limit. Increase A2/A1 ratio instead!`,
      };
    }

    if (psi > this.config.maxSafePsi + 0.05) {
      this.targetLiftProgress = 0.35;
      this.overpressureTimer = 1.0;
      return {
        passed: false,
        headline: `Overpressure! (${psi.toFixed(1)} PSI > ${this.config.maxSafePsi} PSI)`,
        detail: 'Relief valve triggered! Enlarge A1 (and A2 proportionally) to lower PSI while keeping your lift force.',
      };
    }

    if (f2 < this.config.targetWeightLbs - 0.5) {
      this.targetLiftProgress = Math.min(0.45, (f2 / this.config.targetWeightLbs) * 0.5);
      return {
        passed: false,
        headline: 'Insufficient Lift Force',
        detail: `Output piston produces ${Math.round(f2)} lbs, short of the ${this.config.targetWeightLbs} lbs load.`,
      };
    }

    this.targetLiftProgress = 1.0;
    return {
      passed: true,
      headline: `Hydraulic Lift Certified! (${ma.toFixed(1)}:1 MA)`,
      detail: `${psi.toFixed(1)} PSI across A2 = ${this.a2} in² delivered ${Math.round(f2)} lbs of clean lift within safe pressure limits.`,
    };
  }

  reset(): void {
    this.a1 = this.config.initialA1;
    this.a2 = this.config.initialA2;
    this.f1 = this.config.initialF1;
    this.pressureAnim = 0;
    this.targetPressureAnim = 0;
    this.liftProgress = 0;
    this.targetLiftProgress = 0;
    this.overpressureTimer = 0;
    workshopAudio.play('reset_clank');
    this.redraw();
    this.onUiRefresh?.();
  }

  destroy(): void {
    this.container.destroy(true);
  }
}
