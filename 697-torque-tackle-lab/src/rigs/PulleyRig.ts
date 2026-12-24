import Phaser from 'phaser';
import { workshopAudio } from '../systems/audio';
import type { ChallengeDef, PulleyConfig, RigTestResult, TelemetryData } from '../types';
import type { BaseRig } from './BaseRig';

export class PulleyRig implements BaseRig {
  readonly discipline = 'pulley' as const;
  isJammed = false;

  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private gfx: Phaser.GameObjects.Graphics;
  private config!: PulleyConfig;

  private strands = 2;
  private effortLbs = 100;

  private upperSheaves: Phaser.GameObjects.Image[] = [];
  private lowerSheaves: Phaser.GameObjects.Image[] = [];
  private weightSprite!: Phaser.GameObjects.Image;
  private weightText!: Phaser.GameObjects.Text;
  private targetLineText!: Phaser.GameObjects.Text;
  private haulText!: Phaser.GameObjects.Text;
  private strandBadges: Phaser.GameObjects.Container[] = [];

  private liftProgress = 0; // 0 = bench, 1 = target clearance
  private targetLiftProgress = 0;
  private testing = false;
  private strainTimer = 0;
  private ropePhase = 0;
  private wheelAngle = 0;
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
    this.config = challenge.pulley!;
    this.strands = this.config.initialStrands;
    this.effortLbs = this.config.initialEffortLbs;
    this.liftProgress = 0;
    this.targetLiftProgress = 0;
    this.testing = false;
    this.strainTimer = 0;
    this.width = width;
    this.height = height;

    this.weightSprite = this.scene.add
      .image(0, 0, 'weight_crate')
      .setOrigin(0.5, 0.5)
      .setInteractive({ useHandCursor: true });
    this.weightSprite.on('pointerdown', () => {
      this.setStrands(this.strands >= 6 ? 1 : this.strands + 1);
    });

