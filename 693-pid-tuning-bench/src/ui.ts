import EventEmitter from 'eventemitter3';
import { BenchScene } from './scenes/BenchScene';
import { GAIN_LIMITS, TRACKS } from './tracks';
import { PidGains, SaveData, ScreenState, SimMetrics } from './types';
import { clamp } from './pid';

type GainKey = 'p' | 'i' | 'd';

export class BenchUI {
  private scene: BenchScene;
  private bus: EventEmitter;
  private saveData: SaveData;
  private onSave: () => void;

  private titleOverlay: HTMLElement;
  private startBtn: HTMLButtonElement;
  private clearedOverlay: HTMLElement;
  private clearedGradeEl: HTMLElement;
  private clearedTitleEl: HTMLElement;
  private clearedStatsEl: HTMLElement;
  private nextTrackModalBtn: HTMLButtonElement;
  private keepTuningBtn: HTMLButtonElement;

  private trackPillsEl: HTMLElement;
  private lockFillEl: HTMLElement;
  private lockLabelEl: HTMLElement;
  private hintBannerEl: HTMLElement;
  private muteBtn: HTMLButtonElement;
  private resetBtn: HTMLButtonElement;
  private nextBtn: HTMLButtonElement;
  private fineBtn: HTMLButtonElement;
  private consoleEl: HTMLElement;

  private sliders: Record<GainKey, HTMLInputElement>;
  private valueEls: Record<GainKey, HTMLElement>;
  private fineCenters: PidGains = { p: 5, i: 1, d: 2 };

  constructor(scene: BenchScene, bus: EventEmitter, saveData: SaveData, onSave: () => void) {
    this.scene = scene;
    this.bus = bus;
    this.saveData = saveData;
    this.onSave = onSave;

    this.titleOverlay = document.getElementById('title-overlay')!;
    this.startBtn = document.getElementById('btn-start') as HTMLButtonElement;
    this.clearedOverlay = document.getElementById('cleared-overlay')!;
    this.clearedGradeEl = document.getElementById('cleared-grade')!;
    this.clearedTitleEl = document.getElementById('cleared-title')!;
    this.clearedStatsEl = document.getElementById('cleared-stats')!;
    this.nextTrackModalBtn = document.getElementById('btn-next-modal') as HTMLButtonElement;
    this.keepTuningBtn = document.getElementById('btn-keep-tuning') as HTMLButtonElement;

    this.trackPillsEl = document.getElementById('track-pills')!;
    this.lockFillEl = document.getElementById('lock-fill')!;
    this.lockLabelEl = document.getElementById('lock-label')!;
    this.hintBannerEl = document.getElementById('track-hint')!;
    this.muteBtn = document.getElementById('btn-mute') as HTMLButtonElement;
    this.resetBtn = document.getElementById('btn-reset') as HTMLButtonElement;
    this.nextBtn = document.getElementById('btn-next') as HTMLButtonElement;
    this.fineBtn = document.getElementById('btn-fine') as HTMLButtonElement;
    this.consoleEl = document.getElementById('pid-console')!;

    this.sliders = {
      p: document.getElementById('slider-p') as HTMLInputElement,
      i: document.getElementById('slider-i') as HTMLInputElement,
      d: document.getElementById('slider-d') as HTMLInputElement,
    };
    this.valueEls = {
      p: document.getElementById('val-p')!,
      i: document.getElementById('val-i')!,
      d: document.getElementById('val-d')!,
    };

    this.buildTrackPills();
    this.bindControls();
    this.bindEvents();
    this.syncSliders(this.scene.sim?.gains ?? TRACKS[0].initialGains);
    this.updateTrackHeader(this.scene.trackIndex);
    this.updateMuteLabel();
  }

  private buildTrackPills(): void {
    this.trackPillsEl.innerHTML = '';
    TRACKS.forEach((trk, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'track-pill';
      btn.dataset.track = String(idx);
      btn.textContent = `${idx + 1}. ${trk.name}`;
      btn.addEventListener('click', () => {
        this.scene.audio.unlockAndStartBgm();
        this.scene.selectTrack(idx);
        this.saveData.currentTrack = idx;
        this.onSave();
      });
      this.trackPillsEl.appendChild(btn);
    });
  }

