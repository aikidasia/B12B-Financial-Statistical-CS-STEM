import {
  BUDGET_SPEC,
  CARBON_NEUTRAL_THRESHOLD,
  MEMO_RECOMMENDATIONS,
  SOLAR_SPEC,
  STATIONS,
  STATION_1_PASSAGES,
  SURVEY_SPEC,
} from '../data/stations';
import { MissionState, MetricDeltaEvent } from '../state/missionState';
import { SoundManager } from '../audio/soundManager';
import { StationId } from '../types';

const fmtMoney = (n: number): string => {
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
};

export class HudController {
  private mission: MissionState;
  private soundMgr: SoundManager;

  // Root elements
  private masterHud = document.getElementById('master-hud')!;
  private deckFooter = document.getElementById('deck-footer')!;
  private titleOverlay = document.getElementById('title-overlay')!;
  private consoleBackdrop = document.getElementById('console-backdrop')!;
  private helpBackdrop = document.getElementById('help-backdrop')!;
  private victoryBackdrop = document.getElementById('victory-backdrop')!;

  // Dashboard elements
  private hudFunds = document.getElementById('hud-funds')!;
  private hudCarbon = document.getElementById('hud-carbon')!;
  private hudSteps = document.getElementById('hud-steps')!;
  private pillFunds = document.getElementById('pill-funds')!;
  private pillCarbon = document.getElementById('pill-carbon')!;
  private deckPromptText = document.getElementById('deck-prompt-text')!;
  private btnOpenActive = document.getElementById('btn-open-active') as HTMLButtonElement;
  private btnStartMission = document.getElementById('btn-start-mission') as HTMLButtonElement;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;

  // Console modal elements
  private consoleTag = document.getElementById('console-tag')!;
  private consoleTitle = document.getElementById('console-title')!;
  private consoleBody = document.getElementById('console-body')!;

  // Per-station transient form state
  private s1Index = 0;
  private s1Verified: boolean[] = [false, false, false, false];
  private s1SelectedFlaw: number | null = null;
  private s1SelectedRev: number | null = null;
  private s1Feedback: { kind: 'good' | 'bad' | 'info'; text: string } | null = null;

  private s2SolarKw = 50;
  private s2BatteryKwh = 450;
  private s2Feedback: { kind: 'good' | 'bad' | 'info'; text: string } | null = null;

  private s3BiasIdx: number | null = null;
  private s3Weighted: number | null = null;
  private s3Conservative: number | null = null;
  private s3Feedback: { kind: 'good' | 'bad' | 'info'; text: string } | null = null;

  private s4Reserve = 240_000;
  private s4Bond = 0;
  private s4FeeTier: 'low' | 'balanced' | 'premium' = 'balanced';
  private s4OmProgram: 'standard' | 'smart' | 'deferred' = 'smart';
  private s4Feedback: { kind: 'good' | 'bad' | 'info'; text: string } | null = null;

  private s5Slots: Record<string, string | null> = {
    carbon: null,
    microgrid: null,
    survey: null,
    budget: null,
    rec: null,
  };
  private s5Feedback: { kind: 'good' | 'bad' | 'info'; text: string } | null = null;

  constructor(mission: MissionState, soundMgr: SoundManager) {
    this.mission = mission;
    this.soundMgr = soundMgr;
    this.bindGlobalControls();
    this.bindMissionEvents();
    this.syncMuteButton();
  }

  public markDeckReady(): void {
    this.btnStartMission.disabled = false;
    this.btnStartMission.textContent = 'Launch Command Deck';
  }

  private resetTransientForms(): void {
    this.s1Index = 0;
    this.s1Verified = [false, false, false, false];
    this.s1SelectedFlaw = null;
    this.s1SelectedRev = null;
    this.s1Feedback = null;

    this.s2SolarKw = 50;
    this.s2BatteryKwh = 450;
    this.s2Feedback = null;

    this.s3BiasIdx = null;
    this.s3Weighted = null;
    this.s3Conservative = null;
    this.s3Feedback = null;

    this.s4Reserve = 240_000;
    this.s4Bond = 0;
    this.s4FeeTier = 'balanced';
    this.s4OmProgram = 'smart';
    this.s4Feedback = null;

    this.s5Slots = { carbon: null, microgrid: null, survey: null, budget: null, rec: null };
    this.s5Feedback = null;
  }

  private bindGlobalControls(): void {
    this.btnStartMission.addEventListener('click', () => {
      this.soundMgr.unlockAndStartBgm();
      this.soundMgr.playOpen();
      this.resetTransientForms();
      this.titleOverlay.classList.add('hidden');
      this.victoryBackdrop.classList.add('hidden');
      this.masterHud.classList.remove('hidden');
      this.deckFooter.classList.remove('hidden');
      this.mission.startMission();
    });

    document.getElementById('btn-title-help')!.addEventListener('click', () => {
      this.soundMgr.playClick();
      this.helpBackdrop.classList.remove('hidden');
    });

    document.getElementById('btn-help')!.addEventListener('click', () => {
      this.soundMgr.playClick();
      this.helpBackdrop.classList.remove('hidden');
    });

    document.getElementById('btn-close-help')!.addEventListener('click', () => {
      this.soundMgr.playClick();
      this.helpBackdrop.classList.add('hidden');
    });

    this.btnMute.addEventListener('click', () => {
      this.soundMgr.toggleMute();
      this.syncMuteButton();
    });

    document.getElementById('btn-close-console')!.addEventListener('click', () => {
      this.soundMgr.playClick();
      this.mission.focusStation(null);
    });

    this.btnOpenActive.addEventListener('click', () => {
      this.soundMgr.unlockAndStartBgm();
      this.soundMgr.playOpen();
      if (this.mission.snapshot.ceremonyTriggered) {
        this.victoryBackdrop.classList.remove('hidden');
      } else {
        this.mission.focusStation(this.mission.snapshot.activeStation);
      }
    });

    document.getElementById('btn-play-again')!.addEventListener('click', () => {
      this.soundMgr.playOpen();
      this.resetTransientForms();
      this.victoryBackdrop.classList.add('hidden');
      this.mission.startMission();
    });

    document.getElementById('btn-inspect-deck')!.addEventListener('click', () => {
      this.soundMgr.playClick();
      this.victoryBackdrop.classList.add('hidden');
    });
  }

  private bindMissionEvents(): void {
    this.mission.on('stateChanged', () => this.renderDashboard());
    this.mission.on('metricDelta', (ev: MetricDeltaEvent) => this.flashMetrics(ev));
    this.mission.on('stationFocused', (id: StationId | null) => {
      if (id === null) {
        this.consoleBackdrop.classList.add('hidden');
        this.deckFooter.classList.remove('hidden');
      } else {
        this.deckFooter.classList.add('hidden');
        this.renderFocusedConsole(id);
        this.consoleBackdrop.classList.remove('hidden');
      }
    });
    this.mission.on('ceremonyStarted', () => {
      this.consoleBackdrop.classList.add('hidden');
      this.deckFooter.classList.remove('hidden');
      // Let player watch the ribbon snip & confetti on deck briefly before showing grade card
      window.setTimeout(() => {
        if (this.mission.snapshot.ceremonyTriggered) {
          this.renderVictoryModal();
          this.victoryBackdrop.classList.remove('hidden');
        }
      }, 1400);
    });
  }

