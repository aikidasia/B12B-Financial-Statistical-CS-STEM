import { BLUEPRINTS, CHALLENGES } from '../data/challenges';
import { workshopAudio } from '../systems/audio';
import type { BlueprintDef, ChallengeDef, SaveData, TelemetryData } from '../types';

export interface HudCallbacks {
  onStartGame: () => void;
  onSelectChallenge: (index: number) => void;
  onTestRig: () => void;
  onResetRig: () => void;
  onNextChallenge: () => void;
}

export class HudController {
  private callbacks: HudCallbacks;
  private toastTimer: number | null = null;

  private titleOverlay = document.getElementById('title-overlay')!;
  private hudRoot = document.getElementById('hud-root')!;
  private startBtn = document.getElementById('start-btn') as HTMLButtonElement;
  private disciplineTag = document.getElementById('discipline-tag')!;
  private challengeTitle = document.getElementById('challenge-title')!;
  private challengeGoal = document.getElementById('challenge-goal')!;
  private scorePill = document.getElementById('score-pill')!;
  private bpCount = document.getElementById('bp-count')!;
  private muteBtn = document.getElementById('mute-btn') as HTMLButtonElement;
  private challengesBtn = document.getElementById('challenges-btn') as HTMLButtonElement;
  private blueprintsBtn = document.getElementById('blueprints-btn') as HTMLButtonElement;
  private rigControlsEl = document.getElementById('rig-controls')!;
  private testBtn = document.getElementById('test-btn') as HTMLButtonElement;
  private resetBtn = document.getElementById('reset-btn') as HTMLButtonElement;
  private statusBanner = document.getElementById('status-banner')!;

  private challengesModal = document.getElementById('challenges-modal')!;
  private challengeGrid = document.getElementById('challenge-grid')!;
  private closeChallengesBtn = document.getElementById('close-challenges-btn')!;

  private blueprintsModal = document.getElementById('blueprints-modal')!;
  private bpGrid = document.getElementById('bp-grid')!;
  private closeBlueprintsBtn = document.getElementById('close-blueprints-btn')!;

  private certifiedModal = document.getElementById('certified-modal')!;
  private certifiedTitle = document.getElementById('certified-title')!;
  private certifiedSummary = document.getElementById('certified-summary')!;
  private certifiedBpNote = document.getElementById('certified-bp-note')!;
  private replayRigBtn = document.getElementById('replay-rig-btn')!;
  private nextRigBtn = document.getElementById('next-rig-btn')!;

  private telLabel1 = document.getElementById('tel-label-1')!;
  private telVal1 = document.getElementById('tel-val-1')!;
  private telLabel2 = document.getElementById('tel-label-2')!;
  private telVal2 = document.getElementById('tel-val-2')!;
  private telLabel3 = document.getElementById('tel-label-3')!;
  private telVal3 = document.getElementById('tel-val-3')!;
  private telFormula = document.getElementById('tel-formula')!;

  constructor(callbacks: HudCallbacks) {
    this.callbacks = callbacks;
    this.startBtn.disabled = true;
    this.bindEvents();
  }

  setReady(): void {
    this.startBtn.disabled = false;
  }

  private bindEvents(): void {
    this.startBtn.addEventListener('click', () => {
      workshopAudio.unlockAndStartBgm();
      workshopAudio.play('gear_clunk', 1.1);
      this.callbacks.onStartGame();
    });

    this.testBtn.addEventListener('click', () => {
      workshopAudio.unlockAndStartBgm();
      this.callbacks.onTestRig();
    });

    this.resetBtn.addEventListener('click', () => {
      workshopAudio.unlockAndStartBgm();
      this.callbacks.onResetRig();
    });

    this.muteBtn.addEventListener('click', () => {
      const muted = workshopAudio.toggleMute();
      this.muteBtn.textContent = muted ? 'SFX Off' : 'SFX On';
    });

    this.challengesBtn.addEventListener('click', () => {
      workshopAudio.play('ratchet_click', 1.0, 0.65);
      this.challengesModal.classList.remove('hidden');
    });

    this.closeChallengesBtn.addEventListener('click', () => {
      this.challengesModal.classList.add('hidden');
    });

    this.blueprintsBtn.addEventListener('click', () => {
      workshopAudio.play('ratchet_click', 1.0, 0.65);
      this.blueprintsModal.classList.remove('hidden');
    });

    this.closeBlueprintsBtn.addEventListener('click', () => {
      this.blueprintsModal.classList.add('hidden');
    });

    this.replayRigBtn.addEventListener('click', () => {
      this.certifiedModal.classList.add('hidden');
    });

    this.nextRigBtn.addEventListener('click', () => {
      this.certifiedModal.classList.add('hidden');
      this.callbacks.onNextChallenge();
    });
  }