  private bindControls(): void {
    this.startBtn.addEventListener('click', () => {
      this.scene.startGame();
    });

    this.resetBtn.addEventListener('click', () => {
      this.scene.audio.unlockAndStartBgm();
      this.scene.resetTrack(false);
    });

    this.nextBtn.addEventListener('click', () => {
      this.scene.audio.unlockAndStartBgm();
      const next = (this.scene.trackIndex + 1) % TRACKS.length;
      this.scene.selectTrack(next);
      this.saveData.currentTrack = next;
      this.onSave();
    });

    this.nextTrackModalBtn.addEventListener('click', () => {
      this.scene.audio.unlockAndStartBgm();
      const next = (this.scene.trackIndex + 1) % TRACKS.length;
      this.clearedOverlay.classList.add('hidden');
      this.scene.selectTrack(next);
      this.saveData.currentTrack = next;
      this.onSave();
    });

    this.keepTuningBtn.addEventListener('click', () => {
      this.clearedOverlay.classList.add('hidden');
      this.scene.screen = 'playing';
      this.bus.emit('screen:change', 'playing');
    });

    this.muteBtn.addEventListener('click', () => {
      this.scene.audio.unlockAndStartBgm();
      this.scene.audio.toggleMute();
      this.updateMuteLabel();
    });

    this.fineBtn.addEventListener('click', () => {
      this.scene.audio.unlockAndStartBgm();
      this.setFineMode(!this.scene.fineMode);
    });

    (['p', 'i', 'd'] as GainKey[]).forEach((key) => {
      const slider = this.sliders[key];
      slider.addEventListener('input', () => {
        this.scene.audio.unlockAndStartBgm();
        const val = parseFloat(slider.value);
        this.scene.setGains({ [key]: val });
        this.valueEls[key].textContent = val.toFixed(this.scene.fineMode ? 2 : 1);
        const pitch = key === 'p' ? 0.95 : key === 'i' ? 1.05 : 1.15;
        this.scene.audio.playTick(pitch);
      });

      const decBtn = document.getElementById(`dec-${key}`) as HTMLButtonElement;
      const incBtn = document.getElementById(`inc-${key}`) as HTMLButtonElement;
      const nudge = (dir: number) => {
        this.scene.audio.unlockAndStartBgm();
        const step = this.scene.fineMode ? 0.02 : 0.2;
        const nextVal = this.scene.sim.gains[key] + dir * step;
        this.scene.setGains({ [key]: nextVal });
        this.scene.audio.playTick(dir > 0 ? 1.12 : 0.9);
      };
      decBtn?.addEventListener('click', () => nudge(-1));
      incBtn?.addEventListener('click', () => nudge(1));
    });

    // Keyboard shortcuts for desktop engineers
    window.addEventListener('keydown', (e) => {
      if (e.repeat && (e.key === 'f' || e.key === 'F' || e.key === 'r' || e.key === 'R')) return;
      if (this.scene.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.scene.startGame();
        return;
      }
      if (this.scene.screen === 'cleared' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.nextTrackModalBtn.click();
        return;
      }
      if (this.scene.screen !== 'playing') return;

      const step = this.scene.fineMode ? 0.02 : 0.2;
      switch (e.key) {
        case 'q':
        case 'Q':
          this.scene.setGains({ p: this.scene.sim.gains.p + step });
          this.scene.audio.playTick(1.05);
          break;
        case 'a':
        case 'A':
          this.scene.setGains({ p: this.scene.sim.gains.p - step });
          this.scene.audio.playTick(0.92);
          break;
        case 'w':
        case 'W':
          this.scene.setGains({ i: this.scene.sim.gains.i + step });
          this.scene.audio.playTick(1.1);
          break;
        case 's':
        case 'S':
          this.scene.setGains({ i: this.scene.sim.gains.i - step });
          this.scene.audio.playTick(0.96);
          break;
        case 'e':
        case 'E':
          this.scene.setGains({ d: this.scene.sim.gains.d + step });
          this.scene.audio.playTick(1.15);
          break;
        case 'd':
        case 'D':
          this.scene.setGains({ d: this.scene.sim.gains.d - step });
          this.scene.audio.playTick(1.0);
          break;
        case 'f':
        case 'F':
          this.setFineMode(!this.scene.fineMode);
          break;
        case 'r':
        case 'R':
          this.scene.resetTrack(false);
          break;
      }
    });
  }

