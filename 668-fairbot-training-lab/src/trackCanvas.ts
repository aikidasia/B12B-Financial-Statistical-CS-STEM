import type { ScenarioConfig, TestStreetObject } from './types';

interface RainDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
}

export class TestTrackCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 560;
  private height = 220;
  private dpr = 1;

  private sprites: Record<'fairbot' | 'cone' | 'pedestrian' | 'puddle', HTMLImageElement | null> = {
    fairbot: null,
    cone: null,
    pedestrian: null,
    puddle: null,
  };

  private rainDrops: RainDrop[] = [];
  private time = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable for track canvas');
    this.ctx = ctx;

    this.loadSprites();
    this.initRain();
    this.resize();
  }

  private loadSprites(): void {
    const map: Record<keyof typeof this.sprites, string> = {
      fairbot: 'assets/sprites/fairbot.png',
      cone: 'assets/sprites/hazard_cone.png',
      pedestrian: 'assets/sprites/pedestrian.png',
      puddle: 'assets/sprites/puddle.png',
    };
    (Object.keys(map) as Array<keyof typeof this.sprites>).forEach((key) => {
      const img = new Image();
      img.src = map[key];
      img.onload = () => {
        this.sprites[key] = img;
      };
    });
  }

  private initRain(): void {
    this.rainDrops = [];
    for (let i = 0; i < 65; i++) {
      this.rainDrops.push({
        x: Math.random(),
        y: Math.random(),
        speed: 0.7 + Math.random() * 0.7,
        len: 10 + Math.random() * 12,
      });
    }
  }

  public resize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.floor(rect.width);
    this.height = Math.floor(rect.height);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public render(
    dt: number,
    robotX: number, // 0..1
    robotLaneY: number, // -1..1 steering offset
    objects: TestStreetObject[],
    scenario: ScenarioConfig,
    safetyStopActive: boolean,
    runActive: boolean
  ): void {
    this.time += dt;
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    const roadH = Math.max(28, h * 0.2);
    const sidewalkTop = 14;
    const sidewalkH = h - roadH - sidewalkTop;
    const rainStartX = w * 0.34;

    // 1. Top wall / lab border
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, w, h);

    // 2. Sidewalk base (Sunny left vs Wet/Rainy right)
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, sidewalkTop, rainStartX, sidewalkH);

    // Wet sidewalk in downpour zone
    const wetGrad = ctx.createLinearGradient(rainStartX - 24, 0, rainStartX + 36, 0);
    wetGrad.addColorStop(0, '#334155');
    wetGrad.addColorStop(1, scenario.nightTint ? '#0F172A' : '#1E293B');
    ctx.fillStyle = wetGrad;
    ctx.fillRect(rainStartX - 24, sidewalkTop, w - (rainStartX - 24), sidewalkH);

    // Sidewalk concrete slab lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    const slabW = Math.max(36, w / 12);
    for (let sx = 0; sx < w; sx += slabW) {
      ctx.beginPath();
      ctx.moveTo(sx, sidewalkTop);
      ctx.lineTo(sx, sidewalkTop + sidewalkH);
      ctx.stroke();
    }

    // Subtle sunlit warm glow on Sunny left zone
    const sunGrad = ctx.createLinearGradient(0, 0, rainStartX, 0);
    sunGrad.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
    sunGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, sidewalkTop, rainStartX, sidewalkH);

    // Curb strip
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, sidewalkTop + sidewalkH, w, 6);

    // Roadway below curb
    ctx.fillStyle = '#0B1120';
    ctx.fillRect(0, sidewalkTop + sidewalkH + 6, w, roadH - 6);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.setLineDash([14, 14]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, sidewalkTop + sidewalkH + roadH * 0.56);
    ctx.lineTo(w, sidewalkTop + sidewalkH + roadH * 0.56);
    ctx.stroke();
    ctx.setLineDash([]);

    // Weather zone labels
    ctx.font = '700 10px ChakraPetch, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.fillText('☀ SUNNY ZONE', 10, sidewalkTop + 13);

    ctx.fillStyle = 'rgba(34, 211, 238, 0.9)';
    ctx.fillText(`🌧 ${scenario.weatherLabel} ZONE`, rainStartX + 10, sidewalkTop + 13);

    // 3. Draw unseen test street objects
    const centerY = sidewalkTop + sidewalkH * 0.54;
    const spriteSize = Math.max(26, Math.min(38, sidewalkH * 0.30));

    for (const obj of objects) {
      const ox = obj.xPos * w;
      const oy = centerY + obj.laneOffset * (sidewalkH * 0.28);

      // Draw object sprite or clear-path marker
      if (obj.kind === 'puddle') {
        const img = this.sprites.puddle;
        if (img) {
          ctx.drawImage(img, ox - spriteSize * 0.65, oy - spriteSize * 0.5, spriteSize * 1.3, spriteSize);
        } else {
          ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
          ctx.beginPath();
          ctx.ellipse(ox, oy, 18, 11, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (obj.kind === 'cone') {
        const img = this.sprites.cone;
        if (img) {
          ctx.drawImage(img, ox - spriteSize * 0.45, oy - spriteSize * 0.45, spriteSize * 0.9, spriteSize * 0.9);
        } else {
          ctx.fillStyle = '#F43F5E';
          ctx.beginPath();
          ctx.arc(ox, oy, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (obj.kind === 'pedestrian') {
        const img = this.sprites.pedestrian;
        if (img) {
          ctx.drawImage(img, ox - spriteSize * 0.52, oy - spriteSize * 0.52, spriteSize * 1.04, spriteSize * 1.04);
        } else {
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(ox, oy, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Clear safe path chevron
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.38)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ox - 5, oy - 6);
        ctx.lineTo(ox + 4, oy);
        ctx.lineTo(ox - 5, oy + 6);
        ctx.stroke();
      }

      // Draw outcome pill above scanned objects
      if (obj.scanned && obj.outcome) {
        const color =
          obj.outcome === 'TP'
            ? '#10B981'
            : obj.outcome === 'TN'
              ? '#22D3EE'
              : obj.outcome === 'FP'
                ? '#F59E0B'
                : '#F43F5E';
        ctx.save();
        ctx.font = '700 10px ChakraPetch, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(ox - 16, oy - spriteSize * 0.62 - 12, 32, 14);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.strokeRect(ox - 16, oy - spriteSize * 0.62 - 12, 32, 14);
        ctx.fillStyle = color;
        ctx.fillText(obj.outcome, ox, oy - spriteSize * 0.62 - 2);
        ctx.restore();
      }
    }

    // 4. Draw FairBot with LIDAR scan cone
    const rx = (0.05 + robotX * 0.9) * w;
    const ry = centerY + robotLaneY * (sidewalkH * 0.25);
    const botSize = Math.max(36, Math.min(54, sidewalkH * 0.42));

    // LIDAR cone ahead of FairBot
    ctx.save();
    const coneLen = 64;
    const coneGrad = ctx.createLinearGradient(rx, ry, rx + coneLen, ry);
    if (safetyStopActive) {
      coneGrad.addColorStop(0, 'rgba(244, 63, 94, 0.42)');
      coneGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
    } else {
      coneGrad.addColorStop(0, 'rgba(34, 211, 238, 0.34)');
      coneGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    }
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(rx + botSize * 0.2, ry);
    ctx.lineTo(rx + coneLen, ry - 26);
    ctx.lineTo(rx + coneLen, ry + 26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // FairBot sprite
    const botImg = this.sprites.fairbot;
    if (botImg) {
      ctx.drawImage(botImg, rx - botSize * 0.5, ry - botSize * 0.5, botSize, botSize);
    } else {
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(rx - 18, ry - 12, 36, 24);
    }

    // Safety Stop flashing beacon rings
    if (safetyStopActive) {
      const pulse = (Math.sin(this.time * 12) + 1) * 0.5;
      ctx.save();
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.4 + pulse * 0.6})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rx, ry, botSize * 0.58 + pulse * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (runActive) {
      // Subtle active cyan LIDAR pulse
      const p = (this.time * 1.4) % 1;
      ctx.save();
      ctx.strokeStyle = `rgba(34, 211, 238, ${(1 - p) * 0.45})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rx, ry, botSize * 0.35 + p * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Animated Rain / Fog / Night Glare FX on the Rainy right section
    if (scenario.rainIntensity > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(rainStartX, 0, w - rainStartX, h);
      ctx.clip();

      ctx.strokeStyle = `rgba(186, 230, 253, ${0.22 + scenario.rainIntensity * 0.28})`;
      ctx.lineWidth = 1.2;
      for (const drop of this.rainDrops) {
        drop.x -= dt * drop.speed * 0.18;
        drop.y += dt * drop.speed * 0.95;
        if (drop.y > 1) {
          drop.y -= 1;
          drop.x = Math.random();
        }
        if (drop.x < 0) drop.x += 1;

        const dx = rainStartX + drop.x * (w - rainStartX);
        const dy = drop.y * h;
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx - 3, dy + drop.len);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (scenario.fogAlpha > 0) {
      const fogGrad = ctx.createLinearGradient(rainStartX, 0, w, 0);
      fogGrad.addColorStop(0, 'rgba(203, 213, 225, 0)');
      fogGrad.addColorStop(0.25, `rgba(203, 213, 225, ${scenario.fogAlpha})`);
      fogGrad.addColorStop(1, `rgba(203, 213, 225, ${scenario.fogAlpha * 1.1})`);
      ctx.fillStyle = fogGrad;
      ctx.fillRect(rainStartX, 0, w - rainStartX, h);
    }
  }
}