  showGameplay(): void {
    this.titleOverlay.classList.add('hidden');
    this.hudRoot.classList.remove('hidden');
    this.muteBtn.textContent = workshopAudio.isMuted() ? 'SFX Off' : 'SFX On';
  }

  getRigControlsContainer(): HTMLElement {
    return this.rigControlsEl;
  }

  updateChallengeHeader(challenge: ChallengeDef, save: SaveData): void {
    const discNames: Record<ChallengeDef['discipline'], string> = {
      pulley: 'PULLEYS',
      lever: 'LEVERS',
      gears: 'GEAR TRAIN',
      hydraulic: 'HYDRAULICS',
    };
    this.disciplineTag.textContent = discNames[challenge.discipline];
    this.challengeTitle.textContent = challenge.title;
    this.challengeGoal.textContent = challenge.goalSummary;
    this.updateProgressCounters(save, challenge.index);
  }

  updateProgressCounters(save: SaveData, currentIndex: number): void {
    this.scorePill.textContent = `RIGS ${save.completedIds.length}/${CHALLENGES.length}`;
    this.bpCount.textContent = `(${save.unlockedBlueprints.length}/${BLUEPRINTS.length})`;
    this.renderChallengeModal(save, currentIndex);
    this.renderBlueprintModal(save);
  }

  updateTelemetry(tel: TelemetryData): void {
    this.telLabel1.textContent = tel.label1;
    this.telVal1.textContent = tel.val1;
    this.telVal1.className = `telemetry-val ${tel.tone1 === 'good' ? 'good' : tel.tone1 === 'warn' ? 'warn' : ''}`;

    this.telLabel2.textContent = tel.label2;
    this.telVal2.textContent = tel.val2;
    this.telVal2.className = `telemetry-val ${tel.tone2 === 'good' ? 'good' : tel.tone2 === 'warn' ? 'warn' : ''}`;

    this.telLabel3.textContent = tel.label3;
    this.telVal3.textContent = tel.val3;
    this.telVal3.className = `telemetry-val ${tel.tone3 === 'good' ? 'good' : tel.tone3 === 'warn' ? 'warn' : ''}`;

    this.telFormula.textContent = tel.formula;
  }