  private bindEvents(): void {
    this.bus.on('screen:change', (screen: ScreenState) => {
      document.body.classList.toggle('on-title', screen === 'title');
      if (screen === 'title') {
        this.titleOverlay.classList.remove('hidden');
        this.clearedOverlay.classList.add('hidden');
      } else if (screen === 'playing') {
        this.titleOverlay.classList.add('hidden');
        this.clearedOverlay.classList.add('hidden');
      }
    });

    this.bus.on('track:change', (idx: number, gains: PidGains) => {
      this.updateTrackHeader(idx);
      if (this.scene.fineMode) {
        this.fineCenters = { ...gains };
      }
      this.syncSliders(gains);
      this.nextBtn.classList.remove('ready');
    });

    this.bus.on('gains:sync', (gains: PidGains) => {
      this.syncSliders(gains);
    });

    this.bus.on('sim:metrics', (m: SimMetrics) => {
      const pct = Math.round(m.lockProgress * 100);
      this.lockFillEl.style.width = `${pct}%`;
      this.lockFillEl.dataset.status = m.status;
      this.lockLabelEl.textContent = m.passed
        ? 'LOCKED 100%'
        : `LOCK ${m.lockSec.toFixed(1)}/${this.scene.sim.track.requiredLockSec.toFixed(1)}s`;
    });

    this.bus.on(
      'track:cleared',
      (payload: {
        trackIndex: number;
        grade: 'S' | 'A' | 'B';
        scoreAwarded: number;
        totalScore: number;
        metrics: SimMetrics;
        gains: PidGains;
      }) => {
        const trk = TRACKS[payload.trackIndex];
        const prev = this.saveData.records[payload.trackIndex];
        this.saveData.records[payload.trackIndex] = {
          passed: true,
          bestGrade: prev?.bestGrade === 'S' ? 'S' : payload.grade,
          bestTimeSec:
            prev?.bestTimeSec != null
              ? Math.min(prev.bestTimeSec, payload.metrics.elapsedSec)
              : payload.metrics.elapsedSec,
          bestOvershootPct:
            prev?.bestOvershootPct != null
              ? Math.min(prev.bestOvershootPct, payload.metrics.peakOvershootPct)
              : payload.metrics.peakOvershootPct,
          savedGains: { ...payload.gains },
        };
        this.saveData.unlockedTrack = Math.max(
          this.saveData.unlockedTrack,
          Math.min(TRACKS.length - 1, payload.trackIndex + 1)
        );
        this.saveData.totalScore = Math.max(this.saveData.totalScore, payload.totalScore);
        this.onSave();
        this.updateTrackHeader(payload.trackIndex);

        this.clearedGradeEl.textContent = `GRADE ${payload.grade}`;
        this.clearedTitleEl.textContent = `${trk.name.toUpperCase()} CALIBRATED`;
        this.clearedStatsEl.innerHTML =
          `<span>P: <b>${payload.gains.p.toFixed(2)}</b></span>` +
          `<span>I: <b>${payload.gains.i.toFixed(2)}</b></span>` +
          `<span>D: <b>${payload.gains.d.toFixed(2)}</b></span>` +
          `<span>OVERSHOOT: <b>${Math.round(payload.metrics.peakOvershootPct)}%</b></span>`;

        const isLast = payload.trackIndex === TRACKS.length - 1;
        this.nextTrackModalBtn.textContent = isLast ? 'REPLAY FROM TRACK 1' : 'NEXT TRACK →';
        this.nextBtn.classList.add('ready');
        this.clearedOverlay.classList.remove('hidden');
      }
    );
  }

  public setFineMode(enabled: boolean): void {
    this.scene.fineMode = enabled;
    this.fineCenters = { ...this.scene.sim.gains };
    this.fineBtn.classList.toggle('active', enabled);
    this.consoleEl.classList.toggle('fine-active', enabled);
    this.fineBtn.textContent = enabled ? 'FINE 0.1× ON' : 'FINE 0.1×';
    this.syncSliders(this.scene.sim.gains);
    this.scene.audio.playFineToggle(enabled);
  }

  private syncSliders(gains: PidGains): void {
    (['p', 'i', 'd'] as GainKey[]).forEach((key) => {
      const lim = GAIN_LIMITS[key];
      const slider = this.sliders[key];
      const val = gains[key];

      if (this.scene.fineMode) {
        // Keep current value inside the precision vernier window
        if (Math.abs(val - this.fineCenters[key]) > lim.fineHalfWindow * 0.95) {
          this.fineCenters[key] = val;
        }
        const lo = clamp(this.fineCenters[key] - lim.fineHalfWindow, lim.min, lim.max);
        const hi = clamp(this.fineCenters[key] + lim.fineHalfWindow, lim.min, lim.max);
        slider.min = lo.toFixed(2);
        slider.max = hi.toFixed(2);
        slider.step = String(lim.fineStep);
        slider.value = val.toFixed(2);
        this.valueEls[key].textContent = val.toFixed(2);
      } else {
        slider.min = String(lim.min);
        slider.max = String(lim.max);
        slider.step = String(lim.coarseStep);
        slider.value = val.toFixed(1);
        this.valueEls[key].textContent = val.toFixed(1);
      }
    });
  }

  private updateTrackHeader(idx: number): void {
    const cfg = TRACKS[idx];
    this.hintBannerEl.textContent = cfg.hint;

    const pills = this.trackPillsEl.querySelectorAll<HTMLButtonElement>('.track-pill');
    pills.forEach((pill, i) => {
      pill.classList.toggle('active', i === idx);
      const rec = this.saveData.records[i];
      pill.classList.toggle('passed', Boolean(rec?.passed));
    });
  }

  private updateMuteLabel(): void {
    const muted = this.scene.audio.isMuted();
    this.muteBtn.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
    this.muteBtn.classList.toggle('muted', muted);
  }
}
