import type { AlgoId, ManualPhase, ManualPrompt, ManualSnapshot } from '../types';
import { generateDataset } from './raceEngines';

export interface ManualActionResult {
  ok: boolean;
  sfx: 'compare' | 'swap' | 'split' | 'pivot' | 'turbo' | 'complete' | 'error';
  points: number;
  rushDelta: number;
  message?: string;
  completed?: boolean;
  earnedTurbo?: boolean;
}

interface MergeTask {
  kind: 'split' | 'merge';
  lo: number;
  hi: number;
  mid: number;
}

interface QuickRange {
  lo: number;
  hi: number;
}

export class ManualSortEngine {
  public algo: AlgoId;
  public n: number;
  public values: number[] = [];
  public phase: ManualPhase = 'bubble_compare';
  public comparisons = 0;
  public swaps = 0;
  public mistakes = 0;
  public stepsDone = 0;
  public streak = 0;
  public turboCharges = 3;

  // Bubble state
  private bPass = 0;
  private bIdx = 0;
  private bSwappedInPass = false;

  // Insertion state
  private insIdx = 1;
  private insHeldVal = 0;

  // Merge state
  private mergeQueue: MergeTask[] = [];
  private currentMerge: MergeTask | null = null;
  private mergeLeftArr: number[] = [];
  private mergeRightArr: number[] = [];
  private mergeLeftPtr = 0;
  private mergeRightPtr = 0;
  private mergeOutArr: number[] = [];
  private totalMergeTasks = 1;
  private doneMergeTasks = 0;

  // Quick state
  private quickStack: QuickRange[] = [];
  private quickActive: QuickRange | null = null;
  private quickPivotIdx = -1;
  private quickPivotVal: number | null = null;
  private quickScanIdx = -1;
  private quickLeftArr: number[] = [];
  private quickRightArr: number[] = [];
  private quickSettled: Set<number> = new Set();

  constructor(algo: AlgoId = 'bubble', n = 8) {
    this.algo = algo;
    this.n = n;
    this.reset(algo, n);
  }

  public reset(algo: AlgoId = this.algo, n: number = this.n): void {
    this.algo = algo;
    this.n = n;
    this.values = generateDataset(n, 'random');
    // Ensure not already sorted
    if (this.isSorted(this.values)) {
      const t = this.values[0];
      this.values[0] = this.values[n - 1];
      this.values[n - 1] = t;
    }
    this.comparisons = 0;
    this.swaps = 0;
    this.mistakes = 0;
    this.stepsDone = 0;
    this.streak = 0;
    this.turboCharges = 3;

    this.bPass = 0;
    this.bIdx = 0;
    this.bSwappedInPass = false;

    this.insIdx = 1;
    this.insHeldVal = this.values[1];

    this.mergeQueue = [];
    this.currentMerge = null;
    this.mergeLeftArr = [];
    this.mergeRightArr = [];
    this.mergeLeftPtr = 0;
    this.mergeRightPtr = 0;
    this.mergeOutArr = [];
    this.doneMergeTasks = 0;

    this.quickStack = [];
    this.quickActive = null;
    this.quickPivotIdx = -1;
    this.quickPivotVal = null;
    this.quickScanIdx = -1;
    this.quickLeftArr = [];
    this.quickRightArr = [];
    this.quickSettled = new Set();

    if (algo === 'bubble') {
      this.phase = 'bubble_compare';
    } else if (algo === 'insertion') {
      this.phase = 'insertion_place';
      this.insIdx = 1;
      this.insHeldVal = this.values[1];
    } else if (algo === 'merge') {
      // Build a clean divide-and-conquer task queue:
      // Show top-level splits first (breadth-first for top 2 levels), then bottom-up merges!
      const splits: MergeTask[] = [];
      const merges: MergeTask[] = [];
      const build = (lo: number, hi: number, depth: number): void => {
        if (lo >= hi) return;
        const mid = (lo + hi) >> 1;
        if (depth < 2 && hi - lo >= 2) {
          splits.push({ kind: 'split', lo, hi, mid });
        }
        build(lo, mid, depth + 1);
        build(mid + 1, hi, depth + 1);
        merges.push({ kind: 'merge', lo, hi, mid });
      };
      build(0, n - 1, 0);
      // Order splits top-down by size descending
      splits.sort((a, b) => (b.hi - b.lo) - (a.hi - a.lo));
      this.mergeQueue = [...splits, ...merges];
      this.totalMergeTasks = Math.max(1, this.mergeQueue.length);
      this.advanceMergeTask();
    } else if (algo === 'quick') {
      this.quickStack = [{ lo: 0, hi: n - 1 }];
      this.advanceQuickRange();
    }
  }

