import { loadState, saveState } from '@pillowfort/web-kit/platform';
import {
  GameHandle,
  GameStateSnapshot,
  LogEntry,
  Mission,
  SaveData,
  ScreenState,
} from './types';
import {
  byteToAsciiDisplay,
  byteToBinary,
  byteToHex,
  describePlaceValues,
  getMissionByIndex,
  nibbleToHex,
} from './missions';
import { StationAudio } from './audio';
import { ConsoleCanvasBackdrop } from './canvasBg';

const DEFAULT_SAVE: SaveData = {
  highScore: 0,
  bestMission: 0,
  totalDecoded: 0,
};

const BIT_WEIGHTS = [128, 64, 32, 16, 8, 4, 2, 1];
const NIBBLE_WEIGHTS = [8, 4, 2, 1, 8, 4, 2, 1];

class OrbitalByteDecoderApp {
  private audio: StationAudio;
  private backdrop: ConsoleCanvasBackdrop;

  private screen: ScreenState = 'title';
  private paused = false;
  private score = 0;
  private highScore = 0;
  private bestMission = 0;
  private totalDecodedLifetime = 0;
  private power = 100;
  private streak = 0;
  private bestStreak = 0;
  private decodedCount = 0;

  private missionIndex = 0;
  private stepIndex = 0;
  private currentMission: Mission = getMissionByIndex(0);
  private currentByte = 0;
  private cheatSheetOpen = false;

  // ASCII message accumulation for current mission
  private asciiBuffer: string[] = [];

  // RGB badge pixel colors (25 cells) & live channel accumulation
  private pixelColors: (string | null)[] = new Array(25).fill(null);
  private currentRgb = { r: 0, g: 0, b: 0 };

  // Terminal log
  private logEntries: LogEntry[] = [];
  private nextLogId = 1;

  // Gamepad cursor & button edge tracking
  private gpCursor = -1;
  private gpPrevButtons: boolean[] = [];

  // Animation loop
  private lastTs = 0;
  private rafId = 0;
  private toastTimer = 0;

  // DOM references
  private appShell!: HTMLElement;
  private titleOverlay!: HTMLElement;
  private gameoverOverlay!: HTMLElement;
  private refOverlay!: HTMLElement;
  private missionToast!: HTMLElement;

  private hudMissionCode!: HTMLElement;
  private hudMissionTitle!: HTMLElement;
  private hudScore!: HTMLElement;
  private hudStreak!: HTMLElement;
  private hudPowerPct!: HTMLElement;
  private hudPowerFill!: HTMLElement;
  private btnMute!: HTMLButtonElement;
  private btnRef!: HTMLButtonElement;

  private modeBadge!: HTMLElement;
  private targetSub!: HTMLElement;
  private targetValue!: HTMLElement;
  private targetHint!: HTMLElement;
  private stepProgress!: HTMLElement;
  private numberlineFill!: HTMLElement;
  private numberlineTargetPin!: HTMLElement;
  private feedbackBar!: HTMLElement;

  private upperNibbleHex!: HTMLElement;
  private lowerNibbleHex!: HTMLElement;
  private switchButtons: HTMLButtonElement[] = [];

  private roDec!: HTMLElement;
  private roHex!: HTMLElement;
  private roAsc!: HTMLElement;
  private roSumFormula!: HTMLElement;

  private logCount!: HTMLElement;
  private asciiStreamBar!: HTMLElement;
  private asciiChars!: HTMLElement;
  private terminalLog!: HTMLElement;

  private badgeName!: HTMLElement;
  private pixelCells: HTMLElement[] = [];
  private rgbSwatch!: HTMLElement;
  private rgbHexLabel!: HTMLElement;
  private rgbBarR!: HTMLElement;
  private rgbBarG!: HTMLElement;
  private rgbBarB!: HTMLElement;
  private rgbValR!: HTMLElement;
  private rgbValG!: HTMLElement;
  private rgbValB!: HTMLElement;

