export type ScreenName = 'title' | 'playing' | 'gameover';

export type QuestionKind = 'variable-tag' | 'trend-interpolate' | 'flawed-conclusion';

export type MarkerShape = 'circle' | 'square' | 'triangle' | 'diamond';

export interface DataPoint {
  x: number;
  y: number;
}

export interface GraphSeries {
  label: string;
  color: string;
  marker: MarkerShape;
  points: DataPoint[];
}

export interface GraphFigure {
  kind: 'graph';
  title: string;
  xLabel: string;
  xUnit: string;
  yLabel: string;
  yUnit: string;
  xMin: number;
  xMax: number;
  xStep: number;
  yMin: number;
  yMax: number;
  yStep: number;
  xDecimals?: number;
  yDecimals?: number;
  series: GraphSeries[];
}

export interface TableFigure {
  kind: 'table';
  title: string;
  headers: string[];
  rows: string[][];
}

export interface DossierQuestion {
  id: string;
  kind: QuestionKind;
  promptHtml: string;
  choices: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  /** Optional direct axis-label tagging metadata for variable-tag questions */
  axisFigure?: 1 | 2;
  axisChoices?: {
    xChoiceIndex: number;
    yChoiceIndex: number;
  };
}

export interface Dossier {
  id: string;
  code: string;
  discipline: string;
  title: string;
  brief: string;
  figure1: GraphFigure;
  figure2: GraphFigure | TableFigure;
  questions: DossierQuestion[];
}

export interface SkillTally {
  correct: number;
  total: number;
}

export interface PersistentRecord {
  bestScore: number;
  bestAccuracy: number;
  sprintsCompleted: number;
}

export interface GameStateSnapshot {
  screen: ScreenName;
  score: number;
  bestScore: number;
  streak: number;
  bestStreak: number;
  accuracy: number;
  lives: number;
  dossierIndex: number;
  dossierCount: number;
  questionIndex: number;
  totalQuestions: number;
  timeRemaining: number;
  phase: 'answering' | 'confirming' | 'feedback';
  timeouts: number;
  player: {
    x: number;
    y: number;
    activeFigure: 1 | 2;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startSprint(): void;
  selectChoice(index: number): void;
  toggleMute(): boolean;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