  private isSorted(arr: number[]): boolean {
    for (let i = 1; i < arr.length; i++) {
      if (arr[i - 1] > arr[i]) return false;
    }
    return true;
  }

  private isComplete(): boolean {
    return this.phase === 'complete';
  }

  private currentPhase(): ManualPhase {
    return this.phase;
  }

  // ---- Bubble Actions ----
  public handleBubbleChoice(shouldSwap: boolean): ManualActionResult {
    if (this.phase !== 'bubble_compare') return this.err('Not in Bubble compare phase');
    const a = this.values[this.bIdx];
    const b = this.values[this.bIdx + 1];
    const needsSwap = a > b;

    if (shouldSwap !== needsSwap) {
      this.mistakes++;
      this.streak = 0;
      return {
        ok: false,
        sfx: 'error',
        points: 0,
        rushDelta: -6,
        message: needsSwap ? `${a} > ${b} — SWAP them!` : `${a} ≤ ${b} — already ordered, KEEP!`,
      };
    }

    this.comparisons++;
    this.stepsDone++;
    this.streak++;
    let sfx: ManualActionResult['sfx'] = 'compare';
    if (needsSwap) {
      this.values[this.bIdx] = b;
      this.values[this.bIdx + 1] = a;
      this.swaps++;
      this.bSwappedInPass = true;
      sfx = 'swap';
    }

    const earnedTurbo = this.checkStreakTurbo();

    // Advance pair
    this.bIdx++;
    if (this.bIdx >= this.n - 1 - this.bPass) {
      if (!this.bSwappedInPass || this.bPass >= this.n - 2 || this.isSorted(this.values)) {
        this.phase = 'complete';
        return {
          ok: true,
          sfx: 'complete',
          points: 250,
          rushDelta: 14,
          completed: true,
          earnedTurbo,
          message: 'BUBBLE SORT COMPLETE!',
        };
      }
      this.bPass++;
      this.bIdx = 0;
      this.bSwappedInPass = false;
    }

    return {
      ok: true,
      sfx,
      points: needsSwap ? 90 : 65,
      rushDelta: 7,
      earnedTurbo,
      message: needsSwap ? `Swapped ${a} ↔ ${b}` : `Kept ${a} ≤ ${b}`,
    };
  }

  // ---- Insertion Actions ----
  public handleInsertionSlot(slotIndex: number): ManualActionResult {
    if (this.phase !== 'insertion_place') return this.err('Not in Insertion phase');
    const val = this.insHeldVal;
    // Correct slot is the first index k in [0..insIdx] where (k === insIdx || values[k] > val)
    let correctSlot = this.insIdx;
    for (let k = 0; k < this.insIdx; k++) {
      if (this.values[k] > val) {
        correctSlot = k;
        break;
      }
    }

    if (slotIndex !== correctSlot) {
      this.mistakes++;
      this.streak = 0;
      return {
        ok: false,
        sfx: 'error',
        points: 0,
        rushDelta: -6,
        message: `Place [${val}] in sorted order inside the left subarray!`,
      };
    }

    // Count comparisons & shifts
    const shifts = this.insIdx - correctSlot;
    this.comparisons += Math.min(this.insIdx, shifts + 1);
    this.swaps += shifts;

    // Perform insertion
    for (let k = this.insIdx; k > correctSlot; k--) {
      this.values[k] = this.values[k - 1];
    }
    this.values[correctSlot] = val;

    this.stepsDone++;
    this.streak++;
    const earnedTurbo = this.checkStreakTurbo();

    this.insIdx++;
    if (this.insIdx >= this.n) {
      this.phase = 'complete';
      return {
        ok: true,
        sfx: 'complete',
        points: 300,
        rushDelta: 16,
        completed: true,
        earnedTurbo,
        message: 'INSERTION SORT COMPLETE!',
      };
    }

    this.insHeldVal = this.values[this.insIdx];
    return {
      ok: true,
      sfx: 'swap',
      points: 120,
      rushDelta: 11,
      earnedTurbo,
      message: `Inserted [${val}] at slot ${correctSlot + 1}`,
    };
  }

