import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { SoundController } from './audio';
import { MESSAGE_CASES } from './cases';
import {
  ActiveMessage,
  GameHandle,
  GameScreen,
  GameStateSnapshot,
  GameStats,
  HotspotId,
  MessageTemplate,
  PersistedProgress,
} from './types';
import { DeskVfxRenderer } from './vfx';

const DEFAULT_SHIFT_SECONDS = 180;
const STORAGE_KEY = 'inbox_fraud_inspector_v1';

const PHASE_LABELS: Record<1 | 2 | 3, string> = {
  1: 'PHASE 1 • MORNING TRIAGE',
  2: 'PHASE 2 • MIDDAY SURGE',
  3: 'PHASE 3 • RUSH HOUR',
};

const HOTSPOT_IDS: HotspotId[] = ['sender', 'link', 'fineprint'];

class InboxFraudGame {
  private sound = new SoundController();
  private vfx: DeskVfxRenderer;

  private screen: GameScreen = 'title';
  private paused = false;
  private shiftDuration = DEFAULT_SHIFT_SECONDS;
  private workdayRemaining = DEFAULT_SHIFT_SECONDS;
  private phase: 1 | 2 | 3 = 1;
  private magnifierEnabled = true;

  private queue: ActiveMessage[] = [];
  private activeUid: number | null = null;
  private nextUid = 1;
  private spawnTimer = 0;
  private usedTemplateIds: string[] = [];
  private activeHotspot: HotspotId | null = null;
  private debriefTimeout: number | null = null;

  private progress: PersistedProgress = {
    highScore: 0,
    bestAccuracy: 0,
    shiftsCompleted: 0,
  };

  private stats: GameStats = this.createFreshStats();

  // DOM refs
  private elPhase = document.getElementById('hud-phase')!;
  private elClock = document.getElementById('hud-clock')!;
  private elTrust = document.getElementById('hud-trust')!;
  private elTrustBar = document.getElementById('hud-trust-bar')!;
  private elScore = document.getElementById('hud-score')!;
  private elStreak = document.getElementById('hud-streak')!;
  private elQueueCount = document.getElementById('queue-count')!;
  private elQueueList = document.getElementById('queue-list')!;

  private elMsgCatTag = document.getElementById('msg-cat-tag')!;
  private elMsgTimestamp = document.getElementById('msg-timestamp')!;
  private elMsgTimer = document.getElementById('msg-timer')!;
  private elScanProgress = document.getElementById('scan-progress')!;
  private elInspectorSurface = document.getElementById('inspector-surface')!;
  private elMsgSubject = document.getElementById('msg-subject')!;
  private elMsgSenderName = document.getElementById('msg-sender-name')!;
  private elMsgSenderAddr = document.getElementById('msg-sender-addr')!;
  private elMsgBody = document.getElementById('msg-body')!;
  private elMsgActionLabel = document.getElementById('msg-action-label')!;
  private elMsgActionUrl = document.getElementById('msg-action-url')!;
  private elMsgFinePrint = document.getElementById('msg-fineprint')!;

  private elLensReadout = document.getElementById('lens-readout')!;
  private elLensTitle = document.getElementById('lens-title')!;
  private elLensMeta = document.getElementById('lens-meta')!;
  private elLensUrl = document.getElementById('lens-url')!;
  private elLensDetail = document.getElementById('lens-detail')!;

  private elBtnQuarantine = document.getElementById('btn-quarantine') as HTMLButtonElement;
  private elBtnApprove = document.getElementById('btn-approve') as HTMLButtonElement;
  private elBtnMagnifier = document.getElementById('btn-magnifier') as HTMLButtonElement;
  private elBtnHelp = document.getElementById('btn-help') as HTMLButtonElement;
  private elBtnMute = document.getElementById('btn-mute') as HTMLButtonElement;

  private elDebriefToast = document.getElementById('debrief-toast')!;
  private elDebriefTag = document.getElementById('debrief-tag')!;
  private elDebriefText = document.getElementById('debrief-text')!;

  private elTitleOverlay = document.getElementById('title-overlay')!;
  private elTitleRecord = document.getElementById('title-record')!;
  private elStep1Copy = document.getElementById('step1-copy')!;
  private elHelpOverlay = document.getElementById('help-overlay')!;
  private elEndOverlay = document.getElementById('end-overlay')!;

  private elEndKicker = document.getElementById('end-kicker')!;
  private elEndTitle = document.getElementById('end-title')!;
  private elEndRank = document.getElementById('end-rank')!;
  private elEndSubtitle = document.getElementById('end-subtitle')!;
  private elSumScore = document.getElementById('sum-score')!;
  private elSumAccuracy = document.getElementById('sum-accuracy')!;
  private elSumScams = document.getElementById('sum-scams')!;
  private elSumLegit = document.getElementById('sum-legit')!;
  private elSumMistakes = document.getElementById('sum-mistakes')!;
  private elSumStreak = document.getElementById('sum-streak')!;

