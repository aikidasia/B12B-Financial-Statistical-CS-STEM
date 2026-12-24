(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // ../tmp/pf-build-phaser-shim-A1S7YG/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-A1S7YG/phaser-global-shim.cjs"(exports, module) {
      module.exports = globalThis.Phaser;
    }
  });

  // ../home/sandbox/node_modules/eventemitter3/index.js
  var require_eventemitter3 = __commonJS({
    "../home/sandbox/node_modules/eventemitter3/index.js"(exports, module) {
      "use strict";
      var has = Object.prototype.hasOwnProperty;
      var prefix = "~";
      function Events() {
      }
      if (Object.create) {
        Events.prototype = /* @__PURE__ */ Object.create(null);
        if (!new Events().__proto__) prefix = false;
      }
      function EE(fn, context, once) {
        this.fn = fn;
        this.context = context;
        this.once = once || false;
      }
      function addListener(emitter, event, fn, context, once) {
        if (typeof fn !== "function") {
          throw new TypeError("The listener must be a function");
        }
        var listener = new EE(fn, context || emitter, once), evt = prefix ? prefix + event : event;
        if (!emitter._events[evt]) emitter._events[evt] = listener, emitter._eventsCount++;
        else if (!emitter._events[evt].fn) emitter._events[evt].push(listener);
        else emitter._events[evt] = [emitter._events[evt], listener];
        return emitter;
      }
      function clearEvent(emitter, evt) {
        if (--emitter._eventsCount === 0) emitter._events = new Events();
        else delete emitter._events[evt];
      }
      function EventEmitter2() {
        this._events = new Events();
        this._eventsCount = 0;
      }
      EventEmitter2.prototype.eventNames = function eventNames() {
        var names = [], events, name;
        if (this._eventsCount === 0) return names;
        for (name in events = this._events) {
          if (has.call(events, name)) names.push(prefix ? name.slice(1) : name);
        }
        if (Object.getOwnPropertySymbols) {
          return names.concat(Object.getOwnPropertySymbols(events));
        }
        return names;
      };
      EventEmitter2.prototype.listeners = function listeners(event) {
        var evt = prefix ? prefix + event : event, handlers = this._events[evt];
        if (!handlers) return [];
        if (handlers.fn) return [handlers.fn];
        for (var i = 0, l = handlers.length, ee = new Array(l); i < l; i++) {
          ee[i] = handlers[i].fn;
        }
        return ee;
      };
      EventEmitter2.prototype.listenerCount = function listenerCount(event) {
        var evt = prefix ? prefix + event : event, listeners = this._events[evt];
        if (!listeners) return 0;
        if (listeners.fn) return 1;
        return listeners.length;
      };
      EventEmitter2.prototype.emit = function emit(event, a1, a2, a3, a4, a5) {
        var evt = prefix ? prefix + event : event;
        if (!this._events[evt]) return false;
        var listeners = this._events[evt], len = arguments.length, args, i;
        if (listeners.fn) {
          if (listeners.once) this.removeListener(event, listeners.fn, void 0, true);
          switch (len) {
            case 1:
              return listeners.fn.call(listeners.context), true;
            case 2:
              return listeners.fn.call(listeners.context, a1), true;
            case 3:
              return listeners.fn.call(listeners.context, a1, a2), true;
            case 4:
              return listeners.fn.call(listeners.context, a1, a2, a3), true;
            case 5:
              return listeners.fn.call(listeners.context, a1, a2, a3, a4), true;
            case 6:
              return listeners.fn.call(listeners.context, a1, a2, a3, a4, a5), true;
          }
          for (i = 1, args = new Array(len - 1); i < len; i++) {
            args[i - 1] = arguments[i];
          }
          listeners.fn.apply(listeners.context, args);
        } else {
          var length = listeners.length, j;
          for (i = 0; i < length; i++) {
            if (listeners[i].once) this.removeListener(event, listeners[i].fn, void 0, true);
            switch (len) {
              case 1:
                listeners[i].fn.call(listeners[i].context);
                break;
              case 2:
                listeners[i].fn.call(listeners[i].context, a1);
                break;
              case 3:
                listeners[i].fn.call(listeners[i].context, a1, a2);
                break;
              case 4:
                listeners[i].fn.call(listeners[i].context, a1, a2, a3);
                break;
              default:
                if (!args) for (j = 1, args = new Array(len - 1); j < len; j++) {
                  args[j - 1] = arguments[j];
                }
                listeners[i].fn.apply(listeners[i].context, args);
            }
          }
        }
        return true;
      };
      EventEmitter2.prototype.on = function on(event, fn, context) {
        return addListener(this, event, fn, context, false);
      };
      EventEmitter2.prototype.once = function once(event, fn, context) {
        return addListener(this, event, fn, context, true);
      };
      EventEmitter2.prototype.removeListener = function removeListener(event, fn, context, once) {
        var evt = prefix ? prefix + event : event;
        if (!this._events[evt]) return this;
        if (!fn) {
          clearEvent(this, evt);
          return this;
        }
        var listeners = this._events[evt];
        if (listeners.fn) {
          if (listeners.fn === fn && (!once || listeners.once) && (!context || listeners.context === context)) {
            clearEvent(this, evt);
          }
        } else {
          for (var i = 0, events = [], length = listeners.length; i < length; i++) {
            if (listeners[i].fn !== fn || once && !listeners[i].once || context && listeners[i].context !== context) {
              events.push(listeners[i]);
            }
          }
          if (events.length) this._events[evt] = events.length === 1 ? events[0] : events;
          else clearEvent(this, evt);
        }
        return this;
      };
      EventEmitter2.prototype.removeAllListeners = function removeAllListeners(event) {
        var evt;
        if (event) {
          evt = prefix ? prefix + event : event;
          if (this._events[evt]) clearEvent(this, evt);
        } else {
          this._events = new Events();
          this._eventsCount = 0;
        }
        return this;
      };
      EventEmitter2.prototype.off = EventEmitter2.prototype.removeListener;
      EventEmitter2.prototype.addListener = EventEmitter2.prototype.on;
      EventEmitter2.prefixed = prefix;
      EventEmitter2.EventEmitter = EventEmitter2;
      if ("undefined" !== typeof module) {
        module.exports = EventEmitter2;
      }
    }
  });

  // src/main.ts
  var import_phaser2 = __toESM(require_phaser_global_shim());

  // ../opt/pillowfort/web-kit/platform.ts
  var HOST_STORAGE_TIMEOUT_MS = 2e3;
  var timedOutStorages = /* @__PURE__ */ new WeakSet();
  function getPillowfort() {
    return globalThis.pillowfort;
  }
  function callHostStorage(storage, fn) {
    if (timedOutStorages.has(storage)) {
      return Promise.reject(new Error("Host storage timed out"));
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        timedOutStorages.add(storage);
        console.warn(
          "[web-kit] host storage timed out; falling back to localStorage for this session."
        );
        reject(new Error("Host storage timed out"));
      }, HOST_STORAGE_TIMEOUT_MS);
      Promise.resolve().then(fn).then(
        (value) => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            resolve(value);
          }
        },
        (err) => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            reject(err);
          }
        }
      );
    });
  }
  function readLocalStorage(key, defaultValue) {
    try {
      const raw = globalThis.localStorage?.getItem(key);
      if (raw === null || raw === void 0) return defaultValue;
      return JSON.parse(raw);
    } catch {
      return defaultValue;
    }
  }
  function writeLocalStorage(key, value) {
    try {
      if (value === void 0) {
        globalThis.localStorage?.removeItem(key);
        return;
      }
      const serialized = JSON.stringify(value);
      if (serialized !== void 0) {
        globalThis.localStorage?.setItem(key, serialized);
      }
    } catch {
    }
  }
  async function loadState(key, defaultValue) {
    const storage = getPillowfort()?.storage;
    if (storage?.get) {
      try {
        const value = await callHostStorage(
          storage,
          () => storage.get(key, defaultValue)
        );
        return value === null || value === void 0 ? defaultValue : value;
      } catch {
      }
    }
    return readLocalStorage(key, defaultValue);
  }
  async function saveState(key, value) {
    const storage = getPillowfort()?.storage;
    if (storage?.set) {
      try {
        return await callHostStorage(storage, () => storage.set(key, value));
      } catch {
      }
    }
    writeLocalStorage(key, value);
    return value;
  }
  function mirrorAutoSaveToLocalStorage(data, options) {
    if (data === void 0 || data === null) return;
    if (options.key) {
      writeLocalStorage(options.key, data);
    } else if (typeof data === "object" && !Array.isArray(data)) {
      for (const [k, v] of Object.entries(data)) {
        if (v !== void 0) writeLocalStorage(k, v);
      }
    }
  }
  async function persistAutoSaveResult(data, options) {
    if (data === void 0 || data === null) return;
    if (options.key) {
      await saveState(options.key, data);
    } else if (typeof data === "object" && !Array.isArray(data)) {
      await Promise.all(
        Object.entries(data).filter(([, v]) => v !== void 0).map(([k, v]) => saveState(k, v))
      );
    }
  }
  function registerAutoSave(callback, options = {}) {
    const storage = getPillowfort()?.storage;
    if (storage?.onAutoSave && !timedOutStorages.has(storage)) {
      return storage.onAutoSave(async (reason) => {
        const data = await callback(reason);
        if (timedOutStorages.has(storage)) {
          await persistAutoSaveResult(data, options);
          return void 0;
        }
        mirrorAutoSaveToLocalStorage(data, options);
        return data;
      }, options);
    }
    let disposed = false;
    const run = async (reason) => {
      if (disposed) return;
      try {
        const data = await callback(reason);
        await persistAutoSaveResult(data, options);
      } catch (error) {
        console.error("[web-kit] auto-save:", error);
      }
    };
    const abort = new AbortController();
    const listenerOpts = { signal: abort.signal };
    const doc = globalThis.document;
    const win = globalThis.window;
    doc?.addEventListener(
      "visibilitychange",
      () => {
        if (doc?.visibilityState === "hidden") void run("visibilitychange");
      },
      listenerOpts
    );
    win?.addEventListener("pagehide", () => void run("pagehide"), listenerOpts);
    const rawInterval = options.intervalMs ?? 1e4;
    let timer = null;
    if (Number.isFinite(rawInterval) && rawInterval > 0) {
      const clampedMs = Math.max(1e3, rawInterval);
      timer = setInterval(() => void run("interval"), clampedMs);
    }
    return () => {
      disposed = true;
      abort.abort();
      if (timer !== null) clearInterval(timer);
    };
  }

  // src/scenes/ArenaScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // ../home/sandbox/node_modules/eventemitter3/index.mjs
  var import_index = __toESM(require_eventemitter3(), 1);
  var eventemitter3_default = import_index.default;

  // src/types.ts
  var ALGO_META = {
    bubble: {
      id: "bubble",
      name: "Bubble Sort",
      shortName: "BUBBLE",
      complexity: "O(n\xB2)",
      colorHex: "#ff4d8d",
      colorInt: 16731533,
      tagline: "Compare & swap adjacent crates"
    },
    insertion: {
      id: "insertion",
      name: "Insertion Sort",
      shortName: "INSERT",
      complexity: "O(n\xB2)",
      colorHex: "#ffaa2b",
      colorInt: 16755243,
      tagline: "Insert each crate into sorted prefix"
    },
    merge: {
      id: "merge",
      name: "Merge Sort",
      shortName: "MERGE",
      complexity: "O(n log n)",
      colorHex: "#00e5ff",
      colorInt: 58879,
      tagline: "Divide at midpoint gate & merge"
    },
    quick: {
      id: "quick",
      name: "Quick Sort",
      shortName: "QUICK",
      complexity: "O(n log n)",
      colorHex: "#a855f7",
      colorInt: 11032055,
      tagline: "Pick pivot & partition left / right"
    }
  };
  var ALL_ALGOS = ["bubble", "insertion", "merge", "quick"];
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    highScore: 0,
    masteredAlgos: [],
    racesCompleted: 0,
    bestGrade: "-"
  };

  // src/algorithms/raceEngines.ts
  function generateDataset(n, pattern, seed) {
    const arr = [];
    for (let i = 1; i <= n; i++) arr.push(i);
    let s = seed ?? Math.floor(Math.random() * 1e9);
    const rand = () => {
      s = s * 1664525 + 1013904223 >>> 0;
      return s / 4294967296;
    };
    if (pattern === "reversed") {
      arr.reverse();
      return arr;
    }
    if (pattern === "nearly") {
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
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }
  var RaceLaneEngine = class {
    algo;
    values;
    comparisons = 0;
    swaps = 0;
    activeA = -1;
    activeB = -1;
    swapA = -1;
    swapB = -1;
    pivotIndex = -1;
    rangeStart = -1;
    rangeEnd = -1;
    sortedCount = 0;
    done = false;
    finishOrder = 0;
    finishTimeSec = 0;
    gen;
    maxVal;
    constructor(algo, initialValues) {
      this.algo = algo;
      this.values = [...initialValues];
      this.maxVal = Math.max(1, ...initialValues);
      this.gen = this.createGenerator(algo);
    }
    step() {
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
        return { type: "done", valueNorm: 1 };
      }
      return res.value;
    }
    getSnapshot() {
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
        finishTimeSec: this.finishTimeSec
      };
    }
    createGenerator(algo) {
      switch (algo) {
        case "bubble":
          return this.runBubble();
        case "insertion":
          return this.runInsertion();
        case "merge":
          return this.runMerge();
        case "quick":
          return this.runQuick();
      }
    }
    *runBubble() {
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
          yield { type: "compare", valueNorm: a[j] / this.maxVal };
          if (a[j] > a[j + 1]) {
            const tmp = a[j];
            a[j] = a[j + 1];
            a[j + 1] = tmp;
            this.swaps++;
            this.swapA = j;
            this.swapB = j + 1;
            swapped = true;
            yield { type: "swap", valueNorm: a[j + 1] / this.maxVal };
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
    *runInsertion() {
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
          yield { type: "compare", valueNorm: a[j] / this.maxVal };
          if (a[j - 1] > a[j]) {
            const tmp = a[j];
            a[j] = a[j - 1];
            a[j - 1] = tmp;
            this.swaps++;
            this.swapA = j - 1;
            this.swapB = j;
            yield { type: "swap", valueNorm: a[j - 1] / this.maxVal };
            j--;
          } else {
            break;
          }
        }
        this.sortedCount = i + 1;
      }
    }
    *runMerge() {
      const a = this.values;
      const n = a.length;
      const aux = new Array(n);
      const self = this;
      function* mergeSortRec(lo, hi) {
        if (hi - lo <= 0) return;
        const mid = lo + hi >> 1;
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
            yield { type: "swap", valueNorm: a[k] / self.maxVal };
          } else if (j > hi) {
            a[k] = aux[i++];
            self.swaps++;
            self.swapA = k;
            self.swapB = -1;
            self.activeA = k;
            self.activeB = -1;
            yield { type: "swap", valueNorm: a[k] / self.maxVal };
          } else {
            self.activeA = i;
            self.activeB = j;
            self.comparisons++;
            yield { type: "compare", valueNorm: Math.min(aux[i], aux[j]) / self.maxVal };
            if (aux[i] <= aux[j]) {
              a[k] = aux[i++];
            } else {
              a[k] = aux[j++];
            }
            self.swaps++;
            self.swapA = k;
            self.swapB = -1;
            yield { type: "swap", valueNorm: a[k] / self.maxVal };
          }
        }
        self.sortedCount = Math.max(self.sortedCount, hi - lo + 1);
      }
      yield* mergeSortRec(0, n - 1);
      this.sortedCount = n;
    }
    *runQuick() {
      const a = this.values;
      const n = a.length;
      const self = this;
      let settled = 0;
      function* quickRec(lo, hi) {
        if (lo > hi) return;
        if (lo === hi) {
          settled++;
          self.sortedCount = settled;
          return;
        }
        self.rangeStart = lo;
        self.rangeEnd = hi;
        const mid = lo + hi >> 1;
        if (a[mid] < a[lo]) {
          const t = a[lo];
          a[lo] = a[mid];
          a[mid] = t;
          self.swaps++;
        }
        if (a[hi] < a[lo]) {
          const t = a[lo];
          a[lo] = a[hi];
          a[hi] = t;
          self.swaps++;
        }
        if (a[mid] < a[hi]) {
          const t = a[mid];
          a[mid] = a[hi];
          a[hi] = t;
          self.swaps++;
        }
        const pivotVal = a[hi];
        self.pivotIndex = hi;
        let i = lo;
        for (let j = lo; j < hi; j++) {
          self.activeA = j;
          self.activeB = hi;
          self.comparisons++;
          yield { type: "compare", valueNorm: a[j] / self.maxVal };
          if (a[j] < pivotVal) {
            if (i !== j) {
              const tmp = a[i];
              a[i] = a[j];
              a[j] = tmp;
              self.swaps++;
              self.swapA = i;
              self.swapB = j;
              yield { type: "swap", valueNorm: a[i] / self.maxVal };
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
          yield { type: "swap", valueNorm: a[i] / self.maxVal };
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
  };

  // src/algorithms/manualEngine.ts
  var ManualSortEngine = class {
    algo;
    n;
    values = [];
    phase = "bubble_compare";
    comparisons = 0;
    swaps = 0;
    mistakes = 0;
    stepsDone = 0;
    streak = 0;
    turboCharges = 3;
    // Bubble state
    bPass = 0;
    bIdx = 0;
    bSwappedInPass = false;
    // Insertion state
    insIdx = 1;
    insHeldVal = 0;
    // Merge state
    mergeQueue = [];
    currentMerge = null;
    mergeLeftArr = [];
    mergeRightArr = [];
    mergeLeftPtr = 0;
    mergeRightPtr = 0;
    mergeOutArr = [];
    totalMergeTasks = 1;
    doneMergeTasks = 0;
    // Quick state
    quickStack = [];
    quickActive = null;
    quickPivotIdx = -1;
    quickPivotVal = null;
    quickScanIdx = -1;
    quickLeftArr = [];
    quickRightArr = [];
    quickSettled = /* @__PURE__ */ new Set();
    constructor(algo = "bubble", n = 8) {
      this.algo = algo;
      this.n = n;
      this.reset(algo, n);
    }
    reset(algo = this.algo, n = this.n) {
      this.algo = algo;
      this.n = n;
      this.values = generateDataset(n, "random");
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
      this.quickSettled = /* @__PURE__ */ new Set();
      if (algo === "bubble") {
        this.phase = "bubble_compare";
      } else if (algo === "insertion") {
        this.phase = "insertion_place";
        this.insIdx = 1;
        this.insHeldVal = this.values[1];
      } else if (algo === "merge") {
        const splits = [];
        const merges = [];
        const build = (lo, hi, depth) => {
          if (lo >= hi) return;
          const mid = lo + hi >> 1;
          if (depth < 2 && hi - lo >= 2) {
            splits.push({ kind: "split", lo, hi, mid });
          }
          build(lo, mid, depth + 1);
          build(mid + 1, hi, depth + 1);
          merges.push({ kind: "merge", lo, hi, mid });
        };
        build(0, n - 1, 0);
        splits.sort((a, b) => b.hi - b.lo - (a.hi - a.lo));
        this.mergeQueue = [...splits, ...merges];
        this.totalMergeTasks = Math.max(1, this.mergeQueue.length);
        this.advanceMergeTask();
      } else if (algo === "quick") {
        this.quickStack = [{ lo: 0, hi: n - 1 }];
        this.advanceQuickRange();
      }
    }
    isSorted(arr) {
      for (let i = 1; i < arr.length; i++) {
        if (arr[i - 1] > arr[i]) return false;
      }
      return true;
    }
    isComplete() {
      return this.phase === "complete";
    }
    currentPhase() {
      return this.phase;
    }
    // ---- Bubble Actions ----
    handleBubbleChoice(shouldSwap) {
      if (this.phase !== "bubble_compare") return this.err("Not in Bubble compare phase");
      const a = this.values[this.bIdx];
      const b = this.values[this.bIdx + 1];
      const needsSwap = a > b;
      if (shouldSwap !== needsSwap) {
        this.mistakes++;
        this.streak = 0;
        return {
          ok: false,
          sfx: "error",
          points: 0,
          rushDelta: -6,
          message: needsSwap ? `${a} > ${b} \u2014 SWAP them!` : `${a} \u2264 ${b} \u2014 already ordered, KEEP!`
        };
      }
      this.comparisons++;
      this.stepsDone++;
      this.streak++;
      let sfx = "compare";
      if (needsSwap) {
        this.values[this.bIdx] = b;
        this.values[this.bIdx + 1] = a;
        this.swaps++;
        this.bSwappedInPass = true;
        sfx = "swap";
      }
      const earnedTurbo = this.checkStreakTurbo();
      this.bIdx++;
      if (this.bIdx >= this.n - 1 - this.bPass) {
        if (!this.bSwappedInPass || this.bPass >= this.n - 2 || this.isSorted(this.values)) {
          this.phase = "complete";
          return {
            ok: true,
            sfx: "complete",
            points: 250,
            rushDelta: 14,
            completed: true,
            earnedTurbo,
            message: "BUBBLE SORT COMPLETE!"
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
        message: needsSwap ? `Swapped ${a} \u2194 ${b}` : `Kept ${a} \u2264 ${b}`
      };
    }
    // ---- Insertion Actions ----
    handleInsertionSlot(slotIndex) {
      if (this.phase !== "insertion_place") return this.err("Not in Insertion phase");
      const val = this.insHeldVal;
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
          sfx: "error",
          points: 0,
          rushDelta: -6,
          message: `Place [${val}] in sorted order inside the left subarray!`
        };
      }
      const shifts = this.insIdx - correctSlot;
      this.comparisons += Math.min(this.insIdx, shifts + 1);
      this.swaps += shifts;
      for (let k = this.insIdx; k > correctSlot; k--) {
        this.values[k] = this.values[k - 1];
      }
      this.values[correctSlot] = val;
      this.stepsDone++;
      this.streak++;
      const earnedTurbo = this.checkStreakTurbo();
      this.insIdx++;
      if (this.insIdx >= this.n) {
        this.phase = "complete";
        return {
          ok: true,
          sfx: "complete",
          points: 300,
          rushDelta: 16,
          completed: true,
          earnedTurbo,
          message: "INSERTION SORT COMPLETE!"
        };
      }
      this.insHeldVal = this.values[this.insIdx];
      return {
        ok: true,
        sfx: "swap",
        points: 120,
        rushDelta: 11,
        earnedTurbo,
        message: `Inserted [${val}] at slot ${correctSlot + 1}`
      };
    }
    // ---- Merge Actions ----
    advanceMergeTask() {
      const next = this.mergeQueue.shift() ?? null;
      this.currentMerge = next;
      if (!next) {
        this.phase = "complete";
        return;
      }
      if (next.kind === "split") {
        this.phase = "merge_split";
        this.mergeLeftArr = [];
        this.mergeRightArr = [];
        this.mergeOutArr = [];
      } else {
        this.phase = "merge_pick";
        this.mergeLeftArr = this.values.slice(next.lo, next.mid + 1);
        this.mergeRightArr = this.values.slice(next.mid + 1, next.hi + 1);
        this.mergeLeftPtr = 0;
        this.mergeRightPtr = 0;
        this.mergeOutArr = [];
      }
    }
    handleMergeSplit() {
      if (this.phase !== "merge_split" || !this.currentMerge) {
        return this.err("Not in Merge Split phase");
      }
      const { lo, mid, hi } = this.currentMerge;
      this.stepsDone++;
      this.streak++;
      this.doneMergeTasks++;
      const earnedTurbo = this.checkStreakTurbo();
      this.advanceMergeTask();
      return {
        ok: true,
        sfx: "split",
        points: 130,
        rushDelta: 12,
        earnedTurbo,
        message: `Split [${lo + 1}..${hi + 1}] \u2192 [${lo + 1}..${mid + 1}] | [${mid + 2}..${hi + 1}]`
      };
    }
    handleMergePick(side) {
      if (this.phase !== "merge_pick" || !this.currentMerge) {
        return this.err("Not in Merge Pick phase");
      }
      const leftAvail = this.mergeLeftPtr < this.mergeLeftArr.length;
      const rightAvail = this.mergeRightPtr < this.mergeRightArr.length;
      const leftVal = leftAvail ? this.mergeLeftArr[this.mergeLeftPtr] : Infinity;
      const rightVal = rightAvail ? this.mergeRightArr[this.mergeRightPtr] : Infinity;
      const correctSide = leftVal <= rightVal ? "left" : "right";
      if (side !== correctSide) {
        this.mistakes++;
        this.streak = 0;
        return {
          ok: false,
          sfx: "error",
          points: 0,
          rushDelta: -6,
          message: `Pick the SMALLER front crate (${Math.min(leftVal, rightVal)})!`
        };
      }
      if (leftAvail && rightAvail) this.comparisons++;
      const picked = side === "left" ? this.mergeLeftArr[this.mergeLeftPtr++] : this.mergeRightArr[this.mergeRightPtr++];
      this.mergeOutArr.push(picked);
      this.swaps++;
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
      if (this.mergeLeftPtr >= this.mergeLeftArr.length && this.mergeRightPtr >= this.mergeRightArr.length) {
        for (let k = 0; k < this.mergeOutArr.length; k++) {
          this.values[this.currentMerge.lo + k] = this.mergeOutArr[k];
        }
        this.doneMergeTasks++;
        this.advanceMergeTask();
        if (this.isComplete()) {
          return {
            ok: true,
            sfx: "complete",
            points: 300,
            rushDelta: 16,
            completed: true,
            earnedTurbo,
            message: "MERGE SORT COMPLETE!"
          };
        }
        return {
          ok: true,
          sfx: "swap",
          points: 110,
          rushDelta: 10,
          earnedTurbo,
          message: `Merged [${picked}] \u2014 subarray sorted!`
        };
      }
      return {
        ok: true,
        sfx: "compare",
        points: 85,
        rushDelta: 8,
        earnedTurbo,
        message: `Merged [${picked}]`
      };
    }
    // ---- Quick Sort Actions ----
    advanceQuickRange() {
      while (this.quickStack.length > 0) {
        const next = this.quickStack.pop();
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
        this.phase = "quick_pivot";
        return;
      }
      for (let i = 0; i < this.n; i++) this.quickSettled.add(i);
      this.quickActive = null;
      this.phase = "complete";
    }
    handleQuickPivot(index) {
      if (this.phase !== "quick_pivot" || !this.quickActive) {
        return this.err("Not in Quick Pivot phase");
      }
      const { lo, hi } = this.quickActive;
      if (index < lo || index > hi) {
        this.mistakes++;
        return {
          ok: false,
          sfx: "error",
          points: 0,
          rushDelta: -4,
          message: `Select a pivot crate inside the highlighted range!`
        };
      }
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
      this.phase = "quick_partition";
      this.stepsDone++;
      this.streak++;
      const earnedTurbo = this.checkStreakTurbo();
      return {
        ok: true,
        sfx: "pivot",
        points: 110,
        rushDelta: 10,
        earnedTurbo,
        message: `Locked Pivot [${this.quickPivotVal}]`
      };
    }
    handleQuickPartition(side) {
      if (this.phase !== "quick_partition" || !this.quickActive || this.quickPivotVal === null) {
        return this.err("Not in Quick Partition phase");
      }
      const { lo, hi } = this.quickActive;
      const val = this.values[this.quickScanIdx];
      const correctSide = val < this.quickPivotVal ? "left" : "right";
      if (side !== correctSide) {
        this.mistakes++;
        this.streak = 0;
        return {
          ok: false,
          sfx: "error",
          points: 0,
          rushDelta: -6,
          message: correctSide === "left" ? `[${val}] < Pivot [${this.quickPivotVal}] \u2014 route LEFT!` : `[${val}] \u2265 Pivot [${this.quickPivotVal}] \u2014 route RIGHT!`
        };
      }
      this.comparisons++;
      if (side === "left") {
        this.quickLeftArr.push(val);
      } else {
        this.quickRightArr.push(val);
      }
      this.quickScanIdx++;
      this.stepsDone++;
      this.streak++;
      const earnedTurbo = this.checkStreakTurbo();
      if (this.quickScanIdx >= hi) {
        const pivotPos = lo + this.quickLeftArr.length;
        const combined = [...this.quickLeftArr, this.quickPivotVal, ...this.quickRightArr];
        for (let k = 0; k < combined.length; k++) {
          this.values[lo + k] = combined[k];
        }
        this.swaps += Math.max(1, this.quickLeftArr.length);
        this.quickSettled.add(pivotPos);
        if (pivotPos + 1 <= hi) this.quickStack.push({ lo: pivotPos + 1, hi });
        if (lo <= pivotPos - 1) this.quickStack.push({ lo, hi: pivotPos - 1 });
        this.advanceQuickRange();
        if (this.isComplete()) {
          return {
            ok: true,
            sfx: "complete",
            points: 320,
            rushDelta: 18,
            completed: true,
            earnedTurbo,
            message: "QUICK SORT COMPLETE!"
          };
        }
        return {
          ok: true,
          sfx: "swap",
          points: 135,
          rushDelta: 12,
          earnedTurbo,
          message: `Partitioned around [${this.quickPivotVal}]!`
        };
      }
      return {
        ok: true,
        sfx: "compare",
        points: 85,
        rushDelta: 8,
        earnedTurbo,
        message: `Routed [${val}] ${side.toUpperCase()}`
      };
    }
    // ---- Turbo Booster Consumable ----
    applyTurbo() {
      if (this.isComplete()) return this.err("Already sorted!");
      if (this.turboCharges <= 0) {
        return { ok: false, sfx: "error", points: 0, rushDelta: 0, message: "No Turbo Boosters left!" };
      }
      this.turboCharges--;
      let lastRes = {
        ok: true,
        sfx: "turbo",
        points: 180,
        rushDelta: 20,
        message: "TURBO OVERDRIVE!"
      };
      const startPhase = this.currentPhase();
      if (startPhase === "bubble_compare") {
        const passTarget = this.bPass;
        let guard = 0;
        while (this.currentPhase() === "bubble_compare" && this.bPass === passTarget && guard++ < this.n) {
          const needsSwap = this.values[this.bIdx] > this.values[this.bIdx + 1];
          lastRes = this.handleBubbleChoice(needsSwap);
        }
        const done = this.isComplete();
        return {
          ...lastRes,
          sfx: done ? "complete" : "turbo",
          points: 200,
          rushDelta: 22,
          completed: done,
          message: done ? "TURBO FINISH!" : "TURBO PASS COMPLETE!"
        };
      }
      if (startPhase === "insertion_place") {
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
          sfx: done ? "complete" : "turbo",
          points: 200,
          rushDelta: 20,
          completed: done,
          message: "TURBO INSERTION!"
        };
      }
      if (startPhase === "merge_split") {
        lastRes = this.handleMergeSplit();
        return {
          ...lastRes,
          sfx: "turbo",
          points: 200,
          rushDelta: 22,
          message: "TURBO LASER SPLIT!"
        };
      }
      if (startPhase === "merge_pick") {
        const targetTask = this.currentMerge;
        let guard = 0;
        while (this.currentPhase() === "merge_pick" && this.currentMerge === targetTask && guard++ < this.n + 2) {
          const lVal = this.mergeLeftPtr < this.mergeLeftArr.length ? this.mergeLeftArr[this.mergeLeftPtr] : Infinity;
          const rVal = this.mergeRightPtr < this.mergeRightArr.length ? this.mergeRightArr[this.mergeRightPtr] : Infinity;
          lastRes = this.handleMergePick(lVal <= rVal ? "left" : "right");
        }
        const done = this.isComplete();
        return {
          ...lastRes,
          sfx: done ? "complete" : "turbo",
          points: 220,
          rushDelta: 22,
          completed: done,
          message: done ? "TURBO MERGE FINISH!" : "TURBO MERGE COMPLETE!"
        };
      }
      if (startPhase === "quick_pivot" && this.quickActive) {
        const mid = this.quickActive.lo + this.quickActive.hi >> 1;
        lastRes = this.handleQuickPivot(mid);
        const activeRange = this.quickActive;
        let guard = 0;
        while (this.currentPhase() === "quick_partition" && this.quickActive === activeRange && guard++ < this.n + 2) {
          const val = this.values[this.quickScanIdx];
          lastRes = this.handleQuickPartition(val < (this.quickPivotVal ?? 0) ? "left" : "right");
        }
        const done = this.isComplete();
        return {
          ...lastRes,
          sfx: done ? "complete" : "turbo",
          points: 230,
          rushDelta: 24,
          completed: done,
          message: done ? "TURBO QUICKSORT FINISH!" : "TURBO PIVOT & PARTITION!"
        };
      }
      if (startPhase === "quick_partition" && this.quickActive) {
        const activeRange = this.quickActive;
        let guard = 0;
        while (this.currentPhase() === "quick_partition" && this.quickActive === activeRange && guard++ < this.n + 2) {
          const val = this.values[this.quickScanIdx];
          lastRes = this.handleQuickPartition(val < (this.quickPivotVal ?? 0) ? "left" : "right");
        }
        const done = this.isComplete();
        return {
          ...lastRes,
          sfx: done ? "complete" : "turbo",
          points: 220,
          rushDelta: 22,
          completed: done,
          message: done ? "TURBO QUICKSORT FINISH!" : "TURBO PARTITION COMPLETE!"
        };
      }
      return lastRes;
    }
    checkStreakTurbo() {
      if (this.streak > 0 && this.streak % 6 === 0 && this.turboCharges < 5) {
        this.turboCharges++;
        return true;
      }
      return false;
    }
    err(msg) {
      return { ok: false, sfx: "error", points: 0, rushDelta: 0, message: msg };
    }
    getSnapshot() {
      const sortedIndices = [];
      let activeIndices = [];
      let rangeStart = 0;
      let rangeEnd = this.n - 1;
      let midIndex = -1;
      let heldValue = null;
      let heldIndex = -1;
      let validInsertSlots = [];
      let prompt;
      if (this.phase === "complete") {
        for (let i = 0; i < this.n; i++) sortedIndices.push(i);
        prompt = {
          phase: "complete",
          headline: "ARRAY SORTED!",
          hint: "All crates verified in ascending order."
        };
      } else if (this.phase === "bubble_compare") {
        for (let i = this.n - this.bPass; i < this.n; i++) sortedIndices.push(i);
        activeIndices = [this.bIdx, this.bIdx + 1];
        rangeStart = 0;
        rangeEnd = this.n - 1 - this.bPass;
        const a = this.values[this.bIdx];
        const b = this.values[this.bIdx + 1];
        prompt = {
          phase: "bubble_compare",
          headline: `COMPARE [${a}] vs [${b}]`,
          hint: "Swap if left > right, or Keep if already in order (or tap crates)",
          primaryLabel: "SWAP [S]",
          secondaryLabel: "KEEP [K]"
        };
      } else if (this.phase === "insertion_place") {
        for (let i = 0; i < this.insIdx; i++) sortedIndices.push(i);
        activeIndices = [this.insIdx];
        rangeStart = 0;
        rangeEnd = this.insIdx;
        heldValue = this.insHeldVal;
        heldIndex = this.insIdx;
        for (let s = 0; s <= this.insIdx; s++) validInsertSlots.push(s);
        prompt = {
          phase: "insertion_place",
          headline: `INSERT CRATE [${this.insHeldVal}]`,
          hint: "Tap the glowing slot in the sorted left zone where this crate belongs"
        };
      } else if (this.phase === "merge_split" && this.currentMerge) {
        rangeStart = this.currentMerge.lo;
        rangeEnd = this.currentMerge.hi;
        midIndex = this.currentMerge.mid;
        for (let i = rangeStart; i <= rangeEnd; i++) activeIndices.push(i);
        prompt = {
          phase: "merge_split",
          headline: `DIVIDE RANGE [${rangeStart + 1}..${rangeEnd + 1}]`,
          hint: "Tap the glowing Midpoint Sorter Gate (or press SPACE) to split into halves",
          primaryLabel: "SPLIT GATE [SPACE]"
        };
      } else if (this.phase === "merge_pick" && this.currentMerge) {
        rangeStart = this.currentMerge.lo;
        rangeEnd = this.currentMerge.hi;
        midIndex = this.currentMerge.mid;
        const lVal = this.mergeLeftArr[this.mergeLeftPtr];
        const rVal = this.mergeRightArr[this.mergeRightPtr];
        prompt = {
          phase: "merge_pick",
          headline: `MERGE: [${lVal}] vs [${rVal}]`,
          hint: "Tap the SMALLER front crate from Left or Right half to merge",
          primaryLabel: `LEFT [${lVal}]`,
          secondaryLabel: `RIGHT [${rVal}]`
        };
      } else if (this.phase === "quick_pivot" && this.quickActive) {
        this.quickSettled.forEach((idx) => sortedIndices.push(idx));
        rangeStart = this.quickActive.lo;
        rangeEnd = this.quickActive.hi;
        for (let i = rangeStart; i <= rangeEnd; i++) activeIndices.push(i);
        const rec = rangeStart + rangeEnd >> 1;
        prompt = {
          phase: "quick_pivot",
          headline: `SELECT PIVOT CRATE`,
          hint: `Tap any crate in [${rangeStart + 1}..${rangeEnd + 1}] (recommended: mid [${this.values[rec]}])`,
          primaryLabel: `USE MID [${this.values[rec]}]`
        };
      } else {
        this.quickSettled.forEach((idx) => sortedIndices.push(idx));
        rangeStart = this.quickActive?.lo ?? 0;
        rangeEnd = this.quickActive?.hi ?? this.n - 1;
        activeIndices = [this.quickScanIdx];
        const val = this.values[this.quickScanIdx];
        prompt = {
          phase: "quick_partition",
          headline: `PARTITION [${val}] vs PIVOT [${this.quickPivotVal}]`,
          hint: `Route [${val}] LEFT (< ${this.quickPivotVal}) or RIGHT (\u2265 ${this.quickPivotVal})`,
          primaryLabel: `LEFT (< ${this.quickPivotVal})`,
          secondaryLabel: `RIGHT (\u2265 ${this.quickPivotVal})`
        };
      }
      let progress = 0;
      if (this.phase === "complete") {
        progress = 1;
      } else if (this.algo === "bubble") {
        progress = Math.min(0.95, (this.bPass + this.bIdx / Math.max(1, this.n - 1)) / Math.max(1, this.n - 1));
      } else if (this.algo === "insertion") {
        progress = Math.min(0.95, (this.insIdx - 1) / Math.max(1, this.n - 1));
      } else if (this.algo === "merge") {
        progress = Math.min(0.95, this.doneMergeTasks / this.totalMergeTasks);
      } else if (this.algo === "quick") {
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
        partRightArr: [...this.quickRightArr]
      };
    }
  };

  // src/scenes/ArenaScene.ts
  function valueToNeonColor(val, maxVal) {
    const t = Math.max(0, Math.min(1, (val - 1) / Math.max(1, maxVal - 1)));
    const stops = [
      [0, 229, 255],
      [59, 130, 246],
      [168, 85, 247],
      [255, 77, 141],
      [255, 170, 43]
    ];
    const scaled = t * (stops.length - 1);
    const idx = Math.min(stops.length - 2, Math.floor(scaled));
    const f = scaled - idx;
    const c0 = stops[idx];
    const c1 = stops[idx + 1];
    const r = Math.round(c0[0] + (c1[0] - c0[0]) * f);
    const g = Math.round(c0[1] + (c1[1] - c0[1]) * f);
    const b = Math.round(c0[2] + (c1[2] - c0[2]) * f);
    return r << 16 | g << 8 | b;
  }
  var ArenaScene = class extends import_phaser.default.Scene {
    bus = new eventemitter3_default();
    audio;
    onSaveRecord;
    // Game state
    screen = "title";
    mode = "title";
    score = 0;
    highScore = 0;
    overtimeBonus = 0;
    rushMeter = 0;
    // 0..100
    overtime = false;
    overtimePulseCooldown = 0;
    elapsedSec = 0;
    conveyorScroll = 0;
    borderPulsePhase = 0;
    screenFlashAlpha = 0;
    screenFlashColor = 58879;
    // Title background demo lanes
    demoLanes = [];
    demoStepAccum = 0;
    demoResetTimer = 0;
    // Manual mode state
    manualEngine = new ManualSortEngine("bubble", 8);
    manualAlgo = "bubble";
    manualN = 8;
    // Benchmark race state
    raceAlgos = ["bubble", "merge"];
    raceN = 16;
    racePattern = "random";
    raceLanes = [];
    raceRunning = false;
    racePaused = false;
    raceSpeed = 2;
    // 1, 2, 5, 10, 25
    raceTurboActive = false;
    raceTurboTimer = 0;
    raceStepAccum = 0;
    raceFinishCount = 0;
    raceDataset = [];
    // Phaser display objects
    floorTile;
    gConveyor;
    gBars;
    gOverlay;
    gBorder;
    gParticles;
    cratePool = [];
    labelPool = [];
    gateSprites = [];
    laneHeaderTexts = [];
    floatingLabels = [];
    particles = [];
    clickRegions = [];
    resizeHandler;
    hudEmitAccum = 0;
    constructor() {
      super({ key: "ArenaScene" });
    }
    configure(audio, initialHighScore, onSaveRecord) {
      this.audio = audio;
      this.highScore = initialHighScore;
      this.onSaveRecord = onSaveRecord;
    }
    preload() {
      this.load.image("warehouse_floor", "assets/backgrounds/warehouse_floor.png");
      this.load.image("crate_base", "assets/sprites/crate_base.png");
      this.load.image("sorter_gate", "assets/sprites/sorter_gate.png");
      this.load.image("turbo_booster", "assets/sprites/turbo_booster.png");
    }
    create() {
      const w = this.scale.width;
      const h = this.scale.height;
      this.floorTile = this.add.tileSprite(0, 0, w, h, "warehouse_floor").setOrigin(0, 0).setDepth(0);
      this.floorTile.setTint(10465991);
      this.gConveyor = this.add.graphics().setDepth(2);
      this.gBars = this.add.graphics().setDepth(4);
      this.gOverlay = this.add.graphics().setDepth(8);
      this.gParticles = this.add.graphics().setDepth(12);
      this.gBorder = this.add.graphics().setDepth(20);
      this.cratePool = [];
      this.labelPool = [];
      this.gateSprites = [];
      this.laneHeaderTexts = [];
      for (let i = 0; i < 80; i++) {
        const sp = this.add.image(-200, -200, "crate_base").setDepth(6).setVisible(false);
        this.cratePool.push(sp);
        const txt = this.add.text(-200, -200, "", {
          fontFamily: '"Space Mono", monospace',
          fontSize: "15px",
          fontStyle: "bold",
          color: "#ffffff",
          stroke: "#06101f",
          strokeThickness: 4
        }).setOrigin(0.5).setDepth(7).setVisible(false);
        this.labelPool.push(txt);
      }
      for (let i = 0; i < 4; i++) {
        const gate = this.add.image(-200, -200, "sorter_gate").setDepth(9).setVisible(false);
        this.gateSprites.push(gate);
        const hdr = this.add.text(0, 0, "", {
          fontFamily: '"Chakra Petch", sans-serif',
          fontSize: "14px",
          fontStyle: "bold",
          color: "#e2f4ff",
          backgroundColor: "rgba(7, 16, 30, 0.78)",
          padding: { x: 8, y: 3 }
        }).setDepth(10).setVisible(false);
        this.laneHeaderTexts.push(hdr);
      }
      this.initDemoLanes();
      this.input.on("pointerdown", (pointer) => {
        this.audio?.unlockAndStartBgm();
        if (this.mode !== "manual" || this.screen !== "playing") return;
        for (const reg of this.clickRegions) {
          if (pointer.x >= reg.x && pointer.x <= reg.x + reg.w && pointer.y >= reg.y && pointer.y <= reg.y + reg.h) {
            reg.action();
            break;
          }
        }
      });
      this.resizeHandler = () => {
        const nw = this.scale.width;
        const nh = this.scale.height;
        if (this.floorTile) {
          this.floorTile.setSize(nw, nh);
        }
      };
      this.scale.on("resize", this.resizeHandler);
      this.events.once("shutdown", () => {
        if (this.resizeHandler) {
          this.scale.off("resize", this.resizeHandler);
        }
      });
      this.emitState();
    }
    initDemoLanes() {
      const data = generateDataset(24, "random");
      this.demoLanes = [new RaceLaneEngine("bubble", data), new RaceLaneEngine("merge", data)];
      this.demoStepAccum = 0;
      this.demoResetTimer = 0;
    }
    // ---- Public Mode Transitions ----
    returnToTitle() {
      this.mode = "title";
      this.screen = "title";
      this.raceRunning = false;
      this.racePaused = false;
      this.overtime = false;
      this.rushMeter = 0;
      this.initDemoLanes();
      this.emitState();
    }
    startManualMode(algo = this.manualAlgo, n = this.manualN) {
      this.audio?.unlockAndStartBgm();
      this.audio?.playClick();
      this.manualAlgo = algo;
      this.manualN = n;
      this.mode = "manual";
      this.screen = "playing";
      this.score = 0;
      this.overtimeBonus = 0;
      this.rushMeter = 12;
      this.overtime = false;
      this.elapsedSec = 0;
      this.raceRunning = false;
      this.manualEngine.reset(algo, n);
      this.emitState();
      this.bus.emit("manualUpdated", this.manualEngine.getSnapshot());
    }
    startRaceMode(algos, n, autoStart = true) {
      this.audio?.unlockAndStartBgm();
      this.audio?.playClick();
      if (algos && algos.length >= 1) {
        this.raceAlgos = [...algos];
      }
      if (n) {
        this.raceN = n;
      }
      this.mode = "race";
      this.screen = "playing";
      this.score = 0;
      this.overtimeBonus = 0;
      this.rushMeter = 10;
      this.overtime = false;
      this.elapsedSec = 0;
      this.raceTurboActive = false;
      this.raceTurboTimer = 0;
      this.raceFinishCount = 0;
      this.raceStepAccum = 0;
      this.racePaused = false;
      this.raceDataset = generateDataset(this.raceN, this.racePattern);
      this.raceLanes = this.raceAlgos.map((a) => new RaceLaneEngine(a, this.raceDataset));
      this.raceRunning = autoStart;
      this.emitState();
      this.bus.emit(
        "raceUpdated",
        this.raceLanes.map((l) => l.getSnapshot())
      );
    }
    setRaceAlgos(algos) {
      if (algos.length === 0) return;
      this.raceAlgos = [...algos];
      this.startRaceMode(this.raceAlgos, this.raceN, true);
    }
    setRaceN(n) {
      this.raceN = n;
      if (n === 128 && this.raceSpeed < 5) {
        this.raceSpeed = 10;
      } else if (n === 16 && this.raceSpeed > 5) {
        this.raceSpeed = 2;
      }
      this.startRaceMode(this.raceAlgos, this.raceN, true);
    }
    setRacePattern(pattern) {
      this.racePattern = pattern;
      this.startRaceMode(this.raceAlgos, this.raceN, true);
    }
    setRaceSpeed(speed) {
      this.raceSpeed = speed;
      this.audio?.playClick();
      this.emitState();
    }
    toggleRacePause() {
      if (this.mode !== "race" || this.screen !== "playing") return;
      if (!this.raceRunning) {
        this.raceRunning = true;
        this.racePaused = false;
      } else {
        this.racePaused = !this.racePaused;
      }
      this.audio?.playClick();
      this.emitState();
    }
    stepRaceOnce() {
      if (this.mode !== "race" || this.screen !== "playing") return;
      this.raceRunning = true;
      this.racePaused = true;
      this.executeRaceSteps(1);
      this.emitState();
    }
    triggerRaceTurbo() {
      if (this.mode !== "race" || this.screen !== "playing") return;
      this.audio?.unlockAndStartBgm();
      this.audio?.playTurbo();
      this.raceTurboActive = true;
      this.raceTurboTimer = 4;
      this.rushMeter = Math.min(100, this.rushMeter + 38);
      if (this.rushMeter >= 70 && !this.overtime) {
        this.overtime = true;
        this.audio?.playOvertime();
      }
      this.screenFlashColor = 58879;
      this.screenFlashAlpha = 0.28;
      this.spawnBurst(this.scale.width * 0.5, this.scale.height * 0.45, 58879, 26);
      this.spawnFloatingText(this.scale.width * 0.5, this.scale.height * 0.35, "TURBO OVERDRIVE! \xD72.5", "#00e5ff");
      if (this.racePaused) {
        this.racePaused = false;
        this.raceRunning = true;
      }
      this.emitState();
    }
    // ---- Manual Controls ----
    performManualPrimary() {
      if (this.mode !== "manual" || this.screen !== "playing") return;
      const snap = this.manualEngine.getSnapshot();
      let res;
      if (snap.phase === "bubble_compare") {
        res = this.manualEngine.handleBubbleChoice(true);
      } else if (snap.phase === "merge_split") {
        res = this.manualEngine.handleMergeSplit();
      } else if (snap.phase === "merge_pick") {
        res = this.manualEngine.handleMergePick("left");
      } else if (snap.phase === "quick_pivot") {
        const mid = snap.rangeStart + snap.rangeEnd >> 1;
        res = this.manualEngine.handleQuickPivot(mid);
      } else if (snap.phase === "quick_partition") {
        res = this.manualEngine.handleQuickPartition("left");
      } else {
        return;
      }
      this.applyManualResult(res);
    }
    performManualSecondary() {
      if (this.mode !== "manual" || this.screen !== "playing") return;
      const snap = this.manualEngine.getSnapshot();
      let res;
      if (snap.phase === "bubble_compare") {
        res = this.manualEngine.handleBubbleChoice(false);
      } else if (snap.phase === "merge_pick") {
        res = this.manualEngine.handleMergePick("right");
      } else if (snap.phase === "quick_partition") {
        res = this.manualEngine.handleQuickPartition("right");
      } else {
        return;
      }
      this.applyManualResult(res);
    }
    performManualTurbo() {
      if (this.mode !== "manual" || this.screen !== "playing") return;
      this.audio?.unlockAndStartBgm();
      const res = this.manualEngine.applyTurbo();
      if (res.ok) {
        this.screenFlashColor = 58879;
        this.screenFlashAlpha = 0.3;
        this.cameras.main.shake(120, 4e-3);
        this.spawnBurst(this.scale.width * 0.5, this.scale.height * 0.45, 58879, 30);
      }
      this.applyManualResult(res);
    }
    applyManualResult(res) {
      this.audio?.unlockAndStartBgm();
      if (res.sfx === "compare") this.audio?.playCompare(0.6);
      else if (res.sfx === "swap") this.audio?.playSwap(0.7);
      else if (res.sfx === "split") this.audio?.playSplit();
      else if (res.sfx === "pivot") this.audio?.playPivot();
      else if (res.sfx === "turbo") this.audio?.playTurbo();
      else if (res.sfx === "complete") this.audio?.playComplete();
      else if (res.sfx === "error") {
        this.audio?.playError();
        this.cameras.main.shake(100, 5e-3);
      }
      const mult = this.getMultiplier();
      if (res.ok && res.points > 0) {
        const gained = Math.round(res.points * mult);
        this.score += gained;
        if (this.overtime) {
          const extra = Math.round(res.points * (mult - 1));
          this.overtimeBonus += extra;
        }
        this.spawnBurst(
          this.scale.width * 0.5,
          this.scale.height * 0.48,
          res.sfx === "turbo" ? 58879 : 3718648,
          res.sfx === "turbo" ? 28 : 12
        );
        this.spawnFloatingText(
          this.scale.width * 0.5,
          this.scale.height * 0.36,
          res.earnedTurbo ? `+${gained}  +1 TURBO!` : `+${gained}`,
          this.overtime ? "#38e8ff" : "#a5f3fc"
        );
      } else if (!res.ok && res.message) {
        this.spawnFloatingText(this.scale.width * 0.5, this.scale.height * 0.36, res.message, "#ff5c8a");
      }
      this.rushMeter = Math.max(0, Math.min(100, this.rushMeter + res.rushDelta));
      if (this.rushMeter >= 70 && !this.overtime) {
        this.overtime = true;
        this.audio?.playOvertime();
        this.spawnFloatingText(this.scale.width * 0.5, this.scale.height * 0.28, "OVERTIME CRUNCH! \xD72.0", "#00e5ff");
      }
      const snap = this.manualEngine.getSnapshot();
      this.bus.emit("manualUpdated", snap, res.message ? { ok: res.ok, text: res.message } : void 0);
      if (res.completed) {
        this.finishManualRun(snap);
      }
      this.emitState();
    }
    finishManualRun(snap) {
      this.screen = "gameover";
      const timeBonus = Math.max(0, Math.round((45 - this.elapsedSec) * 20));
      this.score += timeBonus;
      if (this.score > this.highScore) this.highScore = this.score;
      const grade = snap.mistakes === 0 && this.elapsedSec < 28 ? "S+" : snap.mistakes <= 1 ? "S" : snap.mistakes <= 3 ? "A" : "B";
      this.onSaveRecord?.(this.score, grade, snap.algo, false);
      const meta = ALGO_META[snap.algo];
      const insight = snap.algo === "merge" || snap.algo === "quick" ? `${meta.name} runs in ${meta.complexity} \u2014 divide-and-conquer cuts problem size in half each level!` : `${meta.name} runs in ${meta.complexity} \u2014 easy on small arrays, but work quadruples when N doubles!`;
      const summary = {
        mode: "manual",
        grade,
        score: this.score,
        overtimeBonus: this.overtimeBonus,
        elapsedSec: this.elapsedSec,
        headline: `${meta.name.toUpperCase()} MASTERED!`,
        insight,
        n: snap.n,
        algo: snap.algo,
        comparisons: snap.comparisons,
        swaps: snap.swaps,
        mistakes: snap.mistakes
      };
      this.bus.emit("resultReady", summary);
    }
    // ---- Deterministic Simulation Step (used by update() and window.game.sim()) ----
    stepSimulation(dt) {
      const safeDt = Math.min(0.1, Math.max(0, dt));
      this.conveyorScroll = (this.conveyorScroll + safeDt * (this.overtime ? 110 : 48)) % 64;
      this.borderPulsePhase += safeDt * (this.overtime ? 6.8 : 2.2);
      if (this.screenFlashAlpha > 0) {
        this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - safeDt * 1.4);
      }
      this.updateParticles(safeDt);
      if (this.mode === "title") {
        this.stepDemo(safeDt);
        return;
      }
      if (this.screen !== "playing") return;
      const rushAccel = this.overtime ? 1.35 : 1;
      this.elapsedSec += safeDt * rushAccel;
      if (this.mode === "manual") {
        if (this.elapsedSec >= 16 && this.rushMeter < 72) {
          this.rushMeter = Math.min(100, this.rushMeter + safeDt * 9);
        } else {
          this.rushMeter = Math.min(100, this.rushMeter + safeDt * 1.6);
        }
        if (this.rushMeter >= 70 && !this.overtime) {
          this.overtime = true;
          this.audio?.playOvertime();
        }
        if (this.overtime) {
          this.overtimePulseCooldown -= safeDt;
          if (this.overtimePulseCooldown <= 0) {
            this.overtimePulseCooldown = 2.6;
            this.audio?.playOvertime();
          }
        }
      } else if (this.mode === "race" && this.raceRunning && !this.racePaused) {
        if (this.raceTurboActive) {
          this.raceTurboTimer -= safeDt;
          if (this.raceTurboTimer <= 0) {
            this.raceTurboActive = false;
          }
        }
        this.rushMeter = Math.min(100, this.rushMeter + safeDt * (this.raceTurboActive ? 18 : 7.5));
        if (this.rushMeter >= 70 && !this.overtime) {
          this.overtime = true;
          this.audio?.playOvertime();
        }
        const baseRate = this.raceN === 128 ? 95 : 7.5;
        const turboBoost = this.raceTurboActive ? 2.4 : 1;
        const overtimeBoost = this.overtime ? 1.35 : 1;
        const stepsPerSec = baseRate * this.raceSpeed * turboBoost * overtimeBoost;
        this.raceStepAccum += safeDt * stepsPerSec;
        const wholeSteps = Math.floor(this.raceStepAccum);
        if (wholeSteps > 0) {
          this.raceStepAccum -= wholeSteps;
          this.executeRaceSteps(Math.min(wholeSteps, 180));
        }
      }
      this.hudEmitAccum += safeDt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitState();
      }
    }
    stepDemo(dt) {
      const allDone = this.demoLanes.every((l) => l.done);
      if (allDone) {
        this.demoResetTimer += dt;
        if (this.demoResetTimer > 2.2) {
          this.initDemoLanes();
        }
        return;
      }
      this.demoStepAccum += dt * 16;
      const steps = Math.floor(this.demoStepAccum);
      if (steps > 0) {
        this.demoStepAccum -= steps;
        for (let s = 0; s < steps; s++) {
          for (const lane of this.demoLanes) {
            if (!lane.done) lane.step();
          }
        }
      }
    }
    executeRaceSteps(count) {
      let anyAudio = false;
      for (let s = 0; s < count; s++) {
        let allDone = true;
        for (const lane of this.raceLanes) {
          if (lane.done) continue;
          allDone = false;
          const ev = lane.step();
          if (ev) {
            if (ev.type === "done") {
              this.raceFinishCount++;
              lane.finishOrder = this.raceFinishCount;
              lane.finishTimeSec = this.elapsedSec;
              const bonus = Math.round((this.raceN === 128 ? 600 : 250) * this.getMultiplier());
              this.score += bonus;
              if (this.overtime) this.overtimeBonus += Math.round(bonus * 0.45);
              this.audio?.playComplete();
              this.spawnFloatingText(
                this.scale.width * 0.5,
                this.scale.height * 0.34,
                `${ALGO_META[lane.algo].shortName} FINISHED #${lane.finishOrder}!`,
                ALGO_META[lane.algo].colorHex
              );
            } else if (!anyAudio && s === count - 1) {
              anyAudio = true;
              if (ev.type === "swap") this.audio?.playSwap(ev.valueNorm);
              else this.audio?.playCompare(ev.valueNorm);
            }
            if (s % 4 === 0) {
              const pts = this.overtime ? 3 : 1;
              this.score += pts;
              if (this.overtime) this.overtimeBonus += 2;
            }
          }
        }
        if (allDone) break;
      }
      const snaps = this.raceLanes.map((l) => l.getSnapshot());
      this.bus.emit("raceUpdated", snaps);
      if (this.raceLanes.length > 0 && this.raceLanes.every((l) => l.done)) {
        this.finishRaceRun(snaps);
      }
    }
    finishRaceRun(snaps) {
      this.raceRunning = false;
      this.screen = "gameover";
      if (this.score > this.highScore) this.highScore = this.score;
      const sortedByOrder = [...snaps].sort((a, b) => a.finishOrder - b.finishOrder);
      const winner = sortedByOrder[0];
      const slowest = sortedByOrder[sortedByOrder.length - 1];
      const ratio = winner && slowest && winner.comparisons > 0 ? (slowest.comparisons / winner.comparisons).toFixed(1) : "1.0";
      const grade = this.overtime ? "S+" : this.raceN === 128 ? "S" : "A";
      this.onSaveRecord?.(this.score, grade, void 0, true);
      let insight = "";
      if (snaps.length >= 2 && winner.algo !== slowest.algo) {
        insight = `${ALGO_META[winner.algo].name} (${ALGO_META[winner.algo].complexity}) used ${ratio}\xD7 fewer comparisons than ${ALGO_META[slowest.algo].name} (${ALGO_META[slowest.algo].complexity}) on N=${this.raceN}!`;
      } else {
        insight = `${ALGO_META[winner.algo].name} sorted ${this.raceN} crates in ${winner.comparisons.toLocaleString()} comparisons and ${winner.swaps.toLocaleString()} swaps.`;
      }
      const summary = {
        mode: "race",
        grade,
        score: this.score,
        overtimeBonus: this.overtimeBonus,
        elapsedSec: this.elapsedSec,
        headline: `N=${this.raceN} BENCHMARK COMPLETE`,
        insight,
        n: this.raceN,
        lanes: snaps
      };
      this.bus.emit("resultReady", summary);
      this.emitState();
    }
    getMultiplier() {
      if (this.rushMeter >= 90) return 3;
      if (this.rushMeter >= 70) return 2;
      if (this.rushMeter >= 40) return 1.5;
      return 1;
    }
    getStateSnapshot() {
      return {
        screen: this.screen,
        mode: this.mode,
        score: this.score,
        highScore: this.highScore,
        lives: 3,
        rushMeter: Math.round(this.rushMeter),
        overtime: this.overtime,
        multiplier: this.getMultiplier(),
        elapsedSec: Number(this.elapsedSec.toFixed(2)),
        turboCharges: this.manualEngine.turboCharges,
        raceN: this.raceN,
        raceAlgos: [...this.raceAlgos],
        raceRunning: this.raceRunning,
        racePaused: this.racePaused,
        raceSpeed: this.raceSpeed,
        racePattern: this.racePattern,
        manualAlgo: this.manualAlgo,
        manualN: this.manualN,
        player: { x: Math.round(this.scale.width * 0.5), y: Math.round(this.scale.height * 0.5) }
      };
    }
    emitState() {
      this.bus.emit("stateChanged", this.getStateSnapshot());
    }
    // ---- Main Phaser Update & Rendering ----
    update(_time, delta) {
      this.stepSimulation(delta / 1e3);
      this.renderArena();
    }
    getHudInsets() {
      const topEl = document.getElementById("top-hud");
      const dockEl = this.mode === "manual" ? document.getElementById("manual-dock") : this.mode === "race" ? document.getElementById("race-dock") : null;
      const topH = topEl && !topEl.classList.contains("hidden") ? topEl.getBoundingClientRect().bottom + 8 : 60;
      const bottomH = dockEl && !dockEl.classList.contains("hidden") ? Math.max(110, this.scale.height - dockEl.getBoundingClientRect().top + 10) : 160;
      return { top: Math.round(topH), bottom: Math.round(bottomH) };
    }
    renderArena() {
      const w = this.scale.width;
      const h = this.scale.height;
      this.gConveyor.clear();
      this.gBars.clear();
      this.gOverlay.clear();
      this.gBorder.clear();
      this.gParticles.clear();
      this.clickRegions = [];
      for (const sp of this.cratePool) sp.setVisible(false);
      for (const txt of this.labelPool) txt.setVisible(false);
      for (const g of this.gateSprites) g.setVisible(false);
      for (const hdr of this.laneHeaderTexts) hdr.setVisible(false);
      this.gConveyor.fillStyle(330518, 0.52);
      this.gConveyor.fillRect(0, 0, w, h);
      if (this.mode === "title") {
        this.renderParallelLanes(
          this.demoLanes.map((l) => l.getSnapshot()),
          24,
          { top: 44, bottom: 44, left: 32, right: 32 },
          true
        );
      } else if (this.mode === "manual") {
        this.renderManualArena(w, h);
      } else if (this.mode === "race") {
        const insets = this.getHudInsets();
        this.renderParallelLanes(
          this.raceLanes.map((l) => l.getSnapshot()),
          this.raceN,
          { top: insets.top, bottom: insets.bottom, left: 18, right: 18 },
          false
        );
      }
      this.renderParticles();
      this.renderNeonBorderPulse(w, h);
    }
    renderManualArena(w, h) {
      const snap = this.manualEngine.getSnapshot();
      const insets = this.getHudInsets();
      const topSafe = insets.top;
      const bottomSafe = insets.bottom;
      const arenaH = Math.max(160, h - topSafe - bottomSafe);
      const padX = Math.max(24, Math.min(72, w * 0.06));
      const laneW = w - padX * 2;
      const n = snap.n;
      const deckY = topSafe + arenaH * 0.06;
      const deckH = arenaH * 0.88;
      this.gConveyor.fillStyle(594724, 0.88);
      this.gConveyor.fillRoundedRect(padX - 14, deckY, laneW + 28, deckH, 12);
      this.gConveyor.lineStyle(2, 1981023, 0.95);
      this.gConveyor.strokeRoundedRect(padX - 14, deckY, laneW + 28, deckH, 12);
      const beltY = deckY + deckH - 36;
      this.gConveyor.fillStyle(858929, 0.95);
      this.gConveyor.fillRect(padX - 8, beltY, laneW + 16, 26);
      this.gConveyor.lineStyle(2, 1461859, 0.55);
      for (let cx = padX - 8 + this.conveyorScroll % 32; cx < padX + laneW; cx += 32) {
        this.gConveyor.beginPath();
        this.gConveyor.moveTo(cx, beltY + 5);
        this.gConveyor.lineTo(cx + 8, beltY + 13);
        this.gConveyor.lineTo(cx, beltY + 21);
        this.gConveyor.strokePath();
      }
      const slotW = laneW / n;
      const crateSize = Math.max(26, Math.min(64, slotW * 0.76));
      const maxBarH = Math.max(54, deckH - crateSize - 76);
      const baselineY = beltY - 6;
      if (snap.phase !== "complete") {
        const rx = padX + snap.rangeStart * slotW;
        const rw = (snap.rangeEnd - snap.rangeStart + 1) * slotW;
        this.gConveyor.fillStyle(58879, 0.07);
        this.gConveyor.fillRoundedRect(rx - 2, deckY + 10, rw + 4, deckH - 48, 8);
        this.gConveyor.lineStyle(1.5, 58879, 0.45);
        this.gConveyor.strokeRoundedRect(rx - 2, deckY + 10, rw + 4, deckH - 48, 8);
      }
      let spriteIdx = 0;
      let labelIdx = 0;
      for (let i = 0; i < n; i++) {
        const val = snap.values[i];
        const cx = padX + (i + 0.5) * slotW;
        const isSorted = snap.sortedIndices.includes(i);
        const isActive = snap.activeIndices.includes(i);
        const isPivot = snap.pivotIndex === i;
        const isHeld = snap.phase === "insertion_place" && i === snap.heldIndex;
        const norm = val / n;
        const barH = Math.max(16, norm * maxBarH);
        const barW = Math.max(16, crateSize * 0.68);
        const neonColor = isPivot ? 16765286 : isSorted && snap.phase === "complete" ? 2278750 : valueToNeonColor(val, n);
        const barTop = baselineY - barH;
        this.gBars.fillStyle(neonColor, isHeld ? 0.25 : 0.72);
        this.gBars.fillRoundedRect(cx - barW / 2, barTop, barW, barH, { tl: 4, tr: 4, bl: 0, br: 0 });
        this.gBars.lineStyle(isActive || isPivot ? 2.5 : 1, isActive ? 16777215 : neonColor, 0.95);
        this.gBars.strokeRoundedRect(cx - barW / 2, barTop, barW, barH, { tl: 4, tr: 4, bl: 0, br: 0 });
        const crateY = isHeld ? deckY + crateSize * 0.65 + 6 : barTop - crateSize * 0.44;
        if (spriteIdx < this.cratePool.length) {
          const sp = this.cratePool[spriteIdx++];
          sp.setPosition(cx, crateY).setDisplaySize(crateSize, crateSize).setTint(neonColor).setAlpha(isHeld ? 1 : 0.98).setVisible(true);
        }
        if (labelIdx < this.labelPool.length) {
          const txt = this.labelPool[labelIdx++];
          txt.setPosition(cx, crateY).setText(String(val)).setFontSize(Math.max(12, Math.round(crateSize * 0.34))).setVisible(true);
        }
        if (isSorted) {
          this.gOverlay.fillStyle(2278750, 0.9);
          this.gOverlay.fillRect(cx - barW / 2, baselineY + 2, barW, 4);
        }
        if (snap.phase === "bubble_compare" && isActive) {
          this.clickRegions.push({
            x: cx - slotW * 0.5,
            y: deckY,
            w: slotW,
            h: deckH,
            action: () => this.performManualPrimary()
          });
        } else if (snap.phase === "quick_pivot" && i >= snap.rangeStart && i <= snap.rangeEnd) {
          const pulse = 0.5 + 0.5 * Math.sin(this.borderPulsePhase * 1.4);
          this.gOverlay.lineStyle(2, 11032055, 0.45 + pulse * 0.5);
          this.gOverlay.strokeRoundedRect(
            cx - crateSize * 0.56,
            crateY - crateSize * 0.56,
            crateSize * 1.12,
            crateSize * 1.12,
            6
          );
          const idxCopy = i;
          this.clickRegions.push({
            x: cx - slotW * 0.5,
            y: deckY,
            w: slotW,
            h: deckH,
            action: () => this.applyManualResult(this.manualEngine.handleQuickPivot(idxCopy))
          });
        }
      }
      const gate = this.gateSprites[0];
      if (snap.phase === "bubble_compare" && snap.activeIndices.length === 2) {
        const gx = padX + (snap.activeIndices[0] + 1) * slotW;
        gate.setPosition(gx, deckY + 24).setDisplaySize(slotW * 1.85, 36).setRotation(0).setVisible(true);
        this.gOverlay.lineStyle(2.5, 58879, 0.9);
        this.gOverlay.strokeRoundedRect(
          padX + snap.activeIndices[0] * slotW + 2,
          deckY + 12,
          slotW * 2 - 4,
          deckH - 52,
          8
        );
      } else if (snap.phase === "insertion_place") {
        const pulse = 0.5 + 0.5 * Math.sin(this.borderPulsePhase * 1.8);
        for (const slot of snap.validInsertSlots) {
          const sx = padX + slot * slotW;
          this.gOverlay.lineStyle(3, 16755243, 0.55 + pulse * 0.45);
          this.gOverlay.beginPath();
          this.gOverlay.moveTo(sx, deckY + 46);
          this.gOverlay.lineTo(sx, baselineY);
          this.gOverlay.strokePath();
          this.gOverlay.fillStyle(16755243, 0.85);
          this.gOverlay.fillTriangle(sx, deckY + 52, sx - 8, deckY + 38, sx + 8, deckY + 38);
          const slotCopy = slot;
          this.clickRegions.push({
            x: sx - Math.max(18, slotW * 0.42),
            y: deckY + 24,
            w: Math.max(36, slotW * 0.84),
            h: deckH - 44,
            action: () => this.applyManualResult(this.manualEngine.handleInsertionSlot(slotCopy))
          });
        }
      } else if (snap.phase === "merge_split" && snap.midIndex >= 0) {
        const splitX = padX + (snap.midIndex + 1) * slotW;
        const pulse = 0.5 + 0.5 * Math.sin(this.borderPulsePhase * 2);
        this.gOverlay.lineStyle(4, 58879, 0.65 + pulse * 0.35);
        this.gOverlay.beginPath();
        this.gOverlay.moveTo(splitX, deckY + 8);
        this.gOverlay.lineTo(splitX, baselineY + 8);
        this.gOverlay.strokePath();
        gate.setPosition(splitX, deckY + deckH * 0.45).setDisplaySize(108, 54).setRotation(Math.PI / 2).setVisible(true);
        this.clickRegions.push({
          x: splitX - 44,
          y: deckY,
          w: 88,
          h: deckH,
          action: () => this.performManualPrimary()
        });
      } else if (snap.phase === "merge_pick") {
        const cardW = Math.min(180, laneW * 0.34);
        const cardH = 66;
        const cy = deckY + 46;
        const leftX = w * 0.5 - cardW - 22;
        const rightX = w * 0.5 + 22;
        const lVal = snap.mergeLeftArr[snap.mergeLeftPtr];
        const rVal = snap.mergeRightArr[snap.mergeRightPtr];
        this.gOverlay.fillStyle(794938, 0.94);
        this.gOverlay.fillRoundedRect(leftX, cy - cardH / 2, cardW, cardH, 10);
        this.gOverlay.lineStyle(2.5, 58879, 0.95);
        this.gOverlay.strokeRoundedRect(leftX, cy - cardH / 2, cardW, cardH, 10);
        if (labelIdx < this.labelPool.length) {
          this.labelPool[labelIdx++].setPosition(leftX + cardW / 2, cy).setText(`LEFT FRONT: [${lVal}]`).setFontSize(15).setVisible(true);
        }
        this.clickRegions.push({
          x: leftX,
          y: cy - cardH / 2,
          w: cardW,
          h: cardH,
          action: () => this.performManualPrimary()
        });
        this.gOverlay.fillStyle(794938, 0.94);
        this.gOverlay.fillRoundedRect(rightX, cy - cardH / 2, cardW, cardH, 10);
        this.gOverlay.lineStyle(2.5, 11032055, 0.95);
        this.gOverlay.strokeRoundedRect(rightX, cy - cardH / 2, cardW, cardH, 10);
        if (labelIdx < this.labelPool.length) {
          this.labelPool[labelIdx++].setPosition(rightX + cardW / 2, cy).setText(`RIGHT FRONT: [${rVal}]`).setFontSize(15).setVisible(true);
        }
        this.clickRegions.push({
          x: rightX,
          y: cy - cardH / 2,
          w: cardW,
          h: cardH,
          action: () => this.performManualSecondary()
        });
      } else if (snap.phase === "quick_partition" && snap.pivotValue !== null) {
        const cardW = Math.min(185, laneW * 0.34);
        const cardH = 60;
        const cy = deckY + 42;
        const leftX = w * 0.5 - cardW - 24;
        const rightX = w * 0.5 + 24;
        this.gOverlay.fillStyle(729656, 0.94);
        this.gOverlay.fillRoundedRect(leftX, cy - cardH / 2, cardW, cardH, 10);
        this.gOverlay.lineStyle(2.5, 58879, 0.95);
        this.gOverlay.strokeRoundedRect(leftX, cy - cardH / 2, cardW, cardH, 10);
        if (labelIdx < this.labelPool.length) {
          this.labelPool[labelIdx++].setPosition(leftX + cardW / 2, cy).setText(`\u2190 LEFT (< ${snap.pivotValue})`).setFontSize(14).setVisible(true);
        }
        this.clickRegions.push({
          x: leftX,
          y: cy - cardH / 2,
          w: cardW,
          h: cardH,
          action: () => this.performManualPrimary()
        });
        this.gOverlay.fillStyle(2036278, 0.94);
        this.gOverlay.fillRoundedRect(rightX, cy - cardH / 2, cardW, cardH, 10);
        this.gOverlay.lineStyle(2.5, 16731533, 0.95);
        this.gOverlay.strokeRoundedRect(rightX, cy - cardH / 2, cardW, cardH, 10);
        if (labelIdx < this.labelPool.length) {
          this.labelPool[labelIdx++].setPosition(rightX + cardW / 2, cy).setText(`RIGHT (\u2265 ${snap.pivotValue}) \u2192`).setFontSize(14).setVisible(true);
        }
        this.clickRegions.push({
          x: rightX,
          y: cy - cardH / 2,
          w: cardW,
          h: cardH,
          action: () => this.performManualSecondary()
        });
      }
    }
    renderParallelLanes(lanes, n, insets, isDemo) {
      const count = lanes.length;
      if (count === 0) return;
      const w = this.scale.width;
      const h = this.scale.height;
      const availW = Math.max(200, w - insets.left - insets.right);
      const availH = Math.max(120, h - insets.top - insets.bottom);
      const gapY = count > 2 ? 8 : 14;
      const laneH = (availH - gapY * (count - 1)) / count;
      let spriteIdx = 0;
      let labelIdx = 0;
      for (let li = 0; li < count; li++) {
        const lane = lanes[li];
        const meta = ALGO_META[lane.algo];
        const ly = insets.top + li * (laneH + gapY);
        this.gConveyor.fillStyle(528930, isDemo ? 0.62 : 0.88);
        this.gConveyor.fillRoundedRect(insets.left, ly, availW, laneH, 10);
        this.gConveyor.lineStyle(lane.done ? 2.5 : 1.5, lane.done ? 2278750 : meta.colorInt, lane.done ? 0.95 : 0.65);
        this.gConveyor.strokeRoundedRect(insets.left, ly, availW, laneH, 10);
        this.gConveyor.fillStyle(858929, 0.9);
        this.gConveyor.fillRect(insets.left + 8, ly + laneH - 12, availW - 16, 8);
        if (!isDemo && li < this.laneHeaderTexts.length) {
          const hdr = this.laneHeaderTexts[li];
          const medal = lane.finishOrder > 0 ? `  \u2605 #${lane.finishOrder} (${lane.finishTimeSec.toFixed(1)}s)` : "";
          hdr.setPosition(insets.left + 10, ly + 6).setText(`${meta.shortName} ${meta.complexity}  |  CMP ${lane.comparisons}  SWP ${lane.swaps}${medal}`).setColor(lane.done ? "#4ade80" : "#e2f4ff").setFontSize(laneH < 86 ? "11px" : "13px").setVisible(true);
        }
        const innerPadX = 12;
        const barAreaX = insets.left + innerPadX;
        const barAreaW = availW - innerPadX * 2;
        const barTopOffset = isDemo ? 14 : laneH < 86 ? 24 : 30;
        const barAreaH = Math.max(24, laneH - barTopOffset - 14);
        const baseY = ly + laneH - 12;
        const stepW = barAreaW / n;
        const useCrateIcons = !isDemo && n <= 16 && laneH >= 96;
        const barGap = n >= 64 ? 0.6 : Math.max(2, stepW * 0.14);
        const barW = Math.max(1.5, stepW - barGap);
        for (let i = 0; i < lane.values.length; i++) {
          const val = lane.values[i];
          const norm = val / n;
          const bh = Math.max(4, norm * barAreaH);
          const bx = barAreaX + i * stepW + barGap * 0.5;
          const by = baseY - bh;
          const isSwap = i === lane.swapA || i === lane.swapB;
          const isActive = i === lane.activeA || i === lane.activeB;
          const isPivot = i === lane.pivotIndex;
          let color = lane.done ? 2278750 : valueToNeonColor(val, n);
          if (isSwap) color = 16726938;
          else if (isPivot) color = 16765286;
          else if (isActive) color = 16777215;
          this.gBars.fillStyle(color, isDemo ? 0.65 : 0.92);
          this.gBars.fillRect(bx, by, barW, bh);
          if (n <= 128) {
            this.gBars.fillStyle(16777215, isActive || isSwap ? 0.95 : 0.4);
            this.gBars.fillRect(bx, by, barW, Math.min(3, bh));
          }
          if (useCrateIcons && spriteIdx < this.cratePool.length) {
            const cs = Math.min(28, barW * 0.92);
            const cx = bx + barW * 0.5;
            const cy = Math.max(ly + barTopOffset + cs * 0.4, by + cs * 0.45);
            this.cratePool[spriteIdx++].setPosition(cx, cy).setDisplaySize(cs, cs).setTint(color).setAlpha(0.96).setVisible(true);
            if (labelIdx < this.labelPool.length && cs >= 18) {
              this.labelPool[labelIdx++].setPosition(cx, cy).setText(String(val)).setFontSize(Math.max(10, Math.round(cs * 0.44))).setVisible(true);
            }
          }
        }
        if (!isDemo && !lane.done && lane.activeA >= 0) {
          const sx = barAreaX + (lane.activeA + 0.5) * stepW;
          this.gOverlay.lineStyle(2, 58879, 0.85);
          this.gOverlay.beginPath();
          this.gOverlay.moveTo(sx, ly + barTopOffset - 2);
          this.gOverlay.lineTo(sx, baseY);
          this.gOverlay.strokePath();
          if (li < this.gateSprites.length && n <= 16) {
            this.gateSprites[li].setPosition(sx, ly + barTopOffset + 4).setDisplaySize(Math.min(54, stepW * 1.4), 20).setRotation(0).setVisible(true);
          }
        }
      }
    }
    renderNeonBorderPulse(w, h) {
      const rushRatio = this.rushMeter / 100;
      const pulse = 0.5 + 0.5 * Math.sin(this.borderPulsePhase);
      if (this.overtime || this.raceTurboActive) {
        const glowAlpha = 0.22 + pulse * 0.42;
        const coreAlpha = 0.65 + pulse * 0.35;
        this.gBorder.lineStyle(18, 41727, glowAlpha * 0.45);
        this.gBorder.strokeRect(4, 4, w - 8, h - 8);
        this.gBorder.lineStyle(8, 58879, glowAlpha);
        this.gBorder.strokeRect(4, 4, w - 8, h - 8);
        this.gBorder.lineStyle(3, 10875900, coreAlpha);
        this.gBorder.strokeRect(3, 3, w - 6, h - 6);
      } else if (this.mode !== "title" && rushRatio > 0.25) {
        this.gBorder.lineStyle(3, 51455, 0.18 + rushRatio * 0.25);
        this.gBorder.strokeRect(2, 2, w - 4, h - 4);
      }
      if (this.screenFlashAlpha > 0) {
        this.gBorder.fillStyle(this.screenFlashColor, this.screenFlashAlpha);
        this.gBorder.fillRect(0, 0, w, h);
      }
    }
    spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const ang = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.5;
        const spd = 70 + Math.random() * 190;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2.5 + Math.random() * 3.5,
          color,
          life: 0.45 + Math.random() * 0.3,
          maxLife: 0.75
        });
      }
    }
    spawnFloatingText(x, y, msg, color) {
      const txt = this.add.text(x, y, msg, {
        fontFamily: '"Chakra Petch", sans-serif',
        fontSize: "18px",
        fontStyle: "bold",
        color,
        stroke: "#040a14",
        strokeThickness: 5
      }).setOrigin(0.5).setDepth(24);
      this.floatingLabels.push({ text: txt, vy: -46, life: 1.05, maxLife: 1.05 });
    }
    updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.floatingLabels.length - 1; i >= 0; i--) {
        const fl = this.floatingLabels[i];
        fl.text.y += fl.vy * dt;
        fl.life -= dt;
        fl.text.setAlpha(Math.max(0, fl.life / fl.maxLife));
        if (fl.life <= 0) {
          fl.text.destroy();
          this.floatingLabels.splice(i, 1);
        }
      }
    }
    renderParticles() {
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        this.gParticles.fillStyle(p.color, alpha);
        this.gParticles.fillCircle(p.x, p.y, p.size * alpha + 0.8);
      }
    }
  };

  // ../opt/pillowfort/web-kit/audio.ts
  function clamp01(v) {
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
  }
  async function readSavedMute(key) {
    const val = await loadState(key, null);
    return typeof val === "boolean" ? val : null;
  }
  function writeSavedMute(key, muted) {
    void saveState(key, muted);
  }
  function createAudio(options = {}) {
    let bgmVolume = clamp01(options.bgmVolume ?? 0.5);
    let sfxVolume = clamp01(options.sfxVolume ?? 0.8);
    let muted = Boolean(options.muted ?? false);
    const muteStorageKey = options.muteStorageKey;
    const defaultSfxMinGapMs = Math.max(0, options.defaultSfxMinGapMs ?? 40);
    const now = options.now ?? (() => performance.now());
    let ctx = null;
    let masterGain = null;
    let bgmGain = null;
    let sfxGain = null;
    let disposed = false;
    let muteExplicitlySet = false;
    const rawBytes = /* @__PURE__ */ new Map();
    const decoded = /* @__PURE__ */ new Map();
    const pendingLoads = /* @__PURE__ */ new Map();
    const registeredKeys = /* @__PURE__ */ new Set();
    const pendingDecodes = /* @__PURE__ */ new Map();
    const lastSfxAt = /* @__PURE__ */ new Map();
    let currentBgm = null;
    let pendingBgm = null;
    let loadingBgmKey = null;
    let bgmGeneration = 0;
    if (muteStorageKey) {
      void readSavedMute(muteStorageKey).then((saved) => {
        if (!disposed && !muteExplicitlySet && saved !== null) {
          muted = saved;
          syncGains();
        }
      });
    }
    function syncGains() {
      if (masterGain) masterGain.gain.value = muted ? 0 : 1;
      if (bgmGain) bgmGain.gain.value = bgmVolume;
      if (sfxGain) sfxGain.gain.value = sfxVolume;
    }
    function ensureContext() {
      if (disposed) return null;
      if (ctx) return ctx;
      const ctor = options.createContext ?? (() => {
        const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!AudioCtx) throw new Error("AudioContext unavailable");
        return new AudioCtx();
      });
      try {
        ctx = ctor();
        masterGain = ctx.createGain();
        bgmGain = ctx.createGain();
        sfxGain = ctx.createGain();
        bgmGain.connect(masterGain);
        sfxGain.connect(masterGain);
        masterGain.connect(ctx.destination);
        syncGains();
        return ctx;
      } catch {
        ctx = null;
        return null;
      }
    }
    async function fetchBytes(url) {
      try {
        const res = await fetch(String(url));
        if (!res.ok) return null;
        return await res.arrayBuffer();
      } catch {
        return null;
      }
    }
    async function resolveBuffer(keyOrUrl) {
      if (disposed) return null;
      const cached = decoded.get(keyOrUrl);
      if (cached) return cached;
      const inflight = pendingDecodes.get(keyOrUrl);
      if (inflight) return inflight;
      const task = (async () => {
        try {
          const pendingLoad = pendingLoads.get(keyOrUrl);
          if (pendingLoad) {
            await pendingLoad;
            if (disposed) return null;
            const afterLoad = decoded.get(keyOrUrl);
            if (afterLoad) return afterLoad;
          }
          const audioCtx = ensureContext();
          if (!audioCtx) return null;
          let bytes = rawBytes.get(keyOrUrl);
          if (!bytes) {
            if (registeredKeys.has(keyOrUrl)) return null;
            const fetched = await fetchBytes(keyOrUrl);
            if (!fetched || disposed) return null;
            bytes = fetched;
          }
          const buf = await audioCtx.decodeAudioData(bytes.slice(0));
          if (disposed) return null;
          rawBytes.delete(keyOrUrl);
          decoded.set(keyOrUrl, buf);
          return buf;
        } catch {
          rawBytes.delete(keyOrUrl);
          return null;
        } finally {
          pendingDecodes.delete(keyOrUrl);
        }
      })();
      pendingDecodes.set(keyOrUrl, task);
      return task;
    }
    function stopBgm(fadeMs = 0) {
      bgmGeneration++;
      pendingBgm = null;
      loadingBgmKey = null;
      if (!currentBgm) return;
      const active = currentBgm;
      currentBgm = null;
      try {
        if (fadeMs > 0 && ctx && active.gain.gain.linearRampToValueAtTime) {
          const t = ctx.currentTime;
          active.gain.gain.cancelScheduledValues?.(t);
          active.gain.gain.setValueAtTime?.(active.gain.gain.value, t);
          active.gain.gain.linearRampToValueAtTime(0, t + fadeMs / 1e3);
          active.source.stop(t + fadeMs / 1e3);
        } else {
          active.source.stop();
        }
      } catch {
      }
    }
    function startBgmNow(key, opts, gen) {
      loadingBgmKey = key;
      void resolveBuffer(key).then((buffer) => {
        if (gen === bgmGeneration && loadingBgmKey === key) {
          loadingBgmKey = null;
        }
        if (disposed || gen !== bgmGeneration || !buffer || !ctx || !bgmGain) {
          return;
        }
        if (ctx.state === "suspended") {
          pendingBgm = { key, opts };
          return;
        }
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        const targetVol = clamp01(opts.volume ?? 1);
        source.buffer = buffer;
        source.loop = opts.loop ?? true;
        source.connect(gain);
        gain.connect(bgmGain);
        const fadeMs = Math.max(0, opts.fadeMs ?? 0);
        if (fadeMs > 0 && gain.gain.linearRampToValueAtTime) {
          const t = ctx.currentTime;
          gain.gain.setValueAtTime?.(0, t);
          gain.gain.linearRampToValueAtTime(targetVol, t + fadeMs / 1e3);
        } else {
          gain.gain.value = targetVol;
        }
        source.onended = () => {
          if (currentBgm?.source === source) {
            currentBgm = null;
          }
        };
        source.start();
        currentBgm = { key, source, gain };
      });
    }
    function playBgm(keyOrUrl, opts = {}) {
      if (disposed) return;
      if (currentBgm?.key === keyOrUrl || loadingBgmKey === keyOrUrl) return;
      stopBgm(opts.fadeMs ?? 0);
      const gen = ++bgmGeneration;
      const audioCtx = ensureContext();
      if (!audioCtx || audioCtx.state === "suspended") {
        pendingBgm = { key: keyOrUrl, opts };
        return;
      }
      startBgmNow(keyOrUrl, opts, gen);
    }
    async function unlock() {
      if (disposed) return;
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      if (audioCtx.state === "suspended") {
        try {
          await audioCtx.resume();
        } catch {
          return;
        }
      }
      if (audioCtx.state === "running") {
        abort.abort();
        if (pendingBgm && !disposed) {
          const { key, opts } = pendingBgm;
          pendingBgm = null;
          startBgmNow(key, opts, bgmGeneration);
        }
      }
    }
    const abort = new AbortController();
    const win = globalThis.window;
    if (win?.addEventListener) {
      const onGesture = () => {
        void unlock();
      };
      win.addEventListener("pointerdown", onGesture, { signal: abort.signal });
      win.addEventListener("keydown", onGesture, { signal: abort.signal });
    }
    return {
      get context() {
        return ctx;
      },
      get bgmGain() {
        return bgmGain;
      },
      get sfxGain() {
        return sfxGain;
      },
      unlock,
      async load(tracks) {
        if (disposed) return { loaded: [], failed: Object.keys(tracks) };
        const loaded = [];
        const failed = [];
        await Promise.all(
          Object.entries(tracks).map(([key, url]) => {
            registeredKeys.add(key);
            const task = (async () => {
              const bytes = await fetchBytes(url);
              if (!bytes || disposed) {
                failed.push(key);
                return;
              }
              if (ctx) {
                try {
                  const buf = await ctx.decodeAudioData(bytes.slice(0));
                  if (disposed) {
                    failed.push(key);
                    return;
                  }
                  decoded.set(key, buf);
                  loaded.push(key);
                  return;
                } catch {
                  failed.push(key);
                  return;
                }
              }
              rawBytes.set(key, bytes);
              loaded.push(key);
            })();
            const tracked = task.finally(() => {
              if (pendingLoads.get(key) === tracked) {
                pendingLoads.delete(key);
              }
            });
            pendingLoads.set(key, tracked);
            return tracked;
          })
        );
        return { loaded, failed };
      },
      playBgm,
      stopBgm,
      playSfx(keyOrUrl, opts = {}) {
        if (disposed || muted) return;
        const audioCtx = ensureContext();
        if (!audioCtx || audioCtx.state === "suspended" || !sfxGain) return;
        const minGap = opts.minGapMs ?? defaultSfxMinGapMs;
        const t = now();
        const prev = lastSfxAt.get(keyOrUrl);
        if (minGap > 0 && prev !== void 0 && t - prev < minGap) return;
        lastSfxAt.set(keyOrUrl, t);
        void resolveBuffer(keyOrUrl).then((buffer) => {
          if (disposed || muted || !buffer || !ctx || !sfxGain) return;
          const source = ctx.createBufferSource();
          const gain = ctx.createGain();
          source.buffer = buffer;
          const baseRate = opts.rate ?? 1;
          const jitter = opts.jitter ?? 0;
          if (source.playbackRate) {
            source.playbackRate.value = jitter > 0 ? Math.max(0.25, baseRate + (Math.random() * 2 - 1) * jitter) : baseRate;
          }
          gain.gain.value = clamp01(opts.volume ?? 1);
          source.connect(gain);
          gain.connect(sfxGain);
          source.start();
        });
      },
      setMuted(next) {
        muteExplicitlySet = true;
        muted = Boolean(next);
        syncGains();
        if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
      },
      toggleMute() {
        muteExplicitlySet = true;
        muted = !muted;
        syncGains();
        if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
        return muted;
      },
      isMuted: () => muted,
      setBgmVolume(volume) {
        bgmVolume = clamp01(volume);
        syncGains();
      },
      setSfxVolume(volume) {
        sfxVolume = clamp01(volume);
        syncGains();
      },
      dispose() {
        disposed = true;
        stopBgm();
        abort.abort();
        const toClose = ctx;
        ctx = null;
        masterGain = null;
        bgmGain = null;
        sfxGain = null;
        void toClose?.close?.().catch(() => {
        });
      }
    };
  }

  // src/audio.ts
  var SFX_TRACKS = {
    bgm: "assets/audio/bgm_arena.mp3",
    compare: "assets/audio/sfx_compare.wav",
    swap: "assets/audio/sfx_swap.wav",
    split: "assets/audio/sfx_split.wav",
    pivot: "assets/audio/sfx_pivot.wav",
    turbo: "assets/audio/sfx_turbo.wav",
    overtime: "assets/audio/sfx_overtime.wav",
    complete: "assets/audio/sfx_complete.wav",
    error: "assets/audio/sfx_error.wav",
    click: "assets/audio/sfx_click.wav"
  };
  var ArenaAudio = class {
    mgr;
    loaded = false;
    loadingPromise = null;
    bgmStarted = false;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.65,
        muteStorageKey: "neon_sort_arena_muted",
        defaultSfxMinGapMs: 28
      });
    }
    unlockAndStartBgm() {
      this.mgr.unlock();
      if (!this.loadingPromise) {
        this.loadingPromise = this.mgr.load(SFX_TRACKS).then(() => {
          this.loaded = true;
          if (!this.bgmStarted) {
            this.bgmStarted = true;
            this.mgr.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 450 });
          }
        });
      } else if (this.loaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 300 });
      }
    }
    isMuted() {
      return this.mgr.isMuted();
    }
    toggleMute() {
      this.unlockAndStartBgm();
      const muted = this.mgr.toggleMute();
      if (!muted) {
        this.playClick();
      }
      return muted;
    }
    playCompare(normalizedVal = 0.5) {
      if (!this.loaded) return;
      const rate = 0.72 + Math.max(0, Math.min(1, normalizedVal)) * 0.75;
      this.mgr.playSfx("compare", { volume: 0.32, rate, minGapMs: 35 });
    }
    playSwap(normalizedVal = 0.5) {
      if (!this.loaded) return;
      const rate = 0.8 + Math.max(0, Math.min(1, normalizedVal)) * 0.55;
      this.mgr.playSfx("swap", { volume: 0.52, rate, minGapMs: 32 });
    }
    playSplit() {
      if (!this.loaded) return;
      this.mgr.playSfx("split", { volume: 0.65, rate: 1, minGapMs: 40 });
    }
    playPivot() {
      if (!this.loaded) return;
      this.mgr.playSfx("pivot", { volume: 0.62, rate: 1, minGapMs: 40 });
    }
    playTurbo() {
      if (!this.loaded) return;
      this.mgr.playSfx("turbo", { volume: 0.78, rate: 1, minGapMs: 80 });
    }
    playOvertime() {
      if (!this.loaded) return;
      this.mgr.playSfx("overtime", { volume: 0.55, rate: 1, minGapMs: 320 });
    }
    playComplete() {
      if (!this.loaded) return;
      this.mgr.playSfx("complete", { volume: 0.75, rate: 1, minGapMs: 120 });
    }
    playError() {
      if (!this.loaded) return;
      this.mgr.playSfx("error", { volume: 0.55, rate: 1, minGapMs: 80 });
    }
    playClick() {
      if (!this.loaded) return;
      this.mgr.playSfx("click", { volume: 0.45, rate: 1, minGapMs: 25 });
    }
  };

  // src/ui/HudController.ts
  var HudController = class {
    scene;
    audio;
    save;
    titleOverlay;
    topHud;
    manualDock;
    raceDock;
    resultModal;
    // Top HUD elements
    hudModeBadge;
    hudScore;
    hudMult;
    hudRushFill;
    hudRushBadge;
    hudTimer;
    btnMute;
    // Title stats
    titleBestScore;
    titleMasteryCount;
    // Manual Dock elements
    manualPromptHead;
    manualPromptHint;
    manualBtnPrimary;
    manualBtnSecondary;
    manualBtnTurbo;
    manualTurboCount;
    manualCmpCount;
    manualSwpCount;
    manualProgressFill;
    // Race Dock elements
    raceCmpGraph;
    raceSwpGraph;
    raceBtnPlay;
    raceSpeedLabel;
    // Result Modal elements
    resGrade;
    resHeadline;
    resInsight;
    resStats;
    resPrimaryCta;
    resReplayBtn;
    lastSummary = null;
    currentState = null;
    constructor(scene, audio, save) {
      this.scene = scene;
      this.audio = audio;
      this.save = save;
      this.titleOverlay = this.el("title-overlay");
      this.topHud = this.el("top-hud");
      this.manualDock = this.el("manual-dock");
      this.raceDock = this.el("race-dock");
      this.resultModal = this.el("result-modal");
      this.hudModeBadge = this.el("hud-mode-badge");
      this.hudScore = this.el("hud-score");
      this.hudMult = this.el("hud-mult");
      this.hudRushFill = this.el("hud-rush-fill");
      this.hudRushBadge = this.el("hud-rush-badge");
      this.hudTimer = this.el("hud-timer");
      this.btnMute = this.el("btn-mute");
      this.titleBestScore = this.el("title-best-score");
      this.titleMasteryCount = this.el("title-mastery-count");
      this.manualPromptHead = this.el("manual-prompt-head");
      this.manualPromptHint = this.el("manual-prompt-hint");
      this.manualBtnPrimary = this.el("manual-btn-primary");
      this.manualBtnSecondary = this.el("manual-btn-secondary");
      this.manualBtnTurbo = this.el("manual-btn-turbo");
      this.manualTurboCount = this.el("manual-turbo-count");
      this.manualCmpCount = this.el("manual-cmp-count");
      this.manualSwpCount = this.el("manual-swp-count");
      this.manualProgressFill = this.el("manual-progress-fill");
      this.raceCmpGraph = this.el("race-cmp-graph");
      this.raceSwpGraph = this.el("race-swp-graph");
      this.raceBtnPlay = this.el("race-btn-play");
      this.raceSpeedLabel = this.el("race-speed-label");
      this.resGrade = this.el("res-grade");
      this.resHeadline = this.el("res-headline");
      this.resInsight = this.el("res-insight");
      this.resStats = this.el("res-stats");
      this.resPrimaryCta = this.el("res-primary-cta");
      this.resReplayBtn = this.el("res-replay-btn");
      this.bindEvents();
      this.refreshTitleMeta();
    }
    el(id) {
      const node = document.getElementById(id);
      if (!node) throw new Error(`Missing HUD element #${id}`);
      return node;
    }
    updateSave(save) {
      this.save = save;
      this.refreshTitleMeta();
    }
    refreshTitleMeta() {
      this.titleBestScore.textContent = this.save.highScore.toLocaleString();
      this.titleMasteryCount.textContent = `${this.save.masteredAlgos.length} / 4`;
      document.querySelectorAll("[data-manual-algo]").forEach((btn) => {
        const algo = btn.dataset.manualAlgo;
        btn.classList.toggle("mastered", this.save.masteredAlgos.includes(algo));
      });
    }
    bindEvents() {
      this.el("btn-start-race").addEventListener("click", () => {
        this.scene.startRaceMode(["bubble", "merge"], 16, true);
      });
      this.el("btn-start-manual").addEventListener("click", () => {
        this.scene.startManualMode("bubble", 8);
      });
      this.el("btn-start-race-128").addEventListener("click", () => {
        this.scene.setRaceSpeed(10);
        this.scene.startRaceMode(["bubble", "insertion", "merge", "quick"], 128, true);
      });
      this.el("btn-home").addEventListener("click", () => {
        this.audio.playClick();
        this.resultModal.classList.add("hidden");
        this.scene.returnToTitle();
      });
      this.btnMute.addEventListener("click", () => {
        const muted = this.audio.toggleMute();
        this.btnMute.textContent = muted ? "AUDIO OFF" : "AUDIO ON";
        this.btnMute.classList.toggle("muted", muted);
      });
      document.querySelectorAll("[data-manual-algo]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const algo = btn.dataset.manualAlgo;
          this.resultModal.classList.add("hidden");
          this.scene.startManualMode(algo, this.currentState?.manualN ?? 8);
        });
      });
      document.querySelectorAll("[data-manual-n]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const n = Number(btn.dataset.manualN);
          this.resultModal.classList.add("hidden");
          this.scene.startManualMode(this.currentState?.manualAlgo ?? "bubble", n);
        });
      });
      this.manualBtnPrimary.addEventListener("click", () => this.scene.performManualPrimary());
      this.manualBtnSecondary.addEventListener("click", () => this.scene.performManualSecondary());
      this.manualBtnTurbo.addEventListener("click", () => this.scene.performManualTurbo());
      this.el("manual-btn-reset").addEventListener("click", () => {
        this.scene.startManualMode(this.currentState?.manualAlgo ?? "bubble", this.currentState?.manualN ?? 8);
      });
      this.el("manual-btn-to-race").addEventListener("click", () => {
        this.scene.startRaceMode(["bubble", "merge"], 16, true);
      });
      document.querySelectorAll("[data-race-algo]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const algo = btn.dataset.raceAlgo;
          const cur = new Set(this.currentState?.raceAlgos ?? ["bubble", "merge"]);
          if (cur.has(algo) && cur.size > 1) cur.delete(algo);
          else cur.add(algo);
          const ordered = ALL_ALGOS.filter((a) => cur.has(a));
          this.scene.setRaceAlgos(ordered);
        });
      });
      this.el("race-preset-bm").addEventListener("click", () => {
        this.scene.setRaceAlgos(["bubble", "merge"]);
      });
      this.el("race-preset-all").addEventListener("click", () => {
        this.scene.setRaceAlgos(["bubble", "insertion", "merge", "quick"]);
      });
      document.querySelectorAll("[data-race-n]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const n = Number(btn.dataset.raceN);
          this.resultModal.classList.add("hidden");
          this.scene.setRaceN(n);
        });
      });
      document.querySelectorAll("[data-race-pattern]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = btn.dataset.racePattern;
          this.scene.setRacePattern(p);
        });
      });
      this.raceBtnPlay.addEventListener("click", () => this.scene.toggleRacePause());
      this.el("race-btn-step").addEventListener("click", () => this.scene.stepRaceOnce());
      this.el("race-btn-turbo").addEventListener("click", () => this.scene.triggerRaceTurbo());
      this.el("race-btn-reset").addEventListener("click", () => {
        this.scene.startRaceMode(this.currentState?.raceAlgos, this.currentState?.raceN, true);
      });
      this.el("race-btn-speed").addEventListener("click", () => {
        const speeds = [1, 2, 5, 10, 25];
        const cur = this.currentState?.raceSpeed ?? 2;
        const idx = speeds.indexOf(cur);
        const next = speeds[(idx + 1) % speeds.length];
        this.scene.setRaceSpeed(next);
      });
      this.el("race-btn-to-manual").addEventListener("click", () => {
        this.scene.startManualMode(this.currentState?.manualAlgo ?? "bubble", 8);
      });
      this.resPrimaryCta.addEventListener("click", () => {
        this.resultModal.classList.add("hidden");
        if (!this.lastSummary) return;
        if (this.lastSummary.mode === "race") {
          if (this.lastSummary.n === 16) {
            this.scene.setRaceSpeed(10);
            this.scene.startRaceMode(this.currentState?.raceAlgos ?? ["bubble", "merge"], 128, true);
          } else {
            this.scene.startRaceMode(["bubble", "insertion", "merge", "quick"], 128, true);
          }
        } else {
          const curIdx = ALL_ALGOS.indexOf(this.lastSummary.algo ?? "bubble");
          if (curIdx >= 0 && curIdx < ALL_ALGOS.length - 1) {
            this.scene.startManualMode(ALL_ALGOS[curIdx + 1], this.currentState?.manualN ?? 8);
          } else {
            this.scene.startRaceMode(["bubble", "merge"], 16, true);
          }
        }
      });
      this.resReplayBtn.addEventListener("click", () => {
        this.resultModal.classList.add("hidden");
        if (!this.lastSummary) return;
        if (this.lastSummary.mode === "race") {
          this.scene.startRaceMode(this.currentState?.raceAlgos, this.currentState?.raceN, true);
        } else {
          this.scene.startManualMode(this.lastSummary.algo ?? "bubble", this.lastSummary.n);
        }
      });
      this.el("res-menu-btn").addEventListener("click", () => {
        this.resultModal.classList.add("hidden");
        this.scene.returnToTitle();
      });
      window.addEventListener("keydown", (e) => {
        if (e.repeat) return;
        const key = e.key.toLowerCase();
        if (key === "m") {
          const muted = this.audio.toggleMute();
          this.btnMute.textContent = muted ? "AUDIO OFF" : "AUDIO ON";
          this.btnMute.classList.toggle("muted", muted);
          return;
        }
        if (!this.currentState || this.currentState.screen !== "playing") return;
        if (this.currentState.mode === "manual") {
          if (key === "s" || key === " " || key === "arrowleft" || key === "a") {
            e.preventDefault();
            this.scene.performManualPrimary();
          } else if (key === "k" || key === "arrowright" || key === "d") {
            e.preventDefault();
            this.scene.performManualSecondary();
          } else if (key === "t") {
            e.preventDefault();
            this.scene.performManualTurbo();
          }
        } else if (this.currentState.mode === "race") {
          if (key === " ") {
            e.preventDefault();
            this.scene.toggleRacePause();
          } else if (key === "t") {
            e.preventDefault();
            this.scene.triggerRaceTurbo();
          }
        }
      });
      this.scene.bus.on("stateChanged", (st) => this.onStateChanged(st));
      this.scene.bus.on("manualUpdated", (snap) => this.onManualUpdated(snap));
      this.scene.bus.on("raceUpdated", (lanes) => this.onRaceUpdated(lanes));
      this.scene.bus.on("resultReady", (summary) => this.onResultReady(summary));
    }
    onStateChanged(st) {
      this.currentState = st;
      const isTitle = st.mode === "title";
      this.titleOverlay.classList.toggle("hidden", !isTitle);
      this.topHud.classList.toggle("hidden", isTitle);
      this.manualDock.classList.toggle("hidden", st.mode !== "manual");
      this.raceDock.classList.toggle("hidden", st.mode !== "race");
      if (st.screen !== "gameover") {
        this.resultModal.classList.add("hidden");
      }
      this.hudModeBadge.textContent = st.mode === "manual" ? `MANUAL \u2022 ${ALGO_META[st.manualAlgo].shortName} (N=${st.manualN})` : `BENCHMARK RACE \u2022 N=${st.raceN}`;
      this.hudScore.textContent = st.score.toLocaleString();
      this.hudMult.textContent = `${st.multiplier.toFixed(1)}\xD7`;
      this.hudMult.classList.toggle("overtime", st.overtime);
      this.hudRushFill.style.width = `${Math.min(100, Math.max(0, st.rushMeter))}%`;
      this.hudRushBadge.textContent = st.overtime ? "OVERTIME CRUNCH!" : `RUSH ${st.rushMeter}%`;
      this.hudRushBadge.classList.toggle("overtime", st.overtime);
      this.hudTimer.textContent = `${st.elapsedSec.toFixed(1)}s`;
      document.querySelectorAll("[data-manual-algo]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.manualAlgo === st.manualAlgo);
      });
      document.querySelectorAll("[data-manual-n]").forEach((btn) => {
        btn.classList.toggle("active", Number(btn.dataset.manualN) === st.manualN);
      });
      document.querySelectorAll("[data-race-algo]").forEach((btn) => {
        btn.classList.toggle("active", st.raceAlgos.includes(btn.dataset.raceAlgo));
      });
      document.querySelectorAll("[data-race-n]").forEach((btn) => {
        btn.classList.toggle("active", Number(btn.dataset.raceN) === st.raceN);
      });
      document.querySelectorAll("[data-race-pattern]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.racePattern === st.racePattern);
      });
      this.raceBtnPlay.textContent = st.racePaused || !st.raceRunning ? "RESUME" : "PAUSE";
      this.raceSpeedLabel.textContent = st.raceSpeed >= 25 ? "MAX" : `${st.raceSpeed}\xD7`;
    }
    onManualUpdated(snap) {
      this.manualPromptHead.textContent = snap.prompt.headline;
      this.manualPromptHint.textContent = snap.prompt.hint;
      if (snap.prompt.primaryLabel) {
        this.manualBtnPrimary.textContent = snap.prompt.primaryLabel;
        this.manualBtnPrimary.classList.remove("hidden");
      } else {
        this.manualBtnPrimary.classList.add("hidden");
      }
      if (snap.prompt.secondaryLabel) {
        this.manualBtnSecondary.textContent = snap.prompt.secondaryLabel;
        this.manualBtnSecondary.classList.remove("hidden");
      } else {
        this.manualBtnSecondary.classList.add("hidden");
      }
      this.manualTurboCount.textContent = `\xD7${snap.turboCharges}`;
      this.manualBtnTurbo.disabled = snap.turboCharges <= 0 || snap.phase === "complete";
      this.manualCmpCount.textContent = String(snap.comparisons);
      this.manualSwpCount.textContent = String(snap.swaps);
      this.manualProgressFill.style.width = `${Math.round(snap.progress * 100)}%`;
    }
    onRaceUpdated(lanes) {
      const maxCmp = Math.max(10, ...lanes.map((l) => l.comparisons));
      const maxSwp = Math.max(10, ...lanes.map((l) => l.swaps));
      const buildRows = (metric, maxVal) => lanes.map((l) => {
        const meta = ALGO_META[l.algo];
        const val = l[metric];
        const pct = Math.min(100, val / maxVal * 100);
        return `<div class="bar-row">
            <span class="bar-label" style="color:${meta.colorHex}">${meta.shortName}</span>
            <div class="bar-track"><div class="bar-fill" style="width:${pct.toFixed(1)}%;background:${meta.colorHex}"></div></div>
            <span class="bar-val">${val.toLocaleString()}</span>
          </div>`;
      }).join("");
      this.raceCmpGraph.innerHTML = buildRows("comparisons", maxCmp);
      this.raceSwpGraph.innerHTML = buildRows("swaps", maxSwp);
    }
    onResultReady(summary) {
      this.lastSummary = summary;
      this.resGrade.textContent = summary.grade;
      this.resHeadline.textContent = summary.headline;
      this.resInsight.textContent = summary.insight;
      if (summary.mode === "race" && summary.lanes) {
        const sorted = [...summary.lanes].sort((a, b) => a.finishOrder - b.finishOrder);
        this.resStats.innerHTML = sorted.map((l) => {
          const meta = ALGO_META[l.algo];
          return `<div class="res-row">
            <span style="color:${meta.colorHex};font-weight:700">#${l.finishOrder} ${meta.name} (${meta.complexity})</span>
            <span>CMP: <b>${l.comparisons.toLocaleString()}</b> \u2022 SWP: <b>${l.swaps.toLocaleString()}</b></span>
          </div>`;
        }).join("") + `<div class="res-row res-score-row"><span>SCORE: <b>${summary.score.toLocaleString()}</b></span><span>OVERTIME BONUS: <b>+${summary.overtimeBonus.toLocaleString()}</b></span></div>`;
        this.resPrimaryCta.textContent = summary.n === 16 ? "SCALE UP TO N=128 \u2192" : "RACE ALL 4 ON N=128 \u2192";
      } else {
        this.resStats.innerHTML = `
        <div class="res-row"><span>COMPARISONS: <b>${summary.comparisons ?? 0}</b></span><span>SWAPS: <b>${summary.swaps ?? 0}</b></span></div>
        <div class="res-row"><span>TIME: <b>${summary.elapsedSec.toFixed(1)}s</b></span><span>MISTAKES: <b>${summary.mistakes ?? 0}</b></span></div>
        <div class="res-row res-score-row"><span>SCORE: <b>${summary.score.toLocaleString()}</b></span><span>OVERTIME BONUS: <b>+${summary.overtimeBonus.toLocaleString()}</b></span></div>
      `;
        const curIdx = ALL_ALGOS.indexOf(summary.algo ?? "bubble");
        this.resPrimaryCta.textContent = curIdx >= 0 && curIdx < ALL_ALGOS.length - 1 ? `MASTER ${ALGO_META[ALL_ALGOS[curIdx + 1]].shortName} \u2192` : "BENCHMARK RACE (16 vs 128) \u2192";
      }
      this.resultModal.classList.remove("hidden");
    }
  };

  // src/main.ts
  function enableTileSpriteHardwareRepeat(game) {
    const nodes = game.renderer?.renderNodes;
    const submitter = nodes?.getNode?.("SubmitterTileSprite");
    const texturer = nodes?.getNode?.("TexturerTileSprite");
    if (!submitter || !texturer || texturer._hwRepeatPatched) return;
    texturer._hwRepeatPatched = true;
    const origRun = texturer.run;
    texturer.run = function(ctx, go, el) {
      origRun.call(this, ctx, go, el);
      const f = this.frame;
      const glTex = f?.source?.glTexture;
      const hwRepeat = !go.isCropped && glTex?.wrapS === import_phaser2.default.Textures.WrapMode.REPEAT && glTex?.wrapT === import_phaser2.default.Textures.WrapMode.REPEAT && f?.u0 === 0 && f?.v0 === 1 && f?.u1 === 1 && f?.v1 === 0;
      if (submitter._renderOptions) {
        submitter._renderOptions.wrapFrame = !hwRepeat;
      }
      if (hwRepeat && this.uvMatrix) {
        const q = this.uvMatrix.quad;
        q[1] = 1 - q[1];
        q[3] = 1 - q[3];
        q[5] = 1 - q[5];
        q[7] = 1 - q[7];
      }
    };
  }
  function hydrateSave(raw) {
    if (!raw || typeof raw !== "object") return { ...DEFAULT_SAVE, masteredAlgos: [] };
    const r = raw;
    return {
      schemaVersion: 1,
      highScore: Number.isFinite(r.highScore) ? r.highScore : 0,
      masteredAlgos: Array.isArray(r.masteredAlgos) ? [...r.masteredAlgos] : [],
      racesCompleted: Number.isFinite(r.racesCompleted) ? r.racesCompleted : 0,
      bestGrade: typeof r.bestGrade === "string" ? r.bestGrade : "-"
    };
  }
  async function boot() {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const savedRaw = await loadState("neon_sort_arena_save", DEFAULT_SAVE);
    const saveData = hydrateSave(savedRaw);
    const audio = new ArenaAudio();
    const arenaScene = new ArenaScene();
    let hud = null;
    arenaScene.configure(
      audio,
      saveData.highScore,
      (score, grade, masteredAlgo, raceCompleted) => {
        if (score > saveData.highScore) saveData.highScore = score;
        if (masteredAlgo && !saveData.masteredAlgos.includes(masteredAlgo)) {
          saveData.masteredAlgos.push(masteredAlgo);
        }
        if (raceCompleted) saveData.racesCompleted++;
        const order = ["-", "B", "A", "S", "S+"];
        if (order.indexOf(grade) > order.indexOf(saveData.bestGrade)) {
          saveData.bestGrade = grade;
        }
        hud?.updateSave(saveData);
        void saveState("neon_sort_arena_save", saveData);
      }
    );
    hud = new HudController(arenaScene, audio, saveData);
    const game = new import_phaser2.default.Game({
      type: import_phaser2.default.AUTO,
      parent: "game-container",
      backgroundColor: "#060c18",
      scale: {
        mode: import_phaser2.default.Scale.RESIZE,
        width: window.innerWidth,
        height: window.innerHeight
      },
      render: {
        antialias: true,
        mipmapFilter: "LINEAR_MIPMAP_LINEAR"
      },
      callbacks: {
        postBoot: enableTileSpriteHardwareRepeat
      },
      scene: [arenaScene]
    });
    game.canvas?.addEventListener("webglcontextlost", (ev) => {
      ev.preventDefault();
    });
    registerAutoSave(() => ({ neon_sort_arena_save: saveData }), { intervalMs: 15e3 });
    window.game = {
      get state() {
        return arenaScene.getStateSnapshot();
      },
      sim(seconds) {
        const steps = Math.max(1, Math.ceil(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          arenaScene.stepSimulation(dt);
        }
      },
      pause() {
        game.loop.sleep();
      },
      resume() {
        game.loop.wake();
      },
      startManual(algo, n) {
        arenaScene.startManualMode(algo, n);
      },
      startRace(algos, n) {
        arenaScene.startRaceMode(algos, n, true);
      },
      returnToTitle() {
        arenaScene.returnToTitle();
      }
    };
  }
  void boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLUExUzdZRy9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uLy4uL2hvbWUvc2FuZGJveC9ub2RlX21vZHVsZXMvZXZlbnRlbWl0dGVyMy9pbmRleC5qcyIsICIuLi9zcmMvbWFpbi50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtLnRzIiwgIi4uL3NyYy9zY2VuZXMvQXJlbmFTY2VuZS50cyIsICIuLi8uLi9ob21lL3NhbmRib3gvbm9kZV9tb2R1bGVzL2V2ZW50ZW1pdHRlcjMvaW5kZXgubWpzIiwgIi4uL3NyYy90eXBlcy50cyIsICIuLi9zcmMvYWxnb3JpdGhtcy9yYWNlRW5naW5lcy50cyIsICIuLi9zcmMvYWxnb3JpdGhtcy9tYW51YWxFbmdpbmUudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8udHMiLCAiLi4vc3JjL3VpL0h1ZENvbnRyb2xsZXIudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIm1vZHVsZS5leHBvcnRzID0gZ2xvYmFsVGhpcy5QaGFzZXI7XG4iLCAiJ3VzZSBzdHJpY3QnO1xuXG52YXIgaGFzID0gT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eVxuICAsIHByZWZpeCA9ICd+JztcblxuLyoqXG4gKiBDb25zdHJ1Y3RvciB0byBjcmVhdGUgYSBzdG9yYWdlIGZvciBvdXIgYEVFYCBvYmplY3RzLlxuICogQW4gYEV2ZW50c2AgaW5zdGFuY2UgaXMgYSBwbGFpbiBvYmplY3Qgd2hvc2UgcHJvcGVydGllcyBhcmUgZXZlbnQgbmFtZXMuXG4gKlxuICogQGNvbnN0cnVjdG9yXG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBFdmVudHMoKSB7fVxuXG4vL1xuLy8gV2UgdHJ5IHRvIG5vdCBpbmhlcml0IGZyb20gYE9iamVjdC5wcm90b3R5cGVgLiBJbiBzb21lIGVuZ2luZXMgY3JlYXRpbmcgYW5cbi8vIGluc3RhbmNlIGluIHRoaXMgd2F5IGlzIGZhc3RlciB0aGFuIGNhbGxpbmcgYE9iamVjdC5jcmVhdGUobnVsbClgIGRpcmVjdGx5LlxuLy8gSWYgYE9iamVjdC5jcmVhdGUobnVsbClgIGlzIG5vdCBzdXBwb3J0ZWQgd2UgcHJlZml4IHRoZSBldmVudCBuYW1lcyB3aXRoIGFcbi8vIGNoYXJhY3RlciB0byBtYWtlIHN1cmUgdGhhdCB0aGUgYnVpbHQtaW4gb2JqZWN0IHByb3BlcnRpZXMgYXJlIG5vdFxuLy8gb3ZlcnJpZGRlbiBvciB1c2VkIGFzIGFuIGF0dGFjayB2ZWN0b3IuXG4vL1xuaWYgKE9iamVjdC5jcmVhdGUpIHtcbiAgRXZlbnRzLnByb3RvdHlwZSA9IE9iamVjdC5jcmVhdGUobnVsbCk7XG5cbiAgLy9cbiAgLy8gVGhpcyBoYWNrIGlzIG5lZWRlZCBiZWNhdXNlIHRoZSBgX19wcm90b19fYCBwcm9wZXJ0eSBpcyBzdGlsbCBpbmhlcml0ZWQgaW5cbiAgLy8gc29tZSBvbGQgYnJvd3NlcnMgbGlrZSBBbmRyb2lkIDQsIGlQaG9uZSA1LjEsIE9wZXJhIDExIGFuZCBTYWZhcmkgNS5cbiAgLy9cbiAgaWYgKCFuZXcgRXZlbnRzKCkuX19wcm90b19fKSBwcmVmaXggPSBmYWxzZTtcbn1cblxuLyoqXG4gKiBSZXByZXNlbnRhdGlvbiBvZiBhIHNpbmdsZSBldmVudCBsaXN0ZW5lci5cbiAqXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHBhcmFtIHtCb29sZWFufSBbb25jZT1mYWxzZV0gU3BlY2lmeSBpZiB0aGUgbGlzdGVuZXIgaXMgYSBvbmUtdGltZSBsaXN0ZW5lci5cbiAqIEBjb25zdHJ1Y3RvclxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gRUUoZm4sIGNvbnRleHQsIG9uY2UpIHtcbiAgdGhpcy5mbiA9IGZuO1xuICB0aGlzLmNvbnRleHQgPSBjb250ZXh0O1xuICB0aGlzLm9uY2UgPSBvbmNlIHx8IGZhbHNlO1xufVxuXG4vKipcbiAqIEFkZCBhIGxpc3RlbmVyIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7RXZlbnRFbWl0dGVyfSBlbWl0dGVyIFJlZmVyZW5jZSB0byB0aGUgYEV2ZW50RW1pdHRlcmAgaW5zdGFuY2UuXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHBhcmFtIHtCb29sZWFufSBvbmNlIFNwZWNpZnkgaWYgdGhlIGxpc3RlbmVyIGlzIGEgb25lLXRpbWUgbGlzdGVuZXIuXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfVxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gYWRkTGlzdGVuZXIoZW1pdHRlciwgZXZlbnQsIGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIGlmICh0eXBlb2YgZm4gIT09ICdmdW5jdGlvbicpIHtcbiAgICB0aHJvdyBuZXcgVHlwZUVycm9yKCdUaGUgbGlzdGVuZXIgbXVzdCBiZSBhIGZ1bmN0aW9uJyk7XG4gIH1cblxuICB2YXIgbGlzdGVuZXIgPSBuZXcgRUUoZm4sIGNvbnRleHQgfHwgZW1pdHRlciwgb25jZSlcbiAgICAsIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG5cbiAgaWYgKCFlbWl0dGVyLl9ldmVudHNbZXZ0XSkgZW1pdHRlci5fZXZlbnRzW2V2dF0gPSBsaXN0ZW5lciwgZW1pdHRlci5fZXZlbnRzQ291bnQrKztcbiAgZWxzZSBpZiAoIWVtaXR0ZXIuX2V2ZW50c1tldnRdLmZuKSBlbWl0dGVyLl9ldmVudHNbZXZ0XS5wdXNoKGxpc3RlbmVyKTtcbiAgZWxzZSBlbWl0dGVyLl9ldmVudHNbZXZ0XSA9IFtlbWl0dGVyLl9ldmVudHNbZXZ0XSwgbGlzdGVuZXJdO1xuXG4gIHJldHVybiBlbWl0dGVyO1xufVxuXG4vKipcbiAqIENsZWFyIGV2ZW50IGJ5IG5hbWUuXG4gKlxuICogQHBhcmFtIHtFdmVudEVtaXR0ZXJ9IGVtaXR0ZXIgUmVmZXJlbmNlIHRvIHRoZSBgRXZlbnRFbWl0dGVyYCBpbnN0YW5jZS5cbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldnQgVGhlIEV2ZW50IG5hbWUuXG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBjbGVhckV2ZW50KGVtaXR0ZXIsIGV2dCkge1xuICBpZiAoLS1lbWl0dGVyLl9ldmVudHNDb3VudCA9PT0gMCkgZW1pdHRlci5fZXZlbnRzID0gbmV3IEV2ZW50cygpO1xuICBlbHNlIGRlbGV0ZSBlbWl0dGVyLl9ldmVudHNbZXZ0XTtcbn1cblxuLyoqXG4gKiBNaW5pbWFsIGBFdmVudEVtaXR0ZXJgIGludGVyZmFjZSB0aGF0IGlzIG1vbGRlZCBhZ2FpbnN0IHRoZSBOb2RlLmpzXG4gKiBgRXZlbnRFbWl0dGVyYCBpbnRlcmZhY2UuXG4gKlxuICogQGNvbnN0cnVjdG9yXG4gKiBAcHVibGljXG4gKi9cbmZ1bmN0aW9uIEV2ZW50RW1pdHRlcigpIHtcbiAgdGhpcy5fZXZlbnRzID0gbmV3IEV2ZW50cygpO1xuICB0aGlzLl9ldmVudHNDb3VudCA9IDA7XG59XG5cbi8qKlxuICogUmV0dXJuIGFuIGFycmF5IGxpc3RpbmcgdGhlIGV2ZW50cyBmb3Igd2hpY2ggdGhlIGVtaXR0ZXIgaGFzIHJlZ2lzdGVyZWRcbiAqIGxpc3RlbmVycy5cbiAqXG4gKiBAcmV0dXJucyB7QXJyYXl9XG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuZXZlbnROYW1lcyA9IGZ1bmN0aW9uIGV2ZW50TmFtZXMoKSB7XG4gIHZhciBuYW1lcyA9IFtdXG4gICAgLCBldmVudHNcbiAgICAsIG5hbWU7XG5cbiAgaWYgKHRoaXMuX2V2ZW50c0NvdW50ID09PSAwKSByZXR1cm4gbmFtZXM7XG5cbiAgZm9yIChuYW1lIGluIChldmVudHMgPSB0aGlzLl9ldmVudHMpKSB7XG4gICAgaWYgKGhhcy5jYWxsKGV2ZW50cywgbmFtZSkpIG5hbWVzLnB1c2gocHJlZml4ID8gbmFtZS5zbGljZSgxKSA6IG5hbWUpO1xuICB9XG5cbiAgaWYgKE9iamVjdC5nZXRPd25Qcm9wZXJ0eVN5bWJvbHMpIHtcbiAgICByZXR1cm4gbmFtZXMuY29uY2F0KE9iamVjdC5nZXRPd25Qcm9wZXJ0eVN5bWJvbHMoZXZlbnRzKSk7XG4gIH1cblxuICByZXR1cm4gbmFtZXM7XG59O1xuXG4vKipcbiAqIFJldHVybiB0aGUgbGlzdGVuZXJzIHJlZ2lzdGVyZWQgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge0FycmF5fSBUaGUgcmVnaXN0ZXJlZCBsaXN0ZW5lcnMuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUubGlzdGVuZXJzID0gZnVuY3Rpb24gbGlzdGVuZXJzKGV2ZW50KSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50XG4gICAgLCBoYW5kbGVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmICghaGFuZGxlcnMpIHJldHVybiBbXTtcbiAgaWYgKGhhbmRsZXJzLmZuKSByZXR1cm4gW2hhbmRsZXJzLmZuXTtcblxuICBmb3IgKHZhciBpID0gMCwgbCA9IGhhbmRsZXJzLmxlbmd0aCwgZWUgPSBuZXcgQXJyYXkobCk7IGkgPCBsOyBpKyspIHtcbiAgICBlZVtpXSA9IGhhbmRsZXJzW2ldLmZuO1xuICB9XG5cbiAgcmV0dXJuIGVlO1xufTtcblxuLyoqXG4gKiBSZXR1cm4gdGhlIG51bWJlciBvZiBsaXN0ZW5lcnMgbGlzdGVuaW5nIHRvIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge051bWJlcn0gVGhlIG51bWJlciBvZiBsaXN0ZW5lcnMuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUubGlzdGVuZXJDb3VudCA9IGZ1bmN0aW9uIGxpc3RlbmVyQ291bnQoZXZlbnQpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnRcbiAgICAsIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmICghbGlzdGVuZXJzKSByZXR1cm4gMDtcbiAgaWYgKGxpc3RlbmVycy5mbikgcmV0dXJuIDE7XG4gIHJldHVybiBsaXN0ZW5lcnMubGVuZ3RoO1xufTtcblxuLyoqXG4gKiBDYWxscyBlYWNoIG9mIHRoZSBsaXN0ZW5lcnMgcmVnaXN0ZXJlZCBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7Qm9vbGVhbn0gYHRydWVgIGlmIHRoZSBldmVudCBoYWQgbGlzdGVuZXJzLCBlbHNlIGBmYWxzZWAuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuZW1pdCA9IGZ1bmN0aW9uIGVtaXQoZXZlbnQsIGExLCBhMiwgYTMsIGE0LCBhNSkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcblxuICBpZiAoIXRoaXMuX2V2ZW50c1tldnRdKSByZXR1cm4gZmFsc2U7XG5cbiAgdmFyIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdXG4gICAgLCBsZW4gPSBhcmd1bWVudHMubGVuZ3RoXG4gICAgLCBhcmdzXG4gICAgLCBpO1xuXG4gIGlmIChsaXN0ZW5lcnMuZm4pIHtcbiAgICBpZiAobGlzdGVuZXJzLm9uY2UpIHRoaXMucmVtb3ZlTGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVycy5mbiwgdW5kZWZpbmVkLCB0cnVlKTtcblxuICAgIHN3aXRjaCAobGVuKSB7XG4gICAgICBjYXNlIDE6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCksIHRydWU7XG4gICAgICBjYXNlIDI6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEpLCB0cnVlO1xuICAgICAgY2FzZSAzOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiksIHRydWU7XG4gICAgICBjYXNlIDQ6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyLCBhMyksIHRydWU7XG4gICAgICBjYXNlIDU6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyLCBhMywgYTQpLCB0cnVlO1xuICAgICAgY2FzZSA2OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMsIGE0LCBhNSksIHRydWU7XG4gICAgfVxuXG4gICAgZm9yIChpID0gMSwgYXJncyA9IG5ldyBBcnJheShsZW4gLTEpOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgIGFyZ3NbaSAtIDFdID0gYXJndW1lbnRzW2ldO1xuICAgIH1cblxuICAgIGxpc3RlbmVycy5mbi5hcHBseShsaXN0ZW5lcnMuY29udGV4dCwgYXJncyk7XG4gIH0gZWxzZSB7XG4gICAgdmFyIGxlbmd0aCA9IGxpc3RlbmVycy5sZW5ndGhcbiAgICAgICwgajtcblxuICAgIGZvciAoaSA9IDA7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgaWYgKGxpc3RlbmVyc1tpXS5vbmNlKSB0aGlzLnJlbW92ZUxpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnNbaV0uZm4sIHVuZGVmaW5lZCwgdHJ1ZSk7XG5cbiAgICAgIHN3aXRjaCAobGVuKSB7XG4gICAgICAgIGNhc2UgMTogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQpOyBicmVhaztcbiAgICAgICAgY2FzZSAyOiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCwgYTEpOyBicmVhaztcbiAgICAgICAgY2FzZSAzOiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCwgYTEsIGEyKTsgYnJlYWs7XG4gICAgICAgIGNhc2UgNDogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExLCBhMiwgYTMpOyBicmVhaztcbiAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICBpZiAoIWFyZ3MpIGZvciAoaiA9IDEsIGFyZ3MgPSBuZXcgQXJyYXkobGVuIC0xKTsgaiA8IGxlbjsgaisrKSB7XG4gICAgICAgICAgICBhcmdzW2ogLSAxXSA9IGFyZ3VtZW50c1tqXTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICBsaXN0ZW5lcnNbaV0uZm4uYXBwbHkobGlzdGVuZXJzW2ldLmNvbnRleHQsIGFyZ3MpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJldHVybiB0cnVlO1xufTtcblxuLyoqXG4gKiBBZGQgYSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IFtjb250ZXh0PXRoaXNdIFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbiA9IGZ1bmN0aW9uIG9uKGV2ZW50LCBmbiwgY29udGV4dCkge1xuICByZXR1cm4gYWRkTGlzdGVuZXIodGhpcywgZXZlbnQsIGZuLCBjb250ZXh0LCBmYWxzZSk7XG59O1xuXG4vKipcbiAqIEFkZCBhIG9uZS10aW1lIGxpc3RlbmVyIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIFRoZSBsaXN0ZW5lciBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gW2NvbnRleHQ9dGhpc10gVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLm9uY2UgPSBmdW5jdGlvbiBvbmNlKGV2ZW50LCBmbiwgY29udGV4dCkge1xuICByZXR1cm4gYWRkTGlzdGVuZXIodGhpcywgZXZlbnQsIGZuLCBjb250ZXh0LCB0cnVlKTtcbn07XG5cbi8qKlxuICogUmVtb3ZlIHRoZSBsaXN0ZW5lcnMgb2YgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBPbmx5IHJlbW92ZSB0aGUgbGlzdGVuZXJzIHRoYXQgbWF0Y2ggdGhpcyBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gY29udGV4dCBPbmx5IHJlbW92ZSB0aGUgbGlzdGVuZXJzIHRoYXQgaGF2ZSB0aGlzIGNvbnRleHQuXG4gKiBAcGFyYW0ge0Jvb2xlYW59IG9uY2UgT25seSByZW1vdmUgb25lLXRpbWUgbGlzdGVuZXJzLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLnJlbW92ZUxpc3RlbmVyID0gZnVuY3Rpb24gcmVtb3ZlTGlzdGVuZXIoZXZlbnQsIGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuXG4gIGlmICghdGhpcy5fZXZlbnRzW2V2dF0pIHJldHVybiB0aGlzO1xuICBpZiAoIWZuKSB7XG4gICAgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICAgIHJldHVybiB0aGlzO1xuICB9XG5cbiAgdmFyIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmIChsaXN0ZW5lcnMuZm4pIHtcbiAgICBpZiAoXG4gICAgICBsaXN0ZW5lcnMuZm4gPT09IGZuICYmXG4gICAgICAoIW9uY2UgfHwgbGlzdGVuZXJzLm9uY2UpICYmXG4gICAgICAoIWNvbnRleHQgfHwgbGlzdGVuZXJzLmNvbnRleHQgPT09IGNvbnRleHQpXG4gICAgKSB7XG4gICAgICBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gICAgfVxuICB9IGVsc2Uge1xuICAgIGZvciAodmFyIGkgPSAwLCBldmVudHMgPSBbXSwgbGVuZ3RoID0gbGlzdGVuZXJzLmxlbmd0aDsgaSA8IGxlbmd0aDsgaSsrKSB7XG4gICAgICBpZiAoXG4gICAgICAgIGxpc3RlbmVyc1tpXS5mbiAhPT0gZm4gfHxcbiAgICAgICAgKG9uY2UgJiYgIWxpc3RlbmVyc1tpXS5vbmNlKSB8fFxuICAgICAgICAoY29udGV4dCAmJiBsaXN0ZW5lcnNbaV0uY29udGV4dCAhPT0gY29udGV4dClcbiAgICAgICkge1xuICAgICAgICBldmVudHMucHVzaChsaXN0ZW5lcnNbaV0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vXG4gICAgLy8gUmVzZXQgdGhlIGFycmF5LCBvciByZW1vdmUgaXQgY29tcGxldGVseSBpZiB3ZSBoYXZlIG5vIG1vcmUgbGlzdGVuZXJzLlxuICAgIC8vXG4gICAgaWYgKGV2ZW50cy5sZW5ndGgpIHRoaXMuX2V2ZW50c1tldnRdID0gZXZlbnRzLmxlbmd0aCA9PT0gMSA/IGV2ZW50c1swXSA6IGV2ZW50cztcbiAgICBlbHNlIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgfVxuXG4gIHJldHVybiB0aGlzO1xufTtcblxuLyoqXG4gKiBSZW1vdmUgYWxsIGxpc3RlbmVycywgb3IgdGhvc2Ugb2YgdGhlIHNwZWNpZmllZCBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gW2V2ZW50XSBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVBbGxMaXN0ZW5lcnMgPSBmdW5jdGlvbiByZW1vdmVBbGxMaXN0ZW5lcnMoZXZlbnQpIHtcbiAgdmFyIGV2dDtcblxuICBpZiAoZXZlbnQpIHtcbiAgICBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuICAgIGlmICh0aGlzLl9ldmVudHNbZXZ0XSkgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICB9IGVsc2Uge1xuICAgIHRoaXMuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgICB0aGlzLl9ldmVudHNDb3VudCA9IDA7XG4gIH1cblxuICByZXR1cm4gdGhpcztcbn07XG5cbi8vXG4vLyBBbGlhcyBtZXRob2RzIG5hbWVzIGJlY2F1c2UgcGVvcGxlIHJvbGwgbGlrZSB0aGF0LlxuLy9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUub2ZmID0gRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVMaXN0ZW5lcjtcbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuYWRkTGlzdGVuZXIgPSBFdmVudEVtaXR0ZXIucHJvdG90eXBlLm9uO1xuXG4vL1xuLy8gRXhwb3NlIHRoZSBwcmVmaXguXG4vL1xuRXZlbnRFbWl0dGVyLnByZWZpeGVkID0gcHJlZml4O1xuXG4vL1xuLy8gQWxsb3cgYEV2ZW50RW1pdHRlcmAgdG8gYmUgaW1wb3J0ZWQgYXMgbW9kdWxlIG5hbWVzcGFjZS5cbi8vXG5FdmVudEVtaXR0ZXIuRXZlbnRFbWl0dGVyID0gRXZlbnRFbWl0dGVyO1xuXG4vL1xuLy8gRXhwb3NlIHRoZSBtb2R1bGUuXG4vL1xuaWYgKCd1bmRlZmluZWQnICE9PSB0eXBlb2YgbW9kdWxlKSB7XG4gIG1vZHVsZS5leHBvcnRzID0gRXZlbnRFbWl0dGVyO1xufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IGxvYWRTdGF0ZSwgc2F2ZVN0YXRlLCByZWdpc3RlckF1dG9TYXZlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5pbXBvcnQgeyBBcmVuYVNjZW5lIH0gZnJvbSAnLi9zY2VuZXMvQXJlbmFTY2VuZSc7XG5pbXBvcnQgeyBBcmVuYUF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBIdWRDb250cm9sbGVyIH0gZnJvbSAnLi91aS9IdWRDb250cm9sbGVyJztcbmltcG9ydCB7IERFRkFVTFRfU0FWRSwgdHlwZSBBbGdvSWQsIHR5cGUgU2F2ZURhdGEgfSBmcm9tICcuL3R5cGVzJztcblxuZnVuY3Rpb24gZW5hYmxlVGlsZVNwcml0ZUhhcmR3YXJlUmVwZWF0KGdhbWU6IFBoYXNlci5HYW1lKTogdm9pZCB7XG4gIGNvbnN0IG5vZGVzID0gKGdhbWUucmVuZGVyZXIgYXMgdW5rbm93biBhcyB7IHJlbmRlck5vZGVzPzogeyBnZXROb2RlPzogKG5hbWU6IHN0cmluZykgPT4gdW5rbm93biB9IH0pPy5yZW5kZXJOb2RlcztcbiAgY29uc3Qgc3VibWl0dGVyID0gbm9kZXM/LmdldE5vZGU/LignU3VibWl0dGVyVGlsZVNwcml0ZScpIGFzIHsgX3JlbmRlck9wdGlvbnM/OiB7IHdyYXBGcmFtZTogYm9vbGVhbiB9IH0gfCB1bmRlZmluZWQ7XG4gIGNvbnN0IHRleHR1cmVyID0gbm9kZXM/LmdldE5vZGU/LignVGV4dHVyZXJUaWxlU3ByaXRlJykgYXNcbiAgICB8IHtcbiAgICAgICAgX2h3UmVwZWF0UGF0Y2hlZD86IGJvb2xlYW47XG4gICAgICAgIHJ1bjogKGN0eDogdW5rbm93biwgZ286IHsgaXNDcm9wcGVkPzogYm9vbGVhbiB9LCBlbDogdW5rbm93bikgPT4gdm9pZDtcbiAgICAgICAgZnJhbWU/OiB7IHUwOiBudW1iZXI7IHYwOiBudW1iZXI7IHUxOiBudW1iZXI7IHYxOiBudW1iZXI7IHNvdXJjZT86IHsgZ2xUZXh0dXJlPzogeyB3cmFwUzogbnVtYmVyOyB3cmFwVDogbnVtYmVyIH0gfSB9O1xuICAgICAgICB1dk1hdHJpeD86IHsgcXVhZDogbnVtYmVyW10gfTtcbiAgICAgIH1cbiAgICB8IHVuZGVmaW5lZDtcbiAgaWYgKCFzdWJtaXR0ZXIgfHwgIXRleHR1cmVyIHx8IHRleHR1cmVyLl9od1JlcGVhdFBhdGNoZWQpIHJldHVybjtcbiAgdGV4dHVyZXIuX2h3UmVwZWF0UGF0Y2hlZCA9IHRydWU7XG4gIGNvbnN0IG9yaWdSdW4gPSB0ZXh0dXJlci5ydW47XG4gIHRleHR1cmVyLnJ1biA9IGZ1bmN0aW9uIChjdHgsIGdvLCBlbCkge1xuICAgIG9yaWdSdW4uY2FsbCh0aGlzLCBjdHgsIGdvLCBlbCk7XG4gICAgY29uc3QgZiA9IHRoaXMuZnJhbWU7XG4gICAgY29uc3QgZ2xUZXggPSBmPy5zb3VyY2U/LmdsVGV4dHVyZTtcbiAgICBjb25zdCBod1JlcGVhdCA9XG4gICAgICAhZ28uaXNDcm9wcGVkICYmXG4gICAgICBnbFRleD8ud3JhcFMgPT09IFBoYXNlci5UZXh0dXJlcy5XcmFwTW9kZS5SRVBFQVQgJiZcbiAgICAgIGdsVGV4Py53cmFwVCA9PT0gUGhhc2VyLlRleHR1cmVzLldyYXBNb2RlLlJFUEVBVCAmJlxuICAgICAgZj8udTAgPT09IDAgJiZcbiAgICAgIGY/LnYwID09PSAxICYmXG4gICAgICBmPy51MSA9PT0gMSAmJlxuICAgICAgZj8udjEgPT09IDA7XG4gICAgaWYgKHN1Ym1pdHRlci5fcmVuZGVyT3B0aW9ucykge1xuICAgICAgc3VibWl0dGVyLl9yZW5kZXJPcHRpb25zLndyYXBGcmFtZSA9ICFod1JlcGVhdDtcbiAgICB9XG4gICAgaWYgKGh3UmVwZWF0ICYmIHRoaXMudXZNYXRyaXgpIHtcbiAgICAgIGNvbnN0IHEgPSB0aGlzLnV2TWF0cml4LnF1YWQ7XG4gICAgICBxWzFdID0gMSAtIHFbMV07XG4gICAgICBxWzNdID0gMSAtIHFbM107XG4gICAgICBxWzVdID0gMSAtIHFbNV07XG4gICAgICBxWzddID0gMSAtIHFbN107XG4gICAgfVxuICB9O1xufVxuXG5mdW5jdGlvbiBoeWRyYXRlU2F2ZShyYXc6IHVua25vd24pOiBTYXZlRGF0YSB7XG4gIGlmICghcmF3IHx8IHR5cGVvZiByYXcgIT09ICdvYmplY3QnKSByZXR1cm4geyAuLi5ERUZBVUxUX1NBVkUsIG1hc3RlcmVkQWxnb3M6IFtdIH07XG4gIGNvbnN0IHIgPSByYXcgYXMgUGFydGlhbDxTYXZlRGF0YT47XG4gIHJldHVybiB7XG4gICAgc2NoZW1hVmVyc2lvbjogMSxcbiAgICBoaWdoU2NvcmU6IE51bWJlci5pc0Zpbml0ZShyLmhpZ2hTY29yZSkgPyAoci5oaWdoU2NvcmUgYXMgbnVtYmVyKSA6IDAsXG4gICAgbWFzdGVyZWRBbGdvczogQXJyYXkuaXNBcnJheShyLm1hc3RlcmVkQWxnb3MpID8gWy4uLnIubWFzdGVyZWRBbGdvc10gOiBbXSxcbiAgICByYWNlc0NvbXBsZXRlZDogTnVtYmVyLmlzRmluaXRlKHIucmFjZXNDb21wbGV0ZWQpID8gKHIucmFjZXNDb21wbGV0ZWQgYXMgbnVtYmVyKSA6IDAsXG4gICAgYmVzdEdyYWRlOiB0eXBlb2Ygci5iZXN0R3JhZGUgPT09ICdzdHJpbmcnID8gci5iZXN0R3JhZGUgOiAnLScsXG4gIH07XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3QoKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkb2N1bWVudC5mb250cyAmJiBkb2N1bWVudC5mb250cy5yZWFkeSkge1xuICAgIGF3YWl0IGRvY3VtZW50LmZvbnRzLnJlYWR5O1xuICB9XG5cbiAgY29uc3Qgc2F2ZWRSYXcgPSBhd2FpdCBsb2FkU3RhdGU8U2F2ZURhdGE+KCduZW9uX3NvcnRfYXJlbmFfc2F2ZScsIERFRkFVTFRfU0FWRSk7XG4gIGNvbnN0IHNhdmVEYXRhID0gaHlkcmF0ZVNhdmUoc2F2ZWRSYXcpO1xuXG4gIGNvbnN0IGF1ZGlvID0gbmV3IEFyZW5hQXVkaW8oKTtcbiAgY29uc3QgYXJlbmFTY2VuZSA9IG5ldyBBcmVuYVNjZW5lKCk7XG4gIGxldCBodWQ6IEh1ZENvbnRyb2xsZXIgfCBudWxsID0gbnVsbDtcblxuICBhcmVuYVNjZW5lLmNvbmZpZ3VyZShcbiAgICBhdWRpbyxcbiAgICBzYXZlRGF0YS5oaWdoU2NvcmUsXG4gICAgKHNjb3JlOiBudW1iZXIsIGdyYWRlOiBzdHJpbmcsIG1hc3RlcmVkQWxnbz86IEFsZ29JZCwgcmFjZUNvbXBsZXRlZD86IGJvb2xlYW4pID0+IHtcbiAgICAgIGlmIChzY29yZSA+IHNhdmVEYXRhLmhpZ2hTY29yZSkgc2F2ZURhdGEuaGlnaFNjb3JlID0gc2NvcmU7XG4gICAgICBpZiAobWFzdGVyZWRBbGdvICYmICFzYXZlRGF0YS5tYXN0ZXJlZEFsZ29zLmluY2x1ZGVzKG1hc3RlcmVkQWxnbykpIHtcbiAgICAgICAgc2F2ZURhdGEubWFzdGVyZWRBbGdvcy5wdXNoKG1hc3RlcmVkQWxnbyk7XG4gICAgICB9XG4gICAgICBpZiAocmFjZUNvbXBsZXRlZCkgc2F2ZURhdGEucmFjZXNDb21wbGV0ZWQrKztcbiAgICAgIGNvbnN0IG9yZGVyID0gWyctJywgJ0InLCAnQScsICdTJywgJ1MrJ107XG4gICAgICBpZiAob3JkZXIuaW5kZXhPZihncmFkZSkgPiBvcmRlci5pbmRleE9mKHNhdmVEYXRhLmJlc3RHcmFkZSkpIHtcbiAgICAgICAgc2F2ZURhdGEuYmVzdEdyYWRlID0gZ3JhZGU7XG4gICAgICB9XG4gICAgICBodWQ/LnVwZGF0ZVNhdmUoc2F2ZURhdGEpO1xuICAgICAgdm9pZCBzYXZlU3RhdGUoJ25lb25fc29ydF9hcmVuYV9zYXZlJywgc2F2ZURhdGEpO1xuICAgIH1cbiAgKTtcblxuICBodWQgPSBuZXcgSHVkQ29udHJvbGxlcihhcmVuYVNjZW5lLCBhdWRpbywgc2F2ZURhdGEpO1xuXG4gIGNvbnN0IGdhbWUgPSBuZXcgUGhhc2VyLkdhbWUoe1xuICAgIHR5cGU6IFBoYXNlci5BVVRPLFxuICAgIHBhcmVudDogJ2dhbWUtY29udGFpbmVyJyxcbiAgICBiYWNrZ3JvdW5kQ29sb3I6ICcjMDYwYzE4JyxcbiAgICBzY2FsZToge1xuICAgICAgbW9kZTogUGhhc2VyLlNjYWxlLlJFU0laRSxcbiAgICAgIHdpZHRoOiB3aW5kb3cuaW5uZXJXaWR0aCxcbiAgICAgIGhlaWdodDogd2luZG93LmlubmVySGVpZ2h0LFxuICAgIH0sXG4gICAgcmVuZGVyOiB7XG4gICAgICBhbnRpYWxpYXM6IHRydWUsXG4gICAgICBtaXBtYXBGaWx0ZXI6ICdMSU5FQVJfTUlQTUFQX0xJTkVBUicsXG4gICAgfSxcbiAgICBjYWxsYmFja3M6IHtcbiAgICAgIHBvc3RCb290OiBlbmFibGVUaWxlU3ByaXRlSGFyZHdhcmVSZXBlYXQsXG4gICAgfSxcbiAgICBzY2VuZTogW2FyZW5hU2NlbmVdLFxuICB9KTtcblxuICAvLyBIYW5kbGUgV2ViR0wgY29udGV4dCBsb3NzIGdyYWNlZnVsbHlcbiAgZ2FtZS5jYW52YXM/LmFkZEV2ZW50TGlzdGVuZXIoJ3dlYmdsY29udGV4dGxvc3QnLCAoZXYpID0+IHtcbiAgICBldi5wcmV2ZW50RGVmYXVsdCgpO1xuICB9KTtcblxuICByZWdpc3RlckF1dG9TYXZlKCgpID0+ICh7IG5lb25fc29ydF9hcmVuYV9zYXZlOiBzYXZlRGF0YSB9KSwgeyBpbnRlcnZhbE1zOiAxNTAwMCB9KTtcblxuICB3aW5kb3cuZ2FtZSA9IHtcbiAgICBnZXQgc3RhdGUoKSB7XG4gICAgICByZXR1cm4gYXJlbmFTY2VuZS5nZXRTdGF0ZVNuYXBzaG90KCk7XG4gICAgfSxcbiAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGguY2VpbChzZWNvbmRzICogNjApKTtcbiAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgIGFyZW5hU2NlbmUuc3RlcFNpbXVsYXRpb24oZHQpO1xuICAgICAgfVxuICAgIH0sXG4gICAgcGF1c2UoKSB7XG4gICAgICBnYW1lLmxvb3Auc2xlZXAoKTtcbiAgICB9LFxuICAgIHJlc3VtZSgpIHtcbiAgICAgIGdhbWUubG9vcC53YWtlKCk7XG4gICAgfSxcbiAgICBzdGFydE1hbnVhbChhbGdvPzogQWxnb0lkLCBuPzogbnVtYmVyKSB7XG4gICAgICBhcmVuYVNjZW5lLnN0YXJ0TWFudWFsTW9kZShhbGdvLCBuKTtcbiAgICB9LFxuICAgIHN0YXJ0UmFjZShhbGdvcz86IEFsZ29JZFtdLCBuPzogMTYgfCAxMjgpIHtcbiAgICAgIGFyZW5hU2NlbmUuc3RhcnRSYWNlTW9kZShhbGdvcywgbiwgdHJ1ZSk7XG4gICAgfSxcbiAgICByZXR1cm5Ub1RpdGxlKCkge1xuICAgICAgYXJlbmFTY2VuZS5yZXR1cm5Ub1RpdGxlKCk7XG4gICAgfSxcbiAgfTtcbn1cblxudm9pZCBib290KCk7XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IEV2ZW50RW1pdHRlciBmcm9tICdldmVudGVtaXR0ZXIzJztcbmltcG9ydCB7XG4gIEFMR09fTUVUQSxcbiAgdHlwZSBBbGdvSWQsXG4gIHR5cGUgRGF0YVBhdHRlcm4sXG4gIHR5cGUgR2FtZU1vZGUsXG4gIHR5cGUgR2FtZVNjcmVlbixcbiAgdHlwZSBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgdHlwZSBNYW51YWxTbmFwc2hvdCxcbiAgdHlwZSBSYWNlTGFuZVNuYXBzaG90LFxuICB0eXBlIFJlc3VsdFN1bW1hcnksXG59IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB7IE1hbnVhbFNvcnRFbmdpbmUsIHR5cGUgTWFudWFsQWN0aW9uUmVzdWx0IH0gZnJvbSAnLi4vYWxnb3JpdGhtcy9tYW51YWxFbmdpbmUnO1xuaW1wb3J0IHsgUmFjZUxhbmVFbmdpbmUsIGdlbmVyYXRlRGF0YXNldCB9IGZyb20gJy4uL2FsZ29yaXRobXMvcmFjZUVuZ2luZXMnO1xuaW1wb3J0IHR5cGUgeyBBcmVuYUF1ZGlvIH0gZnJvbSAnLi4vYXVkaW8nO1xuXG5leHBvcnQgaW50ZXJmYWNlIEFyZW5hRXZlbnRzIHtcbiAgc3RhdGVDaGFuZ2VkOiAoc3RhdGU6IEdhbWVTdGF0ZVNuYXBzaG90KSA9PiB2b2lkO1xuICBtYW51YWxVcGRhdGVkOiAoc25hcDogTWFudWFsU25hcHNob3QsIGZlZWRiYWNrPzogeyBvazogYm9vbGVhbjsgdGV4dDogc3RyaW5nIH0pID0+IHZvaWQ7XG4gIHJhY2VVcGRhdGVkOiAobGFuZXM6IFJhY2VMYW5lU25hcHNob3RbXSkgPT4gdm9pZDtcbiAgcmVzdWx0UmVhZHk6IChzdW1tYXJ5OiBSZXN1bHRTdW1tYXJ5KSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgQ2xpY2tSZWdpb24ge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdzogbnVtYmVyO1xuICBoOiBudW1iZXI7XG4gIGFjdGlvbjogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIEZsb2F0aW5nTGFiZWwge1xuICB0ZXh0OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgdnk6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBCdXJzdFBhcnRpY2xlIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHZ4OiBudW1iZXI7XG4gIHZ5OiBudW1iZXI7XG4gIHNpemU6IG51bWJlcjtcbiAgY29sb3I6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG59XG5cbmZ1bmN0aW9uIHZhbHVlVG9OZW9uQ29sb3IodmFsOiBudW1iZXIsIG1heFZhbDogbnVtYmVyKTogbnVtYmVyIHtcbiAgY29uc3QgdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsICh2YWwgLSAxKSAvIE1hdGgubWF4KDEsIG1heFZhbCAtIDEpKSk7XG4gIC8vIFNtb290aCBuZW9uIHNwZWN0cnVtOiBjeWFuICgjMDBlNWZmKSAtPiBlbGVjdHJpYyBibHVlICgjM2I4MmY2KSAtPiBwdXJwbGUgKCNhODU1ZjcpIC0+IG1hZ2VudGEgKCNmZjRkOGQpIC0+IGFtYmVyICgjZmZhYTJiKVxuICBjb25zdCBzdG9wczogW251bWJlciwgbnVtYmVyLCBudW1iZXJdW10gPSBbXG4gICAgWzAsIDIyOSwgMjU1XSxcbiAgICBbNTksIDEzMCwgMjQ2XSxcbiAgICBbMTY4LCA4NSwgMjQ3XSxcbiAgICBbMjU1LCA3NywgMTQxXSxcbiAgICBbMjU1LCAxNzAsIDQzXSxcbiAgXTtcbiAgY29uc3Qgc2NhbGVkID0gdCAqIChzdG9wcy5sZW5ndGggLSAxKTtcbiAgY29uc3QgaWR4ID0gTWF0aC5taW4oc3RvcHMubGVuZ3RoIC0gMiwgTWF0aC5mbG9vcihzY2FsZWQpKTtcbiAgY29uc3QgZiA9IHNjYWxlZCAtIGlkeDtcbiAgY29uc3QgYzAgPSBzdG9wc1tpZHhdO1xuICBjb25zdCBjMSA9IHN0b3BzW2lkeCArIDFdO1xuICBjb25zdCByID0gTWF0aC5yb3VuZChjMFswXSArIChjMVswXSAtIGMwWzBdKSAqIGYpO1xuICBjb25zdCBnID0gTWF0aC5yb3VuZChjMFsxXSArIChjMVsxXSAtIGMwWzFdKSAqIGYpO1xuICBjb25zdCBiID0gTWF0aC5yb3VuZChjMFsyXSArIChjMVsyXSAtIGMwWzJdKSAqIGYpO1xuICByZXR1cm4gKHIgPDwgMTYpIHwgKGcgPDwgOCkgfCBiO1xufVxuXG5leHBvcnQgY2xhc3MgQXJlbmFTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHB1YmxpYyByZWFkb25seSBidXMgPSBuZXcgRXZlbnRFbWl0dGVyPEFyZW5hRXZlbnRzPigpO1xuICBwcml2YXRlIGF1ZGlvITogQXJlbmFBdWRpbztcbiAgcHJpdmF0ZSBvblNhdmVSZWNvcmQ/OiAoc2NvcmU6IG51bWJlciwgZ3JhZGU6IHN0cmluZywgbWFzdGVyZWRBbGdvPzogQWxnb0lkLCByYWNlQ29tcGxldGVkPzogYm9vbGVhbikgPT4gdm9pZDtcblxuICAvLyBHYW1lIHN0YXRlXG4gIHByaXZhdGUgc2NyZWVuOiBHYW1lU2NyZWVuID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBtb2RlOiBHYW1lTW9kZSA9ICd0aXRsZSc7XG4gIHByaXZhdGUgc2NvcmUgPSAwO1xuICBwcml2YXRlIGhpZ2hTY29yZSA9IDA7XG4gIHByaXZhdGUgb3ZlcnRpbWVCb251cyA9IDA7XG4gIHByaXZhdGUgcnVzaE1ldGVyID0gMDsgLy8gMC4uMTAwXG4gIHByaXZhdGUgb3ZlcnRpbWUgPSBmYWxzZTtcbiAgcHJpdmF0ZSBvdmVydGltZVB1bHNlQ29vbGRvd24gPSAwO1xuICBwcml2YXRlIGVsYXBzZWRTZWMgPSAwO1xuICBwcml2YXRlIGNvbnZleW9yU2Nyb2xsID0gMDtcbiAgcHJpdmF0ZSBib3JkZXJQdWxzZVBoYXNlID0gMDtcbiAgcHJpdmF0ZSBzY3JlZW5GbGFzaEFscGhhID0gMDtcbiAgcHJpdmF0ZSBzY3JlZW5GbGFzaENvbG9yID0gMHgwMGU1ZmY7XG5cbiAgLy8gVGl0bGUgYmFja2dyb3VuZCBkZW1vIGxhbmVzXG4gIHByaXZhdGUgZGVtb0xhbmVzOiBSYWNlTGFuZUVuZ2luZVtdID0gW107XG4gIHByaXZhdGUgZGVtb1N0ZXBBY2N1bSA9IDA7XG4gIHByaXZhdGUgZGVtb1Jlc2V0VGltZXIgPSAwO1xuXG4gIC8vIE1hbnVhbCBtb2RlIHN0YXRlXG4gIHByaXZhdGUgbWFudWFsRW5naW5lID0gbmV3IE1hbnVhbFNvcnRFbmdpbmUoJ2J1YmJsZScsIDgpO1xuICBwcml2YXRlIG1hbnVhbEFsZ286IEFsZ29JZCA9ICdidWJibGUnO1xuICBwcml2YXRlIG1hbnVhbE4gPSA4O1xuXG4gIC8vIEJlbmNobWFyayByYWNlIHN0YXRlXG4gIHByaXZhdGUgcmFjZUFsZ29zOiBBbGdvSWRbXSA9IFsnYnViYmxlJywgJ21lcmdlJ107XG4gIHByaXZhdGUgcmFjZU46IDE2IHwgMTI4ID0gMTY7XG4gIHByaXZhdGUgcmFjZVBhdHRlcm46IERhdGFQYXR0ZXJuID0gJ3JhbmRvbSc7XG4gIHByaXZhdGUgcmFjZUxhbmVzOiBSYWNlTGFuZUVuZ2luZVtdID0gW107XG4gIHByaXZhdGUgcmFjZVJ1bm5pbmcgPSBmYWxzZTtcbiAgcHJpdmF0ZSByYWNlUGF1c2VkID0gZmFsc2U7XG4gIHByaXZhdGUgcmFjZVNwZWVkID0gMjsgLy8gMSwgMiwgNSwgMTAsIDI1XG4gIHByaXZhdGUgcmFjZVR1cmJvQWN0aXZlID0gZmFsc2U7XG4gIHByaXZhdGUgcmFjZVR1cmJvVGltZXIgPSAwO1xuICBwcml2YXRlIHJhY2VTdGVwQWNjdW0gPSAwO1xuICBwcml2YXRlIHJhY2VGaW5pc2hDb3VudCA9IDA7XG4gIHByaXZhdGUgcmFjZURhdGFzZXQ6IG51bWJlcltdID0gW107XG5cbiAgLy8gUGhhc2VyIGRpc3BsYXkgb2JqZWN0c1xuICBwcml2YXRlIGZsb29yVGlsZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5UaWxlU3ByaXRlO1xuICBwcml2YXRlIGdDb252ZXlvciE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBnQmFycyE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBnT3ZlcmxheSE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBnQm9yZGVyITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIGdQYXJ0aWNsZXMhOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgY3JhdGVQb29sOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2VbXSA9IFtdO1xuICBwcml2YXRlIGxhYmVsUG9vbDogUGhhc2VyLkdhbWVPYmplY3RzLlRleHRbXSA9IFtdO1xuICBwcml2YXRlIGdhdGVTcHJpdGVzOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2VbXSA9IFtdO1xuICBwcml2YXRlIGxhbmVIZWFkZXJUZXh0czogUGhhc2VyLkdhbWVPYmplY3RzLlRleHRbXSA9IFtdO1xuICBwcml2YXRlIGZsb2F0aW5nTGFiZWxzOiBGbG9hdGluZ0xhYmVsW10gPSBbXTtcbiAgcHJpdmF0ZSBwYXJ0aWNsZXM6IEJ1cnN0UGFydGljbGVbXSA9IFtdO1xuICBwcml2YXRlIGNsaWNrUmVnaW9uczogQ2xpY2tSZWdpb25bXSA9IFtdO1xuXG4gIHByaXZhdGUgcmVzaXplSGFuZGxlcj86ICgpID0+IHZvaWQ7XG4gIHByaXZhdGUgaHVkRW1pdEFjY3VtID0gMDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcih7IGtleTogJ0FyZW5hU2NlbmUnIH0pO1xuICB9XG5cbiAgcHVibGljIGNvbmZpZ3VyZShcbiAgICBhdWRpbzogQXJlbmFBdWRpbyxcbiAgICBpbml0aWFsSGlnaFNjb3JlOiBudW1iZXIsXG4gICAgb25TYXZlUmVjb3JkOiAoc2NvcmU6IG51bWJlciwgZ3JhZGU6IHN0cmluZywgbWFzdGVyZWRBbGdvPzogQWxnb0lkLCByYWNlQ29tcGxldGVkPzogYm9vbGVhbikgPT4gdm9pZFxuICApOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvID0gYXVkaW87XG4gICAgdGhpcy5oaWdoU2NvcmUgPSBpbml0aWFsSGlnaFNjb3JlO1xuICAgIHRoaXMub25TYXZlUmVjb3JkID0gb25TYXZlUmVjb3JkO1xuICB9XG5cbiAgcHVibGljIHByZWxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy5sb2FkLmltYWdlKCd3YXJlaG91c2VfZmxvb3InLCAnYXNzZXRzL2JhY2tncm91bmRzL3dhcmVob3VzZV9mbG9vci5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2NyYXRlX2Jhc2UnLCAnYXNzZXRzL3Nwcml0ZXMvY3JhdGVfYmFzZS5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3NvcnRlcl9nYXRlJywgJ2Fzc2V0cy9zcHJpdGVzL3NvcnRlcl9nYXRlLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgndHVyYm9fYm9vc3RlcicsICdhc3NldHMvc3ByaXRlcy90dXJib19ib29zdGVyLnBuZycpO1xuICB9XG5cbiAgcHVibGljIGNyZWF0ZSgpOiB2b2lkIHtcbiAgICBjb25zdCB3ID0gdGhpcy5zY2FsZS53aWR0aDtcbiAgICBjb25zdCBoID0gdGhpcy5zY2FsZS5oZWlnaHQ7XG5cbiAgICB0aGlzLmZsb29yVGlsZSA9IHRoaXMuYWRkLnRpbGVTcHJpdGUoMCwgMCwgdywgaCwgJ3dhcmVob3VzZV9mbG9vcicpLnNldE9yaWdpbigwLCAwKS5zZXREZXB0aCgwKTtcbiAgICB0aGlzLmZsb29yVGlsZS5zZXRUaW50KDB4OWZiMmM3KTtcblxuICAgIHRoaXMuZ0NvbnZleW9yID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCgyKTtcbiAgICB0aGlzLmdCYXJzID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCg0KTtcbiAgICB0aGlzLmdPdmVybGF5ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCg4KTtcbiAgICB0aGlzLmdQYXJ0aWNsZXMgPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDEyKTtcbiAgICB0aGlzLmdCb3JkZXIgPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDIwKTtcblxuICAgIC8vIFByZS1hbGxvY2F0ZSBwb29scyBmb3IgY3JhdGVzLCBsYWJlbHMsIGFuZCBnYXRlc1xuICAgIHRoaXMuY3JhdGVQb29sID0gW107XG4gICAgdGhpcy5sYWJlbFBvb2wgPSBbXTtcbiAgICB0aGlzLmdhdGVTcHJpdGVzID0gW107XG4gICAgdGhpcy5sYW5lSGVhZGVyVGV4dHMgPSBbXTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDgwOyBpKyspIHtcbiAgICAgIGNvbnN0IHNwID0gdGhpcy5hZGQuaW1hZ2UoLTIwMCwgLTIwMCwgJ2NyYXRlX2Jhc2UnKS5zZXREZXB0aCg2KS5zZXRWaXNpYmxlKGZhbHNlKTtcbiAgICAgIHRoaXMuY3JhdGVQb29sLnB1c2goc3ApO1xuICAgICAgY29uc3QgdHh0ID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoLTIwMCwgLTIwMCwgJycsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiAnXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZScsXG4gICAgICAgICAgZm9udFNpemU6ICcxNXB4JyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICBjb2xvcjogJyNmZmZmZmYnLFxuICAgICAgICAgIHN0cm9rZTogJyMwNjEwMWYnLFxuICAgICAgICAgIHN0cm9rZVRoaWNrbmVzczogNCxcbiAgICAgICAgfSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAgIC5zZXREZXB0aCg3KVxuICAgICAgICAuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgICB0aGlzLmxhYmVsUG9vbC5wdXNoKHR4dCk7XG4gICAgfVxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7XG4gICAgICBjb25zdCBnYXRlID0gdGhpcy5hZGQuaW1hZ2UoLTIwMCwgLTIwMCwgJ3NvcnRlcl9nYXRlJykuc2V0RGVwdGgoOSkuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgICB0aGlzLmdhdGVTcHJpdGVzLnB1c2goZ2F0ZSk7XG4gICAgICBjb25zdCBoZHIgPSB0aGlzLmFkZFxuICAgICAgICAudGV4dCgwLCAwLCAnJywge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgICBmb250U2l6ZTogJzE0cHgnLFxuICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICAgIGNvbG9yOiAnI2UyZjRmZicsXG4gICAgICAgICAgYmFja2dyb3VuZENvbG9yOiAncmdiYSg3LCAxNiwgMzAsIDAuNzgpJyxcbiAgICAgICAgICBwYWRkaW5nOiB7IHg6IDgsIHk6IDMgfSxcbiAgICAgICAgfSlcbiAgICAgICAgLnNldERlcHRoKDEwKVxuICAgICAgICAuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgICB0aGlzLmxhbmVIZWFkZXJUZXh0cy5wdXNoKGhkcik7XG4gICAgfVxuXG4gICAgdGhpcy5pbml0RGVtb0xhbmVzKCk7XG5cbiAgICB0aGlzLmlucHV0Lm9uKCdwb2ludGVyZG93bicsIChwb2ludGVyOiBQaGFzZXIuSW5wdXQuUG9pbnRlcikgPT4ge1xuICAgICAgdGhpcy5hdWRpbz8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIGlmICh0aGlzLm1vZGUgIT09ICdtYW51YWwnIHx8IHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICAgIGZvciAoY29uc3QgcmVnIG9mIHRoaXMuY2xpY2tSZWdpb25zKSB7XG4gICAgICAgIGlmIChcbiAgICAgICAgICBwb2ludGVyLnggPj0gcmVnLnggJiZcbiAgICAgICAgICBwb2ludGVyLnggPD0gcmVnLnggKyByZWcudyAmJlxuICAgICAgICAgIHBvaW50ZXIueSA+PSByZWcueSAmJlxuICAgICAgICAgIHBvaW50ZXIueSA8PSByZWcueSArIHJlZy5oXG4gICAgICAgICkge1xuICAgICAgICAgIHJlZy5hY3Rpb24oKTtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0pO1xuXG4gICAgdGhpcy5yZXNpemVIYW5kbGVyID0gKCkgPT4ge1xuICAgICAgY29uc3QgbncgPSB0aGlzLnNjYWxlLndpZHRoO1xuICAgICAgY29uc3QgbmggPSB0aGlzLnNjYWxlLmhlaWdodDtcbiAgICAgIGlmICh0aGlzLmZsb29yVGlsZSkge1xuICAgICAgICB0aGlzLmZsb29yVGlsZS5zZXRTaXplKG53LCBuaCk7XG4gICAgICB9XG4gICAgfTtcbiAgICB0aGlzLnNjYWxlLm9uKCdyZXNpemUnLCB0aGlzLnJlc2l6ZUhhbmRsZXIpO1xuICAgIHRoaXMuZXZlbnRzLm9uY2UoJ3NodXRkb3duJywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMucmVzaXplSGFuZGxlcikge1xuICAgICAgICB0aGlzLnNjYWxlLm9mZigncmVzaXplJywgdGhpcy5yZXNpemVIYW5kbGVyKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMuZW1pdFN0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIGluaXREZW1vTGFuZXMoKTogdm9pZCB7XG4gICAgY29uc3QgZGF0YSA9IGdlbmVyYXRlRGF0YXNldCgyNCwgJ3JhbmRvbScpO1xuICAgIHRoaXMuZGVtb0xhbmVzID0gW25ldyBSYWNlTGFuZUVuZ2luZSgnYnViYmxlJywgZGF0YSksIG5ldyBSYWNlTGFuZUVuZ2luZSgnbWVyZ2UnLCBkYXRhKV07XG4gICAgdGhpcy5kZW1vU3RlcEFjY3VtID0gMDtcbiAgICB0aGlzLmRlbW9SZXNldFRpbWVyID0gMDtcbiAgfVxuXG4gIC8vIC0tLS0gUHVibGljIE1vZGUgVHJhbnNpdGlvbnMgLS0tLVxuICBwdWJsaWMgcmV0dXJuVG9UaXRsZSgpOiB2b2lkIHtcbiAgICB0aGlzLm1vZGUgPSAndGl0bGUnO1xuICAgIHRoaXMuc2NyZWVuID0gJ3RpdGxlJztcbiAgICB0aGlzLnJhY2VSdW5uaW5nID0gZmFsc2U7XG4gICAgdGhpcy5yYWNlUGF1c2VkID0gZmFsc2U7XG4gICAgdGhpcy5vdmVydGltZSA9IGZhbHNlO1xuICAgIHRoaXMucnVzaE1ldGVyID0gMDtcbiAgICB0aGlzLmluaXREZW1vTGFuZXMoKTtcbiAgICB0aGlzLmVtaXRTdGF0ZSgpO1xuICB9XG5cbiAgcHVibGljIHN0YXJ0TWFudWFsTW9kZShhbGdvOiBBbGdvSWQgPSB0aGlzLm1hbnVhbEFsZ28sIG46IG51bWJlciA9IHRoaXMubWFudWFsTik6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8/LnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgdGhpcy5hdWRpbz8ucGxheUNsaWNrKCk7XG4gICAgdGhpcy5tYW51YWxBbGdvID0gYWxnbztcbiAgICB0aGlzLm1hbnVhbE4gPSBuO1xuICAgIHRoaXMubW9kZSA9ICdtYW51YWwnO1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMuc2NvcmUgPSAwO1xuICAgIHRoaXMub3ZlcnRpbWVCb251cyA9IDA7XG4gICAgdGhpcy5ydXNoTWV0ZXIgPSAxMjtcbiAgICB0aGlzLm92ZXJ0aW1lID0gZmFsc2U7XG4gICAgdGhpcy5lbGFwc2VkU2VjID0gMDtcbiAgICB0aGlzLnJhY2VSdW5uaW5nID0gZmFsc2U7XG4gICAgdGhpcy5tYW51YWxFbmdpbmUucmVzZXQoYWxnbywgbik7XG4gICAgdGhpcy5lbWl0U3RhdGUoKTtcbiAgICB0aGlzLmJ1cy5lbWl0KCdtYW51YWxVcGRhdGVkJywgdGhpcy5tYW51YWxFbmdpbmUuZ2V0U25hcHNob3QoKSk7XG4gIH1cblxuICBwdWJsaWMgc3RhcnRSYWNlTW9kZShhbGdvcz86IEFsZ29JZFtdLCBuPzogMTYgfCAxMjgsIGF1dG9TdGFydCA9IHRydWUpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvPy51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMuYXVkaW8/LnBsYXlDbGljaygpO1xuICAgIGlmIChhbGdvcyAmJiBhbGdvcy5sZW5ndGggPj0gMSkge1xuICAgICAgdGhpcy5yYWNlQWxnb3MgPSBbLi4uYWxnb3NdO1xuICAgIH1cbiAgICBpZiAobikge1xuICAgICAgdGhpcy5yYWNlTiA9IG47XG4gICAgfVxuICAgIHRoaXMubW9kZSA9ICdyYWNlJztcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLnNjb3JlID0gMDtcbiAgICB0aGlzLm92ZXJ0aW1lQm9udXMgPSAwO1xuICAgIHRoaXMucnVzaE1ldGVyID0gMTA7XG4gICAgdGhpcy5vdmVydGltZSA9IGZhbHNlO1xuICAgIHRoaXMuZWxhcHNlZFNlYyA9IDA7XG4gICAgdGhpcy5yYWNlVHVyYm9BY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLnJhY2VUdXJib1RpbWVyID0gMDtcbiAgICB0aGlzLnJhY2VGaW5pc2hDb3VudCA9IDA7XG4gICAgdGhpcy5yYWNlU3RlcEFjY3VtID0gMDtcbiAgICB0aGlzLnJhY2VQYXVzZWQgPSBmYWxzZTtcblxuICAgIHRoaXMucmFjZURhdGFzZXQgPSBnZW5lcmF0ZURhdGFzZXQodGhpcy5yYWNlTiwgdGhpcy5yYWNlUGF0dGVybik7XG4gICAgdGhpcy5yYWNlTGFuZXMgPSB0aGlzLnJhY2VBbGdvcy5tYXAoKGEpID0+IG5ldyBSYWNlTGFuZUVuZ2luZShhLCB0aGlzLnJhY2VEYXRhc2V0KSk7XG4gICAgdGhpcy5yYWNlUnVubmluZyA9IGF1dG9TdGFydDtcblxuICAgIHRoaXMuZW1pdFN0YXRlKCk7XG4gICAgdGhpcy5idXMuZW1pdChcbiAgICAgICdyYWNlVXBkYXRlZCcsXG4gICAgICB0aGlzLnJhY2VMYW5lcy5tYXAoKGwpID0+IGwuZ2V0U25hcHNob3QoKSlcbiAgICApO1xuICB9XG5cbiAgcHVibGljIHNldFJhY2VBbGdvcyhhbGdvczogQWxnb0lkW10pOiB2b2lkIHtcbiAgICBpZiAoYWxnb3MubGVuZ3RoID09PSAwKSByZXR1cm47XG4gICAgdGhpcy5yYWNlQWxnb3MgPSBbLi4uYWxnb3NdO1xuICAgIHRoaXMuc3RhcnRSYWNlTW9kZSh0aGlzLnJhY2VBbGdvcywgdGhpcy5yYWNlTiwgdHJ1ZSk7XG4gIH1cblxuICBwdWJsaWMgc2V0UmFjZU4objogMTYgfCAxMjgpOiB2b2lkIHtcbiAgICB0aGlzLnJhY2VOID0gbjtcbiAgICAvLyBBdXRvbWF0aWNhbGx5IGJ1bXAgZGVmYXVsdCBwbGF5YmFjayBzcGVlZCBmb3IgTj0xMjggc28gaXQgZmVlbHMgc25hcHB5IGFuZCBleGNpdGluZ1xuICAgIGlmIChuID09PSAxMjggJiYgdGhpcy5yYWNlU3BlZWQgPCA1KSB7XG4gICAgICB0aGlzLnJhY2VTcGVlZCA9IDEwO1xuICAgIH0gZWxzZSBpZiAobiA9PT0gMTYgJiYgdGhpcy5yYWNlU3BlZWQgPiA1KSB7XG4gICAgICB0aGlzLnJhY2VTcGVlZCA9IDI7XG4gICAgfVxuICAgIHRoaXMuc3RhcnRSYWNlTW9kZSh0aGlzLnJhY2VBbGdvcywgdGhpcy5yYWNlTiwgdHJ1ZSk7XG4gIH1cblxuICBwdWJsaWMgc2V0UmFjZVBhdHRlcm4ocGF0dGVybjogRGF0YVBhdHRlcm4pOiB2b2lkIHtcbiAgICB0aGlzLnJhY2VQYXR0ZXJuID0gcGF0dGVybjtcbiAgICB0aGlzLnN0YXJ0UmFjZU1vZGUodGhpcy5yYWNlQWxnb3MsIHRoaXMucmFjZU4sIHRydWUpO1xuICB9XG5cbiAgcHVibGljIHNldFJhY2VTcGVlZChzcGVlZDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5yYWNlU3BlZWQgPSBzcGVlZDtcbiAgICB0aGlzLmF1ZGlvPy5wbGF5Q2xpY2soKTtcbiAgICB0aGlzLmVtaXRTdGF0ZSgpO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZVJhY2VQYXVzZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5tb2RlICE9PSAncmFjZScgfHwgdGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGlmICghdGhpcy5yYWNlUnVubmluZykge1xuICAgICAgdGhpcy5yYWNlUnVubmluZyA9IHRydWU7XG4gICAgICB0aGlzLnJhY2VQYXVzZWQgPSBmYWxzZTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5yYWNlUGF1c2VkID0gIXRoaXMucmFjZVBhdXNlZDtcbiAgICB9XG4gICAgdGhpcy5hdWRpbz8ucGxheUNsaWNrKCk7XG4gICAgdGhpcy5lbWl0U3RhdGUoKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGVwUmFjZU9uY2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubW9kZSAhPT0gJ3JhY2UnIHx8IHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICB0aGlzLnJhY2VSdW5uaW5nID0gdHJ1ZTtcbiAgICB0aGlzLnJhY2VQYXVzZWQgPSB0cnVlO1xuICAgIHRoaXMuZXhlY3V0ZVJhY2VTdGVwcygxKTtcbiAgICB0aGlzLmVtaXRTdGF0ZSgpO1xuICB9XG5cbiAgcHVibGljIHRyaWdnZXJSYWNlVHVyYm8oKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubW9kZSAhPT0gJ3JhY2UnIHx8IHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICB0aGlzLmF1ZGlvPy51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMuYXVkaW8/LnBsYXlUdXJibygpO1xuICAgIHRoaXMucmFjZVR1cmJvQWN0aXZlID0gdHJ1ZTtcbiAgICB0aGlzLnJhY2VUdXJib1RpbWVyID0gNC4wO1xuICAgIHRoaXMucnVzaE1ldGVyID0gTWF0aC5taW4oMTAwLCB0aGlzLnJ1c2hNZXRlciArIDM4KTtcbiAgICBpZiAodGhpcy5ydXNoTWV0ZXIgPj0gNzAgJiYgIXRoaXMub3ZlcnRpbWUpIHtcbiAgICAgIHRoaXMub3ZlcnRpbWUgPSB0cnVlO1xuICAgICAgdGhpcy5hdWRpbz8ucGxheU92ZXJ0aW1lKCk7XG4gICAgfVxuICAgIHRoaXMuc2NyZWVuRmxhc2hDb2xvciA9IDB4MDBlNWZmO1xuICAgIHRoaXMuc2NyZWVuRmxhc2hBbHBoYSA9IDAuMjg7XG4gICAgdGhpcy5zcGF3bkJ1cnN0KHRoaXMuc2NhbGUud2lkdGggKiAwLjUsIHRoaXMuc2NhbGUuaGVpZ2h0ICogMC40NSwgMHgwMGU1ZmYsIDI2KTtcbiAgICB0aGlzLnNwYXduRmxvYXRpbmdUZXh0KHRoaXMuc2NhbGUud2lkdGggKiAwLjUsIHRoaXMuc2NhbGUuaGVpZ2h0ICogMC4zNSwgJ1RVUkJPIE9WRVJEUklWRSEgXHUwMEQ3Mi41JywgJyMwMGU1ZmYnKTtcbiAgICBpZiAodGhpcy5yYWNlUGF1c2VkKSB7XG4gICAgICB0aGlzLnJhY2VQYXVzZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMucmFjZVJ1bm5pbmcgPSB0cnVlO1xuICAgIH1cbiAgICB0aGlzLmVtaXRTdGF0ZSgpO1xuICB9XG5cbiAgLy8gLS0tLSBNYW51YWwgQ29udHJvbHMgLS0tLVxuICBwdWJsaWMgcGVyZm9ybU1hbnVhbFByaW1hcnkoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubW9kZSAhPT0gJ21hbnVhbCcgfHwgdGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IHNuYXAgPSB0aGlzLm1hbnVhbEVuZ2luZS5nZXRTbmFwc2hvdCgpO1xuICAgIGxldCByZXM6IE1hbnVhbEFjdGlvblJlc3VsdDtcbiAgICBpZiAoc25hcC5waGFzZSA9PT0gJ2J1YmJsZV9jb21wYXJlJykge1xuICAgICAgcmVzID0gdGhpcy5tYW51YWxFbmdpbmUuaGFuZGxlQnViYmxlQ2hvaWNlKHRydWUpO1xuICAgIH0gZWxzZSBpZiAoc25hcC5waGFzZSA9PT0gJ21lcmdlX3NwbGl0Jykge1xuICAgICAgcmVzID0gdGhpcy5tYW51YWxFbmdpbmUuaGFuZGxlTWVyZ2VTcGxpdCgpO1xuICAgIH0gZWxzZSBpZiAoc25hcC5waGFzZSA9PT0gJ21lcmdlX3BpY2snKSB7XG4gICAgICByZXMgPSB0aGlzLm1hbnVhbEVuZ2luZS5oYW5kbGVNZXJnZVBpY2soJ2xlZnQnKTtcbiAgICB9IGVsc2UgaWYgKHNuYXAucGhhc2UgPT09ICdxdWlja19waXZvdCcpIHtcbiAgICAgIGNvbnN0IG1pZCA9IChzbmFwLnJhbmdlU3RhcnQgKyBzbmFwLnJhbmdlRW5kKSA+PiAxO1xuICAgICAgcmVzID0gdGhpcy5tYW51YWxFbmdpbmUuaGFuZGxlUXVpY2tQaXZvdChtaWQpO1xuICAgIH0gZWxzZSBpZiAoc25hcC5waGFzZSA9PT0gJ3F1aWNrX3BhcnRpdGlvbicpIHtcbiAgICAgIHJlcyA9IHRoaXMubWFudWFsRW5naW5lLmhhbmRsZVF1aWNrUGFydGl0aW9uKCdsZWZ0Jyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5hcHBseU1hbnVhbFJlc3VsdChyZXMpO1xuICB9XG5cbiAgcHVibGljIHBlcmZvcm1NYW51YWxTZWNvbmRhcnkoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubW9kZSAhPT0gJ21hbnVhbCcgfHwgdGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IHNuYXAgPSB0aGlzLm1hbnVhbEVuZ2luZS5nZXRTbmFwc2hvdCgpO1xuICAgIGxldCByZXM6IE1hbnVhbEFjdGlvblJlc3VsdDtcbiAgICBpZiAoc25hcC5waGFzZSA9PT0gJ2J1YmJsZV9jb21wYXJlJykge1xuICAgICAgcmVzID0gdGhpcy5tYW51YWxFbmdpbmUuaGFuZGxlQnViYmxlQ2hvaWNlKGZhbHNlKTtcbiAgICB9IGVsc2UgaWYgKHNuYXAucGhhc2UgPT09ICdtZXJnZV9waWNrJykge1xuICAgICAgcmVzID0gdGhpcy5tYW51YWxFbmdpbmUuaGFuZGxlTWVyZ2VQaWNrKCdyaWdodCcpO1xuICAgIH0gZWxzZSBpZiAoc25hcC5waGFzZSA9PT0gJ3F1aWNrX3BhcnRpdGlvbicpIHtcbiAgICAgIHJlcyA9IHRoaXMubWFudWFsRW5naW5lLmhhbmRsZVF1aWNrUGFydGl0aW9uKCdyaWdodCcpO1xuICAgIH0gZWxzZSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuYXBwbHlNYW51YWxSZXN1bHQocmVzKTtcbiAgfVxuXG4gIHB1YmxpYyBwZXJmb3JtTWFudWFsVHVyYm8oKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubW9kZSAhPT0gJ21hbnVhbCcgfHwgdGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIHRoaXMuYXVkaW8/LnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgY29uc3QgcmVzID0gdGhpcy5tYW51YWxFbmdpbmUuYXBwbHlUdXJibygpO1xuICAgIGlmIChyZXMub2spIHtcbiAgICAgIHRoaXMuc2NyZWVuRmxhc2hDb2xvciA9IDB4MDBlNWZmO1xuICAgICAgdGhpcy5zY3JlZW5GbGFzaEFscGhhID0gMC4zO1xuICAgICAgdGhpcy5jYW1lcmFzLm1haW4uc2hha2UoMTIwLCAwLjAwNCk7XG4gICAgICB0aGlzLnNwYXduQnVyc3QodGhpcy5zY2FsZS53aWR0aCAqIDAuNSwgdGhpcy5zY2FsZS5oZWlnaHQgKiAwLjQ1LCAweDAwZTVmZiwgMzApO1xuICAgIH1cbiAgICB0aGlzLmFwcGx5TWFudWFsUmVzdWx0KHJlcyk7XG4gIH1cblxuICBwcml2YXRlIGFwcGx5TWFudWFsUmVzdWx0KHJlczogTWFudWFsQWN0aW9uUmVzdWx0KTogdm9pZCB7XG4gICAgdGhpcy5hdWRpbz8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICBpZiAocmVzLnNmeCA9PT0gJ2NvbXBhcmUnKSB0aGlzLmF1ZGlvPy5wbGF5Q29tcGFyZSgwLjYpO1xuICAgIGVsc2UgaWYgKHJlcy5zZnggPT09ICdzd2FwJykgdGhpcy5hdWRpbz8ucGxheVN3YXAoMC43KTtcbiAgICBlbHNlIGlmIChyZXMuc2Z4ID09PSAnc3BsaXQnKSB0aGlzLmF1ZGlvPy5wbGF5U3BsaXQoKTtcbiAgICBlbHNlIGlmIChyZXMuc2Z4ID09PSAncGl2b3QnKSB0aGlzLmF1ZGlvPy5wbGF5UGl2b3QoKTtcbiAgICBlbHNlIGlmIChyZXMuc2Z4ID09PSAndHVyYm8nKSB0aGlzLmF1ZGlvPy5wbGF5VHVyYm8oKTtcbiAgICBlbHNlIGlmIChyZXMuc2Z4ID09PSAnY29tcGxldGUnKSB0aGlzLmF1ZGlvPy5wbGF5Q29tcGxldGUoKTtcbiAgICBlbHNlIGlmIChyZXMuc2Z4ID09PSAnZXJyb3InKSB7XG4gICAgICB0aGlzLmF1ZGlvPy5wbGF5RXJyb3IoKTtcbiAgICAgIHRoaXMuY2FtZXJhcy5tYWluLnNoYWtlKDEwMCwgMC4wMDUpO1xuICAgIH1cblxuICAgIGNvbnN0IG11bHQgPSB0aGlzLmdldE11bHRpcGxpZXIoKTtcbiAgICBpZiAocmVzLm9rICYmIHJlcy5wb2ludHMgPiAwKSB7XG4gICAgICBjb25zdCBnYWluZWQgPSBNYXRoLnJvdW5kKHJlcy5wb2ludHMgKiBtdWx0KTtcbiAgICAgIHRoaXMuc2NvcmUgKz0gZ2FpbmVkO1xuICAgICAgaWYgKHRoaXMub3ZlcnRpbWUpIHtcbiAgICAgICAgY29uc3QgZXh0cmEgPSBNYXRoLnJvdW5kKHJlcy5wb2ludHMgKiAobXVsdCAtIDEpKTtcbiAgICAgICAgdGhpcy5vdmVydGltZUJvbnVzICs9IGV4dHJhO1xuICAgICAgfVxuICAgICAgdGhpcy5zcGF3bkJ1cnN0KFxuICAgICAgICB0aGlzLnNjYWxlLndpZHRoICogMC41LFxuICAgICAgICB0aGlzLnNjYWxlLmhlaWdodCAqIDAuNDgsXG4gICAgICAgIHJlcy5zZnggPT09ICd0dXJibycgPyAweDAwZTVmZiA6IDB4MzhiZGY4LFxuICAgICAgICByZXMuc2Z4ID09PSAndHVyYm8nID8gMjggOiAxMlxuICAgICAgKTtcbiAgICAgIHRoaXMuc3Bhd25GbG9hdGluZ1RleHQoXG4gICAgICAgIHRoaXMuc2NhbGUud2lkdGggKiAwLjUsXG4gICAgICAgIHRoaXMuc2NhbGUuaGVpZ2h0ICogMC4zNixcbiAgICAgICAgcmVzLmVhcm5lZFR1cmJvID8gYCske2dhaW5lZH0gICsxIFRVUkJPIWAgOiBgKyR7Z2FpbmVkfWAsXG4gICAgICAgIHRoaXMub3ZlcnRpbWUgPyAnIzM4ZThmZicgOiAnI2E1ZjNmYydcbiAgICAgICk7XG4gICAgfSBlbHNlIGlmICghcmVzLm9rICYmIHJlcy5tZXNzYWdlKSB7XG4gICAgICB0aGlzLnNwYXduRmxvYXRpbmdUZXh0KHRoaXMuc2NhbGUud2lkdGggKiAwLjUsIHRoaXMuc2NhbGUuaGVpZ2h0ICogMC4zNiwgcmVzLm1lc3NhZ2UsICcjZmY1YzhhJyk7XG4gICAgfVxuXG4gICAgdGhpcy5ydXNoTWV0ZXIgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxMDAsIHRoaXMucnVzaE1ldGVyICsgcmVzLnJ1c2hEZWx0YSkpO1xuICAgIGlmICh0aGlzLnJ1c2hNZXRlciA+PSA3MCAmJiAhdGhpcy5vdmVydGltZSkge1xuICAgICAgdGhpcy5vdmVydGltZSA9IHRydWU7XG4gICAgICB0aGlzLmF1ZGlvPy5wbGF5T3ZlcnRpbWUoKTtcbiAgICAgIHRoaXMuc3Bhd25GbG9hdGluZ1RleHQodGhpcy5zY2FsZS53aWR0aCAqIDAuNSwgdGhpcy5zY2FsZS5oZWlnaHQgKiAwLjI4LCAnT1ZFUlRJTUUgQ1JVTkNIISBcdTAwRDcyLjAnLCAnIzAwZTVmZicpO1xuICAgIH1cblxuICAgIGNvbnN0IHNuYXAgPSB0aGlzLm1hbnVhbEVuZ2luZS5nZXRTbmFwc2hvdCgpO1xuICAgIHRoaXMuYnVzLmVtaXQoJ21hbnVhbFVwZGF0ZWQnLCBzbmFwLCByZXMubWVzc2FnZSA/IHsgb2s6IHJlcy5vaywgdGV4dDogcmVzLm1lc3NhZ2UgfSA6IHVuZGVmaW5lZCk7XG5cbiAgICBpZiAocmVzLmNvbXBsZXRlZCkge1xuICAgICAgdGhpcy5maW5pc2hNYW51YWxSdW4oc25hcCk7XG4gICAgfVxuICAgIHRoaXMuZW1pdFN0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIGZpbmlzaE1hbnVhbFJ1bihzbmFwOiBNYW51YWxTbmFwc2hvdCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICBjb25zdCB0aW1lQm9udXMgPSBNYXRoLm1heCgwLCBNYXRoLnJvdW5kKCg0NSAtIHRoaXMuZWxhcHNlZFNlYykgKiAyMCkpO1xuICAgIHRoaXMuc2NvcmUgKz0gdGltZUJvbnVzO1xuICAgIGlmICh0aGlzLnNjb3JlID4gdGhpcy5oaWdoU2NvcmUpIHRoaXMuaGlnaFNjb3JlID0gdGhpcy5zY29yZTtcblxuICAgIGNvbnN0IGdyYWRlID1cbiAgICAgIHNuYXAubWlzdGFrZXMgPT09IDAgJiYgdGhpcy5lbGFwc2VkU2VjIDwgMjhcbiAgICAgICAgPyAnUysnXG4gICAgICAgIDogc25hcC5taXN0YWtlcyA8PSAxXG4gICAgICAgID8gJ1MnXG4gICAgICAgIDogc25hcC5taXN0YWtlcyA8PSAzXG4gICAgICAgID8gJ0EnXG4gICAgICAgIDogJ0InO1xuXG4gICAgdGhpcy5vblNhdmVSZWNvcmQ/Lih0aGlzLnNjb3JlLCBncmFkZSwgc25hcC5hbGdvLCBmYWxzZSk7XG5cbiAgICBjb25zdCBtZXRhID0gQUxHT19NRVRBW3NuYXAuYWxnb107XG4gICAgY29uc3QgaW5zaWdodCA9XG4gICAgICBzbmFwLmFsZ28gPT09ICdtZXJnZScgfHwgc25hcC5hbGdvID09PSAncXVpY2snXG4gICAgICAgID8gYCR7bWV0YS5uYW1lfSBydW5zIGluICR7bWV0YS5jb21wbGV4aXR5fSBcdTIwMTQgZGl2aWRlLWFuZC1jb25xdWVyIGN1dHMgcHJvYmxlbSBzaXplIGluIGhhbGYgZWFjaCBsZXZlbCFgXG4gICAgICAgIDogYCR7bWV0YS5uYW1lfSBydW5zIGluICR7bWV0YS5jb21wbGV4aXR5fSBcdTIwMTQgZWFzeSBvbiBzbWFsbCBhcnJheXMsIGJ1dCB3b3JrIHF1YWRydXBsZXMgd2hlbiBOIGRvdWJsZXMhYDtcblxuICAgIGNvbnN0IHN1bW1hcnk6IFJlc3VsdFN1bW1hcnkgPSB7XG4gICAgICBtb2RlOiAnbWFudWFsJyxcbiAgICAgIGdyYWRlLFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBvdmVydGltZUJvbnVzOiB0aGlzLm92ZXJ0aW1lQm9udXMsXG4gICAgICBlbGFwc2VkU2VjOiB0aGlzLmVsYXBzZWRTZWMsXG4gICAgICBoZWFkbGluZTogYCR7bWV0YS5uYW1lLnRvVXBwZXJDYXNlKCl9IE1BU1RFUkVEIWAsXG4gICAgICBpbnNpZ2h0LFxuICAgICAgbjogc25hcC5uLFxuICAgICAgYWxnbzogc25hcC5hbGdvLFxuICAgICAgY29tcGFyaXNvbnM6IHNuYXAuY29tcGFyaXNvbnMsXG4gICAgICBzd2Fwczogc25hcC5zd2FwcyxcbiAgICAgIG1pc3Rha2VzOiBzbmFwLm1pc3Rha2VzLFxuICAgIH07XG4gICAgdGhpcy5idXMuZW1pdCgncmVzdWx0UmVhZHknLCBzdW1tYXJ5KTtcbiAgfVxuXG4gIC8vIC0tLS0gRGV0ZXJtaW5pc3RpYyBTaW11bGF0aW9uIFN0ZXAgKHVzZWQgYnkgdXBkYXRlKCkgYW5kIHdpbmRvdy5nYW1lLnNpbSgpKSAtLS0tXG4gIHB1YmxpYyBzdGVwU2ltdWxhdGlvbihkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc2FmZUR0ID0gTWF0aC5taW4oMC4xLCBNYXRoLm1heCgwLCBkdCkpO1xuICAgIHRoaXMuY29udmV5b3JTY3JvbGwgPSAodGhpcy5jb252ZXlvclNjcm9sbCArIHNhZmVEdCAqICh0aGlzLm92ZXJ0aW1lID8gMTEwIDogNDgpKSAlIDY0O1xuICAgIHRoaXMuYm9yZGVyUHVsc2VQaGFzZSArPSBzYWZlRHQgKiAodGhpcy5vdmVydGltZSA/IDYuOCA6IDIuMik7XG4gICAgaWYgKHRoaXMuc2NyZWVuRmxhc2hBbHBoYSA+IDApIHtcbiAgICAgIHRoaXMuc2NyZWVuRmxhc2hBbHBoYSA9IE1hdGgubWF4KDAsIHRoaXMuc2NyZWVuRmxhc2hBbHBoYSAtIHNhZmVEdCAqIDEuNCk7XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIHBhcnRpY2xlcyAmIGZsb2F0aW5nIGxhYmVsc1xuICAgIHRoaXMudXBkYXRlUGFydGljbGVzKHNhZmVEdCk7XG5cbiAgICBpZiAodGhpcy5tb2RlID09PSAndGl0bGUnKSB7XG4gICAgICB0aGlzLnN0ZXBEZW1vKHNhZmVEdCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcblxuICAgIC8vIFRpbWVyICYgUnVzaCBNZXRlciBkeW5hbWljc1xuICAgIGNvbnN0IHJ1c2hBY2NlbCA9IHRoaXMub3ZlcnRpbWUgPyAxLjM1IDogMS4wO1xuICAgIHRoaXMuZWxhcHNlZFNlYyArPSBzYWZlRHQgKiBydXNoQWNjZWw7XG5cbiAgICBpZiAodGhpcy5tb2RlID09PSAnbWFudWFsJykge1xuICAgICAgLy8gT3ZlcnRpbWUgY3J1bmNoIHRyaWdnZXJzIG5hdHVyYWxseSBhZnRlciAxNnMgb3Igd2hlbiBSdXNoIE1ldGVyID49IDcwXG4gICAgICBpZiAodGhpcy5lbGFwc2VkU2VjID49IDE2ICYmIHRoaXMucnVzaE1ldGVyIDwgNzIpIHtcbiAgICAgICAgdGhpcy5ydXNoTWV0ZXIgPSBNYXRoLm1pbigxMDAsIHRoaXMucnVzaE1ldGVyICsgc2FmZUR0ICogOSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnJ1c2hNZXRlciA9IE1hdGgubWluKDEwMCwgdGhpcy5ydXNoTWV0ZXIgKyBzYWZlRHQgKiAxLjYpO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMucnVzaE1ldGVyID49IDcwICYmICF0aGlzLm92ZXJ0aW1lKSB7XG4gICAgICAgIHRoaXMub3ZlcnRpbWUgPSB0cnVlO1xuICAgICAgICB0aGlzLmF1ZGlvPy5wbGF5T3ZlcnRpbWUoKTtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLm92ZXJ0aW1lKSB7XG4gICAgICAgIHRoaXMub3ZlcnRpbWVQdWxzZUNvb2xkb3duIC09IHNhZmVEdDtcbiAgICAgICAgaWYgKHRoaXMub3ZlcnRpbWVQdWxzZUNvb2xkb3duIDw9IDApIHtcbiAgICAgICAgICB0aGlzLm92ZXJ0aW1lUHVsc2VDb29sZG93biA9IDIuNjtcbiAgICAgICAgICB0aGlzLmF1ZGlvPy5wbGF5T3ZlcnRpbWUoKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5tb2RlID09PSAncmFjZScgJiYgdGhpcy5yYWNlUnVubmluZyAmJiAhdGhpcy5yYWNlUGF1c2VkKSB7XG4gICAgICBpZiAodGhpcy5yYWNlVHVyYm9BY3RpdmUpIHtcbiAgICAgICAgdGhpcy5yYWNlVHVyYm9UaW1lciAtPSBzYWZlRHQ7XG4gICAgICAgIGlmICh0aGlzLnJhY2VUdXJib1RpbWVyIDw9IDApIHtcbiAgICAgICAgICB0aGlzLnJhY2VUdXJib0FjdGl2ZSA9IGZhbHNlO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICAvLyBSdXNoIG1ldGVyIGJ1aWxkcyBjb250aW51b3VzbHkgZHVyaW5nIGFjdGl2ZSByYWNlcyFcbiAgICAgIHRoaXMucnVzaE1ldGVyID0gTWF0aC5taW4oMTAwLCB0aGlzLnJ1c2hNZXRlciArIHNhZmVEdCAqICh0aGlzLnJhY2VUdXJib0FjdGl2ZSA/IDE4IDogNy41KSk7XG4gICAgICBpZiAodGhpcy5ydXNoTWV0ZXIgPj0gNzAgJiYgIXRoaXMub3ZlcnRpbWUpIHtcbiAgICAgICAgdGhpcy5vdmVydGltZSA9IHRydWU7XG4gICAgICAgIHRoaXMuYXVkaW8/LnBsYXlPdmVydGltZSgpO1xuICAgICAgfVxuXG4gICAgICAvLyBTdGVwcyBwZXIgc2Vjb25kIHNjYWxlZCBieSBOLCB1c2VyIHNwZWVkLCBhbmQgVHVyYm8gT3ZlcmRyaXZlXG4gICAgICBjb25zdCBiYXNlUmF0ZSA9IHRoaXMucmFjZU4gPT09IDEyOCA/IDk1IDogNy41O1xuICAgICAgY29uc3QgdHVyYm9Cb29zdCA9IHRoaXMucmFjZVR1cmJvQWN0aXZlID8gMi40IDogMS4wO1xuICAgICAgY29uc3Qgb3ZlcnRpbWVCb29zdCA9IHRoaXMub3ZlcnRpbWUgPyAxLjM1IDogMS4wO1xuICAgICAgY29uc3Qgc3RlcHNQZXJTZWMgPSBiYXNlUmF0ZSAqIHRoaXMucmFjZVNwZWVkICogdHVyYm9Cb29zdCAqIG92ZXJ0aW1lQm9vc3Q7XG4gICAgICB0aGlzLnJhY2VTdGVwQWNjdW0gKz0gc2FmZUR0ICogc3RlcHNQZXJTZWM7XG4gICAgICBjb25zdCB3aG9sZVN0ZXBzID0gTWF0aC5mbG9vcih0aGlzLnJhY2VTdGVwQWNjdW0pO1xuICAgICAgaWYgKHdob2xlU3RlcHMgPiAwKSB7XG4gICAgICAgIHRoaXMucmFjZVN0ZXBBY2N1bSAtPSB3aG9sZVN0ZXBzO1xuICAgICAgICB0aGlzLmV4ZWN1dGVSYWNlU3RlcHMoTWF0aC5taW4od2hvbGVTdGVwcywgMTgwKSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy5odWRFbWl0QWNjdW0gKz0gc2FmZUR0O1xuICAgIGlmICh0aGlzLmh1ZEVtaXRBY2N1bSA+PSAwLjA4KSB7XG4gICAgICB0aGlzLmh1ZEVtaXRBY2N1bSA9IDA7XG4gICAgICB0aGlzLmVtaXRTdGF0ZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3RlcERlbW8oZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGFsbERvbmUgPSB0aGlzLmRlbW9MYW5lcy5ldmVyeSgobCkgPT4gbC5kb25lKTtcbiAgICBpZiAoYWxsRG9uZSkge1xuICAgICAgdGhpcy5kZW1vUmVzZXRUaW1lciArPSBkdDtcbiAgICAgIGlmICh0aGlzLmRlbW9SZXNldFRpbWVyID4gMi4yKSB7XG4gICAgICAgIHRoaXMuaW5pdERlbW9MYW5lcygpO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmRlbW9TdGVwQWNjdW0gKz0gZHQgKiAxNjtcbiAgICBjb25zdCBzdGVwcyA9IE1hdGguZmxvb3IodGhpcy5kZW1vU3RlcEFjY3VtKTtcbiAgICBpZiAoc3RlcHMgPiAwKSB7XG4gICAgICB0aGlzLmRlbW9TdGVwQWNjdW0gLT0gc3RlcHM7XG4gICAgICBmb3IgKGxldCBzID0gMDsgcyA8IHN0ZXBzOyBzKyspIHtcbiAgICAgICAgZm9yIChjb25zdCBsYW5lIG9mIHRoaXMuZGVtb0xhbmVzKSB7XG4gICAgICAgICAgaWYgKCFsYW5lLmRvbmUpIGxhbmUuc3RlcCgpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBleGVjdXRlUmFjZVN0ZXBzKGNvdW50OiBudW1iZXIpOiB2b2lkIHtcbiAgICBsZXQgYW55QXVkaW8gPSBmYWxzZTtcbiAgICBmb3IgKGxldCBzID0gMDsgcyA8IGNvdW50OyBzKyspIHtcbiAgICAgIGxldCBhbGxEb25lID0gdHJ1ZTtcbiAgICAgIGZvciAoY29uc3QgbGFuZSBvZiB0aGlzLnJhY2VMYW5lcykge1xuICAgICAgICBpZiAobGFuZS5kb25lKSBjb250aW51ZTtcbiAgICAgICAgYWxsRG9uZSA9IGZhbHNlO1xuICAgICAgICBjb25zdCBldiA9IGxhbmUuc3RlcCgpO1xuICAgICAgICBpZiAoZXYpIHtcbiAgICAgICAgICBpZiAoZXYudHlwZSA9PT0gJ2RvbmUnKSB7XG4gICAgICAgICAgICB0aGlzLnJhY2VGaW5pc2hDb3VudCsrO1xuICAgICAgICAgICAgbGFuZS5maW5pc2hPcmRlciA9IHRoaXMucmFjZUZpbmlzaENvdW50O1xuICAgICAgICAgICAgbGFuZS5maW5pc2hUaW1lU2VjID0gdGhpcy5lbGFwc2VkU2VjO1xuICAgICAgICAgICAgY29uc3QgYm9udXMgPSBNYXRoLnJvdW5kKCh0aGlzLnJhY2VOID09PSAxMjggPyA2MDAgOiAyNTApICogdGhpcy5nZXRNdWx0aXBsaWVyKCkpO1xuICAgICAgICAgICAgdGhpcy5zY29yZSArPSBib251cztcbiAgICAgICAgICAgIGlmICh0aGlzLm92ZXJ0aW1lKSB0aGlzLm92ZXJ0aW1lQm9udXMgKz0gTWF0aC5yb3VuZChib251cyAqIDAuNDUpO1xuICAgICAgICAgICAgdGhpcy5hdWRpbz8ucGxheUNvbXBsZXRlKCk7XG4gICAgICAgICAgICB0aGlzLnNwYXduRmxvYXRpbmdUZXh0KFxuICAgICAgICAgICAgICB0aGlzLnNjYWxlLndpZHRoICogMC41LFxuICAgICAgICAgICAgICB0aGlzLnNjYWxlLmhlaWdodCAqIDAuMzQsXG4gICAgICAgICAgICAgIGAke0FMR09fTUVUQVtsYW5lLmFsZ29dLnNob3J0TmFtZX0gRklOSVNIRUQgIyR7bGFuZS5maW5pc2hPcmRlcn0hYCxcbiAgICAgICAgICAgICAgQUxHT19NRVRBW2xhbmUuYWxnb10uY29sb3JIZXhcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgfSBlbHNlIGlmICghYW55QXVkaW8gJiYgcyA9PT0gY291bnQgLSAxKSB7XG4gICAgICAgICAgICBhbnlBdWRpbyA9IHRydWU7XG4gICAgICAgICAgICBpZiAoZXYudHlwZSA9PT0gJ3N3YXAnKSB0aGlzLmF1ZGlvPy5wbGF5U3dhcChldi52YWx1ZU5vcm0pO1xuICAgICAgICAgICAgZWxzZSB0aGlzLmF1ZGlvPy5wbGF5Q29tcGFyZShldi52YWx1ZU5vcm0pO1xuICAgICAgICAgIH1cbiAgICAgICAgICAvLyBEcmlwIGxpdmUgYmVuY2htYXJrIHNjb3JlXG4gICAgICAgICAgaWYgKHMgJSA0ID09PSAwKSB7XG4gICAgICAgICAgICBjb25zdCBwdHMgPSB0aGlzLm92ZXJ0aW1lID8gMyA6IDE7XG4gICAgICAgICAgICB0aGlzLnNjb3JlICs9IHB0cztcbiAgICAgICAgICAgIGlmICh0aGlzLm92ZXJ0aW1lKSB0aGlzLm92ZXJ0aW1lQm9udXMgKz0gMjtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGlmIChhbGxEb25lKSBicmVhaztcbiAgICB9XG5cbiAgICBjb25zdCBzbmFwcyA9IHRoaXMucmFjZUxhbmVzLm1hcCgobCkgPT4gbC5nZXRTbmFwc2hvdCgpKTtcbiAgICB0aGlzLmJ1cy5lbWl0KCdyYWNlVXBkYXRlZCcsIHNuYXBzKTtcblxuICAgIGlmICh0aGlzLnJhY2VMYW5lcy5sZW5ndGggPiAwICYmIHRoaXMucmFjZUxhbmVzLmV2ZXJ5KChsKSA9PiBsLmRvbmUpKSB7XG4gICAgICB0aGlzLmZpbmlzaFJhY2VSdW4oc25hcHMpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoUmFjZVJ1bihzbmFwczogUmFjZUxhbmVTbmFwc2hvdFtdKTogdm9pZCB7XG4gICAgdGhpcy5yYWNlUnVubmluZyA9IGZhbHNlO1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICBpZiAodGhpcy5zY29yZSA+IHRoaXMuaGlnaFNjb3JlKSB0aGlzLmhpZ2hTY29yZSA9IHRoaXMuc2NvcmU7XG5cbiAgICBjb25zdCBzb3J0ZWRCeU9yZGVyID0gWy4uLnNuYXBzXS5zb3J0KChhLCBiKSA9PiBhLmZpbmlzaE9yZGVyIC0gYi5maW5pc2hPcmRlcik7XG4gICAgY29uc3Qgd2lubmVyID0gc29ydGVkQnlPcmRlclswXTtcbiAgICBjb25zdCBzbG93ZXN0ID0gc29ydGVkQnlPcmRlcltzb3J0ZWRCeU9yZGVyLmxlbmd0aCAtIDFdO1xuICAgIGNvbnN0IHJhdGlvID1cbiAgICAgIHdpbm5lciAmJiBzbG93ZXN0ICYmIHdpbm5lci5jb21wYXJpc29ucyA+IDBcbiAgICAgICAgPyAoc2xvd2VzdC5jb21wYXJpc29ucyAvIHdpbm5lci5jb21wYXJpc29ucykudG9GaXhlZCgxKVxuICAgICAgICA6ICcxLjAnO1xuXG4gICAgY29uc3QgZ3JhZGUgPSB0aGlzLm92ZXJ0aW1lID8gJ1MrJyA6IHRoaXMucmFjZU4gPT09IDEyOCA/ICdTJyA6ICdBJztcbiAgICB0aGlzLm9uU2F2ZVJlY29yZD8uKHRoaXMuc2NvcmUsIGdyYWRlLCB1bmRlZmluZWQsIHRydWUpO1xuXG4gICAgbGV0IGluc2lnaHQgPSAnJztcbiAgICBpZiAoc25hcHMubGVuZ3RoID49IDIgJiYgd2lubmVyLmFsZ28gIT09IHNsb3dlc3QuYWxnbykge1xuICAgICAgaW5zaWdodCA9IGAke0FMR09fTUVUQVt3aW5uZXIuYWxnb10ubmFtZX0gKCR7QUxHT19NRVRBW3dpbm5lci5hbGdvXS5jb21wbGV4aXR5fSkgdXNlZCAke3JhdGlvfVx1MDBENyBmZXdlciBjb21wYXJpc29ucyB0aGFuICR7QUxHT19NRVRBW3Nsb3dlc3QuYWxnb10ubmFtZX0gKCR7QUxHT19NRVRBW3Nsb3dlc3QuYWxnb10uY29tcGxleGl0eX0pIG9uIE49JHt0aGlzLnJhY2VOfSFgO1xuICAgIH0gZWxzZSB7XG4gICAgICBpbnNpZ2h0ID0gYCR7QUxHT19NRVRBW3dpbm5lci5hbGdvXS5uYW1lfSBzb3J0ZWQgJHt0aGlzLnJhY2VOfSBjcmF0ZXMgaW4gJHt3aW5uZXIuY29tcGFyaXNvbnMudG9Mb2NhbGVTdHJpbmcoKX0gY29tcGFyaXNvbnMgYW5kICR7d2lubmVyLnN3YXBzLnRvTG9jYWxlU3RyaW5nKCl9IHN3YXBzLmA7XG4gICAgfVxuXG4gICAgY29uc3Qgc3VtbWFyeTogUmVzdWx0U3VtbWFyeSA9IHtcbiAgICAgIG1vZGU6ICdyYWNlJyxcbiAgICAgIGdyYWRlLFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBvdmVydGltZUJvbnVzOiB0aGlzLm92ZXJ0aW1lQm9udXMsXG4gICAgICBlbGFwc2VkU2VjOiB0aGlzLmVsYXBzZWRTZWMsXG4gICAgICBoZWFkbGluZTogYE49JHt0aGlzLnJhY2VOfSBCRU5DSE1BUksgQ09NUExFVEVgLFxuICAgICAgaW5zaWdodCxcbiAgICAgIG46IHRoaXMucmFjZU4sXG4gICAgICBsYW5lczogc25hcHMsXG4gICAgfTtcbiAgICB0aGlzLmJ1cy5lbWl0KCdyZXN1bHRSZWFkeScsIHN1bW1hcnkpO1xuICAgIHRoaXMuZW1pdFN0YXRlKCk7XG4gIH1cblxuICBwdWJsaWMgZ2V0TXVsdGlwbGllcigpOiBudW1iZXIge1xuICAgIGlmICh0aGlzLnJ1c2hNZXRlciA+PSA5MCkgcmV0dXJuIDMuMDtcbiAgICBpZiAodGhpcy5ydXNoTWV0ZXIgPj0gNzApIHJldHVybiAyLjA7XG4gICAgaWYgKHRoaXMucnVzaE1ldGVyID49IDQwKSByZXR1cm4gMS41O1xuICAgIHJldHVybiAxLjA7XG4gIH1cblxuICBwdWJsaWMgZ2V0U3RhdGVTbmFwc2hvdCgpOiBHYW1lU3RhdGVTbmFwc2hvdCB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBtb2RlOiB0aGlzLm1vZGUsXG4gICAgICBzY29yZTogdGhpcy5zY29yZSxcbiAgICAgIGhpZ2hTY29yZTogdGhpcy5oaWdoU2NvcmUsXG4gICAgICBsaXZlczogMyxcbiAgICAgIHJ1c2hNZXRlcjogTWF0aC5yb3VuZCh0aGlzLnJ1c2hNZXRlciksXG4gICAgICBvdmVydGltZTogdGhpcy5vdmVydGltZSxcbiAgICAgIG11bHRpcGxpZXI6IHRoaXMuZ2V0TXVsdGlwbGllcigpLFxuICAgICAgZWxhcHNlZFNlYzogTnVtYmVyKHRoaXMuZWxhcHNlZFNlYy50b0ZpeGVkKDIpKSxcbiAgICAgIHR1cmJvQ2hhcmdlczogdGhpcy5tYW51YWxFbmdpbmUudHVyYm9DaGFyZ2VzLFxuICAgICAgcmFjZU46IHRoaXMucmFjZU4sXG4gICAgICByYWNlQWxnb3M6IFsuLi50aGlzLnJhY2VBbGdvc10sXG4gICAgICByYWNlUnVubmluZzogdGhpcy5yYWNlUnVubmluZyxcbiAgICAgIHJhY2VQYXVzZWQ6IHRoaXMucmFjZVBhdXNlZCxcbiAgICAgIHJhY2VTcGVlZDogdGhpcy5yYWNlU3BlZWQsXG4gICAgICByYWNlUGF0dGVybjogdGhpcy5yYWNlUGF0dGVybixcbiAgICAgIG1hbnVhbEFsZ286IHRoaXMubWFudWFsQWxnbyxcbiAgICAgIG1hbnVhbE46IHRoaXMubWFudWFsTixcbiAgICAgIHBsYXllcjogeyB4OiBNYXRoLnJvdW5kKHRoaXMuc2NhbGUud2lkdGggKiAwLjUpLCB5OiBNYXRoLnJvdW5kKHRoaXMuc2NhbGUuaGVpZ2h0ICogMC41KSB9LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGVtaXRTdGF0ZSgpOiB2b2lkIHtcbiAgICB0aGlzLmJ1cy5lbWl0KCdzdGF0ZUNoYW5nZWQnLCB0aGlzLmdldFN0YXRlU25hcHNob3QoKSk7XG4gIH1cblxuICAvLyAtLS0tIE1haW4gUGhhc2VyIFVwZGF0ZSAmIFJlbmRlcmluZyAtLS0tXG4gIHB1YmxpYyB1cGRhdGUoX3RpbWU6IG51bWJlciwgZGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuc3RlcFNpbXVsYXRpb24oZGVsdGEgLyAxMDAwKTtcbiAgICB0aGlzLnJlbmRlckFyZW5hKCk7XG4gIH1cblxuICBwcml2YXRlIGdldEh1ZEluc2V0cygpOiB7IHRvcDogbnVtYmVyOyBib3R0b206IG51bWJlciB9IHtcbiAgICBjb25zdCB0b3BFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0b3AtaHVkJyk7XG4gICAgY29uc3QgZG9ja0VsID1cbiAgICAgIHRoaXMubW9kZSA9PT0gJ21hbnVhbCdcbiAgICAgICAgPyBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbWFudWFsLWRvY2snKVxuICAgICAgICA6IHRoaXMubW9kZSA9PT0gJ3JhY2UnXG4gICAgICAgID8gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JhY2UtZG9jaycpXG4gICAgICAgIDogbnVsbDtcbiAgICBjb25zdCB0b3BIID0gdG9wRWwgJiYgIXRvcEVsLmNsYXNzTGlzdC5jb250YWlucygnaGlkZGVuJykgPyB0b3BFbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS5ib3R0b20gKyA4IDogNjA7XG4gICAgY29uc3QgYm90dG9tSCA9XG4gICAgICBkb2NrRWwgJiYgIWRvY2tFbC5jbGFzc0xpc3QuY29udGFpbnMoJ2hpZGRlbicpXG4gICAgICAgID8gTWF0aC5tYXgoMTEwLCB0aGlzLnNjYWxlLmhlaWdodCAtIGRvY2tFbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3AgKyAxMClcbiAgICAgICAgOiAxNjA7XG4gICAgcmV0dXJuIHsgdG9wOiBNYXRoLnJvdW5kKHRvcEgpLCBib3R0b206IE1hdGgucm91bmQoYm90dG9tSCkgfTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyQXJlbmEoKTogdm9pZCB7XG4gICAgY29uc3QgdyA9IHRoaXMuc2NhbGUud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuc2NhbGUuaGVpZ2h0O1xuXG4gICAgdGhpcy5nQ29udmV5b3IuY2xlYXIoKTtcbiAgICB0aGlzLmdCYXJzLmNsZWFyKCk7XG4gICAgdGhpcy5nT3ZlcmxheS5jbGVhcigpO1xuICAgIHRoaXMuZ0JvcmRlci5jbGVhcigpO1xuICAgIHRoaXMuZ1BhcnRpY2xlcy5jbGVhcigpO1xuICAgIHRoaXMuY2xpY2tSZWdpb25zID0gW107XG5cbiAgICAvLyBIaWRlIHBvb2xlZCBzcHJpdGVzIGluaXRpYWxseVxuICAgIGZvciAoY29uc3Qgc3Agb2YgdGhpcy5jcmF0ZVBvb2wpIHNwLnNldFZpc2libGUoZmFsc2UpO1xuICAgIGZvciAoY29uc3QgdHh0IG9mIHRoaXMubGFiZWxQb29sKSB0eHQuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgZm9yIChjb25zdCBnIG9mIHRoaXMuZ2F0ZVNwcml0ZXMpIGcuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgZm9yIChjb25zdCBoZHIgb2YgdGhpcy5sYW5lSGVhZGVyVGV4dHMpIGhkci5zZXRWaXNpYmxlKGZhbHNlKTtcblxuICAgIC8vIFN1YnRsZSBkYXJrIHZpZ25ldHRlIG92ZXJsYXkgb24gZmxvb3Igc28gbmVvbiBjb2xvcnMgcG9wXG4gICAgdGhpcy5nQ29udmV5b3IuZmlsbFN0eWxlKDB4MDUwYjE2LCAwLjUyKTtcbiAgICB0aGlzLmdDb252ZXlvci5maWxsUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIGlmICh0aGlzLm1vZGUgPT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMucmVuZGVyUGFyYWxsZWxMYW5lcyhcbiAgICAgICAgdGhpcy5kZW1vTGFuZXMubWFwKChsKSA9PiBsLmdldFNuYXBzaG90KCkpLFxuICAgICAgICAyNCxcbiAgICAgICAgeyB0b3A6IDQ0LCBib3R0b206IDQ0LCBsZWZ0OiAzMiwgcmlnaHQ6IDMyIH0sXG4gICAgICAgIHRydWVcbiAgICAgICk7XG4gICAgfSBlbHNlIGlmICh0aGlzLm1vZGUgPT09ICdtYW51YWwnKSB7XG4gICAgICB0aGlzLnJlbmRlck1hbnVhbEFyZW5hKHcsIGgpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5tb2RlID09PSAncmFjZScpIHtcbiAgICAgIGNvbnN0IGluc2V0cyA9IHRoaXMuZ2V0SHVkSW5zZXRzKCk7XG4gICAgICB0aGlzLnJlbmRlclBhcmFsbGVsTGFuZXMoXG4gICAgICAgIHRoaXMucmFjZUxhbmVzLm1hcCgobCkgPT4gbC5nZXRTbmFwc2hvdCgpKSxcbiAgICAgICAgdGhpcy5yYWNlTixcbiAgICAgICAgeyB0b3A6IGluc2V0cy50b3AsIGJvdHRvbTogaW5zZXRzLmJvdHRvbSwgbGVmdDogMTgsIHJpZ2h0OiAxOCB9LFxuICAgICAgICBmYWxzZVxuICAgICAgKTtcbiAgICB9XG5cbiAgICB0aGlzLnJlbmRlclBhcnRpY2xlcygpO1xuICAgIHRoaXMucmVuZGVyTmVvbkJvcmRlclB1bHNlKHcsIGgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJNYW51YWxBcmVuYSh3OiBudW1iZXIsIGg6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNuYXAgPSB0aGlzLm1hbnVhbEVuZ2luZS5nZXRTbmFwc2hvdCgpO1xuICAgIGNvbnN0IGluc2V0cyA9IHRoaXMuZ2V0SHVkSW5zZXRzKCk7XG4gICAgY29uc3QgdG9wU2FmZSA9IGluc2V0cy50b3A7XG4gICAgY29uc3QgYm90dG9tU2FmZSA9IGluc2V0cy5ib3R0b207XG4gICAgY29uc3QgYXJlbmFIID0gTWF0aC5tYXgoMTYwLCBoIC0gdG9wU2FmZSAtIGJvdHRvbVNhZmUpO1xuICAgIGNvbnN0IHBhZFggPSBNYXRoLm1heCgyNCwgTWF0aC5taW4oNzIsIHcgKiAwLjA2KSk7XG4gICAgY29uc3QgbGFuZVcgPSB3IC0gcGFkWCAqIDI7XG4gICAgY29uc3QgbiA9IHNuYXAubjtcblxuICAgIC8vIENvbnZleW9yIGRlY2sgYmFja2Ryb3BcbiAgICBjb25zdCBkZWNrWSA9IHRvcFNhZmUgKyBhcmVuYUggKiAwLjA2O1xuICAgIGNvbnN0IGRlY2tIID0gYXJlbmFIICogMC44ODtcbiAgICB0aGlzLmdDb252ZXlvci5maWxsU3R5bGUoMHgwOTEzMjQsIDAuODgpO1xuICAgIHRoaXMuZ0NvbnZleW9yLmZpbGxSb3VuZGVkUmVjdChwYWRYIC0gMTQsIGRlY2tZLCBsYW5lVyArIDI4LCBkZWNrSCwgMTIpO1xuICAgIHRoaXMuZ0NvbnZleW9yLmxpbmVTdHlsZSgyLCAweDFlM2E1ZiwgMC45NSk7XG4gICAgdGhpcy5nQ29udmV5b3Iuc3Ryb2tlUm91bmRlZFJlY3QocGFkWCAtIDE0LCBkZWNrWSwgbGFuZVcgKyAyOCwgZGVja0gsIDEyKTtcblxuICAgIC8vIEFuaW1hdGVkIGNvbnZleW9yIGNoZXZyb24gdHJhY2tzIG5lYXIgYm90dG9tIG9mIGRlY2tcbiAgICBjb25zdCBiZWx0WSA9IGRlY2tZICsgZGVja0ggLSAzNjtcbiAgICB0aGlzLmdDb252ZXlvci5maWxsU3R5bGUoMHgwZDFiMzEsIDAuOTUpO1xuICAgIHRoaXMuZ0NvbnZleW9yLmZpbGxSZWN0KHBhZFggLSA4LCBiZWx0WSwgbGFuZVcgKyAxNiwgMjYpO1xuICAgIHRoaXMuZ0NvbnZleW9yLmxpbmVTdHlsZSgyLCAweDE2NGU2MywgMC41NSk7XG4gICAgZm9yIChsZXQgY3ggPSBwYWRYIC0gOCArICh0aGlzLmNvbnZleW9yU2Nyb2xsICUgMzIpOyBjeCA8IHBhZFggKyBsYW5lVzsgY3ggKz0gMzIpIHtcbiAgICAgIHRoaXMuZ0NvbnZleW9yLmJlZ2luUGF0aCgpO1xuICAgICAgdGhpcy5nQ29udmV5b3IubW92ZVRvKGN4LCBiZWx0WSArIDUpO1xuICAgICAgdGhpcy5nQ29udmV5b3IubGluZVRvKGN4ICsgOCwgYmVsdFkgKyAxMyk7XG4gICAgICB0aGlzLmdDb252ZXlvci5saW5lVG8oY3gsIGJlbHRZICsgMjEpO1xuICAgICAgdGhpcy5nQ29udmV5b3Iuc3Ryb2tlUGF0aCgpO1xuICAgIH1cblxuICAgIGNvbnN0IHNsb3RXID0gbGFuZVcgLyBuO1xuICAgIGNvbnN0IGNyYXRlU2l6ZSA9IE1hdGgubWF4KDI2LCBNYXRoLm1pbig2NCwgc2xvdFcgKiAwLjc2KSk7XG4gICAgY29uc3QgbWF4QmFySCA9IE1hdGgubWF4KDU0LCBkZWNrSCAtIGNyYXRlU2l6ZSAtIDc2KTtcbiAgICBjb25zdCBiYXNlbGluZVkgPSBiZWx0WSAtIDY7XG5cbiAgICAvLyBIaWdobGlnaHQgYWN0aXZlIHN1YmFycmF5IHJhbmdlIHpvbmVcbiAgICBpZiAoc25hcC5waGFzZSAhPT0gJ2NvbXBsZXRlJykge1xuICAgICAgY29uc3QgcnggPSBwYWRYICsgc25hcC5yYW5nZVN0YXJ0ICogc2xvdFc7XG4gICAgICBjb25zdCBydyA9IChzbmFwLnJhbmdlRW5kIC0gc25hcC5yYW5nZVN0YXJ0ICsgMSkgKiBzbG90VztcbiAgICAgIHRoaXMuZ0NvbnZleW9yLmZpbGxTdHlsZSgweDAwZTVmZiwgMC4wNyk7XG4gICAgICB0aGlzLmdDb252ZXlvci5maWxsUm91bmRlZFJlY3QocnggLSAyLCBkZWNrWSArIDEwLCBydyArIDQsIGRlY2tIIC0gNDgsIDgpO1xuICAgICAgdGhpcy5nQ29udmV5b3IubGluZVN0eWxlKDEuNSwgMHgwMGU1ZmYsIDAuNDUpO1xuICAgICAgdGhpcy5nQ29udmV5b3Iuc3Ryb2tlUm91bmRlZFJlY3QocnggLSAyLCBkZWNrWSArIDEwLCBydyArIDQsIGRlY2tIIC0gNDgsIDgpO1xuICAgIH1cblxuICAgIGxldCBzcHJpdGVJZHggPSAwO1xuICAgIGxldCBsYWJlbElkeCA9IDA7XG5cbiAgICAvLyBEcmF3IGVhY2ggY3JhdGUgKyBuZW9uIGhlaWdodCBiYXJcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykge1xuICAgICAgY29uc3QgdmFsID0gc25hcC52YWx1ZXNbaV07XG4gICAgICBjb25zdCBjeCA9IHBhZFggKyAoaSArIDAuNSkgKiBzbG90VztcbiAgICAgIGNvbnN0IGlzU29ydGVkID0gc25hcC5zb3J0ZWRJbmRpY2VzLmluY2x1ZGVzKGkpO1xuICAgICAgY29uc3QgaXNBY3RpdmUgPSBzbmFwLmFjdGl2ZUluZGljZXMuaW5jbHVkZXMoaSk7XG4gICAgICBjb25zdCBpc1Bpdm90ID0gc25hcC5waXZvdEluZGV4ID09PSBpO1xuICAgICAgY29uc3QgaXNIZWxkID0gc25hcC5waGFzZSA9PT0gJ2luc2VydGlvbl9wbGFjZScgJiYgaSA9PT0gc25hcC5oZWxkSW5kZXg7XG5cbiAgICAgIGNvbnN0IG5vcm0gPSB2YWwgLyBuO1xuICAgICAgY29uc3QgYmFySCA9IE1hdGgubWF4KDE2LCBub3JtICogbWF4QmFySCk7XG4gICAgICBjb25zdCBiYXJXID0gTWF0aC5tYXgoMTYsIGNyYXRlU2l6ZSAqIDAuNjgpO1xuICAgICAgY29uc3QgbmVvbkNvbG9yID0gaXNQaXZvdFxuICAgICAgICA/IDB4ZmZkMTY2XG4gICAgICAgIDogaXNTb3J0ZWQgJiYgc25hcC5waGFzZSA9PT0gJ2NvbXBsZXRlJ1xuICAgICAgICA/IDB4MjJjNTVlXG4gICAgICAgIDogdmFsdWVUb05lb25Db2xvcih2YWwsIG4pO1xuXG4gICAgICAvLyBCYXIgY29sdW1uIGJlaGluZCBjcmF0ZVxuICAgICAgY29uc3QgYmFyVG9wID0gYmFzZWxpbmVZIC0gYmFySDtcbiAgICAgIHRoaXMuZ0JhcnMuZmlsbFN0eWxlKG5lb25Db2xvciwgaXNIZWxkID8gMC4yNSA6IDAuNzIpO1xuICAgICAgdGhpcy5nQmFycy5maWxsUm91bmRlZFJlY3QoY3ggLSBiYXJXIC8gMiwgYmFyVG9wLCBiYXJXLCBiYXJILCB7IHRsOiA0LCB0cjogNCwgYmw6IDAsIGJyOiAwIH0pO1xuICAgICAgdGhpcy5nQmFycy5saW5lU3R5bGUoaXNBY3RpdmUgfHwgaXNQaXZvdCA/IDIuNSA6IDEsIGlzQWN0aXZlID8gMHhmZmZmZmYgOiBuZW9uQ29sb3IsIDAuOTUpO1xuICAgICAgdGhpcy5nQmFycy5zdHJva2VSb3VuZGVkUmVjdChjeCAtIGJhclcgLyAyLCBiYXJUb3AsIGJhclcsIGJhckgsIHsgdGw6IDQsIHRyOiA0LCBibDogMCwgYnI6IDAgfSk7XG5cbiAgICAgIC8vIFBvc2l0aW9uIGNyYXRlIGF0IHRvcCBvZiBiYXIgKG9yIGxpZnRlZCB0byBzdGFnaW5nIHJhaWwgaWYgaGVsZCBpbiBpbnNlcnRpb24gc29ydClcbiAgICAgIGNvbnN0IGNyYXRlWSA9IGlzSGVsZCA/IGRlY2tZICsgY3JhdGVTaXplICogMC42NSArIDYgOiBiYXJUb3AgLSBjcmF0ZVNpemUgKiAwLjQ0O1xuICAgICAgaWYgKHNwcml0ZUlkeCA8IHRoaXMuY3JhdGVQb29sLmxlbmd0aCkge1xuICAgICAgICBjb25zdCBzcCA9IHRoaXMuY3JhdGVQb29sW3Nwcml0ZUlkeCsrXTtcbiAgICAgICAgc3Auc2V0UG9zaXRpb24oY3gsIGNyYXRlWSlcbiAgICAgICAgICAuc2V0RGlzcGxheVNpemUoY3JhdGVTaXplLCBjcmF0ZVNpemUpXG4gICAgICAgICAgLnNldFRpbnQobmVvbkNvbG9yKVxuICAgICAgICAgIC5zZXRBbHBoYShpc0hlbGQgPyAxIDogMC45OClcbiAgICAgICAgICAuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICAgIH1cblxuICAgICAgaWYgKGxhYmVsSWR4IDwgdGhpcy5sYWJlbFBvb2wubGVuZ3RoKSB7XG4gICAgICAgIGNvbnN0IHR4dCA9IHRoaXMubGFiZWxQb29sW2xhYmVsSWR4KytdO1xuICAgICAgICB0eHRcbiAgICAgICAgICAuc2V0UG9zaXRpb24oY3gsIGNyYXRlWSlcbiAgICAgICAgICAuc2V0VGV4dChTdHJpbmcodmFsKSlcbiAgICAgICAgICAuc2V0Rm9udFNpemUoTWF0aC5tYXgoMTIsIE1hdGgucm91bmQoY3JhdGVTaXplICogMC4zNCkpKVxuICAgICAgICAgIC5zZXRWaXNpYmxlKHRydWUpO1xuICAgICAgfVxuXG4gICAgICAvLyBTb3J0ZWQgZW1lcmFsZCB1bmRlcmxpbmUgaW5kaWNhdG9yXG4gICAgICBpZiAoaXNTb3J0ZWQpIHtcbiAgICAgICAgdGhpcy5nT3ZlcmxheS5maWxsU3R5bGUoMHgyMmM1NWUsIDAuOSk7XG4gICAgICAgIHRoaXMuZ092ZXJsYXkuZmlsbFJlY3QoY3ggLSBiYXJXIC8gMiwgYmFzZWxpbmVZICsgMiwgYmFyVywgNCk7XG4gICAgICB9XG5cbiAgICAgIC8vIEludGVyYWN0aXZlIGNsaWNrIHJlZ2lvbnMgcGVyIHBoYXNlXG4gICAgICBpZiAoc25hcC5waGFzZSA9PT0gJ2J1YmJsZV9jb21wYXJlJyAmJiBpc0FjdGl2ZSkge1xuICAgICAgICB0aGlzLmNsaWNrUmVnaW9ucy5wdXNoKHtcbiAgICAgICAgICB4OiBjeCAtIHNsb3RXICogMC41LFxuICAgICAgICAgIHk6IGRlY2tZLFxuICAgICAgICAgIHc6IHNsb3RXLFxuICAgICAgICAgIGg6IGRlY2tILFxuICAgICAgICAgIGFjdGlvbjogKCkgPT4gdGhpcy5wZXJmb3JtTWFudWFsUHJpbWFyeSgpLFxuICAgICAgICB9KTtcbiAgICAgIH0gZWxzZSBpZiAoc25hcC5waGFzZSA9PT0gJ3F1aWNrX3Bpdm90JyAmJiBpID49IHNuYXAucmFuZ2VTdGFydCAmJiBpIDw9IHNuYXAucmFuZ2VFbmQpIHtcbiAgICAgICAgLy8gUHVsc2luZyByaW5nIGFyb3VuZCBzZWxlY3RhYmxlIHBpdm90IGNhbmRpZGF0ZXNcbiAgICAgICAgY29uc3QgcHVsc2UgPSAwLjUgKyAwLjUgKiBNYXRoLnNpbih0aGlzLmJvcmRlclB1bHNlUGhhc2UgKiAxLjQpO1xuICAgICAgICB0aGlzLmdPdmVybGF5LmxpbmVTdHlsZSgyLCAweGE4NTVmNywgMC40NSArIHB1bHNlICogMC41KTtcbiAgICAgICAgdGhpcy5nT3ZlcmxheS5zdHJva2VSb3VuZGVkUmVjdChcbiAgICAgICAgICBjeCAtIGNyYXRlU2l6ZSAqIDAuNTYsXG4gICAgICAgICAgY3JhdGVZIC0gY3JhdGVTaXplICogMC41NixcbiAgICAgICAgICBjcmF0ZVNpemUgKiAxLjEyLFxuICAgICAgICAgIGNyYXRlU2l6ZSAqIDEuMTIsXG4gICAgICAgICAgNlxuICAgICAgICApO1xuICAgICAgICBjb25zdCBpZHhDb3B5ID0gaTtcbiAgICAgICAgdGhpcy5jbGlja1JlZ2lvbnMucHVzaCh7XG4gICAgICAgICAgeDogY3ggLSBzbG90VyAqIDAuNSxcbiAgICAgICAgICB5OiBkZWNrWSxcbiAgICAgICAgICB3OiBzbG90VyxcbiAgICAgICAgICBoOiBkZWNrSCxcbiAgICAgICAgICBhY3Rpb246ICgpID0+IHRoaXMuYXBwbHlNYW51YWxSZXN1bHQodGhpcy5tYW51YWxFbmdpbmUuaGFuZGxlUXVpY2tQaXZvdChpZHhDb3B5KSksXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIC0tLS0gUGhhc2Utc3BlY2lmaWMgaW50ZXJhY3RpdmUgZ2F0ZXMgJiBzdGFnaW5nIFVJIGluc2lkZSB0aGUgYXJlbmEgLS0tLVxuICAgIGNvbnN0IGdhdGUgPSB0aGlzLmdhdGVTcHJpdGVzWzBdO1xuXG4gICAgaWYgKHNuYXAucGhhc2UgPT09ICdidWJibGVfY29tcGFyZScgJiYgc25hcC5hY3RpdmVJbmRpY2VzLmxlbmd0aCA9PT0gMikge1xuICAgICAgY29uc3QgZ3ggPSBwYWRYICsgKHNuYXAuYWN0aXZlSW5kaWNlc1swXSArIDEpICogc2xvdFc7XG4gICAgICBnYXRlLnNldFBvc2l0aW9uKGd4LCBkZWNrWSArIDI0KS5zZXREaXNwbGF5U2l6ZShzbG90VyAqIDEuODUsIDM2KS5zZXRSb3RhdGlvbigwKS5zZXRWaXNpYmxlKHRydWUpO1xuICAgICAgdGhpcy5nT3ZlcmxheS5saW5lU3R5bGUoMi41LCAweDAwZTVmZiwgMC45KTtcbiAgICAgIHRoaXMuZ092ZXJsYXkuc3Ryb2tlUm91bmRlZFJlY3QoXG4gICAgICAgIHBhZFggKyBzbmFwLmFjdGl2ZUluZGljZXNbMF0gKiBzbG90VyArIDIsXG4gICAgICAgIGRlY2tZICsgMTIsXG4gICAgICAgIHNsb3RXICogMiAtIDQsXG4gICAgICAgIGRlY2tIIC0gNTIsXG4gICAgICAgIDhcbiAgICAgICk7XG4gICAgfSBlbHNlIGlmIChzbmFwLnBoYXNlID09PSAnaW5zZXJ0aW9uX3BsYWNlJykge1xuICAgICAgLy8gUmVuZGVyIGNsaWNrYWJsZSBnbG93aW5nIGluc2VydGlvbiBzbG90cyAwLi5oZWxkSW5kZXhcbiAgICAgIGNvbnN0IHB1bHNlID0gMC41ICsgMC41ICogTWF0aC5zaW4odGhpcy5ib3JkZXJQdWxzZVBoYXNlICogMS44KTtcbiAgICAgIGZvciAoY29uc3Qgc2xvdCBvZiBzbmFwLnZhbGlkSW5zZXJ0U2xvdHMpIHtcbiAgICAgICAgY29uc3Qgc3ggPSBwYWRYICsgc2xvdCAqIHNsb3RXO1xuICAgICAgICB0aGlzLmdPdmVybGF5LmxpbmVTdHlsZSgzLCAweGZmYWEyYiwgMC41NSArIHB1bHNlICogMC40NSk7XG4gICAgICAgIHRoaXMuZ092ZXJsYXkuYmVnaW5QYXRoKCk7XG4gICAgICAgIHRoaXMuZ092ZXJsYXkubW92ZVRvKHN4LCBkZWNrWSArIDQ2KTtcbiAgICAgICAgdGhpcy5nT3ZlcmxheS5saW5lVG8oc3gsIGJhc2VsaW5lWSk7XG4gICAgICAgIHRoaXMuZ092ZXJsYXkuc3Ryb2tlUGF0aCgpO1xuXG4gICAgICAgIHRoaXMuZ092ZXJsYXkuZmlsbFN0eWxlKDB4ZmZhYTJiLCAwLjg1KTtcbiAgICAgICAgdGhpcy5nT3ZlcmxheS5maWxsVHJpYW5nbGUoc3gsIGRlY2tZICsgNTIsIHN4IC0gOCwgZGVja1kgKyAzOCwgc3ggKyA4LCBkZWNrWSArIDM4KTtcblxuICAgICAgICBjb25zdCBzbG90Q29weSA9IHNsb3Q7XG4gICAgICAgIHRoaXMuY2xpY2tSZWdpb25zLnB1c2goe1xuICAgICAgICAgIHg6IHN4IC0gTWF0aC5tYXgoMTgsIHNsb3RXICogMC40MiksXG4gICAgICAgICAgeTogZGVja1kgKyAyNCxcbiAgICAgICAgICB3OiBNYXRoLm1heCgzNiwgc2xvdFcgKiAwLjg0KSxcbiAgICAgICAgICBoOiBkZWNrSCAtIDQ0LFxuICAgICAgICAgIGFjdGlvbjogKCkgPT4gdGhpcy5hcHBseU1hbnVhbFJlc3VsdCh0aGlzLm1hbnVhbEVuZ2luZS5oYW5kbGVJbnNlcnRpb25TbG90KHNsb3RDb3B5KSksXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAoc25hcC5waGFzZSA9PT0gJ21lcmdlX3NwbGl0JyAmJiBzbmFwLm1pZEluZGV4ID49IDApIHtcbiAgICAgIGNvbnN0IHNwbGl0WCA9IHBhZFggKyAoc25hcC5taWRJbmRleCArIDEpICogc2xvdFc7XG4gICAgICBjb25zdCBwdWxzZSA9IDAuNSArIDAuNSAqIE1hdGguc2luKHRoaXMuYm9yZGVyUHVsc2VQaGFzZSAqIDIpO1xuICAgICAgdGhpcy5nT3ZlcmxheS5saW5lU3R5bGUoNCwgMHgwMGU1ZmYsIDAuNjUgKyBwdWxzZSAqIDAuMzUpO1xuICAgICAgdGhpcy5nT3ZlcmxheS5iZWdpblBhdGgoKTtcbiAgICAgIHRoaXMuZ092ZXJsYXkubW92ZVRvKHNwbGl0WCwgZGVja1kgKyA4KTtcbiAgICAgIHRoaXMuZ092ZXJsYXkubGluZVRvKHNwbGl0WCwgYmFzZWxpbmVZICsgOCk7XG4gICAgICB0aGlzLmdPdmVybGF5LnN0cm9rZVBhdGgoKTtcblxuICAgICAgZ2F0ZVxuICAgICAgICAuc2V0UG9zaXRpb24oc3BsaXRYLCBkZWNrWSArIGRlY2tIICogMC40NSlcbiAgICAgICAgLnNldERpc3BsYXlTaXplKDEwOCwgNTQpXG4gICAgICAgIC5zZXRSb3RhdGlvbihNYXRoLlBJIC8gMilcbiAgICAgICAgLnNldFZpc2libGUodHJ1ZSk7XG5cbiAgICAgIHRoaXMuY2xpY2tSZWdpb25zLnB1c2goe1xuICAgICAgICB4OiBzcGxpdFggLSA0NCxcbiAgICAgICAgeTogZGVja1ksXG4gICAgICAgIHc6IDg4LFxuICAgICAgICBoOiBkZWNrSCxcbiAgICAgICAgYWN0aW9uOiAoKSA9PiB0aGlzLnBlcmZvcm1NYW51YWxQcmltYXJ5KCksXG4gICAgICB9KTtcbiAgICB9IGVsc2UgaWYgKHNuYXAucGhhc2UgPT09ICdtZXJnZV9waWNrJykge1xuICAgICAgLy8gRHJhdyBMZWZ0ICYgUmlnaHQgY2xpY2thYmxlIGZyb250LWNyYXRlIHN0YWdpbmcgY2FyZHMgaW5zaWRlIHRoZSB1cHBlciBkZWNrXG4gICAgICBjb25zdCBjYXJkVyA9IE1hdGgubWluKDE4MCwgbGFuZVcgKiAwLjM0KTtcbiAgICAgIGNvbnN0IGNhcmRIID0gNjY7XG4gICAgICBjb25zdCBjeSA9IGRlY2tZICsgNDY7XG4gICAgICBjb25zdCBsZWZ0WCA9IHcgKiAwLjUgLSBjYXJkVyAtIDIyO1xuICAgICAgY29uc3QgcmlnaHRYID0gdyAqIDAuNSArIDIyO1xuXG4gICAgICBjb25zdCBsVmFsID0gc25hcC5tZXJnZUxlZnRBcnJbc25hcC5tZXJnZUxlZnRQdHJdO1xuICAgICAgY29uc3QgclZhbCA9IHNuYXAubWVyZ2VSaWdodEFycltzbmFwLm1lcmdlUmlnaHRQdHJdO1xuXG4gICAgICAvLyBMZWZ0IHN0YWdpbmcgYm94XG4gICAgICB0aGlzLmdPdmVybGF5LmZpbGxTdHlsZSgweDBjMjEzYSwgMC45NCk7XG4gICAgICB0aGlzLmdPdmVybGF5LmZpbGxSb3VuZGVkUmVjdChsZWZ0WCwgY3kgLSBjYXJkSCAvIDIsIGNhcmRXLCBjYXJkSCwgMTApO1xuICAgICAgdGhpcy5nT3ZlcmxheS5saW5lU3R5bGUoMi41LCAweDAwZTVmZiwgMC45NSk7XG4gICAgICB0aGlzLmdPdmVybGF5LnN0cm9rZVJvdW5kZWRSZWN0KGxlZnRYLCBjeSAtIGNhcmRIIC8gMiwgY2FyZFcsIGNhcmRILCAxMCk7XG4gICAgICBpZiAobGFiZWxJZHggPCB0aGlzLmxhYmVsUG9vbC5sZW5ndGgpIHtcbiAgICAgICAgdGhpcy5sYWJlbFBvb2xbbGFiZWxJZHgrK11cbiAgICAgICAgICAuc2V0UG9zaXRpb24obGVmdFggKyBjYXJkVyAvIDIsIGN5KVxuICAgICAgICAgIC5zZXRUZXh0KGBMRUZUIEZST05UOiBbJHtsVmFsfV1gKVxuICAgICAgICAgIC5zZXRGb250U2l6ZSgxNSlcbiAgICAgICAgICAuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICAgIH1cbiAgICAgIHRoaXMuY2xpY2tSZWdpb25zLnB1c2goe1xuICAgICAgICB4OiBsZWZ0WCxcbiAgICAgICAgeTogY3kgLSBjYXJkSCAvIDIsXG4gICAgICAgIHc6IGNhcmRXLFxuICAgICAgICBoOiBjYXJkSCxcbiAgICAgICAgYWN0aW9uOiAoKSA9PiB0aGlzLnBlcmZvcm1NYW51YWxQcmltYXJ5KCksXG4gICAgICB9KTtcblxuICAgICAgLy8gUmlnaHQgc3RhZ2luZyBib3hcbiAgICAgIHRoaXMuZ092ZXJsYXkuZmlsbFN0eWxlKDB4MGMyMTNhLCAwLjk0KTtcbiAgICAgIHRoaXMuZ092ZXJsYXkuZmlsbFJvdW5kZWRSZWN0KHJpZ2h0WCwgY3kgLSBjYXJkSCAvIDIsIGNhcmRXLCBjYXJkSCwgMTApO1xuICAgICAgdGhpcy5nT3ZlcmxheS5saW5lU3R5bGUoMi41LCAweGE4NTVmNywgMC45NSk7XG4gICAgICB0aGlzLmdPdmVybGF5LnN0cm9rZVJvdW5kZWRSZWN0KHJpZ2h0WCwgY3kgLSBjYXJkSCAvIDIsIGNhcmRXLCBjYXJkSCwgMTApO1xuICAgICAgaWYgKGxhYmVsSWR4IDwgdGhpcy5sYWJlbFBvb2wubGVuZ3RoKSB7XG4gICAgICAgIHRoaXMubGFiZWxQb29sW2xhYmVsSWR4KytdXG4gICAgICAgICAgLnNldFBvc2l0aW9uKHJpZ2h0WCArIGNhcmRXIC8gMiwgY3kpXG4gICAgICAgICAgLnNldFRleHQoYFJJR0hUIEZST05UOiBbJHtyVmFsfV1gKVxuICAgICAgICAgIC5zZXRGb250U2l6ZSgxNSlcbiAgICAgICAgICAuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICAgIH1cbiAgICAgIHRoaXMuY2xpY2tSZWdpb25zLnB1c2goe1xuICAgICAgICB4OiByaWdodFgsXG4gICAgICAgIHk6IGN5IC0gY2FyZEggLyAyLFxuICAgICAgICB3OiBjYXJkVyxcbiAgICAgICAgaDogY2FyZEgsXG4gICAgICAgIGFjdGlvbjogKCkgPT4gdGhpcy5wZXJmb3JtTWFudWFsU2Vjb25kYXJ5KCksXG4gICAgICB9KTtcbiAgICB9IGVsc2UgaWYgKHNuYXAucGhhc2UgPT09ICdxdWlja19wYXJ0aXRpb24nICYmIHNuYXAucGl2b3RWYWx1ZSAhPT0gbnVsbCkge1xuICAgICAgLy8gRHJhdyBMZWZ0ICg8IFBpdm90KSBhbmQgUmlnaHQgKD49IFBpdm90KSBjbGlja2FibGUgY2h1dGVzXG4gICAgICBjb25zdCBjYXJkVyA9IE1hdGgubWluKDE4NSwgbGFuZVcgKiAwLjM0KTtcbiAgICAgIGNvbnN0IGNhcmRIID0gNjA7XG4gICAgICBjb25zdCBjeSA9IGRlY2tZICsgNDI7XG4gICAgICBjb25zdCBsZWZ0WCA9IHcgKiAwLjUgLSBjYXJkVyAtIDI0O1xuICAgICAgY29uc3QgcmlnaHRYID0gdyAqIDAuNSArIDI0O1xuXG4gICAgICB0aGlzLmdPdmVybGF5LmZpbGxTdHlsZSgweDBiMjIzOCwgMC45NCk7XG4gICAgICB0aGlzLmdPdmVybGF5LmZpbGxSb3VuZGVkUmVjdChsZWZ0WCwgY3kgLSBjYXJkSCAvIDIsIGNhcmRXLCBjYXJkSCwgMTApO1xuICAgICAgdGhpcy5nT3ZlcmxheS5saW5lU3R5bGUoMi41LCAweDAwZTVmZiwgMC45NSk7XG4gICAgICB0aGlzLmdPdmVybGF5LnN0cm9rZVJvdW5kZWRSZWN0KGxlZnRYLCBjeSAtIGNhcmRIIC8gMiwgY2FyZFcsIGNhcmRILCAxMCk7XG4gICAgICBpZiAobGFiZWxJZHggPCB0aGlzLmxhYmVsUG9vbC5sZW5ndGgpIHtcbiAgICAgICAgdGhpcy5sYWJlbFBvb2xbbGFiZWxJZHgrK11cbiAgICAgICAgICAuc2V0UG9zaXRpb24obGVmdFggKyBjYXJkVyAvIDIsIGN5KVxuICAgICAgICAgIC5zZXRUZXh0KGBcdTIxOTAgTEVGVCAoPCAke3NuYXAucGl2b3RWYWx1ZX0pYClcbiAgICAgICAgICAuc2V0Rm9udFNpemUoMTQpXG4gICAgICAgICAgLnNldFZpc2libGUodHJ1ZSk7XG4gICAgICB9XG4gICAgICB0aGlzLmNsaWNrUmVnaW9ucy5wdXNoKHtcbiAgICAgICAgeDogbGVmdFgsXG4gICAgICAgIHk6IGN5IC0gY2FyZEggLyAyLFxuICAgICAgICB3OiBjYXJkVyxcbiAgICAgICAgaDogY2FyZEgsXG4gICAgICAgIGFjdGlvbjogKCkgPT4gdGhpcy5wZXJmb3JtTWFudWFsUHJpbWFyeSgpLFxuICAgICAgfSk7XG5cbiAgICAgIHRoaXMuZ092ZXJsYXkuZmlsbFN0eWxlKDB4MWYxMjM2LCAwLjk0KTtcbiAgICAgIHRoaXMuZ092ZXJsYXkuZmlsbFJvdW5kZWRSZWN0KHJpZ2h0WCwgY3kgLSBjYXJkSCAvIDIsIGNhcmRXLCBjYXJkSCwgMTApO1xuICAgICAgdGhpcy5nT3ZlcmxheS5saW5lU3R5bGUoMi41LCAweGZmNGQ4ZCwgMC45NSk7XG4gICAgICB0aGlzLmdPdmVybGF5LnN0cm9rZVJvdW5kZWRSZWN0KHJpZ2h0WCwgY3kgLSBjYXJkSCAvIDIsIGNhcmRXLCBjYXJkSCwgMTApO1xuICAgICAgaWYgKGxhYmVsSWR4IDwgdGhpcy5sYWJlbFBvb2wubGVuZ3RoKSB7XG4gICAgICAgIHRoaXMubGFiZWxQb29sW2xhYmVsSWR4KytdXG4gICAgICAgICAgLnNldFBvc2l0aW9uKHJpZ2h0WCArIGNhcmRXIC8gMiwgY3kpXG4gICAgICAgICAgLnNldFRleHQoYFJJR0hUIChcdTIyNjUgJHtzbmFwLnBpdm90VmFsdWV9KSBcdTIxOTJgKVxuICAgICAgICAgIC5zZXRGb250U2l6ZSgxNClcbiAgICAgICAgICAuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICAgIH1cbiAgICAgIHRoaXMuY2xpY2tSZWdpb25zLnB1c2goe1xuICAgICAgICB4OiByaWdodFgsXG4gICAgICAgIHk6IGN5IC0gY2FyZEggLyAyLFxuICAgICAgICB3OiBjYXJkVyxcbiAgICAgICAgaDogY2FyZEgsXG4gICAgICAgIGFjdGlvbjogKCkgPT4gdGhpcy5wZXJmb3JtTWFudWFsU2Vjb25kYXJ5KCksXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclBhcmFsbGVsTGFuZXMoXG4gICAgbGFuZXM6IFJhY2VMYW5lU25hcHNob3RbXSxcbiAgICBuOiBudW1iZXIsXG4gICAgaW5zZXRzOiB7IHRvcDogbnVtYmVyOyBib3R0b206IG51bWJlcjsgbGVmdDogbnVtYmVyOyByaWdodDogbnVtYmVyIH0sXG4gICAgaXNEZW1vOiBib29sZWFuXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGNvdW50ID0gbGFuZXMubGVuZ3RoO1xuICAgIGlmIChjb3VudCA9PT0gMCkgcmV0dXJuO1xuXG4gICAgY29uc3QgdyA9IHRoaXMuc2NhbGUud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuc2NhbGUuaGVpZ2h0O1xuICAgIGNvbnN0IGF2YWlsVyA9IE1hdGgubWF4KDIwMCwgdyAtIGluc2V0cy5sZWZ0IC0gaW5zZXRzLnJpZ2h0KTtcbiAgICBjb25zdCBhdmFpbEggPSBNYXRoLm1heCgxMjAsIGggLSBpbnNldHMudG9wIC0gaW5zZXRzLmJvdHRvbSk7XG4gICAgY29uc3QgZ2FwWSA9IGNvdW50ID4gMiA/IDggOiAxNDtcbiAgICBjb25zdCBsYW5lSCA9IChhdmFpbEggLSBnYXBZICogKGNvdW50IC0gMSkpIC8gY291bnQ7XG5cbiAgICBsZXQgc3ByaXRlSWR4ID0gMDtcbiAgICBsZXQgbGFiZWxJZHggPSAwO1xuXG4gICAgZm9yIChsZXQgbGkgPSAwOyBsaSA8IGNvdW50OyBsaSsrKSB7XG4gICAgICBjb25zdCBsYW5lID0gbGFuZXNbbGldO1xuICAgICAgY29uc3QgbWV0YSA9IEFMR09fTUVUQVtsYW5lLmFsZ29dO1xuICAgICAgY29uc3QgbHkgPSBpbnNldHMudG9wICsgbGkgKiAobGFuZUggKyBnYXBZKTtcblxuICAgICAgLy8gQ29udmV5b3IgbGFuZSBjaGFzc2lzXG4gICAgICB0aGlzLmdDb252ZXlvci5maWxsU3R5bGUoMHgwODEyMjIsIGlzRGVtbyA/IDAuNjIgOiAwLjg4KTtcbiAgICAgIHRoaXMuZ0NvbnZleW9yLmZpbGxSb3VuZGVkUmVjdChpbnNldHMubGVmdCwgbHksIGF2YWlsVywgbGFuZUgsIDEwKTtcbiAgICAgIHRoaXMuZ0NvbnZleW9yLmxpbmVTdHlsZShsYW5lLmRvbmUgPyAyLjUgOiAxLjUsIGxhbmUuZG9uZSA/IDB4MjJjNTVlIDogbWV0YS5jb2xvckludCwgbGFuZS5kb25lID8gMC45NSA6IDAuNjUpO1xuICAgICAgdGhpcy5nQ29udmV5b3Iuc3Ryb2tlUm91bmRlZFJlY3QoaW5zZXRzLmxlZnQsIGx5LCBhdmFpbFcsIGxhbmVILCAxMCk7XG5cbiAgICAgIC8vIEFuaW1hdGVkIGNvbnZleW9yIHRyYWNrIHN0cmlwIGFsb25nIGxhbmUgYm90dG9tXG4gICAgICB0aGlzLmdDb252ZXlvci5maWxsU3R5bGUoMHgwZDFiMzEsIDAuOSk7XG4gICAgICB0aGlzLmdDb252ZXlvci5maWxsUmVjdChpbnNldHMubGVmdCArIDgsIGx5ICsgbGFuZUggLSAxMiwgYXZhaWxXIC0gMTYsIDgpO1xuXG4gICAgICAvLyBIZWFkZXIgYmFkZ2VcbiAgICAgIGlmICghaXNEZW1vICYmIGxpIDwgdGhpcy5sYW5lSGVhZGVyVGV4dHMubGVuZ3RoKSB7XG4gICAgICAgIGNvbnN0IGhkciA9IHRoaXMubGFuZUhlYWRlclRleHRzW2xpXTtcbiAgICAgICAgY29uc3QgbWVkYWwgPSBsYW5lLmZpbmlzaE9yZGVyID4gMCA/IGAgIFx1MjYwNSAjJHtsYW5lLmZpbmlzaE9yZGVyfSAoJHtsYW5lLmZpbmlzaFRpbWVTZWMudG9GaXhlZCgxKX1zKWAgOiAnJztcbiAgICAgICAgaGRyXG4gICAgICAgICAgLnNldFBvc2l0aW9uKGluc2V0cy5sZWZ0ICsgMTAsIGx5ICsgNilcbiAgICAgICAgICAuc2V0VGV4dChgJHttZXRhLnNob3J0TmFtZX0gJHttZXRhLmNvbXBsZXhpdHl9ICB8ICBDTVAgJHtsYW5lLmNvbXBhcmlzb25zfSAgU1dQICR7bGFuZS5zd2Fwc30ke21lZGFsfWApXG4gICAgICAgICAgLnNldENvbG9yKGxhbmUuZG9uZSA/ICcjNGFkZTgwJyA6ICcjZTJmNGZmJylcbiAgICAgICAgICAuc2V0Rm9udFNpemUobGFuZUggPCA4NiA/ICcxMXB4JyA6ICcxM3B4JylcbiAgICAgICAgICAuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICAgIH1cblxuICAgICAgY29uc3QgaW5uZXJQYWRYID0gMTI7XG4gICAgICBjb25zdCBiYXJBcmVhWCA9IGluc2V0cy5sZWZ0ICsgaW5uZXJQYWRYO1xuICAgICAgY29uc3QgYmFyQXJlYVcgPSBhdmFpbFcgLSBpbm5lclBhZFggKiAyO1xuICAgICAgY29uc3QgYmFyVG9wT2Zmc2V0ID0gaXNEZW1vID8gMTQgOiBsYW5lSCA8IDg2ID8gMjQgOiAzMDtcbiAgICAgIGNvbnN0IGJhckFyZWFIID0gTWF0aC5tYXgoMjQsIGxhbmVIIC0gYmFyVG9wT2Zmc2V0IC0gMTQpO1xuICAgICAgY29uc3QgYmFzZVkgPSBseSArIGxhbmVIIC0gMTI7XG5cbiAgICAgIGNvbnN0IHN0ZXBXID0gYmFyQXJlYVcgLyBuO1xuICAgICAgY29uc3QgdXNlQ3JhdGVJY29ucyA9ICFpc0RlbW8gJiYgbiA8PSAxNiAmJiBsYW5lSCA+PSA5NjtcbiAgICAgIGNvbnN0IGJhckdhcCA9IG4gPj0gNjQgPyAwLjYgOiBNYXRoLm1heCgyLCBzdGVwVyAqIDAuMTQpO1xuICAgICAgY29uc3QgYmFyVyA9IE1hdGgubWF4KDEuNSwgc3RlcFcgLSBiYXJHYXApO1xuXG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxhbmUudmFsdWVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHZhbCA9IGxhbmUudmFsdWVzW2ldO1xuICAgICAgICBjb25zdCBub3JtID0gdmFsIC8gbjtcbiAgICAgICAgY29uc3QgYmggPSBNYXRoLm1heCg0LCBub3JtICogYmFyQXJlYUgpO1xuICAgICAgICBjb25zdCBieCA9IGJhckFyZWFYICsgaSAqIHN0ZXBXICsgYmFyR2FwICogMC41O1xuICAgICAgICBjb25zdCBieSA9IGJhc2VZIC0gYmg7XG5cbiAgICAgICAgY29uc3QgaXNTd2FwID0gaSA9PT0gbGFuZS5zd2FwQSB8fCBpID09PSBsYW5lLnN3YXBCO1xuICAgICAgICBjb25zdCBpc0FjdGl2ZSA9IGkgPT09IGxhbmUuYWN0aXZlQSB8fCBpID09PSBsYW5lLmFjdGl2ZUI7XG4gICAgICAgIGNvbnN0IGlzUGl2b3QgPSBpID09PSBsYW5lLnBpdm90SW5kZXg7XG5cbiAgICAgICAgbGV0IGNvbG9yID0gbGFuZS5kb25lID8gMHgyMmM1NWUgOiB2YWx1ZVRvTmVvbkNvbG9yKHZhbCwgbik7XG4gICAgICAgIGlmIChpc1N3YXApIGNvbG9yID0gMHhmZjNiOWE7XG4gICAgICAgIGVsc2UgaWYgKGlzUGl2b3QpIGNvbG9yID0gMHhmZmQxNjY7XG4gICAgICAgIGVsc2UgaWYgKGlzQWN0aXZlKSBjb2xvciA9IDB4ZmZmZmZmO1xuXG4gICAgICAgIHRoaXMuZ0JhcnMuZmlsbFN0eWxlKGNvbG9yLCBpc0RlbW8gPyAwLjY1IDogMC45Mik7XG4gICAgICAgIHRoaXMuZ0JhcnMuZmlsbFJlY3QoYngsIGJ5LCBiYXJXLCBiaCk7XG5cbiAgICAgICAgLy8gQnJpZ2h0IG5lb24gY2FwIG9uIHRvcCBvZiBlYWNoIGJhclxuICAgICAgICBpZiAobiA8PSAxMjgpIHtcbiAgICAgICAgICB0aGlzLmdCYXJzLmZpbGxTdHlsZSgweGZmZmZmZiwgaXNBY3RpdmUgfHwgaXNTd2FwID8gMC45NSA6IDAuNCk7XG4gICAgICAgICAgdGhpcy5nQmFycy5maWxsUmVjdChieCwgYnksIGJhclcsIE1hdGgubWluKDMsIGJoKSk7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBGb3IgTj0xNiwgdG9wIGVhY2ggYmFyIHdpdGggb3VyIGNyaXNwIHJhc3RlciBjcmF0ZSBzcHJpdGUgKyBudW1iZXIhXG4gICAgICAgIGlmICh1c2VDcmF0ZUljb25zICYmIHNwcml0ZUlkeCA8IHRoaXMuY3JhdGVQb29sLmxlbmd0aCkge1xuICAgICAgICAgIGNvbnN0IGNzID0gTWF0aC5taW4oMjgsIGJhclcgKiAwLjkyKTtcbiAgICAgICAgICBjb25zdCBjeCA9IGJ4ICsgYmFyVyAqIDAuNTtcbiAgICAgICAgICBjb25zdCBjeSA9IE1hdGgubWF4KGx5ICsgYmFyVG9wT2Zmc2V0ICsgY3MgKiAwLjQsIGJ5ICsgY3MgKiAwLjQ1KTtcbiAgICAgICAgICB0aGlzLmNyYXRlUG9vbFtzcHJpdGVJZHgrK11cbiAgICAgICAgICAgIC5zZXRQb3NpdGlvbihjeCwgY3kpXG4gICAgICAgICAgICAuc2V0RGlzcGxheVNpemUoY3MsIGNzKVxuICAgICAgICAgICAgLnNldFRpbnQoY29sb3IpXG4gICAgICAgICAgICAuc2V0QWxwaGEoMC45NilcbiAgICAgICAgICAgIC5zZXRWaXNpYmxlKHRydWUpO1xuICAgICAgICAgIGlmIChsYWJlbElkeCA8IHRoaXMubGFiZWxQb29sLmxlbmd0aCAmJiBjcyA+PSAxOCkge1xuICAgICAgICAgICAgdGhpcy5sYWJlbFBvb2xbbGFiZWxJZHgrK11cbiAgICAgICAgICAgICAgLnNldFBvc2l0aW9uKGN4LCBjeSlcbiAgICAgICAgICAgICAgLnNldFRleHQoU3RyaW5nKHZhbCkpXG4gICAgICAgICAgICAgIC5zZXRGb250U2l6ZShNYXRoLm1heCgxMCwgTWF0aC5yb3VuZChjcyAqIDAuNDQpKSlcbiAgICAgICAgICAgICAgLnNldFZpc2libGUodHJ1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIEFjdGl2ZSBzY2FubmVyIGxhc2VyIC8gc29ydGVyIGdhdGUgaW5kaWNhdG9yXG4gICAgICBpZiAoIWlzRGVtbyAmJiAhbGFuZS5kb25lICYmIGxhbmUuYWN0aXZlQSA+PSAwKSB7XG4gICAgICAgIGNvbnN0IHN4ID0gYmFyQXJlYVggKyAobGFuZS5hY3RpdmVBICsgMC41KSAqIHN0ZXBXO1xuICAgICAgICB0aGlzLmdPdmVybGF5LmxpbmVTdHlsZSgyLCAweDAwZTVmZiwgMC44NSk7XG4gICAgICAgIHRoaXMuZ092ZXJsYXkuYmVnaW5QYXRoKCk7XG4gICAgICAgIHRoaXMuZ092ZXJsYXkubW92ZVRvKHN4LCBseSArIGJhclRvcE9mZnNldCAtIDIpO1xuICAgICAgICB0aGlzLmdPdmVybGF5LmxpbmVUbyhzeCwgYmFzZVkpO1xuICAgICAgICB0aGlzLmdPdmVybGF5LnN0cm9rZVBhdGgoKTtcblxuICAgICAgICBpZiAobGkgPCB0aGlzLmdhdGVTcHJpdGVzLmxlbmd0aCAmJiBuIDw9IDE2KSB7XG4gICAgICAgICAgdGhpcy5nYXRlU3ByaXRlc1tsaV1cbiAgICAgICAgICAgIC5zZXRQb3NpdGlvbihzeCwgbHkgKyBiYXJUb3BPZmZzZXQgKyA0KVxuICAgICAgICAgICAgLnNldERpc3BsYXlTaXplKE1hdGgubWluKDU0LCBzdGVwVyAqIDEuNCksIDIwKVxuICAgICAgICAgICAgLnNldFJvdGF0aW9uKDApXG4gICAgICAgICAgICAuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyTmVvbkJvcmRlclB1bHNlKHc6IG51bWJlciwgaDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgcnVzaFJhdGlvID0gdGhpcy5ydXNoTWV0ZXIgLyAxMDA7XG4gICAgY29uc3QgcHVsc2UgPSAwLjUgKyAwLjUgKiBNYXRoLnNpbih0aGlzLmJvcmRlclB1bHNlUGhhc2UpO1xuXG4gICAgaWYgKHRoaXMub3ZlcnRpbWUgfHwgdGhpcy5yYWNlVHVyYm9BY3RpdmUpIHtcbiAgICAgIC8vIEVsZWN0cmljIGJsdWUgbmVvbiBjcnVuY2gtdGltZSBwZXJpbWV0ZXIgcHVsc2UhXG4gICAgICBjb25zdCBnbG93QWxwaGEgPSAwLjIyICsgcHVsc2UgKiAwLjQyO1xuICAgICAgY29uc3QgY29yZUFscGhhID0gMC42NSArIHB1bHNlICogMC4zNTtcbiAgICAgIHRoaXMuZ0JvcmRlci5saW5lU3R5bGUoMTgsIDB4MDBhMmZmLCBnbG93QWxwaGEgKiAwLjQ1KTtcbiAgICAgIHRoaXMuZ0JvcmRlci5zdHJva2VSZWN0KDQsIDQsIHcgLSA4LCBoIC0gOCk7XG4gICAgICB0aGlzLmdCb3JkZXIubGluZVN0eWxlKDgsIDB4MDBlNWZmLCBnbG93QWxwaGEpO1xuICAgICAgdGhpcy5nQm9yZGVyLnN0cm9rZVJlY3QoNCwgNCwgdyAtIDgsIGggLSA4KTtcbiAgICAgIHRoaXMuZ0JvcmRlci5saW5lU3R5bGUoMywgMHhhNWYzZmMsIGNvcmVBbHBoYSk7XG4gICAgICB0aGlzLmdCb3JkZXIuc3Ryb2tlUmVjdCgzLCAzLCB3IC0gNiwgaCAtIDYpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5tb2RlICE9PSAndGl0bGUnICYmIHJ1c2hSYXRpbyA+IDAuMjUpIHtcbiAgICAgIHRoaXMuZ0JvcmRlci5saW5lU3R5bGUoMywgMHgwMGM4ZmYsIDAuMTggKyBydXNoUmF0aW8gKiAwLjI1KTtcbiAgICAgIHRoaXMuZ0JvcmRlci5zdHJva2VSZWN0KDIsIDIsIHcgLSA0LCBoIC0gNCk7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2NyZWVuRmxhc2hBbHBoYSA+IDApIHtcbiAgICAgIHRoaXMuZ0JvcmRlci5maWxsU3R5bGUodGhpcy5zY3JlZW5GbGFzaENvbG9yLCB0aGlzLnNjcmVlbkZsYXNoQWxwaGEpO1xuICAgICAgdGhpcy5nQm9yZGVyLmZpbGxSZWN0KDAsIDAsIHcsIGgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25CdXJzdCh4OiBudW1iZXIsIHk6IG51bWJlciwgY29sb3I6IG51bWJlciwgY291bnQ6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgYW5nID0gKE1hdGguUEkgKiAyICogaSkgLyBjb3VudCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuNTtcbiAgICAgIGNvbnN0IHNwZCA9IDcwICsgTWF0aC5yYW5kb20oKSAqIDE5MDtcbiAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICB4LFxuICAgICAgICB5LFxuICAgICAgICB2eDogTWF0aC5jb3MoYW5nKSAqIHNwZCxcbiAgICAgICAgdnk6IE1hdGguc2luKGFuZykgKiBzcGQsXG4gICAgICAgIHNpemU6IDIuNSArIE1hdGgucmFuZG9tKCkgKiAzLjUsXG4gICAgICAgIGNvbG9yLFxuICAgICAgICBsaWZlOiAwLjQ1ICsgTWF0aC5yYW5kb20oKSAqIDAuMyxcbiAgICAgICAgbWF4TGlmZTogMC43NSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25GbG9hdGluZ1RleHQoeDogbnVtYmVyLCB5OiBudW1iZXIsIG1zZzogc3RyaW5nLCBjb2xvcjogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgdHh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KHgsIHksIG1zZywge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMThweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcixcbiAgICAgICAgc3Ryb2tlOiAnIzA0MGExNCcsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogNSxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXREZXB0aCgyNCk7XG4gICAgdGhpcy5mbG9hdGluZ0xhYmVscy5wdXNoKHsgdGV4dDogdHh0LCB2eTogLTQ2LCBsaWZlOiAxLjA1LCBtYXhMaWZlOiAxLjA1IH0pO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVQYXJ0aWNsZXMoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnBhcnRpY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMucGFydGljbGVzW2ldO1xuICAgICAgcC54ICs9IHAudnggKiBkdDtcbiAgICAgIHAueSArPSBwLnZ5ICogZHQ7XG4gICAgICBwLnZ4ICo9IDAuOTQ7XG4gICAgICBwLnZ5ICo9IDAuOTQ7XG4gICAgICBwLmxpZmUgLT0gZHQ7XG4gICAgICBpZiAocC5saWZlIDw9IDApIHRoaXMucGFydGljbGVzLnNwbGljZShpLCAxKTtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gdGhpcy5mbG9hdGluZ0xhYmVscy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgZmwgPSB0aGlzLmZsb2F0aW5nTGFiZWxzW2ldO1xuICAgICAgZmwudGV4dC55ICs9IGZsLnZ5ICogZHQ7XG4gICAgICBmbC5saWZlIC09IGR0O1xuICAgICAgZmwudGV4dC5zZXRBbHBoYShNYXRoLm1heCgwLCBmbC5saWZlIC8gZmwubWF4TGlmZSkpO1xuICAgICAgaWYgKGZsLmxpZmUgPD0gMCkge1xuICAgICAgICBmbC50ZXh0LmRlc3Ryb3koKTtcbiAgICAgICAgdGhpcy5mbG9hdGluZ0xhYmVscy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJQYXJ0aWNsZXMoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGFydGljbGVzKSB7XG4gICAgICBjb25zdCBhbHBoYSA9IE1hdGgubWF4KDAsIHAubGlmZSAvIHAubWF4TGlmZSk7XG4gICAgICB0aGlzLmdQYXJ0aWNsZXMuZmlsbFN0eWxlKHAuY29sb3IsIGFscGhhKTtcbiAgICAgIHRoaXMuZ1BhcnRpY2xlcy5maWxsQ2lyY2xlKHAueCwgcC55LCBwLnNpemUgKiBhbHBoYSArIDAuOCk7XG4gICAgfVxuICB9XG59XG4iLCAiaW1wb3J0IEV2ZW50RW1pdHRlciBmcm9tICcuL2luZGV4LmpzJ1xuXG5leHBvcnQgeyBFdmVudEVtaXR0ZXIgfVxuZXhwb3J0IGRlZmF1bHQgRXZlbnRFbWl0dGVyXG4iLCAiZXhwb3J0IHR5cGUgQWxnb0lkID0gJ2J1YmJsZScgfCAnaW5zZXJ0aW9uJyB8ICdtZXJnZScgfCAncXVpY2snO1xuXG5leHBvcnQgdHlwZSBHYW1lU2NyZWVuID0gJ3RpdGxlJyB8ICdwbGF5aW5nJyB8ICdnYW1lb3Zlcic7XG5leHBvcnQgdHlwZSBHYW1lTW9kZSA9ICd0aXRsZScgfCAnbWFudWFsJyB8ICdyYWNlJztcbmV4cG9ydCB0eXBlIERhdGFQYXR0ZXJuID0gJ3JhbmRvbScgfCAncmV2ZXJzZWQnIHwgJ25lYXJseSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQWxnb01ldGEge1xuICBpZDogQWxnb0lkO1xuICBuYW1lOiBzdHJpbmc7XG4gIHNob3J0TmFtZTogc3RyaW5nO1xuICBjb21wbGV4aXR5OiBzdHJpbmc7XG4gIGNvbG9ySGV4OiBzdHJpbmc7XG4gIGNvbG9ySW50OiBudW1iZXI7XG4gIHRhZ2xpbmU6IHN0cmluZztcbn1cblxuZXhwb3J0IGNvbnN0IEFMR09fTUVUQTogUmVjb3JkPEFsZ29JZCwgQWxnb01ldGE+ID0ge1xuICBidWJibGU6IHtcbiAgICBpZDogJ2J1YmJsZScsXG4gICAgbmFtZTogJ0J1YmJsZSBTb3J0JyxcbiAgICBzaG9ydE5hbWU6ICdCVUJCTEUnLFxuICAgIGNvbXBsZXhpdHk6ICdPKG5cdTAwQjIpJyxcbiAgICBjb2xvckhleDogJyNmZjRkOGQnLFxuICAgIGNvbG9ySW50OiAweGZmNGQ4ZCxcbiAgICB0YWdsaW5lOiAnQ29tcGFyZSAmIHN3YXAgYWRqYWNlbnQgY3JhdGVzJyxcbiAgfSxcbiAgaW5zZXJ0aW9uOiB7XG4gICAgaWQ6ICdpbnNlcnRpb24nLFxuICAgIG5hbWU6ICdJbnNlcnRpb24gU29ydCcsXG4gICAgc2hvcnROYW1lOiAnSU5TRVJUJyxcbiAgICBjb21wbGV4aXR5OiAnTyhuXHUwMEIyKScsXG4gICAgY29sb3JIZXg6ICcjZmZhYTJiJyxcbiAgICBjb2xvckludDogMHhmZmFhMmIsXG4gICAgdGFnbGluZTogJ0luc2VydCBlYWNoIGNyYXRlIGludG8gc29ydGVkIHByZWZpeCcsXG4gIH0sXG4gIG1lcmdlOiB7XG4gICAgaWQ6ICdtZXJnZScsXG4gICAgbmFtZTogJ01lcmdlIFNvcnQnLFxuICAgIHNob3J0TmFtZTogJ01FUkdFJyxcbiAgICBjb21wbGV4aXR5OiAnTyhuIGxvZyBuKScsXG4gICAgY29sb3JIZXg6ICcjMDBlNWZmJyxcbiAgICBjb2xvckludDogMHgwMGU1ZmYsXG4gICAgdGFnbGluZTogJ0RpdmlkZSBhdCBtaWRwb2ludCBnYXRlICYgbWVyZ2UnLFxuICB9LFxuICBxdWljazoge1xuICAgIGlkOiAncXVpY2snLFxuICAgIG5hbWU6ICdRdWljayBTb3J0JyxcbiAgICBzaG9ydE5hbWU6ICdRVUlDSycsXG4gICAgY29tcGxleGl0eTogJ08obiBsb2cgbiknLFxuICAgIGNvbG9ySGV4OiAnI2E4NTVmNycsXG4gICAgY29sb3JJbnQ6IDB4YTg1NWY3LFxuICAgIHRhZ2xpbmU6ICdQaWNrIHBpdm90ICYgcGFydGl0aW9uIGxlZnQgLyByaWdodCcsXG4gIH0sXG59O1xuXG5leHBvcnQgY29uc3QgQUxMX0FMR09TOiBBbGdvSWRbXSA9IFsnYnViYmxlJywgJ2luc2VydGlvbicsICdtZXJnZScsICdxdWljayddO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJhY2VMYW5lU25hcHNob3Qge1xuICBhbGdvOiBBbGdvSWQ7XG4gIHZhbHVlczogbnVtYmVyW107XG4gIGNvbXBhcmlzb25zOiBudW1iZXI7XG4gIHN3YXBzOiBudW1iZXI7XG4gIGFjdGl2ZUE6IG51bWJlcjtcbiAgYWN0aXZlQjogbnVtYmVyO1xuICBzd2FwQTogbnVtYmVyO1xuICBzd2FwQjogbnVtYmVyO1xuICBwaXZvdEluZGV4OiBudW1iZXI7XG4gIHJhbmdlU3RhcnQ6IG51bWJlcjtcbiAgcmFuZ2VFbmQ6IG51bWJlcjtcbiAgc29ydGVkQ291bnQ6IG51bWJlcjtcbiAgZG9uZTogYm9vbGVhbjtcbiAgZmluaXNoT3JkZXI6IG51bWJlcjsgLy8gMCBpZiBub3QgZG9uZSwgMS4uNCB3aGVuIGZpbmlzaGVkXG4gIGZpbmlzaFRpbWVTZWM6IG51bWJlcjtcbn1cblxuZXhwb3J0IHR5cGUgTWFudWFsUGhhc2UgPVxuICB8ICdidWJibGVfY29tcGFyZSdcbiAgfCAnaW5zZXJ0aW9uX3BsYWNlJ1xuICB8ICdtZXJnZV9zcGxpdCdcbiAgfCAnbWVyZ2VfcGljaydcbiAgfCAncXVpY2tfcGl2b3QnXG4gIHwgJ3F1aWNrX3BhcnRpdGlvbidcbiAgfCAnY29tcGxldGUnO1xuXG5leHBvcnQgaW50ZXJmYWNlIE1hbnVhbFByb21wdCB7XG4gIHBoYXNlOiBNYW51YWxQaGFzZTtcbiAgaGVhZGxpbmU6IHN0cmluZztcbiAgaGludDogc3RyaW5nO1xuICBwcmltYXJ5TGFiZWw/OiBzdHJpbmc7XG4gIHNlY29uZGFyeUxhYmVsPzogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE1hbnVhbFNuYXBzaG90IHtcbiAgYWxnbzogQWxnb0lkO1xuICBuOiBudW1iZXI7XG4gIHZhbHVlczogbnVtYmVyW107XG4gIHBoYXNlOiBNYW51YWxQaGFzZTtcbiAgY29tcGFyaXNvbnM6IG51bWJlcjtcbiAgc3dhcHM6IG51bWJlcjtcbiAgbWlzdGFrZXM6IG51bWJlcjtcbiAgc3RlcHNEb25lOiBudW1iZXI7XG4gIHN0cmVhazogbnVtYmVyO1xuICB0dXJib0NoYXJnZXM6IG51bWJlcjtcbiAgcHJvZ3Jlc3M6IG51bWJlcjsgLy8gMC4uMVxuICBwcm9tcHQ6IE1hbnVhbFByb21wdDtcbiAgLy8gSGlnaGxpZ2h0aW5nICYgaW50ZXJhY3RpdmUgem9uZXMgZm9yIHJlbmRlcmVyXG4gIGFjdGl2ZUluZGljZXM6IG51bWJlcltdO1xuICBzb3J0ZWRJbmRpY2VzOiBudW1iZXJbXTtcbiAgcmFuZ2VTdGFydDogbnVtYmVyO1xuICByYW5nZUVuZDogbnVtYmVyO1xuICBtaWRJbmRleDogbnVtYmVyOyAvLyBmb3IgbWVyZ2Vfc3BsaXQgJiBtZXJnZV9waWNrXG4gIGhlbGRWYWx1ZTogbnVtYmVyIHwgbnVsbDsgLy8gZm9yIGluc2VydGlvbl9wbGFjZVxuICBoZWxkSW5kZXg6IG51bWJlcjsgLy8gZm9yIGluc2VydGlvbl9wbGFjZVxuICB2YWxpZEluc2VydFNsb3RzOiBudW1iZXJbXTsgLy8gZm9yIGluc2VydGlvbl9wbGFjZSAoMC4uaSlcbiAgcGl2b3RJbmRleDogbnVtYmVyOyAvLyBmb3IgcXVpY2tfcGFydGl0aW9uXG4gIHBpdm90VmFsdWU6IG51bWJlciB8IG51bGw7XG4gIHNjYW5JbmRleDogbnVtYmVyOyAvLyBmb3IgcXVpY2tfcGFydGl0aW9uXG4gIG1lcmdlTGVmdEFycjogbnVtYmVyW107XG4gIG1lcmdlUmlnaHRBcnI6IG51bWJlcltdO1xuICBtZXJnZUxlZnRQdHI6IG51bWJlcjtcbiAgbWVyZ2VSaWdodFB0cjogbnVtYmVyO1xuICBtZXJnZU91dEFycjogbnVtYmVyW107XG4gIHBhcnRMZWZ0QXJyOiBudW1iZXJbXTtcbiAgcGFydFJpZ2h0QXJyOiBudW1iZXJbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSZXN1bHRTdW1tYXJ5IHtcbiAgbW9kZTogJ21hbnVhbCcgfCAncmFjZSc7XG4gIGdyYWRlOiBzdHJpbmc7XG4gIHNjb3JlOiBudW1iZXI7XG4gIG92ZXJ0aW1lQm9udXM6IG51bWJlcjtcbiAgZWxhcHNlZFNlYzogbnVtYmVyO1xuICBoZWFkbGluZTogc3RyaW5nO1xuICBpbnNpZ2h0OiBzdHJpbmc7XG4gIG46IG51bWJlcjtcbiAgYWxnbz86IEFsZ29JZDtcbiAgbGFuZXM/OiBSYWNlTGFuZVNuYXBzaG90W107XG4gIGNvbXBhcmlzb25zPzogbnVtYmVyO1xuICBzd2Fwcz86IG51bWJlcjtcbiAgbWlzdGFrZXM/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2F2ZURhdGEge1xuICBzY2hlbWFWZXJzaW9uOiBudW1iZXI7XG4gIGhpZ2hTY29yZTogbnVtYmVyO1xuICBtYXN0ZXJlZEFsZ29zOiBBbGdvSWRbXTtcbiAgcmFjZXNDb21wbGV0ZWQ6IG51bWJlcjtcbiAgYmVzdEdyYWRlOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX1NBVkU6IFNhdmVEYXRhID0ge1xuICBzY2hlbWFWZXJzaW9uOiAxLFxuICBoaWdoU2NvcmU6IDAsXG4gIG1hc3RlcmVkQWxnb3M6IFtdLFxuICByYWNlc0NvbXBsZXRlZDogMCxcbiAgYmVzdEdyYWRlOiAnLScsXG59O1xuXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgc2NyZWVuOiBHYW1lU2NyZWVuO1xuICBtb2RlOiBHYW1lTW9kZTtcbiAgc2NvcmU6IG51bWJlcjtcbiAgaGlnaFNjb3JlOiBudW1iZXI7XG4gIGxpdmVzOiBudW1iZXI7XG4gIHJ1c2hNZXRlcjogbnVtYmVyOyAvLyAwLi4xMDBcbiAgb3ZlcnRpbWU6IGJvb2xlYW47XG4gIG11bHRpcGxpZXI6IG51bWJlcjtcbiAgZWxhcHNlZFNlYzogbnVtYmVyO1xuICB0dXJib0NoYXJnZXM6IG51bWJlcjtcbiAgcmFjZU46IDE2IHwgMTI4O1xuICByYWNlQWxnb3M6IEFsZ29JZFtdO1xuICByYWNlUnVubmluZzogYm9vbGVhbjtcbiAgcmFjZVBhdXNlZDogYm9vbGVhbjtcbiAgcmFjZVNwZWVkOiBudW1iZXI7XG4gIHJhY2VQYXR0ZXJuOiBEYXRhUGF0dGVybjtcbiAgbWFudWFsQWxnbzogQWxnb0lkO1xuICBtYW51YWxOOiBudW1iZXI7XG4gIHBsYXllcjogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVIYW5kbGUge1xuICBzdGF0ZTogR2FtZVN0YXRlU25hcHNob3Q7XG4gIHNpbShzZWNvbmRzOiBudW1iZXIpOiB2b2lkO1xuICBwYXVzZSgpOiB2b2lkO1xuICByZXN1bWUoKTogdm9pZDtcbiAgc3RhcnRNYW51YWwoYWxnbz86IEFsZ29JZCwgbj86IG51bWJlcik6IHZvaWQ7XG4gIHN0YXJ0UmFjZShhbGdvcz86IEFsZ29JZFtdLCBuPzogMTYgfCAxMjgpOiB2b2lkO1xuICByZXR1cm5Ub1RpdGxlKCk6IHZvaWQ7XG59XG5cbmRlY2xhcmUgZ2xvYmFsIHtcbiAgaW50ZXJmYWNlIFdpbmRvdyB7XG4gICAgZ2FtZT86IEdhbWVIYW5kbGU7XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IEFsZ29JZCwgRGF0YVBhdHRlcm4sIFJhY2VMYW5lU25hcHNob3QgfSBmcm9tICcuLi90eXBlcyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBnZW5lcmF0ZURhdGFzZXQobjogbnVtYmVyLCBwYXR0ZXJuOiBEYXRhUGF0dGVybiwgc2VlZD86IG51bWJlcik6IG51bWJlcltdIHtcbiAgY29uc3QgYXJyOiBudW1iZXJbXSA9IFtdO1xuICBmb3IgKGxldCBpID0gMTsgaSA8PSBuOyBpKyspIGFyci5wdXNoKGkpO1xuXG4gIC8vIFNpbXBsZSBkZXRlcm1pbmlzdGljIExDRyBpZiBzZWVkIHByb3ZpZGVkLCBvdGhlcndpc2UgTWF0aC5yYW5kb21cbiAgbGV0IHMgPSBzZWVkID8/IE1hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIDFlOSk7XG4gIGNvbnN0IHJhbmQgPSAoKTogbnVtYmVyID0+IHtcbiAgICBzID0gKHMgKiAxNjY0NTI1ICsgMTAxMzkwNDIyMykgPj4+IDA7XG4gICAgcmV0dXJuIHMgLyAweDEwMDAwMDAwMDtcbiAgfTtcblxuICBpZiAocGF0dGVybiA9PT0gJ3JldmVyc2VkJykge1xuICAgIGFyci5yZXZlcnNlKCk7XG4gICAgcmV0dXJuIGFycjtcbiAgfVxuXG4gIGlmIChwYXR0ZXJuID09PSAnbmVhcmx5Jykge1xuICAgIC8vIFBlcmZvcm0gfjE4JSByYW5kb20gbmVpZ2hib3IvbmVhcmJ5IHN3YXBzXG4gICAgY29uc3Qgc3dhcHMgPSBNYXRoLm1heCgyLCBNYXRoLmZsb29yKG4gKiAwLjIyKSk7XG4gICAgZm9yIChsZXQgayA9IDA7IGsgPCBzd2FwczsgaysrKSB7XG4gICAgICBjb25zdCBpID0gTWF0aC5mbG9vcihyYW5kKCkgKiAobiAtIDEpKTtcbiAgICAgIGNvbnN0IGogPSBNYXRoLm1pbihuIC0gMSwgaSArIDEgKyBNYXRoLmZsb29yKHJhbmQoKSAqIDMpKTtcbiAgICAgIGNvbnN0IHRtcCA9IGFycltpXTtcbiAgICAgIGFycltpXSA9IGFycltqXTtcbiAgICAgIGFycltqXSA9IHRtcDtcbiAgICB9XG4gICAgcmV0dXJuIGFycjtcbiAgfVxuXG4gIC8vIEZpc2hlci1ZYXRlcyBzaHVmZmxlXG4gIGZvciAobGV0IGkgPSBuIC0gMTsgaSA+IDA7IGktLSkge1xuICAgIGNvbnN0IGogPSBNYXRoLmZsb29yKHJhbmQoKSAqIChpICsgMSkpO1xuICAgIGNvbnN0IHRtcCA9IGFycltpXTtcbiAgICBhcnJbaV0gPSBhcnJbal07XG4gICAgYXJyW2pdID0gdG1wO1xuICB9XG4gIHJldHVybiBhcnI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU3RlcEV2ZW50IHtcbiAgdHlwZTogJ2NvbXBhcmUnIHwgJ3N3YXAnIHwgJ2RvbmUnO1xuICB2YWx1ZU5vcm06IG51bWJlcjtcbn1cblxuZXhwb3J0IGNsYXNzIFJhY2VMYW5lRW5naW5lIHtcbiAgcHVibGljIHJlYWRvbmx5IGFsZ286IEFsZ29JZDtcbiAgcHVibGljIHZhbHVlczogbnVtYmVyW107XG4gIHB1YmxpYyBjb21wYXJpc29ucyA9IDA7XG4gIHB1YmxpYyBzd2FwcyA9IDA7XG4gIHB1YmxpYyBhY3RpdmVBID0gLTE7XG4gIHB1YmxpYyBhY3RpdmVCID0gLTE7XG4gIHB1YmxpYyBzd2FwQSA9IC0xO1xuICBwdWJsaWMgc3dhcEIgPSAtMTtcbiAgcHVibGljIHBpdm90SW5kZXggPSAtMTtcbiAgcHVibGljIHJhbmdlU3RhcnQgPSAtMTtcbiAgcHVibGljIHJhbmdlRW5kID0gLTE7XG4gIHB1YmxpYyBzb3J0ZWRDb3VudCA9IDA7XG4gIHB1YmxpYyBkb25lID0gZmFsc2U7XG4gIHB1YmxpYyBmaW5pc2hPcmRlciA9IDA7XG4gIHB1YmxpYyBmaW5pc2hUaW1lU2VjID0gMDtcblxuICBwcml2YXRlIGdlbjogR2VuZXJhdG9yPFN0ZXBFdmVudCwgdm9pZCwgdW5rbm93bj47XG4gIHByaXZhdGUgcmVhZG9ubHkgbWF4VmFsOiBudW1iZXI7XG5cbiAgY29uc3RydWN0b3IoYWxnbzogQWxnb0lkLCBpbml0aWFsVmFsdWVzOiBudW1iZXJbXSkge1xuICAgIHRoaXMuYWxnbyA9IGFsZ287XG4gICAgdGhpcy52YWx1ZXMgPSBbLi4uaW5pdGlhbFZhbHVlc107XG4gICAgdGhpcy5tYXhWYWwgPSBNYXRoLm1heCgxLCAuLi5pbml0aWFsVmFsdWVzKTtcbiAgICB0aGlzLmdlbiA9IHRoaXMuY3JlYXRlR2VuZXJhdG9yKGFsZ28pO1xuICB9XG5cbiAgcHVibGljIHN0ZXAoKTogU3RlcEV2ZW50IHwgbnVsbCB7XG4gICAgaWYgKHRoaXMuZG9uZSkgcmV0dXJuIG51bGw7XG4gICAgdGhpcy5zd2FwQSA9IC0xO1xuICAgIHRoaXMuc3dhcEIgPSAtMTtcbiAgICBjb25zdCByZXMgPSB0aGlzLmdlbi5uZXh0KCk7XG4gICAgaWYgKHJlcy5kb25lKSB7XG4gICAgICB0aGlzLmRvbmUgPSB0cnVlO1xuICAgICAgdGhpcy5hY3RpdmVBID0gLTE7XG4gICAgICB0aGlzLmFjdGl2ZUIgPSAtMTtcbiAgICAgIHRoaXMucGl2b3RJbmRleCA9IC0xO1xuICAgICAgdGhpcy5yYW5nZVN0YXJ0ID0gLTE7XG4gICAgICB0aGlzLnJhbmdlRW5kID0gLTE7XG4gICAgICB0aGlzLnNvcnRlZENvdW50ID0gdGhpcy52YWx1ZXMubGVuZ3RoO1xuICAgICAgcmV0dXJuIHsgdHlwZTogJ2RvbmUnLCB2YWx1ZU5vcm06IDEgfTtcbiAgICB9XG4gICAgcmV0dXJuIHJlcy52YWx1ZTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRTbmFwc2hvdCgpOiBSYWNlTGFuZVNuYXBzaG90IHtcbiAgICByZXR1cm4ge1xuICAgICAgYWxnbzogdGhpcy5hbGdvLFxuICAgICAgdmFsdWVzOiB0aGlzLnZhbHVlcyxcbiAgICAgIGNvbXBhcmlzb25zOiB0aGlzLmNvbXBhcmlzb25zLFxuICAgICAgc3dhcHM6IHRoaXMuc3dhcHMsXG4gICAgICBhY3RpdmVBOiB0aGlzLmFjdGl2ZUEsXG4gICAgICBhY3RpdmVCOiB0aGlzLmFjdGl2ZUIsXG4gICAgICBzd2FwQTogdGhpcy5zd2FwQSxcbiAgICAgIHN3YXBCOiB0aGlzLnN3YXBCLFxuICAgICAgcGl2b3RJbmRleDogdGhpcy5waXZvdEluZGV4LFxuICAgICAgcmFuZ2VTdGFydDogdGhpcy5yYW5nZVN0YXJ0LFxuICAgICAgcmFuZ2VFbmQ6IHRoaXMucmFuZ2VFbmQsXG4gICAgICBzb3J0ZWRDb3VudDogdGhpcy5zb3J0ZWRDb3VudCxcbiAgICAgIGRvbmU6IHRoaXMuZG9uZSxcbiAgICAgIGZpbmlzaE9yZGVyOiB0aGlzLmZpbmlzaE9yZGVyLFxuICAgICAgZmluaXNoVGltZVNlYzogdGhpcy5maW5pc2hUaW1lU2VjLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZUdlbmVyYXRvcihhbGdvOiBBbGdvSWQpOiBHZW5lcmF0b3I8U3RlcEV2ZW50LCB2b2lkLCB1bmtub3duPiB7XG4gICAgc3dpdGNoIChhbGdvKSB7XG4gICAgICBjYXNlICdidWJibGUnOlxuICAgICAgICByZXR1cm4gdGhpcy5ydW5CdWJibGUoKTtcbiAgICAgIGNhc2UgJ2luc2VydGlvbic6XG4gICAgICAgIHJldHVybiB0aGlzLnJ1bkluc2VydGlvbigpO1xuICAgICAgY2FzZSAnbWVyZ2UnOlxuICAgICAgICByZXR1cm4gdGhpcy5ydW5NZXJnZSgpO1xuICAgICAgY2FzZSAncXVpY2snOlxuICAgICAgICByZXR1cm4gdGhpcy5ydW5RdWljaygpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgKnJ1bkJ1YmJsZSgpOiBHZW5lcmF0b3I8U3RlcEV2ZW50LCB2b2lkLCB1bmtub3duPiB7XG4gICAgY29uc3QgYSA9IHRoaXMudmFsdWVzO1xuICAgIGNvbnN0IG4gPSBhLmxlbmd0aDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IG4gLSAxOyBpKyspIHtcbiAgICAgIGxldCBzd2FwcGVkID0gZmFsc2U7XG4gICAgICB0aGlzLnJhbmdlU3RhcnQgPSAwO1xuICAgICAgdGhpcy5yYW5nZUVuZCA9IG4gLSAxIC0gaTtcbiAgICAgIGZvciAobGV0IGogPSAwOyBqIDwgbiAtIDEgLSBpOyBqKyspIHtcbiAgICAgICAgdGhpcy5hY3RpdmVBID0gajtcbiAgICAgICAgdGhpcy5hY3RpdmVCID0gaiArIDE7XG4gICAgICAgIHRoaXMuY29tcGFyaXNvbnMrKztcbiAgICAgICAgeWllbGQgeyB0eXBlOiAnY29tcGFyZScsIHZhbHVlTm9ybTogYVtqXSAvIHRoaXMubWF4VmFsIH07XG4gICAgICAgIGlmIChhW2pdID4gYVtqICsgMV0pIHtcbiAgICAgICAgICBjb25zdCB0bXAgPSBhW2pdO1xuICAgICAgICAgIGFbal0gPSBhW2ogKyAxXTtcbiAgICAgICAgICBhW2ogKyAxXSA9IHRtcDtcbiAgICAgICAgICB0aGlzLnN3YXBzKys7XG4gICAgICAgICAgdGhpcy5zd2FwQSA9IGo7XG4gICAgICAgICAgdGhpcy5zd2FwQiA9IGogKyAxO1xuICAgICAgICAgIHN3YXBwZWQgPSB0cnVlO1xuICAgICAgICAgIHlpZWxkIHsgdHlwZTogJ3N3YXAnLCB2YWx1ZU5vcm06IGFbaiArIDFdIC8gdGhpcy5tYXhWYWwgfTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgdGhpcy5zb3J0ZWRDb3VudCA9IGkgKyAxO1xuICAgICAgaWYgKCFzd2FwcGVkKSB7XG4gICAgICAgIHRoaXMuc29ydGVkQ291bnQgPSBuO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9XG4gICAgdGhpcy5zb3J0ZWRDb3VudCA9IG47XG4gIH1cblxuICBwcml2YXRlICpydW5JbnNlcnRpb24oKTogR2VuZXJhdG9yPFN0ZXBFdmVudCwgdm9pZCwgdW5rbm93bj4ge1xuICAgIGNvbnN0IGEgPSB0aGlzLnZhbHVlcztcbiAgICBjb25zdCBuID0gYS5sZW5ndGg7XG4gICAgdGhpcy5zb3J0ZWRDb3VudCA9IDE7XG4gICAgZm9yIChsZXQgaSA9IDE7IGkgPCBuOyBpKyspIHtcbiAgICAgIHRoaXMucmFuZ2VTdGFydCA9IDA7XG4gICAgICB0aGlzLnJhbmdlRW5kID0gaTtcbiAgICAgIGxldCBqID0gaTtcbiAgICAgIHdoaWxlIChqID4gMCkge1xuICAgICAgICB0aGlzLmFjdGl2ZUEgPSBqIC0gMTtcbiAgICAgICAgdGhpcy5hY3RpdmVCID0gajtcbiAgICAgICAgdGhpcy5jb21wYXJpc29ucysrO1xuICAgICAgICB5aWVsZCB7IHR5cGU6ICdjb21wYXJlJywgdmFsdWVOb3JtOiBhW2pdIC8gdGhpcy5tYXhWYWwgfTtcbiAgICAgICAgaWYgKGFbaiAtIDFdID4gYVtqXSkge1xuICAgICAgICAgIGNvbnN0IHRtcCA9IGFbal07XG4gICAgICAgICAgYVtqXSA9IGFbaiAtIDFdO1xuICAgICAgICAgIGFbaiAtIDFdID0gdG1wO1xuICAgICAgICAgIHRoaXMuc3dhcHMrKztcbiAgICAgICAgICB0aGlzLnN3YXBBID0gaiAtIDE7XG4gICAgICAgICAgdGhpcy5zd2FwQiA9IGo7XG4gICAgICAgICAgeWllbGQgeyB0eXBlOiAnc3dhcCcsIHZhbHVlTm9ybTogYVtqIC0gMV0gLyB0aGlzLm1heFZhbCB9O1xuICAgICAgICAgIGotLTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgdGhpcy5zb3J0ZWRDb3VudCA9IGkgKyAxO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgKnJ1bk1lcmdlKCk6IEdlbmVyYXRvcjxTdGVwRXZlbnQsIHZvaWQsIHVua25vd24+IHtcbiAgICBjb25zdCBhID0gdGhpcy52YWx1ZXM7XG4gICAgY29uc3QgbiA9IGEubGVuZ3RoO1xuICAgIGNvbnN0IGF1eCA9IG5ldyBBcnJheTxudW1iZXI+KG4pO1xuXG4gICAgLy8gQm90dG9tLXVwIG9yIHRvcC1kb3duIHJlY3Vyc2l2ZSBtZXJnZSBzb3J0XG4gICAgY29uc3Qgc2VsZiA9IHRoaXM7XG4gICAgZnVuY3Rpb24qIG1lcmdlU29ydFJlYyhsbzogbnVtYmVyLCBoaTogbnVtYmVyKTogR2VuZXJhdG9yPFN0ZXBFdmVudCwgdm9pZCwgdW5rbm93bj4ge1xuICAgICAgaWYgKGhpIC0gbG8gPD0gMCkgcmV0dXJuO1xuICAgICAgY29uc3QgbWlkID0gKGxvICsgaGkpID4+IDE7XG4gICAgICB5aWVsZCogbWVyZ2VTb3J0UmVjKGxvLCBtaWQpO1xuICAgICAgeWllbGQqIG1lcmdlU29ydFJlYyhtaWQgKyAxLCBoaSk7XG5cbiAgICAgIHNlbGYucmFuZ2VTdGFydCA9IGxvO1xuICAgICAgc2VsZi5yYW5nZUVuZCA9IGhpO1xuICAgICAgZm9yIChsZXQgayA9IGxvOyBrIDw9IGhpOyBrKyspIGF1eFtrXSA9IGFba107XG5cbiAgICAgIGxldCBpID0gbG87XG4gICAgICBsZXQgaiA9IG1pZCArIDE7XG4gICAgICBmb3IgKGxldCBrID0gbG87IGsgPD0gaGk7IGsrKykge1xuICAgICAgICBpZiAoaSA+IG1pZCkge1xuICAgICAgICAgIGFba10gPSBhdXhbaisrXTtcbiAgICAgICAgICBzZWxmLnN3YXBzKys7XG4gICAgICAgICAgc2VsZi5zd2FwQSA9IGs7XG4gICAgICAgICAgc2VsZi5zd2FwQiA9IC0xO1xuICAgICAgICAgIHNlbGYuYWN0aXZlQSA9IGs7XG4gICAgICAgICAgc2VsZi5hY3RpdmVCID0gLTE7XG4gICAgICAgICAgeWllbGQgeyB0eXBlOiAnc3dhcCcsIHZhbHVlTm9ybTogYVtrXSAvIHNlbGYubWF4VmFsIH07XG4gICAgICAgIH0gZWxzZSBpZiAoaiA+IGhpKSB7XG4gICAgICAgICAgYVtrXSA9IGF1eFtpKytdO1xuICAgICAgICAgIHNlbGYuc3dhcHMrKztcbiAgICAgICAgICBzZWxmLnN3YXBBID0gaztcbiAgICAgICAgICBzZWxmLnN3YXBCID0gLTE7XG4gICAgICAgICAgc2VsZi5hY3RpdmVBID0gaztcbiAgICAgICAgICBzZWxmLmFjdGl2ZUIgPSAtMTtcbiAgICAgICAgICB5aWVsZCB7IHR5cGU6ICdzd2FwJywgdmFsdWVOb3JtOiBhW2tdIC8gc2VsZi5tYXhWYWwgfTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBzZWxmLmFjdGl2ZUEgPSBpO1xuICAgICAgICAgIHNlbGYuYWN0aXZlQiA9IGo7XG4gICAgICAgICAgc2VsZi5jb21wYXJpc29ucysrO1xuICAgICAgICAgIHlpZWxkIHsgdHlwZTogJ2NvbXBhcmUnLCB2YWx1ZU5vcm06IE1hdGgubWluKGF1eFtpXSwgYXV4W2pdKSAvIHNlbGYubWF4VmFsIH07XG4gICAgICAgICAgaWYgKGF1eFtpXSA8PSBhdXhbal0pIHtcbiAgICAgICAgICAgIGFba10gPSBhdXhbaSsrXTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgYVtrXSA9IGF1eFtqKytdO1xuICAgICAgICAgIH1cbiAgICAgICAgICBzZWxmLnN3YXBzKys7XG4gICAgICAgICAgc2VsZi5zd2FwQSA9IGs7XG4gICAgICAgICAgc2VsZi5zd2FwQiA9IC0xO1xuICAgICAgICAgIHlpZWxkIHsgdHlwZTogJ3N3YXAnLCB2YWx1ZU5vcm06IGFba10gLyBzZWxmLm1heFZhbCB9O1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBzZWxmLnNvcnRlZENvdW50ID0gTWF0aC5tYXgoc2VsZi5zb3J0ZWRDb3VudCwgaGkgLSBsbyArIDEpO1xuICAgIH1cblxuICAgIHlpZWxkKiBtZXJnZVNvcnRSZWMoMCwgbiAtIDEpO1xuICAgIHRoaXMuc29ydGVkQ291bnQgPSBuO1xuICB9XG5cbiAgcHJpdmF0ZSAqcnVuUXVpY2soKTogR2VuZXJhdG9yPFN0ZXBFdmVudCwgdm9pZCwgdW5rbm93bj4ge1xuICAgIGNvbnN0IGEgPSB0aGlzLnZhbHVlcztcbiAgICBjb25zdCBuID0gYS5sZW5ndGg7XG4gICAgY29uc3Qgc2VsZiA9IHRoaXM7XG4gICAgbGV0IHNldHRsZWQgPSAwO1xuXG4gICAgZnVuY3Rpb24qIHF1aWNrUmVjKGxvOiBudW1iZXIsIGhpOiBudW1iZXIpOiBHZW5lcmF0b3I8U3RlcEV2ZW50LCB2b2lkLCB1bmtub3duPiB7XG4gICAgICBpZiAobG8gPiBoaSkgcmV0dXJuO1xuICAgICAgaWYgKGxvID09PSBoaSkge1xuICAgICAgICBzZXR0bGVkKys7XG4gICAgICAgIHNlbGYuc29ydGVkQ291bnQgPSBzZXR0bGVkO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBzZWxmLnJhbmdlU3RhcnQgPSBsbztcbiAgICAgIHNlbGYucmFuZ2VFbmQgPSBoaTtcblxuICAgICAgLy8gTWVkaWFuLW9mLXRocmVlIHBpdm90IHRvIGF2b2lkIHBhdGhvbG9naWNhbCBPKG5eMikgb24gcmV2ZXJzZWQvbmVhcmx5IHNvcnRlZFxuICAgICAgY29uc3QgbWlkID0gKGxvICsgaGkpID4+IDE7XG4gICAgICBpZiAoYVttaWRdIDwgYVtsb10pIHtcbiAgICAgICAgY29uc3QgdCA9IGFbbG9dOyBhW2xvXSA9IGFbbWlkXTsgYVttaWRdID0gdDtcbiAgICAgICAgc2VsZi5zd2FwcysrO1xuICAgICAgfVxuICAgICAgaWYgKGFbaGldIDwgYVtsb10pIHtcbiAgICAgICAgY29uc3QgdCA9IGFbbG9dOyBhW2xvXSA9IGFbaGldOyBhW2hpXSA9IHQ7XG4gICAgICAgIHNlbGYuc3dhcHMrKztcbiAgICAgIH1cbiAgICAgIGlmIChhW21pZF0gPCBhW2hpXSkge1xuICAgICAgICBjb25zdCB0ID0gYVttaWRdOyBhW21pZF0gPSBhW2hpXTsgYVtoaV0gPSB0O1xuICAgICAgICBzZWxmLnN3YXBzKys7XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IHBpdm90VmFsID0gYVtoaV07XG4gICAgICBzZWxmLnBpdm90SW5kZXggPSBoaTtcbiAgICAgIGxldCBpID0gbG87XG4gICAgICBmb3IgKGxldCBqID0gbG87IGogPCBoaTsgaisrKSB7XG4gICAgICAgIHNlbGYuYWN0aXZlQSA9IGo7XG4gICAgICAgIHNlbGYuYWN0aXZlQiA9IGhpO1xuICAgICAgICBzZWxmLmNvbXBhcmlzb25zKys7XG4gICAgICAgIHlpZWxkIHsgdHlwZTogJ2NvbXBhcmUnLCB2YWx1ZU5vcm06IGFbal0gLyBzZWxmLm1heFZhbCB9O1xuICAgICAgICBpZiAoYVtqXSA8IHBpdm90VmFsKSB7XG4gICAgICAgICAgaWYgKGkgIT09IGopIHtcbiAgICAgICAgICAgIGNvbnN0IHRtcCA9IGFbaV07XG4gICAgICAgICAgICBhW2ldID0gYVtqXTtcbiAgICAgICAgICAgIGFbal0gPSB0bXA7XG4gICAgICAgICAgICBzZWxmLnN3YXBzKys7XG4gICAgICAgICAgICBzZWxmLnN3YXBBID0gaTtcbiAgICAgICAgICAgIHNlbGYuc3dhcEIgPSBqO1xuICAgICAgICAgICAgeWllbGQgeyB0eXBlOiAnc3dhcCcsIHZhbHVlTm9ybTogYVtpXSAvIHNlbGYubWF4VmFsIH07XG4gICAgICAgICAgfVxuICAgICAgICAgIGkrKztcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgaWYgKGkgIT09IGhpKSB7XG4gICAgICAgIGNvbnN0IHRtcCA9IGFbaV07XG4gICAgICAgIGFbaV0gPSBhW2hpXTtcbiAgICAgICAgYVtoaV0gPSB0bXA7XG4gICAgICAgIHNlbGYuc3dhcHMrKztcbiAgICAgICAgc2VsZi5zd2FwQSA9IGk7XG4gICAgICAgIHNlbGYuc3dhcEIgPSBoaTtcbiAgICAgICAgc2VsZi5waXZvdEluZGV4ID0gaTtcbiAgICAgICAgeWllbGQgeyB0eXBlOiAnc3dhcCcsIHZhbHVlTm9ybTogYVtpXSAvIHNlbGYubWF4VmFsIH07XG4gICAgICB9XG4gICAgICBzZXR0bGVkKys7XG4gICAgICBzZWxmLnNvcnRlZENvdW50ID0gTWF0aC5taW4obiwgc2V0dGxlZCk7XG4gICAgICBzZWxmLnBpdm90SW5kZXggPSAtMTtcbiAgICAgIHlpZWxkKiBxdWlja1JlYyhsbywgaSAtIDEpO1xuICAgICAgeWllbGQqIHF1aWNrUmVjKGkgKyAxLCBoaSk7XG4gICAgfVxuXG4gICAgeWllbGQqIHF1aWNrUmVjKDAsIG4gLSAxKTtcbiAgICB0aGlzLnNvcnRlZENvdW50ID0gbjtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgQWxnb0lkLCBNYW51YWxQaGFzZSwgTWFudWFsUHJvbXB0LCBNYW51YWxTbmFwc2hvdCB9IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB7IGdlbmVyYXRlRGF0YXNldCB9IGZyb20gJy4vcmFjZUVuZ2luZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIE1hbnVhbEFjdGlvblJlc3VsdCB7XG4gIG9rOiBib29sZWFuO1xuICBzZng6ICdjb21wYXJlJyB8ICdzd2FwJyB8ICdzcGxpdCcgfCAncGl2b3QnIHwgJ3R1cmJvJyB8ICdjb21wbGV0ZScgfCAnZXJyb3InO1xuICBwb2ludHM6IG51bWJlcjtcbiAgcnVzaERlbHRhOiBudW1iZXI7XG4gIG1lc3NhZ2U/OiBzdHJpbmc7XG4gIGNvbXBsZXRlZD86IGJvb2xlYW47XG4gIGVhcm5lZFR1cmJvPzogYm9vbGVhbjtcbn1cblxuaW50ZXJmYWNlIE1lcmdlVGFzayB7XG4gIGtpbmQ6ICdzcGxpdCcgfCAnbWVyZ2UnO1xuICBsbzogbnVtYmVyO1xuICBoaTogbnVtYmVyO1xuICBtaWQ6IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIFF1aWNrUmFuZ2Uge1xuICBsbzogbnVtYmVyO1xuICBoaTogbnVtYmVyO1xufVxuXG5leHBvcnQgY2xhc3MgTWFudWFsU29ydEVuZ2luZSB7XG4gIHB1YmxpYyBhbGdvOiBBbGdvSWQ7XG4gIHB1YmxpYyBuOiBudW1iZXI7XG4gIHB1YmxpYyB2YWx1ZXM6IG51bWJlcltdID0gW107XG4gIHB1YmxpYyBwaGFzZTogTWFudWFsUGhhc2UgPSAnYnViYmxlX2NvbXBhcmUnO1xuICBwdWJsaWMgY29tcGFyaXNvbnMgPSAwO1xuICBwdWJsaWMgc3dhcHMgPSAwO1xuICBwdWJsaWMgbWlzdGFrZXMgPSAwO1xuICBwdWJsaWMgc3RlcHNEb25lID0gMDtcbiAgcHVibGljIHN0cmVhayA9IDA7XG4gIHB1YmxpYyB0dXJib0NoYXJnZXMgPSAzO1xuXG4gIC8vIEJ1YmJsZSBzdGF0ZVxuICBwcml2YXRlIGJQYXNzID0gMDtcbiAgcHJpdmF0ZSBiSWR4ID0gMDtcbiAgcHJpdmF0ZSBiU3dhcHBlZEluUGFzcyA9IGZhbHNlO1xuXG4gIC8vIEluc2VydGlvbiBzdGF0ZVxuICBwcml2YXRlIGluc0lkeCA9IDE7XG4gIHByaXZhdGUgaW5zSGVsZFZhbCA9IDA7XG5cbiAgLy8gTWVyZ2Ugc3RhdGVcbiAgcHJpdmF0ZSBtZXJnZVF1ZXVlOiBNZXJnZVRhc2tbXSA9IFtdO1xuICBwcml2YXRlIGN1cnJlbnRNZXJnZTogTWVyZ2VUYXNrIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbWVyZ2VMZWZ0QXJyOiBudW1iZXJbXSA9IFtdO1xuICBwcml2YXRlIG1lcmdlUmlnaHRBcnI6IG51bWJlcltdID0gW107XG4gIHByaXZhdGUgbWVyZ2VMZWZ0UHRyID0gMDtcbiAgcHJpdmF0ZSBtZXJnZVJpZ2h0UHRyID0gMDtcbiAgcHJpdmF0ZSBtZXJnZU91dEFycjogbnVtYmVyW10gPSBbXTtcbiAgcHJpdmF0ZSB0b3RhbE1lcmdlVGFza3MgPSAxO1xuICBwcml2YXRlIGRvbmVNZXJnZVRhc2tzID0gMDtcblxuICAvLyBRdWljayBzdGF0ZVxuICBwcml2YXRlIHF1aWNrU3RhY2s6IFF1aWNrUmFuZ2VbXSA9IFtdO1xuICBwcml2YXRlIHF1aWNrQWN0aXZlOiBRdWlja1JhbmdlIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcXVpY2tQaXZvdElkeCA9IC0xO1xuICBwcml2YXRlIHF1aWNrUGl2b3RWYWw6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHF1aWNrU2NhbklkeCA9IC0xO1xuICBwcml2YXRlIHF1aWNrTGVmdEFycjogbnVtYmVyW10gPSBbXTtcbiAgcHJpdmF0ZSBxdWlja1JpZ2h0QXJyOiBudW1iZXJbXSA9IFtdO1xuICBwcml2YXRlIHF1aWNrU2V0dGxlZDogU2V0PG51bWJlcj4gPSBuZXcgU2V0KCk7XG5cbiAgY29uc3RydWN0b3IoYWxnbzogQWxnb0lkID0gJ2J1YmJsZScsIG4gPSA4KSB7XG4gICAgdGhpcy5hbGdvID0gYWxnbztcbiAgICB0aGlzLm4gPSBuO1xuICAgIHRoaXMucmVzZXQoYWxnbywgbik7XG4gIH1cblxuICBwdWJsaWMgcmVzZXQoYWxnbzogQWxnb0lkID0gdGhpcy5hbGdvLCBuOiBudW1iZXIgPSB0aGlzLm4pOiB2b2lkIHtcbiAgICB0aGlzLmFsZ28gPSBhbGdvO1xuICAgIHRoaXMubiA9IG47XG4gICAgdGhpcy52YWx1ZXMgPSBnZW5lcmF0ZURhdGFzZXQobiwgJ3JhbmRvbScpO1xuICAgIC8vIEVuc3VyZSBub3QgYWxyZWFkeSBzb3J0ZWRcbiAgICBpZiAodGhpcy5pc1NvcnRlZCh0aGlzLnZhbHVlcykpIHtcbiAgICAgIGNvbnN0IHQgPSB0aGlzLnZhbHVlc1swXTtcbiAgICAgIHRoaXMudmFsdWVzWzBdID0gdGhpcy52YWx1ZXNbbiAtIDFdO1xuICAgICAgdGhpcy52YWx1ZXNbbiAtIDFdID0gdDtcbiAgICB9XG4gICAgdGhpcy5jb21wYXJpc29ucyA9IDA7XG4gICAgdGhpcy5zd2FwcyA9IDA7XG4gICAgdGhpcy5taXN0YWtlcyA9IDA7XG4gICAgdGhpcy5zdGVwc0RvbmUgPSAwO1xuICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICB0aGlzLnR1cmJvQ2hhcmdlcyA9IDM7XG5cbiAgICB0aGlzLmJQYXNzID0gMDtcbiAgICB0aGlzLmJJZHggPSAwO1xuICAgIHRoaXMuYlN3YXBwZWRJblBhc3MgPSBmYWxzZTtcblxuICAgIHRoaXMuaW5zSWR4ID0gMTtcbiAgICB0aGlzLmluc0hlbGRWYWwgPSB0aGlzLnZhbHVlc1sxXTtcblxuICAgIHRoaXMubWVyZ2VRdWV1ZSA9IFtdO1xuICAgIHRoaXMuY3VycmVudE1lcmdlID0gbnVsbDtcbiAgICB0aGlzLm1lcmdlTGVmdEFyciA9IFtdO1xuICAgIHRoaXMubWVyZ2VSaWdodEFyciA9IFtdO1xuICAgIHRoaXMubWVyZ2VMZWZ0UHRyID0gMDtcbiAgICB0aGlzLm1lcmdlUmlnaHRQdHIgPSAwO1xuICAgIHRoaXMubWVyZ2VPdXRBcnIgPSBbXTtcbiAgICB0aGlzLmRvbmVNZXJnZVRhc2tzID0gMDtcblxuICAgIHRoaXMucXVpY2tTdGFjayA9IFtdO1xuICAgIHRoaXMucXVpY2tBY3RpdmUgPSBudWxsO1xuICAgIHRoaXMucXVpY2tQaXZvdElkeCA9IC0xO1xuICAgIHRoaXMucXVpY2tQaXZvdFZhbCA9IG51bGw7XG4gICAgdGhpcy5xdWlja1NjYW5JZHggPSAtMTtcbiAgICB0aGlzLnF1aWNrTGVmdEFyciA9IFtdO1xuICAgIHRoaXMucXVpY2tSaWdodEFyciA9IFtdO1xuICAgIHRoaXMucXVpY2tTZXR0bGVkID0gbmV3IFNldCgpO1xuXG4gICAgaWYgKGFsZ28gPT09ICdidWJibGUnKSB7XG4gICAgICB0aGlzLnBoYXNlID0gJ2J1YmJsZV9jb21wYXJlJztcbiAgICB9IGVsc2UgaWYgKGFsZ28gPT09ICdpbnNlcnRpb24nKSB7XG4gICAgICB0aGlzLnBoYXNlID0gJ2luc2VydGlvbl9wbGFjZSc7XG4gICAgICB0aGlzLmluc0lkeCA9IDE7XG4gICAgICB0aGlzLmluc0hlbGRWYWwgPSB0aGlzLnZhbHVlc1sxXTtcbiAgICB9IGVsc2UgaWYgKGFsZ28gPT09ICdtZXJnZScpIHtcbiAgICAgIC8vIEJ1aWxkIGEgY2xlYW4gZGl2aWRlLWFuZC1jb25xdWVyIHRhc2sgcXVldWU6XG4gICAgICAvLyBTaG93IHRvcC1sZXZlbCBzcGxpdHMgZmlyc3QgKGJyZWFkdGgtZmlyc3QgZm9yIHRvcCAyIGxldmVscyksIHRoZW4gYm90dG9tLXVwIG1lcmdlcyFcbiAgICAgIGNvbnN0IHNwbGl0czogTWVyZ2VUYXNrW10gPSBbXTtcbiAgICAgIGNvbnN0IG1lcmdlczogTWVyZ2VUYXNrW10gPSBbXTtcbiAgICAgIGNvbnN0IGJ1aWxkID0gKGxvOiBudW1iZXIsIGhpOiBudW1iZXIsIGRlcHRoOiBudW1iZXIpOiB2b2lkID0+IHtcbiAgICAgICAgaWYgKGxvID49IGhpKSByZXR1cm47XG4gICAgICAgIGNvbnN0IG1pZCA9IChsbyArIGhpKSA+PiAxO1xuICAgICAgICBpZiAoZGVwdGggPCAyICYmIGhpIC0gbG8gPj0gMikge1xuICAgICAgICAgIHNwbGl0cy5wdXNoKHsga2luZDogJ3NwbGl0JywgbG8sIGhpLCBtaWQgfSk7XG4gICAgICAgIH1cbiAgICAgICAgYnVpbGQobG8sIG1pZCwgZGVwdGggKyAxKTtcbiAgICAgICAgYnVpbGQobWlkICsgMSwgaGksIGRlcHRoICsgMSk7XG4gICAgICAgIG1lcmdlcy5wdXNoKHsga2luZDogJ21lcmdlJywgbG8sIGhpLCBtaWQgfSk7XG4gICAgICB9O1xuICAgICAgYnVpbGQoMCwgbiAtIDEsIDApO1xuICAgICAgLy8gT3JkZXIgc3BsaXRzIHRvcC1kb3duIGJ5IHNpemUgZGVzY2VuZGluZ1xuICAgICAgc3BsaXRzLnNvcnQoKGEsIGIpID0+IChiLmhpIC0gYi5sbykgLSAoYS5oaSAtIGEubG8pKTtcbiAgICAgIHRoaXMubWVyZ2VRdWV1ZSA9IFsuLi5zcGxpdHMsIC4uLm1lcmdlc107XG4gICAgICB0aGlzLnRvdGFsTWVyZ2VUYXNrcyA9IE1hdGgubWF4KDEsIHRoaXMubWVyZ2VRdWV1ZS5sZW5ndGgpO1xuICAgICAgdGhpcy5hZHZhbmNlTWVyZ2VUYXNrKCk7XG4gICAgfSBlbHNlIGlmIChhbGdvID09PSAncXVpY2snKSB7XG4gICAgICB0aGlzLnF1aWNrU3RhY2sgPSBbeyBsbzogMCwgaGk6IG4gLSAxIH1dO1xuICAgICAgdGhpcy5hZHZhbmNlUXVpY2tSYW5nZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaXNTb3J0ZWQoYXJyOiBudW1iZXJbXSk6IGJvb2xlYW4ge1xuICAgIGZvciAobGV0IGkgPSAxOyBpIDwgYXJyLmxlbmd0aDsgaSsrKSB7XG4gICAgICBpZiAoYXJyW2kgLSAxXSA+IGFycltpXSkgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHByaXZhdGUgaXNDb21wbGV0ZSgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5waGFzZSA9PT0gJ2NvbXBsZXRlJztcbiAgfVxuXG4gIHByaXZhdGUgY3VycmVudFBoYXNlKCk6IE1hbnVhbFBoYXNlIHtcbiAgICByZXR1cm4gdGhpcy5waGFzZTtcbiAgfVxuXG4gIC8vIC0tLS0gQnViYmxlIEFjdGlvbnMgLS0tLVxuICBwdWJsaWMgaGFuZGxlQnViYmxlQ2hvaWNlKHNob3VsZFN3YXA6IGJvb2xlYW4pOiBNYW51YWxBY3Rpb25SZXN1bHQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAnYnViYmxlX2NvbXBhcmUnKSByZXR1cm4gdGhpcy5lcnIoJ05vdCBpbiBCdWJibGUgY29tcGFyZSBwaGFzZScpO1xuICAgIGNvbnN0IGEgPSB0aGlzLnZhbHVlc1t0aGlzLmJJZHhdO1xuICAgIGNvbnN0IGIgPSB0aGlzLnZhbHVlc1t0aGlzLmJJZHggKyAxXTtcbiAgICBjb25zdCBuZWVkc1N3YXAgPSBhID4gYjtcblxuICAgIGlmIChzaG91bGRTd2FwICE9PSBuZWVkc1N3YXApIHtcbiAgICAgIHRoaXMubWlzdGFrZXMrKztcbiAgICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIG9rOiBmYWxzZSxcbiAgICAgICAgc2Z4OiAnZXJyb3InLFxuICAgICAgICBwb2ludHM6IDAsXG4gICAgICAgIHJ1c2hEZWx0YTogLTYsXG4gICAgICAgIG1lc3NhZ2U6IG5lZWRzU3dhcCA/IGAke2F9ID4gJHtifSBcdTIwMTQgU1dBUCB0aGVtIWAgOiBgJHthfSBcdTIyNjQgJHtifSBcdTIwMTQgYWxyZWFkeSBvcmRlcmVkLCBLRUVQIWAsXG4gICAgICB9O1xuICAgIH1cblxuICAgIHRoaXMuY29tcGFyaXNvbnMrKztcbiAgICB0aGlzLnN0ZXBzRG9uZSsrO1xuICAgIHRoaXMuc3RyZWFrKys7XG4gICAgbGV0IHNmeDogTWFudWFsQWN0aW9uUmVzdWx0WydzZngnXSA9ICdjb21wYXJlJztcbiAgICBpZiAobmVlZHNTd2FwKSB7XG4gICAgICB0aGlzLnZhbHVlc1t0aGlzLmJJZHhdID0gYjtcbiAgICAgIHRoaXMudmFsdWVzW3RoaXMuYklkeCArIDFdID0gYTtcbiAgICAgIHRoaXMuc3dhcHMrKztcbiAgICAgIHRoaXMuYlN3YXBwZWRJblBhc3MgPSB0cnVlO1xuICAgICAgc2Z4ID0gJ3N3YXAnO1xuICAgIH1cblxuICAgIGNvbnN0IGVhcm5lZFR1cmJvID0gdGhpcy5jaGVja1N0cmVha1R1cmJvKCk7XG5cbiAgICAvLyBBZHZhbmNlIHBhaXJcbiAgICB0aGlzLmJJZHgrKztcbiAgICBpZiAodGhpcy5iSWR4ID49IHRoaXMubiAtIDEgLSB0aGlzLmJQYXNzKSB7XG4gICAgICBpZiAoIXRoaXMuYlN3YXBwZWRJblBhc3MgfHwgdGhpcy5iUGFzcyA+PSB0aGlzLm4gLSAyIHx8IHRoaXMuaXNTb3J0ZWQodGhpcy52YWx1ZXMpKSB7XG4gICAgICAgIHRoaXMucGhhc2UgPSAnY29tcGxldGUnO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgIG9rOiB0cnVlLFxuICAgICAgICAgIHNmeDogJ2NvbXBsZXRlJyxcbiAgICAgICAgICBwb2ludHM6IDI1MCxcbiAgICAgICAgICBydXNoRGVsdGE6IDE0LFxuICAgICAgICAgIGNvbXBsZXRlZDogdHJ1ZSxcbiAgICAgICAgICBlYXJuZWRUdXJibyxcbiAgICAgICAgICBtZXNzYWdlOiAnQlVCQkxFIFNPUlQgQ09NUExFVEUhJyxcbiAgICAgICAgfTtcbiAgICAgIH1cbiAgICAgIHRoaXMuYlBhc3MrKztcbiAgICAgIHRoaXMuYklkeCA9IDA7XG4gICAgICB0aGlzLmJTd2FwcGVkSW5QYXNzID0gZmFsc2U7XG4gICAgfVxuXG4gICAgcmV0dXJuIHtcbiAgICAgIG9rOiB0cnVlLFxuICAgICAgc2Z4LFxuICAgICAgcG9pbnRzOiBuZWVkc1N3YXAgPyA5MCA6IDY1LFxuICAgICAgcnVzaERlbHRhOiA3LFxuICAgICAgZWFybmVkVHVyYm8sXG4gICAgICBtZXNzYWdlOiBuZWVkc1N3YXAgPyBgU3dhcHBlZCAke2F9IFx1MjE5NCAke2J9YCA6IGBLZXB0ICR7YX0gXHUyMjY0ICR7Yn1gLFxuICAgIH07XG4gIH1cblxuICAvLyAtLS0tIEluc2VydGlvbiBBY3Rpb25zIC0tLS1cbiAgcHVibGljIGhhbmRsZUluc2VydGlvblNsb3Qoc2xvdEluZGV4OiBudW1iZXIpOiBNYW51YWxBY3Rpb25SZXN1bHQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAnaW5zZXJ0aW9uX3BsYWNlJykgcmV0dXJuIHRoaXMuZXJyKCdOb3QgaW4gSW5zZXJ0aW9uIHBoYXNlJyk7XG4gICAgY29uc3QgdmFsID0gdGhpcy5pbnNIZWxkVmFsO1xuICAgIC8vIENvcnJlY3Qgc2xvdCBpcyB0aGUgZmlyc3QgaW5kZXggayBpbiBbMC4uaW5zSWR4XSB3aGVyZSAoayA9PT0gaW5zSWR4IHx8IHZhbHVlc1trXSA+IHZhbClcbiAgICBsZXQgY29ycmVjdFNsb3QgPSB0aGlzLmluc0lkeDtcbiAgICBmb3IgKGxldCBrID0gMDsgayA8IHRoaXMuaW5zSWR4OyBrKyspIHtcbiAgICAgIGlmICh0aGlzLnZhbHVlc1trXSA+IHZhbCkge1xuICAgICAgICBjb3JyZWN0U2xvdCA9IGs7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmIChzbG90SW5kZXggIT09IGNvcnJlY3RTbG90KSB7XG4gICAgICB0aGlzLm1pc3Rha2VzKys7XG4gICAgICB0aGlzLnN0cmVhayA9IDA7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBvazogZmFsc2UsXG4gICAgICAgIHNmeDogJ2Vycm9yJyxcbiAgICAgICAgcG9pbnRzOiAwLFxuICAgICAgICBydXNoRGVsdGE6IC02LFxuICAgICAgICBtZXNzYWdlOiBgUGxhY2UgWyR7dmFsfV0gaW4gc29ydGVkIG9yZGVyIGluc2lkZSB0aGUgbGVmdCBzdWJhcnJheSFgLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICAvLyBDb3VudCBjb21wYXJpc29ucyAmIHNoaWZ0c1xuICAgIGNvbnN0IHNoaWZ0cyA9IHRoaXMuaW5zSWR4IC0gY29ycmVjdFNsb3Q7XG4gICAgdGhpcy5jb21wYXJpc29ucyArPSBNYXRoLm1pbih0aGlzLmluc0lkeCwgc2hpZnRzICsgMSk7XG4gICAgdGhpcy5zd2FwcyArPSBzaGlmdHM7XG5cbiAgICAvLyBQZXJmb3JtIGluc2VydGlvblxuICAgIGZvciAobGV0IGsgPSB0aGlzLmluc0lkeDsgayA+IGNvcnJlY3RTbG90OyBrLS0pIHtcbiAgICAgIHRoaXMudmFsdWVzW2tdID0gdGhpcy52YWx1ZXNbayAtIDFdO1xuICAgIH1cbiAgICB0aGlzLnZhbHVlc1tjb3JyZWN0U2xvdF0gPSB2YWw7XG5cbiAgICB0aGlzLnN0ZXBzRG9uZSsrO1xuICAgIHRoaXMuc3RyZWFrKys7XG4gICAgY29uc3QgZWFybmVkVHVyYm8gPSB0aGlzLmNoZWNrU3RyZWFrVHVyYm8oKTtcblxuICAgIHRoaXMuaW5zSWR4Kys7XG4gICAgaWYgKHRoaXMuaW5zSWR4ID49IHRoaXMubikge1xuICAgICAgdGhpcy5waGFzZSA9ICdjb21wbGV0ZSc7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBvazogdHJ1ZSxcbiAgICAgICAgc2Z4OiAnY29tcGxldGUnLFxuICAgICAgICBwb2ludHM6IDMwMCxcbiAgICAgICAgcnVzaERlbHRhOiAxNixcbiAgICAgICAgY29tcGxldGVkOiB0cnVlLFxuICAgICAgICBlYXJuZWRUdXJibyxcbiAgICAgICAgbWVzc2FnZTogJ0lOU0VSVElPTiBTT1JUIENPTVBMRVRFIScsXG4gICAgICB9O1xuICAgIH1cblxuICAgIHRoaXMuaW5zSGVsZFZhbCA9IHRoaXMudmFsdWVzW3RoaXMuaW5zSWR4XTtcbiAgICByZXR1cm4ge1xuICAgICAgb2s6IHRydWUsXG4gICAgICBzZng6ICdzd2FwJyxcbiAgICAgIHBvaW50czogMTIwLFxuICAgICAgcnVzaERlbHRhOiAxMSxcbiAgICAgIGVhcm5lZFR1cmJvLFxuICAgICAgbWVzc2FnZTogYEluc2VydGVkIFske3ZhbH1dIGF0IHNsb3QgJHtjb3JyZWN0U2xvdCArIDF9YCxcbiAgICB9O1xuICB9XG5cbiAgLy8gLS0tLSBNZXJnZSBBY3Rpb25zIC0tLS1cbiAgcHJpdmF0ZSBhZHZhbmNlTWVyZ2VUYXNrKCk6IHZvaWQge1xuICAgIGNvbnN0IG5leHQgPSB0aGlzLm1lcmdlUXVldWUuc2hpZnQoKSA/PyBudWxsO1xuICAgIHRoaXMuY3VycmVudE1lcmdlID0gbmV4dDtcbiAgICBpZiAoIW5leHQpIHtcbiAgICAgIHRoaXMucGhhc2UgPSAnY29tcGxldGUnO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAobmV4dC5raW5kID09PSAnc3BsaXQnKSB7XG4gICAgICB0aGlzLnBoYXNlID0gJ21lcmdlX3NwbGl0JztcbiAgICAgIHRoaXMubWVyZ2VMZWZ0QXJyID0gW107XG4gICAgICB0aGlzLm1lcmdlUmlnaHRBcnIgPSBbXTtcbiAgICAgIHRoaXMubWVyZ2VPdXRBcnIgPSBbXTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5waGFzZSA9ICdtZXJnZV9waWNrJztcbiAgICAgIHRoaXMubWVyZ2VMZWZ0QXJyID0gdGhpcy52YWx1ZXMuc2xpY2UobmV4dC5sbywgbmV4dC5taWQgKyAxKTtcbiAgICAgIHRoaXMubWVyZ2VSaWdodEFyciA9IHRoaXMudmFsdWVzLnNsaWNlKG5leHQubWlkICsgMSwgbmV4dC5oaSArIDEpO1xuICAgICAgdGhpcy5tZXJnZUxlZnRQdHIgPSAwO1xuICAgICAgdGhpcy5tZXJnZVJpZ2h0UHRyID0gMDtcbiAgICAgIHRoaXMubWVyZ2VPdXRBcnIgPSBbXTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgaGFuZGxlTWVyZ2VTcGxpdCgpOiBNYW51YWxBY3Rpb25SZXN1bHQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAnbWVyZ2Vfc3BsaXQnIHx8ICF0aGlzLmN1cnJlbnRNZXJnZSkge1xuICAgICAgcmV0dXJuIHRoaXMuZXJyKCdOb3QgaW4gTWVyZ2UgU3BsaXQgcGhhc2UnKTtcbiAgICB9XG4gICAgY29uc3QgeyBsbywgbWlkLCBoaSB9ID0gdGhpcy5jdXJyZW50TWVyZ2U7XG4gICAgdGhpcy5zdGVwc0RvbmUrKztcbiAgICB0aGlzLnN0cmVhaysrO1xuICAgIHRoaXMuZG9uZU1lcmdlVGFza3MrKztcbiAgICBjb25zdCBlYXJuZWRUdXJibyA9IHRoaXMuY2hlY2tTdHJlYWtUdXJibygpO1xuICAgIHRoaXMuYWR2YW5jZU1lcmdlVGFzaygpO1xuICAgIHJldHVybiB7XG4gICAgICBvazogdHJ1ZSxcbiAgICAgIHNmeDogJ3NwbGl0JyxcbiAgICAgIHBvaW50czogMTMwLFxuICAgICAgcnVzaERlbHRhOiAxMixcbiAgICAgIGVhcm5lZFR1cmJvLFxuICAgICAgbWVzc2FnZTogYFNwbGl0IFske2xvICsgMX0uLiR7aGkgKyAxfV0gXHUyMTkyIFske2xvICsgMX0uLiR7bWlkICsgMX1dIHwgWyR7bWlkICsgMn0uLiR7aGkgKyAxfV1gLFxuICAgIH07XG4gIH1cblxuICBwdWJsaWMgaGFuZGxlTWVyZ2VQaWNrKHNpZGU6ICdsZWZ0JyB8ICdyaWdodCcpOiBNYW51YWxBY3Rpb25SZXN1bHQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAnbWVyZ2VfcGljaycgfHwgIXRoaXMuY3VycmVudE1lcmdlKSB7XG4gICAgICByZXR1cm4gdGhpcy5lcnIoJ05vdCBpbiBNZXJnZSBQaWNrIHBoYXNlJyk7XG4gICAgfVxuICAgIGNvbnN0IGxlZnRBdmFpbCA9IHRoaXMubWVyZ2VMZWZ0UHRyIDwgdGhpcy5tZXJnZUxlZnRBcnIubGVuZ3RoO1xuICAgIGNvbnN0IHJpZ2h0QXZhaWwgPSB0aGlzLm1lcmdlUmlnaHRQdHIgPCB0aGlzLm1lcmdlUmlnaHRBcnIubGVuZ3RoO1xuICAgIGNvbnN0IGxlZnRWYWwgPSBsZWZ0QXZhaWwgPyB0aGlzLm1lcmdlTGVmdEFyclt0aGlzLm1lcmdlTGVmdFB0cl0gOiBJbmZpbml0eTtcbiAgICBjb25zdCByaWdodFZhbCA9IHJpZ2h0QXZhaWwgPyB0aGlzLm1lcmdlUmlnaHRBcnJbdGhpcy5tZXJnZVJpZ2h0UHRyXSA6IEluZmluaXR5O1xuXG4gICAgY29uc3QgY29ycmVjdFNpZGU6ICdsZWZ0JyB8ICdyaWdodCcgPSBsZWZ0VmFsIDw9IHJpZ2h0VmFsID8gJ2xlZnQnIDogJ3JpZ2h0JztcbiAgICBpZiAoc2lkZSAhPT0gY29ycmVjdFNpZGUpIHtcbiAgICAgIHRoaXMubWlzdGFrZXMrKztcbiAgICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIG9rOiBmYWxzZSxcbiAgICAgICAgc2Z4OiAnZXJyb3InLFxuICAgICAgICBwb2ludHM6IDAsXG4gICAgICAgIHJ1c2hEZWx0YTogLTYsXG4gICAgICAgIG1lc3NhZ2U6IGBQaWNrIHRoZSBTTUFMTEVSIGZyb250IGNyYXRlICgke01hdGgubWluKGxlZnRWYWwsIHJpZ2h0VmFsKX0pIWAsXG4gICAgICB9O1xuICAgIH1cblxuICAgIGlmIChsZWZ0QXZhaWwgJiYgcmlnaHRBdmFpbCkgdGhpcy5jb21wYXJpc29ucysrO1xuICAgIGNvbnN0IHBpY2tlZCA9IHNpZGUgPT09ICdsZWZ0JyA/IHRoaXMubWVyZ2VMZWZ0QXJyW3RoaXMubWVyZ2VMZWZ0UHRyKytdIDogdGhpcy5tZXJnZVJpZ2h0QXJyW3RoaXMubWVyZ2VSaWdodFB0cisrXTtcbiAgICB0aGlzLm1lcmdlT3V0QXJyLnB1c2gocGlja2VkKTtcbiAgICB0aGlzLnN3YXBzKys7XG5cbiAgICAvLyBBdXRvLWRyYWluIGlmIG9ubHkgb25lIHNpZGUgcmVtYWlucyBzbyBtYW51YWwgbWVyZ2Ugc3RheXMgc25hcHB5IVxuICAgIHdoaWxlICh0aGlzLm1lcmdlTGVmdFB0ciA8IHRoaXMubWVyZ2VMZWZ0QXJyLmxlbmd0aCAmJiB0aGlzLm1lcmdlUmlnaHRQdHIgPj0gdGhpcy5tZXJnZVJpZ2h0QXJyLmxlbmd0aCkge1xuICAgICAgdGhpcy5tZXJnZU91dEFyci5wdXNoKHRoaXMubWVyZ2VMZWZ0QXJyW3RoaXMubWVyZ2VMZWZ0UHRyKytdKTtcbiAgICAgIHRoaXMuc3dhcHMrKztcbiAgICB9XG4gICAgd2hpbGUgKHRoaXMubWVyZ2VSaWdodFB0ciA8IHRoaXMubWVyZ2VSaWdodEFyci5sZW5ndGggJiYgdGhpcy5tZXJnZUxlZnRQdHIgPj0gdGhpcy5tZXJnZUxlZnRBcnIubGVuZ3RoKSB7XG4gICAgICB0aGlzLm1lcmdlT3V0QXJyLnB1c2godGhpcy5tZXJnZVJpZ2h0QXJyW3RoaXMubWVyZ2VSaWdodFB0cisrXSk7XG4gICAgICB0aGlzLnN3YXBzKys7XG4gICAgfVxuXG4gICAgdGhpcy5zdGVwc0RvbmUrKztcbiAgICB0aGlzLnN0cmVhaysrO1xuICAgIGNvbnN0IGVhcm5lZFR1cmJvID0gdGhpcy5jaGVja1N0cmVha1R1cmJvKCk7XG5cbiAgICAvLyBDaGVjayBpZiB0aGlzIG1lcmdlIHRhc2sgaXMgZmluaXNoZWRcbiAgICBpZiAodGhpcy5tZXJnZUxlZnRQdHIgPj0gdGhpcy5tZXJnZUxlZnRBcnIubGVuZ3RoICYmIHRoaXMubWVyZ2VSaWdodFB0ciA+PSB0aGlzLm1lcmdlUmlnaHRBcnIubGVuZ3RoKSB7XG4gICAgICBmb3IgKGxldCBrID0gMDsgayA8IHRoaXMubWVyZ2VPdXRBcnIubGVuZ3RoOyBrKyspIHtcbiAgICAgICAgdGhpcy52YWx1ZXNbdGhpcy5jdXJyZW50TWVyZ2UubG8gKyBrXSA9IHRoaXMubWVyZ2VPdXRBcnJba107XG4gICAgICB9XG4gICAgICB0aGlzLmRvbmVNZXJnZVRhc2tzKys7XG4gICAgICB0aGlzLmFkdmFuY2VNZXJnZVRhc2soKTtcbiAgICAgIGlmICh0aGlzLmlzQ29tcGxldGUoKSkge1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgIG9rOiB0cnVlLFxuICAgICAgICAgIHNmeDogJ2NvbXBsZXRlJyxcbiAgICAgICAgICBwb2ludHM6IDMwMCxcbiAgICAgICAgICBydXNoRGVsdGE6IDE2LFxuICAgICAgICAgIGNvbXBsZXRlZDogdHJ1ZSxcbiAgICAgICAgICBlYXJuZWRUdXJibyxcbiAgICAgICAgICBtZXNzYWdlOiAnTUVSR0UgU09SVCBDT01QTEVURSEnLFxuICAgICAgICB9O1xuICAgICAgfVxuICAgICAgcmV0dXJuIHtcbiAgICAgICAgb2s6IHRydWUsXG4gICAgICAgIHNmeDogJ3N3YXAnLFxuICAgICAgICBwb2ludHM6IDExMCxcbiAgICAgICAgcnVzaERlbHRhOiAxMCxcbiAgICAgICAgZWFybmVkVHVyYm8sXG4gICAgICAgIG1lc3NhZ2U6IGBNZXJnZWQgWyR7cGlja2VkfV0gXHUyMDE0IHN1YmFycmF5IHNvcnRlZCFgLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICByZXR1cm4ge1xuICAgICAgb2s6IHRydWUsXG4gICAgICBzZng6ICdjb21wYXJlJyxcbiAgICAgIHBvaW50czogODUsXG4gICAgICBydXNoRGVsdGE6IDgsXG4gICAgICBlYXJuZWRUdXJibyxcbiAgICAgIG1lc3NhZ2U6IGBNZXJnZWQgWyR7cGlja2VkfV1gLFxuICAgIH07XG4gIH1cblxuICAvLyAtLS0tIFF1aWNrIFNvcnQgQWN0aW9ucyAtLS0tXG4gIHByaXZhdGUgYWR2YW5jZVF1aWNrUmFuZ2UoKTogdm9pZCB7XG4gICAgd2hpbGUgKHRoaXMucXVpY2tTdGFjay5sZW5ndGggPiAwKSB7XG4gICAgICBjb25zdCBuZXh0ID0gdGhpcy5xdWlja1N0YWNrLnBvcCgpITtcbiAgICAgIGlmIChuZXh0LmxvID4gbmV4dC5oaSkgY29udGludWU7XG4gICAgICBpZiAobmV4dC5sbyA9PT0gbmV4dC5oaSkge1xuICAgICAgICB0aGlzLnF1aWNrU2V0dGxlZC5hZGQobmV4dC5sbyk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgdGhpcy5xdWlja0FjdGl2ZSA9IG5leHQ7XG4gICAgICB0aGlzLnF1aWNrUGl2b3RJZHggPSAtMTtcbiAgICAgIHRoaXMucXVpY2tQaXZvdFZhbCA9IG51bGw7XG4gICAgICB0aGlzLnF1aWNrU2NhbklkeCA9IC0xO1xuICAgICAgdGhpcy5xdWlja0xlZnRBcnIgPSBbXTtcbiAgICAgIHRoaXMucXVpY2tSaWdodEFyciA9IFtdO1xuICAgICAgdGhpcy5waGFzZSA9ICdxdWlja19waXZvdCc7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy5uOyBpKyspIHRoaXMucXVpY2tTZXR0bGVkLmFkZChpKTtcbiAgICB0aGlzLnF1aWNrQWN0aXZlID0gbnVsbDtcbiAgICB0aGlzLnBoYXNlID0gJ2NvbXBsZXRlJztcbiAgfVxuXG4gIHB1YmxpYyBoYW5kbGVRdWlja1Bpdm90KGluZGV4OiBudW1iZXIpOiBNYW51YWxBY3Rpb25SZXN1bHQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAncXVpY2tfcGl2b3QnIHx8ICF0aGlzLnF1aWNrQWN0aXZlKSB7XG4gICAgICByZXR1cm4gdGhpcy5lcnIoJ05vdCBpbiBRdWljayBQaXZvdCBwaGFzZScpO1xuICAgIH1cbiAgICBjb25zdCB7IGxvLCBoaSB9ID0gdGhpcy5xdWlja0FjdGl2ZTtcbiAgICBpZiAoaW5kZXggPCBsbyB8fCBpbmRleCA+IGhpKSB7XG4gICAgICB0aGlzLm1pc3Rha2VzKys7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBvazogZmFsc2UsXG4gICAgICAgIHNmeDogJ2Vycm9yJyxcbiAgICAgICAgcG9pbnRzOiAwLFxuICAgICAgICBydXNoRGVsdGE6IC00LFxuICAgICAgICBtZXNzYWdlOiBgU2VsZWN0IGEgcGl2b3QgY3JhdGUgaW5zaWRlIHRoZSBoaWdobGlnaHRlZCByYW5nZSFgLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICAvLyBNb3ZlIGNob3NlbiBwaXZvdCB0byBoaSBmb3IgY2xlYW4gc2Nhbm5pbmcgb2YgW2xvLi5oaS0xXVxuICAgIGlmIChpbmRleCAhPT0gaGkpIHtcbiAgICAgIGNvbnN0IHRtcCA9IHRoaXMudmFsdWVzW2luZGV4XTtcbiAgICAgIHRoaXMudmFsdWVzW2luZGV4XSA9IHRoaXMudmFsdWVzW2hpXTtcbiAgICAgIHRoaXMudmFsdWVzW2hpXSA9IHRtcDtcbiAgICAgIHRoaXMuc3dhcHMrKztcbiAgICB9XG4gICAgdGhpcy5xdWlja1Bpdm90SWR4ID0gaGk7XG4gICAgdGhpcy5xdWlja1Bpdm90VmFsID0gdGhpcy52YWx1ZXNbaGldO1xuICAgIHRoaXMucXVpY2tTY2FuSWR4ID0gbG87XG4gICAgdGhpcy5xdWlja0xlZnRBcnIgPSBbXTtcbiAgICB0aGlzLnF1aWNrUmlnaHRBcnIgPSBbXTtcbiAgICB0aGlzLnBoYXNlID0gJ3F1aWNrX3BhcnRpdGlvbic7XG4gICAgdGhpcy5zdGVwc0RvbmUrKztcbiAgICB0aGlzLnN0cmVhaysrO1xuICAgIGNvbnN0IGVhcm5lZFR1cmJvID0gdGhpcy5jaGVja1N0cmVha1R1cmJvKCk7XG5cbiAgICByZXR1cm4ge1xuICAgICAgb2s6IHRydWUsXG4gICAgICBzZng6ICdwaXZvdCcsXG4gICAgICBwb2ludHM6IDExMCxcbiAgICAgIHJ1c2hEZWx0YTogMTAsXG4gICAgICBlYXJuZWRUdXJibyxcbiAgICAgIG1lc3NhZ2U6IGBMb2NrZWQgUGl2b3QgWyR7dGhpcy5xdWlja1Bpdm90VmFsfV1gLFxuICAgIH07XG4gIH1cblxuICBwdWJsaWMgaGFuZGxlUXVpY2tQYXJ0aXRpb24oc2lkZTogJ2xlZnQnIHwgJ3JpZ2h0Jyk6IE1hbnVhbEFjdGlvblJlc3VsdCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdxdWlja19wYXJ0aXRpb24nIHx8ICF0aGlzLnF1aWNrQWN0aXZlIHx8IHRoaXMucXVpY2tQaXZvdFZhbCA9PT0gbnVsbCkge1xuICAgICAgcmV0dXJuIHRoaXMuZXJyKCdOb3QgaW4gUXVpY2sgUGFydGl0aW9uIHBoYXNlJyk7XG4gICAgfVxuICAgIGNvbnN0IHsgbG8sIGhpIH0gPSB0aGlzLnF1aWNrQWN0aXZlO1xuICAgIGNvbnN0IHZhbCA9IHRoaXMudmFsdWVzW3RoaXMucXVpY2tTY2FuSWR4XTtcbiAgICBjb25zdCBjb3JyZWN0U2lkZTogJ2xlZnQnIHwgJ3JpZ2h0JyA9IHZhbCA8IHRoaXMucXVpY2tQaXZvdFZhbCA/ICdsZWZ0JyA6ICdyaWdodCc7XG5cbiAgICBpZiAoc2lkZSAhPT0gY29ycmVjdFNpZGUpIHtcbiAgICAgIHRoaXMubWlzdGFrZXMrKztcbiAgICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIG9rOiBmYWxzZSxcbiAgICAgICAgc2Z4OiAnZXJyb3InLFxuICAgICAgICBwb2ludHM6IDAsXG4gICAgICAgIHJ1c2hEZWx0YTogLTYsXG4gICAgICAgIG1lc3NhZ2U6XG4gICAgICAgICAgY29ycmVjdFNpZGUgPT09ICdsZWZ0J1xuICAgICAgICAgICAgPyBgWyR7dmFsfV0gPCBQaXZvdCBbJHt0aGlzLnF1aWNrUGl2b3RWYWx9XSBcdTIwMTQgcm91dGUgTEVGVCFgXG4gICAgICAgICAgICA6IGBbJHt2YWx9XSBcdTIyNjUgUGl2b3QgWyR7dGhpcy5xdWlja1Bpdm90VmFsfV0gXHUyMDE0IHJvdXRlIFJJR0hUIWAsXG4gICAgICB9O1xuICAgIH1cblxuICAgIHRoaXMuY29tcGFyaXNvbnMrKztcbiAgICBpZiAoc2lkZSA9PT0gJ2xlZnQnKSB7XG4gICAgICB0aGlzLnF1aWNrTGVmdEFyci5wdXNoKHZhbCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMucXVpY2tSaWdodEFyci5wdXNoKHZhbCk7XG4gICAgfVxuXG4gICAgdGhpcy5xdWlja1NjYW5JZHgrKztcbiAgICB0aGlzLnN0ZXBzRG9uZSsrO1xuICAgIHRoaXMuc3RyZWFrKys7XG4gICAgY29uc3QgZWFybmVkVHVyYm8gPSB0aGlzLmNoZWNrU3RyZWFrVHVyYm8oKTtcblxuICAgIC8vIEZpbmlzaGVkIHBhcnRpdGlvbmluZyB0aGlzIHJhbmdlP1xuICAgIGlmICh0aGlzLnF1aWNrU2NhbklkeCA+PSBoaSkge1xuICAgICAgY29uc3QgcGl2b3RQb3MgPSBsbyArIHRoaXMucXVpY2tMZWZ0QXJyLmxlbmd0aDtcbiAgICAgIGNvbnN0IGNvbWJpbmVkID0gWy4uLnRoaXMucXVpY2tMZWZ0QXJyLCB0aGlzLnF1aWNrUGl2b3RWYWwsIC4uLnRoaXMucXVpY2tSaWdodEFycl07XG4gICAgICBmb3IgKGxldCBrID0gMDsgayA8IGNvbWJpbmVkLmxlbmd0aDsgaysrKSB7XG4gICAgICAgIHRoaXMudmFsdWVzW2xvICsga10gPSBjb21iaW5lZFtrXTtcbiAgICAgIH1cbiAgICAgIHRoaXMuc3dhcHMgKz0gTWF0aC5tYXgoMSwgdGhpcy5xdWlja0xlZnRBcnIubGVuZ3RoKTtcbiAgICAgIHRoaXMucXVpY2tTZXR0bGVkLmFkZChwaXZvdFBvcyk7XG5cbiAgICAgIC8vIFB1c2ggcmlnaHQgdGhlbiBsZWZ0IHNvIGxlZnQgaXMgcG9wcGVkIGZpcnN0XG4gICAgICBpZiAocGl2b3RQb3MgKyAxIDw9IGhpKSB0aGlzLnF1aWNrU3RhY2sucHVzaCh7IGxvOiBwaXZvdFBvcyArIDEsIGhpIH0pO1xuICAgICAgaWYgKGxvIDw9IHBpdm90UG9zIC0gMSkgdGhpcy5xdWlja1N0YWNrLnB1c2goeyBsbywgaGk6IHBpdm90UG9zIC0gMSB9KTtcblxuICAgICAgdGhpcy5hZHZhbmNlUXVpY2tSYW5nZSgpO1xuICAgICAgaWYgKHRoaXMuaXNDb21wbGV0ZSgpKSB7XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgb2s6IHRydWUsXG4gICAgICAgICAgc2Z4OiAnY29tcGxldGUnLFxuICAgICAgICAgIHBvaW50czogMzIwLFxuICAgICAgICAgIHJ1c2hEZWx0YTogMTgsXG4gICAgICAgICAgY29tcGxldGVkOiB0cnVlLFxuICAgICAgICAgIGVhcm5lZFR1cmJvLFxuICAgICAgICAgIG1lc3NhZ2U6ICdRVUlDSyBTT1JUIENPTVBMRVRFIScsXG4gICAgICAgIH07XG4gICAgICB9XG4gICAgICByZXR1cm4ge1xuICAgICAgICBvazogdHJ1ZSxcbiAgICAgICAgc2Z4OiAnc3dhcCcsXG4gICAgICAgIHBvaW50czogMTM1LFxuICAgICAgICBydXNoRGVsdGE6IDEyLFxuICAgICAgICBlYXJuZWRUdXJibyxcbiAgICAgICAgbWVzc2FnZTogYFBhcnRpdGlvbmVkIGFyb3VuZCBbJHt0aGlzLnF1aWNrUGl2b3RWYWx9XSFgLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICByZXR1cm4ge1xuICAgICAgb2s6IHRydWUsXG4gICAgICBzZng6ICdjb21wYXJlJyxcbiAgICAgIHBvaW50czogODUsXG4gICAgICBydXNoRGVsdGE6IDgsXG4gICAgICBlYXJuZWRUdXJibyxcbiAgICAgIG1lc3NhZ2U6IGBSb3V0ZWQgWyR7dmFsfV0gJHtzaWRlLnRvVXBwZXJDYXNlKCl9YCxcbiAgICB9O1xuICB9XG5cbiAgLy8gLS0tLSBUdXJibyBCb29zdGVyIENvbnN1bWFibGUgLS0tLVxuICBwdWJsaWMgYXBwbHlUdXJibygpOiBNYW51YWxBY3Rpb25SZXN1bHQge1xuICAgIGlmICh0aGlzLmlzQ29tcGxldGUoKSkgcmV0dXJuIHRoaXMuZXJyKCdBbHJlYWR5IHNvcnRlZCEnKTtcbiAgICBpZiAodGhpcy50dXJib0NoYXJnZXMgPD0gMCkge1xuICAgICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBzZng6ICdlcnJvcicsIHBvaW50czogMCwgcnVzaERlbHRhOiAwLCBtZXNzYWdlOiAnTm8gVHVyYm8gQm9vc3RlcnMgbGVmdCEnIH07XG4gICAgfVxuICAgIHRoaXMudHVyYm9DaGFyZ2VzLS07XG5cbiAgICBsZXQgbGFzdFJlczogTWFudWFsQWN0aW9uUmVzdWx0ID0ge1xuICAgICAgb2s6IHRydWUsXG4gICAgICBzZng6ICd0dXJibycsXG4gICAgICBwb2ludHM6IDE4MCxcbiAgICAgIHJ1c2hEZWx0YTogMjAsXG4gICAgICBtZXNzYWdlOiAnVFVSQk8gT1ZFUkRSSVZFIScsXG4gICAgfTtcblxuICAgIGNvbnN0IHN0YXJ0UGhhc2UgPSB0aGlzLmN1cnJlbnRQaGFzZSgpO1xuXG4gICAgaWYgKHN0YXJ0UGhhc2UgPT09ICdidWJibGVfY29tcGFyZScpIHtcbiAgICAgIGNvbnN0IHBhc3NUYXJnZXQgPSB0aGlzLmJQYXNzO1xuICAgICAgbGV0IGd1YXJkID0gMDtcbiAgICAgIHdoaWxlICh0aGlzLmN1cnJlbnRQaGFzZSgpID09PSAnYnViYmxlX2NvbXBhcmUnICYmIHRoaXMuYlBhc3MgPT09IHBhc3NUYXJnZXQgJiYgZ3VhcmQrKyA8IHRoaXMubikge1xuICAgICAgICBjb25zdCBuZWVkc1N3YXAgPSB0aGlzLnZhbHVlc1t0aGlzLmJJZHhdID4gdGhpcy52YWx1ZXNbdGhpcy5iSWR4ICsgMV07XG4gICAgICAgIGxhc3RSZXMgPSB0aGlzLmhhbmRsZUJ1YmJsZUNob2ljZShuZWVkc1N3YXApO1xuICAgICAgfVxuICAgICAgY29uc3QgZG9uZSA9IHRoaXMuaXNDb21wbGV0ZSgpO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgLi4ubGFzdFJlcyxcbiAgICAgICAgc2Z4OiBkb25lID8gJ2NvbXBsZXRlJyA6ICd0dXJibycsXG4gICAgICAgIHBvaW50czogMjAwLFxuICAgICAgICBydXNoRGVsdGE6IDIyLFxuICAgICAgICBjb21wbGV0ZWQ6IGRvbmUsXG4gICAgICAgIG1lc3NhZ2U6IGRvbmUgPyAnVFVSQk8gRklOSVNIIScgOiAnVFVSQk8gUEFTUyBDT01QTEVURSEnLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICBpZiAoc3RhcnRQaGFzZSA9PT0gJ2luc2VydGlvbl9wbGFjZScpIHtcbiAgICAgIGNvbnN0IHZhbCA9IHRoaXMuaW5zSGVsZFZhbDtcbiAgICAgIGxldCBjb3JyZWN0U2xvdCA9IHRoaXMuaW5zSWR4O1xuICAgICAgZm9yIChsZXQgayA9IDA7IGsgPCB0aGlzLmluc0lkeDsgaysrKSB7XG4gICAgICAgIGlmICh0aGlzLnZhbHVlc1trXSA+IHZhbCkge1xuICAgICAgICAgIGNvcnJlY3RTbG90ID0gaztcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgbGFzdFJlcyA9IHRoaXMuaGFuZGxlSW5zZXJ0aW9uU2xvdChjb3JyZWN0U2xvdCk7XG4gICAgICBjb25zdCBkb25lID0gdGhpcy5pc0NvbXBsZXRlKCk7XG4gICAgICByZXR1cm4ge1xuICAgICAgICAuLi5sYXN0UmVzLFxuICAgICAgICBzZng6IGRvbmUgPyAnY29tcGxldGUnIDogJ3R1cmJvJyxcbiAgICAgICAgcG9pbnRzOiAyMDAsXG4gICAgICAgIHJ1c2hEZWx0YTogMjAsXG4gICAgICAgIGNvbXBsZXRlZDogZG9uZSxcbiAgICAgICAgbWVzc2FnZTogJ1RVUkJPIElOU0VSVElPTiEnLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICBpZiAoc3RhcnRQaGFzZSA9PT0gJ21lcmdlX3NwbGl0Jykge1xuICAgICAgbGFzdFJlcyA9IHRoaXMuaGFuZGxlTWVyZ2VTcGxpdCgpO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgLi4ubGFzdFJlcyxcbiAgICAgICAgc2Z4OiAndHVyYm8nLFxuICAgICAgICBwb2ludHM6IDIwMCxcbiAgICAgICAgcnVzaERlbHRhOiAyMixcbiAgICAgICAgbWVzc2FnZTogJ1RVUkJPIExBU0VSIFNQTElUIScsXG4gICAgICB9O1xuICAgIH1cblxuICAgIGlmIChzdGFydFBoYXNlID09PSAnbWVyZ2VfcGljaycpIHtcbiAgICAgIGNvbnN0IHRhcmdldFRhc2sgPSB0aGlzLmN1cnJlbnRNZXJnZTtcbiAgICAgIGxldCBndWFyZCA9IDA7XG4gICAgICB3aGlsZSAodGhpcy5jdXJyZW50UGhhc2UoKSA9PT0gJ21lcmdlX3BpY2snICYmIHRoaXMuY3VycmVudE1lcmdlID09PSB0YXJnZXRUYXNrICYmIGd1YXJkKysgPCB0aGlzLm4gKyAyKSB7XG4gICAgICAgIGNvbnN0IGxWYWwgPSB0aGlzLm1lcmdlTGVmdFB0ciA8IHRoaXMubWVyZ2VMZWZ0QXJyLmxlbmd0aCA/IHRoaXMubWVyZ2VMZWZ0QXJyW3RoaXMubWVyZ2VMZWZ0UHRyXSA6IEluZmluaXR5O1xuICAgICAgICBjb25zdCByVmFsID0gdGhpcy5tZXJnZVJpZ2h0UHRyIDwgdGhpcy5tZXJnZVJpZ2h0QXJyLmxlbmd0aCA/IHRoaXMubWVyZ2VSaWdodEFyclt0aGlzLm1lcmdlUmlnaHRQdHJdIDogSW5maW5pdHk7XG4gICAgICAgIGxhc3RSZXMgPSB0aGlzLmhhbmRsZU1lcmdlUGljayhsVmFsIDw9IHJWYWwgPyAnbGVmdCcgOiAncmlnaHQnKTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IGRvbmUgPSB0aGlzLmlzQ29tcGxldGUoKTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIC4uLmxhc3RSZXMsXG4gICAgICAgIHNmeDogZG9uZSA/ICdjb21wbGV0ZScgOiAndHVyYm8nLFxuICAgICAgICBwb2ludHM6IDIyMCxcbiAgICAgICAgcnVzaERlbHRhOiAyMixcbiAgICAgICAgY29tcGxldGVkOiBkb25lLFxuICAgICAgICBtZXNzYWdlOiBkb25lID8gJ1RVUkJPIE1FUkdFIEZJTklTSCEnIDogJ1RVUkJPIE1FUkdFIENPTVBMRVRFIScsXG4gICAgICB9O1xuICAgIH1cblxuICAgIGlmIChzdGFydFBoYXNlID09PSAncXVpY2tfcGl2b3QnICYmIHRoaXMucXVpY2tBY3RpdmUpIHtcbiAgICAgIGNvbnN0IG1pZCA9ICh0aGlzLnF1aWNrQWN0aXZlLmxvICsgdGhpcy5xdWlja0FjdGl2ZS5oaSkgPj4gMTtcbiAgICAgIGxhc3RSZXMgPSB0aGlzLmhhbmRsZVF1aWNrUGl2b3QobWlkKTtcbiAgICAgIGNvbnN0IGFjdGl2ZVJhbmdlID0gdGhpcy5xdWlja0FjdGl2ZTtcbiAgICAgIGxldCBndWFyZCA9IDA7XG4gICAgICB3aGlsZSAodGhpcy5jdXJyZW50UGhhc2UoKSA9PT0gJ3F1aWNrX3BhcnRpdGlvbicgJiYgdGhpcy5xdWlja0FjdGl2ZSA9PT0gYWN0aXZlUmFuZ2UgJiYgZ3VhcmQrKyA8IHRoaXMubiArIDIpIHtcbiAgICAgICAgY29uc3QgdmFsID0gdGhpcy52YWx1ZXNbdGhpcy5xdWlja1NjYW5JZHhdO1xuICAgICAgICBsYXN0UmVzID0gdGhpcy5oYW5kbGVRdWlja1BhcnRpdGlvbih2YWwgPCAodGhpcy5xdWlja1Bpdm90VmFsID8/IDApID8gJ2xlZnQnIDogJ3JpZ2h0Jyk7XG4gICAgICB9XG4gICAgICBjb25zdCBkb25lID0gdGhpcy5pc0NvbXBsZXRlKCk7XG4gICAgICByZXR1cm4ge1xuICAgICAgICAuLi5sYXN0UmVzLFxuICAgICAgICBzZng6IGRvbmUgPyAnY29tcGxldGUnIDogJ3R1cmJvJyxcbiAgICAgICAgcG9pbnRzOiAyMzAsXG4gICAgICAgIHJ1c2hEZWx0YTogMjQsXG4gICAgICAgIGNvbXBsZXRlZDogZG9uZSxcbiAgICAgICAgbWVzc2FnZTogZG9uZSA/ICdUVVJCTyBRVUlDS1NPUlQgRklOSVNIIScgOiAnVFVSQk8gUElWT1QgJiBQQVJUSVRJT04hJyxcbiAgICAgIH07XG4gICAgfVxuXG4gICAgaWYgKHN0YXJ0UGhhc2UgPT09ICdxdWlja19wYXJ0aXRpb24nICYmIHRoaXMucXVpY2tBY3RpdmUpIHtcbiAgICAgIGNvbnN0IGFjdGl2ZVJhbmdlID0gdGhpcy5xdWlja0FjdGl2ZTtcbiAgICAgIGxldCBndWFyZCA9IDA7XG4gICAgICB3aGlsZSAodGhpcy5jdXJyZW50UGhhc2UoKSA9PT0gJ3F1aWNrX3BhcnRpdGlvbicgJiYgdGhpcy5xdWlja0FjdGl2ZSA9PT0gYWN0aXZlUmFuZ2UgJiYgZ3VhcmQrKyA8IHRoaXMubiArIDIpIHtcbiAgICAgICAgY29uc3QgdmFsID0gdGhpcy52YWx1ZXNbdGhpcy5xdWlja1NjYW5JZHhdO1xuICAgICAgICBsYXN0UmVzID0gdGhpcy5oYW5kbGVRdWlja1BhcnRpdGlvbih2YWwgPCAodGhpcy5xdWlja1Bpdm90VmFsID8/IDApID8gJ2xlZnQnIDogJ3JpZ2h0Jyk7XG4gICAgICB9XG4gICAgICBjb25zdCBkb25lID0gdGhpcy5pc0NvbXBsZXRlKCk7XG4gICAgICByZXR1cm4ge1xuICAgICAgICAuLi5sYXN0UmVzLFxuICAgICAgICBzZng6IGRvbmUgPyAnY29tcGxldGUnIDogJ3R1cmJvJyxcbiAgICAgICAgcG9pbnRzOiAyMjAsXG4gICAgICAgIHJ1c2hEZWx0YTogMjIsXG4gICAgICAgIGNvbXBsZXRlZDogZG9uZSxcbiAgICAgICAgbWVzc2FnZTogZG9uZSA/ICdUVVJCTyBRVUlDS1NPUlQgRklOSVNIIScgOiAnVFVSQk8gUEFSVElUSU9OIENPTVBMRVRFIScsXG4gICAgICB9O1xuICAgIH1cblxuICAgIHJldHVybiBsYXN0UmVzO1xuICB9XG5cbiAgcHJpdmF0ZSBjaGVja1N0cmVha1R1cmJvKCk6IGJvb2xlYW4ge1xuICAgIGlmICh0aGlzLnN0cmVhayA+IDAgJiYgdGhpcy5zdHJlYWsgJSA2ID09PSAwICYmIHRoaXMudHVyYm9DaGFyZ2VzIDwgNSkge1xuICAgICAgdGhpcy50dXJib0NoYXJnZXMrKztcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cblxuICBwcml2YXRlIGVycihtc2c6IHN0cmluZyk6IE1hbnVhbEFjdGlvblJlc3VsdCB7XG4gICAgcmV0dXJuIHsgb2s6IGZhbHNlLCBzZng6ICdlcnJvcicsIHBvaW50czogMCwgcnVzaERlbHRhOiAwLCBtZXNzYWdlOiBtc2cgfTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRTbmFwc2hvdCgpOiBNYW51YWxTbmFwc2hvdCB7XG4gICAgY29uc3Qgc29ydGVkSW5kaWNlczogbnVtYmVyW10gPSBbXTtcbiAgICBsZXQgYWN0aXZlSW5kaWNlczogbnVtYmVyW10gPSBbXTtcbiAgICBsZXQgcmFuZ2VTdGFydCA9IDA7XG4gICAgbGV0IHJhbmdlRW5kID0gdGhpcy5uIC0gMTtcbiAgICBsZXQgbWlkSW5kZXggPSAtMTtcbiAgICBsZXQgaGVsZFZhbHVlOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgICBsZXQgaGVsZEluZGV4ID0gLTE7XG4gICAgbGV0IHZhbGlkSW5zZXJ0U2xvdHM6IG51bWJlcltdID0gW107XG4gICAgbGV0IHByb21wdDogTWFudWFsUHJvbXB0O1xuXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdjb21wbGV0ZScpIHtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy5uOyBpKyspIHNvcnRlZEluZGljZXMucHVzaChpKTtcbiAgICAgIHByb21wdCA9IHtcbiAgICAgICAgcGhhc2U6ICdjb21wbGV0ZScsXG4gICAgICAgIGhlYWRsaW5lOiAnQVJSQVkgU09SVEVEIScsXG4gICAgICAgIGhpbnQ6ICdBbGwgY3JhdGVzIHZlcmlmaWVkIGluIGFzY2VuZGluZyBvcmRlci4nLFxuICAgICAgfTtcbiAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdidWJibGVfY29tcGFyZScpIHtcbiAgICAgIGZvciAobGV0IGkgPSB0aGlzLm4gLSB0aGlzLmJQYXNzOyBpIDwgdGhpcy5uOyBpKyspIHNvcnRlZEluZGljZXMucHVzaChpKTtcbiAgICAgIGFjdGl2ZUluZGljZXMgPSBbdGhpcy5iSWR4LCB0aGlzLmJJZHggKyAxXTtcbiAgICAgIHJhbmdlU3RhcnQgPSAwO1xuICAgICAgcmFuZ2VFbmQgPSB0aGlzLm4gLSAxIC0gdGhpcy5iUGFzcztcbiAgICAgIGNvbnN0IGEgPSB0aGlzLnZhbHVlc1t0aGlzLmJJZHhdO1xuICAgICAgY29uc3QgYiA9IHRoaXMudmFsdWVzW3RoaXMuYklkeCArIDFdO1xuICAgICAgcHJvbXB0ID0ge1xuICAgICAgICBwaGFzZTogJ2J1YmJsZV9jb21wYXJlJyxcbiAgICAgICAgaGVhZGxpbmU6IGBDT01QQVJFIFske2F9XSB2cyBbJHtifV1gLFxuICAgICAgICBoaW50OiAnU3dhcCBpZiBsZWZ0ID4gcmlnaHQsIG9yIEtlZXAgaWYgYWxyZWFkeSBpbiBvcmRlciAob3IgdGFwIGNyYXRlcyknLFxuICAgICAgICBwcmltYXJ5TGFiZWw6ICdTV0FQIFtTXScsXG4gICAgICAgIHNlY29uZGFyeUxhYmVsOiAnS0VFUCBbS10nLFxuICAgICAgfTtcbiAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdpbnNlcnRpb25fcGxhY2UnKSB7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRoaXMuaW5zSWR4OyBpKyspIHNvcnRlZEluZGljZXMucHVzaChpKTtcbiAgICAgIGFjdGl2ZUluZGljZXMgPSBbdGhpcy5pbnNJZHhdO1xuICAgICAgcmFuZ2VTdGFydCA9IDA7XG4gICAgICByYW5nZUVuZCA9IHRoaXMuaW5zSWR4O1xuICAgICAgaGVsZFZhbHVlID0gdGhpcy5pbnNIZWxkVmFsO1xuICAgICAgaGVsZEluZGV4ID0gdGhpcy5pbnNJZHg7XG4gICAgICBmb3IgKGxldCBzID0gMDsgcyA8PSB0aGlzLmluc0lkeDsgcysrKSB2YWxpZEluc2VydFNsb3RzLnB1c2gocyk7XG4gICAgICBwcm9tcHQgPSB7XG4gICAgICAgIHBoYXNlOiAnaW5zZXJ0aW9uX3BsYWNlJyxcbiAgICAgICAgaGVhZGxpbmU6IGBJTlNFUlQgQ1JBVEUgWyR7dGhpcy5pbnNIZWxkVmFsfV1gLFxuICAgICAgICBoaW50OiAnVGFwIHRoZSBnbG93aW5nIHNsb3QgaW4gdGhlIHNvcnRlZCBsZWZ0IHpvbmUgd2hlcmUgdGhpcyBjcmF0ZSBiZWxvbmdzJyxcbiAgICAgIH07XG4gICAgfSBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAnbWVyZ2Vfc3BsaXQnICYmIHRoaXMuY3VycmVudE1lcmdlKSB7XG4gICAgICByYW5nZVN0YXJ0ID0gdGhpcy5jdXJyZW50TWVyZ2UubG87XG4gICAgICByYW5nZUVuZCA9IHRoaXMuY3VycmVudE1lcmdlLmhpO1xuICAgICAgbWlkSW5kZXggPSB0aGlzLmN1cnJlbnRNZXJnZS5taWQ7XG4gICAgICBmb3IgKGxldCBpID0gcmFuZ2VTdGFydDsgaSA8PSByYW5nZUVuZDsgaSsrKSBhY3RpdmVJbmRpY2VzLnB1c2goaSk7XG4gICAgICBwcm9tcHQgPSB7XG4gICAgICAgIHBoYXNlOiAnbWVyZ2Vfc3BsaXQnLFxuICAgICAgICBoZWFkbGluZTogYERJVklERSBSQU5HRSBbJHtyYW5nZVN0YXJ0ICsgMX0uLiR7cmFuZ2VFbmQgKyAxfV1gLFxuICAgICAgICBoaW50OiAnVGFwIHRoZSBnbG93aW5nIE1pZHBvaW50IFNvcnRlciBHYXRlIChvciBwcmVzcyBTUEFDRSkgdG8gc3BsaXQgaW50byBoYWx2ZXMnLFxuICAgICAgICBwcmltYXJ5TGFiZWw6ICdTUExJVCBHQVRFIFtTUEFDRV0nLFxuICAgICAgfTtcbiAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdtZXJnZV9waWNrJyAmJiB0aGlzLmN1cnJlbnRNZXJnZSkge1xuICAgICAgcmFuZ2VTdGFydCA9IHRoaXMuY3VycmVudE1lcmdlLmxvO1xuICAgICAgcmFuZ2VFbmQgPSB0aGlzLmN1cnJlbnRNZXJnZS5oaTtcbiAgICAgIG1pZEluZGV4ID0gdGhpcy5jdXJyZW50TWVyZ2UubWlkO1xuICAgICAgY29uc3QgbFZhbCA9IHRoaXMubWVyZ2VMZWZ0QXJyW3RoaXMubWVyZ2VMZWZ0UHRyXTtcbiAgICAgIGNvbnN0IHJWYWwgPSB0aGlzLm1lcmdlUmlnaHRBcnJbdGhpcy5tZXJnZVJpZ2h0UHRyXTtcbiAgICAgIHByb21wdCA9IHtcbiAgICAgICAgcGhhc2U6ICdtZXJnZV9waWNrJyxcbiAgICAgICAgaGVhZGxpbmU6IGBNRVJHRTogWyR7bFZhbH1dIHZzIFske3JWYWx9XWAsXG4gICAgICAgIGhpbnQ6ICdUYXAgdGhlIFNNQUxMRVIgZnJvbnQgY3JhdGUgZnJvbSBMZWZ0IG9yIFJpZ2h0IGhhbGYgdG8gbWVyZ2UnLFxuICAgICAgICBwcmltYXJ5TGFiZWw6IGBMRUZUIFske2xWYWx9XWAsXG4gICAgICAgIHNlY29uZGFyeUxhYmVsOiBgUklHSFQgWyR7clZhbH1dYCxcbiAgICAgIH07XG4gICAgfSBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAncXVpY2tfcGl2b3QnICYmIHRoaXMucXVpY2tBY3RpdmUpIHtcbiAgICAgIHRoaXMucXVpY2tTZXR0bGVkLmZvckVhY2goKGlkeCkgPT4gc29ydGVkSW5kaWNlcy5wdXNoKGlkeCkpO1xuICAgICAgcmFuZ2VTdGFydCA9IHRoaXMucXVpY2tBY3RpdmUubG87XG4gICAgICByYW5nZUVuZCA9IHRoaXMucXVpY2tBY3RpdmUuaGk7XG4gICAgICBmb3IgKGxldCBpID0gcmFuZ2VTdGFydDsgaSA8PSByYW5nZUVuZDsgaSsrKSBhY3RpdmVJbmRpY2VzLnB1c2goaSk7XG4gICAgICBjb25zdCByZWMgPSAocmFuZ2VTdGFydCArIHJhbmdlRW5kKSA+PiAxO1xuICAgICAgcHJvbXB0ID0ge1xuICAgICAgICBwaGFzZTogJ3F1aWNrX3Bpdm90JyxcbiAgICAgICAgaGVhZGxpbmU6IGBTRUxFQ1QgUElWT1QgQ1JBVEVgLFxuICAgICAgICBoaW50OiBgVGFwIGFueSBjcmF0ZSBpbiBbJHtyYW5nZVN0YXJ0ICsgMX0uLiR7cmFuZ2VFbmQgKyAxfV0gKHJlY29tbWVuZGVkOiBtaWQgWyR7dGhpcy52YWx1ZXNbcmVjXX1dKWAsXG4gICAgICAgIHByaW1hcnlMYWJlbDogYFVTRSBNSUQgWyR7dGhpcy52YWx1ZXNbcmVjXX1dYCxcbiAgICAgIH07XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIHF1aWNrX3BhcnRpdGlvblxuICAgICAgdGhpcy5xdWlja1NldHRsZWQuZm9yRWFjaCgoaWR4KSA9PiBzb3J0ZWRJbmRpY2VzLnB1c2goaWR4KSk7XG4gICAgICByYW5nZVN0YXJ0ID0gdGhpcy5xdWlja0FjdGl2ZT8ubG8gPz8gMDtcbiAgICAgIHJhbmdlRW5kID0gdGhpcy5xdWlja0FjdGl2ZT8uaGkgPz8gdGhpcy5uIC0gMTtcbiAgICAgIGFjdGl2ZUluZGljZXMgPSBbdGhpcy5xdWlja1NjYW5JZHhdO1xuICAgICAgY29uc3QgdmFsID0gdGhpcy52YWx1ZXNbdGhpcy5xdWlja1NjYW5JZHhdO1xuICAgICAgcHJvbXB0ID0ge1xuICAgICAgICBwaGFzZTogJ3F1aWNrX3BhcnRpdGlvbicsXG4gICAgICAgIGhlYWRsaW5lOiBgUEFSVElUSU9OIFske3ZhbH1dIHZzIFBJVk9UIFske3RoaXMucXVpY2tQaXZvdFZhbH1dYCxcbiAgICAgICAgaGludDogYFJvdXRlIFske3ZhbH1dIExFRlQgKDwgJHt0aGlzLnF1aWNrUGl2b3RWYWx9KSBvciBSSUdIVCAoXHUyMjY1ICR7dGhpcy5xdWlja1Bpdm90VmFsfSlgLFxuICAgICAgICBwcmltYXJ5TGFiZWw6IGBMRUZUICg8ICR7dGhpcy5xdWlja1Bpdm90VmFsfSlgLFxuICAgICAgICBzZWNvbmRhcnlMYWJlbDogYFJJR0hUIChcdTIyNjUgJHt0aGlzLnF1aWNrUGl2b3RWYWx9KWAsXG4gICAgICB9O1xuICAgIH1cblxuICAgIGxldCBwcm9ncmVzcyA9IDA7XG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdjb21wbGV0ZScpIHtcbiAgICAgIHByb2dyZXNzID0gMTtcbiAgICB9IGVsc2UgaWYgKHRoaXMuYWxnbyA9PT0gJ2J1YmJsZScpIHtcbiAgICAgIHByb2dyZXNzID0gTWF0aC5taW4oMC45NSwgKHRoaXMuYlBhc3MgKyB0aGlzLmJJZHggLyBNYXRoLm1heCgxLCB0aGlzLm4gLSAxKSkgLyBNYXRoLm1heCgxLCB0aGlzLm4gLSAxKSk7XG4gICAgfSBlbHNlIGlmICh0aGlzLmFsZ28gPT09ICdpbnNlcnRpb24nKSB7XG4gICAgICBwcm9ncmVzcyA9IE1hdGgubWluKDAuOTUsICh0aGlzLmluc0lkeCAtIDEpIC8gTWF0aC5tYXgoMSwgdGhpcy5uIC0gMSkpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5hbGdvID09PSAnbWVyZ2UnKSB7XG4gICAgICBwcm9ncmVzcyA9IE1hdGgubWluKDAuOTUsIHRoaXMuZG9uZU1lcmdlVGFza3MgLyB0aGlzLnRvdGFsTWVyZ2VUYXNrcyk7XG4gICAgfSBlbHNlIGlmICh0aGlzLmFsZ28gPT09ICdxdWljaycpIHtcbiAgICAgIHByb2dyZXNzID0gTWF0aC5taW4oMC45NSwgdGhpcy5xdWlja1NldHRsZWQuc2l6ZSAvIHRoaXMubik7XG4gICAgfVxuXG4gICAgcmV0dXJuIHtcbiAgICAgIGFsZ286IHRoaXMuYWxnbyxcbiAgICAgIG46IHRoaXMubixcbiAgICAgIHZhbHVlczogWy4uLnRoaXMudmFsdWVzXSxcbiAgICAgIHBoYXNlOiB0aGlzLnBoYXNlLFxuICAgICAgY29tcGFyaXNvbnM6IHRoaXMuY29tcGFyaXNvbnMsXG4gICAgICBzd2FwczogdGhpcy5zd2FwcyxcbiAgICAgIG1pc3Rha2VzOiB0aGlzLm1pc3Rha2VzLFxuICAgICAgc3RlcHNEb25lOiB0aGlzLnN0ZXBzRG9uZSxcbiAgICAgIHN0cmVhazogdGhpcy5zdHJlYWssXG4gICAgICB0dXJib0NoYXJnZXM6IHRoaXMudHVyYm9DaGFyZ2VzLFxuICAgICAgcHJvZ3Jlc3MsXG4gICAgICBwcm9tcHQsXG4gICAgICBhY3RpdmVJbmRpY2VzLFxuICAgICAgc29ydGVkSW5kaWNlcyxcbiAgICAgIHJhbmdlU3RhcnQsXG4gICAgICByYW5nZUVuZCxcbiAgICAgIG1pZEluZGV4LFxuICAgICAgaGVsZFZhbHVlLFxuICAgICAgaGVsZEluZGV4LFxuICAgICAgdmFsaWRJbnNlcnRTbG90cyxcbiAgICAgIHBpdm90SW5kZXg6IHRoaXMucXVpY2tQaXZvdElkeCxcbiAgICAgIHBpdm90VmFsdWU6IHRoaXMucXVpY2tQaXZvdFZhbCxcbiAgICAgIHNjYW5JbmRleDogdGhpcy5xdWlja1NjYW5JZHgsXG4gICAgICBtZXJnZUxlZnRBcnI6IFsuLi50aGlzLm1lcmdlTGVmdEFycl0sXG4gICAgICBtZXJnZVJpZ2h0QXJyOiBbLi4udGhpcy5tZXJnZVJpZ2h0QXJyXSxcbiAgICAgIG1lcmdlTGVmdFB0cjogdGhpcy5tZXJnZUxlZnRQdHIsXG4gICAgICBtZXJnZVJpZ2h0UHRyOiB0aGlzLm1lcmdlUmlnaHRQdHIsXG4gICAgICBtZXJnZU91dEFycjogWy4uLnRoaXMubWVyZ2VPdXRBcnJdLFxuICAgICAgcGFydExlZnRBcnI6IFsuLi50aGlzLnF1aWNrTGVmdEFycl0sXG4gICAgICBwYXJ0UmlnaHRBcnI6IFsuLi50aGlzLnF1aWNrUmlnaHRBcnJdLFxuICAgIH07XG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmNvbnN0IFNGWF9UUkFDS1M6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fYXJlbmEubXAzJyxcbiAgY29tcGFyZTogJ2Fzc2V0cy9hdWRpby9zZnhfY29tcGFyZS53YXYnLFxuICBzd2FwOiAnYXNzZXRzL2F1ZGlvL3NmeF9zd2FwLndhdicsXG4gIHNwbGl0OiAnYXNzZXRzL2F1ZGlvL3NmeF9zcGxpdC53YXYnLFxuICBwaXZvdDogJ2Fzc2V0cy9hdWRpby9zZnhfcGl2b3Qud2F2JyxcbiAgdHVyYm86ICdhc3NldHMvYXVkaW8vc2Z4X3R1cmJvLndhdicsXG4gIG92ZXJ0aW1lOiAnYXNzZXRzL2F1ZGlvL3NmeF9vdmVydGltZS53YXYnLFxuICBjb21wbGV0ZTogJ2Fzc2V0cy9hdWRpby9zZnhfY29tcGxldGUud2F2JyxcbiAgZXJyb3I6ICdhc3NldHMvYXVkaW8vc2Z4X2Vycm9yLndhdicsXG4gIGNsaWNrOiAnYXNzZXRzL2F1ZGlvL3NmeF9jbGljay53YXYnLFxufTtcblxuZXhwb3J0IGNsYXNzIEFyZW5hQXVkaW8ge1xuICBwcml2YXRlIG1ncjogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGxvYWRpbmdQcm9taXNlOiBQcm9taXNlPHZvaWQ+IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubWdyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjM0LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjY1LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICduZW9uX3NvcnRfYXJlbmFfbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiAyOCxcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLm1nci51bmxvY2soKTtcbiAgICBpZiAoIXRoaXMubG9hZGluZ1Byb21pc2UpIHtcbiAgICAgIHRoaXMubG9hZGluZ1Byb21pc2UgPSB0aGlzLm1nci5sb2FkKFNGWF9UUkFDS1MpLnRoZW4oKCkgPT4ge1xuICAgICAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgICAgIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgICAgICB0aGlzLm1nci5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4zNCwgZmFkZU1zOiA0NTAgfSk7XG4gICAgICAgIH1cbiAgICAgIH0pO1xuICAgIH0gZWxzZSBpZiAodGhpcy5sb2FkZWQgJiYgIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMubWdyLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjM0LCBmYWRlTXM6IDMwMCB9KTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5tZ3IuaXNNdXRlZCgpO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgdGhpcy51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5tZ3IudG9nZ2xlTXV0ZSgpO1xuICAgIGlmICghbXV0ZWQpIHtcbiAgICAgIHRoaXMucGxheUNsaWNrKCk7XG4gICAgfVxuICAgIHJldHVybiBtdXRlZDtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5Q29tcGFyZShub3JtYWxpemVkVmFsID0gMC41KTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIGNvbnN0IHJhdGUgPSAwLjcyICsgTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgbm9ybWFsaXplZFZhbCkpICogMC43NTtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdjb21wYXJlJywgeyB2b2x1bWU6IDAuMzIsIHJhdGUsIG1pbkdhcE1zOiAzNSB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5U3dhcChub3JtYWxpemVkVmFsID0gMC41KTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIGNvbnN0IHJhdGUgPSAwLjggKyBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCBub3JtYWxpemVkVmFsKSkgKiAwLjU1O1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ3N3YXAnLCB7IHZvbHVtZTogMC41MiwgcmF0ZSwgbWluR2FwTXM6IDMyIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlTcGxpdCgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnc3BsaXQnLCB7IHZvbHVtZTogMC42NSwgcmF0ZTogMS4wLCBtaW5HYXBNczogNDAgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheVBpdm90KCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdwaXZvdCcsIHsgdm9sdW1lOiAwLjYyLCByYXRlOiAxLjAsIG1pbkdhcE1zOiA0MCB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5VHVyYm8oKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ3R1cmJvJywgeyB2b2x1bWU6IDAuNzgsIHJhdGU6IDEuMCwgbWluR2FwTXM6IDgwIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlPdmVydGltZSgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnb3ZlcnRpbWUnLCB7IHZvbHVtZTogMC41NSwgcmF0ZTogMS4wLCBtaW5HYXBNczogMzIwIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlDb21wbGV0ZSgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnY29tcGxldGUnLCB7IHZvbHVtZTogMC43NSwgcmF0ZTogMS4wLCBtaW5HYXBNczogMTIwIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlFcnJvcigpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnZXJyb3InLCB7IHZvbHVtZTogMC41NSwgcmF0ZTogMS4wLCBtaW5HYXBNczogODAgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheUNsaWNrKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdjbGljaycsIHsgdm9sdW1lOiAwLjQ1LCByYXRlOiAxLjAsIG1pbkdhcE1zOiAyNSB9KTtcbiAgfVxufVxuIiwgImltcG9ydCB7XG4gIEFMR09fTUVUQSxcbiAgQUxMX0FMR09TLFxuICB0eXBlIEFsZ29JZCxcbiAgdHlwZSBEYXRhUGF0dGVybixcbiAgdHlwZSBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgdHlwZSBNYW51YWxTbmFwc2hvdCxcbiAgdHlwZSBSYWNlTGFuZVNuYXBzaG90LFxuICB0eXBlIFJlc3VsdFN1bW1hcnksXG4gIHR5cGUgU2F2ZURhdGEsXG59IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB0eXBlIHsgQXJlbmFTY2VuZSB9IGZyb20gJy4uL3NjZW5lcy9BcmVuYVNjZW5lJztcbmltcG9ydCB0eXBlIHsgQXJlbmFBdWRpbyB9IGZyb20gJy4uL2F1ZGlvJztcblxuZXhwb3J0IGNsYXNzIEh1ZENvbnRyb2xsZXIge1xuICBwcml2YXRlIHNjZW5lOiBBcmVuYVNjZW5lO1xuICBwcml2YXRlIGF1ZGlvOiBBcmVuYUF1ZGlvO1xuICBwcml2YXRlIHNhdmU6IFNhdmVEYXRhO1xuXG4gIHByaXZhdGUgdGl0bGVPdmVybGF5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB0b3BIdWQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1hbnVhbERvY2s6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJhY2VEb2NrOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXN1bHRNb2RhbDogSFRNTEVsZW1lbnQ7XG5cbiAgLy8gVG9wIEhVRCBlbGVtZW50c1xuICBwcml2YXRlIGh1ZE1vZGVCYWRnZTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkU2NvcmU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZE11bHQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZFJ1c2hGaWxsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRSdXNoQmFkZ2U6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZFRpbWVyOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5NdXRlOiBIVE1MQnV0dG9uRWxlbWVudDtcblxuICAvLyBUaXRsZSBzdGF0c1xuICBwcml2YXRlIHRpdGxlQmVzdFNjb3JlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB0aXRsZU1hc3RlcnlDb3VudDogSFRNTEVsZW1lbnQ7XG5cbiAgLy8gTWFudWFsIERvY2sgZWxlbWVudHNcbiAgcHJpdmF0ZSBtYW51YWxQcm9tcHRIZWFkOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBtYW51YWxQcm9tcHRIaW50OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBtYW51YWxCdG5QcmltYXJ5OiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBtYW51YWxCdG5TZWNvbmRhcnk6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIG1hbnVhbEJ0blR1cmJvOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBtYW51YWxUdXJib0NvdW50OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBtYW51YWxDbXBDb3VudDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbWFudWFsU3dwQ291bnQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1hbnVhbFByb2dyZXNzRmlsbDogSFRNTEVsZW1lbnQ7XG5cbiAgLy8gUmFjZSBEb2NrIGVsZW1lbnRzXG4gIHByaXZhdGUgcmFjZUNtcEdyYXBoOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByYWNlU3dwR3JhcGg6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJhY2VCdG5QbGF5OiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByYWNlU3BlZWRMYWJlbDogSFRNTEVsZW1lbnQ7XG5cbiAgLy8gUmVzdWx0IE1vZGFsIGVsZW1lbnRzXG4gIHByaXZhdGUgcmVzR3JhZGU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc0hlYWRsaW5lOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXNJbnNpZ2h0OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXNTdGF0czogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzUHJpbWFyeUN0YTogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzUmVwbGF5QnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBwcml2YXRlIGxhc3RTdW1tYXJ5OiBSZXN1bHRTdW1tYXJ5IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgY3VycmVudFN0YXRlOiBHYW1lU3RhdGVTbmFwc2hvdCB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKHNjZW5lOiBBcmVuYVNjZW5lLCBhdWRpbzogQXJlbmFBdWRpbywgc2F2ZTogU2F2ZURhdGEpIHtcbiAgICB0aGlzLnNjZW5lID0gc2NlbmU7XG4gICAgdGhpcy5hdWRpbyA9IGF1ZGlvO1xuICAgIHRoaXMuc2F2ZSA9IHNhdmU7XG5cbiAgICB0aGlzLnRpdGxlT3ZlcmxheSA9IHRoaXMuZWwoJ3RpdGxlLW92ZXJsYXknKTtcbiAgICB0aGlzLnRvcEh1ZCA9IHRoaXMuZWwoJ3RvcC1odWQnKTtcbiAgICB0aGlzLm1hbnVhbERvY2sgPSB0aGlzLmVsKCdtYW51YWwtZG9jaycpO1xuICAgIHRoaXMucmFjZURvY2sgPSB0aGlzLmVsKCdyYWNlLWRvY2snKTtcbiAgICB0aGlzLnJlc3VsdE1vZGFsID0gdGhpcy5lbCgncmVzdWx0LW1vZGFsJyk7XG5cbiAgICB0aGlzLmh1ZE1vZGVCYWRnZSA9IHRoaXMuZWwoJ2h1ZC1tb2RlLWJhZGdlJyk7XG4gICAgdGhpcy5odWRTY29yZSA9IHRoaXMuZWwoJ2h1ZC1zY29yZScpO1xuICAgIHRoaXMuaHVkTXVsdCA9IHRoaXMuZWwoJ2h1ZC1tdWx0Jyk7XG4gICAgdGhpcy5odWRSdXNoRmlsbCA9IHRoaXMuZWwoJ2h1ZC1ydXNoLWZpbGwnKTtcbiAgICB0aGlzLmh1ZFJ1c2hCYWRnZSA9IHRoaXMuZWwoJ2h1ZC1ydXNoLWJhZGdlJyk7XG4gICAgdGhpcy5odWRUaW1lciA9IHRoaXMuZWwoJ2h1ZC10aW1lcicpO1xuICAgIHRoaXMuYnRuTXV0ZSA9IHRoaXMuZWwoJ2J0bi1tdXRlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgICB0aGlzLnRpdGxlQmVzdFNjb3JlID0gdGhpcy5lbCgndGl0bGUtYmVzdC1zY29yZScpO1xuICAgIHRoaXMudGl0bGVNYXN0ZXJ5Q291bnQgPSB0aGlzLmVsKCd0aXRsZS1tYXN0ZXJ5LWNvdW50Jyk7XG5cbiAgICB0aGlzLm1hbnVhbFByb21wdEhlYWQgPSB0aGlzLmVsKCdtYW51YWwtcHJvbXB0LWhlYWQnKTtcbiAgICB0aGlzLm1hbnVhbFByb21wdEhpbnQgPSB0aGlzLmVsKCdtYW51YWwtcHJvbXB0LWhpbnQnKTtcbiAgICB0aGlzLm1hbnVhbEJ0blByaW1hcnkgPSB0aGlzLmVsKCdtYW51YWwtYnRuLXByaW1hcnknKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLm1hbnVhbEJ0blNlY29uZGFyeSA9IHRoaXMuZWwoJ21hbnVhbC1idG4tc2Vjb25kYXJ5JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5tYW51YWxCdG5UdXJibyA9IHRoaXMuZWwoJ21hbnVhbC1idG4tdHVyYm8nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLm1hbnVhbFR1cmJvQ291bnQgPSB0aGlzLmVsKCdtYW51YWwtdHVyYm8tY291bnQnKTtcbiAgICB0aGlzLm1hbnVhbENtcENvdW50ID0gdGhpcy5lbCgnbWFudWFsLWNtcC1jb3VudCcpO1xuICAgIHRoaXMubWFudWFsU3dwQ291bnQgPSB0aGlzLmVsKCdtYW51YWwtc3dwLWNvdW50Jyk7XG4gICAgdGhpcy5tYW51YWxQcm9ncmVzc0ZpbGwgPSB0aGlzLmVsKCdtYW51YWwtcHJvZ3Jlc3MtZmlsbCcpO1xuXG4gICAgdGhpcy5yYWNlQ21wR3JhcGggPSB0aGlzLmVsKCdyYWNlLWNtcC1ncmFwaCcpO1xuICAgIHRoaXMucmFjZVN3cEdyYXBoID0gdGhpcy5lbCgncmFjZS1zd3AtZ3JhcGgnKTtcbiAgICB0aGlzLnJhY2VCdG5QbGF5ID0gdGhpcy5lbCgncmFjZS1idG4tcGxheScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMucmFjZVNwZWVkTGFiZWwgPSB0aGlzLmVsKCdyYWNlLXNwZWVkLWxhYmVsJyk7XG5cbiAgICB0aGlzLnJlc0dyYWRlID0gdGhpcy5lbCgncmVzLWdyYWRlJyk7XG4gICAgdGhpcy5yZXNIZWFkbGluZSA9IHRoaXMuZWwoJ3Jlcy1oZWFkbGluZScpO1xuICAgIHRoaXMucmVzSW5zaWdodCA9IHRoaXMuZWwoJ3Jlcy1pbnNpZ2h0Jyk7XG4gICAgdGhpcy5yZXNTdGF0cyA9IHRoaXMuZWwoJ3Jlcy1zdGF0cycpO1xuICAgIHRoaXMucmVzUHJpbWFyeUN0YSA9IHRoaXMuZWwoJ3Jlcy1wcmltYXJ5LWN0YScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMucmVzUmVwbGF5QnRuID0gdGhpcy5lbCgncmVzLXJlcGxheS1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcblxuICAgIHRoaXMuYmluZEV2ZW50cygpO1xuICAgIHRoaXMucmVmcmVzaFRpdGxlTWV0YSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBlbChpZDogc3RyaW5nKTogSFRNTEVsZW1lbnQge1xuICAgIGNvbnN0IG5vZGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7XG4gICAgaWYgKCFub2RlKSB0aHJvdyBuZXcgRXJyb3IoYE1pc3NpbmcgSFVEIGVsZW1lbnQgIyR7aWR9YCk7XG4gICAgcmV0dXJuIG5vZGU7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlU2F2ZShzYXZlOiBTYXZlRGF0YSk6IHZvaWQge1xuICAgIHRoaXMuc2F2ZSA9IHNhdmU7XG4gICAgdGhpcy5yZWZyZXNoVGl0bGVNZXRhKCk7XG4gIH1cblxuICBwcml2YXRlIHJlZnJlc2hUaXRsZU1ldGEoKTogdm9pZCB7XG4gICAgdGhpcy50aXRsZUJlc3RTY29yZS50ZXh0Q29udGVudCA9IHRoaXMuc2F2ZS5oaWdoU2NvcmUudG9Mb2NhbGVTdHJpbmcoKTtcbiAgICB0aGlzLnRpdGxlTWFzdGVyeUNvdW50LnRleHRDb250ZW50ID0gYCR7dGhpcy5zYXZlLm1hc3RlcmVkQWxnb3MubGVuZ3RofSAvIDRgO1xuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS1tYW51YWwtYWxnb10nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGNvbnN0IGFsZ28gPSBidG4uZGF0YXNldC5tYW51YWxBbGdvIGFzIEFsZ29JZDtcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdtYXN0ZXJlZCcsIHRoaXMuc2F2ZS5tYXN0ZXJlZEFsZ29zLmluY2x1ZGVzKGFsZ28pKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZEV2ZW50cygpOiB2b2lkIHtcbiAgICAvLyBUaXRsZSBDVEFzXG4gICAgdGhpcy5lbCgnYnRuLXN0YXJ0LXJhY2UnKS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2NlbmUuc3RhcnRSYWNlTW9kZShbJ2J1YmJsZScsICdtZXJnZSddLCAxNiwgdHJ1ZSk7XG4gICAgfSk7XG4gICAgdGhpcy5lbCgnYnRuLXN0YXJ0LW1hbnVhbCcpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zY2VuZS5zdGFydE1hbnVhbE1vZGUoJ2J1YmJsZScsIDgpO1xuICAgIH0pO1xuICAgIHRoaXMuZWwoJ2J0bi1zdGFydC1yYWNlLTEyOCcpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zY2VuZS5zZXRSYWNlU3BlZWQoMTApO1xuICAgICAgdGhpcy5zY2VuZS5zdGFydFJhY2VNb2RlKFsnYnViYmxlJywgJ2luc2VydGlvbicsICdtZXJnZScsICdxdWljayddLCAxMjgsIHRydWUpO1xuICAgIH0pO1xuXG4gICAgLy8gVG9wIGJhclxuICAgIHRoaXMuZWwoJ2J0bi1ob21lJykuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5yZXN1bHRNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuc2NlbmUucmV0dXJuVG9UaXRsZSgpO1xuICAgIH0pO1xuICAgIHRoaXMuYnRuTXV0ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLmJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdBVURJTyBPRkYnIDogJ0FVRElPIE9OJztcbiAgICAgIHRoaXMuYnRuTXV0ZS5jbGFzc0xpc3QudG9nZ2xlKCdtdXRlZCcsIG11dGVkKTtcbiAgICB9KTtcblxuICAgIC8vIE1hbnVhbCBkb2NrIGNvbnRyb2xzXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLW1hbnVhbC1hbGdvXScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICBjb25zdCBhbGdvID0gYnRuLmRhdGFzZXQubWFudWFsQWxnbyBhcyBBbGdvSWQ7XG4gICAgICAgIHRoaXMucmVzdWx0TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICAgIHRoaXMuc2NlbmUuc3RhcnRNYW51YWxNb2RlKGFsZ28sIHRoaXMuY3VycmVudFN0YXRlPy5tYW51YWxOID8/IDgpO1xuICAgICAgfSk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLW1hbnVhbC1uXScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICBjb25zdCBuID0gTnVtYmVyKGJ0bi5kYXRhc2V0Lm1hbnVhbE4pO1xuICAgICAgICB0aGlzLnJlc3VsdE1vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgICB0aGlzLnNjZW5lLnN0YXJ0TWFudWFsTW9kZSh0aGlzLmN1cnJlbnRTdGF0ZT8ubWFudWFsQWxnbyA/PyAnYnViYmxlJywgbik7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgICB0aGlzLm1hbnVhbEJ0blByaW1hcnkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnNjZW5lLnBlcmZvcm1NYW51YWxQcmltYXJ5KCkpO1xuICAgIHRoaXMubWFudWFsQnRuU2Vjb25kYXJ5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zY2VuZS5wZXJmb3JtTWFudWFsU2Vjb25kYXJ5KCkpO1xuICAgIHRoaXMubWFudWFsQnRuVHVyYm8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnNjZW5lLnBlcmZvcm1NYW51YWxUdXJibygpKTtcbiAgICB0aGlzLmVsKCdtYW51YWwtYnRuLXJlc2V0JykuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNjZW5lLnN0YXJ0TWFudWFsTW9kZSh0aGlzLmN1cnJlbnRTdGF0ZT8ubWFudWFsQWxnbyA/PyAnYnViYmxlJywgdGhpcy5jdXJyZW50U3RhdGU/Lm1hbnVhbE4gPz8gOCk7XG4gICAgfSk7XG4gICAgdGhpcy5lbCgnbWFudWFsLWJ0bi10by1yYWNlJykuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNjZW5lLnN0YXJ0UmFjZU1vZGUoWydidWJibGUnLCAnbWVyZ2UnXSwgMTYsIHRydWUpO1xuICAgIH0pO1xuXG4gICAgLy8gUmFjZSBkb2NrIGNvbnRyb2xzXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXJhY2UtYWxnb10nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgY29uc3QgYWxnbyA9IGJ0bi5kYXRhc2V0LnJhY2VBbGdvIGFzIEFsZ29JZDtcbiAgICAgICAgY29uc3QgY3VyID0gbmV3IFNldCh0aGlzLmN1cnJlbnRTdGF0ZT8ucmFjZUFsZ29zID8/IFsnYnViYmxlJywgJ21lcmdlJ10pO1xuICAgICAgICBpZiAoY3VyLmhhcyhhbGdvKSAmJiBjdXIuc2l6ZSA+IDEpIGN1ci5kZWxldGUoYWxnbyk7XG4gICAgICAgIGVsc2UgY3VyLmFkZChhbGdvKTtcbiAgICAgICAgY29uc3Qgb3JkZXJlZCA9IEFMTF9BTEdPUy5maWx0ZXIoKGEpID0+IGN1ci5oYXMoYSkpO1xuICAgICAgICB0aGlzLnNjZW5lLnNldFJhY2VBbGdvcyhvcmRlcmVkKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuICAgIHRoaXMuZWwoJ3JhY2UtcHJlc2V0LWJtJykuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNjZW5lLnNldFJhY2VBbGdvcyhbJ2J1YmJsZScsICdtZXJnZSddKTtcbiAgICB9KTtcbiAgICB0aGlzLmVsKCdyYWNlLXByZXNldC1hbGwnKS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2NlbmUuc2V0UmFjZUFsZ29zKFsnYnViYmxlJywgJ2luc2VydGlvbicsICdtZXJnZScsICdxdWljayddKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS1yYWNlLW5dJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIGNvbnN0IG4gPSBOdW1iZXIoYnRuLmRhdGFzZXQucmFjZU4pIGFzIDE2IHwgMTI4O1xuICAgICAgICB0aGlzLnJlc3VsdE1vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgICB0aGlzLnNjZW5lLnNldFJhY2VOKG4pO1xuICAgICAgfSk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXJhY2UtcGF0dGVybl0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgY29uc3QgcCA9IGJ0bi5kYXRhc2V0LnJhY2VQYXR0ZXJuIGFzIERhdGFQYXR0ZXJuO1xuICAgICAgICB0aGlzLnNjZW5lLnNldFJhY2VQYXR0ZXJuKHApO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnJhY2VCdG5QbGF5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zY2VuZS50b2dnbGVSYWNlUGF1c2UoKSk7XG4gICAgdGhpcy5lbCgncmFjZS1idG4tc3RlcCcpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zY2VuZS5zdGVwUmFjZU9uY2UoKSk7XG4gICAgdGhpcy5lbCgncmFjZS1idG4tdHVyYm8nKS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2NlbmUudHJpZ2dlclJhY2VUdXJibygpKTtcbiAgICB0aGlzLmVsKCdyYWNlLWJ0bi1yZXNldCcpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zY2VuZS5zdGFydFJhY2VNb2RlKHRoaXMuY3VycmVudFN0YXRlPy5yYWNlQWxnb3MsIHRoaXMuY3VycmVudFN0YXRlPy5yYWNlTiwgdHJ1ZSk7XG4gICAgfSk7XG4gICAgdGhpcy5lbCgncmFjZS1idG4tc3BlZWQnKS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IHNwZWVkcyA9IFsxLCAyLCA1LCAxMCwgMjVdO1xuICAgICAgY29uc3QgY3VyID0gdGhpcy5jdXJyZW50U3RhdGU/LnJhY2VTcGVlZCA/PyAyO1xuICAgICAgY29uc3QgaWR4ID0gc3BlZWRzLmluZGV4T2YoY3VyKTtcbiAgICAgIGNvbnN0IG5leHQgPSBzcGVlZHNbKGlkeCArIDEpICUgc3BlZWRzLmxlbmd0aF07XG4gICAgICB0aGlzLnNjZW5lLnNldFJhY2VTcGVlZChuZXh0KTtcbiAgICB9KTtcbiAgICB0aGlzLmVsKCdyYWNlLWJ0bi10by1tYW51YWwnKS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2NlbmUuc3RhcnRNYW51YWxNb2RlKHRoaXMuY3VycmVudFN0YXRlPy5tYW51YWxBbGdvID8/ICdidWJibGUnLCA4KTtcbiAgICB9KTtcblxuICAgIC8vIFJlc3VsdCBNb2RhbCBhY3Rpb25zXG4gICAgdGhpcy5yZXNQcmltYXJ5Q3RhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5yZXN1bHRNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIGlmICghdGhpcy5sYXN0U3VtbWFyeSkgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMubGFzdFN1bW1hcnkubW9kZSA9PT0gJ3JhY2UnKSB7XG4gICAgICAgIGlmICh0aGlzLmxhc3RTdW1tYXJ5Lm4gPT09IDE2KSB7XG4gICAgICAgICAgdGhpcy5zY2VuZS5zZXRSYWNlU3BlZWQoMTApO1xuICAgICAgICAgIHRoaXMuc2NlbmUuc3RhcnRSYWNlTW9kZSh0aGlzLmN1cnJlbnRTdGF0ZT8ucmFjZUFsZ29zID8/IFsnYnViYmxlJywgJ21lcmdlJ10sIDEyOCwgdHJ1ZSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5zY2VuZS5zdGFydFJhY2VNb2RlKFsnYnViYmxlJywgJ2luc2VydGlvbicsICdtZXJnZScsICdxdWljayddLCAxMjgsIHRydWUpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBjdXJJZHggPSBBTExfQUxHT1MuaW5kZXhPZih0aGlzLmxhc3RTdW1tYXJ5LmFsZ28gPz8gJ2J1YmJsZScpO1xuICAgICAgICBpZiAoY3VySWR4ID49IDAgJiYgY3VySWR4IDwgQUxMX0FMR09TLmxlbmd0aCAtIDEpIHtcbiAgICAgICAgICB0aGlzLnNjZW5lLnN0YXJ0TWFudWFsTW9kZShBTExfQUxHT1NbY3VySWR4ICsgMV0sIHRoaXMuY3VycmVudFN0YXRlPy5tYW51YWxOID8/IDgpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRoaXMuc2NlbmUuc3RhcnRSYWNlTW9kZShbJ2J1YmJsZScsICdtZXJnZSddLCAxNiwgdHJ1ZSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcbiAgICB0aGlzLnJlc1JlcGxheUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMucmVzdWx0TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICBpZiAoIXRoaXMubGFzdFN1bW1hcnkpIHJldHVybjtcbiAgICAgIGlmICh0aGlzLmxhc3RTdW1tYXJ5Lm1vZGUgPT09ICdyYWNlJykge1xuICAgICAgICB0aGlzLnNjZW5lLnN0YXJ0UmFjZU1vZGUodGhpcy5jdXJyZW50U3RhdGU/LnJhY2VBbGdvcywgdGhpcy5jdXJyZW50U3RhdGU/LnJhY2VOLCB0cnVlKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuc2NlbmUuc3RhcnRNYW51YWxNb2RlKHRoaXMubGFzdFN1bW1hcnkuYWxnbyA/PyAnYnViYmxlJywgdGhpcy5sYXN0U3VtbWFyeS5uKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgICB0aGlzLmVsKCdyZXMtbWVudS1idG4nKS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMucmVzdWx0TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnNjZW5lLnJldHVyblRvVGl0bGUoKTtcbiAgICB9KTtcblxuICAgIC8vIEtleWJvYXJkIHNob3J0Y3V0c1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICAgIGlmIChlLnJlcGVhdCkgcmV0dXJuO1xuICAgICAgY29uc3Qga2V5ID0gZS5rZXkudG9Mb3dlckNhc2UoKTtcbiAgICAgIGlmIChrZXkgPT09ICdtJykge1xuICAgICAgICBjb25zdCBtdXRlZCA9IHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgICB0aGlzLmJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdBVURJTyBPRkYnIDogJ0FVRElPIE9OJztcbiAgICAgICAgdGhpcy5idG5NdXRlLmNsYXNzTGlzdC50b2dnbGUoJ211dGVkJywgbXV0ZWQpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoIXRoaXMuY3VycmVudFN0YXRlIHx8IHRoaXMuY3VycmVudFN0YXRlLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG5cbiAgICAgIGlmICh0aGlzLmN1cnJlbnRTdGF0ZS5tb2RlID09PSAnbWFudWFsJykge1xuICAgICAgICBpZiAoa2V5ID09PSAncycgfHwga2V5ID09PSAnICcgfHwga2V5ID09PSAnYXJyb3dsZWZ0JyB8fCBrZXkgPT09ICdhJykge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICB0aGlzLnNjZW5lLnBlcmZvcm1NYW51YWxQcmltYXJ5KCk7XG4gICAgICAgIH0gZWxzZSBpZiAoa2V5ID09PSAnaycgfHwga2V5ID09PSAnYXJyb3dyaWdodCcgfHwga2V5ID09PSAnZCcpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5zY2VuZS5wZXJmb3JtTWFudWFsU2Vjb25kYXJ5KCk7XG4gICAgICAgIH0gZWxzZSBpZiAoa2V5ID09PSAndCcpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5zY2VuZS5wZXJmb3JtTWFudWFsVHVyYm8oKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmICh0aGlzLmN1cnJlbnRTdGF0ZS5tb2RlID09PSAncmFjZScpIHtcbiAgICAgICAgaWYgKGtleSA9PT0gJyAnKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHRoaXMuc2NlbmUudG9nZ2xlUmFjZVBhdXNlKCk7XG4gICAgICAgIH0gZWxzZSBpZiAoa2V5ID09PSAndCcpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5zY2VuZS50cmlnZ2VyUmFjZVR1cmJvKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vIFNjZW5lIGV2ZW50IGxpc3RlbmVyc1xuICAgIHRoaXMuc2NlbmUuYnVzLm9uKCdzdGF0ZUNoYW5nZWQnLCAoc3QpID0+IHRoaXMub25TdGF0ZUNoYW5nZWQoc3QpKTtcbiAgICB0aGlzLnNjZW5lLmJ1cy5vbignbWFudWFsVXBkYXRlZCcsIChzbmFwKSA9PiB0aGlzLm9uTWFudWFsVXBkYXRlZChzbmFwKSk7XG4gICAgdGhpcy5zY2VuZS5idXMub24oJ3JhY2VVcGRhdGVkJywgKGxhbmVzKSA9PiB0aGlzLm9uUmFjZVVwZGF0ZWQobGFuZXMpKTtcbiAgICB0aGlzLnNjZW5lLmJ1cy5vbigncmVzdWx0UmVhZHknLCAoc3VtbWFyeSkgPT4gdGhpcy5vblJlc3VsdFJlYWR5KHN1bW1hcnkpKTtcbiAgfVxuXG4gIHByaXZhdGUgb25TdGF0ZUNoYW5nZWQoc3Q6IEdhbWVTdGF0ZVNuYXBzaG90KTogdm9pZCB7XG4gICAgdGhpcy5jdXJyZW50U3RhdGUgPSBzdDtcblxuICAgIGNvbnN0IGlzVGl0bGUgPSBzdC5tb2RlID09PSAndGl0bGUnO1xuICAgIHRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFpc1RpdGxlKTtcbiAgICB0aGlzLnRvcEh1ZC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBpc1RpdGxlKTtcbiAgICB0aGlzLm1hbnVhbERvY2suY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc3QubW9kZSAhPT0gJ21hbnVhbCcpO1xuICAgIHRoaXMucmFjZURvY2suY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc3QubW9kZSAhPT0gJ3JhY2UnKTtcblxuICAgIGlmIChzdC5zY3JlZW4gIT09ICdnYW1lb3ZlcicpIHtcbiAgICAgIHRoaXMucmVzdWx0TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfVxuXG4gICAgLy8gVG9wIEhVRCB2YWx1ZXNcbiAgICB0aGlzLmh1ZE1vZGVCYWRnZS50ZXh0Q29udGVudCA9XG4gICAgICBzdC5tb2RlID09PSAnbWFudWFsJ1xuICAgICAgICA/IGBNQU5VQUwgXHUyMDIyICR7QUxHT19NRVRBW3N0Lm1hbnVhbEFsZ29dLnNob3J0TmFtZX0gKE49JHtzdC5tYW51YWxOfSlgXG4gICAgICAgIDogYEJFTkNITUFSSyBSQUNFIFx1MjAyMiBOPSR7c3QucmFjZU59YDtcbiAgICB0aGlzLmh1ZFNjb3JlLnRleHRDb250ZW50ID0gc3Quc2NvcmUudG9Mb2NhbGVTdHJpbmcoKTtcbiAgICB0aGlzLmh1ZE11bHQudGV4dENvbnRlbnQgPSBgJHtzdC5tdWx0aXBsaWVyLnRvRml4ZWQoMSl9XHUwMEQ3YDtcbiAgICB0aGlzLmh1ZE11bHQuY2xhc3NMaXN0LnRvZ2dsZSgnb3ZlcnRpbWUnLCBzdC5vdmVydGltZSk7XG4gICAgdGhpcy5odWRSdXNoRmlsbC5zdHlsZS53aWR0aCA9IGAke01hdGgubWluKDEwMCwgTWF0aC5tYXgoMCwgc3QucnVzaE1ldGVyKSl9JWA7XG4gICAgdGhpcy5odWRSdXNoQmFkZ2UudGV4dENvbnRlbnQgPSBzdC5vdmVydGltZSA/ICdPVkVSVElNRSBDUlVOQ0ghJyA6IGBSVVNIICR7c3QucnVzaE1ldGVyfSVgO1xuICAgIHRoaXMuaHVkUnVzaEJhZGdlLmNsYXNzTGlzdC50b2dnbGUoJ292ZXJ0aW1lJywgc3Qub3ZlcnRpbWUpO1xuICAgIHRoaXMuaHVkVGltZXIudGV4dENvbnRlbnQgPSBgJHtzdC5lbGFwc2VkU2VjLnRvRml4ZWQoMSl9c2A7XG5cbiAgICAvLyBTeW5jIGFjdGl2ZSB0b2dnbGUgcGlsbHNcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtbWFudWFsLWFsZ29dJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgYnRuLmRhdGFzZXQubWFudWFsQWxnbyA9PT0gc3QubWFudWFsQWxnbyk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLW1hbnVhbC1uXScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIE51bWJlcihidG4uZGF0YXNldC5tYW51YWxOKSA9PT0gc3QubWFudWFsTik7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXJhY2UtYWxnb10nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBzdC5yYWNlQWxnb3MuaW5jbHVkZXMoYnRuLmRhdGFzZXQucmFjZUFsZ28gYXMgQWxnb0lkKSk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXJhY2Utbl0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBOdW1iZXIoYnRuLmRhdGFzZXQucmFjZU4pID09PSBzdC5yYWNlTik7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXJhY2UtcGF0dGVybl0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBidG4uZGF0YXNldC5yYWNlUGF0dGVybiA9PT0gc3QucmFjZVBhdHRlcm4pO1xuICAgIH0pO1xuXG4gICAgdGhpcy5yYWNlQnRuUGxheS50ZXh0Q29udGVudCA9IHN0LnJhY2VQYXVzZWQgfHwgIXN0LnJhY2VSdW5uaW5nID8gJ1JFU1VNRScgOiAnUEFVU0UnO1xuICAgIHRoaXMucmFjZVNwZWVkTGFiZWwudGV4dENvbnRlbnQgPSBzdC5yYWNlU3BlZWQgPj0gMjUgPyAnTUFYJyA6IGAke3N0LnJhY2VTcGVlZH1cdTAwRDdgO1xuICB9XG5cbiAgcHJpdmF0ZSBvbk1hbnVhbFVwZGF0ZWQoc25hcDogTWFudWFsU25hcHNob3QpOiB2b2lkIHtcbiAgICB0aGlzLm1hbnVhbFByb21wdEhlYWQudGV4dENvbnRlbnQgPSBzbmFwLnByb21wdC5oZWFkbGluZTtcbiAgICB0aGlzLm1hbnVhbFByb21wdEhpbnQudGV4dENvbnRlbnQgPSBzbmFwLnByb21wdC5oaW50O1xuXG4gICAgaWYgKHNuYXAucHJvbXB0LnByaW1hcnlMYWJlbCkge1xuICAgICAgdGhpcy5tYW51YWxCdG5QcmltYXJ5LnRleHRDb250ZW50ID0gc25hcC5wcm9tcHQucHJpbWFyeUxhYmVsO1xuICAgICAgdGhpcy5tYW51YWxCdG5QcmltYXJ5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLm1hbnVhbEJ0blByaW1hcnkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfVxuXG4gICAgaWYgKHNuYXAucHJvbXB0LnNlY29uZGFyeUxhYmVsKSB7XG4gICAgICB0aGlzLm1hbnVhbEJ0blNlY29uZGFyeS50ZXh0Q29udGVudCA9IHNuYXAucHJvbXB0LnNlY29uZGFyeUxhYmVsO1xuICAgICAgdGhpcy5tYW51YWxCdG5TZWNvbmRhcnkuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMubWFudWFsQnRuU2Vjb25kYXJ5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cblxuICAgIHRoaXMubWFudWFsVHVyYm9Db3VudC50ZXh0Q29udGVudCA9IGBcdTAwRDcke3NuYXAudHVyYm9DaGFyZ2VzfWA7XG4gICAgdGhpcy5tYW51YWxCdG5UdXJiby5kaXNhYmxlZCA9IHNuYXAudHVyYm9DaGFyZ2VzIDw9IDAgfHwgc25hcC5waGFzZSA9PT0gJ2NvbXBsZXRlJztcbiAgICB0aGlzLm1hbnVhbENtcENvdW50LnRleHRDb250ZW50ID0gU3RyaW5nKHNuYXAuY29tcGFyaXNvbnMpO1xuICAgIHRoaXMubWFudWFsU3dwQ291bnQudGV4dENvbnRlbnQgPSBTdHJpbmcoc25hcC5zd2Fwcyk7XG4gICAgdGhpcy5tYW51YWxQcm9ncmVzc0ZpbGwuc3R5bGUud2lkdGggPSBgJHtNYXRoLnJvdW5kKHNuYXAucHJvZ3Jlc3MgKiAxMDApfSVgO1xuICB9XG5cbiAgcHJpdmF0ZSBvblJhY2VVcGRhdGVkKGxhbmVzOiBSYWNlTGFuZVNuYXBzaG90W10pOiB2b2lkIHtcbiAgICBjb25zdCBtYXhDbXAgPSBNYXRoLm1heCgxMCwgLi4ubGFuZXMubWFwKChsKSA9PiBsLmNvbXBhcmlzb25zKSk7XG4gICAgY29uc3QgbWF4U3dwID0gTWF0aC5tYXgoMTAsIC4uLmxhbmVzLm1hcCgobCkgPT4gbC5zd2FwcykpO1xuXG4gICAgY29uc3QgYnVpbGRSb3dzID0gKG1ldHJpYzogJ2NvbXBhcmlzb25zJyB8ICdzd2FwcycsIG1heFZhbDogbnVtYmVyKTogc3RyaW5nID0+XG4gICAgICBsYW5lc1xuICAgICAgICAubWFwKChsKSA9PiB7XG4gICAgICAgICAgY29uc3QgbWV0YSA9IEFMR09fTUVUQVtsLmFsZ29dO1xuICAgICAgICAgIGNvbnN0IHZhbCA9IGxbbWV0cmljXTtcbiAgICAgICAgICBjb25zdCBwY3QgPSBNYXRoLm1pbigxMDAsICh2YWwgLyBtYXhWYWwpICogMTAwKTtcbiAgICAgICAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiYXItcm93XCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJhci1sYWJlbFwiIHN0eWxlPVwiY29sb3I6JHttZXRhLmNvbG9ySGV4fVwiPiR7bWV0YS5zaG9ydE5hbWV9PC9zcGFuPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJhci10cmFja1wiPjxkaXYgY2xhc3M9XCJiYXItZmlsbFwiIHN0eWxlPVwid2lkdGg6JHtwY3QudG9GaXhlZCgxKX0lO2JhY2tncm91bmQ6JHttZXRhLmNvbG9ySGV4fVwiPjwvZGl2PjwvZGl2PlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiYXItdmFsXCI+JHt2YWwudG9Mb2NhbGVTdHJpbmcoKX08L3NwYW4+XG4gICAgICAgICAgPC9kaXY+YDtcbiAgICAgICAgfSlcbiAgICAgICAgLmpvaW4oJycpO1xuXG4gICAgdGhpcy5yYWNlQ21wR3JhcGguaW5uZXJIVE1MID0gYnVpbGRSb3dzKCdjb21wYXJpc29ucycsIG1heENtcCk7XG4gICAgdGhpcy5yYWNlU3dwR3JhcGguaW5uZXJIVE1MID0gYnVpbGRSb3dzKCdzd2FwcycsIG1heFN3cCk7XG4gIH1cblxuICBwcml2YXRlIG9uUmVzdWx0UmVhZHkoc3VtbWFyeTogUmVzdWx0U3VtbWFyeSk6IHZvaWQge1xuICAgIHRoaXMubGFzdFN1bW1hcnkgPSBzdW1tYXJ5O1xuICAgIHRoaXMucmVzR3JhZGUudGV4dENvbnRlbnQgPSBzdW1tYXJ5LmdyYWRlO1xuICAgIHRoaXMucmVzSGVhZGxpbmUudGV4dENvbnRlbnQgPSBzdW1tYXJ5LmhlYWRsaW5lO1xuICAgIHRoaXMucmVzSW5zaWdodC50ZXh0Q29udGVudCA9IHN1bW1hcnkuaW5zaWdodDtcblxuICAgIGlmIChzdW1tYXJ5Lm1vZGUgPT09ICdyYWNlJyAmJiBzdW1tYXJ5LmxhbmVzKSB7XG4gICAgICBjb25zdCBzb3J0ZWQgPSBbLi4uc3VtbWFyeS5sYW5lc10uc29ydCgoYSwgYikgPT4gYS5maW5pc2hPcmRlciAtIGIuZmluaXNoT3JkZXIpO1xuICAgICAgdGhpcy5yZXNTdGF0cy5pbm5lckhUTUwgPSBzb3J0ZWRcbiAgICAgICAgLm1hcCgobCkgPT4ge1xuICAgICAgICAgIGNvbnN0IG1ldGEgPSBBTEdPX01FVEFbbC5hbGdvXTtcbiAgICAgICAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJyZXMtcm93XCI+XG4gICAgICAgICAgICA8c3BhbiBzdHlsZT1cImNvbG9yOiR7bWV0YS5jb2xvckhleH07Zm9udC13ZWlnaHQ6NzAwXCI+IyR7bC5maW5pc2hPcmRlcn0gJHttZXRhLm5hbWV9ICgke21ldGEuY29tcGxleGl0eX0pPC9zcGFuPlxuICAgICAgICAgICAgPHNwYW4+Q01QOiA8Yj4ke2wuY29tcGFyaXNvbnMudG9Mb2NhbGVTdHJpbmcoKX08L2I+IFx1MjAyMiBTV1A6IDxiPiR7bC5zd2Fwcy50b0xvY2FsZVN0cmluZygpfTwvYj48L3NwYW4+XG4gICAgICAgICAgPC9kaXY+YDtcbiAgICAgICAgfSlcbiAgICAgICAgLmpvaW4oJycpICtcbiAgICAgICAgYDxkaXYgY2xhc3M9XCJyZXMtcm93IHJlcy1zY29yZS1yb3dcIj48c3Bhbj5TQ09SRTogPGI+JHtzdW1tYXJ5LnNjb3JlLnRvTG9jYWxlU3RyaW5nKCl9PC9iPjwvc3Bhbj48c3Bhbj5PVkVSVElNRSBCT05VUzogPGI+KyR7c3VtbWFyeS5vdmVydGltZUJvbnVzLnRvTG9jYWxlU3RyaW5nKCl9PC9iPjwvc3Bhbj48L2Rpdj5gO1xuXG4gICAgICB0aGlzLnJlc1ByaW1hcnlDdGEudGV4dENvbnRlbnQgPVxuICAgICAgICBzdW1tYXJ5Lm4gPT09IDE2ID8gJ1NDQUxFIFVQIFRPIE49MTI4IFx1MjE5MicgOiAnUkFDRSBBTEwgNCBPTiBOPTEyOCBcdTIxOTInO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnJlc1N0YXRzLmlubmVySFRNTCA9IGBcbiAgICAgICAgPGRpdiBjbGFzcz1cInJlcy1yb3dcIj48c3Bhbj5DT01QQVJJU09OUzogPGI+JHtzdW1tYXJ5LmNvbXBhcmlzb25zID8/IDB9PC9iPjwvc3Bhbj48c3Bhbj5TV0FQUzogPGI+JHtzdW1tYXJ5LnN3YXBzID8/IDB9PC9iPjwvc3Bhbj48L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInJlcy1yb3dcIj48c3Bhbj5USU1FOiA8Yj4ke3N1bW1hcnkuZWxhcHNlZFNlYy50b0ZpeGVkKDEpfXM8L2I+PC9zcGFuPjxzcGFuPk1JU1RBS0VTOiA8Yj4ke3N1bW1hcnkubWlzdGFrZXMgPz8gMH08L2I+PC9zcGFuPjwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwicmVzLXJvdyByZXMtc2NvcmUtcm93XCI+PHNwYW4+U0NPUkU6IDxiPiR7c3VtbWFyeS5zY29yZS50b0xvY2FsZVN0cmluZygpfTwvYj48L3NwYW4+PHNwYW4+T1ZFUlRJTUUgQk9OVVM6IDxiPiske3N1bW1hcnkub3ZlcnRpbWVCb251cy50b0xvY2FsZVN0cmluZygpfTwvYj48L3NwYW4+PC9kaXY+XG4gICAgICBgO1xuICAgICAgY29uc3QgY3VySWR4ID0gQUxMX0FMR09TLmluZGV4T2Yoc3VtbWFyeS5hbGdvID8/ICdidWJibGUnKTtcbiAgICAgIHRoaXMucmVzUHJpbWFyeUN0YS50ZXh0Q29udGVudCA9XG4gICAgICAgIGN1cklkeCA+PSAwICYmIGN1cklkeCA8IEFMTF9BTEdPUy5sZW5ndGggLSAxXG4gICAgICAgICAgPyBgTUFTVEVSICR7QUxHT19NRVRBW0FMTF9BTEdPU1tjdXJJZHggKyAxXV0uc2hvcnROYW1lfSBcdTIxOTJgXG4gICAgICAgICAgOiAnQkVOQ0hNQVJLIFJBQ0UgKDE2IHZzIDEyOCkgXHUyMTkyJztcbiAgICB9XG5cbiAgICB0aGlzLnJlc3VsdE1vZGFsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQSxhQUFPLFVBQVUsV0FBVztBQUFBO0FBQUE7OztBQ0E1QjtBQUFBO0FBQUE7QUFFQSxVQUFJLE1BQU0sT0FBTyxVQUFVO0FBQTNCLFVBQ0ksU0FBUztBQVNiLGVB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