  // ---- Merge Actions ----
  private advanceMergeTask(): void {
    const next = this.mergeQueue.shift() ?? null;
    this.currentMerge = next;
    if (!next) {
      this.phase = 'complete';
      return;
    }
    if (next.kind === 'split') {
      this.phase = 'merge_split';
      this.mergeLeftArr = [];
      this.mergeRightArr = [];
      this.mergeOutArr = [];
    } else {
      this.phase = 'merge_pick';
      this.mergeLeftArr = this.values.slice(next.lo, next.mid + 1);
      this.mergeRightArr = this.values.slice(next.mid + 1, next.hi + 1);
      this.mergeLeftPtr = 0;
      this.mergeRightPtr = 0;
      this.mergeOutArr = [];
    }
  }

  public handleMergeSplit(): ManualActionResult {
    if (this.phase !== 'merge_split' || !this.currentMerge) {
      return this.err('Not in Merge Split phase');
    }
    const { lo, mid, hi } = this.currentMerge;
    this.stepsDone++;
    this.streak++;
    this.doneMergeTasks++;
    const earnedTurbo = this.checkStreakTurbo();
    this.advanceMergeTask();
    return {
      ok: true,
      sfx: 'split',
      points: 130,
      rushDelta: 12,
      earnedTurbo,
      message: `Split [${lo + 1}..${hi + 1}] → [${lo + 1}..${mid + 1}] | [${mid + 2}..${hi + 1}]`,
    };
  }

  public handleMergePick(side: 'left' | 'right'): ManualActionResult {
    if (this.phase !== 'merge_pick' || !this.currentMerge) {
      return this.err('Not in Merge Pick phase');
    }
    const leftAvail = this.mergeLeftPtr < this.mergeLeftArr.length;
    const rightAvail = this.mergeRightPtr < this.mergeRightArr.length;
    const leftVal = leftAvail ? this.mergeLeftArr[this.mergeLeftPtr] : Infinity;
    const rightVal = rightAvail ? this.mergeRightArr[this.mergeRightPtr] : Infinity;

    const correctSide: 'left' | 'right' = leftVal <= rightVal ? 'left' : 'right';
    if (side !== correctSide) {
      this.mistakes++;
      this.streak = 0;
      return {
        ok: false,
        sfx: 'error',
        points: 0,
        rushDelta: -6,
        message: `Pick the SMALLER front crate (${Math.min(leftVal, rightVal)})!`,
      };
    }

    if (leftAvail && rightAvail) this.comparisons++;
    const picked = side === 'left' ? this.mergeLeftArr[this.mergeLeftPtr++] : this.mergeRightArr[this.mergeRightPtr++];
    this.mergeOutArr.push(picked);
    this.swaps++;

    // Auto-drain if only one side remains so manual merge stays snappy!
    while (this.mergeLeftPtr < this.mergeLeftArr.length && this.mergeRightPtr >= this.mergeRightArr.length) {
      this.mergeOutArr.push(this.mergeLeftArr[this.mergeLeftPtr++]);
      this.swaps++;
    }
    while (this.mergeRightPtr < this.mergeRightArr.length && this.mergeLeftPtr >= this.mergeLeftArr.length) {
      this.mergeOutArr.push(this.mergeRightArr[this.mergeRightPtr++]);
      this.swaps++;
    }

    this.stepsDone++;
    this.streak++;
    const earnedTurbo = this.checkStreakTurbo();

    // Check if this merge task is finished
    if (this.mergeLeftPtr >= this.mergeLeftArr.length && this.mergeRightPtr >= this.mergeRightArr.length) {
      for (let k = 0; k < this.mergeOutArr.length; k++) {
        this.values[this.currentMerge.lo + k] = this.mergeOutArr[k];
      }
      this.doneMergeTasks++;
      this.advanceMergeTask();
      if (this.isComplete()) {
        return {
          ok: true,
          sfx: 'complete',
          points: 300,
          rushDelta: 16,
          completed: true,
          earnedTurbo,
          message: 'MERGE SORT COMPLETE!',
        };
      }
      return {
        ok: true,
        sfx: 'swap',
        points: 110,
        rushDelta: 10,
        earnedTurbo,
        message: `Merged [${picked}] — subarray sorted!`,
      };
    }

    return {
      ok: true,
      sfx: 'compare',
      points: 85,
      rushDelta: 8,
      earnedTurbo,
      message: `Merged [${picked}]`,
    };
  }