  private hotspotEls: Record<HotspotId, HTMLElement>;
  private chipEls: Record<HotspotId, HTMLElement>;

  private lastFrameMs = 0;
  private rafId = 0;
  private gamepadPrevButtons: boolean[] = [];

  constructor() {
    const bgCanvas = document.getElementById('bg-canvas') as HTMLCanvasElement;
    const vfxCanvas = document.getElementById('vfx-canvas') as HTMLCanvasElement;
    this.vfx = new DeskVfxRenderer(bgCanvas, vfxCanvas);

    this.hotspotEls = {
      sender: document.getElementById('hs-sender')!,
      link: document.getElementById('hs-link')!,
      fineprint: document.getElementById('hs-fineprint')!,
    };
    this.chipEls = {
      sender: document.getElementById('chip-sender')!,
      link: document.getElementById('chip-link')!,
      fineprint: document.getElementById('chip-fineprint')!,
    };

    if (window.matchMedia('(pointer: coarse)').matches) {
      this.elStep1Copy.textContent =
        'Tap or drag your finger over Sender, URL & Fine Print hotspots to reveal forensic metadata.';
    }

    this.bindEvents();
    this.registerWindowHandle();
    this.hydrateProgress();
    this.sound.preload().catch(() => {});
    this.updateMuteButton();
    this.renderHud();
    this.renderInspector();

    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private createFreshStats(): GameStats {
    return {
      score: 0,
      highScore: this.progress.highScore,
      trust: 100,
      maxTrust: 100,
      streak: 0,
      bestStreak: 0,
      scamsCaught: 0,
      legitApproved: 0,
      falsePositives: 0,
      scamsMissed: 0,
      expiredCount: 0,
      hotspotsScanned: 0,
      totalResolved: 0,
    };
  }

  private async hydrateProgress(): Promise<void> {
    try {
      const saved = await loadState<PersistedProgress>(STORAGE_KEY, {
        highScore: 0,
        bestAccuracy: 0,
        shiftsCompleted: 0,
      });
      if (saved && typeof saved.highScore === 'number') {
        this.progress = saved;
        this.stats.highScore = saved.highScore;
        this.elTitleRecord.textContent =
          saved.highScore > 0
            ? `HIGH SCORE: ${saved.highScore.toLocaleString()} • SHIFTS CLEARED: ${saved.shiftsCompleted}`
            : 'READY FOR FIRST SHIFT';
      }
    } catch {
      // Fallback safely to defaults
    }
  }

  private persistProgress(completedShift: boolean): void {
    const accuracy = this.computeAccuracy();
    const updated: PersistedProgress = {
      highScore: Math.max(this.progress.highScore, this.stats.score),
      bestAccuracy: Math.max(this.progress.bestAccuracy, accuracy),
      shiftsCompleted: this.progress.shiftsCompleted + (completedShift ? 1 : 0),
    };
    this.progress = updated;
    this.stats.highScore = updated.highScore;
    saveState(STORAGE_KEY, updated).catch(() => {});
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.vfx.resize());

    document.getElementById('btn-start')!.addEventListener('click', () => {
      this.startShift();
    });

    document.getElementById('btn-replay')!.addEventListener('click', () => {
      this.startShift();
    });

    this.elBtnQuarantine.addEventListener('click', () => this.decide('quarantine'));
    this.elBtnApprove.addEventListener('click', () => this.decide('approve'));

    this.elBtnMagnifier.addEventListener('click', () => {
      this.sound.playClick();
      this.toggleMagnifier();
    });

    this.elBtnHelp.addEventListener('click', () => {
      this.sound.playClick();
      if (this.screen === 'playing') {
        this.paused = true;
        this.elHelpOverlay.classList.remove('hidden');
      }
    });

    document.getElementById('btn-close-help')!.addEventListener('click', () => {
      this.sound.playClick();
      this.elHelpOverlay.classList.add('hidden');
      this.paused = false;
    });

    this.elBtnMute.addEventListener('click', () => {
      this.sound.toggleMute();
      this.updateMuteButton();
    });

    // Pointer tracking for Metadata Magnifier
    this.elInspectorSurface.addEventListener('pointermove', (ev) => {
      if (this.screen !== 'playing' || this.paused) return;
      this.vfx.setPointer(ev.clientX, ev.clientY, true);
      if (this.magnifierEnabled) {
        this.detectHotspotAtPoint(ev.clientX, ev.clientY);
      }
    });

    this.elInspectorSurface.addEventListener('pointerdown', (ev) => {
      if (this.screen !== 'playing' || this.paused) return;
      this.vfx.setPointer(ev.clientX, ev.clientY, true);
      this.detectHotspotAtPoint(ev.clientX, ev.clientY);
    });

    this.elInspectorSurface.addEventListener('pointerleave', () => {
      this.vfx.setPointer(this.vfx.pointerX, this.vfx.pointerY, false);
      this.vfx.activeVerdict = null;
      this.activeHotspot = null;
      this.updateHotspotHighlightClasses();
    });

    // Direct tap/click on each hotspot for accessibility & mobile
    for (const id of HOTSPOT_IDS) {
      this.hotspotEls[id].addEventListener('click', (ev) => {
        if (this.screen !== 'playing' || this.paused) return;
        const rect = this.hotspotEls[id].getBoundingClientRect();
        this.vfx.setPointer(ev.clientX || rect.left + rect.width * 0.5, ev.clientY || rect.top + rect.height * 0.5, true);
        this.inspectHotspot(id);
      });
    }

    // Keyboard shortcuts
    window.addEventListener('keydown', (ev) => {
      if (this.screen === 'title' && (ev.key === 'Enter' || ev.key === ' ')) {
        ev.preventDefault();
        this.startShift();
        return;
      }
      if ((this.screen === 'gameover' || this.screen === 'complete') && ev.key === 'Enter') {
        ev.preventDefault();
        this.startShift();
        return;
      }
      if (this.screen !== 'playing') return;

      if (ev.key === 'Escape') {
        if (!this.elHelpOverlay.classList.contains('hidden')) {
          this.elHelpOverlay.classList.add('hidden');
          this.paused = false;
        }
        return;
      }
      if (this.paused) return;

      const lower = ev.key.toLowerCase();
      if (lower === 'q') {
        this.decide('quarantine');
      } else if (lower === 'a') {
        this.decide('approve');
      } else if (lower === 'm') {
        this.toggleMagnifier();
      } else if (ev.key === 'ArrowDown' || ev.key === 's') {
        this.cycleQueueSelection(1);
      } else if (ev.key === 'ArrowUp' || ev.key === 'w') {
        this.cycleQueueSelection(-1);
      } else if (ev.key === '1') {
        this.inspectHotspot('sender');
      } else if (ev.key === '2') {
        this.inspectHotspot('link');
      } else if (ev.key === '3') {
        this.inspectHotspot('fineprint');
      }
    });
  }