  showToast(message: string, tone: 'info' | 'error' | 'success' = 'info', durationMs = 3400): void {
    this.statusBanner.textContent = message;
    this.statusBanner.className = tone;
    this.statusBanner.classList.remove('hidden');
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      this.statusBanner.classList.add('hidden');
      this.toastTimer = null;
    }, durationMs);
  }

  showCertifiedModal(headline: string, detail: string, newlyUnlockedBp: BlueprintDef | null, hasNext: boolean): void {
    this.certifiedTitle.textContent = headline;
    this.certifiedSummary.textContent = detail;
    if (newlyUnlockedBp) {
      this.certifiedBpNote.textContent = `NEW VINTAGE BLUEPRINT UNLOCKED: ${newlyUnlockedBp.title} (${newlyUnlockedBp.year})!`;
      this.certifiedBpNote.classList.remove('hidden');
    } else {
      this.certifiedBpNote.classList.add('hidden');
    }
    this.nextRigBtn.textContent = hasNext ? 'Next Challenge' : 'All 12 Rigs Certified!';
    this.certifiedModal.classList.remove('hidden');
  }

  private renderChallengeModal(save: SaveData, currentIndex: number): void {
    this.challengeGrid.innerHTML = '';
    const doneSet = new Set(save.completedIds);

    for (const ch of CHALLENGES) {
      const done = doneSet.has(ch.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `challenge-card ${done ? 'done' : ''} ${ch.index === currentIndex ? 'current' : ''}`;
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <span class="discipline-tag">${ch.discipline.toUpperCase()}</span>
          <span style="font-family:var(--font-mono); font-size:11px; color:${done ? 'var(--emerald)' : 'var(--text-muted)'};">
            ${done ? 'CERTIFIED' : 'OPEN'}
          </span>
        </div>
        <div style="font-weight:700; font-size:14px; color:#fff;">${ch.title}</div>
        <div style="font-size:12px; color:#b6cde3; line-height:1.3;">${ch.goalSummary}</div>
      `;
      card.addEventListener('click', () => {
        this.challengesModal.classList.add('hidden');
        workshopAudio.play('gear_clunk', 1.05, 0.7);
        this.callbacks.onSelectChallenge(ch.index);
      });
      this.challengeGrid.appendChild(card);
    }
  }

  private renderBlueprintModal(save: SaveData): void {
    this.bpGrid.innerHTML = '';
    const unlockedSet = new Set(save.unlockedBlueprints);

    for (const bp of BLUEPRINTS) {
      const unlocked = unlockedSet.has(bp.id);
      const card = document.createElement('div');
      card.className = `bp-card ${unlocked ? '' : 'locked'}`;
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <strong style="color:${unlocked ? '#e0f2fe' : '#94a3b8'}; font-size:15px;">${bp.title}</strong>
          <span class="discipline-tag">${unlocked ? bp.year : `LOCKED (${save.completedIds.length}/${bp.unlockCount})`}</span>
        </div>
        <div class="bp-schematic">${this.getSchematicSvg(bp.discipline, unlocked)}</div>
        <div style="font-family:var(--font-mono); font-size:11.5px; color:#7dd3fc;">${unlocked ? bp.formula : 'Complete more workshop rigs to unlock schematic.'}</div>
        <div style="font-size:12.5px; color:#cbd5e1; line-height:1.35;">${unlocked ? bp.description : `Requires ${bp.unlockCount} certified rigs.`}</div>
      `;
      this.bpGrid.appendChild(card);
    }
  }

  private getSchematicSvg(discipline: BlueprintDef['discipline'], unlocked: boolean): string {
    const stroke = unlocked ? '#7dd3fc' : '#64748b';
    if (discipline === 'pulley') {
      return `<svg width="180" height="76" viewBox="0 0 180 76" fill="none" stroke="${stroke}" stroke-width="2">
        <line x1="20" y1="10" x2="160" y2="10" />
        <circle cx="70" cy="24" r="10" /><circle cx="100" cy="24" r="10" />
        <circle cx="85" cy="52" r="10" />
        <line x1="60" y1="24" x2="75" y2="52" /><line x1="80" y1="24" x2="95" y2="52" />
        <line x1="110" y1="24" x2="132" y2="66" stroke-dasharray="4 2" />
        <rect x="70" y="62" width="30" height="10" />
      </svg>`;
    }
    if (discipline === 'lever') {
      return `<svg width="180" height="76" viewBox="0 0 180 76" fill="none" stroke="${stroke}" stroke-width="2">
        <polygon points="62,66 74,44 86,66" />
        <line x1="22" y1="44" x2="162" y2="32" stroke-width="3" />
        <rect x="24" y="28" width="22" height="14" />
        <line x1="146" y1="34" x2="146" y2="62" stroke-dasharray="4 2" />
      </svg>`;
    }
    if (discipline === 'gears') {
      return `<svg width="180" height="76" viewBox="0 0 180 76" fill="none" stroke="${stroke}" stroke-width="2">
        <circle cx="48" cy="38" r="22" /><circle cx="48" cy="38" r="6" />
        <circle cx="90" cy="38" r="18" /><circle cx="90" cy="38" r="5" />
        <circle cx="126" cy="38" r="14" /><circle cx="126" cy="38" r="4" />
      </svg>`;
    }
    return `<svg width="180" height="76" viewBox="0 0 180 76" fill="none" stroke="${stroke}" stroke-width="2">
      <path d="M36 16 V64 H144 V16" />
      <path d="M56 16 V48 H108 V16" />
      <line x1="36" y1="32" x2="56" y2="32" stroke-width="3" />
      <line x1="108" y1="26" x2="144" y2="26" stroke-width="3" />
      <circle cx="82" cy="24" r="11" /><line x1="82" y1="24" x2="89" y2="18" />
    </svg>`;
  }
}