    this.weightText = this.scene.add
      .text(0, 0, `${this.config.targetWeightLbs} LBS`, {
        fontFamily: 'Space Mono, monospace',
        fontSize: '15px',
        color: '#f2c975',
        stroke: '#0c131c',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5);

    this.targetLineText = this.scene.add
      .text(0, 0, 'TARGET LIFT LINE', {
        fontFamily: 'Space Mono, monospace',
        fontSize: '12px',
        color: '#34d399',
        backgroundColor: 'rgba(10, 24, 32, 0.8)',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0, 0.5);

    this.haulText = this.scene.add
      .text(0, 0, '', {
        fontFamily: 'Space Mono, monospace',
        fontSize: '13px',
        color: '#f2c975',
        backgroundColor: 'rgba(16, 25, 36, 0.88)',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5, 0.5);

    this.container.add([this.weightSprite, this.weightText, this.targetLineText, this.haulText]);
    this.rebuildSheaves();
    this.redraw();
  }

  private setStrands(next: number): void {
    const clamped = Math.max(1, Math.min(6, next));
    if (clamped === this.strands) return;
    this.strands = clamped;
    this.testing = false;
    this.targetLiftProgress = 0;
    this.strainTimer = 0;
    workshopAudio.play('ratchet_click', 0.95 + clamped * 0.04);
    this.rebuildSheaves();
    this.redraw();
    this.onUiRefresh?.();
  }

  private setEffort(next: number): void {
    const clamped = Math.max(20, Math.min(250, next));
    if (clamped === this.effortLbs) return;
    this.effortLbs = clamped;
    this.testing = false;
    this.targetLiftProgress = 0;
    this.strainTimer = 0;
    workshopAudio.play('ratchet_click', 1.1, 0.65);
    this.redraw();
    this.onUiRefresh?.();
  }

  private rebuildSheaves(): void {
    for (const s of this.upperSheaves) s.destroy();
    for (const s of this.lowerSheaves) s.destroy();
    for (const b of this.strandBadges) b.destroy();
    this.upperSheaves = [];
    this.lowerSheaves = [];
    this.strandBadges = [];

    const upperCount = Math.max(1, Math.ceil(this.strands / 2));
    const lowerCount = this.strands === 1 ? 0 : Math.floor(this.strands / 2);

    for (let i = 0; i < upperCount; i++) {
      const img = this.scene.add
        .image(0, 0, 'pulley_wheel')
        .setOrigin(0.5, 0.5)
        .setInteractive({ useHandCursor: true });
      img.on('pointerdown', () => this.setStrands(this.strands >= 6 ? 1 : this.strands + 1));
      this.upperSheaves.push(img);
      this.container.add(img);
    }

    for (let i = 0; i < lowerCount; i++) {
      const img = this.scene.add
        .image(0, 0, 'pulley_wheel')
        .setOrigin(0.5, 0.5)
        .setFlipY(true)
        .setInteractive({ useHandCursor: true });
      img.on('pointerdown', () => this.setStrands(this.strands >= 6 ? 1 : this.strands + 1));
      this.lowerSheaves.push(img);
      this.container.add(img);
    }

    for (let i = 0; i < this.strands; i++) {
      const badge = this.scene.add.container(0, 0);
      const circle = this.scene.add.circle(0, 0, 11, 0x162436, 0.95).setStrokeStyle(1.8, 0xf2c975);
      const label = this.scene.add
        .text(0, 0, `${i + 1}`, {
          fontFamily: 'Space Mono, monospace',
          fontSize: '12px',
          color: '#f2c975',
        })
        .setOrigin(0.5, 0.5);
      badge.add([circle, label]);
      this.strandBadges.push(badge);
      this.container.add(badge);
    }

    this.container.bringToTop(this.weightSprite);
    this.container.bringToTop(this.weightText);
    this.container.bringToTop(this.haulText);
    for (const b of this.strandBadges) this.container.bringToTop(b);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.redraw();
  }

  update(dt: number): void {
    const prev = this.liftProgress;
    const speed = this.testing ? 1.45 : 2.8;
    if (Math.abs(this.targetLiftProgress - this.liftProgress) > 0.002) {
      this.liftProgress += (this.targetLiftProgress - this.liftProgress) * Math.min(1, dt * speed * 3.2);
    } else {
      this.liftProgress = this.targetLiftProgress;
    }

    const deltaLift = this.liftProgress - prev;
    if (Math.abs(deltaLift) > 0.0001) {
      this.ropePhase += deltaLift * this.strands * 140;
      this.wheelAngle += deltaLift * this.strands * 5.2;
    }

    if (this.strainTimer > 0) {
      this.strainTimer = Math.max(0, this.strainTimer - dt);
    }

    this.redraw();
  }

  private redraw(): void {
    const g = this.gfx;
    g.clear();

    const w = this.width;
    const h = this.height;
    const cx = w * 0.44;
    const beamY = Math.max(118, h * 0.21);
    const benchY = h - Math.max(96, h * 0.16);
    const spanH = Math.max(160, benchY - beamY);
    const scale = Phaser.Math.Clamp(Math.min(w / 1180, h / 660), 0.56, 1.05);

    const maxLiftPx = spanH * 0.34;
    const targetLineY = benchY - maxLiftPx - 46 * scale;
    const shakeX = this.strainTimer > 0 ? Math.sin(this.strainTimer * 55) * 4 : 0;

    // Overhead steel I-beam girder
    const beamW = Math.min(w * 0.62, 540 * scale);
    g.fillStyle(0x283645, 0.96);
    g.fillRoundedRect(cx - beamW * 0.45, beamY - 16, beamW, 24, 4);
    g.lineStyle(2, 0x7b93ab, 0.7);
    g.strokeRoundedRect(cx - beamW * 0.45, beamY - 16, beamW, 24, 4);

    // Rivets on I-beam
    g.fillStyle(0xb9cad9, 0.7);
    for (let rx = cx - beamW * 0.4; rx <= cx + beamW * 0.5; rx += 36 * scale) {
      g.fillCircle(rx, beamY - 4, 2.5);
    }

    // Target lift line (dashed emerald)
    g.lineStyle(2, 0x34d399, 0.8);
    const lineL = cx - 150 * scale;
    const lineR = cx + 150 * scale;
    for (let x = lineL; x < lineR; x += 14) {
      g.beginPath();
      g.moveTo(x, targetLineY);
      g.lineTo(Math.min(x + 8, lineR), targetLineY);
      g.strokePath();
    }
    this.targetLineText.setPosition(lineL, targetLineY - 14);

    // Layout sheaves
    const sheaveScale = 0.24 * scale;
    const sheaveSpacing = 34 * scale;
    const upperY = beamY + 34 * scale;
    const weightBaseY = benchY - 42 * scale;
    const weightY = weightBaseY - this.liftProgress * maxLiftPx;
    const lowerY = weightY - 68 * scale;

    const uCount = this.upperSheaves.length;
    const lCount = this.lowerSheaves.length;

    const upperXs: number[] = [];
    for (let i = 0; i < uCount; i++) {
      const ux = cx + (i - (uCount - 1) / 2) * sheaveSpacing;
      upperXs.push(ux);
      this.upperSheaves[i].setPosition(ux, upperY).setScale(sheaveScale);
    }

    const lowerXs: number[] = [];
    for (let i = 0; i < lCount; i++) {
      const lx = cx + (i - (lCount - 1) / 2) * sheaveSpacing + shakeX;
      lowerXs.push(lx);
      this.lowerSheaves[i].setPosition(lx, lowerY).setScale(sheaveScale);
    }

    // Steel spreader bar if multiple lower sheaves
    if (lCount > 0) {
      const barW = Math.max(44 * scale, (lCount - 1) * sheaveSpacing + 38 * scale);
      g.fillStyle(0x475569, 1);
      g.fillRoundedRect(cx + shakeX - barW / 2, lowerY + 20 * scale, barW, 10 * scale, 3);
      g.lineStyle(2, 0xd4a24c, 0.9);
      g.lineBetween(cx + shakeX, lowerY + 30 * scale, cx + shakeX, weightY - 26 * scale);
    }

    // Draw supporting rope strands (braided warm hemp)
    const strandSpanW = Math.max(24 * scale, (this.strands - 1) * 20 * scale);
    const strandStartX = cx - strandSpanW / 2;
    const strandTopY = upperY + 12 * scale;
    const strandBotY = lCount > 0 ? lowerY - 10 * scale : weightY - 30 * scale;

    for (let i = 0; i < this.strands; i++) {
      const sx = this.strands === 1 ? cx : strandStartX + (i / (this.strands - 1)) * strandSpanW;
      // Outer rope shadow
      g.lineStyle(6, 0x3b2a14, 0.95);
      g.lineBetween(sx, strandTopY, sx + shakeX * 0.6, strandBotY);
      // Warm braided rope core
      g.lineStyle(3.2, 0xe8c47a, 1);
      g.lineBetween(sx, strandTopY, sx + shakeX * 0.6, strandBotY);

      // Animated strand tension/motion beads
      const midY = (strandTopY + strandBotY) * 0.5;
      const beadOffset = ((this.ropePhase + i * 22) % 36 + 36) % 36;
      g.fillStyle(0xfff1c9, 0.85);
      for (let by = strandTopY + beadOffset; by < strandBotY - 6; by += 36) {
        g.fillCircle(sx + shakeX * 0.3, by, 2.2);
      }

      // Position numbered supporting-strand badge
      const badgeY = midY + ((i % 2 === 0 ? -1 : 1) * 14 * scale);
      this.strandBadges[i]?.setPosition(sx + shakeX * 0.3, badgeY);
    }

    // Hauling (effort) strand going off to the right
    const haulTopX = upperXs[upperXs.length - 1] + 18 * scale;
    const haulX = cx + Math.max(125 * scale, strandSpanW * 0.65 + 78 * scale);
    const haulBotY = Math.min(benchY - 34 * scale, upperY + 130 * scale + this.liftProgress * 55 * scale);

    g.lineStyle(6, 0x3b2a14, 0.95);
    g.lineBetween(haulTopX, upperY, haulX, upperY + 14 * scale);
    g.lineBetween(haulX, upperY + 14 * scale, haulX, haulBotY);
    g.lineStyle(3.2, 0x38bdf8, 0.95);
    g.lineBetween(haulTopX, upperY, haulX, upperY + 14 * scale);
    g.lineBetween(haulX, upperY + 14 * scale, haulX, haulBotY);

    // Pull handle & downward force arrow
    g.fillStyle(0xd4a24c, 1);
    g.fillRoundedRect(haulX - 18 * scale, haulBotY, 36 * scale, 10 * scale, 4);
    g.lineStyle(2.5, 0x38bdf8, 1);
    g.lineBetween(haulX, haulBotY + 14 * scale, haulX, haulBotY + 38 * scale);
    g.fillStyle(0x38bdf8, 1);
    g.fillTriangle(
      haulX, haulBotY + 46 * scale,
      haulX - 8 * scale, haulBotY + 34 * scale,
      haulX + 8 * scale, haulBotY + 34 * scale
    );

    this.haulText.setPosition(haulX, haulBotY - 18 * scale);
    this.haulText.setText(`PULL: ${this.effortLbs} LBS`);

    // Weight sprite & stencil label
    const weightScale = 0.42 * scale;
    this.weightSprite.setPosition(cx + shakeX, weightY).setScale(weightScale);
    this.weightText.setPosition(cx + shakeX, weightY + 10 * scale);
  }

  getTelemetry(): TelemetryData {
    const ma = this.strands;
    const outputForce = this.effortLbs * ma;
    const effortOk = this.effortLbs <= this.config.maxEffortLbs;
    const liftOk = outputForce >= this.config.targetWeightLbs;

    return {
      label1: 'Supporting Strands (MA)',
      val1: `${ma} : 1`,
      tone1: ma >= this.config.targetWeightLbs / this.config.maxEffortLbs ? 'good' : 'normal',
      label2: 'Lift Output Force',
      val2: `${outputForce} / ${this.config.targetWeightLbs} lbs`,
      tone2: liftOk ? 'good' : 'warn',
      label3: 'Pull Force Budget',
      val3: `${this.effortLbs} / ${this.config.maxEffortLbs} lbs`,
      tone3: effortOk ? 'good' : 'warn',
      formula: `MA = ${ma} Strands | ${this.effortLbs} x ${ma} = ${outputForce} lbs`,
    };
  }

  buildControls(container: HTMLElement, onChange: () => void): void {
    this.onUiRefresh = onChange;
    container.innerHTML = '';

    // Supporting strands control
    const strandGroup = document.createElement('div');
    strandGroup.className = 'ctrl-group';
    strandGroup.innerHTML = `
      <span class="ctrl-label">Rope Strands</span>
      <button class="btn-steel step-btn" data-act="s-minus" type="button">-</button>
      <span class="ctrl-readout" data-val="strands">${this.strands}</span>
      <button class="btn-steel step-btn" data-act="s-plus" type="button">+</button>
    `;

    // Effort force control
    const effortGroup = document.createElement('div');
    effortGroup.className = 'ctrl-group';
    effortGroup.innerHTML = `
      <span class="ctrl-label">Pull Force</span>
      <button class="btn-steel step-btn" data-act="e-minus" type="button">-</button>
      <span class="ctrl-readout" data-val="effort">${this.effortLbs} lb</span>
      <button class="btn-steel step-btn" data-act="e-plus" type="button">+</button>
    `;

    container.appendChild(strandGroup);
    container.appendChild(effortGroup);

    const syncLabels = () => {
      const sEl = container.querySelector('[data-val="strands"]');
      const eEl = container.querySelector('[data-val="effort"]');
      if (sEl) sEl.textContent = `${this.strands}`;
      if (eEl) eEl.textContent = `${this.effortLbs} lb`;
    };

    container.querySelector('[data-act="s-minus"]')?.addEventListener('click', () => {
      this.setStrands(this.strands - 1);
      syncLabels();
    });
    container.querySelector('[data-act="s-plus"]')?.addEventListener('click', () => {
      this.setStrands(this.strands + 1);
      syncLabels();
    });
    container.querySelector('[data-act="e-minus"]')?.addEventListener('click', () => {
      this.setEffort(this.effortLbs - 10);
      syncLabels();
    });
    container.querySelector('[data-act="e-plus"]')?.addEventListener('click', () => {
      this.setEffort(this.effortLbs + 10);
      syncLabels();
    });

    this.onUiRefresh = () => {
      syncLabels();
      onChange();
    };
  }

  test(): RigTestResult {
    this.testing = true;
    const outputForce = this.effortLbs * this.strands;
    const effortOk = this.effortLbs <= this.config.maxEffortLbs;
    const liftOk = outputForce >= this.config.targetWeightLbs;

    if (!effortOk) {
      this.targetLiftProgress = 0.25;
      this.strainTimer = 0.55;
      workshopAudio.play('rope_creak', 1.15);
      return {
        passed: false,
        headline: 'Effort Limit Exceeded',
        detail: `Pull force (${this.effortLbs} lbs) exceeds the ${this.config.maxEffortLbs} lbs mechanic limit. Add more supporting rope strands!`,
      };
    }

    if (!liftOk) {
      this.targetLiftProgress = Math.min(0.45, (outputForce / this.config.targetWeightLbs) * 0.5);
      this.strainTimer = 0.65;
      workshopAudio.play('rope_creak', 0.9);
      return {
        passed: false,
        headline: 'Load Too Heavy!',
        detail: `${this.strands} supporting strand(s) with ${this.effortLbs} lbs pull only lifts ${outputForce} lbs. Target is ${this.config.targetWeightLbs} lbs.`,
      };
    }

    this.targetLiftProgress = 1.0;
    workshopAudio.play('rope_creak', 1.05, 0.7);
    return {
      passed: true,
      headline: `Hoist Verified! (${this.strands}:1 MA)`,
      detail: `${this.strands} supporting rope strands multiplied ${this.effortLbs} lbs of pull into ${outputForce} lbs of lift force.`,
    };
  }

  reset(): void {
    this.strands = this.config.initialStrands;
    this.effortLbs = this.config.initialEffortLbs;
    this.testing = false;
    this.liftProgress = 0;
    this.targetLiftProgress = 0;
    this.strainTimer = 0;
    workshopAudio.play('reset_clank');
    this.rebuildSheaves();
    this.redraw();
    this.onUiRefresh?.();
  }

  destroy(): void {
    this.container.destroy(true);
  }
}