  private pollGamepad(): void {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const pad = pads && pads[0];
    if (!pad) return;

    const pressed = (idx: number): boolean => {
      const now = Boolean(pad.buttons[idx]?.pressed);
      const prev = Boolean(this.gamepadPrevButtons[idx]);
      return now && !prev;
    };

    if (this.screen === 'title' && (pressed(0) || pressed(9))) {
      this.startShift();
    } else if ((this.screen === 'gameover' || this.screen === 'complete') && (pressed(0) || pressed(9))) {
      this.startShift();
    } else if (this.screen === 'playing' && !this.paused) {
      if (pressed(2) || pressed(4)) this.decide('quarantine'); // X / LB
      if (pressed(0) || pressed(5)) this.decide('approve'); // A / RB
      if (pressed(12)) this.cycleQueueSelection(-1); // D-pad up
      if (pressed(13)) this.cycleQueueSelection(1); // D-pad down
      if (pressed(3)) {
        // Y cycles hotspots
        const nextIdx = this.activeHotspot ? (HOTSPOT_IDS.indexOf(this.activeHotspot) + 1) % 3 : 0;
        this.inspectHotspot(HOTSPOT_IDS[nextIdx]);
      }
    }

    this.gamepadPrevButtons = pad.buttons.map((b) => Boolean(b.pressed));
  }

  private updateMuteButton(): void {
    const muted = this.sound.isMuted();
    this.elBtnMute.textContent = muted ? 'MUTE' : 'SFX';
    this.elBtnMute.classList.toggle('active', !muted);
  }

  private toggleMagnifier(): void {
    this.magnifierEnabled = !this.magnifierEnabled;
    this.vfx.lensEnabled = this.magnifierEnabled;
    this.elBtnMagnifier.textContent = this.magnifierEnabled ? 'LENS: ON' : 'LENS: OFF';
    this.elBtnMagnifier.classList.toggle('active', this.magnifierEnabled);
    this.elInspectorSurface.classList.toggle('magnifier-cursor', this.magnifierEnabled);
  }