  // ---- Quick Sort Actions ----
  private advanceQuickRange(): void {
    while (this.quickStack.length > 0) {
      const next = this.quickStack.pop()!;
      if (next.lo > next.hi) continue;
      if (next.lo === next.hi) {
        this.quickSettled.add(next.lo);
        continue;
      }
      this.quickActive = next;
      this.quickPivotIdx = -1;
      this.quickPivotVal = null;
      this.quickScanIdx = -1;
      this.quickLeftArr = [];
      this.quickRightArr = [];
      this.phase = 'quick_pivot';
      return;
    }
    for (let i = 0; i < this.n; i++) this.quickSettled.add(i);
    this.quickActive = null;
    this.phase = 'complete';
  }

  public handleQuickPivot(index: number): ManualActionResult {
    if (this.phase !== 'quick_pivot' || !this.quickActive) {
      return this.err('Not in Quick Pivot phase');
    }
    const { lo, hi } = this.quickActive;
    if (index < lo || index > hi) {
      this.mistakes++;
      return {
        ok: false,
        sfx: 'error',
        points: 0,
        rushDelta: -4,
        message: `Select a pivot crate inside the highlighted range!`,
      };
    }

    // Move chosen pivot to hi for clean scanning of [lo..hi-1]
    if (index !== hi) {
      const tmp = this.values[index];
      this.values[index] = this.values[hi];
      this.values[hi] = tmp;
      this.swaps++;
    }
    this.quickPivotIdx = hi;
    this.quickPivotVal = this.values[hi];
    this.quickScanIdx = lo;
    this.quickLeftArr = [];
    this.quickRightArr = [];
    this.phase = 'quick_partition';
    this.stepsDone++;
    this.streak++;
    const earnedTurbo = this.checkStreakTurbo();

    return {
      ok: true,
      sfx: 'pivot',
      points: 110,
      rushDelta: 10,
      earnedTurbo,
      message: `Locked Pivot [${this.quickPivotVal}]`,
    };
  }

  public handleQuickPartition(side: 'left' | 'right'): ManualActionResult {
    if (this.phase !== 'quick_partition' || !this.quickActive || this.quickPivotVal === null) {
      return this.err('Not in Quick Partition phase');
    }
    const { lo, hi } = this.quickActive;
    const val = this.values[this.quickScanIdx];
    const correctSide: 'left' | 'right' = val < this.quickPivotVal ? 'left' : 'right';

    if (side !== correctSide) {
      this.mistakes++;
      this.streak = 0;
      return {
        ok: false,
        sfx: 'error',
        points: 0,
        rushDelta: -6,
        message:
          correctSide === 'left'
            ? `[${val}] < Pivot [${this.quickPivotVal}] — route LEFT!`
            : `[${val}] ≥ Pivot [${this.quickPivotVal}] — route RIGHT!`,
      };
    }

    this.comparisons++;
    if (side === 'left') {
      this.quickLeftArr.push(val);
    } else {
      this.quickRightArr.push(val);
    }

    this.quickScanIdx++;
    this.stepsDone++;
    this.streak++;
    const earnedTurbo = this.checkStreakTurbo();

    // Finished partitioning this range?
    if (this.quickScanIdx >= hi) {
      const pivotPos = lo + this.quickLeftArr.length;
      const combined = [...this.quickLeftArr, this.quickPivotVal, ...this.quickRightArr];
      for (let k = 0; k < combined.length; k++) {
        this.values[lo + k] = combined[k];
      }
      this.swaps += Math.max(1, this.quickLeftArr.length);
      this.quickSettled.add(pivotPos);

      // Push right then left so left is popped first
      if (pivotPos + 1 <= hi) this.quickStack.push({ lo: pivotPos + 1, hi });
      if (lo <= pivotPos - 1) this.quickStack.push({ lo, hi: pivotPos - 1 });

      this.advanceQuickRange();
      if (this.isComplete()) {
        return {
          ok: true,
          sfx: 'complete',
          points: 320,
          rushDelta: 18,
          completed: true,
          earnedTurbo,
          message: 'QUICK SORT COMPLETE!',
        };
      }
      return {
        ok: true,
        sfx: 'swap',
        points: 135,
        rushDelta: 12,
        earnedTurbo,
        message: `Partitioned around [${this.quickPivotVal}]!`,
      };
    }

    return {
      ok: true,
      sfx: 'compare',
      points: 85,
      rushDelta: 8,
      earnedTurbo,
      message: `Routed [${val}] ${side.toUpperCase()}`,
    };
  }

