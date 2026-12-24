import type { AlgoId, DataPattern, RaceLaneSnapshot } from '../types';

export function generateDataset(n: number, pattern: DataPattern, seed?: number): number[] {
  const arr: number[] = [];
  for (let i = 1; i <= n; i++) arr.push(i);

  // Simple deterministic LCG if seed provided, otherwise Math.random
  let s = seed ?? Math.floor(Math.random() * 1e9);
  const rand = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };

  if (pattern === 'reversed') {
    arr.reverse();
    return arr;
  }

  if (pattern === 'nearly') {
    // Perform ~18% random neighbor/nearby swaps
    const swaps = Math.max(2, Math.floor(n * 0.22));
    for (let k = 0; k < swaps; k++) {
      const i = Math.floor(rand() * (n - 1));
      const j = Math.min(n - 1, i + 1 + Math.floor(rand() * 3));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  // Fisher-Yates shuffle
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export interface StepEvent {
  type: 'compare' | 'swap' | 'done';
  valueNorm: number;
}

export class RaceLaneEngine {
  public readonly algo: AlgoId;
  public values: number[];
  public comparisons = 0;
  public swaps = 0;
  public activeA = -1;
  public activeB = -1;
  public swapA = -1;
  public swapB = -1;
  public pivotIndex = -1;
  public rangeStart = -1;
  public rangeEnd = -1;
  public sortedCount = 0;
  public done = false;
  public finishOrder = 0;
  public finishTimeSec = 0;

  private gen: Generator<StepEvent, void, unknown>;
  private readonly maxVal: number;

  constructor(algo: AlgoId, initialValues: number[]) {
    this.algo = algo;
    this.values = [...initialValues];
    this.maxVal = Math.max(1, ...initialValues);
    this.gen = this.createGenerator(algo);
  }

  public step(): StepEvent | null {
    if (this.done) return null;
    this.swapA = -1;
    this.swapB = -1;
    const res = this.gen.next();
    if (res.done) {
      this.done = true;
      this.activeA = -1;
      this.activeB = -1;
      this.pivotIndex = -1;
      this.rangeStart = -1;
      this.rangeEnd = -1;
      this.sortedCount = this.values.length;
      return { type: 'done', valueNorm: 1 };
    }
    return res.value;
  }

  public getSnapshot(): RaceLaneSnapshot {
    return {
      algo: this.algo,
      values: this.values,
      comparisons: this.comparisons,
      swaps: this.swaps,
      activeA: this.activeA,
      activeB: this.activeB,
      swapA: this.swapA,
      swapB: this.swapB,
      pivotIndex: this.pivotIndex,
      rangeStart: this.rangeStart,
      rangeEnd: this.rangeEnd,
      sortedCount: this.sortedCount,
      done: this.done,
      finishOrder: this.finishOrder,
      finishTimeSec: this.finishTimeSec,
    };
  }

  private createGenerator(algo: AlgoId): Generator<StepEvent, void, unknown> {
    switch (algo) {
      case 'bubble':
        return this.runBubble();
      case 'insertion':
        return this.runInsertion();
      case 'merge':
        return this.runMerge();
      case 'quick':
        return this.runQuick();
    }
  }

  private *runBubble(): Generator<StepEvent, void, unknown> {
    const a = this.values;
    const n = a.length;
    for (let i = 0; i < n - 1; i++) {
      let swapped = false;
      this.rangeStart = 0;
      this.rangeEnd = n - 1 - i;
      for (let j = 0; j < n - 1 - i; j++) {
        this.activeA = j;
        this.activeB = j + 1;
        this.comparisons++;
        yield { type: 'compare', valueNorm: a[j] / this.maxVal };
        if (a[j] > a[j + 1]) {
          const tmp = a[j];
          a[j] = a[j + 1];
          a[j + 1] = tmp;
          this.swaps++;
          this.swapA = j;
          this.swapB = j + 1;
          swapped = true;
          yield { type: 'swap', valueNorm: a[j + 1] / this.maxVal };
        }
      }
      this.sortedCount = i + 1;
      if (!swapped) {
        this.sortedCount = n;
        break;
      }
    }
    this.sortedCount = n;
  }

  private *runInsertion(): Generator<StepEvent, void, unknown> {
    const a = this.values;
    const n = a.length;
    this.sortedCount = 1;
    for (let i = 1; i < n; i++) {
      this.rangeStart = 0;
      this.rangeEnd = i;
      let j = i;
      while (j > 0) {
        this.activeA = j - 1;
        this.activeB = j;
        this.comparisons++;
        yield { type: 'compare', valueNorm: a[j] / this.maxVal };
        if (a[j - 1] > a[j]) {
          const tmp = a[j];
          a[j] = a[j - 1];
          a[j - 1] = tmp;
          this.swaps++;
          this.swapA = j - 1;
          this.swapB = j;
          yield { type: 'swap', valueNorm: a[j - 1] / this.maxVal };
          j--;
        } else {
          break;
        }
      }
      this.sortedCount = i + 1;
    }
  }

  private *runMerge(): Generator<StepEvent, void, unknown> {
    const a = this.values;
    const n = a.length;
    const aux = new Array<number>(n);

    // Bottom-up or top-down recursive merge sort
    const self = this;
    function* mergeSortRec(lo: number, hi: number): Generator<StepEvent, void, unknown> {
      if (hi - lo <= 0) return;
      const mid = (lo + hi) >> 1;
      yield* mergeSortRec(lo, mid);
      yield* mergeSortRec(mid + 1, hi);

      self.rangeStart = lo;
      self.rangeEnd = hi;
      for (let k = lo; k <= hi; k++) aux[k] = a[k];

      let i = lo;
      let j = mid + 1;
      for (let k = lo; k <= hi; k++) {
        if (i > mid) {
          a[k] = aux[j++];
          self.swaps++;
          self.swapA = k;
          self.swapB = -1;
          self.activeA = k;
          self.activeB = -1;
          yield { type: 'swap', valueNorm: a[k] / self.maxVal };
        } else if (j > hi) {
          a[k] = aux[i++];
          self.swaps++;
          self.swapA = k;
          self.swapB = -1;
          self.activeA = k;
          self.activeB = -1;
          yield { type: 'swap', valueNorm: a[k] / self.maxVal };
        } else {
          self.activeA = i;
          self.activeB = j;
          self.comparisons++;
          yield { type: 'compare', valueNorm: Math.min(aux[i], aux[j]) / self.maxVal };
          if (aux[i] <= aux[j]) {
            a[k] = aux[i++];
          } else {
            a[k] = aux[j++];
          }
          self.swaps++;
          self.swapA = k;
          self.swapB = -1;
          yield { type: 'swap', valueNorm: a[k] / self.maxVal };
        }
      }
      self.sortedCount = Math.max(self.sortedCount, hi - lo + 1);
    }

    yield* mergeSortRec(0, n - 1);
    this.sortedCount = n;
  }

  private *runQuick(): Generator<StepEvent, void, unknown> {
    const a = this.values;
    const n = a.length;
    const self = this;
    let settled = 0;

    function* quickRec(lo: number, hi: number): Generator<StepEvent, void, unknown> {
      if (lo > hi) return;
      if (lo === hi) {
        settled++;
        self.sortedCount = settled;
        return;
      }
      self.rangeStart = lo;
      self.rangeEnd = hi;

      // Median-of-three pivot to avoid pathological O(n^2) on reversed/nearly sorted
      const mid = (lo + hi) >> 1;
      if (a[mid] < a[lo]) {
        const t = a[lo]; a[lo] = a[mid]; a[mid] = t;
        self.swaps++;
      }
      if (a[hi] < a[lo]) {
        const t = a[lo]; a[lo] = a[hi]; a[hi] = t;
        self.swaps++;
      }
      if (a[mid] < a[hi]) {
        const t = a[mid]; a[mid] = a[hi]; a[hi] = t;
        self.swaps++;
      }

      const pivotVal = a[hi];
      self.pivotIndex = hi;
      let i = lo;
      for (let j = lo; j < hi; j++) {
        self.activeA = j;
        self.activeB = hi;
        self.comparisons++;
        yield { type: 'compare', valueNorm: a[j] / self.maxVal };
        if (a[j] < pivotVal) {
          if (i !== j) {
            const tmp = a[i];
            a[i] = a[j];
            a[j] = tmp;
            self.swaps++;
            self.swapA = i;
            self.swapB = j;
            yield { type: 'swap', valueNorm: a[i] / self.maxVal };
          }
          i++;
        }
      }
      if (i !== hi) {
        const tmp = a[i];
        a[i] = a[hi];
        a[hi] = tmp;
        self.swaps++;
        self.swapA = i;
        self.swapB = hi;
        self.pivotIndex = i;
        yield { type: 'swap', valueNorm: a[i] / self.maxVal };
      }
      settled++;
      self.sortedCount = Math.min(n, settled);
      self.pivotIndex = -1;
      yield* quickRec(lo, i - 1);
      yield* quickRec(i + 1, hi);
    }

    yield* quickRec(0, n - 1);
    this.sortedCount = n;
  }
}
