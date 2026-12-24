import { formatMoney, getActiveOutcomes } from './cases';
import type { AuditCaseDef, CaseAuditState } from './types';

interface FloatingTicket {
  label: string;
  delta: number;
  color: string;
  age: number;
}

/**
 * Renders the top-down animated carnival contraption for each audit case:
 * - Case 1: Rigged Prize Spinner wheel with probability-scaled sectors & Trial-500 hidden weight
 * - Case 2: Golden Raffle Ticket spinning brass drum & drawn ticket popup
 * - Case 3: Extended Warranty policy scanner & actuarial claim stamp feed
 */
export class SimVisualRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 300;
  private height = 220;

  private wheelAngle = 0;
  private wheelVel = 0;
  private flapperKick = 0;
  private drumAngle = 0;
  private scanPhase = 0;
  private weightPulse = 0;
  private recentTickets: FloatingTicket[] = [];
  private lastTrialsSeen = -1;
  private lastCaseId = '';

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D context for sim visual');
    this.ctx = ctx;
    this.resize();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width || 300));
    const h = Math.max(160, Math.floor(rect.height || 220));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public onTrialDrawn(
    def: AuditCaseDef,
    audit: CaseAuditState,
    simSpeed: number
  ): void {
    const outcomes = getActiveOutcomes(def, audit.phase);
    const out = outcomes.find((o) => o.id === audit.lastOutcomeId) ?? outcomes[0];

    if (def.id === 'spinner') {
      // Point wheel roughly toward the drawn sector at slow speed, or spin fast at high speed
      if (simSpeed <= 1) {
        let cum = 0;
        let targetMid = 0;
        for (const o of outcomes) {
          if (o.id === out.id) {
            targetMid = cum + o.probability * 0.5;
            break;
          }
          cum += o.probability;
        }
        // Top pointer is at -PI/2, so align targetMid to top
        const targetAngle = -Math.PI / 2 - targetMid * Math.PI * 2;
        this.wheelAngle = targetAngle + (Math.random() - 0.5) * 0.08;
        this.wheelVel = 6.5;
      } else {
        this.wheelVel = Math.min(28, 10 + Math.log10(simSpeed) * 9);
      }
      this.flapperKick = 1.0;
    } else {
      this.recentTickets.unshift({
        label: out.shortLabel,
        delta: out.netPayoff,
        color: out.color,
        age: 0,
      });
      if (this.recentTickets.length > 4) {
        this.recentTickets.pop();
      }
    }
  }

  public update(dt: number, simRunning: boolean, simSpeed: number, audit: CaseAuditState): void {
    if (this.lastCaseId !== audit.caseId || audit.trialsRun < this.lastTrialsSeen) {
      this.recentTickets = [];
      this.wheelVel = 0;
      this.lastCaseId = audit.caseId;
    }
    this.lastTrialsSeen = audit.trialsRun;

    if (simRunning) {
      const speedBoost = 1 + Math.log10(Math.max(1, simSpeed)) * 1.4;
      this.wheelAngle += (this.wheelVel > 1 ? this.wheelVel : 5.5 * speedBoost) * dt;
      this.drumAngle += 3.8 * speedBoost * dt;
      this.scanPhase += 2.6 * speedBoost * dt;
    } else {
      // Gentle idle drift so stage feels alive
      this.wheelVel *= Math.pow(0.85, dt * 60);
      this.wheelAngle += (0.18 + this.wheelVel) * dt;
      this.drumAngle += 0.35 * dt;
      this.scanPhase += 0.45 * dt;
    }

    this.flapperKick = Math.max(0, this.flapperKick - dt * 6.5);
    this.weightPulse += dt * 4.5;

    for (let i = this.recentTickets.length - 1; i >= 0; i--) {
      this.recentTickets[i].age += dt;
      if (this.recentTickets[i].age > 2.2 && this.recentTickets.length > 1) {
        this.recentTickets.splice(i, 1);
      }
    }
  }

  public render(def: AuditCaseDef, audit: CaseAuditState): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.clearRect(0, 0, w, h);

    // Subtle dark carnival-blueprint radial backdrop
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
    grad.addColorStop(0, '#222c4f');
    grad.addColorStop(1, '#12182d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle actuarial grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 20; x < w; x += 24) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 20; y < h; y += 24) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    if (def.id === 'spinner') {
      this.renderSpinnerWheel(def, audit);
    } else if (def.id === 'raffle') {
      this.renderRaffleDrum(def, audit);
    } else {
      this.renderWarrantyScanner(def, audit);
    }

    // Last outcome pill at bottom
    if (audit.lastOutcomeId) {
      const outcomes = getActiveOutcomes(def, audit.phase);
      const last = outcomes.find((o) => o.id === audit.lastOutcomeId);
      if (last) {
        const pillText = `LAST: ${last.shortLabel} (${formatMoney(last.netPayoff)})`;
        ctx.font = '700 11px "SpaceMono", monospace';
        const tw = ctx.measureText(pillText).width + 20;
        const px = (w - tw) / 2;
        const py = h - 26;

        ctx.fillStyle = 'rgba(14, 19, 36, 0.9)';
        ctx.strokeStyle = last.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(px, py, tw, 20, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fdf7ea';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pillText, w / 2, py + 10.5);
      }
    }
  }

  private renderSpinnerWheel(def: AuditCaseDef, audit: CaseAuditState): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const cx = w * 0.5;
    const cy = h * 0.48;
    const radius = Math.min(w * 0.36, h * 0.39, 86);
    const outcomes = getActiveOutcomes(def, audit.phase);

    // Outer marquee glow ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 9, 0, Math.PI * 2);
    ctx.fillStyle = '#1b223d';
    ctx.strokeStyle = audit.weightShifted ? '#e63946' : '#ffb703';
    ctx.lineWidth = 4;
    ctx.fill();
    ctx.stroke();

    // Draw proportional sectors
    let startAngle = this.wheelAngle;
    let bustMidAngle = 0;
    for (const o of outcomes) {
      const sweep = o.probability * Math.PI * 2;
      const endAngle = startAngle + sweep;
      const mid = startAngle + sweep / 2;
      if (o.id === 'bust') bustMidAngle = mid;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = o.color;
      ctx.fill();
      ctx.strokeStyle = '#14192b';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Sector probability label
      if (sweep > 0.22) {
        const lx = cx + Math.cos(mid) * (radius * 0.62);
        const ly = cy + Math.sin(mid) * (radius * 0.62);
        ctx.fillStyle = '#14192b';
        ctx.font = '700 10px "SpaceMono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${Math.round(o.probability * 100)}%`, lx, ly);
      }

      startAngle = endAngle;
    }

    // Brass rim pegs
    const pegs = 12;
    for (let i = 0; i < pegs; i++) {
      const a = this.wheelAngle + (i / pegs) * Math.PI * 2;
      const px = cx + Math.cos(a) * (radius + 1);
      const py = cy + Math.sin(a) * (radius + 1);
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#fdf7ea';
      ctx.strokeStyle = '#14192b';
      ctx.lineWidth = 1;
      ctx.fill();
      ctx.stroke();
    }

    // Hidden weight clamped onto BUST sector when shifted!
    if (audit.weightShifted) {
      const wx = cx + Math.cos(bustMidAngle) * (radius * 0.78);
      const wy = cy + Math.sin(bustMidAngle) * (radius * 0.78);
      const pulse = 1 + Math.sin(this.weightPulse) * 0.14;

      ctx.save();
      ctx.translate(wx, wy);
      ctx.scale(pulse, pulse);

      // Pulsing warning halo
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(230, 57, 70, 0.35)';
      ctx.fill();

      // Iron weight block
      ctx.fillStyle = '#14192b';
      ctx.strokeStyle = '#ffb703';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 28, 20, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffb703';
      ctx.font = '700 8px "SpaceMono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LEAD', 0, 0.5);
      ctx.restore();
    }

    // Center gold hub
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb703';
    ctx.strokeStyle = '#14192b';
    ctx.lineWidth = 2.5;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fdf7ea';
    ctx.fill();

    // Top pointer flapper
    ctx.save();
    ctx.translate(cx, cy - radius - 11);
    ctx.rotate(-this.flapperKick * 0.35);
    ctx.beginPath();
    ctx.moveTo(-9, -6);
    ctx.lineTo(9, -6);
    ctx.lineTo(0, 15);
    ctx.closePath();
    ctx.fillStyle = '#e63946';
    ctx.strokeStyle = '#fdf7ea';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Phase tag top-left
    ctx.fillStyle = audit.weightShifted ? '#e63946' : '#06d6a0';
    ctx.font = '700 10px "SpaceMono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(audit.weightShifted ? 'RIGGED PHASE 2' : 'ADVERTISED PHASE 1', 10, 8);

    ctx.restore();
  }

  private renderRaffleDrum(def: AuditCaseDef, _audit: CaseAuditState): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const cx = w * 0.36;
    const cy = h * 0.46;
    const r = Math.min(w * 0.24, h * 0.34, 62);

    ctx.save();
    // Brass stand
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.8, cy + r + 14);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + r * 0.8, cy + r + 14);
    ctx.stroke();

    // Rotating octagonal drum
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.drumAngle);

    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 183, 3, 0.16)';
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();

    // Tumbling golden tickets inside
    for (let i = 0; i < 7; i++) {
      const a = i * 1.1 + this.drumAngle * 0.7;
      const dist = r * (0.28 + (i % 3) * 0.18);
      ctx.save();
      ctx.translate(Math.cos(a) * dist, Math.sin(a) * dist);
      ctx.rotate(a * 1.4);
      ctx.fillStyle = i % 3 === 0 ? '#ffb703' : i % 3 === 1 ? '#fdf7ea' : '#e63946';
      ctx.fillRect(-10, -5, 20, 10);
      ctx.strokeStyle = '#14192b';
      ctx.lineWidth = 1;
      ctx.strokeRect(-10, -5, 20, 10);
      ctx.restore();
    }
    ctx.restore();

    // Drawn ticket feed on the right
    const feedX = w * 0.62;
    ctx.fillStyle = '#ffb703';
    ctx.font = '700 10px "SpaceMono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('DRAWN TICKETS', feedX, 14);

    const items = this.recentTickets.length > 0
      ? this.recentTickets
      : [{ label: 'READY TO DRAW', delta: 0, color: '#4cc9f0', age: 0 }];

    items.slice(0, 3).forEach((t, idx) => {
      const y = 34 + idx * 42;
      const alpha = Math.max(0.35, 1 - idx * 0.25);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fdf7ea';
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(feedX, y, Math.max(96, w - feedX - 12), 34, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#14192b';
      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.label, feedX + 8, y + 12);

      ctx.fillStyle = t.delta >= 0 ? '#059669' : '#e63946';
      ctx.fillText(
        t.label === 'READY TO DRAW' ? `$${def.ticketCost} TICKET` : formatMoney(t.delta),
        feedX + 8,
        y + 24
      );
      ctx.restore();
    });

    ctx.restore();
  }

  private renderWarrantyScanner(_def: AuditCaseDef, audit: CaseAuditState): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();
    ctx.fillStyle = '#4cc9f0';
    ctx.font = '700 10px "SpaceMono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('ACTUARIAL CLAIM SCANNER', 12, 10);

    // Policy card centered
    const cardW = Math.min(220, w - 36);
    const cardH = 96;
    const cx = (w - cardW) / 2;
    const cy = (h - cardH) / 2 - 4;

    ctx.fillStyle = '#fdf7ea';
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 10);
    ctx.fill();
    ctx.stroke();

    // Header stripe
    ctx.fillStyle = '#14192b';
    ctx.beginPath();
    ctx.roundRect(cx + 3, cy + 3, cardW - 6, 22, [7, 7, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#ffb703';
    ctx.font = '700 10px "SpaceMono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`POLICY #${String(audit.trialsRun).padStart(4, '0')}`, w / 2, cy + 14);

    const latest = this.recentTickets[0];
    if (latest) {
      ctx.fillStyle = latest.color;
      ctx.font = '700 14px "SpaceMono", monospace';
      ctx.fillText(latest.label, w / 2, cy + 52);

      ctx.fillStyle = '#14192b';
      ctx.font = '700 11px "SpaceMono", monospace';
      ctx.fillText(`Buyer Net: ${formatMoney(latest.delta)}`, w / 2, cy + 75);
    } else {
      ctx.fillStyle = '#14192b';
      ctx.font = '700 12px "SpaceMono", monospace';
      ctx.fillText('PREMIUM: $60.00', w / 2, cy + 52);
      ctx.fillStyle = '#475569';
      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.fillText('AWAITING 1,000 POLICIES', w / 2, cy + 74);
    }

    // Scanning laser line
    const scanY = cy + 26 + ((Math.sin(this.scanPhase) + 1) * 0.5) * (cardH - 32);
    ctx.strokeStyle = 'rgba(6, 214, 160, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 8, scanY);
    ctx.lineTo(cx + cardW - 8, scanY);
    ctx.stroke();

    ctx.restore();
  }
}
