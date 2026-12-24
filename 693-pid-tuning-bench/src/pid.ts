import { OscSample, PathPoint, PidGains, SimMetrics, TrackConfig, WaveStatus } from './types';
import { GAIN_LIMITS } from './tracks';

const MAX_OSC_SAMPLES = 300;
const MAX_PATH_POINTS = 260;
const MAX_Y = 112;

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export class PidSimulation {
  track: TrackConfig;
  gains: PidGains;

  x = 0;
  y = 0;
  vy = 0;
  angle = 0;
  integral = 0;
  prevError = 0;
  prevTargetY = 0;
  effectiveControl = 0;

  oscEnergy = 0;
  peakOvershootPct = 0;
  lastStepSize = 52;
  lastStepSign = 1;
  maxOvershootPx = 0;

  lockSec = 0;
  stepGraceSec = 0;
  elapsedSec = 0;
  passed = false;

  uP = 0;
  uI = 0;
  uD = 0;
  uTotal = 0;
  status: WaveStatus = 'settling';

  oscSamples: OscSample[] = [];
  pathPoints: PathPoint[] = [];

  private sampleAccum = 0;
  private pathAccum = 0;
  private prevErrorSign = 0;

  constructor(track: TrackConfig, gains?: PidGains) {
    this.track = track;
    this.gains = gains ? { ...gains } : { ...track.initialGains };
    this.reset();
  }

  setTrack(track: TrackConfig, gains?: PidGains): void {
    this.track = track;
    this.gains = gains ? { ...gains } : { ...track.initialGains };
    this.reset();
  }

  setGains(partial: Partial<PidGains>): void {
    if (partial.p !== undefined && Number.isFinite(partial.p)) {
      this.gains.p = clamp(partial.p, GAIN_LIMITS.p.min, GAIN_LIMITS.p.max);
    }
    if (partial.i !== undefined && Number.isFinite(partial.i)) {
      this.gains.i = clamp(partial.i, GAIN_LIMITS.i.min, GAIN_LIMITS.i.max);
    }
    if (partial.d !== undefined && Number.isFinite(partial.d)) {
      this.gains.d = clamp(partial.d, GAIN_LIMITS.d.min, GAIN_LIMITS.d.max);
    }
  }

  reset(): void {
    this.x = 0;
    this.y = this.track.targetYAt(0);
    this.vy = 0;
    this.angle = 0;
    this.integral = 0;
    this.prevError = 0;
    this.prevTargetY = this.y;
    this.effectiveControl = 0;

    this.oscEnergy = 0;
    this.peakOvershootPct = 0;
    this.lastStepSize = 52;
    this.lastStepSign = 1;
    this.maxOvershootPx = 0;

    this.lockSec = 0;
    this.stepGraceSec = 0;
    this.elapsedSec = 0;
    this.passed = false;

    this.uP = 0;
    this.uI = 0;
    this.uD = 0;
    this.uTotal = 0;
    this.status = 'settling';

    this.oscSamples = [];
    this.pathPoints = [];
    this.sampleAccum = 0;
    this.pathAccum = 0;
    this.prevErrorSign = 0;

    // Seed initial path point
    this.pathPoints.push({
      x: this.x,
      y: this.y,
      targetY: this.y,
      status: 'settled',
    });
  }

  step(dtRaw: number, canWin = true): { justPassed: boolean; enteredSlick: boolean; oscAlert: boolean } {
    const dt = Math.min(Math.max(dtRaw, 0), 0.05);
    if (dt <= 0) return { justPassed: false, enteredSlick: false, oscAlert: false };

    const prevOnSlick = this.track.frictionAt(this.x) < 0.6;

    // Advance forward along test track
    this.x += this.track.forwardSpeed * dt;
    this.elapsedSec += dt;

    const targetY = this.track.targetYAt(this.x);
    const targetDelta = targetY - this.prevTargetY;
    const rawTargetVy = targetDelta / dt;

    // Detect sharp step transition for overshoot & brief grace tracking
    if (Math.abs(targetDelta) > 16) {
      this.lastStepSize = Math.max(24, Math.abs(targetDelta));
      this.lastStepSign = Math.sign(targetDelta);
      this.maxOvershootPx = 0;
      this.stepGraceSec = 0.68;
      // Ignore step-edge sign flip as an oscillation crossing
      this.prevErrorSign = Math.sign(targetY - this.y);
    }
    this.prevTargetY = targetY;

    const error = targetY - this.y;
    const friction = this.track.frictionAt(this.x);
    const onSlick = friction < 0.6;
    const enteredSlick = !prevOnSlick && onSlick;
    const disturbance = this.track.disturbanceAt(this.x);

    // PID Computation (calibrated so P~4.5, D~3.0 achieves critical damping zeta ~ 1.0)
    const kpScale = 22.0;
    const kiScale = 18.0;
    const kdScale = 6.8;

    // Anti-windup integral clamping
    this.integral = clamp(this.integral + error * dt, -140, 140);
    if (this.gains.i <= 0.001) {
      this.integral *= Math.max(0, 1 - dt * 6);
    }

    // Derivative on measurement + clamped target velocity (avoids infinite derivative kick on step edges)
    const clampedTargetVy = clamp(rawTargetVy, -90, 90);
    const errorRate = clampedTargetVy * 0.25 - this.vy;

    this.uP = this.gains.p * kpScale * error;
    this.uI = this.gains.i * kiScale * this.integral;
    this.uD = this.gains.d * kdScale * errorRate;
    this.uTotal = clamp(this.uP + this.uI + this.uD, -3200, 3200);

    // Wheel-floor traction & tire slip lag
    // On normal floor, tires transmit steering quickly; on slick patches grip drops and steering lags/slides!
    const gripResponseRate = onSlick ? 4.2 : 26.0;
    const tractionMult = onSlick ? 0.44 : 1.0;
    this.effectiveControl += (this.uTotal * tractionMult - this.effectiveControl) * Math.min(1, gripResponseRate * dt);

    // On slick patches, excessive steering command causes tire breakaway slip perturbation
    let slipKick = 0;
    if (onSlick && Math.abs(this.uTotal) > 380) {
      slipKick = Math.sin(this.elapsedSec * 19.0) * (Math.abs(this.uTotal) - 380) * 0.32;
    }

    // Lateral damping is intentionally low so Derivative (D) is clearly required to stop ringing
    const naturalDrag = onSlick ? 0.14 : 0.72;
    const ay = this.effectiveControl + disturbance + slipKick - this.vy * naturalDrag;

    this.vy += ay * dt;
    this.vy = clamp(this.vy, -520, 520);
    this.y += this.vy * dt;

    // Soft track wall bumpers (keeps robot inside test lane)
    if (this.y > MAX_Y) {
      this.y = MAX_Y;
      this.vy = -Math.abs(this.vy) * 0.45;
      this.oscEnergy = Math.min(1.5, this.oscEnergy + 0.35);
    } else if (this.y < -MAX_Y) {
      this.y = -MAX_Y;
      this.vy = Math.abs(this.vy) * 0.45;
      this.oscEnergy = Math.min(1.5, this.oscEnergy + 0.35);
    }

    // Visual heading angle from velocity vector
    const desiredAngle = clamp(Math.atan2(this.vy, this.track.forwardSpeed), -0.72, 0.72);
    this.angle += (desiredAngle - this.angle) * Math.min(1, 14 * dt);

    // Oscillation & overshoot analysis
    const errSign = Math.abs(error) > 4 ? Math.sign(error) : 0;
    let oscAlert = false;
    if (errSign !== 0 && this.prevErrorSign !== 0 && errSign !== this.prevErrorSign && this.stepGraceSec <= 0.15) {
      // Zero crossing with velocity indicates overshoot/oscillation
      const crossingBoost = clamp(Math.abs(this.vy) / 140, 0.14, 0.65);
      this.oscEnergy = Math.min(1.5, this.oscEnergy + crossingBoost);
      if (this.oscEnergy > 0.75) {
        oscAlert = true;
      }
    }
    if (errSign !== 0) {
      this.prevErrorSign = errSign;
    }
    // Faster decay when tracking calmly inside tolerance
    const oscDecay = Math.abs(error) <= this.track.tolerancePx && Math.abs(this.vy) < 40 ? 1.15 : 0.48;
    this.oscEnergy = Math.max(0, this.oscEnergy - dt * oscDecay);

    // Overshoot past target after a step
    const overshootSigned = -error * this.lastStepSign;
    if (overshootSigned > this.maxOvershootPx && this.elapsedSec > 0.4) {
      this.maxOvershootPx = overshootSigned;
    }
    this.peakOvershootPct = clamp((this.maxOvershootPx / this.lastStepSize) * 100, 0, 199);

    // Classify status for oscilloscope & path color
    const absErr = Math.abs(error);
    const tol = this.track.tolerancePx;
    if ((absErr > tol * 2.6 && this.stepGraceSec <= 0.1) || this.oscEnergy > 0.62 || (onSlick && Math.abs(this.vy) > 135)) {
      this.status = 'oscillating';
    } else if (absErr <= tol && Math.abs(this.vy) < 62 && this.oscEnergy < 0.32) {
      this.status = 'settled';
    } else {
      this.status = 'settling';
    }

    // Stability lock progress
    if (this.stepGraceSec > 0) {
      this.stepGraceSec = Math.max(0, this.stepGraceSec - dt);
    }

    let justPassed = false;
    if (canWin && !this.passed && this.elapsedSec > 0.6) {
      if (this.status === 'settled') {
        this.lockSec = Math.min(this.track.requiredLockSec, this.lockSec + dt);
      } else if (this.stepGraceSec <= 0) {
        const drainRate = this.status === 'oscillating' ? 1.4 : 0.45;
        this.lockSec = Math.max(0, this.lockSec - dt * drainRate);
      }
      if (this.lockSec >= this.track.requiredLockSec) {
        this.passed = true;
        justPassed = true;
      }
    }

    // Record oscilloscope & path samples at ~60 Hz
    this.sampleAccum += dt;
    if (this.sampleAccum >= 0.016) {
      this.sampleAccum = 0;
      this.oscSamples.push({
        t: this.elapsedSec,
        error,
        status: this.status,
        onSlick,
      });
      if (this.oscSamples.length > MAX_OSC_SAMPLES) {
        this.oscSamples.shift();
      }
    }

    this.pathAccum += dt;
    if (this.pathAccum >= 0.016) {
      this.pathAccum = 0;
      this.pathPoints.push({
        x: this.x,
        y: this.y,
        targetY,
        status: this.status,
      });
      if (this.pathPoints.length > MAX_PATH_POINTS) {
        this.pathPoints.shift();
      }
    }

    this.prevError = error;
    return { justPassed, enteredSlick, oscAlert };
  }

  getMetrics(): SimMetrics {
    const targetY = this.track.targetYAt(this.x);
    const friction = this.track.frictionAt(this.x);
    return {
      x: this.x,
      y: this.y,
      vy: this.vy,
      angle: this.angle,
      targetY,
      error: targetY - this.y,
      uP: this.uP,
      uI: this.uI,
      uD: this.uD,
      uTotal: this.uTotal,
      friction,
      onSlick: friction < 0.6,
      disturbance: this.track.disturbanceAt(this.x),
      status: this.status,
      oscEnergy: this.oscEnergy,
      peakOvershootPct: this.peakOvershootPct,
      lockSec: this.lockSec,
      lockProgress: clamp(this.lockSec / this.track.requiredLockSec, 0, 1),
      elapsedSec: this.elapsedSec,
      passed: this.passed,
    };
  }

  computeGrade(): 'S' | 'A' | 'B' {
    if (this.peakOvershootPct < 14 && this.elapsedSec < 12) return 'S';
    if (this.peakOvershootPct < 30 && this.elapsedSec < 22) return 'A';
    return 'B';
  }
}
