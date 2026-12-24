import type { BulkTierId, EconomicsSnapshot } from './types';

interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  kind: 'cup' | 'coin' | 'loss';
  label?: string;
}

export class KioskSceneRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 600;
  private height = 160;
  private dpr = 1;

  private images: Record<string, HTMLImageElement> = {};
  private particles: FloatingParticle[] = [];
  private celebrateTimer = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context for KioskScene');
    this.ctx = ctx;
    this.loadImages();
  }

  private loadImages(): void {
    const paths: Record<string, string> = {
      bg: 'assets/bg_cafe.png',
      kiosk: 'assets/sprites/kiosk.png',
      entrepreneur: 'assets/sprites/entrepreneur.png',
      cup: 'assets/sprites/smoothie_cup.png',
      crate: 'assets/sprites/fruit_crate.png',
    };
    for (const [key, src] of Object.entries(paths)) {
      const img = new Image();
      img.src = src;
      this.images[key] = img;
    }
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
  }

  triggerDayBurst(netProfit: number, cupsSold: number): void {
    this.celebrateTimer = 1.0;
    const cx = this.width * 0.42;
    const cy = this.height * 0.55;

    const cupCount = Math.min(6, Math.max(2, Math.round(cupsSold / 14)));
    for (let i = 0; i < cupCount; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 90,
        y: cy + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 35,
        vy: -42 - Math.random() * 28,
        life: 0,
        maxLife: 1.05 + Math.random() * 0.35,
        kind: 'cup',
      });
    }

    this.particles.push({
      x: cx + 24,
      y: cy - 12,
      vx: 0,
      vy: -36,
      life: 0,
      maxLife: 1.45,
      kind: netProfit >= 0 ? 'coin' : 'loss',
      label: netProfit >= 0 ? `+$${netProfit.toFixed(0)}` : `-$${Math.abs(netProfit).toFixed(0)}`,
    });
  }

  render(
    time: number,
    dt: number,
    econ: EconomicsSnapshot,
    bulkTier: BulkTierId,
    supplyHikeActive: boolean
  ): void {
    if (this.celebrateTimer > 0) {
      this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      }
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Background cover crop
    const bg = this.images.bg;
    if (bg && bg.complete && bg.naturalWidth > 0) {
      const scale = Math.max(this.width / bg.naturalWidth, this.height / bg.naturalHeight);
      const dw = bg.naturalWidth * scale;
      const dh = bg.naturalHeight * scale;
      const dx = (this.width - dw) * 0.5;
      const dy = this.height - dh * 0.88;
      ctx.drawImage(bg, dx, dy, dw, dh);

      // Soft warm vignette overlay for contrast
      const grad = ctx.createLinearGradient(0, 0, 0, this.height);
      grad.addColorStop(0, 'rgba(47, 32, 26, 0.14)');
      grad.addColorStop(1, 'rgba(47, 32, 26, 0.24)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    } else {
      ctx.fillStyle = '#F5E6D3';
      ctx.fillRect(0, 0, this.width, this.height);
    }

    const groundY = this.height - 8;

    // 2. Bulk Fruit Crates beside the kiosk (visual feedback for Bulk Tier!)
    const crate = this.images.crate;
    const crateCount = bulkTier === 'coop' ? 2 : bulkTier === 'crate' ? 1 : 0;
    if (crate && crate.complete && crate.naturalWidth > 0 && crateCount > 0) {
      const crateSize = Math.min(this.height * 0.42, 64);
      for (let i = 0; i < crateCount; i++) {
        ctx.drawImage(
          crate,
          this.width * 0.12 + i * (crateSize * 0.65),
          groundY - crateSize + 4,
          crateSize,
          crateSize
        );
      }
    }

    // 3. Smoothie Kiosk
    const kiosk = this.images.kiosk;
    const kioskSize = Math.min(this.height * 0.96, 152);
    const kioskX = this.width * 0.26;
    if (kiosk && kiosk.complete && kiosk.naturalWidth > 0) {
      const bounce = this.celebrateTimer > 0 ? Math.sin(this.celebrateTimer * Math.PI * 3) * 3 : 0;
      const kioskTopY = groundY - kioskSize + 6 - bounce;
      ctx.drawImage(kiosk, kioskX, kioskTopY, kioskSize, kioskSize);

      // Live price tag centered inside the kiosk's hanging chalkboard (y0=222, h=57 in 512px sprite)
      const boardX = kioskX + kioskSize * 0.5;
      const boardY = kioskTopY + kioskSize * 0.492;
      ctx.font = `bold ${Math.max(9, Math.round(kioskSize * 0.075))}px "SpaceMono", monospace`;
      ctx.fillStyle = '#FFFBF2';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`$${econ.price.toFixed(2)}`, boardX, boardY);
    }

    // 4. Young Social-Entrepreneur beside kiosk with gentle idle breathing
    const hero = this.images.entrepreneur;
    if (hero && hero.complete && hero.naturalWidth > 0) {
      const heroSize = Math.min(this.height * 0.78, 118);
      const bob = Math.sin(time * 2.8) * 2.0 + (this.celebrateTimer > 0 ? Math.abs(Math.sin(this.celebrateTimer * 12)) * 5 : 0);
      const heroX = kioskX + kioskSize * 0.74;
      ctx.drawImage(hero, heroX, groundY - heroSize + 4 - bob, heroSize, heroSize);
    }

    // 5. Foot-traffic Smoothie Cup Queue on the right (visualizes elastic demand!)
    const cup = this.images.cup;
    if (cup && cup.complete && cup.naturalWidth > 0) {
      const queueIcons = Math.min(7, Math.max(0, Math.round(econ.projectedDemand / 12)));
      const iconSize = Math.min(this.height * 0.34, 42);
      const startX = this.width * 0.64;
      const spacing = Math.min(34, (this.width * 0.32) / Math.max(1, queueIcons));
      for (let i = 0; i < queueIcons; i++) {
        const floatY = Math.sin(time * 3.2 + i * 0.7) * 3;
        ctx.drawImage(
          cup,
          startX + i * spacing,
          groundY - iconSize - 6 + floatY,
          iconSize,
          iconSize
        );
      }

      // Demand caption chip above cups
      const chipText = `${econ.projectedDemand} cups/day · ${econ.customerMood}`;
      ctx.font = 'bold 11px "VarelaRound", sans-serif';
      const tw = ctx.measureText(chipText).width;
      const chipX = Math.min(this.width - tw - 22, Math.max(startX - 4, this.width * 0.62));
      const chipY = 10;
      ctx.fillStyle = 'rgba(47, 32, 26, 0.84)';
      ctx.beginPath();
      ctx.roundRect(chipX, chipY, tw + 16, 22, 11);
      ctx.fill();
      ctx.fillStyle =
        econ.moodTone === 'hot'
          ? '#FFD875'
          : econ.moodTone === 'good'
            ? '#7CE2B2'
            : econ.moodTone === 'warn'
              ? '#FFB870'
              : '#FF948E';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(chipText, chipX + 8, chipY + 11.5);
    }

    // 6. Supply chain hike subtle warning strip in top-left of kiosk scene
    if (supplyHikeActive) {
      const pulse = 0.82 + 0.18 * Math.sin(time * 6);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#C42E28';
      ctx.beginPath();
      ctx.roundRect(10, 10, 152, 22, 11);
      ctx.fill();
      ctx.fillStyle = '#FFFBF2';
      ctx.font = 'bold 11px "VarelaRound", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('! Fruit Cost +$1.35/cup', 18, 21.5);
      ctx.restore();
    }

    // 7. Floating celebration particles
    for (const p of this.particles) {
      const alpha = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      if (p.kind === 'cup' && cup && cup.complete) {
        ctx.drawImage(cup, p.x - 14, p.y - 14, 28, 28);
      } else if (p.label) {
        ctx.font = 'bold 18px "LilitaOne", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#2F201A';
        ctx.lineWidth = 4;
        ctx.strokeText(p.label, p.x, p.y);
        ctx.fillStyle = p.kind === 'coin' ? '#7CE2B2' : '#FF8A80';
        ctx.fillText(p.label, p.x, p.y);
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
