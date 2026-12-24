import type { LandingResult, MissionDef, TelemetrySnapshot } from './types';

export interface UICallbacks {
  onStart: () => void;
  onEngage: () => void;
  onRetry: () => void;
  onDebriefPrimary: () => void;
  onDebriefSecondary: () => void;
  onToggleMute: () => boolean;
}

function fmtSigned(n: number): string {
  const r = Math.round(n);
  return r >= 0 ? `+${r}` : `${r}`;
}

export class RadarUI {
  private readonly uiLayer = document.getElementById('ui-layer')!;
  private readonly titleOverlay = document.getElementById('title-overlay')!;
  private readonly debriefOverlay = document.getElementById('debrief-overlay')!;
  private readonly shearBanner = document.getElementById('shear-banner')!;
  private readonly shearDetail = document.getElementById('shear-detail')!;

  private readonly btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private readonly btnEngage = document.getElementById('btn-engage') as HTMLButtonElement;
  private readonly btnRetryHud = document.getElementById('btn-retry-hud') as HTMLButtonElement;
  private readonly btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private readonly btnDebriefPrimary = document.getElementById('btn-debrief-primary') as HTMLButtonElement;
  private readonly btnDebriefSecondary = document.getElementById('btn-debrief-secondary') as HTMLButtonElement;

  private readonly hudSector = document.getElementById('hud-sector')!;
  private readonly hudMissionName = document.getElementById('hud-mission-name')!;
  private readonly hudMissionSub = document.getElementById('hud-mission-sub')!;
  private readonly hudScore = document.getElementById('hud-score')!;
  private readonly hudHulls = document.getElementById('hud-hulls')!;
  private readonly hudFuelFill = document.getElementById('hud-fuel-fill')!;
  private readonly hudHint = document.getElementById('hud-hint')!;
  private readonly hudControls = document.getElementById('hud-controls')!;

  private readonly teleCraftTag = document.getElementById('tele-craft-tag')!;
  private readonly teleVh = document.getElementById('tele-vh')!;
  private readonly teleVwLabel = document.getElementById('tele-vw-label')!;
  private readonly teleVw = document.getElementById('tele-vw')!;
  private readonly teleVr = document.getElementById('tele-vr')!;
  private readonly teleVrFormula = document.getElementById('tele-vr-formula')!;
  private readonly teleVrComp = document.getElementById('tele-vr-comp')!;
  private readonly teleDot = document.getElementById('tele-dot')!;
  private readonly teleDotFill = document.getElementById('tele-dot-fill')!;

  private readonly titleBest = document.getElementById('title-best')!;
  private readonly debriefKicker = document.getElementById('debrief-kicker')!;
  private readonly debriefTitle = document.getElementById('debrief-title')!;
  private readonly debriefDesc = document.getElementById('debrief-desc')!;
  private readonly debriefGrid = document.getElementById('debrief-grid')!;

  private readonly isTouchDevice: boolean;

  constructor(private readonly cb: UICallbacks) {
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);

    this.hudControls.textContent = this.isTouchDevice
      ? 'DRAG RADAR TO AIM Vh · TAP ENGAGE · DRAG MID-FLIGHT TO RECALCULATE'
      : 'DRAG RADAR TO AIM · ARROWS/WASD FINE-TUNE · SPACE ENGAGE · R RETRY';

