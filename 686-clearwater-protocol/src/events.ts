import EventEmitter from 'eventemitter3';
import type { PlantSnapshot, StageId } from './types';

export interface GameEvents {
  'state:changed': (snapshot: PlantSnapshot) => void;
  'stage:selected': (stage: StageId | null) => void;
  'toast': (payload: { text: string; tone: 'info' | 'ok' | 'warn' | 'bad' }) => void;
  'vfx:dose': (stage: StageId, colorHex: number) => void;
  'vfx:release': (success: boolean) => void;
  'vfx:backwash': () => void;
  'sfx': (key: string) => void;
}

export const bus = new EventEmitter<GameEvents>();