  public startShift(): void {
    this.sound.unlockAndStartBgm();
    this.sound.playClick();

    this.screen = 'playing';
    this.paused = false;
    this.workdayRemaining = this.shiftDuration;
    this.phase = 1;
    this.queue = [];
    this.activeUid = null;
    this.usedTemplateIds = [];
    this.activeHotspot = null;
    this.stats = this.createFreshStats();
    this.vfx.trustRatio = 1;
    this.vfx.activeVerdict = null;

    document.getElementById('app')?.classList.remove('hidden-behind');
    this.elTitleOverlay.classList.add('hidden');
    this.elHelpOverlay.classList.add('hidden');
    this.elEndOverlay.classList.add('hidden');

    // Seed initial 2 messages so the desk is immediately engaging
    this.spawnMessage(true);
    this.spawnMessage(false);
    this.spawnTimer = 8.5;

    this.renderHud();
    this.renderQueue();
    this.renderInspector();
  }

  private getPhaseForRemaining(): 1 | 2 | 3 {
    const elapsed = this.shiftDuration - this.workdayRemaining;
    if (elapsed < this.shiftDuration * 0.3) return 1;
    if (elapsed < this.shiftDuration * 0.65) return 2;
    return 3;
  }

  private pickNextTemplate(): MessageTemplate {
    const allowedTiers = this.phase === 1 ? [1] : this.phase === 2 ? [1, 2] : [2, 3];
    const activeIds = new Set(this.queue.map((m) => m.template.id));
    let pool = MESSAGE_CASES.filter(
      (c) => allowedTiers.includes(c.tier) && !activeIds.has(c.id) && !this.usedTemplateIds.includes(c.id)
    );

    if (pool.length === 0) {
      this.usedTemplateIds = [];
      pool = MESSAGE_CASES.filter((c) => allowedTiers.includes(c.tier) && !activeIds.has(c.id));
    }
    if (pool.length === 0) {
      pool = MESSAGE_CASES.filter((c) => !activeIds.has(c.id));
    }
    if (pool.length === 0) {
      pool = MESSAGE_CASES;
    }

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.usedTemplateIds.push(chosen.id);
    if (this.usedTemplateIds.length > 10) this.usedTemplateIds.shift();
    return chosen;
  }

  private spawnMessage(silent = false): void {
    if (this.queue.length >= 6) return;
    const template = this.pickNextTemplate();
    const baseTime = this.phase === 1 ? 38 : this.phase === 2 ? 31 : 25;
    const maxTime = baseTime + Math.floor(Math.random() * 6);

    const item: ActiveMessage = {
      uid: this.nextUid++,
      template,
      timeRemaining: maxTime,
      maxTime,
      scanned: { sender: false, link: false, fineprint: false },
      urgentAlerted: false,
    };

    this.queue.push(item);
    if (this.activeUid === null) {
      this.activeUid = item.uid;
      this.renderInspector();
    }
    if (!silent) {
      this.sound.playUrgent();
    }
    this.renderQueue();
  }

  private getActiveMessage(): ActiveMessage | null {
    if (this.activeUid === null) return null;
    return this.queue.find((m) => m.uid === this.activeUid) ?? null;
  }

  public selectMessage(uid: number): void {
    if (this.activeUid === uid) return;
    const found = this.queue.find((m) => m.uid === uid);
    if (!found) return;
    this.activeUid = uid;
    this.activeHotspot = null;
    this.vfx.activeVerdict = null;
    this.sound.playClick();
    this.renderQueue();
    this.renderInspector();
  }

  private cycleQueueSelection(delta: number): void {
    if (this.queue.length === 0) return;
    const idx = this.queue.findIndex((m) => m.uid === this.activeUid);
    const next = idx < 0 ? 0 : (idx + delta + this.queue.length) % this.queue.length;
    this.selectMessage(this.queue[next].uid);
  }

  private detectHotspotAtPoint(clientX: number, clientY: number): void {
    let hit: HotspotId | null = null;
    for (const id of HOTSPOT_IDS) {
      const rect = this.hotspotEls[id].getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
        hit = id;
        break;
      }
    }