  // ---- Turbo Booster Consumable ----
  public applyTurbo(): ManualActionResult {
    if (this.isComplete()) return this.err('Already sorted!');
    if (this.turboCharges <= 0) {
      return { ok: false, sfx: 'error', points: 0, rushDelta: 0, message: 'No Turbo Boosters left!' };
    }
    this.turboCharges--;

    let lastRes: ManualActionResult = {
      ok: true,
      sfx: 'turbo',
      points: 180,
      rushDelta: 20,
      message: 'TURBO OVERDRIVE!',
    };

    const startPhase = this.currentPhase();

    if (startPhase === 'bubble_compare') {
      const passTarget = this.bPass;
      let guard = 0;
      while (this.currentPhase() === 'bubble_compare' && this.bPass === passTarget && guard++ < this.n) {
        const needsSwap = this.values[this.bIdx] > this.values[this.bIdx + 1];
        lastRes = this.handleBubbleChoice(needsSwap);
      }
      const done = this.isComplete();
      return {
        ...lastRes,
        sfx: done ? 'complete' : 'turbo',
        points: 200,
        rushDelta: 22,
        completed: done,
        message: done ? 'TURBO FINISH!' : 'TURBO PASS COMPLETE!',
      };
    }

    if (startPhase === 'insertion_place') {
      const val = this.insHeldVal;
      let correctSlot = this.insIdx;
      for (let k = 0; k < this.insIdx; k++) {
        if (this.values[k] > val) {
          correctSlot = k;
          break;
        }
      }
      lastRes = this.handleInsertionSlot(correctSlot);
      const done = this.isComplete();
      return {
        ...lastRes,
        sfx: done ? 'complete' : 'turbo',
        points: 200,
        rushDelta: 20,
        completed: done,
        message: 'TURBO INSERTION!',
      };
    }

    if (startPhase === 'merge_split') {
      lastRes = this.handleMergeSplit();
      return {
        ...lastRes,
        sfx: 'turbo',
        points: 200,
        rushDelta: 22,
        message: 'TURBO LASER SPLIT!',
      };
    }

    if (startPhase === 'merge_pick') {
      const targetTask = this.currentMerge;
      let guard = 0;
      while (this.currentPhase() === 'merge_pick' && this.currentMerge === targetTask && guard++ < this.n + 2) {
        const lVal = this.mergeLeftPtr < this.mergeLeftArr.length ? this.mergeLeftArr[this.mergeLeftPtr] : Infinity;
        const rVal = this.mergeRightPtr < this.mergeRightArr.length ? this.mergeRightArr[this.mergeRightPtr] : Infinity;
        lastRes = this.handleMergePick(lVal <= rVal ? 'left' : 'right');
      }
      const done = this.isComplete();
      return {
        ...lastRes,
        sfx: done ? 'complete' : 'turbo',
        points: 220,
        rushDelta: 22,
        completed: done,
        message: done ? 'TURBO MERGE FINISH!' : 'TURBO MERGE COMPLETE!',
      };
    }

    if (startPhase === 'quick_pivot' && this.quickActive) {
      const mid = (this.quickActive.lo + this.quickActive.hi) >> 1;
      lastRes = this.handleQuickPivot(mid);
      const activeRange = this.quickActive;
      let guard = 0;
      while (this.currentPhase() === 'quick_partition' && this.quickActive === activeRange && guard++ < this.n + 2) {
        const val = this.values[this.quickScanIdx];
        lastRes = this.handleQuickPartition(val < (this.quickPivotVal ?? 0) ? 'left' : 'right');
      }
      const done = this.isComplete();
      return {
        ...lastRes,
        sfx: done ? 'complete' : 'turbo',
        points: 230,
        rushDelta: 24,
        completed: done,
        message: done ? 'TURBO QUICKSORT FINISH!' : 'TURBO PIVOT & PARTITION!',
      };
    }

    if (startPhase === 'quick_partition' && this.quickActive) {
      const activeRange = this.quickActive;
      let guard = 0;
      while (this.currentPhase() === 'quick_partition' && this.quickActive === activeRange && guard++ < this.n + 2) {
        const val = this.values[this.quickScanIdx];
        lastRes = this.handleQuickPartition(val < (this.quickPivotVal ?? 0) ? 'left' : 'right');
      }
      const done = this.isComplete();
      return {
        ...lastRes,
        sfx: done ? 'complete' : 'turbo',
        points: 220,
        rushDelta: 22,
        completed: done,
        message: done ? 'TURBO QUICKSORT FINISH!' : 'TURBO PARTITION COMPLETE!',
      };
    }

    return lastRes;
  }