  private titleHighscore!: HTMLElement;
  private goScore!: HTMLElement;
  private goDecoded!: HTMLElement;
  private goHighscore!: HTMLElement;

  constructor() {
    const canvas = document.getElementById('bg-canvas') as HTMLCanvasElement;
    this.backdrop = new ConsoleCanvasBackdrop(canvas);
    this.audio = new StationAudio();

    this.bindDom();
    this.buildSwitches();
    this.buildPixelGrid();
    this.buildReferenceTable();
    this.attachEvents();
    this.updateDeviceCopy();
    this.hydrateSave();
    this.registerWindowHandle();

    // Render initial standby badge pattern on pixel grid
    this.setStandbyBadge();
    this.syncAllUi();

    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private bindDom(): void {
    const q = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
    this.appShell = q('app-shell');
    this.titleOverlay = q('title-overlay');
    this.gameoverOverlay = q('gameover-overlay');
    this.refOverlay = q('ref-overlay');
    this.missionToast = q('mission-toast');

    this.hudMissionCode = q('hud-mission-code');
    this.hudMissionTitle = q('hud-mission-title');
    this.hudScore = q('hud-score');
    this.hudStreak = q('hud-streak');
    this.hudPowerPct = q('hud-power-pct');
    this.hudPowerFill = q('hud-power-fill');
    this.btnMute = q<HTMLButtonElement>('btn-mute');
    this.btnRef = q<HTMLButtonElement>('btn-ref');

    this.modeBadge = q('mode-badge');
    this.targetSub = q('target-sub');
    this.targetValue = q('target-value');
    this.targetHint = q('target-hint');
    this.stepProgress = q('step-progress');
    this.numberlineFill = q('numberline-fill');
    this.numberlineTargetPin = q('numberline-target-pin');
    this.feedbackBar = q('feedback-bar');

    this.upperNibbleHex = q('upper-nibble-hex');
    this.lowerNibbleHex = q('lower-nibble-hex');

    this.roDec = q('ro-dec');
    this.roHex = q('ro-hex');
    this.roAsc = q('ro-asc');
    this.roSumFormula = q('ro-sum-formula');

    this.logCount = q('log-count');
    this.asciiStreamBar = q('ascii-stream-bar');
    this.asciiChars = q('ascii-chars');
    this.terminalLog = q('terminal-log');

    this.badgeName = q('badge-name');
    this.rgbSwatch = q('rgb-swatch');
    this.rgbHexLabel = q('rgb-hex-label');
    this.rgbBarR = q('rgb-bar-r');
    this.rgbBarG = q('rgb-bar-g');
    this.rgbBarB = q('rgb-bar-b');
    this.rgbValR = q('rgb-val-r');
    this.rgbValG = q('rgb-val-g');
    this.rgbValB = q('rgb-val-b');

    this.titleHighscore = q('title-highscore');
    this.goScore = q('go-score');
    this.goDecoded = q('go-decoded');
    this.goHighscore = q('go-highscore');
  }

  private buildSwitches(): void {
    const upperContainer = document.getElementById('upper-switches')!;
    const lowerContainer = document.getElementById('lower-switches')!;
    upperContainer.innerHTML = '';
    lowerContainer.innerHTML = '';
    this.switchButtons = [];

    for (let i = 0; i < 8; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bit-switch';
      btn.dataset.bitIndex = String(i);
      btn.setAttribute('aria-label', `Toggle bit ${BIT_WEIGHTS[i]}`);
      btn.innerHTML = `
        <span class="bit-weight">${BIT_WEIGHTS[i]}</span>
        <span class="bit-led"></span>
        <span class="bit-digit">0</span>
        <span class="bit-sub"><span>×${NIBBLE_WEIGHTS[i]}</span><span class="bit-key">${i + 1}</span></span>
      `;
      btn.addEventListener('click', () => {
        if (this.screen !== 'playing' || this.cheatSheetOpen) return;
        this.toggleBit(i);
      });
      if (i < 4) upperContainer.appendChild(btn);
      else lowerContainer.appendChild(btn);
      this.switchButtons.push(btn);
    }
  }

  private buildPixelGrid(): void {
    const grid = document.getElementById('pixel-grid')!;
    grid.innerHTML = '';
    this.pixelCells = [];
    for (let i = 0; i < 25; i++) {
      const cell = document.createElement('div');
      cell.className = 'px-cell';
      grid.appendChild(cell);
      this.pixelCells.push(cell);
    }
  }

  private buildReferenceTable(): void {
    const table = document.getElementById('ref-hex-table')!;
    table.innerHTML = '';
    for (let i = 0; i < 16; i++) {
      const cell = document.createElement('div');
      cell.className = 'hex-cell';
      const bin = i.toString(2).padStart(4, '0');
      const hex = nibbleToHex(i);
      cell.innerHTML = `<span>${bin}</span><b>${hex}</b>`;
      table.appendChild(cell);
    }
  }

  private updateDeviceCopy(): void {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    const titleHint = document.getElementById('title-controls-hint');
    const bayHint = document.getElementById('switchbay-keys-hint');
    if (coarse) {
      if (titleHint) titleHint.textContent = 'Tap switches to flip bits • Tap TRANSMIT to decode';
      if (bayHint) bayHint.textContent = 'TAP SWITCHES TO FLIP BITS';
    }
  }

  private async hydrateSave(): Promise<void> {
    try {
      const saved = await loadState<SaveData>('orbital_byte_decoder_save', DEFAULT_SAVE);
      if (saved && typeof saved === 'object') {
        this.highScore = Number.isFinite(saved.highScore) ? saved.highScore : 0;
        this.bestMission = Number.isFinite(saved.bestMission) ? saved.bestMission : 0;
        this.totalDecodedLifetime = Number.isFinite(saved.totalDecoded) ? saved.totalDecoded : 0;
      }
      this.syncTitleHighScore();
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  private persistSave(): void {
    this.highScore = Math.max(this.highScore, this.score);
    this.bestMission = Math.max(this.bestMission, this.missionIndex + 1);
    const payload: SaveData = {
      highScore: this.highScore,
      bestMission: this.bestMission,
      totalDecoded: this.totalDecodedLifetime,
    };
    void saveState('orbital_byte_decoder_save', payload);
  }

  private syncTitleHighScore(): void {
    if (this.highScore > 0) {
      this.titleHighscore.textContent = `STATION RECORD: ${this.highScore} PTS • MISSION TX-${String(this.bestMission).padStart(2, '0')}`;
    } else {
      this.titleHighscore.textContent = 'DEEP-SPACE TELEMETRY BAY READY';
    }
  }

  private attachEvents(): void {
    window.addEventListener('resize', () => this.backdrop.resize());

    document.getElementById('start-btn')!.addEventListener('click', () => {
      this.startGame();
    });

    document.getElementById('restart-btn')!.addEventListener('click', () => {
      this.startGame();
    });

    document.getElementById('btn-clear')!.addEventListener('click', () => {
      if (this.screen !== 'playing') return;
      this.audio.playUi();
      this.setBits(0);
    });

    document.getElementById('btn-transmit')!.addEventListener('click', () => {
      if (this.screen !== 'playing') return;
      this.submitAnswer();
    });

    this.btnRef.addEventListener('click', () => {
      this.audio.playUi();
      this.setCheatSheet(!this.cheatSheetOpen);
    });

    document.getElementById('btn-ref-close')!.addEventListener('click', () => {
      this.audio.playUi();
      this.setCheatSheet(false);
    });

    this.btnMute.addEventListener('click', () => {
      this.audio.toggleMute();
      this.syncMuteButton();
    });

    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (this.screen === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.startGame();
        }
        return;
      }

      if (this.screen === 'gameover') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.startGame();
        }
        return;
      }

      if (e.key === 'Escape' && this.cheatSheetOpen) {
        e.preventDefault();
        this.setCheatSheet(false);
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        this.audio.playUi();
        this.setCheatSheet(!this.cheatSheetOpen);
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        this.audio.toggleMute();
        this.syncMuteButton();
        return;
      }

      if (this.cheatSheetOpen) return;

      if (e.key >= '1' && e.key <= '8') {
        e.preventDefault();
        this.toggleBit(parseInt(e.key, 10) - 1);
      } else if (e.key === '0' || e.key === 'Backspace' || e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        this.audio.playUi();
        this.setBits(0);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.submitAnswer();
      }
    });
  }

  public startGame(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playUi();

    this.screen = 'playing';
    this.score = 0;
    this.power = 100;
    this.streak = 0;
    this.bestStreak = 0;
    this.decodedCount = 0;
    this.missionIndex = 0;
    this.stepIndex = 0;
    this.currentByte = 0;
    this.logEntries = [];
    this.nextLogId = 1;
    this.cheatSheetOpen = false;

    this.titleOverlay.classList.add('hidden');
    this.gameoverOverlay.classList.add('hidden');
    this.refOverlay.classList.add('hidden');
    this.appShell.classList.remove('hidden-hud');

    this.loadMission(0);
    this.pushLog('SYS', '00000000', '0x00', 'BAY ONLINE — LINK READY', 'info');
    this.setFeedback('Flip 8-bit switches to build the target byte, then press TRANSMIT.', 'neutral');
    this.syncAllUi();
  }

  private loadMission(index: number): void {
    this.missionIndex = index;
    this.stepIndex = 0;
    this.currentMission = getMissionByIndex(index);
    this.currentByte = 0;
    this.asciiBuffer = [];
    this.currentRgb = { r: 0, g: 0, b: 0 };

    if (this.currentMission.mode === 'RGB_BADGE') {
      this.pixelColors = new Array(25).fill(null);
      this.badgeName.textContent = this.currentMission.badgeName || 'RGB BADGE';
    } else if (this.pixelColors.every((c) => c === null)) {
      this.setStandbyBadge();
    }

    this.syncAllUi();
  }

  private setStandbyBadge(): void {
    const pattern = [
      0, 0, 1, 0, 0,
      0, 1, 2, 1, 0,
      1, 2, 2, 2, 1,
      0, 1, 2, 1, 0,
      0, 0, 1, 0, 0,
    ];
    this.pixelColors = pattern.map((v) =>
      v === 1 ? 'rgba(0, 229, 255, 0.35)' : v === 2 ? 'rgba(34, 255, 136, 0.4)' : null,
    );
    this.badgeName.textContent = 'STANDBY';
  }

  private setCheatSheet(open: boolean): void {
    this.cheatSheetOpen = open;
    this.refOverlay.classList.toggle('hidden', !open);
    this.btnRef.classList.toggle('active', open);
  }

  private toggleBit(bitIndex: number): void {
    const mask = BIT_WEIGHTS[bitIndex];
    const nextByte = this.currentByte ^ mask;
    const turnedOn = (nextByte & mask) !== 0;
    this.currentByte = nextByte;
    this.audio.playToggle(turnedOn, bitIndex);
    if (navigator.vibrate) {
      try {
        navigator.vibrate(10);
      } catch {
        // ignore
      }
    }
    this.syncSwitchbayAndReadouts();
  }

  public setBits(byteValue: number): void {
    this.currentByte = byteValue & 0xff;
    this.syncSwitchbayAndReadouts();
  }

  public submitAnswer(): void {
    if (this.screen !== 'playing') return;
    const step = this.currentMission.steps[this.stepIndex];
    if (!step) return;

    const sent = this.currentByte & 0xff;
    const expected = step.targetByte & 0xff;

    if (sent === expected) {
      this.handleCorrectDecode(step, sent);
    } else {
      this.handleWrongDecode(sent, expected);
    }
  }

  private handleCorrectDecode(step: Mission['steps'][number], sent: number): void {
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.decodedCount += 1;
    this.totalDecodedLifetime += 1;

    const pts = 100 + (this.streak - 1) * 25;
    this.score += pts;
    this.power = Math.min(100, this.power + 8);

    const binStr = byteToBinary(sent);
    const hexStr = `0x${byteToHex(sent)}`;

    let decodedLabel = `${sent}`;
    if (step.flavor === 'hex') {
      decodedLabel = hexStr;
    } else if (step.asciiChar) {
      this.asciiBuffer.push(step.asciiChar);
      decodedLabel = `ASCII '${step.asciiChar}'`;
    } else if (step.rgbChannel) {
      if (step.rgbChannel === 'R') this.currentRgb.r = sent;
      if (step.rgbChannel === 'G') this.currentRgb.g = sent;
      if (step.rgbChannel === 'B') this.currentRgb.b = sent;
      decodedLabel = `${step.rgbChannel}=${byteToHex(sent)}`;

      // Live illuminate the target pixels for this color group as channels lock in!
      if (step.rgbPixelIndices) {
        const liveHex = `#${byteToHex(this.currentRgb.r)}${byteToHex(this.currentRgb.g)}${byteToHex(this.currentRgb.b)}`;
        for (const idx of step.rgbPixelIndices) {
          this.pixelColors[idx] = liveHex;
        }
      }
      if (step.rgbChannel === 'B') {
        // Reset RGB accumulator for the next color group in the badge
        this.currentRgb = { r: 0, g: 0, b: 0 };
      }
    }

    this.pushLog(this.currentMission.code, binStr, hexStr, decodedLabel, 'success');

    // Advance step or mission
    this.stepIndex += 1;
    this.currentByte = 0;

    if (this.stepIndex >= this.currentMission.steps.length) {
      // Mission complete!
      this.score += 250;
      this.audio.playMissionClear();
      this.backdrop.triggerBurst('mission');
      this.showToast(`${this.currentMission.code} DECODED! +250 BONUS`);

      if (this.asciiBuffer.length > 0) {
        this.pushLog('MSG', 'COMPLETE', 'ASCII', `"${this.asciiBuffer.join('')}"`, 'info');
      } else if (this.currentMission.mode === 'RGB_BADGE') {
        this.pushLog('RGB', 'ILLUMINATED', 'BADGE', this.currentMission.badgeName || 'COMPLETE', 'info');
      }

      this.persistSave();
      this.loadMission(this.missionIndex + 1);
      this.setFeedback(
        `Transmission locked! Loading ${this.currentMission.code}: ${this.currentMission.title}.`,
        'ok',
      );
    } else {
      this.audio.playSuccess();
      this.backdrop.triggerBurst('success');
      this.setFeedback(`DECODED ${hexStr} (+${pts} PTS) • Ready for next byte.`, 'ok');
      this.persistSave();
      this.syncAllUi();
    }
  }

  private handleWrongDecode(sent: number, expected: number): void {
    this.streak = 0;
    this.power = Math.max(0, this.power - 18);
    this.audio.playError();
    this.backdrop.triggerBurst('error');

    const diff = expected - sent;
    const dirHint = diff > 0 ? `add +${diff}` : `subtract ${Math.abs(diff)}`;
    const sentHex = `0x${byteToHex(sent)}`;
    this.pushLog('ERR', byteToBinary(sent), sentHex, `MISMATCH (-18% PWR)`, 'warn');
    this.setFeedback(
      `SIGNAL MISMATCH: Sent ${sent} (${sentHex}) — ${dirHint} to lock signal! (-18% Power)`,
      'err',
    );

    if (this.power <= 0) {
      this.triggerGameOver();
    } else {
      this.syncAllUi();
    }
  }

  private triggerGameOver(): void {
    this.screen = 'gameover';
    this.audio.playGameOver();
    this.persistSave();

    this.goScore.textContent = String(this.score);
    this.goDecoded.textContent = String(this.decodedCount);
    this.goHighscore.textContent = String(this.highScore);
    this.gameoverOverlay.classList.remove('hidden');
    this.syncAllUi();
  }

  private pushLog(
    tag: string,
    binary: string,
    hex: string,
    decoded: string,
    tone: LogEntry['tone'],
  ): void {
    const now = new Date();
    const ts = `${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    this.logEntries.unshift({
      id: this.nextLogId++,
      timestamp: ts,
      tag,
      binary,
      hex,
      decoded,
      tone,
    });
    if (this.logEntries.length > 24) {
      this.logEntries.pop();
    }
    this.renderLog();
  }

  private renderLog(): void {
    this.logCount.textContent = `${this.decodedCount} BYTES`;
    this.terminalLog.innerHTML = '';
    for (const entry of this.logEntries) {
      const row = document.createElement('div');
      row.className = `log-row ${entry.tone}`;
      row.innerHTML = `
        <span class="log-tag">[${entry.tag}]</span>
        <span class="log-bin">${entry.binary}</span>
        <span class="log-decoded">${entry.decoded}</span>
      `;
      this.terminalLog.appendChild(row);
    }
  }

  private setFeedback(msg: string, tone: 'neutral' | 'ok' | 'err'): void {
    this.feedbackBar.textContent = msg;
    this.feedbackBar.classList.remove('ok', 'err');
    if (tone === 'ok') this.feedbackBar.classList.add('ok');
    if (tone === 'err') this.feedbackBar.classList.add('err');
  }

  private showToast(msg: string): void {
    this.missionToast.textContent = msg;
    this.missionToast.classList.add('show');
    this.toastTimer = 2.4;
  }

  private syncMuteButton(): void {
    const muted = this.audio.isMuted();
    this.btnMute.textContent = muted ? 'MUTED' : 'SFX ON';
    this.btnMute.classList.toggle('active', !muted);
  }

  private syncAllUi(): void {
    const m = this.currentMission;
    const step = m.steps[this.stepIndex] ?? m.steps[0];

    // Header HUD
    const modeShort = m.mode === 'SENSOR' ? 'SENSOR' : m.mode === 'HEX_ASCII' ? 'HEX/ASCII' : 'RGB BADGE';
    this.hudMissionCode.textContent = `${m.code} // ${modeShort}`;
    this.hudMissionTitle.textContent = m.title;
    this.hudScore.textContent = String(this.score);
    this.hudStreak.textContent = `${this.streak}x`;

    // Power meter
    this.hudPowerPct.textContent = `${Math.round(this.power)}%`;
    this.hudPowerPct.classList.toggle('low', this.power <= 30);
    this.hudPowerFill.style.width = `${Math.max(0, Math.min(100, this.power))}%`;
    this.hudPowerFill.classList.remove('warn', 'low');
    if (this.power <= 30) this.hudPowerFill.classList.add('low');
    else if (this.power <= 60) this.hudPowerFill.classList.add('warn');

    this.syncMuteButton();

    // Target Card
    this.modeBadge.textContent =
      m.mode === 'SENSOR'
        ? 'SENSOR MODE'
        : m.mode === 'HEX_ASCII'
          ? 'HEX & ASCII MODE'
          : 'RGB BADGE MODE';
    this.modeBadge.classList.remove('hex', 'rgb');
    if (m.mode === 'HEX_ASCII') this.modeBadge.classList.add('hex');
    if (m.mode === 'RGB_BADGE') this.modeBadge.classList.add('rgb');

    if (step) {
      this.targetSub.textContent = step.promptLabel;
      this.targetValue.textContent = step.targetDisplay;
      this.targetHint.textContent = step.hintFormula;

      const targetPct = (step.targetByte / 255) * 100;
      this.numberlineTargetPin.style.left = `${targetPct}%`;
    }

    // Step pips
    this.stepProgress.innerHTML = '';
    for (let i = 0; i < m.steps.length; i++) {
      const pip = document.createElement('span');
      pip.className = 'step-pip';
      if (i < this.stepIndex) pip.classList.add('done');
      else if (i === this.stepIndex) pip.classList.add('current');
      this.stepProgress.appendChild(pip);
    }

    // ASCII message buffer bar
    const isAsciiMission = m.steps.some((s) => Boolean(s.asciiChar));
    this.asciiStreamBar.classList.toggle('hidden', !isAsciiMission);
    if (isAsciiMission) {
      const totalChars = m.steps.length;
      let display = '';
      for (let i = 0; i < totalChars; i++) {
        display += this.asciiBuffer[i] ?? '_';
      }
      this.asciiChars.textContent = display;
    }

    this.syncSwitchbayAndReadouts();
    this.syncRgbPanel();
  }

  private syncSwitchbayAndReadouts(): void {
    const val = this.currentByte & 0xff;
    const upper = (val >> 4) & 0x0f;
    const lower = val & 0x0f;

    for (let i = 0; i < 8; i++) {
      const isOn = (val & BIT_WEIGHTS[i]) !== 0;
      const btn = this.switchButtons[i];
      btn.classList.toggle('on', isOn);
      btn.classList.toggle('selected-gp', this.gpCursor === i);
      const digitEl = btn.querySelector('.bit-digit');
      if (digitEl) digitEl.textContent = isOn ? '1' : '0';
    }

    this.upperNibbleHex.textContent = `${nibbleToHex(upper)} (${upper})`;
    this.lowerNibbleHex.textContent = `${nibbleToHex(lower)} (${lower})`;

    this.roDec.textContent = String(val);
    this.roHex.textContent = `0x${byteToHex(val)}`;
    this.roAsc.textContent = byteToAsciiDisplay(val);
    this.roSumFormula.textContent = `SUM: ${describePlaceValues(val)}`;

    this.numberlineFill.style.width = `${(val / 255) * 100}%`;
    this.backdrop.setTelemetry(val, this.power);

    // Live RGB preview if currently decoding an RGB channel
    this.syncRgbPanel();
  }

  private syncRgbPanel(): void {
    const step = this.currentMission.steps[this.stepIndex];
    let r = this.currentRgb.r;
    let g = this.currentRgb.g;
    let b = this.currentRgb.b;

    if (step?.rgbChannel === 'R') r = this.currentByte;
    else if (step?.rgbChannel === 'G') g = this.currentByte;
    else if (step?.rgbChannel === 'B') b = this.currentByte;

    const hexColor = `#${byteToHex(r)}${byteToHex(g)}${byteToHex(b)}`;
    this.rgbSwatch.style.background = hexColor;
    this.rgbSwatch.style.boxShadow = `0 0 12px ${hexColor}`;
    this.rgbHexLabel.textContent = hexColor;

    this.rgbBarR.style.width = `${(r / 255) * 100}%`;
    this.rgbBarG.style.width = `${(g / 255) * 100}%`;
    this.rgbBarB.style.width = `${(b / 255) * 100}%`;
    this.rgbValR.textContent = byteToHex(r);
    this.rgbValG.textContent = byteToHex(g);
    this.rgbValB.textContent = byteToHex(b);

    // Update 5x5 pixel grid
    const liveIndices = step?.rgbPixelIndices ?? [];
    for (let i = 0; i < 25; i++) {
      const cell = this.pixelCells[i];
      let color = this.pixelColors[i];
      if (step?.rgbChannel && liveIndices.includes(i)) {
        color = hexColor;
      }
      if (color) {
        cell.classList.add('lit');
        cell.style.background = color;
        cell.style.boxShadow = `0 0 8px ${color}`;
      } else {
        cell.classList.remove('lit');
        cell.style.background = 'rgba(255, 255, 255, 0.05)';
        cell.style.boxShadow = 'none';
      }
    }
  }

  private pollGamepad(): void {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const gp = pads?.[0];
    if (!gp) return;

    const pressed = (idx: number): boolean => {
      const cur = Boolean(gp.buttons[idx]?.pressed);
      const prev = Boolean(this.gpPrevButtons[idx]);
      return cur && !prev;
    };

    if (this.screen !== 'playing') {
      if (pressed(0) || pressed(9)) {
        this.startGame();
      }
    } else if (!this.cheatSheetOpen) {
      if (pressed(14)) {
        // D-pad Left
        this.gpCursor = this.gpCursor <= 0 ? 7 : this.gpCursor - 1;
        this.syncSwitchbayAndReadouts();
      } else if (pressed(15)) {
        // D-pad Right
        this.gpCursor = this.gpCursor < 0 || this.gpCursor >= 7 ? 0 : this.gpCursor + 1;
        this.syncSwitchbayAndReadouts();
      } else if (pressed(0)) {
        // A button toggles selected switch
        if (this.gpCursor < 0) this.gpCursor = 0;
        this.toggleBit(this.gpCursor);
      } else if (pressed(2)) {
        // X button clears switches
        this.audio.playUi();
        this.setBits(0);
      } else if (pressed(3) || pressed(9)) {
        // Y or Start submits
        this.submitAnswer();
      }
    }

    this.gpPrevButtons = gp.buttons.map((b) => Boolean(b?.pressed));
  }

  private stepSim(dt: number): void {
    if (this.paused) return;
    this.backdrop.step(dt);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.missionToast.classList.remove('show');
      }
    }
  }

  private loop = (ts: number): void => {
    const dt = Math.min((ts - this.lastTs) / 1000, 0.1);
    this.lastTs = ts;

    this.pollGamepad();
    this.stepSim(dt);
    this.backdrop.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private getStateSnapshot(): GameStateSnapshot {
    const step = this.currentMission.steps[this.stepIndex];
    return {
      screen: this.screen,
      score: this.score,
      highScore: this.highScore,
      lives: Math.round(this.power),
      power: Math.round(this.power),
      streak: this.streak,
      bestStreak: this.bestStreak,
      missionIndex: this.missionIndex,
      missionCode: this.currentMission.code,
      missionMode: this.currentMission.mode,
      stepIndex: this.stepIndex,
      totalSteps: this.currentMission.steps.length,
      currentByte: this.currentByte,
      targetByte: step ? step.targetByte : 0,
      decodedCount: this.decodedCount,
      muted: this.audio.isMuted(),
      cheatSheetOpen: this.cheatSheetOpen,
      player: {
        x: 0,
        y: 0,
        power: Math.round(this.power),
        currentByte: this.currentByte,
      },
    };
  }

  private registerWindowHandle(): void {
    const app = this;
    const handle: GameHandle = {
      get state(): GameStateSnapshot {
        return app.getStateSnapshot();
      },
      sim(seconds: number): void {
        const steps = Math.max(1, Math.ceil(seconds / 0.016));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          app.stepSim(dt);
        }
        app.backdrop.render();
      },
      pause(): void {
        app.paused = true;
      },
      resume(): void {
        app.paused = false;
      },
      startGame(): void {
        app.startGame();
      },
      setBits(byteValue: number): void {
        app.setBits(byteValue);
      },
      submit(): void {
        app.submitAnswer();
      },
    };
    window.game = handle;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const init = () => {
    new OrbitalByteDecoderApp();
  };
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(init, init);
  } else {
    init();
  }
});
