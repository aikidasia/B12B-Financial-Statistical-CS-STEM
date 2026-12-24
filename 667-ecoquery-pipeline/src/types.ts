export type TableId = 'species_sightings' | 'parks_boundaries' | 'predator_logs';

export type CellValue = string | number | boolean;
export type DataRow = Record<string, CellValue>;

export interface DataTable {
  id: TableId;
  title: string;
  shortName: string;
  accentColor: string;
  primaryKey: string;
  foreignKey?: string;
  columns: string[];
  rows: DataRow[];
}

export type BlockCategory = 'JOIN' | 'WHERE' | 'GROUP' | 'ORDER' | 'SELECT';

export type WhereCombinator = 'WHERE' | 'AND' | 'OR';
export type CompareOp = '=' | '!=' | '>=' | '<=' | '>' | '<';

export interface QueryBlock {
  id: string;
  category: BlockCategory;
  label: string;
  sublabel: string;
  // JOIN params
  joinTable?: TableId;
  joinKey?: string;
  // WHERE params
  combinator?: WhereCombinator;
  negate?: boolean;
  column?: string;
  operator?: CompareOp;
  value?: CellValue;
  requiredTable?: TableId;
  // GROUP BY params
  groupByColumn?: string;
  aggFunc?: 'SUM' | 'COUNT';
  aggColumn?: string;
  aggAlias?: string;
  // ORDER BY params
  orderByColumn?: string;
  orderDir?: 'ASC' | 'DESC';
  // SELECT params
  selectColumns?: string[];
  // Hint metadata
  isDistractor?: boolean;
}

export interface SafetyNetError {
  blockIndex: number;
  blockId: string;
  title: string;
  message: string;
  fixHint: string;
  canAutoReorder?: boolean;
  suggestedOrder?: string[];
}

export interface PipelineStepResult {
  block: QueryBlock;
  inputCount: number;
  outputCount: number;
  columns: string[];
  error?: SafetyNetError;
}

export interface PipelineEvaluation {
  rows: DataRow[];
  columns: string[];
  joinedTables: TableId[];
  steps: PipelineStepResult[];
  error: SafetyNetError | null;
  totalSourceRows: number;
  matchesTarget: boolean;
  progressHint: string;
}

export interface ChallengeChartConfig {
  type: 'bar' | 'donut';
  title: string;
  subtitle: string;
  labelColumn: string;
  valueColumn: string;
  unit: string;
  insight: string;
}

export interface Challenge {
  id: string;
  number: number;
  title: string;
  badge: string;
  question: string;
  objectiveSummary: string;
  baseTable: TableId;
  availableTables: TableId[];
  blocks: QueryBlock[];
  // Target verification
  requiredCategories: BlockCategory[];
  targetColumns: string[];
  targetRowCount: number;
  validateResult: (rows: DataRow[], columns: string[], joinedTables: TableId[]) => boolean;
  chart: ChallengeChartConfig;
  stampLabel: string;
  conservationNote: string;
}

export interface SavedProgress {
  schemaVersion: number;
  completedChallengeIds: string[];
  currentChallengeIndex: number;
  score: number;
}

export interface GameStateSnapshot {
  screen: 'title' | 'playing' | 'report' | 'gameover';
  score: number;
  lives: number;
  challengeIndex: number;
  challengeId: string;
  completedCount: number;
  pipelineBlockIds: string[];
  resultRowCount: number;
  hasError: boolean;
  isSolved: boolean;
  muted: boolean;
  player: { x: number; y: number };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  snapBlock(blockId: string): boolean;
  removeBlockAt(index: number): void;
  undo(): void;
  clearPipeline(): void;
  selectChallenge(index: number): void;
  submitReport(): boolean;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