    if (hit !== this.activeHotspot) {
      this.activeHotspot = hit;
      if (hit) {
        this.inspectHotspot(hit);
      } else {
        this.vfx.activeVerdict = null;
        this.updateHotspotHighlightClasses();
      }
    }
  }

  public inspectHotspot(id: HotspotId): void {
    const active = this.getActiveMessage();
    if (!active) return;

    this.activeHotspot = id;
    const info = active.template.hotspots[id];
    const firstScan = !active.scanned[id];
    if (firstScan) {
      active.scanned[id] = true;
      this.stats.hotspotsScanned++;
      this.sound.playScan();
      const rect = this.hotspotEls[id].getBoundingClientRect();
      this.vfx.spawnScanSparks(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, info.verdict);
    }

    this.vfx.activeVerdict = info.verdict;
    this.updateHotspotHighlightClasses();
    this.renderLensReadout(info);
    this.updateScanProgressPill(active);
  }

  private updateHotspotHighlightClasses(): void {
    const active = this.getActiveMessage();
    for (const id of HOTSPOT_IDS) {
      const el = this.hotspotEls[id];
      const chip = this.chipEls[id];
      el.classList.remove('inspecting', 'scanned-danger', 'scanned-warning', 'scanned-safe');
      chip.classList.remove('danger', 'warning', 'safe');

      if (!active) {
        chip.textContent = 'SWEEP LENS';
        continue;
      }

      const info = active.template.hotspots[id];
      if (this.activeHotspot === id) {
        el.classList.add('inspecting');
      }
      if (active.scanned[id]) {
        el.classList.add(`scanned-${info.verdict}`);
        chip.classList.add(info.verdict);
        chip.textContent = info.badge;
      } else {
        chip.textContent = 'SWEEP LENS';
      }
    }
  }

  private renderLensReadout(info: MessageTemplate['hotspots'][HotspotId] | null): void {
    this.elLensReadout.classList.remove('danger', 'warning', 'safe');
    if (!info) {
      this.elLensTitle.textContent = 'METADATA MAGNIFIER READY';
      this.elLensMeta.textContent = 'Sweep or tap any dashed forensic block above';
      this.elLensUrl.innerHTML = '';
      this.elLensDetail.textContent =
        'Inspect sender headers, destination URLs, and fine-print clauses for spoofs or hidden fees.';
      return;
    }

    this.elLensReadout.classList.add(info.verdict);
    this.elLensTitle.textContent = `${info.label} • ${info.badge}`;
    this.elLensMeta.textContent = info.domainMeta ?? info.headline;

    if (info.urlSegments && info.urlSegments.length > 0) {
      this.elLensUrl.innerHTML = info.urlSegments
        .map((seg) =>
          seg.spoof
            ? `<span class="spoof-char">${this.escapeHtml(seg.text)}</span>`
            : this.escapeHtml(seg.text)
        )
        .join('');
    } else {
      this.elLensUrl.textContent = info.headline;
    }
    this.elLensDetail.textContent = info.detail;
  }

  private updateScanProgressPill(active: ActiveMessage | null): void {
    if (!active) {
      this.elScanProgress.textContent = 'SCANNED 0/3';
      return;
    }
    const count = HOTSPOT_IDS.filter((id) => active.scanned[id]).length;
    this.elScanProgress.textContent = `SCANNED ${count}/3`;
  }

  public decide(action: 'quarantine' | 'approve'): void {
    if (this.screen !== 'playing' || this.paused) return;
    const active = this.getActiveMessage();
    if (!active) return;

    const { template } = active;
    const isCorrect =
      (action === 'quarantine' && template.isScam) || (action === 'approve' && !template.isScam);

    const rect = this.elInspectorSurface.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.45;

    this.stats.totalResolved++;

    if (isCorrect) {
      const scannedCount = HOTSPOT_IDS.filter((id) => active.scanned[id]).length;
      this.stats.streak++;
      if (this.stats.streak > this.stats.bestStreak) {
        this.stats.bestStreak = this.stats.streak;
      }

      const mult = Math.min(3, 1 + Math.floor(this.stats.streak / 3) * 0.5);
      const timeBonus = Math.round((active.timeRemaining / active.maxTime) * 40);
      const earned = Math.round((100 + scannedCount * 25 + timeBonus) * mult);
      this.stats.score += earned;

      if (template.isScam) {
        this.stats.scamsCaught++;
        this.sound.playQuarantine();
        this.vfx.spawnStamp(cx, cy, 'QUARANTINED', '#22d3ee');
      } else {
        this.stats.legitApproved++;
        this.sound.playApprove();
        this.vfx.spawnStamp(cx, cy, 'APPROVED', '#10b981');
      }

      this.vfx.spawnPopup(cx, cy - 36, `+${earned} PTS`, '#10b981');
      this.vfx.triggerSuccessFlash();

      // Streak trust recovery
      if (this.stats.streak > 0 && this.stats.streak % 5 === 0 && this.stats.trust < this.stats.maxTrust) {
        this.stats.trust = Math.min(this.stats.maxTrust, this.stats.trust + 5);
        this.vfx.spawnPopup(cx, cy - 64, '+5% TRUST RECOVERY', '#22d3ee');
      }

      this.showDebrief(true, template.isScam ? 'SCAM QUARANTINED' : 'NOTICE APPROVED', template.explanation);
    } else {
      this.stats.streak = 0;
      const trustPenalty = template.isScam ? 25 : 15;
      if (template.isScam) {
        this.stats.scamsMissed++;
      } else {
        this.stats.falsePositives++;
      }
      this.applyTrustLoss(trustPenalty, cx, cy, template.isScam ? 'SCAM APPROVED!' : 'FALSE POSITIVE!');
      this.showDebrief(
        false,
        template.isScam ? `SCAM SLIPPED THROUGH (-${trustPenalty}% TRUST)` : `BLOCKED LEGIT NOTICE (-${trustPenalty}% TRUST)`,
        template.explanation
      );
    }

    // Remove resolved message and select next most urgent
    this.queue = this.queue.filter((m) => m.uid !== active.uid);
    this.activeHotspot = null;
    this.vfx.activeVerdict = null;

    if (this.queue.length > 0) {
      const mostUrgent = [...this.queue].sort((a, b) => a.timeRemaining - b.timeRemaining)[0];
      this.activeUid = mostUrgent.uid;
    } else {
      this.activeUid = null;
      this.spawnTimer = Math.min(this.spawnTimer, 1.2);
    }

    this.renderHud();
    this.renderQueue();
    this.renderInspector();
    this.checkEndConditions();
  }

  private applyTrustLoss(amount: number, x: number, y: number, stampLabel: string): void {
    this.stats.trust = Math.max(0, this.stats.trust - amount);
    this.vfx.trustRatio = this.stats.trust / this.stats.maxTrust;
    this.sound.playTrustDrop();
    this.vfx.triggerDamageFlash();
    this.vfx.spawnStamp(x, y, stampLabel, '#f43f5e');
    this.vfx.spawnPopup(x, y - 36, `-${amount}% TRUST`, '#f43f5e');
  }

  private showDebrief(good: boolean, tag: string, text: string): void {
    this.elDebriefToast.classList.remove('good', 'bad', 'visible');
    this.elDebriefToast.classList.add(good ? 'good' : 'bad', 'visible');
    this.elDebriefTag.textContent = tag;
    this.elDebriefText.textContent = text;

    if (this.debriefTimeout !== null) {
      window.clearTimeout(this.debriefTimeout);
    }
    this.debriefTimeout = window.setTimeout(() => {
      this.elDebriefToast.classList.remove('visible');
    }, 3600);
  }

  private checkEndConditions(): void {
    if (this.screen !== 'playing') return;

    if (this.stats.trust <= 0) {
      this.finishShift(false);
    } else if (this.workdayRemaining <= 0) {
      this.finishShift(true);
    }
  }

  private finishShift(survived: boolean): void {
    this.screen = survived ? 'complete' : 'gameover';
    this.vfx.lensVisible = false;
    this.vfx.activeVerdict = null;
    this.persistProgress(survived);

    const accuracy = this.computeAccuracy();
    const mistakes = this.stats.scamsMissed + this.stats.falsePositives + this.stats.expiredCount;

    if (survived) {
      this.elEndKicker.textContent = 'SHIFT COMPLETE • CIVIC DEFENSE BUREAU';
      this.elEndTitle.textContent = 'WORKDAY COMPLETE';
      let rank = 'RANK C • JUNIOR ANALYST';
      if (accuracy >= 92 && this.stats.trust >= 80) rank = 'RANK S • ELITE FRAUD ANALYST';
      else if (accuracy >= 80 && this.stats.trust >= 60) rank = 'RANK A • SENIOR INSPECTOR';
      else if (accuracy >= 65) rank = 'RANK B • FIELD ANALYST';
      this.elEndRank.textContent = rank;
      this.elEndRank.classList.remove('danger');
      this.elEndSubtitle.textContent = `You defended the inbox through all 3 phases with ${this.stats.trust}% Reputation Trust remaining.`;
    } else {
      this.elEndKicker.textContent = 'SECURITY BREACH WARNING';
      this.elEndTitle.textContent = 'REPUTATION TRUST DEPLETED';
      this.elEndRank.textContent = 'DESK SUSPENDED • RETRAIN & RETRY';
      this.elEndRank.classList.add('danger');
      this.elEndSubtitle.textContent =
        'Too many scams slipped through or legitimate notices were blocked/expired. Sweep all 3 forensic hotspots to spot subtle lookalikes!';
    }

    this.elSumScore.textContent = this.stats.score.toLocaleString();
    this.elSumAccuracy.textContent = `${accuracy}%`;
    this.elSumScams.textContent = String(this.stats.scamsCaught);
    this.elSumLegit.textContent = String(this.stats.legitApproved);
    this.elSumMistakes.textContent = String(mistakes);
    this.elSumStreak.textContent = `${this.stats.bestStreak}x`;

    this.elEndOverlay.classList.remove('hidden');
  }

  private computeAccuracy(): number {
    const correct = this.stats.scamsCaught + this.stats.legitApproved;
    const total = correct + this.stats.scamsMissed + this.stats.falsePositives + this.stats.expiredCount;
    if (total === 0) return 100;
    return Math.round((correct / total) * 100);
  }

  public step(dt: number): void {
    const clampedDt = Math.min(dt, 0.1);
    this.vfx.update(clampedDt);

    if (this.screen !== 'playing' || this.paused) return;

    this.workdayRemaining = Math.max(0, this.workdayRemaining - clampedDt);
    this.phase = this.getPhaseForRemaining();

    // Spawn cadence accelerates across phases
    this.spawnTimer -= clampedDt;
    if (this.spawnTimer <= 0) {
      this.spawnMessage(false);
      const baseCadence = this.phase === 1 ? 10.5 : this.phase === 2 ? 7.8 : 6.0;
      this.spawnTimer = baseCadence + Math.random() * 1.8;
    }

    // Tick individual message countdowns
    let expiredAny = false;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const m = this.queue[i];
      m.timeRemaining -= clampedDt;

      if (m.timeRemaining <= 8 && !m.urgentAlerted) {
        m.urgentAlerted = true;
        this.sound.playUrgent();
      }

      if (m.timeRemaining <= 0) {
        this.queue.splice(i, 1);
        this.stats.expiredCount++;
        this.stats.streak = 0;
        const rect = this.elQueueList.getBoundingClientRect();
        this.applyTrustLoss(15, rect.left + rect.width * 0.5, rect.top + 80, 'SLA EXPIRED');
        this.showDebrief(
          false,
          'MESSAGE EXPIRED (-15% TRUST)',
          `Countdown ran out on "${m.template.subject}".`
        );
        if (this.activeUid === m.uid) {
          this.activeUid = null;
          this.activeHotspot = null;
          this.vfx.activeVerdict = null;
        }
        expiredAny = true;
      }
    }

    if (expiredAny) {
      if (this.activeUid === null && this.queue.length > 0) {
        this.activeUid = this.queue[0].uid;
      }
      this.renderQueue();
      this.renderInspector();
    } else {
      this.updateQueueTimersInPlace();
    }

    this.renderHud();
    this.checkEndConditions();
  }

  private renderHud(): void {
    this.elPhase.textContent = PHASE_LABELS[this.phase];

    const secs = Math.ceil(this.workdayRemaining);
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    this.elClock.textContent = `${mm}:${ss}`;

    this.elTrust.textContent = `${this.stats.trust}%`;
    this.elTrust.className = `stat-value ${
      this.stats.trust <= 30 ? 'crimson' : this.stats.trust <= 60 ? 'amber' : 'emerald'
    }`;
    this.elTrustBar.style.width = `${this.stats.trust}%`;
    this.elTrustBar.className = `trust-bar-fill ${
      this.stats.trust <= 30 ? 'danger' : this.stats.trust <= 60 ? 'warn' : ''
    }`;
    this.vfx.trustRatio = this.stats.trust / this.stats.maxTrust;

    this.elScore.textContent = this.stats.score.toLocaleString();
    this.elStreak.textContent = `${this.stats.streak}x`;
    this.elQueueCount.textContent = String(this.queue.length);
  }

  private renderQueue(): void {
    this.elQueueCount.textContent = String(this.queue.length);
    if (this.queue.length === 0) {
      this.elQueueList.innerHTML = '<div class="queue-empty">Inbox clear — next message arriving...</div>';
      return;
    }

    this.elQueueList.innerHTML = '';
    for (const item of this.queue) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'queue-item';
      btn.dataset.uid = String(item.uid);
      if (item.uid === this.activeUid) btn.classList.add('selected');
      if (item.timeRemaining <= 9) btn.classList.add('urgent');

      const pct = Math.max(0, Math.min(100, (item.timeRemaining / item.maxTime) * 100));
      const sev = item.timeRemaining <= 9 ? 'danger' : item.timeRemaining <= 16 ? 'warn' : '';

      btn.innerHTML = `
        <div class="queue-item-top">
          <span class="cat-tag cat-${item.template.category}">${this.escapeHtml(item.template.channelLabel)}</span>
          <span class="queue-timer ${sev}" data-timer-uid="${item.uid}">${Math.ceil(item.timeRemaining)}s</span>
        </div>
        <div class="queue-sender">${this.escapeHtml(item.template.senderName)}</div>
        <div class="queue-subject">${this.escapeHtml(item.template.subject)}</div>
        <div class="queue-bar-track">
          <div class="queue-bar-fill ${sev}" data-bar-uid="${item.uid}" style="width:${pct.toFixed(1)}%"></div>
        </div>
      `;

      btn.addEventListener('click', () => this.selectMessage(item.uid));
      this.elQueueList.appendChild(btn);
    }
  }

  private updateQueueTimersInPlace(): void {
    for (const item of this.queue) {
      const pct = Math.max(0, Math.min(100, (item.timeRemaining / item.maxTime) * 100));
      const sev = item.timeRemaining <= 9 ? 'danger' : item.timeRemaining <= 16 ? 'warn' : '';

      const timerEl = this.elQueueList.querySelector(`[data-timer-uid="${item.uid}"]`);
      if (timerEl) {
        timerEl.textContent = `${Math.ceil(item.timeRemaining)}s`;
        timerEl.className = `queue-timer ${sev}`;
      }
      const barEl = this.elQueueList.querySelector(`[data-bar-uid="${item.uid}"]`) as HTMLElement | null;
      if (barEl) {
        barEl.style.width = `${pct.toFixed(1)}%`;
        barEl.className = `queue-bar-fill ${sev}`;
      }
      const rowEl = this.elQueueList.querySelector(`[data-uid="${item.uid}"]`);
      if (rowEl) {
        rowEl.classList.toggle('urgent', item.timeRemaining <= 9);
      }

      if (item.uid === this.activeUid) {
        this.elMsgTimer.textContent = `${Math.ceil(item.timeRemaining)}s`;
        this.elMsgTimer.className = `queue-timer ${sev}`;
      }
    }
  }

  private renderInspector(): void {
    const active = this.getActiveMessage();
    const hasMsg = active !== null;

    this.elBtnQuarantine.disabled = !hasMsg;
    this.elBtnApprove.disabled = !hasMsg;

    if (!active) {
      this.elMsgCatTag.className = 'cat-tag cat-billing';
      this.elMsgCatTag.textContent = 'STANDBY';
      this.elMsgTimestamp.textContent = '—';
      this.elMsgTimer.textContent = '—';
      this.elMsgSubject.textContent = 'Inbox Queue Clear';
      this.elMsgSenderName.textContent = 'Monitoring incoming channels...';
      this.elMsgSenderAddr.textContent = '';
      this.elMsgBody.textContent = 'Next consumer message will arrive momentarily.';
      this.elMsgActionLabel.textContent = 'Standby';
      this.elMsgActionUrl.textContent = '—';
      this.elMsgFinePrint.textContent = '—';
      this.updateScanProgressPill(null);
      this.updateHotspotHighlightClasses();
      this.renderLensReadout(null);
      return;
    }

    const { template } = active;
    this.elMsgCatTag.className = `cat-tag cat-${template.category}`;
    this.elMsgCatTag.textContent = template.channelLabel;
    this.elMsgTimestamp.textContent = template.timestamp;
    this.elMsgTimer.textContent = `${Math.ceil(active.timeRemaining)}s`;
    this.elMsgSubject.textContent = template.subject;
    this.elMsgSenderName.textContent = template.senderName;
    this.elMsgSenderAddr.textContent = template.senderDisplay;
    this.elMsgBody.textContent = template.body;
    this.elMsgActionLabel.textContent = template.actionLabel;
    this.elMsgActionUrl.textContent = template.actionUrlDisplay;
    this.elMsgFinePrint.textContent = template.finePrint;

    this.updateScanProgressPill(active);
    this.updateHotspotHighlightClasses();
    this.renderLensReadout(null);
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  private getSnapshot(): GameStateSnapshot {
    const active = this.getActiveMessage();
    return {
      screen: this.screen,
      score: this.stats.score,
      lives: Math.ceil(this.stats.trust / 25),
      trust: this.stats.trust,
      streak: this.stats.streak,
      workdayRemaining: Number(this.workdayRemaining.toFixed(2)),
      phase: this.phase,
      queueCount: this.queue.length,
      activeMessageId: active ? active.template.id : null,
      magnifierEnabled: this.magnifierEnabled,
      paused: this.paused,
      player: {
        x: Math.round(this.vfx.pointerX),
        y: Math.round(this.vfx.pointerY),
        activeHotspot: this.activeHotspot,
      },
      stats: { ...this.stats },
    };
  }

  private registerWindowHandle(): void {
    const game = this;
    const handle: GameHandle = {
      get state(): GameStateSnapshot {
        return game.getSnapshot();
      },
      sim(seconds: number): void {
        const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          game.step(dt);
        }
        game.vfx.render();
      },
      pause(): void {
        game.paused = true;
      },
      resume(): void {
        game.paused = false;
      },
      startGame(): void {
        game.startShift();
      },
      selectMessage(uid: number): void {
        game.selectMessage(uid);
      },
      decide(action: 'quarantine' | 'approve'): void {
        game.decide(action);
      },
      scanHotspot(hotspotId: HotspotId): void {
        game.inspectHotspot(hotspotId);
      },
      setWorkdayDuration(seconds: number): void {
        game.shiftDuration = Math.max(10, seconds);
        game.workdayRemaining = Math.min(game.workdayRemaining, game.shiftDuration);
        game.renderHud();
      },
    };
    window.game = handle;
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.1, Math.max(0, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;
    this.pollGamepad();
    this.step(dt);
    this.vfx.render();
    this.rafId = requestAnimationFrame(this.loop);
  };
}

document.addEventListener('DOMContentLoaded', () => {
  void document.fonts.ready.then(() => {
    new InboxFraudGame();
  });
});
