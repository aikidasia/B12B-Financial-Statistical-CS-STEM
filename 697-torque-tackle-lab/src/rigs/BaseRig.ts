import type { ChallengeDef, RigTestResult, TelemetryData } from '../types';

export interface BaseRig {
  readonly discipline: ChallengeDef['discipline'];
  readonly isJammed: boolean;
  mount(challenge: ChallengeDef, width: number, height: number): void;
  resize(width: number, height: number): void;
  update(dt: number): void;
  getTelemetry(): TelemetryData;
  buildControls(container: HTMLElement, onChange: () => void): void;
  test(): RigTestResult;
  reset(): void;
  destroy(): void;
}