  private syncMuteButton(): void {
    const muted = this.soundMgr.isMuted();
    this.btnMute.textContent = muted ? 'Audio: OFF' : 'Audio: ON';
  }

  private flashMetrics(ev: MetricDeltaEvent): void {
    if (ev.fundsDelta !== 0) {
      const cls = ev.fundsDelta > 0 ? 'flash-good' : 'flash-bad';
      this.pillFunds.classList.remove('flash-good', 'flash-bad');
      void this.pillFunds.offsetWidth;
      this.pillFunds.classList.add(cls);
      window.setTimeout(() => this.pillFunds.classList.remove(cls), 650);
    }
    if (ev.carbonDelta !== 0) {
      const cls = ev.carbonDelta > 0 ? 'flash-good' : 'flash-bad';
      this.pillCarbon.classList.remove('flash-good', 'flash-bad');
      void this.pillCarbon.offsetWidth;
      this.pillCarbon.classList.add(cls);
      window.setTimeout(() => this.pillCarbon.classList.remove(cls), 650);
    }
  }

  private renderDashboard(): void {
    const snap = this.mission.snapshot;
    this.hudFunds.textContent = fmtMoney(snap.funds);
    this.hudFunds.className = `metric-val ${snap.funds < 180_000 ? 'amber' : 'cyan'}`;

    this.hudCarbon.textContent = `${snap.carbonCredits} tCO2e`;
    this.hudCarbon.className = `metric-val ${
      snap.carbonCredits < CARBON_NEUTRAL_THRESHOLD ? 'rose' : 'emerald'
    }`;

    // Station step chips 1..5
    this.hudSteps.innerHTML = '';
    for (const st of STATIONS) {
      const done = snap.completedStations.includes(st.id);
      const active = snap.activeStation === st.id && !done;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `step-chip ${done ? 'done' : active ? 'active' : ''}`;
      btn.textContent = done ? '✓' : `${st.id}`;
      btn.title = `Station ${st.id}: ${st.title}`;
      if (this.mission.isStationUnlocked(st.id) && snap.screen === 'playing') {
        btn.addEventListener('click', () => {
          this.soundMgr.playOpen();
          this.mission.focusStation(st.id);
        });
      }
      this.hudSteps.appendChild(btn);
    }

    // Bottom deck prompt
    if (snap.ceremonyTriggered) {
      this.deckPromptText.innerHTML = `<strong>Launch Complete!</strong> Community Hub Grade: <strong>${snap.station5?.grade ?? 'A'}</strong> — Debt-Free & Verified.`;
      this.btnOpenActive.textContent = 'View Launch Report';
    } else {
      const cur = STATIONS[snap.activeStation - 1];
      this.deckPromptText.innerHTML = `Active Console: <strong>0${cur.id} ${cur.title}</strong> (${snap.completedStations.length}/5 Verified)`;
      this.btnOpenActive.textContent = `Open Station ${cur.id}`;
    }
  }

  private renderFocusedConsole(id: StationId): void {
    const meta = STATIONS[id - 1];
    this.consoleTag.textContent = `STATION ${id} OF 5  •  ${meta.discipline}`;
    this.consoleTitle.textContent = meta.title;

    if (id === 1) this.renderStation1();
    else if (id === 2) this.renderStation2();
    else if (id === 3) this.renderStation3();
    else if (id === 4) this.renderStation4();
    else this.renderStation5();
  }