  private checkStreakTurbo(): boolean {
    if (this.streak > 0 && this.streak % 6 === 0 && this.turboCharges < 5) {
      this.turboCharges++;
      return true;
    }
    return false;
  }

  private err(msg: string): ManualActionResult {
    return { ok: false, sfx: 'error', points: 0, rushDelta: 0, message: msg };
  }

  public getSnapshot(): ManualSnapshot {
    const sortedIndices: number[] = [];
    let activeIndices: number[] = [];
    let rangeStart = 0;
    let rangeEnd = this.n - 1;
    let midIndex = -1;
    let heldValue: number | null = null;
    let heldIndex = -1;
    let validInsertSlots: number[] = [];
    let prompt: ManualPrompt;

    if (this.phase === 'complete') {
      for (let i = 0; i < this.n; i++) sortedIndices.push(i);
      prompt = {
        phase: 'complete',
        headline: 'ARRAY SORTED!',
        hint: 'All crates verified in ascending order.',
      };
    } else if (this.phase === 'bubble_compare') {
      for (let i = this.n - this.bPass; i < this.n; i++) sortedIndices.push(i);
      activeIndices = [this.bIdx, this.bIdx + 1];
      rangeStart = 0;
      rangeEnd = this.n - 1 - this.bPass;
      const a = this.values[this.bIdx];
      const b = this.values[this.bIdx + 1];
      prompt = {
        phase: 'bubble_compare',
        headline: `COMPARE [${a}] vs [${b}]`,
        hint: 'Swap if left > right, or Keep if already in order (or tap crates)',
        primaryLabel: 'SWAP [S]',
        secondaryLabel: 'KEEP [K]',
      };
    } else if (this.phase === 'insertion_place') {
      for (let i = 0; i < this.insIdx; i++) sortedIndices.push(i);
      activeIndices = [this.insIdx];
      rangeStart = 0;
      rangeEnd = this.insIdx;
      heldValue = this.insHeldVal;
      heldIndex = this.insIdx;
      for (let s = 0; s <= this.insIdx; s++) validInsertSlots.push(s);
      prompt = {
        phase: 'insertion_place',
        headline: `INSERT CRATE [${this.insHeldVal}]`,
        hint: 'Tap the glowing slot in the sorted left zone where this crate belongs',
      };
    } else if (this.phase === 'merge_split' && this.currentMerge) {
      rangeStart = this.currentMerge.lo;
      rangeEnd = this.currentMerge.hi;
      midIndex = this.currentMerge.mid;
      for (let i = rangeStart; i <= rangeEnd; i++) activeIndices.push(i);
      prompt = {
        phase: 'merge_split',
        headline: `DIVIDE RANGE [${rangeStart + 1}..${rangeEnd + 1}]`,
        hint: 'Tap the glowing Midpoint Sorter Gate (or press SPACE) to split into halves',
        primaryLabel: 'SPLIT GATE [SPACE]',
      };
    } else if (this.phase === 'merge_pick' && this.currentMerge) {
      rangeStart = this.currentMerge.lo;
      rangeEnd = this.currentMerge.hi;
      midIndex = this.currentMerge.mid;
      const lVal = this.mergeLeftArr[this.mergeLeftPtr];
      const rVal = this.mergeRightArr[this.mergeRightPtr];
      prompt = {
        phase: 'merge_pick',
        headline: `MERGE: [${lVal}] vs [${rVal}]`,
        hint: 'Tap the SMALLER front crate from Left or Right half to merge',
        primaryLabel: `LEFT [${lVal}]`,
        secondaryLabel: `RIGHT [${rVal}]`,
      };
    } else if (this.phase === 'quick_pivot' && this.quickActive) {
      this.quickSettled.forEach((idx) => sortedIndices.push(idx));
      rangeStart = this.quickActive.lo;
      rangeEnd = this.quickActive.hi;
      for (let i = rangeStart; i <= rangeEnd; i++) activeIndices.push(i);
      const rec = (rangeStart + rangeEnd) >> 1;
      prompt = {
        phase: 'quick_pivot',
        headline: `SELECT PIVOT CRATE`,
        hint: `Tap any crate in [${rangeStart + 1}..${rangeEnd + 1}] (recommended: mid [${this.values[rec]}])`,
        primaryLabel: `USE MID [${this.values[rec]}]`,
      };
    } else {
      // quick_partition
      this.quickSettled.forEach((idx) => sortedIndices.push(idx));
      rangeStart = this.quickActive?.lo ?? 0;
      rangeEnd = this.quickActive?.hi ?? this.n - 1;
      activeIndices = [this.quickScanIdx];
      const val = this.values[this.quickScanIdx];
      prompt = {
        phase: 'quick_partition',
        headline: `PARTITION [${val}] vs PIVOT [${this.quickPivotVal}]`,
        hint: `Route [${val}] LEFT (< ${this.quickPivotVal}) or RIGHT (≥ ${this.quickPivotVal})`,
        primaryLabel: `LEFT (< ${this.quickPivotVal})`,
        secondaryLabel: `RIGHT (≥ ${this.quickPivotVal})`,
      };
    }

    let progress = 0;
    if (this.phase === 'complete') {
      progress = 1;
    } else if (this.algo === 'bubble') {
      progress = Math.min(0.95, (this.bPass + this.bIdx / Math.max(1, this.n - 1)) / Math.max(1, this.n - 1));
    } else if (this.algo === 'insertion') {
      progress = Math.min(0.95, (this.insIdx - 1) / Math.max(1, this.n - 1));
    } else if (this.algo === 'merge') {
      progress = Math.min(0.95, this.doneMergeTasks / this.totalMergeTasks);
    } else if (this.algo === 'quick') {
      progress = Math.min(0.95, this.quickSettled.size / this.n);
    }

    return {
      algo: this.algo,
      n: this.n,
      values: [...this.values],
      phase: this.phase,
      comparisons: this.comparisons,
      swaps: this.swaps,
      mistakes: this.mistakes,
      stepsDone: this.stepsDone,
      streak: this.streak,
      turboCharges: this.turboCharges,
      progress,
      prompt,
      activeIndices,
      sortedIndices,
      rangeStart,
      rangeEnd,
      midIndex,
      heldValue,
      heldIndex,
      validInsertSlots,
      pivotIndex: this.quickPivotIdx,
      pivotValue: this.quickPivotVal,
      scanIndex: this.quickScanIdx,
      mergeLeftArr: [...this.mergeLeftArr],
      mergeRightArr: [...this.mergeRightArr],
      mergeLeftPtr: this.mergeLeftPtr,
      mergeRightPtr: this.mergeRightPtr,
      mergeOutArr: [...this.mergeOutArr],
      partLeftArr: [...this.quickLeftArr],
      partRightArr: [...this.quickRightArr],
    };
  }
}