    this.btnStart.addEventListener('click', () => {
      if (!this.btnStart.disabled) this.cb.onStart();
    });
    this.btnEngage.addEventListener('click', () => this.cb.onEngage());
    this.btnRetryHud.addEventListener('click', () => this.cb.onRetry());
    this.btnDebriefPrimary.addEventListener('click', () => this.cb.onDebriefPrimary());
    this.btnDebriefSecondary.addEventListener('click', () => this.cb.onDebriefSecondary());
    this.btnMute.addEventListener('click', () => {
      const muted = this.cb.onToggleMute();
      this.setMutedLabel(muted);
    });
  }

  markSceneReady(bestScore: number): void {
    this.btnStart.disabled = false;
    this.btnStart.textContent = 'LAUNCH SORTIE';
    this.updateBestScore(bestScore);
  }

  updateBestScore(bestScore: number): void {
    this.titleBest.textContent = bestScore > 0 ? `BEST CAREER SCORE: ${bestScore.toLocaleString()}` : '';
  }

  setMutedLabel(muted: boolean): void {
    this.btnMute.textContent = muted ? 'SFX OFF' : 'SFX ON';
  }

  showTitle(): void {
    this.uiLayer.classList.add('hidden');
    this.debriefOverlay.classList.add('hidden');
    this.shearBanner.classList.add('hidden');
    this.titleOverlay.classList.remove('hidden');
  }

  showPlaying(): void {
    this.titleOverlay.classList.add('hidden');
    this.debriefOverlay.classList.add('hidden');
    this.uiLayer.classList.remove('hidden');
  }

  setMission(mission: MissionDef, score: number, lives: number, maxLives: number): void {
    this.hudSector.textContent = mission.code;
    this.hudMissionName.textContent = mission.name;
    this.hudMissionSub.textContent = mission.subtitle;
    this.hudHint.textContent = mission.hint;
    this.teleCraftTag.textContent = mission.craft === 'ferry' ? 'RIVER FERRY' : 'BUSH PLANE';
    this.teleVwLabel.textContent = mission.craft === 'ferry' ? 'Vw CURRENT' : 'Vw WIND';
    this.updateStats(score, lives, maxLives);
  }

  updateStats(score: number, lives: number, maxLives: number): void {
    this.hudScore.textContent = score.toLocaleString();
    let dots = '';
    for (let i = 0; i < maxLives; i++) {
      dots += `<span class="hull-dot${i >= lives ? ' lost' : ''}"></span>`;
    }
    this.hudHulls.innerHTML = dots;
  }

  setFlightMode(isFlying: boolean): void {
    if (isFlying) {
      this.btnEngage.textContent = 'IN FLIGHT';
      this.btnEngage.classList.add('flying-mode');
    } else {
      this.btnEngage.textContent = 'ENGAGE';
      this.btnEngage.classList.remove('flying-mode');
    }
  }

  updateTelemetry(t: TelemetrySnapshot): void {
    this.teleVh.textContent = `(${fmtSigned(t.vx)}, ${fmtSigned(t.vy)}) kt`;
    this.teleVw.textContent = `(${fmtSigned(t.wx)}, ${fmtSigned(t.wy)}) kt`;

    if (t.shearWarning) {
      this.teleVw.classList.remove('c-amber');
      this.teleVw.classList.add('c-red');
      this.teleVwLabel.classList.remove('c-amber');
      this.teleVwLabel.classList.add('c-red');
      this.shearBanner.classList.remove('hidden');
      this.shearDetail.textContent = `${t.shearCallout} (${t.shearCountdown.toFixed(1)}s)`;
    } else {
      this.teleVw.classList.add('c-amber');
      this.teleVw.classList.remove('c-red');
      this.teleVwLabel.classList.add('c-amber');
      this.teleVwLabel.classList.remove('c-red');
      this.shearBanner.classList.add('hidden');
    }

    const rx = Math.round(t.rx);
    const ry = Math.round(t.ry);
    const spd = Math.round(t.resultantSpeed);
    const brg = Math.round(t.bearingDeg);
    this.teleVr.textContent = `${spd} kt · ${brg}°`;
    this.teleVrFormula.textContent = `|V|=√(${rx}²+${ry}²)`;
    this.teleVrComp.textContent = `(${fmtSigned(rx)}, ${fmtSigned(ry)})`;

    const dotInt = Math.round(t.dotProduct);
    this.teleDot.textContent = `${dotInt >= 0 ? '+' : ''}${dotInt} · ${t.windRelation}`;
    if (t.windRelation === 'TAILWIND') {
      this.teleDot.style.color = 'var(--emerald)';
    } else if (t.windRelation === 'HEADWIND') {
      this.teleDot.style.color = 'var(--red)';
    } else {
      this.teleDot.style.color = 'var(--amber)';
    }

    // Bipolar bar centered at 50%
    const pct = Math.min(50, Math.abs(t.alignment) * 50);
    if (t.alignment >= 0) {
      this.teleDotFill.style.left = '50%';
      this.teleDotFill.style.width = `${pct.toFixed(1)}%`;
      this.teleDotFill.style.backgroundColor = 'var(--emerald)';
    } else {
      this.teleDotFill.style.left = `${(50 - pct).toFixed(1)}%`;
      this.teleDotFill.style.width = `${pct.toFixed(1)}%`;
      this.teleDotFill.style.backgroundColor = 'var(--red)';
    }

    this.hudFuelFill.style.width = `${Math.max(0, Math.min(100, t.fuelRatio * 100)).toFixed(1)}%`;
  }

  showLandingDebrief(result: LandingResult, hasNextMission: boolean, totalScore: number): void {
    this.shearBanner.classList.add('hidden');
    this.debriefOverlay.classList.remove('hidden');

    if (result.success) {
      this.debriefKicker.textContent = hasNextMission ? 'TOUCHDOWN CONFIRMED' : 'ALL SECTORS CLEARED';
      this.debriefTitle.textContent = result.grade;
      this.debriefTitle.style.color = 'var(--emerald)';
      this.debriefDesc.textContent = result.reason;
      this.debriefGrid.innerHTML = `
        <span>Centerline Precision (${result.precisionPct}%)</span><span class="val c-emerald">+${result.centerBonus}</span>
        <span>Tailwind Dot-Product Bonus</span><span class="val c-cyan">+${result.tailwindBonus}</span>
        <span>Fuel Efficiency Reserve</span><span class="val c-amber">+${result.fuelBonus}</span>
        <span class="debrief-total">MISSION TOTAL</span><span class="val debrief-total">+${result.totalMissionScore}</span>
        <span style="color: var(--text-muted)">CAREER SCORE</span><span class="val">${totalScore.toLocaleString()}</span>
      `;
      this.btnDebriefPrimary.textContent = hasNextMission ? 'NEXT SECTOR' : 'NEW CAMPAIGN';
      this.btnDebriefSecondary.textContent = 'REPLAY SECTOR';
      this.btnDebriefSecondary.classList.remove('hidden');
    } else {
      this.debriefKicker.textContent = 'VECTOR LOST';
      this.debriefTitle.textContent = result.grade;
      this.debriefTitle.style.color = 'var(--red)';
      this.debriefDesc.textContent = result.reason;
      this.debriefGrid.innerHTML = `
        <span>Career Score</span><span class="val">${totalScore.toLocaleString()}</span>
      `;
      this.btnDebriefPrimary.textContent = 'RETRY SECTOR';
      this.btnDebriefSecondary.classList.add('hidden');
    }
  }

  showGameOver(totalScore: number, bestScore: number, reason: string): void {
    this.shearBanner.classList.add('hidden');
    this.debriefOverlay.classList.remove('hidden');
    this.debriefKicker.textContent = 'FLEET SIGNAL LOST';
    this.debriefTitle.textContent = 'SORTIE FAILED';
    this.debriefTitle.style.color = 'var(--red)';
    this.debriefDesc.textContent = reason;
    this.debriefGrid.innerHTML = `
      <span>Final Score</span><span class="val c-cyan">${totalScore.toLocaleString()}</span>
      <span>Best Career Score</span><span class="val c-emerald">${bestScore.toLocaleString()}</span>
    `;
    this.btnDebriefPrimary.textContent = 'NEW CAMPAIGN';
    this.btnDebriefSecondary.classList.add('hidden');
  }
}