  // =========================================================================
  // STATION 1: ENVIRONMENTAL IMPACT BRIEF (ELA / RHETORIC)
  // =========================================================================
  private renderStation1(): void {
    const completed = this.mission.isStationCompleted(1);
    if (completed && this.mission.snapshot.station1) {
      const out = this.mission.snapshot.station1;
      this.consoleBody.innerHTML = `
        <div class="feedback-box good">
          <strong>Station 1 Verified!</strong> All 4 environmental impact claims have been audited and revised with evidence-backed language.
        </div>
        <div class="kpi-grid">
          <div class="kpi-box ok"><div class="kpi-label">Site Clearance</div><div class="kpi-val" style="font-size:15px;">${out.siteClearance}</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Verified Peak Sun</div><div class="kpi-val">${out.verifiedPeakSunHours.toFixed(1)} hrs/day</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Carbon Offset Target</div><div class="kpi-val">${out.carbonTargetTco2} tCO2e/yr</div></div>
        </div>
        <div class="console-footer">
          <span style="color:var(--text-muted); font-size:13px;">Verified outputs transmitted to Station 2 & Station 5.</span>
          <button class="btn btn-primary" id="s1-next-btn" type="button">Proceed to Station 2 →</button>
        </div>
      `;
      document.getElementById('s1-next-btn')?.addEventListener('click', () => {
        this.soundMgr.playOpen();
        this.mission.focusStation(2);
      });
      return;
    }

    const p = STATION_1_PASSAGES[this.s1Index];
    const verifiedCount = this.s1Verified.filter(Boolean).length;
    const tabsHtml = STATION_1_PASSAGES.map(
      (_, idx) =>
        `<button type="button" class="pill-tab ${idx === this.s1Index ? 'active' : ''} ${
          this.s1Verified[idx] ? 'done' : ''
        }" data-idx="${idx}">${this.s1Verified[idx] ? '✓ ' : ''}Claim ${idx + 1}</button>`
    ).join('');

    const flawHtml = p.flawOptions
      .map(
        (opt, i) =>
          `<button type="button" class="choice-btn ${
            this.s1SelectedFlaw === i ? 'selected' : ''
          }" data-flaw="${i}">${opt}</button>`
      )
      .join('');

    const revHtml = p.revisionOptions
      .map(
        (opt, i) =>
          `<button type="button" class="choice-btn ${
            this.s1SelectedRev === i ? 'selected' : ''
          }" data-rev="${i}">${opt}</button>`
      )
      .join('');

    const fbHtml = this.s1Feedback
      ? `<div class="feedback-box ${this.s1Feedback.kind}">${this.s1Feedback.text}</div>`
      : '';

    this.consoleBody.innerHTML = `
      <div class="console-footer" style="padding-top:0;">
        <div class="pill-tabs">${tabsHtml}</div>
        <span style="font-family:var(--font-mono); font-size:13px; color:var(--emerald);">${verifiedCount} / 4 Claims Audited</span>
      </div>
      <div class="sub-card">
        <h3>${p.heading}</h3>
        <div class="quote-box">${p.excerpt}</div>
        <div style="margin-bottom:12px;">
          <div style="font-size:12px; font-weight:700; color:var(--cyan); margin-bottom:6px; text-transform:uppercase;">Step 1: Identify the Rhetorical Flaw</div>
          <div class="choice-grid">${flawHtml}</div>
        </div>
        <div>
          <div style="font-size:12px; font-weight:700; color:var(--cyan); margin-bottom:6px; text-transform:uppercase;">Step 2: Select the Evidence-Backed Revision</div>
          <div class="choice-grid">${revHtml}</div>
        </div>
      </div>
      ${fbHtml}
      <div class="console-footer">
        <span style="font-size:12px; color:var(--text-muted);">Errors incur -$12,000 compliance rework & -8 tCO2e.</span>
        <button class="btn btn-primary" id="s1-submit-claim" type="button">${
          this.s1Verified[this.s1Index] ? 'Claim Already Audited' : 'Verify Claim'
        }</button>
      </div>
    `;

    this.consoleBody.querySelectorAll<HTMLButtonElement>('[data-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.soundMgr.playClick();
        this.s1Index = Number(btn.dataset.idx);
        this.s1SelectedFlaw = null;
        this.s1SelectedRev = null;
        this.s1Feedback = null;
        this.renderStation1();
      });
    });

    this.consoleBody.querySelectorAll<HTMLButtonElement>('[data-flaw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.soundMgr.playClick();
        this.s1SelectedFlaw = Number(btn.dataset.flaw);
        this.renderStation1();
      });
    });

    this.consoleBody.querySelectorAll<HTMLButtonElement>('[data-rev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.soundMgr.playClick();
        this.s1SelectedRev = Number(btn.dataset.rev);
        this.renderStation1();
      });
    });

    document.getElementById('s1-submit-claim')?.addEventListener('click', () => {
      if (this.s1Verified[this.s1Index]) return;
      if (this.s1SelectedFlaw === null || this.s1SelectedRev === null) {
        this.s1Feedback = {
          kind: 'info',
          text: 'Select both a rhetorical flaw and an evidence-backed revision before verifying.',
        };
        this.soundMgr.playClick();
        this.renderStation1();
        return;
      }

      if (
        this.s1SelectedFlaw === p.correctFlawIndex &&
        this.s1SelectedRev === p.correctRevisionIndex
      ) {
        this.s1Verified[this.s1Index] = true;
        this.soundMgr.playVerify();
        this.s1Feedback = { kind: 'good', text: `Verified! ${p.explanation}` };

        const nextUnverified = this.s1Verified.findIndex((v) => !v);
        if (nextUnverified === -1) {
          this.mission.completeStation1({
            siteClearance: 'APPROVED (Bioswale + 85% Waste Div.)',
            verifiedPeakSunHours: 5.0,
            carbonTargetTco2: 140,
          });
          this.renderStation1();
        } else {
          this.s1Index = nextUnverified;
          this.s1SelectedFlaw = null;
          this.s1SelectedRev = null;
          this.renderStation1();
        }
      } else {
        this.soundMgr.playError();
        this.mission.applyPenalty(12_000, 8, 'Environmental Brief audit mismatch');
        const flawOk = this.s1SelectedFlaw === p.correctFlawIndex;
        const revOk = this.s1SelectedRev === p.correctRevisionIndex;
        const hint = !flawOk && !revOk
          ? 'Both the flaw diagnosis and revision need correction.'
          : !flawOk
          ? 'Your revision looks strong, but re-check which rhetorical flaw is in the draft quote.'
          : 'You spotted the right rhetorical flaw! Now pick the revision backed by measurable data.';
        this.s1Feedback = {
          kind: 'bad',
          text: `Audit Rejected (-$12,000 Funds, -8 tCO2e). ${hint}`,
        };
        this.renderStation1();
      }
    });
  }

  // =========================================================================
  // STATION 2: SOLAR MICROGRID & BATTERY SIZING (PHYSICS / MATH)
  // =========================================================================
  private renderStation2(): void {
    const s1 = this.mission.snapshot.station1;
    const sunHrs = s1?.verifiedPeakSunHours ?? 5.0;
    const completed = this.mission.isStationCompleted(2);

    const dailyGen = this.s2SolarKw * sunHrs * SOLAR_SPEC.systemEfficiency;
    const usableBattery = this.s2BatteryKwh * SOLAR_SPEC.batteryDoD;
    const autonomyDays = usableBattery / SOLAR_SPEC.dailyLoadKwh;
    const capitalCost =
      this.s2SolarKw * SOLAR_SPEC.costPerSolarKw +
      this.s2BatteryKwh * SOLAR_SPEC.costPerBatteryKwh;

    const genOk = dailyGen >= SOLAR_SPEC.dailyLoadKwh;
    const autoOk = autonomyDays >= SOLAR_SPEC.requiredAutonomyDays;
    const costLean = capitalCost <= SOLAR_SPEC.optimalCostCeiling;

    if (completed && this.mission.snapshot.station2) {
      const out = this.mission.snapshot.station2;
      this.consoleBody.innerHTML = `
        <div class="feedback-box good">
          <strong>Station 2 Verified!</strong> Microgrid engineering blueprint locked and transmitted to the 5-Year Budget console.
        </div>
        <div class="kpi-grid">
          <div class="kpi-box ok"><div class="kpi-label">Solar Array</div><div class="kpi-val">${out.solarKw} kW</div><div class="kpi-sub">${out.dailyGenerationKwh} kWh/day generated</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Battery Bank</div><div class="kpi-val">${out.batteryKwh} kWh</div><div class="kpi-sub">${out.autonomyDays.toFixed(2)} days backup</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Microgrid Capital Cost</div><div class="kpi-val">${fmtMoney(out.microgridCost)}</div><div class="kpi-sub">Passed to Station 4</div></div>
        </div>
        <div class="console-footer">
          <span style="color:var(--text-muted); font-size:13px;">Ready for Community Survey Verification.</span>
          <button class="btn btn-primary" id="s2-next-btn" type="button">Proceed to Station 3 →</button>
        </div>
      `;
      document.getElementById('s2-next-btn')?.addEventListener('click', () => {
        this.soundMgr.playOpen();
        this.mission.focusStation(3);
      });
      return;
    }

    const fbHtml = this.s2Feedback
      ? `<div class="feedback-box ${this.s2Feedback.kind}">${this.s2Feedback.text}</div>`
      : '';

    this.consoleBody.innerHTML = `
      <div class="handoff-strip">
        <span class="handoff-item">From Station 1 → Verified Peak Sun: <strong>${sunHrs.toFixed(1)} hrs/day</strong></span>
        <span class="handoff-item">• Hub Daily Load: <strong>${SOLAR_SPEC.dailyLoadKwh} kWh/day</strong></span>
        <span class="handoff-item">• System Eff / Battery DoD: <strong>80% / 80%</strong></span>
      </div>

      <div class="sub-card">
        <h3>Engineering Sizing Controls</h3>
        <div class="slider-row">
          <div class="slider-head">
            <span><strong>Solar Array Capacity (kW)</strong> — $2,200 / kW</span>
            <span style="font-family:var(--font-mono); color:var(--amber); font-weight:700;">${this.s2SolarKw} kW</span>
          </div>
          <div class="slider-controls">
            <button type="button" class="step-btn" id="s2-solar-dec">-</button>
            <input type="range" id="s2-solar-range" min="${SOLAR_SPEC.minSolarKw}" max="${SOLAR_SPEC.maxSolarKw}" step="${SOLAR_SPEC.stepSolarKw}" value="${this.s2SolarKw}" />
            <button type="button" class="step-btn" id="s2-solar-inc">+</button>
          </div>
          <div style="font-size:12px; color:var(--text-muted);">Formula: Daily Gen = Solar kW × ${sunHrs.toFixed(1)} sun hrs × 0.80 efficiency (Target ≥ ${SOLAR_SPEC.dailyLoadKwh} kWh/day)</div>
        </div>

        <div class="slider-row" style="margin-bottom:0;">
          <div class="slider-head">
            <span><strong>Battery Bank Storage (kWh)</strong> — $350 / kWh</span>
            <span style="font-family:var(--font-mono); color:var(--cyan); font-weight:700;">${this.s2BatteryKwh} kWh</span>
          </div>
          <div class="slider-controls">
            <button type="button" class="step-btn" id="s2-batt-dec">-</button>
            <input type="range" id="s2-batt-range" min="${SOLAR_SPEC.minBatteryKwh}" max="${SOLAR_SPEC.maxBatteryKwh}" step="${SOLAR_SPEC.stepBatteryKwh}" value="${this.s2BatteryKwh}" />
            <button type="button" class="step-btn" id="s2-batt-inc">+</button>
          </div>
          <div style="font-size:12px; color:var(--text-muted);">Formula: Autonomy = (Battery kWh × 0.80 usable DoD) ÷ ${SOLAR_SPEC.dailyLoadKwh} kWh/day (Target ≥ 2.00 days)</div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-box ${genOk ? 'ok' : 'err'}">
          <div class="kpi-label">Daily Generation</div>
          <div class="kpi-val">${dailyGen.toFixed(0)} kWh</div>
          <div class="kpi-sub">${genOk ? '✓ Meets 240 kWh/day load' : '✗ Below 240 kWh/day'}</div>
        </div>
        <div class="kpi-box ${autoOk ? 'ok' : 'err'}">
          <div class="kpi-label">Storage Autonomy</div>
          <div class="kpi-val">${autonomyDays.toFixed(2)} days</div>
          <div class="kpi-sub">${autoOk ? '✓ Meets 2.00-day backup' : '✗ Below 2.00 days'}</div>
        </div>
        <div class="kpi-box ${costLean ? 'ok' : 'warn'}">
          <div class="kpi-label">Equipment Capital Cost</div>
          <div class="kpi-val">${fmtMoney(capitalCost)}</div>
          <div class="kpi-sub">${costLean ? '✓ Lean budget (≤ $360k)' : '⚠ Oversized — raises Station 4 cost'}</div>
        </div>
      </div>

      ${fbHtml}

      <div class="console-footer">
        <span style="font-size:12px; color:var(--text-muted);">Optimal sizing (60 kW / 600 kWh = $342,000) earns +15 tCO2e & keeps Station 4 lean.</span>
        <button class="btn btn-primary" id="s2-lock-btn" type="button">Lock Microgrid Spec</button>
      </div>
    `;

    const bindSolar = (val: number) => {
      this.s2SolarKw = Math.max(SOLAR_SPEC.minSolarKw, Math.min(SOLAR_SPEC.maxSolarKw, val));
      this.s2Feedback = null;
      this.renderStation2();
    };
    const bindBatt = (val: number) => {
      this.s2BatteryKwh = Math.max(
        SOLAR_SPEC.minBatteryKwh,
        Math.min(SOLAR_SPEC.maxBatteryKwh, val)
      );
      this.s2Feedback = null;
      this.renderStation2();
    };

    document.getElementById('s2-solar-dec')?.addEventListener('click', () => {
      this.soundMgr.playClick();
      bindSolar(this.s2SolarKw - SOLAR_SPEC.stepSolarKw);
    });
    document.getElementById('s2-solar-inc')?.addEventListener('click', () => {
      this.soundMgr.playClick();
      bindSolar(this.s2SolarKw + SOLAR_SPEC.stepSolarKw);
    });
    document.getElementById('s2-solar-range')?.addEventListener('input', (e) => {
      bindSolar(Number((e.target as HTMLInputElement).value));
    });

    document.getElementById('s2-batt-dec')?.addEventListener('click', () => {
      this.soundMgr.playClick();
      bindBatt(this.s2BatteryKwh - SOLAR_SPEC.stepBatteryKwh);
    });
    document.getElementById('s2-batt-inc')?.addEventListener('click', () => {
      this.soundMgr.playClick();
      bindBatt(this.s2BatteryKwh + SOLAR_SPEC.stepBatteryKwh);
    });
    document.getElementById('s2-batt-range')?.addEventListener('input', (e) => {
      bindBatt(Number((e.target as HTMLInputElement).value));
    });

    document.getElementById('s2-lock-btn')?.addEventListener('click', () => {
      if (!genOk || !autoOk) {
        this.soundMgr.playError();
        this.mission.applyPenalty(10_000, 6, 'Undersized microgrid spec');
        this.s2Feedback = {
          kind: 'bad',
          text: `Spec Rejected (-$10,000 Redesign Fee, -6 tCO2e). ${
            !genOk ? 'Increase Solar kW so Daily Gen ≥ 240 kWh. ' : ''
          }${!autoOk ? 'Increase Battery kWh so Autonomy ≥ 2.00 days.' : ''}`,
        };
        this.renderStation2();
        return;
      }
      this.soundMgr.playVerify();
      this.mission.completeStation2(
        {
          solarKw: this.s2SolarKw,
          batteryKwh: this.s2BatteryKwh,
          dailyGenerationKwh: Math.round(dailyGen),
          autonomyDays,
          microgridCost: capitalCost,
        },
        costLean
      );
      this.renderStation2();
    });
  }

  // =========================================================================
  // STATION 3: COMMUNITY SURVEY VERIFICATION (STATISTICS)
  // =========================================================================
  private renderStation3(): void {
    const completed = this.mission.isStationCompleted(3);
    if (completed && this.mission.snapshot.station3) {
      const out = this.mission.snapshot.station3;
      this.consoleBody.innerHTML = `
        <div class="feedback-box good">
          <strong>Station 3 Verified!</strong> Weighted community demand and conservative utilization forecast locked.
        </div>
        <div class="kpi-grid">
          <div class="kpi-box ok"><div class="kpi-label">Weighted Demand</div><div class="kpi-val">${out.weightedDemandPct}%</div><div class="kpi-sub">±4.9% Margin of Error</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Conservative Utilization</div><div class="kpi-val">${out.conservativeUtilizationPct}%</div><div class="kpi-sub">Lower-bound forecast</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Projected Base Revenue</div><div class="kpi-val">${fmtMoney(out.annualBaseRevenue)}/yr</div><div class="kpi-sub">Passed to Station 4</div></div>
        </div>
        <div class="console-footer">
          <span style="color:var(--text-muted); font-size:13px;">Ready for 5-Year Break-Even Budget.</span>
          <button class="btn btn-primary" id="s3-next-btn" type="button">Proceed to Station 4 →</button>
        </div>
      `;
      document.getElementById('s3-next-btn')?.addEventListener('click', () => {
        this.soundMgr.playOpen();
        this.mission.focusStation(4);
      });
      return;
    }

    const districtRows = SURVEY_SPEC.districts
      .map(
        (d) => `
        <div style="margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:4px;">
            <span><strong>${d.name}</strong> (${d.popSharePct}% of Town Pop)</span>
            <span style="font-family:var(--font-mono); color:var(--cyan);">${d.yesCount}/${d.surveyed} YES (${d.yesPct}%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${d.yesPct}%; background:linear-gradient(90deg,#06b6d4,#10b981);"></div></div>
        </div>`
      )
      .join('');

    const biasHtml = SURVEY_SPEC.biasOptions
      .map(
        (opt, i) =>
          `<button type="button" class="choice-btn ${
            this.s3BiasIdx === i ? 'selected' : ''
          }" data-bias="${i}">${opt}</button>`
      )
      .join('');

    const weightedHtml = SURVEY_SPEC.weightedOptions
      .map(
        (val) =>
          `<button type="button" class="choice-btn ${
            this.s3Weighted === val ? 'selected' : ''
          }" style="text-align:center; font-family:var(--font-mono); font-weight:700;" data-w="${val}">${val.toFixed(1)}%</button>`
      )
      .join('');

    const consHtml = SURVEY_SPEC.conservativeOptions
      .map(
        (val) =>
          `<button type="button" class="choice-btn ${
            this.s3Conservative === val ? 'selected' : ''
          }" style="text-align:center; font-family:var(--font-mono); font-weight:700;" data-c="${val}">${val}%</button>`
      )
      .join('');

    const fbHtml = this.s3Feedback
      ? `<div class="feedback-box ${this.s3Feedback.kind}">${this.s3Feedback.text}</div>`
      : '';

    this.consoleBody.innerHTML = `
      <div class="sub-card">
        <h3>Resident Demand Survey (n = ${SURVEY_SPEC.totalSample}, Margin of Error ±${SURVEY_SPEC.marginOfErrorPct}%)</h3>
        ${districtRows}
        <div class="quote-box" style="margin-bottom:0; font-size:13px;">
          <strong>Flagged Draft Claim:</strong> "270 of 400 respondents (67.5%) said YES — and since District A reached 80%, we should budget for 80% utilization."
        </div>
      </div>

      <div class="sub-card">
        <h3>1. Identify the Sampling Error in the Raw 67.5% Average</h3>
        <div class="choice-grid">${biasHtml}</div>
      </div>

      <div class="sub-card">
        <h3>2. Calculate Population-Weighted Demand: (60% × 80%) + (40% × 60%)</h3>
        <div class="choice-grid" style="grid-template-columns:repeat(4,1fr);">${weightedHtml}</div>
      </div>

      <div class="sub-card">
        <h3>3. Lock Conservative Utilization Floor (Weighted Demand − 5% Margin of Error)</h3>
        <div class="choice-grid" style="grid-template-columns:repeat(4,1fr);">${consHtml}</div>
      </div>

      ${fbHtml}

      <div class="console-footer">
        <span style="font-size:12px; color:var(--text-muted);">Errors incur -$10,000 polling re-audit & -5 tCO2e.</span>
        <button class="btn btn-primary" id="s3-verify-btn" type="button">Verify Survey Forecast</button>
      </div>
    `;

    this.consoleBody.querySelectorAll<HTMLButtonElement>('[data-bias]').forEach((b) => {
      b.addEventListener('click', () => {
        this.soundMgr.playClick();
        this.s3BiasIdx = Number(b.dataset.bias);
        this.renderStation3();
      });
    });
    this.consoleBody.querySelectorAll<HTMLButtonElement>('[data-w]').forEach((b) => {
      b.addEventListener('click', () => {
        this.soundMgr.playClick();
        this.s3Weighted = Number(b.dataset.w);
        this.renderStation3();
      });
    });
    this.consoleBody.querySelectorAll<HTMLButtonElement>('[data-c]').forEach((b) => {
      b.addEventListener('click', () => {
        this.soundMgr.playClick();
        this.s3Conservative = Number(b.dataset.c);
        this.renderStation3();
      });
    });

    document.getElementById('s3-verify-btn')?.addEventListener('click', () => {
      if (this.s3BiasIdx === null || this.s3Weighted === null || this.s3Conservative === null) {
        this.s3Feedback = {
          kind: 'info',
          text: 'Complete all three statistical verification steps before submitting.',
        };
        this.soundMgr.playClick();
        this.renderStation3();
        return;
      }

      const biasOk = this.s3BiasIdx === SURVEY_SPEC.correctBiasIndex;
      const wOk = this.s3Weighted === SURVEY_SPEC.correctWeighted;
      const cOk = this.s3Conservative === SURVEY_SPEC.correctConservative;

      if (biasOk && wOk && cOk) {
        this.soundMgr.playVerify();
        this.mission.completeStation3({
          weightedDemandPct: 72,
          conservativeUtilizationPct: 67,
          annualBaseRevenue: SURVEY_SPEC.verifiedAnnualRevenue,
        });
        this.renderStation3();
      } else {
        this.soundMgr.playError();
        this.mission.applyPenalty(10_000, 5, 'Survey statistics error');
        const parts: string[] = [];
        if (!biasOk) parts.push('Check how District B (250/400 = 62.5%) was oversampled.');
        if (!wOk) parts.push('Weighted demand: 0.60×80 + 0.40×60 = 48 + 24 = 72.0%.');
        if (!cOk) parts.push('Conservative floor: 72% − 5% = 67%.');
        this.s3Feedback = {
          kind: 'bad',
          text: `Verification Failed (-$10,000, -5 tCO2e). ${parts.join(' ')}`,
        };
        this.renderStation3();
      }
    });
  }

  // =========================================================================
  // STATION 4: 5-YEAR BREAK-EVEN BUDGET (FINANCIAL LITERACY)
  // =========================================================================
  private renderStation4(): void {
    const snap = this.mission.snapshot;
    const completed = this.mission.isStationCompleted(4);
    const microgridCost = snap.station2?.microgridCost ?? 342_000;
    const baseRevenue = snap.station3?.annualBaseRevenue ?? 96_000;

    if (completed && snap.station4) {
      const out = snap.station4;
      this.consoleBody.innerHTML = `
        <div class="feedback-box good">
          <strong>Station 4 Verified!</strong> Certified 5-Year Break-Even Financial Plan locked — debt-free by Year 5.
        </div>
        <div class="kpi-grid">
          <div class="kpi-box ok"><div class="kpi-label">Reserve Allocated</div><div class="kpi-val">${fmtMoney(out.reserveAllocated)}</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Year-5 Cumulative Net</div><div class="kpi-val">${fmtMoney(out.year5NetCash)}</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Year-5 Debt Remaining</div><div class="kpi-val">$0</div><div class="kpi-sub">100% Debt-Free Launch</div></div>
        </div>
        <div class="console-footer">
          <span style="color:var(--text-muted); font-size:13px;">Ready for Final Executive Launch Memo.</span>
          <button class="btn btn-primary" id="s4-next-btn" type="button">Proceed to Station 5 →</button>
        </div>
      `;
      document.getElementById('s4-next-btn')?.addEventListener('click', () => {
        this.soundMgr.playOpen();
        this.mission.focusStation(5);
      });
      return;
    }

    const maxReserve = Math.max(0, Math.floor(snap.funds / 10_000) * 10_000);
    if (this.s4Reserve > maxReserve) this.s4Reserve = maxReserve;

    const feeObj = BUDGET_SPEC.feeTiers.find((f) => f.id === this.s4FeeTier)!;
    const omObj = BUDGET_SPEC.omPrograms.find((o) => o.id === this.s4OmProgram)!;

    const upfrontCapital = microgridCost + omObj.setupCost;
    const upfrontFunding = BUDGET_SPEC.stateCleanGrant + this.s4Reserve + this.s4Bond;
    const year0Net = upfrontFunding - upfrontCapital;

    const annualRev = baseRevenue + feeObj.annualBonus;
    const annualOm = omObj.annualOm;
    const annualBondPay = Math.round((this.s4Bond * BUDGET_SPEC.bondInterestMultiplier) / 5);

    const rows: { year: string; rev: number; exp: number; net: number; cum: number }[] = [];
    let cum = year0Net;
    rows.push({
      year: 'Yr 0 (Build)',
      rev: upfrontFunding,
      exp: upfrontCapital,
      net: year0Net,
      cum,
    });
    for (let y = 1; y <= 5; y++) {
      const extraRepair = y === 4 ? omObj.year4Penalty : 0;
      const exp = annualOm + annualBondPay + extraRepair;
      const net = annualRev - exp;
      cum += net;
      rows.push({ year: `Year ${y}`, rev: annualRev, exp, net, cum });
    }

    const y0Ok = year0Net >= 0;
    const y5Ok = cum >= 0;
    const canCertify = y0Ok && y5Ok;

    const feeBtns = BUDGET_SPEC.feeTiers
      .map(
        (f) =>
          `<button type="button" class="choice-btn ${
            this.s4FeeTier === f.id ? 'selected' : ''
          }" data-fee="${f.id}"><strong>${f.label}</strong><div style="font-size:12px; color:var(--text-muted);">${f.note}</div></button>`
      )
      .join('');

    const omBtns = BUDGET_SPEC.omPrograms
      .map(
        (o) =>
          `<button type="button" class="choice-btn ${
            this.s4OmProgram === o.id ? 'selected' : ''
          }" data-om="${o.id}"><strong>${o.label}</strong><div style="font-size:12px; color:var(--text-muted);">${o.note}</div></button>`
      )
      .join('');

    const ledgerHtml = rows
      .map(
        (r) => `
        <tr>
          <td>${r.year}</td>
          <td style="color:#6ee7b7;">${fmtMoney(r.rev)}</td>
          <td style="color:#fda4af;">${fmtMoney(r.exp)}</td>
          <td style="color:${r.net >= 0 ? '#6ee7b7' : '#fda4af'};">${fmtMoney(r.net)}</td>
          <td style="font-weight:700; color:${r.cum >= 0 ? '#22d3ee' : '#f43f5e'};">${fmtMoney(r.cum)}</td>
        </tr>`
      )
      .join('');

    const fbHtml = this.s4Feedback
      ? `<div class="feedback-box ${this.s4Feedback.kind}">${this.s4Feedback.text}</div>`
      : '';

    this.consoleBody.innerHTML = `
      <div class="handoff-strip">
        <span class="handoff-item">From St. 2 → Microgrid Cost: <strong>${fmtMoney(microgridCost)}</strong></span>
        <span class="handoff-item">• From St. 3 → Base Revenue: <strong>${fmtMoney(baseRevenue)}/yr</strong></span>
        <span class="handoff-item">• State Clean Grant: <strong>${fmtMoney(BUDGET_SPEC.stateCleanGrant)}</strong></span>
      </div>

      <div class="sub-card">
        <h3>Upfront Financing & 5-Year Operating Levers</h3>
        <div class="slider-row">
          <div class="slider-head">
            <span><strong>Civic Reserve Allocation</strong> (Available: ${fmtMoney(snap.funds)})</span>
            <span style="font-family:var(--font-mono); color:var(--cyan); font-weight:700;">${fmtMoney(this.s4Reserve)}</span>
          </div>
          <div class="slider-controls">
            <button type="button" class="step-btn" id="s4-res-dec">-</button>
            <input type="range" id="s4-res-range" min="0" max="${maxReserve}" step="10000" value="${this.s4Reserve}" />
            <button type="button" class="step-btn" id="s4-res-inc">+</button>
          </div>
        </div>

        <div class="slider-row">
          <div class="slider-head">
            <span><strong>5-Yr Green Municipal Bond</strong> (Repaid by Yr 5: ${fmtMoney(annualBondPay)}/yr)</span>
            <span style="font-family:var(--font-mono); color:var(--amber); font-weight:700;">${fmtMoney(this.s4Bond)}</span>
          </div>
          <div class="slider-controls">
            <button type="button" class="step-btn" id="s4-bond-dec">-</button>
            <input type="range" id="s4-bond-range" min="0" max="180000" step="10000" value="${this.s4Bond}" />
            <button type="button" class="step-btn" id="s4-bond-inc">+</button>
          </div>
        </div>

        <div style="margin-bottom:10px;">
          <div style="font-size:12px; font-weight:700; color:var(--cyan); margin-bottom:6px; text-transform:uppercase;">Community User Fee Tier</div>
          <div class="choice-grid">${feeBtns}</div>
        </div>

        <div>
          <div style="font-size:12px; font-weight:700; color:var(--cyan); margin-bottom:6px; text-transform:uppercase;">Operations & Maintenance Program</div>
          <div class="choice-grid">${omBtns}</div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-box ${y0Ok ? 'ok' : 'err'}">
          <div class="kpi-label">Year-0 Build Balance</div>
          <div class="kpi-val">${fmtMoney(year0Net)}</div>
          <div class="kpi-sub">${y0Ok ? '✓ Fully funded' : '✗ Shortfall — raise Reserve or Bond'}</div>
        </div>
        <div class="kpi-box ${y5Ok ? 'ok' : 'err'}">
          <div class="kpi-label">Year-5 Cumulative Net</div>
          <div class="kpi-val">${fmtMoney(cum)}</div>
          <div class="kpi-sub">${y5Ok ? '✓ Break-even achieved' : '✗ Deficit by Year 5'}</div>
        </div>
        <div class="kpi-box ok">
          <div class="kpi-label">Year-5 Debt Remaining</div>
          <div class="kpi-val">$0</div>
          <div class="kpi-sub">5-yr amortized bond cleared</div>
        </div>
      </div>

      <div class="sub-card" style="overflow-x:auto;">
        <h3>5-Year Cash Flow Ledger</h3>
        <table class="ledger-table">
          <thead><tr><th>Period</th><th>Inflow</th><th>Outflow</th><th>Net Flow</th><th>Cumulative</th></tr></thead>
          <tbody>${ledgerHtml}</tbody>
        </table>
      </div>

      ${fbHtml}

      <div class="console-footer">
        <span style="font-size:12px; color:var(--text-muted);">Goal: Year-0 Balance ≥ $0 and Year-5 Cumulative Net ≥ $0, debt-free.</span>
        <button class="btn btn-primary" id="s4-certify-btn" type="button">Certify 5-Year Budget</button>
      </div>
    `;

    const setRes = (v: number) => {
      this.s4Reserve = Math.max(0, Math.min(maxReserve, v));
      this.s4Feedback = null;
      this.renderStation4();
    };
    const setBond = (v: number) => {
      this.s4Bond = Math.max(0, Math.min(180_000, v));
      this.s4Feedback = null;
      this.renderStation4();
    };

    document.getElementById('s4-res-dec')?.addEventListener('click', () => {
      this.soundMgr.playClick();
      setRes(this.s4Reserve - 10_000);
    });
    document.getElementById('s4-res-inc')?.addEventListener('click', () => {
      this.soundMgr.playClick();
      setRes(this.s4Reserve + 10_000);
    });
    document.getElementById('s4-res-range')?.addEventListener('input', (e) => {
      setRes(Number((e.target as HTMLInputElement).value));
    });

    document.getElementById('s4-bond-dec')?.addEventListener('click', () => {
      this.soundMgr.playClick();
      setBond(this.s4Bond - 10_000);
    });
    document.getElementById('s4-bond-inc')?.addEventListener('click', () => {
      this.soundMgr.playClick();
      setBond(this.s4Bond + 10_000);
    });
    document.getElementById('s4-bond-range')?.addEventListener('input', (e) => {
      setBond(Number((e.target as HTMLInputElement).value));
    });

    this.consoleBody.querySelectorAll<HTMLButtonElement>('[data-fee]').forEach((b) => {
      b.addEventListener('click', () => {
        this.soundMgr.playClick();
        this.s4FeeTier = b.dataset.fee as 'low' | 'balanced' | 'premium';
        this.s4Feedback = null;
        this.renderStation4();
      });
    });

    this.consoleBody.querySelectorAll<HTMLButtonElement>('[data-om]').forEach((b) => {
      b.addEventListener('click', () => {
        this.soundMgr.playClick();
        this.s4OmProgram = b.dataset.om as 'standard' | 'smart' | 'deferred';
        this.s4Feedback = null;
        this.renderStation4();
      });
    });

    document.getElementById('s4-certify-btn')?.addEventListener('click', () => {
      if (!canCertify) {
        this.soundMgr.playError();
        this.mission.applyPenalty(8_000, 4, 'Unbalanced 5-Year Budget submission');
        this.s4Feedback = {
          kind: 'bad',
          text: `Budget Rejected (-$8,000 Advisory Fee, -4 tCO2e). ${
            !y0Ok ? 'Year-0 construction has a funding gap — increase Civic Reserve or Bond. ' : ''
          }${!y5Ok ? 'Year-5 cumulative net is negative — reduce bond interest or optimize O&M/fees.' : ''}`,
        };
        this.renderStation4();
        return;
      }
      this.soundMgr.playVerify();
      this.mission.completeStation4(
        {
          reserveAllocated: this.s4Reserve,
          bondPrincipal: this.s4Bond,
          feeTierId: this.s4FeeTier,
          omProgramId: this.s4OmProgram,
          year5NetCash: cum,
          year5DebtRemaining: 0,
          annualRevenue: annualRev,
        },
        feeObj.carbonDelta + omObj.carbonDelta
      );
      this.renderStation4();
    });
  }

  // =========================================================================
  // STATION 5: EXECUTIVE LAUNCH MEMO (SYNTHESIS)
  // =========================================================================
  private renderStation5(): void {
    const snap = this.mission.snapshot;
    const s1 = snap.station1;
    const s2 = snap.station2;
    const s3 = snap.station3;
    const s4 = snap.station4;

    const correctCarbon = `${s1?.carbonTargetTco2 ?? 140} tCO2e/yr (5.0 sun hrs/day)`;
    const correctMicrogrid = `${s2?.solarKw ?? 60} kW Solar + ${s2?.batteryKwh ?? 600} kWh Battery (${fmtMoney(s2?.microgridCost ?? 342_000)})`;
    const correctSurvey = `${s3?.conservativeUtilizationPct ?? 67}% conservative utilization (${fmtMoney(s3?.annualBaseRevenue ?? 96_000)}/yr base)`;
    const correctBudget = `${fmtMoney(s4?.year5NetCash ?? 0)} Yr-5 Net Cash, $0 Debt`;

    const slotDefs = [
      {
        key: 'carbon',
        label: '1. Environmental Brief Output (Station 1)',
        correct: correctCarbon,
        options: [
          correctCarbon,
          '250 tCO2e/yr (7.8 July peak sun hrs/day)',
          '60 tCO2e/yr (unverified anecdotal estimate)',
        ],
      },
      {
        key: 'microgrid',
        label: '2. Microgrid Engineering Spec (Station 2)',
        correct: correctMicrogrid,
        options: [
          '40 kW Solar + 350 kWh Battery ($210,500)',
          correctMicrogrid,
          '120 kW Diesel Generator + 200 kWh Battery ($190,000)',
        ],
      },
      {
        key: 'survey',
        label: '3. Validated Community Demand (Station 3)',
        correct: correctSurvey,
        options: [
          '80% raw District-A utilization ($140,000/yr)',
          '52% unadjusted survey average ($62,000/yr)',
          correctSurvey,
        ],
      },
      {
        key: 'budget',
        label: '4. Certified 5-Year Financial Plan (Station 4)',
        correct: correctBudget,
        options: [
          correctBudget,
          '-$45,000 Yr-5 Deficit with $120,000 unpaid bond',
          'Deferred maintenance with unbudgeted Yr-4 shortfall',
        ],
      },
    ];

    const slotsHtml = slotDefs
      .map((slot) => {
        const optsHtml = slot.options
          .map(
            (opt) =>
              `<button type="button" class="choice-btn ${
                this.s5Slots[slot.key] === opt ? 'selected' : ''
              }" data-skey="${slot.key}" data-sval="${encodeURIComponent(opt)}">${opt}</button>`
          )
          .join('');
        return `
          <div class="sub-card">
            <h3>${slot.label}</h3>
            <div class="choice-grid">${optsHtml}</div>
          </div>`;
      })
      .join('');

    const recHtml = MEMO_RECOMMENDATIONS.map(
      (r) =>
        `<button type="button" class="choice-btn ${
          this.s5Slots.rec === r.id ? 'selected' : ''
        }" data-rec="${r.id}">${r.text}</button>`
    ).join('');

    const fbHtml = this.s5Feedback
      ? `<div class="feedback-box ${this.s5Feedback.kind}">${this.s5Feedback.text}</div>`
      : '';

    this.consoleBody.innerHTML = `
      <div class="handoff-strip">
        <span class="handoff-item">Final Synthesis → Assemble verified outputs from Stations 1–4 and present to City Council.</span>
      </div>

      ${slotsHtml}

      <div class="sub-card">
        <h3>5. Executive Closing Recommendation</h3>
        <div class="choice-grid" style="grid-template-columns:1fr;">${recHtml}</div>
      </div>

      ${fbHtml}

      <div class="console-footer">
        <span style="font-size:12px; color:var(--text-muted);">Submitting a spotless memo triggers the Community Hub Ribbon-Cutting!</span>
        <button class="btn btn-amber" id="s5-launch-btn" type="button">Submit Memo & Launch Hub</button>
      </div>
    `;

    this.consoleBody.querySelectorAll<HTMLButtonElement>('[data-skey]').forEach((b) => {
      b.addEventListener('click', () => {
        this.soundMgr.playClick();
        const k = b.dataset.skey!;
        this.s5Slots[k] = decodeURIComponent(b.dataset.sval!);
        this.s5Feedback = null;
        this.renderStation5();
      });
    });

    this.consoleBody.querySelectorAll<HTMLButtonElement>('[data-rec]').forEach((b) => {
      b.addEventListener('click', () => {
        this.soundMgr.playClick();
        this.s5Slots.rec = b.dataset.rec!;
        this.s5Feedback = null;
        this.renderStation5();
      });
    });

    document.getElementById('s5-launch-btn')?.addEventListener('click', () => {
      const missing = Object.values(this.s5Slots).some((v) => !v);
      if (missing) {
        this.soundMgr.playClick();
        this.s5Feedback = {
          kind: 'info',
          text: 'Select all 4 verified station outputs and a closing recommendation before submitting.',
        };
        this.renderStation5();
        return;
      }

      const wrongSlots: string[] = [];
      for (const slot of slotDefs) {
        if (this.s5Slots[slot.key] !== slot.correct) {
          wrongSlots.push(slot.label.split('.')[0]);
        }
      }
      const bestRec = MEMO_RECOMMENDATIONS.find((r) => r.isBest)!;
      if (this.s5Slots.rec !== bestRec.id) {
        wrongSlots.push('5 (Closing Recommendation)');
      }

      if (wrongSlots.length > 0) {
        this.soundMgr.playError();
        this.mission.applyPenalty(10_000, 5, 'Executive Memo discrepancy');
        this.s5Feedback = {
          kind: 'bad',
          text: `Memo Returned by Council (-$10,000, -5 tCO2e). Re-check section(s): ${wrongSlots.join(', ')} to match your verified station outputs.`,
        };
        this.renderStation5();
        return;
      }

      this.soundMgr.playVerify();
      this.mission.completeStation5(bestRec.id);
    });
  }

  // =========================================================================
  // VICTORY / RIBBON-CUTTING SUMMARY MODAL
  // =========================================================================
  private renderVictoryModal(): void {
    const snap = this.mission.snapshot;
    const grade = snap.station5?.grade ?? 'A';
    const badge = document.getElementById('victory-grade')!;
    badge.textContent = grade;
    badge.className = `grade-badge grade-${grade}`;

    const carbonNeutral = snap.carbonCredits >= CARBON_NEUTRAL_THRESHOLD;
    document.getElementById('victory-headline')!.textContent =
      grade === 'S'
        ? 'Flagship Distinction: Hub Launched!'
        : 'Oakridge Community Hub Launched!';
    document.getElementById('victory-sub')!.textContent = carbonNeutral
      ? 'The sustainable community hub opened debt-free and certified carbon-neutral.'
      : 'The community hub launched debt-free! Tighter auditing next run will maximize carbon offset.';

    document.getElementById('victory-kpis')!.innerHTML = `
      <div class="kpi-box ok"><div class="kpi-label">Remaining Funds</div><div class="kpi-val">${fmtMoney(snap.funds)}</div></div>
      <div class="kpi-box ${carbonNeutral ? 'ok' : 'warn'}"><div class="kpi-label">Net Carbon Offset</div><div class="kpi-val">${snap.carbonCredits} tCO2e</div></div>
      <div class="kpi-box ok"><div class="kpi-label">Audit Mistakes</div><div class="kpi-val">${snap.mistakes}</div></div>
      <div class="kpi-box ok"><div class="kpi-label">Final Score</div><div class="kpi-val">${snap.score}</div></div>
    `;

    document.getElementById('victory-summary')!.innerHTML = `
      <div>• <strong>Station 1:</strong> ${snap.station1?.siteClearance ?? 'Approved'} (${snap.station1?.carbonTargetTco2 ?? 140} tCO2e/yr target)</div>
      <div>• <strong>Station 2:</strong> ${snap.station2?.solarKw ?? 60} kW Solar + ${snap.station2?.batteryKwh ?? 600} kWh Battery (${fmtMoney(snap.station2?.microgridCost ?? 342_000)})</div>
      <div>• <strong>Station 3:</strong> ${snap.station3?.weightedDemandPct ?? 72}% Weighted Demand → ${snap.station3?.conservativeUtilizationPct ?? 67}% Conservative Utilization</div>
      <div>• <strong>Station 4:</strong> 5-Year Net Cash ${fmtMoney(snap.station4?.year5NetCash ?? 0)} — <strong>$0 Remaining Debt</strong></div>
    `;
  }
}
