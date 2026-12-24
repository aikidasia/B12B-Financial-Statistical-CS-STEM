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

  // ../tmp/pf-build-phaser-shim-CCVFNL/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-CCVFNL/phaser-global-shim.cjs"(exports, module) {
      module.exports = globalThis.Phaser;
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

  // src/levels.ts
  function makeGrid(cols, rows, overrides) {
    const grid = [];
    for (let y = 0; y < rows; y++) {
      const row = [];
      for (let x = 0; x < cols; x++) {
        row.push("floor");
      }
      grid.push(row);
    }
    for (const o of overrides) {
      if (o.y >= 0 && o.y < rows && o.x >= 0 && o.x < cols) {
        grid[o.y][o.x] = o.kind;
      }
    }
    return grid;
  }
  var LEVELS = [
    // =========================================================================
    // LEVEL 1: Off-by-One Boundary (< vs <=) — stops 1 tile short
    // =========================================================================
    {
      id: 1,
      code: "L1",
      title: "Short Circuit",
      concept: "Off-by-One Boundary (< vs <=)",
      briefing: "Bot stops 1 tile short of the Delivery Pad. Trace the loop condition and patch the operator.",
      gridCols: 6,
      gridRows: 3,
      tiles: makeGrid(6, 3, [
        { x: 0, y: 0, kind: "void" },
        { x: 1, y: 0, kind: "void" },
        { x: 2, y: 0, kind: "void" },
        { x: 3, y: 0, kind: "void" },
        { x: 4, y: 0, kind: "void" },
        { x: 5, y: 0, kind: "void" },
        { x: 0, y: 2, kind: "void" },
        { x: 1, y: 2, kind: "void" },
        { x: 2, y: 2, kind: "void" },
        { x: 3, y: 2, kind: "void" },
        { x: 4, y: 2, kind: "void" },
        { x: 5, y: 2, kind: "void" },
        { x: 4, y: 1, kind: "pad" },
        { x: 5, y: 1, kind: "hazard" }
      ]),
      startPos: { x: 0, y: 1, dir: "E" },
      padPos: { x: 4, y: 1 },
      maxIterations: 10,
      loopHighlightNodeIds: ["cond", "inc"],
      viewBox: { width: 520, height: 390 },
      watchVars: ["steps", "target"],
      nodes: [
        {
          id: "start",
          type: "start",
          x: 210,
          y: 34,
          label: "START",
          op: { kind: "start" }
        },
        {
          id: "init",
          type: "process",
          x: 210,
          y: 96,
          label: "steps = 1, target = 4",
          op: { kind: "init", vars: { steps: 1, target: 4 } }
        },
        {
          id: "cond",
          type: "decision",
          x: 210,
          y: 184,
          label: "steps {patch} target",
          op: { kind: "compare", leftVar: "steps", rightVarOrNum: "target", defaultOp: "<" },
          patch: {
            options: [
              { id: "lt", label: "<", value: "<" },
              { id: "lte", label: "<=", value: "<=" },
              { id: "gt", label: ">", value: ">" }
            ],
            initialIndex: 0,
            correctValue: "<=",
            hint: "Because steps starts at 1, steps < 4 only runs for 1, 2, 3 (3 tiles). Use <= for 4 tiles!"
          }
        },
        {
          id: "move",
          type: "process",
          x: 210,
          y: 276,
          label: "MOVE FORWARD",
          sublabel: "1 tile",
          op: { kind: "move", steps: 1 }
        },
        {
          id: "inc",
          type: "process",
          x: 210,
          y: 344,
          label: "steps = steps + 1",
          op: { kind: "increment", varName: "steps", defaultDelta: 1 }
        },
        {
          id: "end",
          type: "end",
          x: 425,
          y: 184,
          label: "DELIVER",
          op: { kind: "end" }
        }
      ],
      edges: [
        { from: "start", to: "init" },
        { from: "init", to: "cond" },
        { from: "cond", to: "move", branch: "true", labelPos: [228, 238] },
        { from: "cond", to: "end", branch: "false", labelPos: [332, 170] },
        { from: "move", to: "inc" },
        {
          from: "inc",
          to: "cond",
          isLoopBack: true,
          points: [
            [112, 344],
            [54, 344],
            [54, 184],
            [112, 184]
          ]
        }
      ]
    },
    // =========================================================================
    // LEVEL 2: Missing Counter Increment (i = i + 0) -> Infinite Loop
    // =========================================================================
    {
      id: 2,
      code: "L2",
      title: "Frozen Counter",
      concept: "Infinite Loop & Counter Increment",
      briefing: "The bot loads 3 cargo units before rolling to the pad, but its loop never ends! Patch the counter.",
      gridCols: 6,
      gridRows: 3,
      tiles: makeGrid(6, 3, [
        { x: 0, y: 0, kind: "void" },
        { x: 1, y: 0, kind: "void" },
        { x: 2, y: 0, kind: "void" },
        { x: 3, y: 0, kind: "void" },
        { x: 4, y: 0, kind: "void" },
        { x: 5, y: 0, kind: "void" },
        { x: 0, y: 2, kind: "void" },
        { x: 1, y: 2, kind: "void" },
        { x: 2, y: 2, kind: "void" },
        { x: 3, y: 2, kind: "void" },
        { x: 4, y: 2, kind: "void" },
        { x: 5, y: 2, kind: "void" },
        { x: 4, y: 1, kind: "pad" },
        { x: 5, y: 1, kind: "hazard" }
      ]),
      startPos: { x: 1, y: 1, dir: "E" },
      padPos: { x: 4, y: 1 },
      requiredCargo: 3,
      maxIterations: 7,
      loopHighlightNodeIds: ["cond", "inc"],
      viewBox: { width: 560, height: 400 },
      watchVars: ["i", "cargo", "goal"],
      nodes: [
        {
          id: "start",
          type: "start",
          x: 205,
          y: 30,
          label: "START",
          op: { kind: "start" }
        },
        {
          id: "init",
          type: "process",
          x: 205,
          y: 88,
          label: "i = 0, cargo = 0, goal = 3",
          op: { kind: "init", vars: { i: 0, cargo: 0, goal: 3 } }
        },
        {
          id: "cond",
          type: "decision",
          x: 205,
          y: 174,
          label: "i < goal",
          op: { kind: "compare", leftVar: "i", rightVarOrNum: "goal", defaultOp: "<" }
        },
        {
          id: "load",
          type: "process",
          x: 205,
          y: 264,
          label: "LOAD CARGO (+1)",
          sublabel: "cargo = cargo + 1",
          op: { kind: "loadCargo", varName: "cargo", delta: 1 }
        },
        {
          id: "inc",
          type: "process",
          x: 205,
          y: 338,
          label: "i = i {patch}",
          op: { kind: "increment", varName: "i", defaultDelta: 0 },
          patch: {
            options: [
              { id: "plus0", label: "+ 0", value: "0" },
              { id: "plus1", label: "+ 1", value: "1" },
              { id: "plus2", label: "+ 2", value: "2" }
            ],
            initialIndex: 0,
            correctValue: "1",
            hint: "With i = i + 0, i never reaches 3! Patch to + 1 so it loads exactly 3 cargo."
          }
        },
        {
          id: "drive",
          type: "process",
          x: 455,
          y: 174,
          label: "DRIVE TO PAD",
          sublabel: "3 tiles east",
          op: { kind: "move", steps: 3 }
        },
        {
          id: "end",
          type: "end",
          x: 455,
          y: 264,
          label: "DELIVER",
          op: { kind: "end" }
        }
      ],
      edges: [
        { from: "start", to: "init" },
        { from: "init", to: "cond" },
        { from: "cond", to: "load", branch: "true", labelPos: [223, 226] },
        { from: "cond", to: "drive", branch: "false", labelPos: [326, 158] },
        { from: "load", to: "inc" },
        {
          from: "inc",
          to: "cond",
          isLoopBack: true,
          points: [
            [110, 338],
            [44, 338],
            [44, 174],
            [112, 174]
          ]
        },
        { from: "drive", to: "end" }
      ]
    },
    // =========================================================================
    // LEVEL 3: Overshoot into Hazard (steps <= limit when starting at 0)
    // =========================================================================
    {
      id: 3,
      code: "L3",
      title: "Laser Overshoot",
      concept: "0-Based Index Overshoot (<= vs <)",
      briefing: "Danger! The bot overshoots the pad and slams into the laser bumper. Fix the loop boundary.",
      gridCols: 6,
      gridRows: 3,
      tiles: makeGrid(6, 3, [
        { x: 0, y: 0, kind: "void" },
        { x: 1, y: 0, kind: "void" },
        { x: 2, y: 0, kind: "void" },
        { x: 3, y: 0, kind: "void" },
        { x: 4, y: 0, kind: "void" },
        { x: 5, y: 0, kind: "void" },
        { x: 0, y: 2, kind: "void" },
        { x: 1, y: 2, kind: "void" },
        { x: 2, y: 2, kind: "void" },
        { x: 3, y: 2, kind: "void" },
        { x: 4, y: 2, kind: "void" },
        { x: 5, y: 2, kind: "void" },
        { x: 3, y: 1, kind: "pad" },
        { x: 4, y: 1, kind: "hazard" },
        { x: 5, y: 1, kind: "hazard" }
      ]),
      startPos: { x: 0, y: 1, dir: "E" },
      padPos: { x: 3, y: 1 },
      maxIterations: 10,
      loopHighlightNodeIds: ["cond", "inc"],
      viewBox: { width: 520, height: 390 },
      watchVars: ["steps", "limit"],
      nodes: [
        {
          id: "start",
          type: "start",
          x: 210,
          y: 34,
          label: "START",
          op: { kind: "start" }
        },
        {
          id: "init",
          type: "process",
          x: 210,
          y: 96,
          label: "steps = 0, limit = 3",
          op: { kind: "init", vars: { steps: 0, limit: 3 } }
        },
        {
          id: "cond",
          type: "decision",
          x: 210,
          y: 184,
          label: "steps {patch} limit",
          op: { kind: "compare", leftVar: "steps", rightVarOrNum: "limit", defaultOp: "<=" },
          patch: {
            options: [
              { id: "lte", label: "<=", value: "<=" },
              { id: "lt", label: "<", value: "<" },
              { id: "eq", label: "==", value: "==" }
            ],
            initialIndex: 0,
            correctValue: "<",
            hint: "Starting at 0, steps <= 3 runs 4 times (0,1,2,3) and hits the laser! Patch to <."
          }
        },
        {
          id: "move",
          type: "process",
          x: 210,
          y: 276,
          label: "MOVE FORWARD",
          sublabel: "1 tile",
          op: { kind: "move", steps: 1 }
        },
        {
          id: "inc",
          type: "process",
          x: 210,
          y: 344,
          label: "steps = steps + 1",
          op: { kind: "increment", varName: "steps", defaultDelta: 1 }
        },
        {
          id: "end",
          type: "end",
          x: 425,
          y: 184,
          label: "DELIVER",
          op: { kind: "end" }
        }
      ],
      edges: [
        { from: "start", to: "init" },
        { from: "init", to: "cond" },
        { from: "cond", to: "move", branch: "true", labelPos: [228, 238] },
        { from: "cond", to: "end", branch: "false", labelPos: [332, 170] },
        { from: "move", to: "inc" },
        {
          from: "inc",
          to: "cond",
          isLoopBack: true,
          points: [
            [112, 344],
            [54, 344],
            [54, 184],
            [112, 184]
          ]
        }
      ]
    },
    // =========================================================================
    // LEVEL 4: Conditional if/else inside a while loop (Corner Router)
    // =========================================================================
    {
      id: 4,
      code: "L4",
      title: "Corner Router",
      concept: "If / Else Branch Inside a Loop",
      briefing: "The warehouse bends south at step 2! Inspect the IF branch inside the loop and fix the turn.",
      gridCols: 5,
      gridRows: 4,
      tiles: makeGrid(5, 4, [
        { x: 0, y: 0, kind: "void" },
        { x: 1, y: 0, kind: "void" },
        { x: 2, y: 0, kind: "hazard" },
        { x: 3, y: 0, kind: "void" },
        { x: 4, y: 0, kind: "void" },
        { x: 3, y: 1, kind: "hazard" },
        { x: 4, y: 1, kind: "void" },
        { x: 0, y: 2, kind: "void" },
        { x: 1, y: 2, kind: "void" },
        { x: 3, y: 2, kind: "void" },
        { x: 4, y: 2, kind: "void" },
        { x: 0, y: 3, kind: "void" },
        { x: 1, y: 3, kind: "void" },
        { x: 2, y: 3, kind: "pad" },
        { x: 3, y: 3, kind: "void" },
        { x: 4, y: 3, kind: "void" }
      ]),
      startPos: { x: 0, y: 1, dir: "E" },
      padPos: { x: 2, y: 3 },
      maxIterations: 10,
      loopHighlightNodeIds: ["cond", "inc"],
      viewBox: { width: 580, height: 486 },
      watchVars: ["step", "total"],
      nodes: [
        {
          id: "start",
          type: "start",
          x: 268,
          y: 26,
          label: "START",
          op: { kind: "start" }
        },
        {
          id: "init",
          type: "process",
          x: 268,
          y: 80,
          label: "step = 0, total = 4",
          op: { kind: "init", vars: { step: 0, total: 4 } }
        },
        {
          id: "cond",
          type: "decision",
          x: 268,
          y: 152,
          label: "step < total",
          op: { kind: "compare", leftVar: "step", rightVarOrNum: "total", defaultOp: "<" }
        },
        {
          id: "if_turn",
          type: "decision",
          x: 268,
          y: 244,
          label: "step == 2",
          op: { kind: "compare", leftVar: "step", rightVarOrNum: 2, defaultOp: "==" }
        },
        {
          id: "branch_true",
          type: "process",
          x: 162,
          y: 326,
          label: "{patch}",
          op: { kind: "turn", defaultAction: "turnLeft" },
          patch: {
            options: [
              { id: "left", label: "TURN LEFT", value: "turnLeft" },
              { id: "right", label: "TURN RIGHT", value: "turnRight" },
              { id: "straight", label: "KEEP STRAIGHT", value: "straight" }
            ],
            initialIndex: 0,
            correctValue: "turnRight",
            hint: "Facing East at (2,1), TURN LEFT aims North into the hazard. Patch to TURN RIGHT (South)!"
          }
        },
        {
          id: "branch_false",
          type: "process",
          x: 386,
          y: 326,
          label: "KEEP STRAIGHT",
          op: { kind: "noop" }
        },
        {
          id: "move",
          type: "process",
          x: 268,
          y: 394,
          label: "MOVE FORWARD",
          op: { kind: "move", steps: 1 }
        },
        {
          id: "inc",
          type: "process",
          x: 268,
          y: 454,
          label: "step = step + 1",
          op: { kind: "increment", varName: "step", defaultDelta: 1 }
        },
        {
          id: "end",
          type: "end",
          x: 505,
          y: 152,
          label: "DELIVER",
          op: { kind: "end" }
        }
      ],
      edges: [
        { from: "start", to: "init" },
        { from: "init", to: "cond" },
        { from: "cond", to: "if_turn", branch: "true", labelPos: [298, 198] },
        { from: "cond", to: "end", branch: "false", labelPos: [396, 136] },
        {
          from: "if_turn",
          to: "branch_true",
          branch: "true",
          points: [
            [176, 244],
            [134, 244],
            [134, 300]
          ],
          labelPos: [134, 228]
        },
        {
          from: "if_turn",
          to: "branch_false",
          branch: "false",
          points: [
            [360, 244],
            [402, 244],
            [402, 300]
          ],
          labelPos: [402, 228]
        },
        {
          from: "branch_true",
          to: "move",
          points: [
            [162, 350],
            [162, 394],
            [172, 394]
          ]
        },
        {
          from: "branch_false",
          to: "move",
          points: [
            [386, 350],
            [386, 394],
            [364, 394]
          ]
        },
        { from: "move", to: "inc" },
        {
          from: "inc",
          to: "cond",
          isLoopBack: true,
          points: [
            [172, 454],
            [34, 454],
            [34, 152],
            [172, 152]
          ]
        }
      ]
    },
    // =========================================================================
    // LEVEL 5: Double Patch — Off-by-One + Conditional Pickup Index
    // =========================================================================
    {
      id: 5,
      code: "L5",
      title: "Express Audit",
      concept: "Two-Bug Trace: Boundary + IF Condition",
      briefing: "Pick up the parcel at tile 2 and deliver it to tile 4 without hitting the laser! Two bugs hide in this flowchart.",
      gridCols: 6,
      gridRows: 3,
      tiles: makeGrid(6, 3, [
        { x: 0, y: 0, kind: "void" },
        { x: 1, y: 0, kind: "void" },
        { x: 2, y: 0, kind: "void" },
        { x: 3, y: 0, kind: "void" },
        { x: 4, y: 0, kind: "void" },
        { x: 5, y: 0, kind: "void" },
        { x: 0, y: 2, kind: "void" },
        { x: 1, y: 2, kind: "void" },
        { x: 2, y: 2, kind: "void" },
        { x: 3, y: 2, kind: "void" },
        { x: 4, y: 2, kind: "void" },
        { x: 5, y: 2, kind: "void" },
        { x: 4, y: 1, kind: "pad" },
        { x: 5, y: 1, kind: "hazard" }
      ]),
      startPos: { x: 0, y: 1, dir: "E" },
      padPos: { x: 4, y: 1 },
      crates: [{ x: 2, y: 1 }],
      requiredCargo: 1,
      maxIterations: 10,
      loopHighlightNodeIds: ["cond", "inc"],
      viewBox: { width: 580, height: 486 },
      watchVars: ["pos", "goal", "cargo"],
      nodes: [
        {
          id: "start",
          type: "start",
          x: 268,
          y: 26,
          label: "START",
          op: { kind: "start" }
        },
        {
          id: "init",
          type: "process",
          x: 268,
          y: 80,
          label: "pos = 0, goal = 4, cargo = 0",
          op: { kind: "init", vars: { pos: 0, goal: 4, cargo: 0 } }
        },
        {
          id: "cond",
          type: "decision",
          x: 268,
          y: 152,
          label: "pos {patch} goal",
          op: { kind: "compare", leftVar: "pos", rightVarOrNum: "goal", defaultOp: "<=" },
          patch: {
            options: [
              { id: "lte", label: "<=", value: "<=" },
              { id: "lt", label: "<", value: "<" },
              { id: "gt", label: ">", value: ">" }
            ],
            initialIndex: 0,
            correctValue: "<",
            hint: "pos starts at 0, so pos <= 4 moves 5 tiles into the hazard! Patch to <."
          }
        },
        {
          id: "if_crate",
          type: "decision",
          x: 268,
          y: 244,
          label: "pos == {patch}",
          op: { kind: "compare", leftVar: "pos", rightVarOrNum: 3, defaultOp: "==" },
          patch: {
            options: [
              { id: "v3", label: "3", value: "3" },
              { id: "v2", label: "2", value: "2" },
              { id: "v1", label: "1", value: "1" }
            ],
            initialIndex: 0,
            correctValue: "2",
            hint: "Check the grid coordinates: the parcel crate sits at tile x = 2!"
          }
        },
        {
          id: "pickup",
          type: "process",
          x: 162,
          y: 326,
          label: "PICK UP CRATE",
          sublabel: "cargo = 1",
          op: { kind: "pickupCrate", varName: "cargo" }
        },
        {
          id: "skip",
          type: "process",
          x: 386,
          y: 326,
          label: "SKIP",
          op: { kind: "noop" }
        },
        {
          id: "move",
          type: "process",
          x: 268,
          y: 394,
          label: "MOVE FORWARD",
          op: { kind: "move", steps: 1 }
        },
        {
          id: "inc",
          type: "process",
          x: 268,
          y: 454,
          label: "pos = pos + 1",
          op: { kind: "increment", varName: "pos", defaultDelta: 1 }
        },
        {
          id: "end",
          type: "end",
          x: 505,
          y: 152,
          label: "DELIVER",
          op: { kind: "end" }
        }
      ],
      edges: [
        { from: "start", to: "init" },
        { from: "init", to: "cond" },
        { from: "cond", to: "if_crate", branch: "true", labelPos: [298, 198] },
        { from: "cond", to: "end", branch: "false", labelPos: [396, 136] },
        {
          from: "if_crate",
          to: "pickup",
          branch: "true",
          points: [
            [176, 244],
            [134, 244],
            [134, 300]
          ],
          labelPos: [134, 228]
        },
        {
          from: "if_crate",
          to: "skip",
          branch: "false",
          points: [
            [360, 244],
            [402, 244],
            [402, 300]
          ],
          labelPos: [402, 228]
        },
        {
          from: "pickup",
          to: "move",
          points: [
            [162, 350],
            [162, 394],
            [172, 394]
          ]
        },
        {
          from: "skip",
          to: "move",
          points: [
            [386, 350],
            [386, 394],
            [364, 394]
          ]
        },
        { from: "move", to: "inc" },
        {
          from: "inc",
          to: "cond",
          isLoopBack: true,
          points: [
            [172, 454],
            [34, 454],
            [34, 152],
            [172, 152]
          ]
        }
      ]
    }
  ];

  // src/engine/interpreter.ts
  var DIR_DELTA = {
    E: { dx: 1, dy: 0 },
    S: { dx: 0, dy: 1 },
    W: { dx: -1, dy: 0 },
    N: { dx: 0, dy: -1 }
  };
  var DIR_ORDER = ["E", "S", "W", "N"];
  var FlowchartInterpreter = class {
    level;
    patches = {};
    vars = {};
    currentNodeId = "start";
    previousNodeId = null;
    iteration = 0;
    stepCount = 0;
    status = "ready";
    frozenNodeIds = [];
    bot;
    lastAlert = null;
    constructor(level) {
      this.level = level;
      this.bot = this.createInitialBot(level);
      this.initDefaultPatches();
      this.resetRun();
    }
    createInitialBot(level) {
      return {
        x: level.startPos.x,
        y: level.startPos.y,
        dir: level.startPos.dir,
        cargo: 0,
        cratesCollected: []
      };
    }
    loadLevel(level) {
      this.level = level;
      this.initDefaultPatches();
      this.resetRun();
    }
    initDefaultPatches() {
      this.patches = {};
      for (const node of this.level.nodes) {
        if (node.patch) {
          const opt = node.patch.options[node.patch.initialIndex] ?? node.patch.options[0];
          this.patches[node.id] = opt.value;
        }
      }
    }
    resetRun() {
      this.vars = {};
      for (const k of this.level.watchVars) {
        this.vars[k] = 0;
      }
      this.currentNodeId = "start";
      this.previousNodeId = null;
      this.iteration = 0;
      this.stepCount = 0;
      this.status = "ready";
      this.frozenNodeIds = [];
      this.lastAlert = null;
      this.bot = this.createInitialBot(this.level);
    }
    getPatchValue(nodeId) {
      return this.patches[nodeId];
    }
    getPatchLabel(node) {
      if (!node.patch) return "";
      const activeVal = this.patches[node.id];
      const opt = node.patch.options.find((o) => o.value === activeVal) ?? node.patch.options[0];
      return opt.label;
    }
    cyclePatch(nodeId, explicitValue) {
      const node = this.level.nodes.find((n) => n.id === nodeId);
      if (!node || !node.patch) return false;
      const opts = node.patch.options;
      if (explicitValue !== void 0) {
        const match = opts.find((o) => o.value === explicitValue);
        if (!match) return false;
        this.patches[nodeId] = match.value;
      } else {
        const curIdx = opts.findIndex((o) => o.value === this.patches[nodeId]);
        const nextIdx = (curIdx + 1) % opts.length;
        this.patches[nodeId] = opts[nextIdx].value;
      }
      this.resetRun();
      return true;
    }
    isTerminal() {
      return this.status === "victory" || this.status === "crashed" || this.status === "infinite_loop" || this.status === "short_stop" || this.status === "missing_cargo";
    }
    getNode(id) {
      return this.level.nodes.find((n) => n.id === id);
    }
    evalCompare(left, op, right) {
      switch (op) {
        case "<":
          return left < right;
        case "<=":
          return left <= right;
        case ">":
          return left > right;
        case ">=":
          return left >= right;
        case "==":
          return left === right;
        case "!=":
          return left !== right;
        default:
          return left < right;
      }
    }
    step() {
      const node = this.getNode(this.currentNodeId);
      if (!node || this.isTerminal()) {
        return {
          nodeId: this.currentNodeId,
          previousNodeId: this.previousNodeId,
          vars: { ...this.vars },
          changedVars: [],
          iteration: this.iteration,
          stepCount: this.stepCount,
          status: this.status,
          botAction: "none",
          bot: { ...this.bot, cratesCollected: [...this.bot.cratesCollected] },
          alertTitle: this.lastAlert?.title,
          alertMessage: this.lastAlert?.message,
          frozenNodeIds: this.frozenNodeIds.length > 0 ? [...this.frozenNodeIds] : void 0
        };
      }
      const prevNodeId = this.currentNodeId;
      const changedVars = [];
      let branchTaken;
      let botAction = "none";
      let alertTitle;
      let alertMessage;
      this.stepCount += 1;
      switch (node.op.kind) {
        case "start":
          break;
        case "init": {
          for (const [k, v] of Object.entries(node.op.vars)) {
            this.vars[k] = v;
            changedVars.push(k);
          }
          break;
        }
        case "compare": {
          const leftVal = this.vars[node.op.leftVar] ?? 0;
          let opStr = node.op.defaultOp;
          let rightVal;
          const patchVal = this.patches[node.id];
          if (patchVal !== void 0) {
            if (/^-?\d+$/.test(patchVal)) {
              rightVal = Number(patchVal);
            } else {
              opStr = patchVal;
              rightVal = typeof node.op.rightVarOrNum === "string" ? this.vars[node.op.rightVarOrNum] ?? 0 : node.op.rightVarOrNum;
            }
          } else {
            rightVal = typeof node.op.rightVarOrNum === "string" ? this.vars[node.op.rightVarOrNum] ?? 0 : node.op.rightVarOrNum;
          }
          const result = this.evalCompare(leftVal, opStr, rightVal);
          branchTaken = result ? "true" : "false";
          break;
        }
        case "turn": {
          const action = this.patches[node.id] ?? node.op.defaultAction;
          const idx = DIR_ORDER.indexOf(this.bot.dir);
          if (action === "turnRight") {
            this.bot.dir = DIR_ORDER[(idx + 1) % 4];
            botAction = "turn";
          } else if (action === "turnLeft") {
            this.bot.dir = DIR_ORDER[(idx + 3) % 4];
            botAction = "turn";
          }
          break;
        }
        case "move": {
          const count = node.op.steps ?? 1;
          const delta = DIR_DELTA[this.bot.dir];
          for (let s = 0; s < count; s++) {
            const nx = this.bot.x + delta.dx;
            const ny = this.bot.y + delta.dy;
            const outOfBounds = nx < 0 || ny < 0 || nx >= this.level.gridCols || ny >= this.level.gridRows;
            const tile = outOfBounds ? "void" : this.level.tiles[ny][nx];
            if (outOfBounds || tile === "void" || tile === "wall" || tile === "hazard") {
              if (!outOfBounds) {
                this.bot.x = nx;
                this.bot.y = ny;
              }
              this.status = "crashed";
              botAction = "crash";
              alertTitle = tile === "hazard" ? "HAZARD COLLISION!" : "OFF-TRACK CRASH!";
              alertMessage = tile === "hazard" ? `Bot overshot into the laser hazard at (${this.bot.x}, ${this.bot.y})! Check the Variable Watch and patch the bug.` : `Bot drove off the track at (${nx}, ${ny})! Inspect the branch or loop boundary.`;
              this.lastAlert = { title: alertTitle, message: alertMessage };
              this.frozenNodeIds = [node.id];
              this.previousNodeId = prevNodeId;
              return {
                nodeId: this.currentNodeId,
                previousNodeId: prevNodeId,
                vars: { ...this.vars },
                changedVars,
                iteration: this.iteration,
                stepCount: this.stepCount,
                botAction,
                status: this.status,
                alertTitle,
                alertMessage,
                frozenNodeIds: [...this.frozenNodeIds],
                bot: { ...this.bot, cratesCollected: [...this.bot.cratesCollected] }
              };
            }
            this.bot.x = nx;
            this.bot.y = ny;
            botAction = "move";
          }
          break;
        }
        case "loadCargo": {
          const nextVal = (this.vars[node.op.varName] ?? 0) + node.op.delta;
          this.vars[node.op.varName] = nextVal;
          this.bot.cargo += node.op.delta;
          changedVars.push(node.op.varName);
          botAction = "load";
          break;
        }
        case "pickupCrate": {
          const key = `${this.bot.x},${this.bot.y}`;
          const hasCrate = this.level.crates?.some((c) => c.x === this.bot.x && c.y === this.bot.y) && !this.bot.cratesCollected.includes(key);
          if (hasCrate) {
            this.bot.cratesCollected.push(key);
            this.bot.cargo += 1;
            this.vars[node.op.varName] = (this.vars[node.op.varName] ?? 0) + 1;
            changedVars.push(node.op.varName);
            botAction = "pickup";
          }
          break;
        }
        case "increment": {
          const patchVal = this.patches[node.id];
          const delta = patchVal !== void 0 ? Number(patchVal) : node.op.defaultDelta;
          const prev = this.vars[node.op.varName] ?? 0;
          const next = prev + delta;
          this.vars[node.op.varName] = next;
          if (next !== prev) {
            changedVars.push(node.op.varName);
          }
          break;
        }
        case "noop":
          break;
        case "end": {
          const onPad = this.bot.x === this.level.padPos.x && this.bot.y === this.level.padPos.y;
          const reqCargo = this.level.requiredCargo ?? 0;
          if (!onPad) {
            this.status = "short_stop";
            alertTitle = "STOPPED SHORT OF PAD";
            alertMessage = `Bot halted at (${this.bot.x}, ${this.bot.y}) instead of the Delivery Pad (${this.level.padPos.x}, ${this.level.padPos.y}). Patch the loop boundary!`;
            this.lastAlert = { title: alertTitle, message: alertMessage };
          } else if (reqCargo > 0 && this.bot.cargo < reqCargo) {
            this.status = "missing_cargo";
            alertTitle = "MISSING CARGO";
            alertMessage = `Reached the pad with ${this.bot.cargo}/${reqCargo} cargo! Check the Variable Watch and patch the flowchart.`;
            this.lastAlert = { title: alertTitle, message: alertMessage };
          } else {
            this.status = "victory";
            botAction = "victory";
            alertTitle = "DELIVERY COMPLETE!";
            alertMessage = `Route verified in ${this.stepCount} steps (${this.iteration} loop cycles). Great debugging!`;
            this.lastAlert = { title: alertTitle, message: alertMessage };
          }
          this.previousNodeId = prevNodeId;
          return {
            nodeId: this.currentNodeId,
            previousNodeId: prevNodeId,
            vars: { ...this.vars },
            changedVars,
            iteration: this.iteration,
            stepCount: this.stepCount,
            botAction,
            status: this.status,
            alertTitle,
            alertMessage,
            bot: { ...this.bot, cratesCollected: [...this.bot.cratesCollected] }
          };
        }
      }
      const outgoing = this.level.edges.filter((e) => e.from === node.id);
      const chosenEdge = branchTaken ? outgoing.find((e) => e.branch === branchTaken) ?? outgoing[0] : outgoing[0];
      this.previousNodeId = prevNodeId;
      if (chosenEdge) {
        if (chosenEdge.isLoopBack) {
          this.iteration += 1;
          if (this.iteration >= this.level.maxIterations) {
            this.currentNodeId = chosenEdge.to;
            this.status = "infinite_loop";
            this.frozenNodeIds = this.level.loopHighlightNodeIds.length > 0 ? [...this.level.loopHighlightNodeIds] : [chosenEdge.to, node.id];
            alertTitle = "INFINITE LOOP FROZEN!";
            alertMessage = `Loop repeated ${this.iteration} times without exiting! Inspect the red highlighted node and patch the counter or condition.`;
            this.lastAlert = { title: alertTitle, message: alertMessage };
            return {
              nodeId: this.currentNodeId,
              previousNodeId: prevNodeId,
              vars: { ...this.vars },
              changedVars,
              iteration: this.iteration,
              stepCount: this.stepCount,
              branchTaken,
              botAction: "crash",
              status: this.status,
              alertTitle,
              alertMessage,
              frozenNodeIds: [...this.frozenNodeIds],
              bot: { ...this.bot, cratesCollected: [...this.bot.cratesCollected] }
            };
          }
        }
        this.currentNodeId = chosenEdge.to;
      }
      return {
        nodeId: this.currentNodeId,
        previousNodeId: prevNodeId,
        vars: { ...this.vars },
        changedVars,
        iteration: this.iteration,
        stepCount: this.stepCount,
        branchTaken,
        botAction,
        status: this.status,
        bot: { ...this.bot, cratesCollected: [...this.bot.cratesCollected] }
      };
    }
  };

  // src/ui/flowchartView.ts
  var SVG_NS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }
  var FlowchartView = class {
    container;
    svg = null;
    level = null;
    nodeGroups = /* @__PURE__ */ new Map();
    nodeTextEls = /* @__PURE__ */ new Map();
    patchBadgeEls = /* @__PURE__ */ new Map();
    tokenGroup = null;
    onPatchClick;
    constructor(container, onPatchClick) {
      this.container = container;
      this.onPatchClick = onPatchClick;
    }
    render(level, patches, activeNodeId, frozenNodeIds, status) {
      this.level = level;
      this.container.innerHTML = "";
      this.nodeGroups.clear();
      this.nodeTextEls.clear();
      this.patchBadgeEls.clear();
      const { width, height } = level.viewBox;
      const svg = svgEl("svg", {
        viewBox: `0 0 ${width} ${height}`,
        preserveAspectRatio: "xMidYMid meet",
        class: "flowchart-svg",
        role: "img",
        "aria-label": `Flowchart for ${level.title}`
      });
      const defs = svgEl("defs");
      defs.appendChild(this.makeArrowMarker("arrow-default", "#38bdf8"));
      defs.appendChild(this.makeArrowMarker("arrow-true", "#4ade80"));
      defs.appendChild(this.makeArrowMarker("arrow-false", "#f59e0b"));
      defs.appendChild(this.makeArrowMarker("arrow-loop", "#818cf8"));
      defs.appendChild(this.makeArrowMarker("arrow-error", "#ef4444"));
      const glow = svgEl("filter", { id: "token-glow", x: "-60%", y: "-60%", width: "220%", height: "220%" });
      const blur = svgEl("feGaussianBlur", { stdDeviation: "4", result: "blur" });
      const merge = svgEl("feMerge");
      merge.appendChild(svgEl("feMergeNode", { in: "blur" }));
      merge.appendChild(svgEl("feMergeNode", { in: "SourceGraphic" }));
      glow.appendChild(blur);
      glow.appendChild(merge);
      defs.appendChild(glow);
      svg.appendChild(defs);
      const edgesLayer = svgEl("g", { class: "fc-edges" });
      for (const edge of level.edges) {
        this.drawEdge(edgesLayer, level, edge, frozenNodeIds, status);
      }
      svg.appendChild(edgesLayer);
      const nodesLayer = svgEl("g", { class: "fc-nodes" });
      for (const node of level.nodes) {
        this.drawNode(nodesLayer, node, patches);
      }
      svg.appendChild(nodesLayer);
      const token = svgEl("g", { class: "fc-token", filter: "url(#token-glow)" });
      token.appendChild(
        svgEl("circle", {
          r: 9,
          fill: "#38bdf8",
          stroke: "#e0f2fe",
          "stroke-width": 2.5,
          class: "fc-token-core"
        })
      );
      token.appendChild(
        svgEl("circle", {
          r: 15,
          fill: "none",
          stroke: "#38bdf8",
          "stroke-width": 2,
          opacity: 0.65,
          class: "fc-token-ring"
        })
      );
      svg.appendChild(token);
      this.tokenGroup = token;
      this.svg = svg;
      this.container.appendChild(svg);
      this.updateState(activeNodeId, patches, frozenNodeIds, status);
    }
    makeArrowMarker(id, color) {
      const marker = svgEl("marker", {
        id,
        viewBox: "0 0 10 10",
        refX: 8.5,
        refY: 5,
        markerWidth: 6.5,
        markerHeight: 6.5,
        orient: "auto-start-reverse"
      });
      marker.appendChild(svgEl("path", { d: "M 0 1.2 L 9 5 L 0 8.8 z", fill: color }));
      return marker;
    }
    getNodeBounds(node, patches) {
      switch (node.type) {
        case "start":
        case "end":
          return { hw: 58, hh: 19 };
        case "decision":
          return { hw: 92, hh: 38 };
        case "process":
        default: {
          const text = patches ? this.formatNodeLabel(node, patches) : node.label;
          const hw = Math.max(92, Math.ceil(text.length * 4.5) + 18);
          return { hw, hh: 24 };
        }
      }
    }
    drawEdge(layer, level, edge, frozenNodeIds, status) {
      const fromNode = level.nodes.find((n) => n.id === edge.from);
      const toNode = level.nodes.find((n) => n.id === edge.to);
      if (!fromNode || !toNode) return;
      const isErrorLoop = status === "infinite_loop" && edge.isLoopBack && (frozenNodeIds.includes(edge.from) || frozenNodeIds.includes(edge.to));
      let stroke = "#38bdf8";
      let markerId = "arrow-default";
      if (isErrorLoop) {
        stroke = "#ef4444";
        markerId = "arrow-error";
      } else if (edge.isLoopBack) {
        stroke = "#818cf8";
        markerId = "arrow-loop";
      } else if (edge.branch === "true") {
        stroke = "#4ade80";
        markerId = "arrow-true";
      } else if (edge.branch === "false") {
        stroke = "#f59e0b";
        markerId = "arrow-false";
      }
      let pathD;
      if (edge.points && edge.points.length >= 2) {
        pathD = edge.points.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ");
      } else {
        const fb = this.getNodeBounds(fromNode);
        const tb = this.getNodeBounds(toNode);
        const dx = toNode.x - fromNode.x;
        const dy = toNode.y - fromNode.y;
        let x1 = fromNode.x;
        let y1 = fromNode.y;
        let x2 = toNode.x;
        let y2 = toNode.y;
        if (Math.abs(dx) > Math.abs(dy)) {
          x1 += Math.sign(dx) * fb.hw;
          x2 -= Math.sign(dx) * (tb.hw + 4);
        } else {
          y1 += Math.sign(dy) * fb.hh;
          y2 -= Math.sign(dy) * (tb.hh + 4);
        }
        pathD = `M ${x1} ${y1} L ${x2} ${y2}`;
      }
      const path = svgEl("path", {
        d: pathD,
        fill: "none",
        stroke,
        "stroke-width": edge.isLoopBack ? 2.6 : 2.2,
        "stroke-dasharray": edge.isLoopBack ? "7 4" : "none",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "marker-end": `url(#${markerId})`,
        class: edge.isLoopBack ? "fc-edge fc-edge-loop" : "fc-edge"
      });
      layer.appendChild(path);
      if (edge.branch) {
        const lx = edge.labelPos ? edge.labelPos[0] : (fromNode.x + toNode.x) / 2 + 14;
        const ly = edge.labelPos ? edge.labelPos[1] : (fromNode.y + toNode.y) / 2;
        const pill = svgEl("rect", {
          x: lx - 22,
          y: ly - 9,
          width: 44,
          height: 17,
          rx: 4,
          fill: edge.branch === "true" ? "#052e16" : "#451a03",
          stroke: edge.branch === "true" ? "#4ade80" : "#f59e0b",
          "stroke-width": 1.2
        });
        const txt = svgEl("text", {
          x: lx,
          y: ly + 3,
          "text-anchor": "middle",
          fill: edge.branch === "true" ? "#86efac" : "#fde68a",
          class: "fc-branch-label"
        });
        txt.textContent = edge.branch === "true" ? "TRUE" : "FALSE";
        layer.appendChild(pill);
        layer.appendChild(txt);
      }
      if (edge.isLoopBack && edge.points && edge.points.length >= 2) {
        const midY = (edge.points[1][1] + edge.points[2][1]) / 2;
        const lx = edge.points[1][0] - 12;
        const loopTag = svgEl("text", {
          x: lx,
          y: midY,
          "text-anchor": "middle",
          fill: isErrorLoop ? "#fca5a5" : "#a5b4fc",
          transform: `rotate(-90 ${lx} ${midY})`,
          class: "fc-loop-label"
        });
        loopTag.textContent = "LOOP";
        layer.appendChild(loopTag);
      }
    }
    drawNode(layer, node, patches) {
      const g = svgEl("g", {
        class: `fc-node fc-node-${node.type}${node.patch ? " fc-patchable" : ""}`,
        transform: `translate(${node.x}, ${node.y})`,
        "data-node-id": node.id
      });
      const { hw, hh } = this.getNodeBounds(node, patches);
      if (node.type === "start" || node.type === "end") {
        g.appendChild(
          svgEl("rect", {
            x: -hw,
            y: -hh,
            width: hw * 2,
            height: hh * 2,
            rx: hh,
            class: "fc-shape"
          })
        );
      } else if (node.type === "decision") {
        g.appendChild(
          svgEl("polygon", {
            points: `0,${-hh} ${hw},0 0,${hh} ${-hw},0`,
            class: "fc-shape"
          })
        );
      } else {
        g.appendChild(
          svgEl("rect", {
            x: -hw,
            y: -hh,
            width: hw * 2,
            height: hh * 2,
            rx: 7,
            class: "fc-shape"
          })
        );
      }
      const labelText = this.formatNodeLabel(node, patches);
      const txt = svgEl("text", {
        x: 0,
        y: node.sublabel ? -2 : 4,
        "text-anchor": "middle",
        class: "fc-node-label"
      });
      txt.textContent = labelText;
      g.appendChild(txt);
      this.nodeTextEls.set(node.id, txt);
      if (node.sublabel) {
        const sub = svgEl("text", {
          x: 0,
          y: 14,
          "text-anchor": "middle",
          class: "fc-node-sublabel"
        });
        sub.textContent = node.sublabel;
        g.appendChild(sub);
      }
      if (node.patch) {
        const badge = svgEl("g", {
          class: "fc-patch-badge",
          transform: `translate(${hw - 12}, ${-hh - 4})`
        });
        badge.appendChild(
          svgEl("rect", {
            x: -26,
            y: -9,
            width: 52,
            height: 18,
            rx: 9,
            fill: "#f59e0b",
            stroke: "#fef3c7",
            "stroke-width": 1.2
          })
        );
        const bTxt = svgEl("text", {
          x: 0,
          y: 3.5,
          "text-anchor": "middle",
          fill: "#0f172a",
          class: "fc-patch-badge-text"
        });
        bTxt.textContent = "PATCH";
        badge.appendChild(bTxt);
        g.appendChild(badge);
        this.patchBadgeEls.set(node.id, badge);
        g.style.cursor = "pointer";
        g.setAttribute("tabindex", "0");
        g.setAttribute("role", "button");
        g.setAttribute("aria-label", `Patch node ${labelText}`);
        const triggerPatch = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          this.onPatchClick(node.id);
        };
        g.addEventListener("click", triggerPatch);
        g.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            triggerPatch(ev);
          }
        });
      }
      layer.appendChild(g);
      this.nodeGroups.set(node.id, g);
    }
    formatNodeLabel(node, patches) {
      if (!node.patch) return node.label;
      const activeVal = patches[node.id];
      const opt = node.patch.options.find((o) => o.value === activeVal) ?? node.patch.options[0];
      return node.label.replace("{patch}", `[ ${opt.label} ]`);
    }
    updateState(activeNodeId, patches, frozenNodeIds, status) {
      if (!this.level) return;
      for (const node of this.level.nodes) {
        const g = this.nodeGroups.get(node.id);
        if (!g) continue;
        const isActive = node.id === activeNodeId;
        const isFrozen = frozenNodeIds.includes(node.id);
        g.classList.toggle("is-active", isActive && !isFrozen);
        g.classList.toggle("is-frozen", isFrozen);
        g.classList.toggle("is-victory", status === "victory" && node.type === "end");
        const txt = this.nodeTextEls.get(node.id);
        if (txt && node.patch) {
          txt.textContent = this.formatNodeLabel(node, patches);
        }
      }
      if (this.tokenGroup) {
        const activeNode = this.level.nodes.find((n) => n.id === activeNodeId);
        if (activeNode) {
          const { hw, hh } = this.getNodeBounds(activeNode);
          const tx = activeNode.x - hw + 8;
          const ty = activeNode.type === "decision" ? activeNode.y : activeNode.y - hh + 6;
          this.tokenGroup.setAttribute("transform", `translate(${tx}, ${ty})`);
          const isError = status === "infinite_loop" || status === "crashed";
          const isWin = status === "victory";
          this.tokenGroup.classList.toggle("is-error", isError);
          this.tokenGroup.classList.toggle("is-victory", isWin);
        }
      }
      if (this.svg) {
        this.svg.classList.toggle("is-frozen-loop", status === "infinite_loop");
      }
    }
  };

  // src/ui/watchView.ts
  var WatchView = class {
    tableBody;
    iterValueEl;
    stepValueEl;
    statusBadgeEl;
    valueCells = /* @__PURE__ */ new Map();
    flashTimers = /* @__PURE__ */ new Map();
    constructor(tableBody, iterValueEl, stepValueEl, statusBadgeEl) {
      this.tableBody = tableBody;
      this.iterValueEl = iterValueEl;
      this.stepValueEl = stepValueEl;
      this.statusBadgeEl = statusBadgeEl;
    }
    initLevel(level, vars) {
      this.clearTimers();
      this.tableBody.innerHTML = "";
      this.valueCells.clear();
      for (const varName of level.watchVars) {
        const row = document.createElement("tr");
        row.className = "watch-row";
        const nameTd = document.createElement("td");
        nameTd.className = "watch-var-name";
        nameTd.textContent = varName;
        const valTd = document.createElement("td");
        valTd.className = "watch-var-val";
        valTd.textContent = String(vars[varName] ?? 0);
        row.appendChild(nameTd);
        row.appendChild(valTd);
        this.tableBody.appendChild(row);
        this.valueCells.set(varName, valTd);
      }
      this.update(vars, [], 0, 0, "ready");
    }
    update(vars, changedVars, iteration, stepCount, status) {
      for (const [key, cell] of this.valueCells.entries()) {
        const val = vars[key] ?? 0;
        cell.textContent = String(val);
        if (changedVars.includes(key)) {
          this.flashCell(key, cell);
        }
      }
      this.iterValueEl.textContent = String(iteration);
      this.stepValueEl.textContent = String(stepCount);
      const statusMeta = {
        ready: { text: "READY", cls: "badge-ready" },
        running: { text: "RUNNING", cls: "badge-running" },
        paused: { text: "PAUSED", cls: "badge-paused" },
        infinite_loop: { text: "LOOP FROZEN", cls: "badge-error" },
        crashed: { text: "CRASHED", cls: "badge-error" },
        short_stop: { text: "SHORT STOP", cls: "badge-warn" },
        missing_cargo: { text: "NO CARGO", cls: "badge-warn" },
        victory: { text: "DELIVERED", cls: "badge-victory" }
      };
      const m = statusMeta[status];
      this.statusBadgeEl.textContent = m.text;
      this.statusBadgeEl.className = `watch-status-badge ${m.cls}`;
    }
    flashCell(key, cell) {
      const existing = this.flashTimers.get(key);
      if (existing !== void 0) {
        window.clearTimeout(existing);
      }
      cell.classList.remove("flash-green");
      void cell.offsetWidth;
      cell.classList.add("flash-green");
      const timer = window.setTimeout(() => {
        cell.classList.remove("flash-green");
        this.flashTimers.delete(key);
      }, 650);
      this.flashTimers.set(key, timer);
    }
    clearTimers() {
      for (const id of this.flashTimers.values()) {
        window.clearTimeout(id);
      }
      this.flashTimers.clear();
    }
  };

  // src/scenes/GridScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());
  var DIR_ANGLE_DEG = {
    E: 0,
    S: 90,
    W: 180,
    N: -90
  };
  var GridScene = class extends import_phaser.default.Scene {
    level = null;
    botState = null;
    bgImage = null;
    boardContainer = null;
    botContainer = null;
    botSprite = null;
    botBeam = null;
    botHalo = null;
    botCargoBadge = null;
    crateSprites = /* @__PURE__ */ new Map();
    padSprite = null;
    padGlow = null;
    statusLights = [];
    fxLayer = null;
    tileSize = 72;
    originX = 0;
    originY = 0;
    isReady = false;
    pulseTime = 0;
    isVictorySpinning = false;
    victoryFlashTimer = 0;
    onSceneReady;
    constructor() {
      super({ key: "GridScene" });
    }
    setReadyCallback(cb) {
      this.onSceneReady = cb;
    }
    preload() {
      this.load.image("circuit_bg", "assets/backgrounds/circuit_bg.png");
      this.load.image("delivery_bot", "assets/sprites/delivery_bot.png");
      this.load.image("delivery_pad", "assets/sprites/delivery_pad.png");
      this.load.image("hazard_tile", "assets/sprites/hazard_tile.png");
      this.load.image("crate_pickup", "assets/sprites/crate_pickup.png");
    }
    create() {
      this.isReady = true;
      this.pulseTime = 0;
      this.isVictorySpinning = false;
      this.victoryFlashTimer = 0;
      this.crateSprites.clear();
      this.statusLights = [];
      this.bgImage = this.add.image(0, 0, "circuit_bg").setOrigin(0.5, 0.5).setAlpha(0.55);
      this.boardContainer = this.add.container(0, 0);
      this.fxLayer = this.add.container(0, 0);
      const handleResize = () => {
        this.layoutScene();
      };
      this.scale.on("resize", handleResize);
      this.events.once("shutdown", () => {
        this.isReady = false;
        this.scale.off("resize", handleResize);
      });
      this.layoutScene();
      if (this.level && this.botState) {
        this.buildLevel(this.level, this.botState);
      }
      this.onSceneReady?.();
    }
    buildLevel(level, botState) {
      this.level = level;
      this.botState = { ...botState, cratesCollected: [...botState.cratesCollected] };
      this.isVictorySpinning = false;
      this.victoryFlashTimer = 0;
      if (!this.isReady || !this.boardContainer) return;
      this.tweens.killAll();
      this.boardContainer.removeAll(true);
      this.fxLayer?.removeAll(true);
      this.crateSprites.clear();
      this.statusLights = [];
      this.padSprite = null;
      this.padGlow = null;
      this.botContainer = null;
      this.botSprite = null;
      this.botBeam = null;
      this.botHalo = null;
      this.botCargoBadge = null;
      this.computeGridMetrics();
      const g = this.add.graphics();
      this.boardContainer.add(g);
      for (let row = 0; row < level.gridRows; row++) {
        for (let col = 0; col < level.gridCols; col++) {
          const kind = level.tiles[row][col];
          const cx = this.originX + col * this.tileSize + this.tileSize / 2;
          const cy = this.originY + row * this.tileSize + this.tileSize / 2;
          const half = this.tileSize / 2;
          if (kind === "void") {
            g.lineStyle(1, 1981023, 0.25);
            g.strokeRect(cx - half + 4, cy - half + 4, this.tileSize - 8, this.tileSize - 8);
            continue;
          }
          g.fillStyle(1057339, 0.92);
          g.fillRoundedRect(cx - half + 3, cy - half + 3, this.tileSize - 6, this.tileSize - 6, 8);
          g.lineStyle(1.5, 3718648, 0.45);
          g.strokeRoundedRect(cx - half + 3, cy - half + 3, this.tileSize - 6, this.tileSize - 6, 8);
          g.lineStyle(1, 3718648, 0.16);
          g.beginPath();
          g.moveTo(cx - 8, cy);
          g.lineTo(cx + 8, cy);
          g.moveTo(cx, cy - 8);
          g.lineTo(cx, cy + 8);
          g.strokePath();
          const coordText = this.add.text(cx - half + 7, cy - half + 5, `${col},${row}`, {
            fontFamily: '"Space Mono", monospace',
            fontSize: `${Math.max(10, Math.round(this.tileSize * 0.14))}px`,
            color: "#64748b"
          }).setOrigin(0, 0);
          this.boardContainer.add(coordText);
          if (kind === "pad") {
            this.padGlow = this.add.graphics();
            this.padGlow.setPosition(cx, cy);
            this.boardContainer.add(this.padGlow);
            this.padSprite = this.add.image(cx, cy, "delivery_pad").setDisplaySize(this.tileSize * 0.88, this.tileSize * 0.88);
            this.boardContainer.add(this.padSprite);
            const padLabel = this.add.text(cx, cy + half - 10, "PAD", {
              fontFamily: '"Chakra Petch", sans-serif',
              fontSize: `${Math.max(10, Math.round(this.tileSize * 0.15))}px`,
              fontStyle: "bold",
              color: "#4ade80",
              stroke: "#020617",
              strokeThickness: 3
            }).setOrigin(0.5, 0.5);
            this.boardContainer.add(padLabel);
          } else if (kind === "hazard") {
            const hz = this.add.image(cx, cy, "hazard_tile").setDisplaySize(this.tileSize * 0.88, this.tileSize * 0.88);
            this.boardContainer.add(hz);
          }
        }
      }
      if (level.crates) {
        for (const crate of level.crates) {
          const key = `${crate.x},${crate.y}`;
          if (botState.cratesCollected.includes(key)) continue;
          const pos = this.gridToWorld(crate.x, crate.y);
          const spr = this.add.image(pos.x, pos.y, "crate_pickup").setDisplaySize(this.tileSize * 0.62, this.tileSize * 0.62);
          this.boardContainer.add(spr);
          this.crateSprites.set(key, spr);
        }
      }
      const startWorld = this.gridToWorld(botState.x, botState.y);
      const botContainer = this.add.container(startWorld.x, startWorld.y);
      const beam = this.add.graphics();
      beam.fillStyle(3718648, 0.22);
      beam.beginPath();
      beam.moveTo(this.tileSize * 0.22, -this.tileSize * 0.16);
      beam.lineTo(this.tileSize * 0.68, -this.tileSize * 0.34);
      beam.lineTo(this.tileSize * 0.68, this.tileSize * 0.34);
      beam.lineTo(this.tileSize * 0.22, this.tileSize * 0.16);
      beam.closePath();
      beam.fillPath();
      botContainer.add(beam);
      this.botBeam = beam;
      const halo = this.add.graphics();
      botContainer.add(halo);
      this.botHalo = halo;
      const botImg = this.add.image(0, 0, "delivery_bot").setDisplaySize(this.tileSize * 0.78, this.tileSize * 0.78);
      botContainer.add(botImg);
      this.botSprite = botImg;
      const ledOffsets = [
        [-0.24, -0.24],
        [0.24, -0.24],
        [-0.24, 0.24],
        [0.24, 0.24]
      ];
      for (const [ox, oy] of ledOffsets) {
        const led = this.add.circle(
          ox * this.tileSize,
          oy * this.tileSize,
          Math.max(3, this.tileSize * 0.055),
          3718648,
          0.9
        );
        botContainer.add(led);
        this.statusLights.push(led);
      }
      botContainer.setAngle(DIR_ANGLE_DEG[botState.dir]);
      this.boardContainer.add(botContainer);
      this.botContainer = botContainer;
      const cargoBadge = this.add.text(startWorld.x, startWorld.y - this.tileSize * 0.44, "", {
        fontFamily: '"Space Mono", monospace',
        fontSize: `${Math.max(11, Math.round(this.tileSize * 0.17))}px`,
        fontStyle: "bold",
        color: "#fef08a",
        backgroundColor: "#0f172a",
        padding: { x: 5, y: 2 }
      }).setOrigin(0.5, 0.5).setVisible(botState.cargo > 0);
      if (botState.cargo > 0) {
        cargoBadge.setText(`CARGO: ${botState.cargo}`);
      }
      this.boardContainer.add(cargoBadge);
      this.botCargoBadge = cargoBadge;
    }
    applyStepEvent(ev) {
      this.botState = { ...ev.bot, cratesCollected: [...ev.bot.cratesCollected] };
      if (!this.botContainer || !this.level) return;
      const targetPos = this.gridToWorld(ev.bot.x, ev.bot.y);
      const targetAngle = DIR_ANGLE_DEG[ev.bot.dir];
      for (const key of ev.bot.cratesCollected) {
        const spr = this.crateSprites.get(key);
        if (spr) {
          this.spawnBurst(spr.x, spr.y, 3003583, 10);
          spr.destroy();
          this.crateSprites.delete(key);
        }
      }
      if (this.botCargoBadge) {
        if (ev.bot.cargo > 0) {
          this.botCargoBadge.setVisible(true);
          this.botCargoBadge.setText(`CARGO: ${ev.bot.cargo}`);
        } else {
          this.botCargoBadge.setVisible(false);
        }
      }
      this.tweens.add({
        targets: this.botContainer,
        x: targetPos.x,
        y: targetPos.y,
        angle: targetAngle,
        duration: 210,
        ease: "Cubic.easeOut",
        onUpdate: () => {
          if (this.botCargoBadge && this.botContainer) {
            this.botCargoBadge.setPosition(
              this.botContainer.x,
              this.botContainer.y - this.tileSize * 0.44
            );
          }
        }
      });
      if (ev.botAction === "load") {
        this.spawnBurst(this.botContainer.x, this.botContainer.y, 4906624, 8);
        this.tweens.add({
          targets: this.botSprite,
          scaleX: (this.botSprite?.scaleX ?? 1) * 1.12,
          scaleY: (this.botSprite?.scaleY ?? 1) * 1.12,
          duration: 110,
          yoyo: true,
          ease: "Quad.easeOut"
        });
      } else if (ev.botAction === "crash") {
        this.triggerCrashEffect(targetPos.x, targetPos.y);
      } else if (ev.botAction === "victory") {
        this.triggerVictoryCelebration(targetPos.x, targetPos.y);
      }
    }
    triggerCrashEffect(x, y) {
      this.cameras.main.shake(220, 0.012);
      this.spawnBurst(x, y, 15680580, 18);
      this.spawnBurst(x, y, 16096779, 10);
      if (this.botSprite) {
        this.botSprite.setTint(16729156).setTintMode(import_phaser.default.TintModes.FILL);
        this.time.delayedCall(280, () => {
          if (this.botSprite && this.botSprite.active) {
            this.botSprite.clearTint().setTintMode(import_phaser.default.TintModes.MULTIPLY);
          }
        });
      }
      for (const led of this.statusLights) {
        led.setFillStyle(15680580, 1);
      }
    }
    triggerVictoryCelebration(x, y) {
      this.isVictorySpinning = true;
      this.victoryFlashTimer = 0;
      this.spawnBurst(x, y, 4906624, 22);
      this.spawnBurst(x, y, 3718648, 16);
      this.spawnBurst(x, y, 16436245, 14);
      if (this.botContainer) {
        const startAngle = this.botContainer.angle;
        this.tweens.add({
          targets: this.botContainer,
          angle: startAngle + 360,
          duration: 680,
          ease: "Back.easeInOut"
        });
        this.tweens.add({
          targets: this.botContainer,
          scaleX: 1.18,
          scaleY: 1.18,
          duration: 240,
          yoyo: true,
          repeat: 1,
          ease: "Sine.easeInOut"
        });
      }
    }
    spawnBurst(x, y, color, count) {
      if (!this.fxLayer) return;
      for (let i = 0; i < count; i++) {
        const ang = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.4;
        const dist = this.tileSize * (0.35 + Math.random() * 0.55);
        const p = this.add.circle(x, y, 3 + Math.random() * 3, color, 1);
        this.fxLayer.add(p);
        this.tweens.add({
          targets: p,
          x: x + Math.cos(ang) * dist,
          y: y + Math.sin(ang) * dist,
          alpha: 0,
          scale: 0.2,
          duration: 420 + Math.random() * 240,
          ease: "Cubic.easeOut",
          onComplete: () => p.destroy()
        });
      }
    }
    update(_time, delta) {
      const dt = Math.min(delta, 50) / 1e3;
      this.pulseTime += dt;
      if (this.padGlow) {
        const pulse = 0.55 + 0.45 * Math.sin(this.pulseTime * 3.8);
        this.padGlow.clear();
        this.padGlow.lineStyle(3, 4906624, 0.25 + pulse * 0.45);
        this.padGlow.strokeRoundedRect(
          -this.tileSize * 0.46,
          -this.tileSize * 0.46,
          this.tileSize * 0.92,
          this.tileSize * 0.92,
          10
        );
      }
      if (this.isVictorySpinning && this.botHalo) {
        this.victoryFlashTimer += dt;
        const colors = [4906624, 3718648, 16436245, 16020150];
        const colorIdx = Math.floor(this.victoryFlashTimer * 10) % colors.length;
        for (let i = 0; i < this.statusLights.length; i++) {
          this.statusLights[i].setFillStyle(colors[(colorIdx + i) % colors.length], 1);
        }
        const r = this.tileSize * (0.44 + 0.08 * Math.sin(this.victoryFlashTimer * 12));
        this.botHalo.clear();
        this.botHalo.lineStyle(3.5, colors[colorIdx], 0.85);
        this.botHalo.strokeCircle(0, 0, r);
      }
    }
    computeGridMetrics() {
      if (!this.level) return;
      const w = this.scale.width;
      const h = this.scale.height;
      const padX = 24;
      const padY = 24;
      const availW = Math.max(120, w - padX * 2);
      const availH = Math.max(100, h - padY * 2);
      this.tileSize = Math.floor(
        Math.min(availW / this.level.gridCols, availH / this.level.gridRows, 96)
      );
      const totalW = this.tileSize * this.level.gridCols;
      const totalH = this.tileSize * this.level.gridRows;
      this.originX = Math.floor((w - totalW) / 2);
      this.originY = Math.floor((h - totalH) / 2);
    }
    gridToWorld(col, row) {
      return {
        x: this.originX + col * this.tileSize + this.tileSize / 2,
        y: this.originY + row * this.tileSize + this.tileSize / 2
      };
    }
    layoutScene() {
      const w = this.scale.width;
      const h = this.scale.height;
      if (this.bgImage) {
        this.bgImage.setPosition(w / 2, h / 2);
        const scale = Math.max(w / 1024, h / 1024);
        this.bgImage.setScale(scale);
      }
      if (this.level && this.botState) {
        this.buildLevel(this.level, this.botState);
      }
    }
  };

  // src/main.ts
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    completedLevels: [],
    currentLevelIndex: 0,
    totalPatchesApplied: 0
  };
  var AUDIO_TRACKS = {
    bgm: "assets/audio/bgm_logic.mp3",
    step: "assets/audio/sfx_step.wav",
    move: "assets/audio/sfx_move.wav",
    var_update: "assets/audio/sfx_var_update.wav",
    patch: "assets/audio/sfx_patch.wav",
    error: "assets/audio/sfx_error.wav",
    victory: "assets/audio/sfx_victory.wav",
    pickup: "assets/audio/sfx_pickup.wav"
  };
  var LoopTraceApp = class {
    screen = "title";
    levelIndex = 0;
    save = { ...DEFAULT_SAVE, completedLevels: [] };
    interpreter;
    gridScene;
    phaserGame;
    flowchartView;
    watchView;
    audio = createAudio({ bgmVolume: 0.28, sfxVolume: 0.72, defaultSfxMinGapMs: 35 });
    isAutoRunning = false;
    speedMultiplier = 1;
    autoRunAccum = 0;
    audioStarted = false;
    lastRafTime = 0;
    gamepadPrevButtons = [];
    // DOM elements
    titleOverlay;
    startBtn;
    levelPillsContainer;
    levelTitleEl;
    levelConceptEl;
    briefingEl;
    alertBoxEl;
    alertTitleEl;
    alertMsgEl;
    btnStep;
    btnRun;
    btnReset;
    btnSpeed;
    btnMute;
    victoryModal;
    victorySummaryEl;
    btnNextLevel;
    btnReplayLevel;
    constructor() {
      this.titleOverlay = this.mustEl("title-overlay");
      this.startBtn = this.mustEl("btn-start");
      this.levelPillsContainer = this.mustEl("level-pills");
      this.levelTitleEl = this.mustEl("level-title");
      this.levelConceptEl = this.mustEl("level-concept");
      this.briefingEl = this.mustEl("level-briefing");
      this.alertBoxEl = this.mustEl("diagnostic-alert");
      this.alertTitleEl = this.mustEl("alert-title");
      this.alertMsgEl = this.mustEl("alert-message");
      this.btnStep = this.mustEl("btn-step");
      this.btnRun = this.mustEl("btn-run");
      this.btnReset = this.mustEl("btn-reset");
      this.btnSpeed = this.mustEl("btn-speed");
      this.btnMute = this.mustEl("btn-mute");
      this.victoryModal = this.mustEl("victory-modal");
      this.victorySummaryEl = this.mustEl("victory-summary");
      this.btnNextLevel = this.mustEl("btn-next-level");
      this.btnReplayLevel = this.mustEl("btn-replay-level");
      this.interpreter = new FlowchartInterpreter(LEVELS[0]);
      this.flowchartView = new FlowchartView(this.mustEl("flowchart-container"), (nodeId) => {
        this.handlePatchNode(nodeId);
      });
      this.watchView = new WatchView(
        this.mustEl("watch-tbody"),
        this.mustEl("watch-iter"),
        this.mustEl("watch-steps"),
        this.mustEl("watch-status")
      );
      this.gridScene = new GridScene();
      this.gridScene.setReadyCallback(() => {
        this.syncGridToInterpreter();
      });
      const gridMount = this.mustEl("grid-canvas-mount");
      this.phaserGame = new import_phaser2.default.Game({
        type: import_phaser2.default.AUTO,
        parent: gridMount,
        width: Math.max(320, gridMount.clientWidth || 520),
        height: Math.max(200, gridMount.clientHeight || 300),
        backgroundColor: "#08101e",
        scale: {
          mode: import_phaser2.default.Scale.RESIZE,
          autoCenter: import_phaser2.default.Scale.NO_CENTER
        },
        render: {
          antialias: true,
          mipmapFilter: "LINEAR_MIPMAP_LINEAR"
        },
        scene: [this.gridScene]
      });
      this.phaserGame.canvas?.addEventListener("webglcontextlost", (ev) => {
        ev.preventDefault();
      });
      this.bindUIEvents();
      this.registerWindowHandle();
      this.initAsync();
      this.startLoop();
    }
    mustEl(id) {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing required element #${id}`);
      return el;
    }
    async initAsync() {
      this.audio.load(AUDIO_TRACKS).catch(() => {
      });
      const raw = await loadState("looptrace_progress_v1", DEFAULT_SAVE);
      const completed = Array.isArray(raw?.completedLevels) ? raw.completedLevels.filter((n) => Number.isFinite(n)) : [];
      const idx = Number.isFinite(raw?.currentLevelIndex) && raw.currentLevelIndex >= 0 && raw.currentLevelIndex < LEVELS.length ? raw.currentLevelIndex : 0;
      this.save = {
        schemaVersion: 1,
        completedLevels: Array.from(new Set(completed)),
        currentLevelIndex: idx,
        totalPatchesApplied: Number.isFinite(raw?.totalPatchesApplied) ? raw.totalPatchesApplied : 0
      };
      registerAutoSave(
        () => ({
          looptrace_progress_v1: {
            ...this.save,
            currentLevelIndex: this.levelIndex
          }
        }),
        { intervalMs: 1e4 }
      );
      this.renderLevelPills();
      this.loadLevel(this.save.currentLevelIndex, false);
      this.updateMuteUI();
    }
    unlockAudioOnce() {
      if (this.audioStarted) return;
      this.audioStarted = true;
      this.audio.unlock().then(() => {
        if (!this.audio.isMuted()) {
          this.audio.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 400 });
        }
      }).catch(() => {
      });
    }
    bindUIEvents() {
      const startAction = (ev) => {
        if (ev) ev.stopPropagation();
        this.unlockAudioOnce();
        this.startGame();
      };
      this.startBtn.addEventListener("click", startAction);
      this.titleOverlay.addEventListener("click", startAction);
      this.titleOverlay.addEventListener("pointerdown", (ev) => {
        if (ev.pointerType === "touch") {
          startAction(ev);
        }
      });
      this.btnStep.addEventListener("click", () => {
        this.unlockAudioOnce();
        this.stepOnce();
      });
      this.btnRun.addEventListener("click", () => {
        this.unlockAudioOnce();
        this.toggleRun();
      });
      this.btnReset.addEventListener("click", () => {
        this.unlockAudioOnce();
        this.resetRun();
      });
      this.btnSpeed.addEventListener("click", () => {
        this.unlockAudioOnce();
        this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
        this.btnSpeed.textContent = `${this.speedMultiplier}x`;
        this.audio.playSfx("step", { rate: 1.25 });
      });
      this.btnMute.addEventListener("click", () => {
        this.unlockAudioOnce();
        this.audio.toggleMute();
        if (!this.audio.isMuted()) {
          this.audio.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 250 });
        }
        this.updateMuteUI();
      });
      this.btnNextLevel.addEventListener("click", () => {
        this.unlockAudioOnce();
        this.victoryModal.classList.add("hidden");
        const next = (this.levelIndex + 1) % LEVELS.length;
        this.loadLevel(next, true);
      });
      this.btnReplayLevel.addEventListener("click", () => {
        this.unlockAudioOnce();
        this.victoryModal.classList.add("hidden");
        this.resetRun();
      });
      window.addEventListener("keydown", (ev) => {
        if (this.screen === "title") {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            startAction();
          }
          return;
        }
        if (ev.target instanceof HTMLElement && ev.target.closest(".fc-patchable")) {
          return;
        }
        if (ev.key === " " || ev.key === "ArrowRight") {
          ev.preventDefault();
          this.unlockAudioOnce();
          this.stepOnce();
        } else if (ev.key === "r" || ev.key === "R") {
          ev.preventDefault();
          this.unlockAudioOnce();
          this.resetRun();
        } else if (ev.key === "p" || ev.key === "P" || ev.key === "Enter") {
          ev.preventDefault();
          this.unlockAudioOnce();
          this.toggleRun();
        }
      });
    }
    updateMuteUI() {
      const muted = this.audio.isMuted();
      this.btnMute.textContent = muted ? "AUDIO OFF" : "AUDIO ON";
      this.btnMute.setAttribute("aria-pressed", String(!muted));
    }
    startGame() {
      this.screen = "playing";
      document.body.classList.remove("is-title");
      this.titleOverlay.classList.add("hidden");
      this.syncWindowState();
    }
    renderLevelPills() {
      this.levelPillsContainer.innerHTML = "";
      LEVELS.forEach((lvl, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "level-pill";
        const done = this.save.completedLevels.includes(lvl.id);
        if (idx === this.levelIndex) btn.classList.add("is-current");
        if (done) btn.classList.add("is-done");
        btn.textContent = done ? `${lvl.code} \u2713` : lvl.code;
        btn.title = `${lvl.code}: ${lvl.title}`;
        btn.addEventListener("click", () => {
          this.unlockAudioOnce();
          this.loadLevel(idx, true);
        });
        this.levelPillsContainer.appendChild(btn);
      });
    }
    loadLevel(index, playClick = true) {
      const clamped = Math.max(0, Math.min(LEVELS.length - 1, index));
      this.levelIndex = clamped;
      this.save.currentLevelIndex = clamped;
      this.isAutoRunning = false;
      this.autoRunAccum = 0;
      this.victoryModal.classList.add("hidden");
      const level = LEVELS[clamped];
      this.interpreter.loadLevel(level);
      this.levelTitleEl.textContent = `${level.code}: ${level.title}`;
      this.levelConceptEl.textContent = level.concept;
      this.briefingEl.textContent = level.briefing;
      this.flowchartView.render(
        level,
        this.interpreter.patches,
        this.interpreter.currentNodeId,
        this.interpreter.frozenNodeIds,
        this.interpreter.status
      );
      this.watchView.initLevel(level, this.interpreter.vars);
      this.syncGridToInterpreter();
      this.hideAlert();
      this.updateRunButtonUI();
      this.renderLevelPills();
      this.syncWindowState();
      if (playClick) {
        this.audio.playSfx("step", { rate: 1.1 });
      }
    }
    syncGridToInterpreter() {
      this.gridScene.buildLevel(this.interpreter.level, this.interpreter.bot);
    }
    handlePatchNode(nodeId, explicitValue) {
      this.unlockAudioOnce();
      const ok = this.interpreter.cyclePatch(nodeId, explicitValue);
      if (!ok) return;
      this.isAutoRunning = false;
      this.autoRunAccum = 0;
      this.victoryModal.classList.add("hidden");
      this.save.totalPatchesApplied += 1;
      this.audio.playSfx("patch");
      this.flowchartView.render(
        this.interpreter.level,
        this.interpreter.patches,
        this.interpreter.currentNodeId,
        this.interpreter.frozenNodeIds,
        this.interpreter.status
      );
      this.watchView.initLevel(this.interpreter.level, this.interpreter.vars);
      this.syncGridToInterpreter();
      this.showAlert("info", "PATCH APPLIED", "Flowchart reset with your fix. Press STEP or RUN to trace!");
      this.updateRunButtonUI();
      this.syncWindowState();
    }
    resetRun() {
      this.isAutoRunning = false;
      this.autoRunAccum = 0;
      this.victoryModal.classList.add("hidden");
      this.interpreter.resetRun();
      this.flowchartView.render(
        this.interpreter.level,
        this.interpreter.patches,
        this.interpreter.currentNodeId,
        this.interpreter.frozenNodeIds,
        this.interpreter.status
      );
      this.watchView.initLevel(this.interpreter.level, this.interpreter.vars);
      this.syncGridToInterpreter();
      this.hideAlert();
      this.updateRunButtonUI();
      this.audio.playSfx("step", { rate: 0.85 });
      this.syncWindowState();
    }
    toggleRun() {
      if (this.interpreter.isTerminal()) {
        this.resetRun();
      }
      this.isAutoRunning = !this.isAutoRunning;
      this.interpreter.status = this.isAutoRunning ? "running" : "paused";
      this.autoRunAccum = this.isAutoRunning ? 0.35 : 0;
      this.watchView.update(
        this.interpreter.vars,
        [],
        this.interpreter.iteration,
        this.interpreter.stepCount,
        this.interpreter.status
      );
      this.updateRunButtonUI();
      this.syncWindowState();
    }
    stepOnce() {
      if (this.interpreter.isTerminal()) {
        return;
      }
      this.isAutoRunning = false;
      this.updateRunButtonUI();
      const ev = this.interpreter.step();
      this.handleStepEvent(ev);
    }
    handleStepEvent(ev) {
      if (ev.status === "victory") {
        this.audio.playSfx("victory");
      } else if (ev.status === "infinite_loop" || ev.status === "crashed") {
        this.audio.playSfx("error");
      } else if (ev.status === "short_stop" || ev.status === "missing_cargo") {
        this.audio.playSfx("error", { rate: 1.15 });
      } else if (ev.botAction === "pickup" || ev.botAction === "load") {
        this.audio.playSfx("pickup");
      } else if (ev.botAction === "move" || ev.botAction === "turn") {
        this.audio.playSfx("move");
      } else if (ev.changedVars.length > 0) {
        this.audio.playSfx("var_update");
      } else {
        this.audio.playSfx("step");
      }
      if (ev.status === "infinite_loop") {
        this.flowchartView.render(
          this.interpreter.level,
          this.interpreter.patches,
          ev.nodeId,
          ev.frozenNodeIds ?? [],
          ev.status
        );
      } else {
        this.flowchartView.updateState(
          ev.nodeId,
          this.interpreter.patches,
          ev.frozenNodeIds ?? [],
          ev.status
        );
      }
      this.watchView.update(ev.vars, ev.changedVars, ev.iteration, ev.stepCount, ev.status);
      this.gridScene.applyStepEvent(ev);
      if (ev.status === "infinite_loop" || ev.status === "crashed") {
        this.isAutoRunning = false;
        this.updateRunButtonUI();
        this.showAlert("error", ev.alertTitle ?? "ERROR", ev.alertMessage ?? "");
      } else if (ev.status === "short_stop" || ev.status === "missing_cargo") {
        this.isAutoRunning = false;
        this.updateRunButtonUI();
        this.showAlert("warn", ev.alertTitle ?? "OFF-BY-ONE", ev.alertMessage ?? "");
      } else if (ev.status === "victory") {
        this.isAutoRunning = false;
        this.updateRunButtonUI();
        this.showAlert("victory", ev.alertTitle ?? "DELIVERED!", ev.alertMessage ?? "");
        this.recordLevelWin(ev);
      }
      this.syncWindowState();
    }
    recordLevelWin(ev) {
      const lvl = this.interpreter.level;
      if (!this.save.completedLevels.includes(lvl.id)) {
        this.save.completedLevels.push(lvl.id);
      }
      saveState("looptrace_progress_v1", this.save).catch(() => {
      });
      this.renderLevelPills();
      const isLast = this.levelIndex === LEVELS.length - 1;
      this.victorySummaryEl.textContent = `${lvl.code} (${lvl.title}) cleared in ${ev.stepCount} steps!`;
      this.btnNextLevel.textContent = isLast ? "PLAY FROM L1" : `NEXT: ${LEVELS[this.levelIndex + 1].code}`;
      window.setTimeout(() => {
        if (this.interpreter.status === "victory") {
          this.victoryModal.classList.remove("hidden");
        }
      }, 900);
    }
    showAlert(kind, title, msg) {
      this.alertBoxEl.className = `diagnostic-alert is-visible alert-${kind}`;
      this.alertTitleEl.textContent = title;
      this.alertMsgEl.textContent = msg;
    }
    hideAlert() {
      this.alertBoxEl.className = "diagnostic-alert";
      this.alertTitleEl.textContent = "";
      this.alertMsgEl.textContent = "";
    }
    updateRunButtonUI() {
      this.btnRun.textContent = this.isAutoRunning ? "PAUSE" : "RUN";
      this.btnRun.classList.toggle("is-running", this.isAutoRunning);
    }
    pollHardwareGamepad() {
      const pads = navigator.getGamepads?.();
      if (!pads) return;
      const gp = pads[0];
      if (!gp) return;
      const pressed = gp.buttons.map((b) => b.pressed);
      const justPressed = (idx) => pressed[idx] && !this.gamepadPrevButtons[idx];
      if (this.screen === "title" && (justPressed(0) || justPressed(9))) {
        this.unlockAudioOnce();
        this.startGame();
      } else if (this.screen === "playing") {
        if (justPressed(0)) this.stepOnce();
        if (justPressed(2)) this.toggleRun();
        if (justPressed(1)) this.resetRun();
      }
      this.gamepadPrevButtons = pressed;
    }
    stepAutoRun(dtSeconds) {
      if (!this.isAutoRunning || this.screen !== "playing") return;
      const stepInterval = 0.46 / this.speedMultiplier;
      this.autoRunAccum += dtSeconds;
      while (this.autoRunAccum >= stepInterval && this.isAutoRunning) {
        this.autoRunAccum -= stepInterval;
        if (this.interpreter.isTerminal()) {
          this.isAutoRunning = false;
          this.updateRunButtonUI();
          break;
        }
        const ev = this.interpreter.step();
        this.handleStepEvent(ev);
      }
    }
    startLoop() {
      const tick = (now) => {
        if (this.lastRafTime === 0) this.lastRafTime = now;
        const dt = Math.min(0.1, (now - this.lastRafTime) / 1e3);
        this.lastRafTime = now;
        this.pollHardwareGamepad();
        this.stepAutoRun(dt);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    buildSnapshot() {
      return {
        screen: this.screen,
        score: this.save.completedLevels.length * 100,
        lives: 3,
        levelId: this.interpreter.level.id,
        levelTitle: this.interpreter.level.title,
        status: this.interpreter.status,
        currentNodeId: this.interpreter.currentNodeId,
        iteration: this.interpreter.iteration,
        stepCount: this.interpreter.stepCount,
        vars: { ...this.interpreter.vars },
        patches: { ...this.interpreter.patches },
        completedLevels: [...this.save.completedLevels],
        player: {
          x: this.interpreter.bot.x,
          y: this.interpreter.bot.y,
          dir: this.interpreter.bot.dir,
          cargo: this.interpreter.bot.cargo
        }
      };
    }
    syncWindowState() {
      if (window.game) {
        window.game.state = this.buildSnapshot();
      }
    }
    registerWindowHandle() {
      const handle = {
        state: this.buildSnapshot(),
        sim: (seconds) => {
          const steps = Math.max(1, Math.round(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            this.stepAutoRun(dt);
          }
          this.syncWindowState();
        },
        pause: () => {
          this.isAutoRunning = false;
          this.updateRunButtonUI();
          this.syncWindowState();
        },
        resume: () => {
          if (this.screen === "playing" && !this.interpreter.isTerminal()) {
            this.isAutoRunning = true;
            this.updateRunButtonUI();
            this.syncWindowState();
          }
        },
        step: () => this.stepOnce(),
        run: () => {
          if (!this.isAutoRunning) this.toggleRun();
        },
        reset: () => this.resetRun(),
        loadLevel: (index) => this.loadLevel(index, false),
        patchNode: (nodeId, value) => this.handlePatchNode(nodeId, value),
        startGame: () => this.startGame()
      };
      window.game = handle;
    }
  };
  document.addEventListener("DOMContentLoaded", () => {
    const startApp = () => {
      new LoopTraceApp();
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(startApp, startApp);
    } else {
      startApp();
    }
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLUNDVkZOTC9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uL3NyYy9tYWluLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvbGV2ZWxzLnRzIiwgIi4uL3NyYy9lbmdpbmUvaW50ZXJwcmV0ZXIudHMiLCAiLi4vc3JjL3VpL2Zsb3djaGFydFZpZXcudHMiLCAiLi4vc3JjL3VpL3dhdGNoVmlldy50cyIsICIuLi9zcmMvc2NlbmVzL0dyaWRTY2VuZS50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsibW9kdWxlLmV4cG9ydHMgPSBnbG9iYWxUaGlzLlBoYXNlcjtcbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBjcmVhdGVBdWRpbyB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuaW1wb3J0IHsgbG9hZFN0YXRlLCBzYXZlU3RhdGUsIHJlZ2lzdGVyQXV0b1NhdmUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7IExFVkVMUyB9IGZyb20gJy4vbGV2ZWxzJztcbmltcG9ydCB7IEZsb3djaGFydEludGVycHJldGVyIH0gZnJvbSAnLi9lbmdpbmUvaW50ZXJwcmV0ZXInO1xuaW1wb3J0IHsgRmxvd2NoYXJ0VmlldyB9IGZyb20gJy4vdWkvZmxvd2NoYXJ0Vmlldyc7XG5pbXBvcnQgeyBXYXRjaFZpZXcgfSBmcm9tICcuL3VpL3dhdGNoVmlldyc7XG5pbXBvcnQgeyBHcmlkU2NlbmUgfSBmcm9tICcuL3NjZW5lcy9HcmlkU2NlbmUnO1xuaW1wb3J0IHR5cGUgeyBHYW1lSGFuZGxlLCBHYW1lUHJvZ3Jlc3NTYXZlLCBHYW1lU3RhdGVTbmFwc2hvdCwgU3RlcEV2ZW50IH0gZnJvbSAnLi90eXBlcyc7XG5cbmNvbnN0IERFRkFVTFRfU0FWRTogR2FtZVByb2dyZXNzU2F2ZSA9IHtcbiAgc2NoZW1hVmVyc2lvbjogMSxcbiAgY29tcGxldGVkTGV2ZWxzOiBbXSxcbiAgY3VycmVudExldmVsSW5kZXg6IDAsXG4gIHRvdGFsUGF0Y2hlc0FwcGxpZWQ6IDAsXG59O1xuXG5jb25zdCBBVURJT19UUkFDS1MgPSB7XG4gIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fbG9naWMubXAzJyxcbiAgc3RlcDogJ2Fzc2V0cy9hdWRpby9zZnhfc3RlcC53YXYnLFxuICBtb3ZlOiAnYXNzZXRzL2F1ZGlvL3NmeF9tb3ZlLndhdicsXG4gIHZhcl91cGRhdGU6ICdhc3NldHMvYXVkaW8vc2Z4X3Zhcl91cGRhdGUud2F2JyxcbiAgcGF0Y2g6ICdhc3NldHMvYXVkaW8vc2Z4X3BhdGNoLndhdicsXG4gIGVycm9yOiAnYXNzZXRzL2F1ZGlvL3NmeF9lcnJvci53YXYnLFxuICB2aWN0b3J5OiAnYXNzZXRzL2F1ZGlvL3NmeF92aWN0b3J5LndhdicsXG4gIHBpY2t1cDogJ2Fzc2V0cy9hdWRpby9zZnhfcGlja3VwLndhdicsXG59O1xuXG5jbGFzcyBMb29wVHJhY2VBcHAge1xuICBwcml2YXRlIHNjcmVlbjogJ3RpdGxlJyB8ICdwbGF5aW5nJyB8ICdnYW1lb3ZlcicgPSAndGl0bGUnO1xuICBwcml2YXRlIGxldmVsSW5kZXggPSAwO1xuICBwcml2YXRlIHNhdmU6IEdhbWVQcm9ncmVzc1NhdmUgPSB7IC4uLkRFRkFVTFRfU0FWRSwgY29tcGxldGVkTGV2ZWxzOiBbXSB9O1xuICBwcml2YXRlIGludGVycHJldGVyOiBGbG93Y2hhcnRJbnRlcnByZXRlcjtcbiAgcHJpdmF0ZSBncmlkU2NlbmU6IEdyaWRTY2VuZTtcbiAgcHJpdmF0ZSBwaGFzZXJHYW1lOiBQaGFzZXIuR2FtZTtcbiAgcHJpdmF0ZSBmbG93Y2hhcnRWaWV3OiBGbG93Y2hhcnRWaWV3O1xuICBwcml2YXRlIHdhdGNoVmlldzogV2F0Y2hWaWV3O1xuICBwcml2YXRlIGF1ZGlvID0gY3JlYXRlQXVkaW8oeyBiZ21Wb2x1bWU6IDAuMjgsIHNmeFZvbHVtZTogMC43MiwgZGVmYXVsdFNmeE1pbkdhcE1zOiAzNSB9KTtcblxuICBwcml2YXRlIGlzQXV0b1J1bm5pbmcgPSBmYWxzZTtcbiAgcHJpdmF0ZSBzcGVlZE11bHRpcGxpZXIgPSAxO1xuICBwcml2YXRlIGF1dG9SdW5BY2N1bSA9IDA7XG4gIHByaXZhdGUgYXVkaW9TdGFydGVkID0gZmFsc2U7XG4gIHByaXZhdGUgbGFzdFJhZlRpbWUgPSAwO1xuICBwcml2YXRlIGdhbWVwYWRQcmV2QnV0dG9uczogYm9vbGVhbltdID0gW107XG5cbiAgLy8gRE9NIGVsZW1lbnRzXG4gIHByaXZhdGUgdGl0bGVPdmVybGF5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdGFydEJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgbGV2ZWxQaWxsc0NvbnRhaW5lcjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbGV2ZWxUaXRsZUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBsZXZlbENvbmNlcHRFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYnJpZWZpbmdFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYWxlcnRCb3hFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYWxlcnRUaXRsZUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBhbGVydE1zZ0VsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5TdGVwOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5SdW46IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0blJlc2V0OiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5TcGVlZDogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTXV0ZTogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgdmljdG9yeU1vZGFsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB2aWN0b3J5U3VtbWFyeUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5OZXh0TGV2ZWw6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0blJlcGxheUxldmVsOiBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLnRpdGxlT3ZlcmxheSA9IHRoaXMubXVzdEVsKCd0aXRsZS1vdmVybGF5Jyk7XG4gICAgdGhpcy5zdGFydEJ0biA9IHRoaXMubXVzdEVsKCdidG4tc3RhcnQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmxldmVsUGlsbHNDb250YWluZXIgPSB0aGlzLm11c3RFbCgnbGV2ZWwtcGlsbHMnKTtcbiAgICB0aGlzLmxldmVsVGl0bGVFbCA9IHRoaXMubXVzdEVsKCdsZXZlbC10aXRsZScpO1xuICAgIHRoaXMubGV2ZWxDb25jZXB0RWwgPSB0aGlzLm11c3RFbCgnbGV2ZWwtY29uY2VwdCcpO1xuICAgIHRoaXMuYnJpZWZpbmdFbCA9IHRoaXMubXVzdEVsKCdsZXZlbC1icmllZmluZycpO1xuICAgIHRoaXMuYWxlcnRCb3hFbCA9IHRoaXMubXVzdEVsKCdkaWFnbm9zdGljLWFsZXJ0Jyk7XG4gICAgdGhpcy5hbGVydFRpdGxlRWwgPSB0aGlzLm11c3RFbCgnYWxlcnQtdGl0bGUnKTtcbiAgICB0aGlzLmFsZXJ0TXNnRWwgPSB0aGlzLm11c3RFbCgnYWxlcnQtbWVzc2FnZScpO1xuICAgIHRoaXMuYnRuU3RlcCA9IHRoaXMubXVzdEVsKCdidG4tc3RlcCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuYnRuUnVuID0gdGhpcy5tdXN0RWwoJ2J0bi1ydW4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmJ0blJlc2V0ID0gdGhpcy5tdXN0RWwoJ2J0bi1yZXNldCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuYnRuU3BlZWQgPSB0aGlzLm11c3RFbCgnYnRuLXNwZWVkJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5idG5NdXRlID0gdGhpcy5tdXN0RWwoJ2J0bi1tdXRlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy52aWN0b3J5TW9kYWwgPSB0aGlzLm11c3RFbCgndmljdG9yeS1tb2RhbCcpO1xuICAgIHRoaXMudmljdG9yeVN1bW1hcnlFbCA9IHRoaXMubXVzdEVsKCd2aWN0b3J5LXN1bW1hcnknKTtcbiAgICB0aGlzLmJ0bk5leHRMZXZlbCA9IHRoaXMubXVzdEVsKCdidG4tbmV4dC1sZXZlbCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuYnRuUmVwbGF5TGV2ZWwgPSB0aGlzLm11c3RFbCgnYnRuLXJlcGxheS1sZXZlbCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gICAgdGhpcy5pbnRlcnByZXRlciA9IG5ldyBGbG93Y2hhcnRJbnRlcnByZXRlcihMRVZFTFNbMF0pO1xuICAgIHRoaXMuZmxvd2NoYXJ0VmlldyA9IG5ldyBGbG93Y2hhcnRWaWV3KHRoaXMubXVzdEVsKCdmbG93Y2hhcnQtY29udGFpbmVyJyksIChub2RlSWQpID0+IHtcbiAgICAgIHRoaXMuaGFuZGxlUGF0Y2hOb2RlKG5vZGVJZCk7XG4gICAgfSk7XG4gICAgdGhpcy53YXRjaFZpZXcgPSBuZXcgV2F0Y2hWaWV3KFxuICAgICAgdGhpcy5tdXN0RWwoJ3dhdGNoLXRib2R5JyksXG4gICAgICB0aGlzLm11c3RFbCgnd2F0Y2gtaXRlcicpLFxuICAgICAgdGhpcy5tdXN0RWwoJ3dhdGNoLXN0ZXBzJyksXG4gICAgICB0aGlzLm11c3RFbCgnd2F0Y2gtc3RhdHVzJylcbiAgICApO1xuXG4gICAgdGhpcy5ncmlkU2NlbmUgPSBuZXcgR3JpZFNjZW5lKCk7XG4gICAgdGhpcy5ncmlkU2NlbmUuc2V0UmVhZHlDYWxsYmFjaygoKSA9PiB7XG4gICAgICB0aGlzLnN5bmNHcmlkVG9JbnRlcnByZXRlcigpO1xuICAgIH0pO1xuXG4gICAgY29uc3QgZ3JpZE1vdW50ID0gdGhpcy5tdXN0RWwoJ2dyaWQtY2FudmFzLW1vdW50Jyk7XG4gICAgdGhpcy5waGFzZXJHYW1lID0gbmV3IFBoYXNlci5HYW1lKHtcbiAgICAgIHR5cGU6IFBoYXNlci5BVVRPLFxuICAgICAgcGFyZW50OiBncmlkTW91bnQsXG4gICAgICB3aWR0aDogTWF0aC5tYXgoMzIwLCBncmlkTW91bnQuY2xpZW50V2lkdGggfHwgNTIwKSxcbiAgICAgIGhlaWdodDogTWF0aC5tYXgoMjAwLCBncmlkTW91bnQuY2xpZW50SGVpZ2h0IHx8IDMwMCksXG4gICAgICBiYWNrZ3JvdW5kQ29sb3I6ICcjMDgxMDFlJyxcbiAgICAgIHNjYWxlOiB7XG4gICAgICAgIG1vZGU6IFBoYXNlci5TY2FsZS5SRVNJWkUsXG4gICAgICAgIGF1dG9DZW50ZXI6IFBoYXNlci5TY2FsZS5OT19DRU5URVIsXG4gICAgICB9LFxuICAgICAgcmVuZGVyOiB7XG4gICAgICAgIGFudGlhbGlhczogdHJ1ZSxcbiAgICAgICAgbWlwbWFwRmlsdGVyOiAnTElORUFSX01JUE1BUF9MSU5FQVInLFxuICAgICAgfSxcbiAgICAgIHNjZW5lOiBbdGhpcy5ncmlkU2NlbmVdLFxuICAgIH0pO1xuXG4gICAgdGhpcy5waGFzZXJHYW1lLmNhbnZhcz8uYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChldikgPT4ge1xuICAgICAgZXYucHJldmVudERlZmF1bHQoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYmluZFVJRXZlbnRzKCk7XG4gICAgdGhpcy5yZWdpc3RlcldpbmRvd0hhbmRsZSgpO1xuICAgIHRoaXMuaW5pdEFzeW5jKCk7XG4gICAgdGhpcy5zdGFydExvb3AoKTtcbiAgfVxuXG4gIHByaXZhdGUgbXVzdEVsKGlkOiBzdHJpbmcpOiBIVE1MRWxlbWVudCB7XG4gICAgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7XG4gICAgaWYgKCFlbCkgdGhyb3cgbmV3IEVycm9yKGBNaXNzaW5nIHJlcXVpcmVkIGVsZW1lbnQgIyR7aWR9YCk7XG4gICAgcmV0dXJuIGVsO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBpbml0QXN5bmMoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgLy8gTG9hZCBhdWRpbyB0cmFja3MgaW4gYmFja2dyb3VuZFxuICAgIHRoaXMuYXVkaW8ubG9hZChBVURJT19UUkFDS1MpLmNhdGNoKCgpID0+IHt9KTtcblxuICAgIC8vIEh5ZHJhdGUgc2F2ZWQgcHJvZ3Jlc3MgZGVmZW5zaXZlbHlcbiAgICBjb25zdCByYXcgPSBhd2FpdCBsb2FkU3RhdGU8UGFydGlhbDxHYW1lUHJvZ3Jlc3NTYXZlPj4oJ2xvb3B0cmFjZV9wcm9ncmVzc192MScsIERFRkFVTFRfU0FWRSk7XG4gICAgY29uc3QgY29tcGxldGVkID0gQXJyYXkuaXNBcnJheShyYXc/LmNvbXBsZXRlZExldmVscylcbiAgICAgID8gcmF3LmNvbXBsZXRlZExldmVscy5maWx0ZXIoKG4pOiBuIGlzIG51bWJlciA9PiBOdW1iZXIuaXNGaW5pdGUobikpXG4gICAgICA6IFtdO1xuICAgIGNvbnN0IGlkeCA9XG4gICAgICBOdW1iZXIuaXNGaW5pdGUocmF3Py5jdXJyZW50TGV2ZWxJbmRleCkgJiZcbiAgICAgIChyYXcuY3VycmVudExldmVsSW5kZXggYXMgbnVtYmVyKSA+PSAwICYmXG4gICAgICAocmF3LmN1cnJlbnRMZXZlbEluZGV4IGFzIG51bWJlcikgPCBMRVZFTFMubGVuZ3RoXG4gICAgICAgID8gKHJhdy5jdXJyZW50TGV2ZWxJbmRleCBhcyBudW1iZXIpXG4gICAgICAgIDogMDtcblxuICAgIHRoaXMuc2F2ZSA9IHtcbiAgICAgIHNjaGVtYVZlcnNpb246IDEsXG4gICAgICBjb21wbGV0ZWRMZXZlbHM6IEFycmF5LmZyb20obmV3IFNldChjb21wbGV0ZWQpKSxcbiAgICAgIGN1cnJlbnRMZXZlbEluZGV4OiBpZHgsXG4gICAgICB0b3RhbFBhdGNoZXNBcHBsaWVkOiBOdW1iZXIuaXNGaW5pdGUocmF3Py50b3RhbFBhdGNoZXNBcHBsaWVkKSA/IChyYXcudG90YWxQYXRjaGVzQXBwbGllZCBhcyBudW1iZXIpIDogMCxcbiAgICB9O1xuXG4gICAgcmVnaXN0ZXJBdXRvU2F2ZShcbiAgICAgICgpID0+ICh7XG4gICAgICAgIGxvb3B0cmFjZV9wcm9ncmVzc192MToge1xuICAgICAgICAgIC4uLnRoaXMuc2F2ZSxcbiAgICAgICAgICBjdXJyZW50TGV2ZWxJbmRleDogdGhpcy5sZXZlbEluZGV4LFxuICAgICAgICB9LFxuICAgICAgfSksXG4gICAgICB7IGludGVydmFsTXM6IDEwMDAwIH1cbiAgICApO1xuXG4gICAgdGhpcy5yZW5kZXJMZXZlbFBpbGxzKCk7XG4gICAgdGhpcy5sb2FkTGV2ZWwodGhpcy5zYXZlLmN1cnJlbnRMZXZlbEluZGV4LCBmYWxzZSk7XG4gICAgdGhpcy51cGRhdGVNdXRlVUkoKTtcbiAgfVxuXG4gIHByaXZhdGUgdW5sb2NrQXVkaW9PbmNlKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmF1ZGlvU3RhcnRlZCkgcmV0dXJuO1xuICAgIHRoaXMuYXVkaW9TdGFydGVkID0gdHJ1ZTtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpLnRoZW4oKCkgPT4ge1xuICAgICAgaWYgKCF0aGlzLmF1ZGlvLmlzTXV0ZWQoKSkge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjI4LCBmYWRlTXM6IDQwMCB9KTtcbiAgICAgIH1cbiAgICB9KS5jYXRjaCgoKSA9PiB7fSk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRVSUV2ZW50cygpOiB2b2lkIHtcbiAgICBjb25zdCBzdGFydEFjdGlvbiA9IChldj86IEV2ZW50KSA9PiB7XG4gICAgICBpZiAoZXYpIGV2LnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgdGhpcy51bmxvY2tBdWRpb09uY2UoKTtcbiAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgfTtcblxuICAgIHRoaXMuc3RhcnRCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBzdGFydEFjdGlvbik7XG4gICAgdGhpcy50aXRsZU92ZXJsYXkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBzdGFydEFjdGlvbik7XG4gICAgdGhpcy50aXRsZU92ZXJsYXkuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZXYpID0+IHtcbiAgICAgIGlmIChldi5wb2ludGVyVHlwZSA9PT0gJ3RvdWNoJykge1xuICAgICAgICBzdGFydEFjdGlvbihldik7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0blN0ZXAuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvT25jZSgpO1xuICAgICAgdGhpcy5zdGVwT25jZSgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5SdW4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvT25jZSgpO1xuICAgICAgdGhpcy50b2dnbGVSdW4oKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuUmVzZXQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvT25jZSgpO1xuICAgICAgdGhpcy5yZXNldFJ1bigpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5TcGVlZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMudW5sb2NrQXVkaW9PbmNlKCk7XG4gICAgICB0aGlzLnNwZWVkTXVsdGlwbGllciA9IHRoaXMuc3BlZWRNdWx0aXBsaWVyID09PSAxID8gMiA6IDE7XG4gICAgICB0aGlzLmJ0blNwZWVkLnRleHRDb250ZW50ID0gYCR7dGhpcy5zcGVlZE11bHRpcGxpZXJ9eGA7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3N0ZXAnLCB7IHJhdGU6IDEuMjUgfSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0bk11dGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvT25jZSgpO1xuICAgICAgdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICBpZiAoIXRoaXMuYXVkaW8uaXNNdXRlZCgpKSB7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMjgsIGZhZGVNczogMjUwIH0pO1xuICAgICAgfVxuICAgICAgdGhpcy51cGRhdGVNdXRlVUkoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuTmV4dExldmVsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy51bmxvY2tBdWRpb09uY2UoKTtcbiAgICAgIHRoaXMudmljdG9yeU1vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgY29uc3QgbmV4dCA9ICh0aGlzLmxldmVsSW5kZXggKyAxKSAlIExFVkVMUy5sZW5ndGg7XG4gICAgICB0aGlzLmxvYWRMZXZlbChuZXh0LCB0cnVlKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuUmVwbGF5TGV2ZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvT25jZSgpO1xuICAgICAgdGhpcy52aWN0b3J5TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnJlc2V0UnVuKCk7XG4gICAgfSk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChldikgPT4ge1xuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgIGlmIChldi5rZXkgPT09ICdFbnRlcicgfHwgZXYua2V5ID09PSAnICcpIHtcbiAgICAgICAgICBldi5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHN0YXJ0QWN0aW9uKCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGV2LnRhcmdldCBpbnN0YW5jZW9mIEhUTUxFbGVtZW50ICYmIGV2LnRhcmdldC5jbG9zZXN0KCcuZmMtcGF0Y2hhYmxlJykpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGV2LmtleSA9PT0gJyAnIHx8IGV2LmtleSA9PT0gJ0Fycm93UmlnaHQnKSB7XG4gICAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMudW5sb2NrQXVkaW9PbmNlKCk7XG4gICAgICAgIHRoaXMuc3RlcE9uY2UoKTtcbiAgICAgIH0gZWxzZSBpZiAoZXYua2V5ID09PSAncicgfHwgZXYua2V5ID09PSAnUicpIHtcbiAgICAgICAgZXYucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy51bmxvY2tBdWRpb09uY2UoKTtcbiAgICAgICAgdGhpcy5yZXNldFJ1bigpO1xuICAgICAgfSBlbHNlIGlmIChldi5rZXkgPT09ICdwJyB8fCBldi5rZXkgPT09ICdQJyB8fCBldi5rZXkgPT09ICdFbnRlcicpIHtcbiAgICAgICAgZXYucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy51bmxvY2tBdWRpb09uY2UoKTtcbiAgICAgICAgdGhpcy50b2dnbGVSdW4oKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTXV0ZVVJKCk6IHZvaWQge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby5pc011dGVkKCk7XG4gICAgdGhpcy5idG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnQVVESU8gT0ZGJyA6ICdBVURJTyBPTic7XG4gICAgdGhpcy5idG5NdXRlLnNldEF0dHJpYnV0ZSgnYXJpYS1wcmVzc2VkJywgU3RyaW5nKCFtdXRlZCkpO1xuICB9XG5cbiAgcHVibGljIHN0YXJ0R2FtZSgpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICBkb2N1bWVudC5ib2R5LmNsYXNzTGlzdC5yZW1vdmUoJ2lzLXRpdGxlJyk7XG4gICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5zeW5jV2luZG93U3RhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyTGV2ZWxQaWxscygpOiB2b2lkIHtcbiAgICB0aGlzLmxldmVsUGlsbHNDb250YWluZXIuaW5uZXJIVE1MID0gJyc7XG4gICAgTEVWRUxTLmZvckVhY2goKGx2bCwgaWR4KSA9PiB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBidG4uY2xhc3NOYW1lID0gJ2xldmVsLXBpbGwnO1xuICAgICAgY29uc3QgZG9uZSA9IHRoaXMuc2F2ZS5jb21wbGV0ZWRMZXZlbHMuaW5jbHVkZXMobHZsLmlkKTtcbiAgICAgIGlmIChpZHggPT09IHRoaXMubGV2ZWxJbmRleCkgYnRuLmNsYXNzTGlzdC5hZGQoJ2lzLWN1cnJlbnQnKTtcbiAgICAgIGlmIChkb25lKSBidG4uY2xhc3NMaXN0LmFkZCgnaXMtZG9uZScpO1xuICAgICAgYnRuLnRleHRDb250ZW50ID0gZG9uZSA/IGAke2x2bC5jb2RlfSBcdTI3MTNgIDogbHZsLmNvZGU7XG4gICAgICBidG4udGl0bGUgPSBgJHtsdmwuY29kZX06ICR7bHZsLnRpdGxlfWA7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMudW5sb2NrQXVkaW9PbmNlKCk7XG4gICAgICAgIHRoaXMubG9hZExldmVsKGlkeCwgdHJ1ZSk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMubGV2ZWxQaWxsc0NvbnRhaW5lci5hcHBlbmRDaGlsZChidG4pO1xuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGxvYWRMZXZlbChpbmRleDogbnVtYmVyLCBwbGF5Q2xpY2sgPSB0cnVlKTogdm9pZCB7XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWF4KDAsIE1hdGgubWluKExFVkVMUy5sZW5ndGggLSAxLCBpbmRleCkpO1xuICAgIHRoaXMubGV2ZWxJbmRleCA9IGNsYW1wZWQ7XG4gICAgdGhpcy5zYXZlLmN1cnJlbnRMZXZlbEluZGV4ID0gY2xhbXBlZDtcbiAgICB0aGlzLmlzQXV0b1J1bm5pbmcgPSBmYWxzZTtcbiAgICB0aGlzLmF1dG9SdW5BY2N1bSA9IDA7XG4gICAgdGhpcy52aWN0b3J5TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG5cbiAgICBjb25zdCBsZXZlbCA9IExFVkVMU1tjbGFtcGVkXTtcbiAgICB0aGlzLmludGVycHJldGVyLmxvYWRMZXZlbChsZXZlbCk7XG5cbiAgICB0aGlzLmxldmVsVGl0bGVFbC50ZXh0Q29udGVudCA9IGAke2xldmVsLmNvZGV9OiAke2xldmVsLnRpdGxlfWA7XG4gICAgdGhpcy5sZXZlbENvbmNlcHRFbC50ZXh0Q29udGVudCA9IGxldmVsLmNvbmNlcHQ7XG4gICAgdGhpcy5icmllZmluZ0VsLnRleHRDb250ZW50ID0gbGV2ZWwuYnJpZWZpbmc7XG5cbiAgICB0aGlzLmZsb3djaGFydFZpZXcucmVuZGVyKFxuICAgICAgbGV2ZWwsXG4gICAgICB0aGlzLmludGVycHJldGVyLnBhdGNoZXMsXG4gICAgICB0aGlzLmludGVycHJldGVyLmN1cnJlbnROb2RlSWQsXG4gICAgICB0aGlzLmludGVycHJldGVyLmZyb3plbk5vZGVJZHMsXG4gICAgICB0aGlzLmludGVycHJldGVyLnN0YXR1c1xuICAgICk7XG4gICAgdGhpcy53YXRjaFZpZXcuaW5pdExldmVsKGxldmVsLCB0aGlzLmludGVycHJldGVyLnZhcnMpO1xuICAgIHRoaXMuc3luY0dyaWRUb0ludGVycHJldGVyKCk7XG4gICAgdGhpcy5oaWRlQWxlcnQoKTtcbiAgICB0aGlzLnVwZGF0ZVJ1bkJ1dHRvblVJKCk7XG4gICAgdGhpcy5yZW5kZXJMZXZlbFBpbGxzKCk7XG4gICAgdGhpcy5zeW5jV2luZG93U3RhdGUoKTtcblxuICAgIGlmIChwbGF5Q2xpY2spIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnc3RlcCcsIHsgcmF0ZTogMS4xIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3luY0dyaWRUb0ludGVycHJldGVyKCk6IHZvaWQge1xuICAgIHRoaXMuZ3JpZFNjZW5lLmJ1aWxkTGV2ZWwodGhpcy5pbnRlcnByZXRlci5sZXZlbCwgdGhpcy5pbnRlcnByZXRlci5ib3QpO1xuICB9XG5cbiAgcHVibGljIGhhbmRsZVBhdGNoTm9kZShub2RlSWQ6IHN0cmluZywgZXhwbGljaXRWYWx1ZT86IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMudW5sb2NrQXVkaW9PbmNlKCk7XG4gICAgY29uc3Qgb2sgPSB0aGlzLmludGVycHJldGVyLmN5Y2xlUGF0Y2gobm9kZUlkLCBleHBsaWNpdFZhbHVlKTtcbiAgICBpZiAoIW9rKSByZXR1cm47XG5cbiAgICB0aGlzLmlzQXV0b1J1bm5pbmcgPSBmYWxzZTtcbiAgICB0aGlzLmF1dG9SdW5BY2N1bSA9IDA7XG4gICAgdGhpcy52aWN0b3J5TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5zYXZlLnRvdGFsUGF0Y2hlc0FwcGxpZWQgKz0gMTtcblxuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgncGF0Y2gnKTtcblxuICAgIHRoaXMuZmxvd2NoYXJ0Vmlldy5yZW5kZXIoXG4gICAgICB0aGlzLmludGVycHJldGVyLmxldmVsLFxuICAgICAgdGhpcy5pbnRlcnByZXRlci5wYXRjaGVzLFxuICAgICAgdGhpcy5pbnRlcnByZXRlci5jdXJyZW50Tm9kZUlkLFxuICAgICAgdGhpcy5pbnRlcnByZXRlci5mcm96ZW5Ob2RlSWRzLFxuICAgICAgdGhpcy5pbnRlcnByZXRlci5zdGF0dXNcbiAgICApO1xuICAgIHRoaXMud2F0Y2hWaWV3LmluaXRMZXZlbCh0aGlzLmludGVycHJldGVyLmxldmVsLCB0aGlzLmludGVycHJldGVyLnZhcnMpO1xuICAgIHRoaXMuc3luY0dyaWRUb0ludGVycHJldGVyKCk7XG4gICAgdGhpcy5zaG93QWxlcnQoJ2luZm8nLCAnUEFUQ0ggQVBQTElFRCcsICdGbG93Y2hhcnQgcmVzZXQgd2l0aCB5b3VyIGZpeC4gUHJlc3MgU1RFUCBvciBSVU4gdG8gdHJhY2UhJyk7XG4gICAgdGhpcy51cGRhdGVSdW5CdXR0b25VSSgpO1xuICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gIH1cblxuICBwdWJsaWMgcmVzZXRSdW4oKTogdm9pZCB7XG4gICAgdGhpcy5pc0F1dG9SdW5uaW5nID0gZmFsc2U7XG4gICAgdGhpcy5hdXRvUnVuQWNjdW0gPSAwO1xuICAgIHRoaXMudmljdG9yeU1vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuaW50ZXJwcmV0ZXIucmVzZXRSdW4oKTtcblxuICAgIHRoaXMuZmxvd2NoYXJ0Vmlldy5yZW5kZXIoXG4gICAgICB0aGlzLmludGVycHJldGVyLmxldmVsLFxuICAgICAgdGhpcy5pbnRlcnByZXRlci5wYXRjaGVzLFxuICAgICAgdGhpcy5pbnRlcnByZXRlci5jdXJyZW50Tm9kZUlkLFxuICAgICAgdGhpcy5pbnRlcnByZXRlci5mcm96ZW5Ob2RlSWRzLFxuICAgICAgdGhpcy5pbnRlcnByZXRlci5zdGF0dXNcbiAgICApO1xuICAgIHRoaXMud2F0Y2hWaWV3LmluaXRMZXZlbCh0aGlzLmludGVycHJldGVyLmxldmVsLCB0aGlzLmludGVycHJldGVyLnZhcnMpO1xuICAgIHRoaXMuc3luY0dyaWRUb0ludGVycHJldGVyKCk7XG4gICAgdGhpcy5oaWRlQWxlcnQoKTtcbiAgICB0aGlzLnVwZGF0ZVJ1bkJ1dHRvblVJKCk7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdzdGVwJywgeyByYXRlOiAwLjg1IH0pO1xuICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gIH1cblxuICBwdWJsaWMgdG9nZ2xlUnVuKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmludGVycHJldGVyLmlzVGVybWluYWwoKSkge1xuICAgICAgdGhpcy5yZXNldFJ1bigpO1xuICAgIH1cbiAgICB0aGlzLmlzQXV0b1J1bm5pbmcgPSAhdGhpcy5pc0F1dG9SdW5uaW5nO1xuICAgIHRoaXMuaW50ZXJwcmV0ZXIuc3RhdHVzID0gdGhpcy5pc0F1dG9SdW5uaW5nID8gJ3J1bm5pbmcnIDogJ3BhdXNlZCc7XG4gICAgdGhpcy5hdXRvUnVuQWNjdW0gPSB0aGlzLmlzQXV0b1J1bm5pbmcgPyAwLjM1IDogMDsgLy8gdHJpZ2dlciBmaXJzdCBzdGVwIHF1aWNrbHlcbiAgICB0aGlzLndhdGNoVmlldy51cGRhdGUoXG4gICAgICB0aGlzLmludGVycHJldGVyLnZhcnMsXG4gICAgICBbXSxcbiAgICAgIHRoaXMuaW50ZXJwcmV0ZXIuaXRlcmF0aW9uLFxuICAgICAgdGhpcy5pbnRlcnByZXRlci5zdGVwQ291bnQsXG4gICAgICB0aGlzLmludGVycHJldGVyLnN0YXR1c1xuICAgICk7XG4gICAgdGhpcy51cGRhdGVSdW5CdXR0b25VSSgpO1xuICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gIH1cblxuICBwdWJsaWMgc3RlcE9uY2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuaW50ZXJwcmV0ZXIuaXNUZXJtaW5hbCgpKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuaXNBdXRvUnVubmluZyA9IGZhbHNlO1xuICAgIHRoaXMudXBkYXRlUnVuQnV0dG9uVUkoKTtcbiAgICBjb25zdCBldiA9IHRoaXMuaW50ZXJwcmV0ZXIuc3RlcCgpO1xuICAgIHRoaXMuaGFuZGxlU3RlcEV2ZW50KGV2KTtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlU3RlcEV2ZW50KGV2OiBTdGVwRXZlbnQpOiB2b2lkIHtcbiAgICAvLyBQbGF5IGxheWVyZWQgY3Jpc3AgU0ZYXG4gICAgaWYgKGV2LnN0YXR1cyA9PT0gJ3ZpY3RvcnknKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3ZpY3RvcnknKTtcbiAgICB9IGVsc2UgaWYgKGV2LnN0YXR1cyA9PT0gJ2luZmluaXRlX2xvb3AnIHx8IGV2LnN0YXR1cyA9PT0gJ2NyYXNoZWQnKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2Vycm9yJyk7XG4gICAgfSBlbHNlIGlmIChldi5zdGF0dXMgPT09ICdzaG9ydF9zdG9wJyB8fCBldi5zdGF0dXMgPT09ICdtaXNzaW5nX2NhcmdvJykge1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdlcnJvcicsIHsgcmF0ZTogMS4xNSB9KTtcbiAgICB9IGVsc2UgaWYgKGV2LmJvdEFjdGlvbiA9PT0gJ3BpY2t1cCcgfHwgZXYuYm90QWN0aW9uID09PSAnbG9hZCcpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVNmeCgncGlja3VwJyk7XG4gICAgfSBlbHNlIGlmIChldi5ib3RBY3Rpb24gPT09ICdtb3ZlJyB8fCBldi5ib3RBY3Rpb24gPT09ICd0dXJuJykge1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdtb3ZlJyk7XG4gICAgfSBlbHNlIGlmIChldi5jaGFuZ2VkVmFycy5sZW5ndGggPiAwKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3Zhcl91cGRhdGUnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdzdGVwJyk7XG4gICAgfVxuXG4gICAgLy8gUmUtcmVuZGVyIGZsb3djaGFydCBlZGdlcyBpZiBpbmZpbml0ZSBsb29wIGZyb3plIHNvIGxvb3AtYmFjayBhcnJvdyB0dXJucyByZWRcbiAgICBpZiAoZXYuc3RhdHVzID09PSAnaW5maW5pdGVfbG9vcCcpIHtcbiAgICAgIHRoaXMuZmxvd2NoYXJ0Vmlldy5yZW5kZXIoXG4gICAgICAgIHRoaXMuaW50ZXJwcmV0ZXIubGV2ZWwsXG4gICAgICAgIHRoaXMuaW50ZXJwcmV0ZXIucGF0Y2hlcyxcbiAgICAgICAgZXYubm9kZUlkLFxuICAgICAgICBldi5mcm96ZW5Ob2RlSWRzID8/IFtdLFxuICAgICAgICBldi5zdGF0dXNcbiAgICAgICk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZmxvd2NoYXJ0Vmlldy51cGRhdGVTdGF0ZShcbiAgICAgICAgZXYubm9kZUlkLFxuICAgICAgICB0aGlzLmludGVycHJldGVyLnBhdGNoZXMsXG4gICAgICAgIGV2LmZyb3plbk5vZGVJZHMgPz8gW10sXG4gICAgICAgIGV2LnN0YXR1c1xuICAgICAgKTtcbiAgICB9XG5cbiAgICB0aGlzLndhdGNoVmlldy51cGRhdGUoZXYudmFycywgZXYuY2hhbmdlZFZhcnMsIGV2Lml0ZXJhdGlvbiwgZXYuc3RlcENvdW50LCBldi5zdGF0dXMpO1xuICAgIHRoaXMuZ3JpZFNjZW5lLmFwcGx5U3RlcEV2ZW50KGV2KTtcblxuICAgIGlmIChldi5zdGF0dXMgPT09ICdpbmZpbml0ZV9sb29wJyB8fCBldi5zdGF0dXMgPT09ICdjcmFzaGVkJykge1xuICAgICAgdGhpcy5pc0F1dG9SdW5uaW5nID0gZmFsc2U7XG4gICAgICB0aGlzLnVwZGF0ZVJ1bkJ1dHRvblVJKCk7XG4gICAgICB0aGlzLnNob3dBbGVydCgnZXJyb3InLCBldi5hbGVydFRpdGxlID8/ICdFUlJPUicsIGV2LmFsZXJ0TWVzc2FnZSA/PyAnJyk7XG4gICAgfSBlbHNlIGlmIChldi5zdGF0dXMgPT09ICdzaG9ydF9zdG9wJyB8fCBldi5zdGF0dXMgPT09ICdtaXNzaW5nX2NhcmdvJykge1xuICAgICAgdGhpcy5pc0F1dG9SdW5uaW5nID0gZmFsc2U7XG4gICAgICB0aGlzLnVwZGF0ZVJ1bkJ1dHRvblVJKCk7XG4gICAgICB0aGlzLnNob3dBbGVydCgnd2FybicsIGV2LmFsZXJ0VGl0bGUgPz8gJ09GRi1CWS1PTkUnLCBldi5hbGVydE1lc3NhZ2UgPz8gJycpO1xuICAgIH0gZWxzZSBpZiAoZXYuc3RhdHVzID09PSAndmljdG9yeScpIHtcbiAgICAgIHRoaXMuaXNBdXRvUnVubmluZyA9IGZhbHNlO1xuICAgICAgdGhpcy51cGRhdGVSdW5CdXR0b25VSSgpO1xuICAgICAgdGhpcy5zaG93QWxlcnQoJ3ZpY3RvcnknLCBldi5hbGVydFRpdGxlID8/ICdERUxJVkVSRUQhJywgZXYuYWxlcnRNZXNzYWdlID8/ICcnKTtcbiAgICAgIHRoaXMucmVjb3JkTGV2ZWxXaW4oZXYpO1xuICAgIH1cblxuICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIHJlY29yZExldmVsV2luKGV2OiBTdGVwRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBsdmwgPSB0aGlzLmludGVycHJldGVyLmxldmVsO1xuICAgIGlmICghdGhpcy5zYXZlLmNvbXBsZXRlZExldmVscy5pbmNsdWRlcyhsdmwuaWQpKSB7XG4gICAgICB0aGlzLnNhdmUuY29tcGxldGVkTGV2ZWxzLnB1c2gobHZsLmlkKTtcbiAgICB9XG4gICAgc2F2ZVN0YXRlKCdsb29wdHJhY2VfcHJvZ3Jlc3NfdjEnLCB0aGlzLnNhdmUpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB0aGlzLnJlbmRlckxldmVsUGlsbHMoKTtcblxuICAgIGNvbnN0IGlzTGFzdCA9IHRoaXMubGV2ZWxJbmRleCA9PT0gTEVWRUxTLmxlbmd0aCAtIDE7XG4gICAgdGhpcy52aWN0b3J5U3VtbWFyeUVsLnRleHRDb250ZW50ID0gYCR7bHZsLmNvZGV9ICgke2x2bC50aXRsZX0pIGNsZWFyZWQgaW4gJHtldi5zdGVwQ291bnR9IHN0ZXBzIWA7XG4gICAgdGhpcy5idG5OZXh0TGV2ZWwudGV4dENvbnRlbnQgPSBpc0xhc3QgPyAnUExBWSBGUk9NIEwxJyA6IGBORVhUOiAke0xFVkVMU1t0aGlzLmxldmVsSW5kZXggKyAxXS5jb2RlfWA7XG5cbiAgICAvLyBHaXZlIHRoZSBkZWxpdmVyeS1ib3QgdGltZSB0byBkbyBpdHMgY2VsZWJyYXRvcnkgc3BpbiBiZWZvcmUgc2hvd2luZyBtb2RhbFxuICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmICh0aGlzLmludGVycHJldGVyLnN0YXR1cyA9PT0gJ3ZpY3RvcnknKSB7XG4gICAgICAgIHRoaXMudmljdG9yeU1vZGFsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgfVxuICAgIH0sIDkwMCk7XG4gIH1cblxuICBwcml2YXRlIHNob3dBbGVydChraW5kOiAnaW5mbycgfCAnd2FybicgfCAnZXJyb3InIHwgJ3ZpY3RvcnknLCB0aXRsZTogc3RyaW5nLCBtc2c6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuYWxlcnRCb3hFbC5jbGFzc05hbWUgPSBgZGlhZ25vc3RpYy1hbGVydCBpcy12aXNpYmxlIGFsZXJ0LSR7a2luZH1gO1xuICAgIHRoaXMuYWxlcnRUaXRsZUVsLnRleHRDb250ZW50ID0gdGl0bGU7XG4gICAgdGhpcy5hbGVydE1zZ0VsLnRleHRDb250ZW50ID0gbXNnO1xuICB9XG5cbiAgcHJpdmF0ZSBoaWRlQWxlcnQoKTogdm9pZCB7XG4gICAgdGhpcy5hbGVydEJveEVsLmNsYXNzTmFtZSA9ICdkaWFnbm9zdGljLWFsZXJ0JztcbiAgICB0aGlzLmFsZXJ0VGl0bGVFbC50ZXh0Q29udGVudCA9ICcnO1xuICAgIHRoaXMuYWxlcnRNc2dFbC50ZXh0Q29udGVudCA9ICcnO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVSdW5CdXR0b25VSSgpOiB2b2lkIHtcbiAgICB0aGlzLmJ0blJ1bi50ZXh0Q29udGVudCA9IHRoaXMuaXNBdXRvUnVubmluZyA/ICdQQVVTRScgOiAnUlVOJztcbiAgICB0aGlzLmJ0blJ1bi5jbGFzc0xpc3QudG9nZ2xlKCdpcy1ydW5uaW5nJywgdGhpcy5pc0F1dG9SdW5uaW5nKTtcbiAgfVxuXG4gIHByaXZhdGUgcG9sbEhhcmR3YXJlR2FtZXBhZCgpOiB2b2lkIHtcbiAgICBjb25zdCBwYWRzID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzPy4oKTtcbiAgICBpZiAoIXBhZHMpIHJldHVybjtcbiAgICBjb25zdCBncCA9IHBhZHNbMF07XG4gICAgaWYgKCFncCkgcmV0dXJuO1xuXG4gICAgY29uc3QgcHJlc3NlZCA9IGdwLmJ1dHRvbnMubWFwKChiKSA9PiBiLnByZXNzZWQpO1xuICAgIGNvbnN0IGp1c3RQcmVzc2VkID0gKGlkeDogbnVtYmVyKSA9PiBwcmVzc2VkW2lkeF0gJiYgIXRoaXMuZ2FtZXBhZFByZXZCdXR0b25zW2lkeF07XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScgJiYgKGp1c3RQcmVzc2VkKDApIHx8IGp1c3RQcmVzc2VkKDkpKSkge1xuICAgICAgdGhpcy51bmxvY2tBdWRpb09uY2UoKTtcbiAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgfSBlbHNlIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICBpZiAoanVzdFByZXNzZWQoMCkpIHRoaXMuc3RlcE9uY2UoKTsgLy8gQSA9IFN0ZXBcbiAgICAgIGlmIChqdXN0UHJlc3NlZCgyKSkgdGhpcy50b2dnbGVSdW4oKTsgLy8gWCA9IFJ1bi9QYXVzZVxuICAgICAgaWYgKGp1c3RQcmVzc2VkKDEpKSB0aGlzLnJlc2V0UnVuKCk7IC8vIEIgPSBSZXNldFxuICAgIH1cbiAgICB0aGlzLmdhbWVwYWRQcmV2QnV0dG9ucyA9IHByZXNzZWQ7XG4gIH1cblxuICBwcml2YXRlIHN0ZXBBdXRvUnVuKGR0U2Vjb25kczogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmlzQXV0b1J1bm5pbmcgfHwgdGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IHN0ZXBJbnRlcnZhbCA9IDAuNDYgLyB0aGlzLnNwZWVkTXVsdGlwbGllcjtcbiAgICB0aGlzLmF1dG9SdW5BY2N1bSArPSBkdFNlY29uZHM7XG4gICAgd2hpbGUgKHRoaXMuYXV0b1J1bkFjY3VtID49IHN0ZXBJbnRlcnZhbCAmJiB0aGlzLmlzQXV0b1J1bm5pbmcpIHtcbiAgICAgIHRoaXMuYXV0b1J1bkFjY3VtIC09IHN0ZXBJbnRlcnZhbDtcbiAgICAgIGlmICh0aGlzLmludGVycHJldGVyLmlzVGVybWluYWwoKSkge1xuICAgICAgICB0aGlzLmlzQXV0b1J1bm5pbmcgPSBmYWxzZTtcbiAgICAgICAgdGhpcy51cGRhdGVSdW5CdXR0b25VSSgpO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICAgIGNvbnN0IGV2ID0gdGhpcy5pbnRlcnByZXRlci5zdGVwKCk7XG4gICAgICB0aGlzLmhhbmRsZVN0ZXBFdmVudChldik7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzdGFydExvb3AoKTogdm9pZCB7XG4gICAgY29uc3QgdGljayA9IChub3c6IG51bWJlcikgPT4ge1xuICAgICAgaWYgKHRoaXMubGFzdFJhZlRpbWUgPT09IDApIHRoaXMubGFzdFJhZlRpbWUgPSBub3c7XG4gICAgICBjb25zdCBkdCA9IE1hdGgubWluKDAuMSwgKG5vdyAtIHRoaXMubGFzdFJhZlRpbWUpIC8gMTAwMCk7XG4gICAgICB0aGlzLmxhc3RSYWZUaW1lID0gbm93O1xuXG4gICAgICB0aGlzLnBvbGxIYXJkd2FyZUdhbWVwYWQoKTtcbiAgICAgIHRoaXMuc3RlcEF1dG9SdW4oZHQpO1xuICAgICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRpY2spO1xuICAgIH07XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRpY2spO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZFNuYXBzaG90KCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICByZXR1cm4ge1xuICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgIHNjb3JlOiB0aGlzLnNhdmUuY29tcGxldGVkTGV2ZWxzLmxlbmd0aCAqIDEwMCxcbiAgICAgIGxpdmVzOiAzLFxuICAgICAgbGV2ZWxJZDogdGhpcy5pbnRlcnByZXRlci5sZXZlbC5pZCxcbiAgICAgIGxldmVsVGl0bGU6IHRoaXMuaW50ZXJwcmV0ZXIubGV2ZWwudGl0bGUsXG4gICAgICBzdGF0dXM6IHRoaXMuaW50ZXJwcmV0ZXIuc3RhdHVzLFxuICAgICAgY3VycmVudE5vZGVJZDogdGhpcy5pbnRlcnByZXRlci5jdXJyZW50Tm9kZUlkLFxuICAgICAgaXRlcmF0aW9uOiB0aGlzLmludGVycHJldGVyLml0ZXJhdGlvbixcbiAgICAgIHN0ZXBDb3VudDogdGhpcy5pbnRlcnByZXRlci5zdGVwQ291bnQsXG4gICAgICB2YXJzOiB7IC4uLnRoaXMuaW50ZXJwcmV0ZXIudmFycyB9LFxuICAgICAgcGF0Y2hlczogeyAuLi50aGlzLmludGVycHJldGVyLnBhdGNoZXMgfSxcbiAgICAgIGNvbXBsZXRlZExldmVsczogWy4uLnRoaXMuc2F2ZS5jb21wbGV0ZWRMZXZlbHNdLFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIHg6IHRoaXMuaW50ZXJwcmV0ZXIuYm90LngsXG4gICAgICAgIHk6IHRoaXMuaW50ZXJwcmV0ZXIuYm90LnksXG4gICAgICAgIGRpcjogdGhpcy5pbnRlcnByZXRlci5ib3QuZGlyLFxuICAgICAgICBjYXJnbzogdGhpcy5pbnRlcnByZXRlci5ib3QuY2FyZ28sXG4gICAgICB9LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHN5bmNXaW5kb3dTdGF0ZSgpOiB2b2lkIHtcbiAgICBpZiAod2luZG93LmdhbWUpIHtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlID0gdGhpcy5idWlsZFNuYXBzaG90KCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlcldpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBoYW5kbGU6IEdhbWVIYW5kbGUgPSB7XG4gICAgICBzdGF0ZTogdGhpcy5idWlsZFNuYXBzaG90KCksXG4gICAgICBzaW06IChzZWNvbmRzOiBudW1iZXIpID0+IHtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgKiA2MCkpO1xuICAgICAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgICAgdGhpcy5zdGVwQXV0b1J1bihkdCk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5zeW5jV2luZG93U3RhdGUoKTtcbiAgICAgIH0sXG4gICAgICBwYXVzZTogKCkgPT4ge1xuICAgICAgICB0aGlzLmlzQXV0b1J1bm5pbmcgPSBmYWxzZTtcbiAgICAgICAgdGhpcy51cGRhdGVSdW5CdXR0b25VSSgpO1xuICAgICAgICB0aGlzLnN5bmNXaW5kb3dTdGF0ZSgpO1xuICAgICAgfSxcbiAgICAgIHJlc3VtZTogKCkgPT4ge1xuICAgICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiAhdGhpcy5pbnRlcnByZXRlci5pc1Rlcm1pbmFsKCkpIHtcbiAgICAgICAgICB0aGlzLmlzQXV0b1J1bm5pbmcgPSB0cnVlO1xuICAgICAgICAgIHRoaXMudXBkYXRlUnVuQnV0dG9uVUkoKTtcbiAgICAgICAgICB0aGlzLnN5bmNXaW5kb3dTdGF0ZSgpO1xuICAgICAgICB9XG4gICAgICB9LFxuICAgICAgc3RlcDogKCkgPT4gdGhpcy5zdGVwT25jZSgpLFxuICAgICAgcnVuOiAoKSA9PiB7XG4gICAgICAgIGlmICghdGhpcy5pc0F1dG9SdW5uaW5nKSB0aGlzLnRvZ2dsZVJ1bigpO1xuICAgICAgfSxcbiAgICAgIHJlc2V0OiAoKSA9PiB0aGlzLnJlc2V0UnVuKCksXG4gICAgICBsb2FkTGV2ZWw6IChpbmRleDogbnVtYmVyKSA9PiB0aGlzLmxvYWRMZXZlbChpbmRleCwgZmFsc2UpLFxuICAgICAgcGF0Y2hOb2RlOiAobm9kZUlkOiBzdHJpbmcsIHZhbHVlPzogc3RyaW5nKSA9PiB0aGlzLmhhbmRsZVBhdGNoTm9kZShub2RlSWQsIHZhbHVlKSxcbiAgICAgIHN0YXJ0R2FtZTogKCkgPT4gdGhpcy5zdGFydEdhbWUoKSxcbiAgICB9O1xuICAgIHdpbmRvdy5nYW1lID0gaGFuZGxlO1xuICB9XG59XG5cbmRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ0RPTUNvbnRlbnRMb2FkZWQnLCAoKSA9PiB7XG4gIGNvbnN0IHN0YXJ0QXBwID0gKCkgPT4ge1xuICAgIG5ldyBMb29wVHJhY2VBcHAoKTtcbiAgfTtcbiAgaWYgKGRvY3VtZW50LmZvbnRzICYmIGRvY3VtZW50LmZvbnRzLnJlYWR5KSB7XG4gICAgZG9jdW1lbnQuZm9udHMucmVhZHkudGhlbihzdGFydEFwcCwgc3RhcnRBcHApO1xuICB9IGVsc2Uge1xuICAgIHN0YXJ0QXBwKCk7XG4gIH1cbn0pO1xuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgdHlwZSB7IExldmVsRGVmLCBUaWxlS2luZCB9IGZyb20gJy4vdHlwZXMnO1xuXG5mdW5jdGlvbiBtYWtlR3JpZChcbiAgY29sczogbnVtYmVyLFxuICByb3dzOiBudW1iZXIsXG4gIG92ZXJyaWRlczogQXJyYXk8eyB4OiBudW1iZXI7IHk6IG51bWJlcjsga2luZDogVGlsZUtpbmQgfT5cbik6IFRpbGVLaW5kW11bXSB7XG4gIGNvbnN0IGdyaWQ6IFRpbGVLaW5kW11bXSA9IFtdO1xuICBmb3IgKGxldCB5ID0gMDsgeSA8IHJvd3M7IHkrKykge1xuICAgIGNvbnN0IHJvdzogVGlsZUtpbmRbXSA9IFtdO1xuICAgIGZvciAobGV0IHggPSAwOyB4IDwgY29sczsgeCsrKSB7XG4gICAgICByb3cucHVzaCgnZmxvb3InKTtcbiAgICB9XG4gICAgZ3JpZC5wdXNoKHJvdyk7XG4gIH1cbiAgZm9yIChjb25zdCBvIG9mIG92ZXJyaWRlcykge1xuICAgIGlmIChvLnkgPj0gMCAmJiBvLnkgPCByb3dzICYmIG8ueCA+PSAwICYmIG8ueCA8IGNvbHMpIHtcbiAgICAgIGdyaWRbby55XVtvLnhdID0gby5raW5kO1xuICAgIH1cbiAgfVxuICByZXR1cm4gZ3JpZDtcbn1cblxuZXhwb3J0IGNvbnN0IExFVkVMUzogTGV2ZWxEZWZbXSA9IFtcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICAvLyBMRVZFTCAxOiBPZmYtYnktT25lIEJvdW5kYXJ5ICg8IHZzIDw9KSBcdTIwMTQgc3RvcHMgMSB0aWxlIHNob3J0XG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAge1xuICAgIGlkOiAxLFxuICAgIGNvZGU6ICdMMScsXG4gICAgdGl0bGU6ICdTaG9ydCBDaXJjdWl0JyxcbiAgICBjb25jZXB0OiAnT2ZmLWJ5LU9uZSBCb3VuZGFyeSAoPCB2cyA8PSknLFxuICAgIGJyaWVmaW5nOiAnQm90IHN0b3BzIDEgdGlsZSBzaG9ydCBvZiB0aGUgRGVsaXZlcnkgUGFkLiBUcmFjZSB0aGUgbG9vcCBjb25kaXRpb24gYW5kIHBhdGNoIHRoZSBvcGVyYXRvci4nLFxuICAgIGdyaWRDb2xzOiA2LFxuICAgIGdyaWRSb3dzOiAzLFxuICAgIHRpbGVzOiBtYWtlR3JpZCg2LCAzLCBbXG4gICAgICB7IHg6IDAsIHk6IDAsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiAxLCB5OiAwLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogMiwgeTogMCwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDMsIHk6IDAsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiA0LCB5OiAwLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogNSwgeTogMCwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDAsIHk6IDIsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiAxLCB5OiAyLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogMiwgeTogMiwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDMsIHk6IDIsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiA0LCB5OiAyLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogNSwgeTogMiwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDQsIHk6IDEsIGtpbmQ6ICdwYWQnIH0sXG4gICAgICB7IHg6IDUsIHk6IDEsIGtpbmQ6ICdoYXphcmQnIH0sXG4gICAgXSksXG4gICAgc3RhcnRQb3M6IHsgeDogMCwgeTogMSwgZGlyOiAnRScgfSxcbiAgICBwYWRQb3M6IHsgeDogNCwgeTogMSB9LFxuICAgIG1heEl0ZXJhdGlvbnM6IDEwLFxuICAgIGxvb3BIaWdobGlnaHROb2RlSWRzOiBbJ2NvbmQnLCAnaW5jJ10sXG4gICAgdmlld0JveDogeyB3aWR0aDogNTIwLCBoZWlnaHQ6IDM5MCB9LFxuICAgIHdhdGNoVmFyczogWydzdGVwcycsICd0YXJnZXQnXSxcbiAgICBub2RlczogW1xuICAgICAge1xuICAgICAgICBpZDogJ3N0YXJ0JyxcbiAgICAgICAgdHlwZTogJ3N0YXJ0JyxcbiAgICAgICAgeDogMjEwLFxuICAgICAgICB5OiAzNCxcbiAgICAgICAgbGFiZWw6ICdTVEFSVCcsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdzdGFydCcgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnaW5pdCcsXG4gICAgICAgIHR5cGU6ICdwcm9jZXNzJyxcbiAgICAgICAgeDogMjEwLFxuICAgICAgICB5OiA5NixcbiAgICAgICAgbGFiZWw6ICdzdGVwcyA9IDEsIHRhcmdldCA9IDQnLFxuICAgICAgICBvcDogeyBraW5kOiAnaW5pdCcsIHZhcnM6IHsgc3RlcHM6IDEsIHRhcmdldDogNCB9IH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2NvbmQnLFxuICAgICAgICB0eXBlOiAnZGVjaXNpb24nLFxuICAgICAgICB4OiAyMTAsXG4gICAgICAgIHk6IDE4NCxcbiAgICAgICAgbGFiZWw6ICdzdGVwcyB7cGF0Y2h9IHRhcmdldCcsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdjb21wYXJlJywgbGVmdFZhcjogJ3N0ZXBzJywgcmlnaHRWYXJPck51bTogJ3RhcmdldCcsIGRlZmF1bHRPcDogJzwnIH0sXG4gICAgICAgIHBhdGNoOiB7XG4gICAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgICAgeyBpZDogJ2x0JywgbGFiZWw6ICc8JywgdmFsdWU6ICc8JyB9LFxuICAgICAgICAgICAgeyBpZDogJ2x0ZScsIGxhYmVsOiAnPD0nLCB2YWx1ZTogJzw9JyB9LFxuICAgICAgICAgICAgeyBpZDogJ2d0JywgbGFiZWw6ICc+JywgdmFsdWU6ICc+JyB9LFxuICAgICAgICAgIF0sXG4gICAgICAgICAgaW5pdGlhbEluZGV4OiAwLFxuICAgICAgICAgIGNvcnJlY3RWYWx1ZTogJzw9JyxcbiAgICAgICAgICBoaW50OiAnQmVjYXVzZSBzdGVwcyBzdGFydHMgYXQgMSwgc3RlcHMgPCA0IG9ubHkgcnVucyBmb3IgMSwgMiwgMyAoMyB0aWxlcykuIFVzZSA8PSBmb3IgNCB0aWxlcyEnLFxuICAgICAgICB9LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdtb3ZlJyxcbiAgICAgICAgdHlwZTogJ3Byb2Nlc3MnLFxuICAgICAgICB4OiAyMTAsXG4gICAgICAgIHk6IDI3NixcbiAgICAgICAgbGFiZWw6ICdNT1ZFIEZPUldBUkQnLFxuICAgICAgICBzdWJsYWJlbDogJzEgdGlsZScsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdtb3ZlJywgc3RlcHM6IDEgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnaW5jJyxcbiAgICAgICAgdHlwZTogJ3Byb2Nlc3MnLFxuICAgICAgICB4OiAyMTAsXG4gICAgICAgIHk6IDM0NCxcbiAgICAgICAgbGFiZWw6ICdzdGVwcyA9IHN0ZXBzICsgMScsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdpbmNyZW1lbnQnLCB2YXJOYW1lOiAnc3RlcHMnLCBkZWZhdWx0RGVsdGE6IDEgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnZW5kJyxcbiAgICAgICAgdHlwZTogJ2VuZCcsXG4gICAgICAgIHg6IDQyNSxcbiAgICAgICAgeTogMTg0LFxuICAgICAgICBsYWJlbDogJ0RFTElWRVInLFxuICAgICAgICBvcDogeyBraW5kOiAnZW5kJyB9LFxuICAgICAgfSxcbiAgICBdLFxuICAgIGVkZ2VzOiBbXG4gICAgICB7IGZyb206ICdzdGFydCcsIHRvOiAnaW5pdCcgfSxcbiAgICAgIHsgZnJvbTogJ2luaXQnLCB0bzogJ2NvbmQnIH0sXG4gICAgICB7IGZyb206ICdjb25kJywgdG86ICdtb3ZlJywgYnJhbmNoOiAndHJ1ZScsIGxhYmVsUG9zOiBbMjI4LCAyMzhdIH0sXG4gICAgICB7IGZyb206ICdjb25kJywgdG86ICdlbmQnLCBicmFuY2g6ICdmYWxzZScsIGxhYmVsUG9zOiBbMzMyLCAxNzBdIH0sXG4gICAgICB7IGZyb206ICdtb3ZlJywgdG86ICdpbmMnIH0sXG4gICAgICB7XG4gICAgICAgIGZyb206ICdpbmMnLFxuICAgICAgICB0bzogJ2NvbmQnLFxuICAgICAgICBpc0xvb3BCYWNrOiB0cnVlLFxuICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICBbMTEyLCAzNDRdLFxuICAgICAgICAgIFs1NCwgMzQ0XSxcbiAgICAgICAgICBbNTQsIDE4NF0sXG4gICAgICAgICAgWzExMiwgMTg0XSxcbiAgICAgICAgXSxcbiAgICAgIH0sXG4gICAgXSxcbiAgfSxcblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIC8vIExFVkVMIDI6IE1pc3NpbmcgQ291bnRlciBJbmNyZW1lbnQgKGkgPSBpICsgMCkgLT4gSW5maW5pdGUgTG9vcFxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIHtcbiAgICBpZDogMixcbiAgICBjb2RlOiAnTDInLFxuICAgIHRpdGxlOiAnRnJvemVuIENvdW50ZXInLFxuICAgIGNvbmNlcHQ6ICdJbmZpbml0ZSBMb29wICYgQ291bnRlciBJbmNyZW1lbnQnLFxuICAgIGJyaWVmaW5nOiAnVGhlIGJvdCBsb2FkcyAzIGNhcmdvIHVuaXRzIGJlZm9yZSByb2xsaW5nIHRvIHRoZSBwYWQsIGJ1dCBpdHMgbG9vcCBuZXZlciBlbmRzISBQYXRjaCB0aGUgY291bnRlci4nLFxuICAgIGdyaWRDb2xzOiA2LFxuICAgIGdyaWRSb3dzOiAzLFxuICAgIHRpbGVzOiBtYWtlR3JpZCg2LCAzLCBbXG4gICAgICB7IHg6IDAsIHk6IDAsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiAxLCB5OiAwLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogMiwgeTogMCwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDMsIHk6IDAsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiA0LCB5OiAwLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogNSwgeTogMCwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDAsIHk6IDIsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiAxLCB5OiAyLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogMiwgeTogMiwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDMsIHk6IDIsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiA0LCB5OiAyLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogNSwgeTogMiwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDQsIHk6IDEsIGtpbmQ6ICdwYWQnIH0sXG4gICAgICB7IHg6IDUsIHk6IDEsIGtpbmQ6ICdoYXphcmQnIH0sXG4gICAgXSksXG4gICAgc3RhcnRQb3M6IHsgeDogMSwgeTogMSwgZGlyOiAnRScgfSxcbiAgICBwYWRQb3M6IHsgeDogNCwgeTogMSB9LFxuICAgIHJlcXVpcmVkQ2FyZ286IDMsXG4gICAgbWF4SXRlcmF0aW9uczogNyxcbiAgICBsb29wSGlnaGxpZ2h0Tm9kZUlkczogWydjb25kJywgJ2luYyddLFxuICAgIHZpZXdCb3g6IHsgd2lkdGg6IDU2MCwgaGVpZ2h0OiA0MDAgfSxcbiAgICB3YXRjaFZhcnM6IFsnaScsICdjYXJnbycsICdnb2FsJ10sXG4gICAgbm9kZXM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdzdGFydCcsXG4gICAgICAgIHR5cGU6ICdzdGFydCcsXG4gICAgICAgIHg6IDIwNSxcbiAgICAgICAgeTogMzAsXG4gICAgICAgIGxhYmVsOiAnU1RBUlQnLFxuICAgICAgICBvcDogeyBraW5kOiAnc3RhcnQnIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2luaXQnLFxuICAgICAgICB0eXBlOiAncHJvY2VzcycsXG4gICAgICAgIHg6IDIwNSxcbiAgICAgICAgeTogODgsXG4gICAgICAgIGxhYmVsOiAnaSA9IDAsIGNhcmdvID0gMCwgZ29hbCA9IDMnLFxuICAgICAgICBvcDogeyBraW5kOiAnaW5pdCcsIHZhcnM6IHsgaTogMCwgY2FyZ286IDAsIGdvYWw6IDMgfSB9LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjb25kJyxcbiAgICAgICAgdHlwZTogJ2RlY2lzaW9uJyxcbiAgICAgICAgeDogMjA1LFxuICAgICAgICB5OiAxNzQsXG4gICAgICAgIGxhYmVsOiAnaSA8IGdvYWwnLFxuICAgICAgICBvcDogeyBraW5kOiAnY29tcGFyZScsIGxlZnRWYXI6ICdpJywgcmlnaHRWYXJPck51bTogJ2dvYWwnLCBkZWZhdWx0T3A6ICc8JyB9LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdsb2FkJyxcbiAgICAgICAgdHlwZTogJ3Byb2Nlc3MnLFxuICAgICAgICB4OiAyMDUsXG4gICAgICAgIHk6IDI2NCxcbiAgICAgICAgbGFiZWw6ICdMT0FEIENBUkdPICgrMSknLFxuICAgICAgICBzdWJsYWJlbDogJ2NhcmdvID0gY2FyZ28gKyAxJyxcbiAgICAgICAgb3A6IHsga2luZDogJ2xvYWRDYXJnbycsIHZhck5hbWU6ICdjYXJnbycsIGRlbHRhOiAxIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2luYycsXG4gICAgICAgIHR5cGU6ICdwcm9jZXNzJyxcbiAgICAgICAgeDogMjA1LFxuICAgICAgICB5OiAzMzgsXG4gICAgICAgIGxhYmVsOiAnaSA9IGkge3BhdGNofScsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdpbmNyZW1lbnQnLCB2YXJOYW1lOiAnaScsIGRlZmF1bHREZWx0YTogMCB9LFxuICAgICAgICBwYXRjaDoge1xuICAgICAgICAgIG9wdGlvbnM6IFtcbiAgICAgICAgICAgIHsgaWQ6ICdwbHVzMCcsIGxhYmVsOiAnKyAwJywgdmFsdWU6ICcwJyB9LFxuICAgICAgICAgICAgeyBpZDogJ3BsdXMxJywgbGFiZWw6ICcrIDEnLCB2YWx1ZTogJzEnIH0sXG4gICAgICAgICAgICB7IGlkOiAncGx1czInLCBsYWJlbDogJysgMicsIHZhbHVlOiAnMicgfSxcbiAgICAgICAgICBdLFxuICAgICAgICAgIGluaXRpYWxJbmRleDogMCxcbiAgICAgICAgICBjb3JyZWN0VmFsdWU6ICcxJyxcbiAgICAgICAgICBoaW50OiAnV2l0aCBpID0gaSArIDAsIGkgbmV2ZXIgcmVhY2hlcyAzISBQYXRjaCB0byArIDEgc28gaXQgbG9hZHMgZXhhY3RseSAzIGNhcmdvLicsXG4gICAgICAgIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2RyaXZlJyxcbiAgICAgICAgdHlwZTogJ3Byb2Nlc3MnLFxuICAgICAgICB4OiA0NTUsXG4gICAgICAgIHk6IDE3NCxcbiAgICAgICAgbGFiZWw6ICdEUklWRSBUTyBQQUQnLFxuICAgICAgICBzdWJsYWJlbDogJzMgdGlsZXMgZWFzdCcsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdtb3ZlJywgc3RlcHM6IDMgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnZW5kJyxcbiAgICAgICAgdHlwZTogJ2VuZCcsXG4gICAgICAgIHg6IDQ1NSxcbiAgICAgICAgeTogMjY0LFxuICAgICAgICBsYWJlbDogJ0RFTElWRVInLFxuICAgICAgICBvcDogeyBraW5kOiAnZW5kJyB9LFxuICAgICAgfSxcbiAgICBdLFxuICAgIGVkZ2VzOiBbXG4gICAgICB7IGZyb206ICdzdGFydCcsIHRvOiAnaW5pdCcgfSxcbiAgICAgIHsgZnJvbTogJ2luaXQnLCB0bzogJ2NvbmQnIH0sXG4gICAgICB7IGZyb206ICdjb25kJywgdG86ICdsb2FkJywgYnJhbmNoOiAndHJ1ZScsIGxhYmVsUG9zOiBbMjIzLCAyMjZdIH0sXG4gICAgICB7IGZyb206ICdjb25kJywgdG86ICdkcml2ZScsIGJyYW5jaDogJ2ZhbHNlJywgbGFiZWxQb3M6IFszMjYsIDE1OF0gfSxcbiAgICAgIHsgZnJvbTogJ2xvYWQnLCB0bzogJ2luYycgfSxcbiAgICAgIHtcbiAgICAgICAgZnJvbTogJ2luYycsXG4gICAgICAgIHRvOiAnY29uZCcsXG4gICAgICAgIGlzTG9vcEJhY2s6IHRydWUsXG4gICAgICAgIHBvaW50czogW1xuICAgICAgICAgIFsxMTAsIDMzOF0sXG4gICAgICAgICAgWzQ0LCAzMzhdLFxuICAgICAgICAgIFs0NCwgMTc0XSxcbiAgICAgICAgICBbMTEyLCAxNzRdLFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHsgZnJvbTogJ2RyaXZlJywgdG86ICdlbmQnIH0sXG4gICAgXSxcbiAgfSxcblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIC8vIExFVkVMIDM6IE92ZXJzaG9vdCBpbnRvIEhhemFyZCAoc3RlcHMgPD0gbGltaXQgd2hlbiBzdGFydGluZyBhdCAwKVxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIHtcbiAgICBpZDogMyxcbiAgICBjb2RlOiAnTDMnLFxuICAgIHRpdGxlOiAnTGFzZXIgT3ZlcnNob290JyxcbiAgICBjb25jZXB0OiAnMC1CYXNlZCBJbmRleCBPdmVyc2hvb3QgKDw9IHZzIDwpJyxcbiAgICBicmllZmluZzogJ0RhbmdlciEgVGhlIGJvdCBvdmVyc2hvb3RzIHRoZSBwYWQgYW5kIHNsYW1zIGludG8gdGhlIGxhc2VyIGJ1bXBlci4gRml4IHRoZSBsb29wIGJvdW5kYXJ5LicsXG4gICAgZ3JpZENvbHM6IDYsXG4gICAgZ3JpZFJvd3M6IDMsXG4gICAgdGlsZXM6IG1ha2VHcmlkKDYsIDMsIFtcbiAgICAgIHsgeDogMCwgeTogMCwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDEsIHk6IDAsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiAyLCB5OiAwLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogMywgeTogMCwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDQsIHk6IDAsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiA1LCB5OiAwLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogMCwgeTogMiwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDEsIHk6IDIsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiAyLCB5OiAyLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogMywgeTogMiwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDQsIHk6IDIsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiA1LCB5OiAyLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogMywgeTogMSwga2luZDogJ3BhZCcgfSxcbiAgICAgIHsgeDogNCwgeTogMSwga2luZDogJ2hhemFyZCcgfSxcbiAgICAgIHsgeDogNSwgeTogMSwga2luZDogJ2hhemFyZCcgfSxcbiAgICBdKSxcbiAgICBzdGFydFBvczogeyB4OiAwLCB5OiAxLCBkaXI6ICdFJyB9LFxuICAgIHBhZFBvczogeyB4OiAzLCB5OiAxIH0sXG4gICAgbWF4SXRlcmF0aW9uczogMTAsXG4gICAgbG9vcEhpZ2hsaWdodE5vZGVJZHM6IFsnY29uZCcsICdpbmMnXSxcbiAgICB2aWV3Qm94OiB7IHdpZHRoOiA1MjAsIGhlaWdodDogMzkwIH0sXG4gICAgd2F0Y2hWYXJzOiBbJ3N0ZXBzJywgJ2xpbWl0J10sXG4gICAgbm9kZXM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdzdGFydCcsXG4gICAgICAgIHR5cGU6ICdzdGFydCcsXG4gICAgICAgIHg6IDIxMCxcbiAgICAgICAgeTogMzQsXG4gICAgICAgIGxhYmVsOiAnU1RBUlQnLFxuICAgICAgICBvcDogeyBraW5kOiAnc3RhcnQnIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2luaXQnLFxuICAgICAgICB0eXBlOiAncHJvY2VzcycsXG4gICAgICAgIHg6IDIxMCxcbiAgICAgICAgeTogOTYsXG4gICAgICAgIGxhYmVsOiAnc3RlcHMgPSAwLCBsaW1pdCA9IDMnLFxuICAgICAgICBvcDogeyBraW5kOiAnaW5pdCcsIHZhcnM6IHsgc3RlcHM6IDAsIGxpbWl0OiAzIH0gfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnY29uZCcsXG4gICAgICAgIHR5cGU6ICdkZWNpc2lvbicsXG4gICAgICAgIHg6IDIxMCxcbiAgICAgICAgeTogMTg0LFxuICAgICAgICBsYWJlbDogJ3N0ZXBzIHtwYXRjaH0gbGltaXQnLFxuICAgICAgICBvcDogeyBraW5kOiAnY29tcGFyZScsIGxlZnRWYXI6ICdzdGVwcycsIHJpZ2h0VmFyT3JOdW06ICdsaW1pdCcsIGRlZmF1bHRPcDogJzw9JyB9LFxuICAgICAgICBwYXRjaDoge1xuICAgICAgICAgIG9wdGlvbnM6IFtcbiAgICAgICAgICAgIHsgaWQ6ICdsdGUnLCBsYWJlbDogJzw9JywgdmFsdWU6ICc8PScgfSxcbiAgICAgICAgICAgIHsgaWQ6ICdsdCcsIGxhYmVsOiAnPCcsIHZhbHVlOiAnPCcgfSxcbiAgICAgICAgICAgIHsgaWQ6ICdlcScsIGxhYmVsOiAnPT0nLCB2YWx1ZTogJz09JyB9LFxuICAgICAgICAgIF0sXG4gICAgICAgICAgaW5pdGlhbEluZGV4OiAwLFxuICAgICAgICAgIGNvcnJlY3RWYWx1ZTogJzwnLFxuICAgICAgICAgIGhpbnQ6ICdTdGFydGluZyBhdCAwLCBzdGVwcyA8PSAzIHJ1bnMgNCB0aW1lcyAoMCwxLDIsMykgYW5kIGhpdHMgdGhlIGxhc2VyISBQYXRjaCB0byA8LicsXG4gICAgICAgIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ21vdmUnLFxuICAgICAgICB0eXBlOiAncHJvY2VzcycsXG4gICAgICAgIHg6IDIxMCxcbiAgICAgICAgeTogMjc2LFxuICAgICAgICBsYWJlbDogJ01PVkUgRk9SV0FSRCcsXG4gICAgICAgIHN1YmxhYmVsOiAnMSB0aWxlJyxcbiAgICAgICAgb3A6IHsga2luZDogJ21vdmUnLCBzdGVwczogMSB9LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdpbmMnLFxuICAgICAgICB0eXBlOiAncHJvY2VzcycsXG4gICAgICAgIHg6IDIxMCxcbiAgICAgICAgeTogMzQ0LFxuICAgICAgICBsYWJlbDogJ3N0ZXBzID0gc3RlcHMgKyAxJyxcbiAgICAgICAgb3A6IHsga2luZDogJ2luY3JlbWVudCcsIHZhck5hbWU6ICdzdGVwcycsIGRlZmF1bHREZWx0YTogMSB9LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdlbmQnLFxuICAgICAgICB0eXBlOiAnZW5kJyxcbiAgICAgICAgeDogNDI1LFxuICAgICAgICB5OiAxODQsXG4gICAgICAgIGxhYmVsOiAnREVMSVZFUicsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdlbmQnIH0sXG4gICAgICB9LFxuICAgIF0sXG4gICAgZWRnZXM6IFtcbiAgICAgIHsgZnJvbTogJ3N0YXJ0JywgdG86ICdpbml0JyB9LFxuICAgICAgeyBmcm9tOiAnaW5pdCcsIHRvOiAnY29uZCcgfSxcbiAgICAgIHsgZnJvbTogJ2NvbmQnLCB0bzogJ21vdmUnLCBicmFuY2g6ICd0cnVlJywgbGFiZWxQb3M6IFsyMjgsIDIzOF0gfSxcbiAgICAgIHsgZnJvbTogJ2NvbmQnLCB0bzogJ2VuZCcsIGJyYW5jaDogJ2ZhbHNlJywgbGFiZWxQb3M6IFszMzIsIDE3MF0gfSxcbiAgICAgIHsgZnJvbTogJ21vdmUnLCB0bzogJ2luYycgfSxcbiAgICAgIHtcbiAgICAgICAgZnJvbTogJ2luYycsXG4gICAgICAgIHRvOiAnY29uZCcsXG4gICAgICAgIGlzTG9vcEJhY2s6IHRydWUsXG4gICAgICAgIHBvaW50czogW1xuICAgICAgICAgIFsxMTIsIDM0NF0sXG4gICAgICAgICAgWzU0LCAzNDRdLFxuICAgICAgICAgIFs1NCwgMTg0XSxcbiAgICAgICAgICBbMTEyLCAxODRdLFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICBdLFxuICB9LFxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gTEVWRUwgNDogQ29uZGl0aW9uYWwgaWYvZWxzZSBpbnNpZGUgYSB3aGlsZSBsb29wIChDb3JuZXIgUm91dGVyKVxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIHtcbiAgICBpZDogNCxcbiAgICBjb2RlOiAnTDQnLFxuICAgIHRpdGxlOiAnQ29ybmVyIFJvdXRlcicsXG4gICAgY29uY2VwdDogJ0lmIC8gRWxzZSBCcmFuY2ggSW5zaWRlIGEgTG9vcCcsXG4gICAgYnJpZWZpbmc6ICdUaGUgd2FyZWhvdXNlIGJlbmRzIHNvdXRoIGF0IHN0ZXAgMiEgSW5zcGVjdCB0aGUgSUYgYnJhbmNoIGluc2lkZSB0aGUgbG9vcCBhbmQgZml4IHRoZSB0dXJuLicsXG4gICAgZ3JpZENvbHM6IDUsXG4gICAgZ3JpZFJvd3M6IDQsXG4gICAgdGlsZXM6IG1ha2VHcmlkKDUsIDQsIFtcbiAgICAgIHsgeDogMCwgeTogMCwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDEsIHk6IDAsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiAyLCB5OiAwLCBraW5kOiAnaGF6YXJkJyB9LFxuICAgICAgeyB4OiAzLCB5OiAwLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogNCwgeTogMCwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDMsIHk6IDEsIGtpbmQ6ICdoYXphcmQnIH0sXG4gICAgICB7IHg6IDQsIHk6IDEsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiAwLCB5OiAyLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogMSwgeTogMiwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDMsIHk6IDIsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiA0LCB5OiAyLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogMCwgeTogMywga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDEsIHk6IDMsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiAyLCB5OiAzLCBraW5kOiAncGFkJyB9LFxuICAgICAgeyB4OiAzLCB5OiAzLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogNCwgeTogMywga2luZDogJ3ZvaWQnIH0sXG4gICAgXSksXG4gICAgc3RhcnRQb3M6IHsgeDogMCwgeTogMSwgZGlyOiAnRScgfSxcbiAgICBwYWRQb3M6IHsgeDogMiwgeTogMyB9LFxuICAgIG1heEl0ZXJhdGlvbnM6IDEwLFxuICAgIGxvb3BIaWdobGlnaHROb2RlSWRzOiBbJ2NvbmQnLCAnaW5jJ10sXG4gICAgdmlld0JveDogeyB3aWR0aDogNTgwLCBoZWlnaHQ6IDQ4NiB9LFxuICAgIHdhdGNoVmFyczogWydzdGVwJywgJ3RvdGFsJ10sXG4gICAgbm9kZXM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdzdGFydCcsXG4gICAgICAgIHR5cGU6ICdzdGFydCcsXG4gICAgICAgIHg6IDI2OCxcbiAgICAgICAgeTogMjYsXG4gICAgICAgIGxhYmVsOiAnU1RBUlQnLFxuICAgICAgICBvcDogeyBraW5kOiAnc3RhcnQnIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2luaXQnLFxuICAgICAgICB0eXBlOiAncHJvY2VzcycsXG4gICAgICAgIHg6IDI2OCxcbiAgICAgICAgeTogODAsXG4gICAgICAgIGxhYmVsOiAnc3RlcCA9IDAsIHRvdGFsID0gNCcsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdpbml0JywgdmFyczogeyBzdGVwOiAwLCB0b3RhbDogNCB9IH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2NvbmQnLFxuICAgICAgICB0eXBlOiAnZGVjaXNpb24nLFxuICAgICAgICB4OiAyNjgsXG4gICAgICAgIHk6IDE1MixcbiAgICAgICAgbGFiZWw6ICdzdGVwIDwgdG90YWwnLFxuICAgICAgICBvcDogeyBraW5kOiAnY29tcGFyZScsIGxlZnRWYXI6ICdzdGVwJywgcmlnaHRWYXJPck51bTogJ3RvdGFsJywgZGVmYXVsdE9wOiAnPCcgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnaWZfdHVybicsXG4gICAgICAgIHR5cGU6ICdkZWNpc2lvbicsXG4gICAgICAgIHg6IDI2OCxcbiAgICAgICAgeTogMjQ0LFxuICAgICAgICBsYWJlbDogJ3N0ZXAgPT0gMicsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdjb21wYXJlJywgbGVmdFZhcjogJ3N0ZXAnLCByaWdodFZhck9yTnVtOiAyLCBkZWZhdWx0T3A6ICc9PScgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnYnJhbmNoX3RydWUnLFxuICAgICAgICB0eXBlOiAncHJvY2VzcycsXG4gICAgICAgIHg6IDE2MixcbiAgICAgICAgeTogMzI2LFxuICAgICAgICBsYWJlbDogJ3twYXRjaH0nLFxuICAgICAgICBvcDogeyBraW5kOiAndHVybicsIGRlZmF1bHRBY3Rpb246ICd0dXJuTGVmdCcgfSxcbiAgICAgICAgcGF0Y2g6IHtcbiAgICAgICAgICBvcHRpb25zOiBbXG4gICAgICAgICAgICB7IGlkOiAnbGVmdCcsIGxhYmVsOiAnVFVSTiBMRUZUJywgdmFsdWU6ICd0dXJuTGVmdCcgfSxcbiAgICAgICAgICAgIHsgaWQ6ICdyaWdodCcsIGxhYmVsOiAnVFVSTiBSSUdIVCcsIHZhbHVlOiAndHVyblJpZ2h0JyB9LFxuICAgICAgICAgICAgeyBpZDogJ3N0cmFpZ2h0JywgbGFiZWw6ICdLRUVQIFNUUkFJR0hUJywgdmFsdWU6ICdzdHJhaWdodCcgfSxcbiAgICAgICAgICBdLFxuICAgICAgICAgIGluaXRpYWxJbmRleDogMCxcbiAgICAgICAgICBjb3JyZWN0VmFsdWU6ICd0dXJuUmlnaHQnLFxuICAgICAgICAgIGhpbnQ6ICdGYWNpbmcgRWFzdCBhdCAoMiwxKSwgVFVSTiBMRUZUIGFpbXMgTm9ydGggaW50byB0aGUgaGF6YXJkLiBQYXRjaCB0byBUVVJOIFJJR0hUIChTb3V0aCkhJyxcbiAgICAgICAgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnYnJhbmNoX2ZhbHNlJyxcbiAgICAgICAgdHlwZTogJ3Byb2Nlc3MnLFxuICAgICAgICB4OiAzODYsXG4gICAgICAgIHk6IDMyNixcbiAgICAgICAgbGFiZWw6ICdLRUVQIFNUUkFJR0hUJyxcbiAgICAgICAgb3A6IHsga2luZDogJ25vb3AnIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ21vdmUnLFxuICAgICAgICB0eXBlOiAncHJvY2VzcycsXG4gICAgICAgIHg6IDI2OCxcbiAgICAgICAgeTogMzk0LFxuICAgICAgICBsYWJlbDogJ01PVkUgRk9SV0FSRCcsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdtb3ZlJywgc3RlcHM6IDEgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnaW5jJyxcbiAgICAgICAgdHlwZTogJ3Byb2Nlc3MnLFxuICAgICAgICB4OiAyNjgsXG4gICAgICAgIHk6IDQ1NCxcbiAgICAgICAgbGFiZWw6ICdzdGVwID0gc3RlcCArIDEnLFxuICAgICAgICBvcDogeyBraW5kOiAnaW5jcmVtZW50JywgdmFyTmFtZTogJ3N0ZXAnLCBkZWZhdWx0RGVsdGE6IDEgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnZW5kJyxcbiAgICAgICAgdHlwZTogJ2VuZCcsXG4gICAgICAgIHg6IDUwNSxcbiAgICAgICAgeTogMTUyLFxuICAgICAgICBsYWJlbDogJ0RFTElWRVInLFxuICAgICAgICBvcDogeyBraW5kOiAnZW5kJyB9LFxuICAgICAgfSxcbiAgICBdLFxuICAgIGVkZ2VzOiBbXG4gICAgICB7IGZyb206ICdzdGFydCcsIHRvOiAnaW5pdCcgfSxcbiAgICAgIHsgZnJvbTogJ2luaXQnLCB0bzogJ2NvbmQnIH0sXG4gICAgICB7IGZyb206ICdjb25kJywgdG86ICdpZl90dXJuJywgYnJhbmNoOiAndHJ1ZScsIGxhYmVsUG9zOiBbMjk4LCAxOThdIH0sXG4gICAgICB7IGZyb206ICdjb25kJywgdG86ICdlbmQnLCBicmFuY2g6ICdmYWxzZScsIGxhYmVsUG9zOiBbMzk2LCAxMzZdIH0sXG4gICAgICB7XG4gICAgICAgIGZyb206ICdpZl90dXJuJyxcbiAgICAgICAgdG86ICdicmFuY2hfdHJ1ZScsXG4gICAgICAgIGJyYW5jaDogJ3RydWUnLFxuICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICBbMTc2LCAyNDRdLFxuICAgICAgICAgIFsxMzQsIDI0NF0sXG4gICAgICAgICAgWzEzNCwgMzAwXSxcbiAgICAgICAgXSxcbiAgICAgICAgbGFiZWxQb3M6IFsxMzQsIDIyOF0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBmcm9tOiAnaWZfdHVybicsXG4gICAgICAgIHRvOiAnYnJhbmNoX2ZhbHNlJyxcbiAgICAgICAgYnJhbmNoOiAnZmFsc2UnLFxuICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICBbMzYwLCAyNDRdLFxuICAgICAgICAgIFs0MDIsIDI0NF0sXG4gICAgICAgICAgWzQwMiwgMzAwXSxcbiAgICAgICAgXSxcbiAgICAgICAgbGFiZWxQb3M6IFs0MDIsIDIyOF0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBmcm9tOiAnYnJhbmNoX3RydWUnLFxuICAgICAgICB0bzogJ21vdmUnLFxuICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICBbMTYyLCAzNTBdLFxuICAgICAgICAgIFsxNjIsIDM5NF0sXG4gICAgICAgICAgWzE3MiwgMzk0XSxcbiAgICAgICAgXSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGZyb206ICdicmFuY2hfZmFsc2UnLFxuICAgICAgICB0bzogJ21vdmUnLFxuICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICBbMzg2LCAzNTBdLFxuICAgICAgICAgIFszODYsIDM5NF0sXG4gICAgICAgICAgWzM2NCwgMzk0XSxcbiAgICAgICAgXSxcbiAgICAgIH0sXG4gICAgICB7IGZyb206ICdtb3ZlJywgdG86ICdpbmMnIH0sXG4gICAgICB7XG4gICAgICAgIGZyb206ICdpbmMnLFxuICAgICAgICB0bzogJ2NvbmQnLFxuICAgICAgICBpc0xvb3BCYWNrOiB0cnVlLFxuICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICBbMTcyLCA0NTRdLFxuICAgICAgICAgIFszNCwgNDU0XSxcbiAgICAgICAgICBbMzQsIDE1Ml0sXG4gICAgICAgICAgWzE3MiwgMTUyXSxcbiAgICAgICAgXSxcbiAgICAgIH0sXG4gICAgXSxcbiAgfSxcblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIC8vIExFVkVMIDU6IERvdWJsZSBQYXRjaCBcdTIwMTQgT2ZmLWJ5LU9uZSArIENvbmRpdGlvbmFsIFBpY2t1cCBJbmRleFxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIHtcbiAgICBpZDogNSxcbiAgICBjb2RlOiAnTDUnLFxuICAgIHRpdGxlOiAnRXhwcmVzcyBBdWRpdCcsXG4gICAgY29uY2VwdDogJ1R3by1CdWcgVHJhY2U6IEJvdW5kYXJ5ICsgSUYgQ29uZGl0aW9uJyxcbiAgICBicmllZmluZzogJ1BpY2sgdXAgdGhlIHBhcmNlbCBhdCB0aWxlIDIgYW5kIGRlbGl2ZXIgaXQgdG8gdGlsZSA0IHdpdGhvdXQgaGl0dGluZyB0aGUgbGFzZXIhIFR3byBidWdzIGhpZGUgaW4gdGhpcyBmbG93Y2hhcnQuJyxcbiAgICBncmlkQ29sczogNixcbiAgICBncmlkUm93czogMyxcbiAgICB0aWxlczogbWFrZUdyaWQoNiwgMywgW1xuICAgICAgeyB4OiAwLCB5OiAwLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogMSwgeTogMCwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDIsIHk6IDAsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiAzLCB5OiAwLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogNCwgeTogMCwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDUsIHk6IDAsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiAwLCB5OiAyLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogMSwgeTogMiwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDIsIHk6IDIsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiAzLCB5OiAyLCBraW5kOiAndm9pZCcgfSxcbiAgICAgIHsgeDogNCwgeTogMiwga2luZDogJ3ZvaWQnIH0sXG4gICAgICB7IHg6IDUsIHk6IDIsIGtpbmQ6ICd2b2lkJyB9LFxuICAgICAgeyB4OiA0LCB5OiAxLCBraW5kOiAncGFkJyB9LFxuICAgICAgeyB4OiA1LCB5OiAxLCBraW5kOiAnaGF6YXJkJyB9LFxuICAgIF0pLFxuICAgIHN0YXJ0UG9zOiB7IHg6IDAsIHk6IDEsIGRpcjogJ0UnIH0sXG4gICAgcGFkUG9zOiB7IHg6IDQsIHk6IDEgfSxcbiAgICBjcmF0ZXM6IFt7IHg6IDIsIHk6IDEgfV0sXG4gICAgcmVxdWlyZWRDYXJnbzogMSxcbiAgICBtYXhJdGVyYXRpb25zOiAxMCxcbiAgICBsb29wSGlnaGxpZ2h0Tm9kZUlkczogWydjb25kJywgJ2luYyddLFxuICAgIHZpZXdCb3g6IHsgd2lkdGg6IDU4MCwgaGVpZ2h0OiA0ODYgfSxcbiAgICB3YXRjaFZhcnM6IFsncG9zJywgJ2dvYWwnLCAnY2FyZ28nXSxcbiAgICBub2RlczogW1xuICAgICAge1xuICAgICAgICBpZDogJ3N0YXJ0JyxcbiAgICAgICAgdHlwZTogJ3N0YXJ0JyxcbiAgICAgICAgeDogMjY4LFxuICAgICAgICB5OiAyNixcbiAgICAgICAgbGFiZWw6ICdTVEFSVCcsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdzdGFydCcgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnaW5pdCcsXG4gICAgICAgIHR5cGU6ICdwcm9jZXNzJyxcbiAgICAgICAgeDogMjY4LFxuICAgICAgICB5OiA4MCxcbiAgICAgICAgbGFiZWw6ICdwb3MgPSAwLCBnb2FsID0gNCwgY2FyZ28gPSAwJyxcbiAgICAgICAgb3A6IHsga2luZDogJ2luaXQnLCB2YXJzOiB7IHBvczogMCwgZ29hbDogNCwgY2FyZ286IDAgfSB9LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjb25kJyxcbiAgICAgICAgdHlwZTogJ2RlY2lzaW9uJyxcbiAgICAgICAgeDogMjY4LFxuICAgICAgICB5OiAxNTIsXG4gICAgICAgIGxhYmVsOiAncG9zIHtwYXRjaH0gZ29hbCcsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdjb21wYXJlJywgbGVmdFZhcjogJ3BvcycsIHJpZ2h0VmFyT3JOdW06ICdnb2FsJywgZGVmYXVsdE9wOiAnPD0nIH0sXG4gICAgICAgIHBhdGNoOiB7XG4gICAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgICAgeyBpZDogJ2x0ZScsIGxhYmVsOiAnPD0nLCB2YWx1ZTogJzw9JyB9LFxuICAgICAgICAgICAgeyBpZDogJ2x0JywgbGFiZWw6ICc8JywgdmFsdWU6ICc8JyB9LFxuICAgICAgICAgICAgeyBpZDogJ2d0JywgbGFiZWw6ICc+JywgdmFsdWU6ICc+JyB9LFxuICAgICAgICAgIF0sXG4gICAgICAgICAgaW5pdGlhbEluZGV4OiAwLFxuICAgICAgICAgIGNvcnJlY3RWYWx1ZTogJzwnLFxuICAgICAgICAgIGhpbnQ6ICdwb3Mgc3RhcnRzIGF0IDAsIHNvIHBvcyA8PSA0IG1vdmVzIDUgdGlsZXMgaW50byB0aGUgaGF6YXJkISBQYXRjaCB0byA8LicsXG4gICAgICAgIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2lmX2NyYXRlJyxcbiAgICAgICAgdHlwZTogJ2RlY2lzaW9uJyxcbiAgICAgICAgeDogMjY4LFxuICAgICAgICB5OiAyNDQsXG4gICAgICAgIGxhYmVsOiAncG9zID09IHtwYXRjaH0nLFxuICAgICAgICBvcDogeyBraW5kOiAnY29tcGFyZScsIGxlZnRWYXI6ICdwb3MnLCByaWdodFZhck9yTnVtOiAzLCBkZWZhdWx0T3A6ICc9PScgfSxcbiAgICAgICAgcGF0Y2g6IHtcbiAgICAgICAgICBvcHRpb25zOiBbXG4gICAgICAgICAgICB7IGlkOiAndjMnLCBsYWJlbDogJzMnLCB2YWx1ZTogJzMnIH0sXG4gICAgICAgICAgICB7IGlkOiAndjInLCBsYWJlbDogJzInLCB2YWx1ZTogJzInIH0sXG4gICAgICAgICAgICB7IGlkOiAndjEnLCBsYWJlbDogJzEnLCB2YWx1ZTogJzEnIH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgICBpbml0aWFsSW5kZXg6IDAsXG4gICAgICAgICAgY29ycmVjdFZhbHVlOiAnMicsXG4gICAgICAgICAgaGludDogJ0NoZWNrIHRoZSBncmlkIGNvb3JkaW5hdGVzOiB0aGUgcGFyY2VsIGNyYXRlIHNpdHMgYXQgdGlsZSB4ID0gMiEnLFxuICAgICAgICB9LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdwaWNrdXAnLFxuICAgICAgICB0eXBlOiAncHJvY2VzcycsXG4gICAgICAgIHg6IDE2MixcbiAgICAgICAgeTogMzI2LFxuICAgICAgICBsYWJlbDogJ1BJQ0sgVVAgQ1JBVEUnLFxuICAgICAgICBzdWJsYWJlbDogJ2NhcmdvID0gMScsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdwaWNrdXBDcmF0ZScsIHZhck5hbWU6ICdjYXJnbycgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnc2tpcCcsXG4gICAgICAgIHR5cGU6ICdwcm9jZXNzJyxcbiAgICAgICAgeDogMzg2LFxuICAgICAgICB5OiAzMjYsXG4gICAgICAgIGxhYmVsOiAnU0tJUCcsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdub29wJyB9LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdtb3ZlJyxcbiAgICAgICAgdHlwZTogJ3Byb2Nlc3MnLFxuICAgICAgICB4OiAyNjgsXG4gICAgICAgIHk6IDM5NCxcbiAgICAgICAgbGFiZWw6ICdNT1ZFIEZPUldBUkQnLFxuICAgICAgICBvcDogeyBraW5kOiAnbW92ZScsIHN0ZXBzOiAxIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2luYycsXG4gICAgICAgIHR5cGU6ICdwcm9jZXNzJyxcbiAgICAgICAgeDogMjY4LFxuICAgICAgICB5OiA0NTQsXG4gICAgICAgIGxhYmVsOiAncG9zID0gcG9zICsgMScsXG4gICAgICAgIG9wOiB7IGtpbmQ6ICdpbmNyZW1lbnQnLCB2YXJOYW1lOiAncG9zJywgZGVmYXVsdERlbHRhOiAxIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2VuZCcsXG4gICAgICAgIHR5cGU6ICdlbmQnLFxuICAgICAgICB4OiA1MDUsXG4gICAgICAgIHk6IDE1MixcbiAgICAgICAgbGFiZWw6ICdERUxJVkVSJyxcbiAgICAgICAgb3A6IHsga2luZDogJ2VuZCcgfSxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBlZGdlczogW1xuICAgICAgeyBmcm9tOiAnc3RhcnQnLCB0bzogJ2luaXQnIH0sXG4gICAgICB7IGZyb206ICdpbml0JywgdG86ICdjb25kJyB9LFxuICAgICAgeyBmcm9tOiAnY29uZCcsIHRvOiAnaWZfY3JhdGUnLCBicmFuY2g6ICd0cnVlJywgbGFiZWxQb3M6IFsyOTgsIDE5OF0gfSxcbiAgICAgIHsgZnJvbTogJ2NvbmQnLCB0bzogJ2VuZCcsIGJyYW5jaDogJ2ZhbHNlJywgbGFiZWxQb3M6IFszOTYsIDEzNl0gfSxcbiAgICAgIHtcbiAgICAgICAgZnJvbTogJ2lmX2NyYXRlJyxcbiAgICAgICAgdG86ICdwaWNrdXAnLFxuICAgICAgICBicmFuY2g6ICd0cnVlJyxcbiAgICAgICAgcG9pbnRzOiBbXG4gICAgICAgICAgWzE3NiwgMjQ0XSxcbiAgICAgICAgICBbMTM0LCAyNDRdLFxuICAgICAgICAgIFsxMzQsIDMwMF0sXG4gICAgICAgIF0sXG4gICAgICAgIGxhYmVsUG9zOiBbMTM0LCAyMjhdLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgZnJvbTogJ2lmX2NyYXRlJyxcbiAgICAgICAgdG86ICdza2lwJyxcbiAgICAgICAgYnJhbmNoOiAnZmFsc2UnLFxuICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICBbMzYwLCAyNDRdLFxuICAgICAgICAgIFs0MDIsIDI0NF0sXG4gICAgICAgICAgWzQwMiwgMzAwXSxcbiAgICAgICAgXSxcbiAgICAgICAgbGFiZWxQb3M6IFs0MDIsIDIyOF0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBmcm9tOiAncGlja3VwJyxcbiAgICAgICAgdG86ICdtb3ZlJyxcbiAgICAgICAgcG9pbnRzOiBbXG4gICAgICAgICAgWzE2MiwgMzUwXSxcbiAgICAgICAgICBbMTYyLCAzOTRdLFxuICAgICAgICAgIFsxNzIsIDM5NF0sXG4gICAgICAgIF0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBmcm9tOiAnc2tpcCcsXG4gICAgICAgIHRvOiAnbW92ZScsXG4gICAgICAgIHBvaW50czogW1xuICAgICAgICAgIFszODYsIDM1MF0sXG4gICAgICAgICAgWzM4NiwgMzk0XSxcbiAgICAgICAgICBbMzY0LCAzOTRdLFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHsgZnJvbTogJ21vdmUnLCB0bzogJ2luYycgfSxcbiAgICAgIHtcbiAgICAgICAgZnJvbTogJ2luYycsXG4gICAgICAgIHRvOiAnY29uZCcsXG4gICAgICAgIGlzTG9vcEJhY2s6IHRydWUsXG4gICAgICAgIHBvaW50czogW1xuICAgICAgICAgIFsxNzIsIDQ1NF0sXG4gICAgICAgICAgWzM0LCA0NTRdLFxuICAgICAgICAgIFszNCwgMTUyXSxcbiAgICAgICAgICBbMTcyLCAxNTJdLFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICBdLFxuICB9LFxuXTtcbiIsICJpbXBvcnQgdHlwZSB7IEJvdFZpc3VhbFN0YXRlLCBEaXJlY3Rpb24sIEZsb3dOb2RlLCBMZXZlbERlZiwgUnVuU3RhdHVzLCBTdGVwRXZlbnQgfSBmcm9tICcuLi90eXBlcyc7XG5cbmNvbnN0IERJUl9ERUxUQTogUmVjb3JkPERpcmVjdGlvbiwgeyBkeDogbnVtYmVyOyBkeTogbnVtYmVyIH0+ID0ge1xuICBFOiB7IGR4OiAxLCBkeTogMCB9LFxuICBTOiB7IGR4OiAwLCBkeTogMSB9LFxuICBXOiB7IGR4OiAtMSwgZHk6IDAgfSxcbiAgTjogeyBkeDogMCwgZHk6IC0xIH0sXG59O1xuXG5jb25zdCBESVJfT1JERVI6IERpcmVjdGlvbltdID0gWydFJywgJ1MnLCAnVycsICdOJ107XG5cbmV4cG9ydCBjbGFzcyBGbG93Y2hhcnRJbnRlcnByZXRlciB7XG4gIHB1YmxpYyBsZXZlbDogTGV2ZWxEZWY7XG4gIHB1YmxpYyBwYXRjaGVzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge307XG4gIHB1YmxpYyB2YXJzOiBSZWNvcmQ8c3RyaW5nLCBudW1iZXI+ID0ge307XG4gIHB1YmxpYyBjdXJyZW50Tm9kZUlkOiBzdHJpbmcgPSAnc3RhcnQnO1xuICBwdWJsaWMgcHJldmlvdXNOb2RlSWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBwdWJsaWMgaXRlcmF0aW9uOiBudW1iZXIgPSAwO1xuICBwdWJsaWMgc3RlcENvdW50OiBudW1iZXIgPSAwO1xuICBwdWJsaWMgc3RhdHVzOiBSdW5TdGF0dXMgPSAncmVhZHknO1xuICBwdWJsaWMgZnJvemVuTm9kZUlkczogc3RyaW5nW10gPSBbXTtcbiAgcHVibGljIGJvdDogQm90VmlzdWFsU3RhdGU7XG4gIHB1YmxpYyBsYXN0QWxlcnQ6IHsgdGl0bGU6IHN0cmluZzsgbWVzc2FnZTogc3RyaW5nIH0gfCBudWxsID0gbnVsbDtcblxuICBjb25zdHJ1Y3RvcihsZXZlbDogTGV2ZWxEZWYpIHtcbiAgICB0aGlzLmxldmVsID0gbGV2ZWw7XG4gICAgdGhpcy5ib3QgPSB0aGlzLmNyZWF0ZUluaXRpYWxCb3QobGV2ZWwpO1xuICAgIHRoaXMuaW5pdERlZmF1bHRQYXRjaGVzKCk7XG4gICAgdGhpcy5yZXNldFJ1bigpO1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVJbml0aWFsQm90KGxldmVsOiBMZXZlbERlZik6IEJvdFZpc3VhbFN0YXRlIHtcbiAgICByZXR1cm4ge1xuICAgICAgeDogbGV2ZWwuc3RhcnRQb3MueCxcbiAgICAgIHk6IGxldmVsLnN0YXJ0UG9zLnksXG4gICAgICBkaXI6IGxldmVsLnN0YXJ0UG9zLmRpcixcbiAgICAgIGNhcmdvOiAwLFxuICAgICAgY3JhdGVzQ29sbGVjdGVkOiBbXSxcbiAgICB9O1xuICB9XG5cbiAgcHVibGljIGxvYWRMZXZlbChsZXZlbDogTGV2ZWxEZWYpOiB2b2lkIHtcbiAgICB0aGlzLmxldmVsID0gbGV2ZWw7XG4gICAgdGhpcy5pbml0RGVmYXVsdFBhdGNoZXMoKTtcbiAgICB0aGlzLnJlc2V0UnVuKCk7XG4gIH1cblxuICBwcml2YXRlIGluaXREZWZhdWx0UGF0Y2hlcygpOiB2b2lkIHtcbiAgICB0aGlzLnBhdGNoZXMgPSB7fTtcbiAgICBmb3IgKGNvbnN0IG5vZGUgb2YgdGhpcy5sZXZlbC5ub2Rlcykge1xuICAgICAgaWYgKG5vZGUucGF0Y2gpIHtcbiAgICAgICAgY29uc3Qgb3B0ID0gbm9kZS5wYXRjaC5vcHRpb25zW25vZGUucGF0Y2guaW5pdGlhbEluZGV4XSA/PyBub2RlLnBhdGNoLm9wdGlvbnNbMF07XG4gICAgICAgIHRoaXMucGF0Y2hlc1tub2RlLmlkXSA9IG9wdC52YWx1ZTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwdWJsaWMgcmVzZXRSdW4oKTogdm9pZCB7XG4gICAgdGhpcy52YXJzID0ge307XG4gICAgZm9yIChjb25zdCBrIG9mIHRoaXMubGV2ZWwud2F0Y2hWYXJzKSB7XG4gICAgICB0aGlzLnZhcnNba10gPSAwO1xuICAgIH1cbiAgICB0aGlzLmN1cnJlbnROb2RlSWQgPSAnc3RhcnQnO1xuICAgIHRoaXMucHJldmlvdXNOb2RlSWQgPSBudWxsO1xuICAgIHRoaXMuaXRlcmF0aW9uID0gMDtcbiAgICB0aGlzLnN0ZXBDb3VudCA9IDA7XG4gICAgdGhpcy5zdGF0dXMgPSAncmVhZHknO1xuICAgIHRoaXMuZnJvemVuTm9kZUlkcyA9IFtdO1xuICAgIHRoaXMubGFzdEFsZXJ0ID0gbnVsbDtcbiAgICB0aGlzLmJvdCA9IHRoaXMuY3JlYXRlSW5pdGlhbEJvdCh0aGlzLmxldmVsKTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRQYXRjaFZhbHVlKG5vZGVJZDogc3RyaW5nKTogc3RyaW5nIHwgdW5kZWZpbmVkIHtcbiAgICByZXR1cm4gdGhpcy5wYXRjaGVzW25vZGVJZF07XG4gIH1cblxuICBwdWJsaWMgZ2V0UGF0Y2hMYWJlbChub2RlOiBGbG93Tm9kZSk6IHN0cmluZyB7XG4gICAgaWYgKCFub2RlLnBhdGNoKSByZXR1cm4gJyc7XG4gICAgY29uc3QgYWN0aXZlVmFsID0gdGhpcy5wYXRjaGVzW25vZGUuaWRdO1xuICAgIGNvbnN0IG9wdCA9IG5vZGUucGF0Y2gub3B0aW9ucy5maW5kKChvKSA9PiBvLnZhbHVlID09PSBhY3RpdmVWYWwpID8/IG5vZGUucGF0Y2gub3B0aW9uc1swXTtcbiAgICByZXR1cm4gb3B0LmxhYmVsO1xuICB9XG5cbiAgcHVibGljIGN5Y2xlUGF0Y2gobm9kZUlkOiBzdHJpbmcsIGV4cGxpY2l0VmFsdWU/OiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICBjb25zdCBub2RlID0gdGhpcy5sZXZlbC5ub2Rlcy5maW5kKChuKSA9PiBuLmlkID09PSBub2RlSWQpO1xuICAgIGlmICghbm9kZSB8fCAhbm9kZS5wYXRjaCkgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IG9wdHMgPSBub2RlLnBhdGNoLm9wdGlvbnM7XG4gICAgaWYgKGV4cGxpY2l0VmFsdWUgIT09IHVuZGVmaW5lZCkge1xuICAgICAgY29uc3QgbWF0Y2ggPSBvcHRzLmZpbmQoKG8pID0+IG8udmFsdWUgPT09IGV4cGxpY2l0VmFsdWUpO1xuICAgICAgaWYgKCFtYXRjaCkgcmV0dXJuIGZhbHNlO1xuICAgICAgdGhpcy5wYXRjaGVzW25vZGVJZF0gPSBtYXRjaC52YWx1ZTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgY3VySWR4ID0gb3B0cy5maW5kSW5kZXgoKG8pID0+IG8udmFsdWUgPT09IHRoaXMucGF0Y2hlc1tub2RlSWRdKTtcbiAgICAgIGNvbnN0IG5leHRJZHggPSAoY3VySWR4ICsgMSkgJSBvcHRzLmxlbmd0aDtcbiAgICAgIHRoaXMucGF0Y2hlc1tub2RlSWRdID0gb3B0c1tuZXh0SWR4XS52YWx1ZTtcbiAgICB9XG4gICAgLy8gUmVzZXQgcnVuIHN0YXRlIHNvIHRoZSBwbGF5ZXIgY2FuIGltbWVkaWF0ZWx5IHRyYWNlIHRoZSBuZXdseSBwYXRjaGVkIGZsb3djaGFydFxuICAgIHRoaXMucmVzZXRSdW4oKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHB1YmxpYyBpc1Rlcm1pbmFsKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiAoXG4gICAgICB0aGlzLnN0YXR1cyA9PT0gJ3ZpY3RvcnknIHx8XG4gICAgICB0aGlzLnN0YXR1cyA9PT0gJ2NyYXNoZWQnIHx8XG4gICAgICB0aGlzLnN0YXR1cyA9PT0gJ2luZmluaXRlX2xvb3AnIHx8XG4gICAgICB0aGlzLnN0YXR1cyA9PT0gJ3Nob3J0X3N0b3AnIHx8XG4gICAgICB0aGlzLnN0YXR1cyA9PT0gJ21pc3NpbmdfY2FyZ28nXG4gICAgKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0Tm9kZShpZDogc3RyaW5nKTogRmxvd05vZGUgfCB1bmRlZmluZWQge1xuICAgIHJldHVybiB0aGlzLmxldmVsLm5vZGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IGlkKTtcbiAgfVxuXG4gIHByaXZhdGUgZXZhbENvbXBhcmUobGVmdDogbnVtYmVyLCBvcDogc3RyaW5nLCByaWdodDogbnVtYmVyKTogYm9vbGVhbiB7XG4gICAgc3dpdGNoIChvcCkge1xuICAgICAgY2FzZSAnPCc6XG4gICAgICAgIHJldHVybiBsZWZ0IDwgcmlnaHQ7XG4gICAgICBjYXNlICc8PSc6XG4gICAgICAgIHJldHVybiBsZWZ0IDw9IHJpZ2h0O1xuICAgICAgY2FzZSAnPic6XG4gICAgICAgIHJldHVybiBsZWZ0ID4gcmlnaHQ7XG4gICAgICBjYXNlICc+PSc6XG4gICAgICAgIHJldHVybiBsZWZ0ID49IHJpZ2h0O1xuICAgICAgY2FzZSAnPT0nOlxuICAgICAgICByZXR1cm4gbGVmdCA9PT0gcmlnaHQ7XG4gICAgICBjYXNlICchPSc6XG4gICAgICAgIHJldHVybiBsZWZ0ICE9PSByaWdodDtcbiAgICAgIGRlZmF1bHQ6XG4gICAgICAgIHJldHVybiBsZWZ0IDwgcmlnaHQ7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHN0ZXAoKTogU3RlcEV2ZW50IHtcbiAgICBjb25zdCBub2RlID0gdGhpcy5nZXROb2RlKHRoaXMuY3VycmVudE5vZGVJZCk7XG4gICAgaWYgKCFub2RlIHx8IHRoaXMuaXNUZXJtaW5hbCgpKSB7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBub2RlSWQ6IHRoaXMuY3VycmVudE5vZGVJZCxcbiAgICAgICAgcHJldmlvdXNOb2RlSWQ6IHRoaXMucHJldmlvdXNOb2RlSWQsXG4gICAgICAgIHZhcnM6IHsgLi4udGhpcy52YXJzIH0sXG4gICAgICAgIGNoYW5nZWRWYXJzOiBbXSxcbiAgICAgICAgaXRlcmF0aW9uOiB0aGlzLml0ZXJhdGlvbixcbiAgICAgICAgc3RlcENvdW50OiB0aGlzLnN0ZXBDb3VudCxcbiAgICAgICAgc3RhdHVzOiB0aGlzLnN0YXR1cyxcbiAgICAgICAgYm90QWN0aW9uOiAnbm9uZScsXG4gICAgICAgIGJvdDogeyAuLi50aGlzLmJvdCwgY3JhdGVzQ29sbGVjdGVkOiBbLi4udGhpcy5ib3QuY3JhdGVzQ29sbGVjdGVkXSB9LFxuICAgICAgICBhbGVydFRpdGxlOiB0aGlzLmxhc3RBbGVydD8udGl0bGUsXG4gICAgICAgIGFsZXJ0TWVzc2FnZTogdGhpcy5sYXN0QWxlcnQ/Lm1lc3NhZ2UsXG4gICAgICAgIGZyb3plbk5vZGVJZHM6IHRoaXMuZnJvemVuTm9kZUlkcy5sZW5ndGggPiAwID8gWy4uLnRoaXMuZnJvemVuTm9kZUlkc10gOiB1bmRlZmluZWQsXG4gICAgICB9O1xuICAgIH1cblxuICAgIGNvbnN0IHByZXZOb2RlSWQgPSB0aGlzLmN1cnJlbnROb2RlSWQ7XG4gICAgY29uc3QgY2hhbmdlZFZhcnM6IHN0cmluZ1tdID0gW107XG4gICAgbGV0IGJyYW5jaFRha2VuOiAndHJ1ZScgfCAnZmFsc2UnIHwgdW5kZWZpbmVkO1xuICAgIGxldCBib3RBY3Rpb246IFN0ZXBFdmVudFsnYm90QWN0aW9uJ10gPSAnbm9uZSc7XG4gICAgbGV0IGFsZXJ0VGl0bGU6IHN0cmluZyB8IHVuZGVmaW5lZDtcbiAgICBsZXQgYWxlcnRNZXNzYWdlOiBzdHJpbmcgfCB1bmRlZmluZWQ7XG5cbiAgICB0aGlzLnN0ZXBDb3VudCArPSAxO1xuXG4gICAgc3dpdGNoIChub2RlLm9wLmtpbmQpIHtcbiAgICAgIGNhc2UgJ3N0YXJ0JzpcbiAgICAgICAgYnJlYWs7XG5cbiAgICAgIGNhc2UgJ2luaXQnOiB7XG4gICAgICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKG5vZGUub3AudmFycykpIHtcbiAgICAgICAgICB0aGlzLnZhcnNba10gPSB2O1xuICAgICAgICAgIGNoYW5nZWRWYXJzLnB1c2goayk7XG4gICAgICAgIH1cbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG5cbiAgICAgIGNhc2UgJ2NvbXBhcmUnOiB7XG4gICAgICAgIGNvbnN0IGxlZnRWYWwgPSB0aGlzLnZhcnNbbm9kZS5vcC5sZWZ0VmFyXSA/PyAwO1xuICAgICAgICBsZXQgb3BTdHIgPSBub2RlLm9wLmRlZmF1bHRPcDtcbiAgICAgICAgbGV0IHJpZ2h0VmFsOiBudW1iZXI7XG5cbiAgICAgICAgLy8gUGF0Y2ggY2FuIGVpdGhlciBvdmVycmlkZSB0aGUgb3BlcmF0b3IgKCc8JywgJzw9JywgJz4nLCAnPT0nKSBvciB0aGUgbnVtZXJpYyBsaXRlcmFsICgnMScsICcyJywgJzMnKVxuICAgICAgICBjb25zdCBwYXRjaFZhbCA9IHRoaXMucGF0Y2hlc1tub2RlLmlkXTtcbiAgICAgICAgaWYgKHBhdGNoVmFsICE9PSB1bmRlZmluZWQpIHtcbiAgICAgICAgICBpZiAoL14tP1xcZCskLy50ZXN0KHBhdGNoVmFsKSkge1xuICAgICAgICAgICAgcmlnaHRWYWwgPSBOdW1iZXIocGF0Y2hWYWwpO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBvcFN0ciA9IHBhdGNoVmFsO1xuICAgICAgICAgICAgcmlnaHRWYWwgPVxuICAgICAgICAgICAgICB0eXBlb2Ygbm9kZS5vcC5yaWdodFZhck9yTnVtID09PSAnc3RyaW5nJ1xuICAgICAgICAgICAgICAgID8gdGhpcy52YXJzW25vZGUub3AucmlnaHRWYXJPck51bV0gPz8gMFxuICAgICAgICAgICAgICAgIDogbm9kZS5vcC5yaWdodFZhck9yTnVtO1xuICAgICAgICAgIH1cbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICByaWdodFZhbCA9XG4gICAgICAgICAgICB0eXBlb2Ygbm9kZS5vcC5yaWdodFZhck9yTnVtID09PSAnc3RyaW5nJ1xuICAgICAgICAgICAgICA/IHRoaXMudmFyc1tub2RlLm9wLnJpZ2h0VmFyT3JOdW1dID8/IDBcbiAgICAgICAgICAgICAgOiBub2RlLm9wLnJpZ2h0VmFyT3JOdW07XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCByZXN1bHQgPSB0aGlzLmV2YWxDb21wYXJlKGxlZnRWYWwsIG9wU3RyLCByaWdodFZhbCk7XG4gICAgICAgIGJyYW5jaFRha2VuID0gcmVzdWx0ID8gJ3RydWUnIDogJ2ZhbHNlJztcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG5cbiAgICAgIGNhc2UgJ3R1cm4nOiB7XG4gICAgICAgIGNvbnN0IGFjdGlvbiA9ICh0aGlzLnBhdGNoZXNbbm9kZS5pZF0gYXMgJ3R1cm5MZWZ0JyB8ICd0dXJuUmlnaHQnIHwgJ3N0cmFpZ2h0JykgPz8gbm9kZS5vcC5kZWZhdWx0QWN0aW9uO1xuICAgICAgICBjb25zdCBpZHggPSBESVJfT1JERVIuaW5kZXhPZih0aGlzLmJvdC5kaXIpO1xuICAgICAgICBpZiAoYWN0aW9uID09PSAndHVyblJpZ2h0Jykge1xuICAgICAgICAgIHRoaXMuYm90LmRpciA9IERJUl9PUkRFUlsoaWR4ICsgMSkgJSA0XTtcbiAgICAgICAgICBib3RBY3Rpb24gPSAndHVybic7XG4gICAgICAgIH0gZWxzZSBpZiAoYWN0aW9uID09PSAndHVybkxlZnQnKSB7XG4gICAgICAgICAgdGhpcy5ib3QuZGlyID0gRElSX09SREVSWyhpZHggKyAzKSAlIDRdO1xuICAgICAgICAgIGJvdEFjdGlvbiA9ICd0dXJuJztcbiAgICAgICAgfVxuICAgICAgICBicmVhaztcbiAgICAgIH1cblxuICAgICAgY2FzZSAnbW92ZSc6IHtcbiAgICAgICAgY29uc3QgY291bnQgPSBub2RlLm9wLnN0ZXBzID8/IDE7XG4gICAgICAgIGNvbnN0IGRlbHRhID0gRElSX0RFTFRBW3RoaXMuYm90LmRpcl07XG4gICAgICAgIGZvciAobGV0IHMgPSAwOyBzIDwgY291bnQ7IHMrKykge1xuICAgICAgICAgIGNvbnN0IG54ID0gdGhpcy5ib3QueCArIGRlbHRhLmR4O1xuICAgICAgICAgIGNvbnN0IG55ID0gdGhpcy5ib3QueSArIGRlbHRhLmR5O1xuICAgICAgICAgIGNvbnN0IG91dE9mQm91bmRzID0gbnggPCAwIHx8IG55IDwgMCB8fCBueCA+PSB0aGlzLmxldmVsLmdyaWRDb2xzIHx8IG55ID49IHRoaXMubGV2ZWwuZ3JpZFJvd3M7XG4gICAgICAgICAgY29uc3QgdGlsZSA9IG91dE9mQm91bmRzID8gJ3ZvaWQnIDogdGhpcy5sZXZlbC50aWxlc1tueV1bbnhdO1xuXG4gICAgICAgICAgaWYgKG91dE9mQm91bmRzIHx8IHRpbGUgPT09ICd2b2lkJyB8fCB0aWxlID09PSAnd2FsbCcgfHwgdGlsZSA9PT0gJ2hhemFyZCcpIHtcbiAgICAgICAgICAgIC8vIENsYW1wIGluc2lkZSBncmlkIHNvIHRoZSBib3QgdmlzdWFsbHkgY29sbGlkZXMgd2l0aCB0aGUgaGF6YXJkIHRpbGVcbiAgICAgICAgICAgIGlmICghb3V0T2ZCb3VuZHMpIHtcbiAgICAgICAgICAgICAgdGhpcy5ib3QueCA9IG54O1xuICAgICAgICAgICAgICB0aGlzLmJvdC55ID0gbnk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICB0aGlzLnN0YXR1cyA9ICdjcmFzaGVkJztcbiAgICAgICAgICAgIGJvdEFjdGlvbiA9ICdjcmFzaCc7XG4gICAgICAgICAgICBhbGVydFRpdGxlID0gdGlsZSA9PT0gJ2hhemFyZCcgPyAnSEFaQVJEIENPTExJU0lPTiEnIDogJ09GRi1UUkFDSyBDUkFTSCEnO1xuICAgICAgICAgICAgYWxlcnRNZXNzYWdlID1cbiAgICAgICAgICAgICAgdGlsZSA9PT0gJ2hhemFyZCdcbiAgICAgICAgICAgICAgICA/IGBCb3Qgb3ZlcnNob3QgaW50byB0aGUgbGFzZXIgaGF6YXJkIGF0ICgke3RoaXMuYm90Lnh9LCAke3RoaXMuYm90Lnl9KSEgQ2hlY2sgdGhlIFZhcmlhYmxlIFdhdGNoIGFuZCBwYXRjaCB0aGUgYnVnLmBcbiAgICAgICAgICAgICAgICA6IGBCb3QgZHJvdmUgb2ZmIHRoZSB0cmFjayBhdCAoJHtueH0sICR7bnl9KSEgSW5zcGVjdCB0aGUgYnJhbmNoIG9yIGxvb3AgYm91bmRhcnkuYDtcbiAgICAgICAgICAgIHRoaXMubGFzdEFsZXJ0ID0geyB0aXRsZTogYWxlcnRUaXRsZSwgbWVzc2FnZTogYWxlcnRNZXNzYWdlIH07XG4gICAgICAgICAgICB0aGlzLmZyb3plbk5vZGVJZHMgPSBbbm9kZS5pZF07XG4gICAgICAgICAgICB0aGlzLnByZXZpb3VzTm9kZUlkID0gcHJldk5vZGVJZDtcbiAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgIG5vZGVJZDogdGhpcy5jdXJyZW50Tm9kZUlkLFxuICAgICAgICAgICAgICBwcmV2aW91c05vZGVJZDogcHJldk5vZGVJZCxcbiAgICAgICAgICAgICAgdmFyczogeyAuLi50aGlzLnZhcnMgfSxcbiAgICAgICAgICAgICAgY2hhbmdlZFZhcnMsXG4gICAgICAgICAgICAgIGl0ZXJhdGlvbjogdGhpcy5pdGVyYXRpb24sXG4gICAgICAgICAgICAgIHN0ZXBDb3VudDogdGhpcy5zdGVwQ291bnQsXG4gICAgICAgICAgICAgIGJvdEFjdGlvbixcbiAgICAgICAgICAgICAgc3RhdHVzOiB0aGlzLnN0YXR1cyxcbiAgICAgICAgICAgICAgYWxlcnRUaXRsZSxcbiAgICAgICAgICAgICAgYWxlcnRNZXNzYWdlLFxuICAgICAgICAgICAgICBmcm96ZW5Ob2RlSWRzOiBbLi4udGhpcy5mcm96ZW5Ob2RlSWRzXSxcbiAgICAgICAgICAgICAgYm90OiB7IC4uLnRoaXMuYm90LCBjcmF0ZXNDb2xsZWN0ZWQ6IFsuLi50aGlzLmJvdC5jcmF0ZXNDb2xsZWN0ZWRdIH0sXG4gICAgICAgICAgICB9O1xuICAgICAgICAgIH1cblxuICAgICAgICAgIHRoaXMuYm90LnggPSBueDtcbiAgICAgICAgICB0aGlzLmJvdC55ID0gbnk7XG4gICAgICAgICAgYm90QWN0aW9uID0gJ21vdmUnO1xuICAgICAgICB9XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuXG4gICAgICBjYXNlICdsb2FkQ2FyZ28nOiB7XG4gICAgICAgIGNvbnN0IG5leHRWYWwgPSAodGhpcy52YXJzW25vZGUub3AudmFyTmFtZV0gPz8gMCkgKyBub2RlLm9wLmRlbHRhO1xuICAgICAgICB0aGlzLnZhcnNbbm9kZS5vcC52YXJOYW1lXSA9IG5leHRWYWw7XG4gICAgICAgIHRoaXMuYm90LmNhcmdvICs9IG5vZGUub3AuZGVsdGE7XG4gICAgICAgIGNoYW5nZWRWYXJzLnB1c2gobm9kZS5vcC52YXJOYW1lKTtcbiAgICAgICAgYm90QWN0aW9uID0gJ2xvYWQnO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cblxuICAgICAgY2FzZSAncGlja3VwQ3JhdGUnOiB7XG4gICAgICAgIGNvbnN0IGtleSA9IGAke3RoaXMuYm90Lnh9LCR7dGhpcy5ib3QueX1gO1xuICAgICAgICBjb25zdCBoYXNDcmF0ZSA9XG4gICAgICAgICAgdGhpcy5sZXZlbC5jcmF0ZXM/LnNvbWUoKGMpID0+IGMueCA9PT0gdGhpcy5ib3QueCAmJiBjLnkgPT09IHRoaXMuYm90LnkpICYmXG4gICAgICAgICAgIXRoaXMuYm90LmNyYXRlc0NvbGxlY3RlZC5pbmNsdWRlcyhrZXkpO1xuICAgICAgICBpZiAoaGFzQ3JhdGUpIHtcbiAgICAgICAgICB0aGlzLmJvdC5jcmF0ZXNDb2xsZWN0ZWQucHVzaChrZXkpO1xuICAgICAgICAgIHRoaXMuYm90LmNhcmdvICs9IDE7XG4gICAgICAgICAgdGhpcy52YXJzW25vZGUub3AudmFyTmFtZV0gPSAodGhpcy52YXJzW25vZGUub3AudmFyTmFtZV0gPz8gMCkgKyAxO1xuICAgICAgICAgIGNoYW5nZWRWYXJzLnB1c2gobm9kZS5vcC52YXJOYW1lKTtcbiAgICAgICAgICBib3RBY3Rpb24gPSAncGlja3VwJztcbiAgICAgICAgfVxuICAgICAgICBicmVhaztcbiAgICAgIH1cblxuICAgICAgY2FzZSAnaW5jcmVtZW50Jzoge1xuICAgICAgICBjb25zdCBwYXRjaFZhbCA9IHRoaXMucGF0Y2hlc1tub2RlLmlkXTtcbiAgICAgICAgY29uc3QgZGVsdGEgPSBwYXRjaFZhbCAhPT0gdW5kZWZpbmVkID8gTnVtYmVyKHBhdGNoVmFsKSA6IG5vZGUub3AuZGVmYXVsdERlbHRhO1xuICAgICAgICBjb25zdCBwcmV2ID0gdGhpcy52YXJzW25vZGUub3AudmFyTmFtZV0gPz8gMDtcbiAgICAgICAgY29uc3QgbmV4dCA9IHByZXYgKyBkZWx0YTtcbiAgICAgICAgdGhpcy52YXJzW25vZGUub3AudmFyTmFtZV0gPSBuZXh0O1xuICAgICAgICBpZiAobmV4dCAhPT0gcHJldikge1xuICAgICAgICAgIGNoYW5nZWRWYXJzLnB1c2gobm9kZS5vcC52YXJOYW1lKTtcbiAgICAgICAgfVxuICAgICAgICBicmVhaztcbiAgICAgIH1cblxuICAgICAgY2FzZSAnbm9vcCc6XG4gICAgICAgIGJyZWFrO1xuXG4gICAgICBjYXNlICdlbmQnOiB7XG4gICAgICAgIGNvbnN0IG9uUGFkID0gdGhpcy5ib3QueCA9PT0gdGhpcy5sZXZlbC5wYWRQb3MueCAmJiB0aGlzLmJvdC55ID09PSB0aGlzLmxldmVsLnBhZFBvcy55O1xuICAgICAgICBjb25zdCByZXFDYXJnbyA9IHRoaXMubGV2ZWwucmVxdWlyZWRDYXJnbyA/PyAwO1xuICAgICAgICBpZiAoIW9uUGFkKSB7XG4gICAgICAgICAgdGhpcy5zdGF0dXMgPSAnc2hvcnRfc3RvcCc7XG4gICAgICAgICAgYWxlcnRUaXRsZSA9ICdTVE9QUEVEIFNIT1JUIE9GIFBBRCc7XG4gICAgICAgICAgYWxlcnRNZXNzYWdlID0gYEJvdCBoYWx0ZWQgYXQgKCR7dGhpcy5ib3QueH0sICR7dGhpcy5ib3QueX0pIGluc3RlYWQgb2YgdGhlIERlbGl2ZXJ5IFBhZCAoJHt0aGlzLmxldmVsLnBhZFBvcy54fSwgJHt0aGlzLmxldmVsLnBhZFBvcy55fSkuIFBhdGNoIHRoZSBsb29wIGJvdW5kYXJ5IWA7XG4gICAgICAgICAgdGhpcy5sYXN0QWxlcnQgPSB7IHRpdGxlOiBhbGVydFRpdGxlLCBtZXNzYWdlOiBhbGVydE1lc3NhZ2UgfTtcbiAgICAgICAgfSBlbHNlIGlmIChyZXFDYXJnbyA+IDAgJiYgdGhpcy5ib3QuY2FyZ28gPCByZXFDYXJnbykge1xuICAgICAgICAgIHRoaXMuc3RhdHVzID0gJ21pc3NpbmdfY2FyZ28nO1xuICAgICAgICAgIGFsZXJ0VGl0bGUgPSAnTUlTU0lORyBDQVJHTyc7XG4gICAgICAgICAgYWxlcnRNZXNzYWdlID0gYFJlYWNoZWQgdGhlIHBhZCB3aXRoICR7dGhpcy5ib3QuY2FyZ299LyR7cmVxQ2FyZ299IGNhcmdvISBDaGVjayB0aGUgVmFyaWFibGUgV2F0Y2ggYW5kIHBhdGNoIHRoZSBmbG93Y2hhcnQuYDtcbiAgICAgICAgICB0aGlzLmxhc3RBbGVydCA9IHsgdGl0bGU6IGFsZXJ0VGl0bGUsIG1lc3NhZ2U6IGFsZXJ0TWVzc2FnZSB9O1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRoaXMuc3RhdHVzID0gJ3ZpY3RvcnknO1xuICAgICAgICAgIGJvdEFjdGlvbiA9ICd2aWN0b3J5JztcbiAgICAgICAgICBhbGVydFRpdGxlID0gJ0RFTElWRVJZIENPTVBMRVRFISc7XG4gICAgICAgICAgYWxlcnRNZXNzYWdlID0gYFJvdXRlIHZlcmlmaWVkIGluICR7dGhpcy5zdGVwQ291bnR9IHN0ZXBzICgke3RoaXMuaXRlcmF0aW9ufSBsb29wIGN5Y2xlcykuIEdyZWF0IGRlYnVnZ2luZyFgO1xuICAgICAgICAgIHRoaXMubGFzdEFsZXJ0ID0geyB0aXRsZTogYWxlcnRUaXRsZSwgbWVzc2FnZTogYWxlcnRNZXNzYWdlIH07XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5wcmV2aW91c05vZGVJZCA9IHByZXZOb2RlSWQ7XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgbm9kZUlkOiB0aGlzLmN1cnJlbnROb2RlSWQsXG4gICAgICAgICAgcHJldmlvdXNOb2RlSWQ6IHByZXZOb2RlSWQsXG4gICAgICAgICAgdmFyczogeyAuLi50aGlzLnZhcnMgfSxcbiAgICAgICAgICBjaGFuZ2VkVmFycyxcbiAgICAgICAgICBpdGVyYXRpb246IHRoaXMuaXRlcmF0aW9uLFxuICAgICAgICAgIHN0ZXBDb3VudDogdGhpcy5zdGVwQ291bnQsXG4gICAgICAgICAgYm90QWN0aW9uLFxuICAgICAgICAgIHN0YXR1czogdGhpcy5zdGF0dXMsXG4gICAgICAgICAgYWxlcnRUaXRsZSxcbiAgICAgICAgICBhbGVydE1lc3NhZ2UsXG4gICAgICAgICAgYm90OiB7IC4uLnRoaXMuYm90LCBjcmF0ZXNDb2xsZWN0ZWQ6IFsuLi50aGlzLmJvdC5jcmF0ZXNDb2xsZWN0ZWRdIH0sXG4gICAgICAgIH07XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gRmluZCBuZXh0IGVkZ2VcbiAgICBjb25zdCBvdXRnb2luZyA9IHRoaXMubGV2ZWwuZWRnZXMuZmlsdGVyKChlKSA9PiBlLmZyb20gPT09IG5vZGUuaWQpO1xuICAgIGNvbnN0IGNob3NlbkVkZ2UgPSBicmFuY2hUYWtlblxuICAgICAgPyBvdXRnb2luZy5maW5kKChlKSA9PiBlLmJyYW5jaCA9PT0gYnJhbmNoVGFrZW4pID8/IG91dGdvaW5nWzBdXG4gICAgICA6IG91dGdvaW5nWzBdO1xuXG4gICAgdGhpcy5wcmV2aW91c05vZGVJZCA9IHByZXZOb2RlSWQ7XG5cbiAgICBpZiAoY2hvc2VuRWRnZSkge1xuICAgICAgaWYgKGNob3NlbkVkZ2UuaXNMb29wQmFjaykge1xuICAgICAgICB0aGlzLml0ZXJhdGlvbiArPSAxO1xuICAgICAgICBpZiAodGhpcy5pdGVyYXRpb24gPj0gdGhpcy5sZXZlbC5tYXhJdGVyYXRpb25zKSB7XG4gICAgICAgICAgdGhpcy5jdXJyZW50Tm9kZUlkID0gY2hvc2VuRWRnZS50bztcbiAgICAgICAgICB0aGlzLnN0YXR1cyA9ICdpbmZpbml0ZV9sb29wJztcbiAgICAgICAgICB0aGlzLmZyb3plbk5vZGVJZHMgPVxuICAgICAgICAgICAgdGhpcy5sZXZlbC5sb29wSGlnaGxpZ2h0Tm9kZUlkcy5sZW5ndGggPiAwXG4gICAgICAgICAgICAgID8gWy4uLnRoaXMubGV2ZWwubG9vcEhpZ2hsaWdodE5vZGVJZHNdXG4gICAgICAgICAgICAgIDogW2Nob3NlbkVkZ2UudG8sIG5vZGUuaWRdO1xuICAgICAgICAgIGFsZXJ0VGl0bGUgPSAnSU5GSU5JVEUgTE9PUCBGUk9aRU4hJztcbiAgICAgICAgICBhbGVydE1lc3NhZ2UgPSBgTG9vcCByZXBlYXRlZCAke3RoaXMuaXRlcmF0aW9ufSB0aW1lcyB3aXRob3V0IGV4aXRpbmchIEluc3BlY3QgdGhlIHJlZCBoaWdobGlnaHRlZCBub2RlIGFuZCBwYXRjaCB0aGUgY291bnRlciBvciBjb25kaXRpb24uYDtcbiAgICAgICAgICB0aGlzLmxhc3RBbGVydCA9IHsgdGl0bGU6IGFsZXJ0VGl0bGUsIG1lc3NhZ2U6IGFsZXJ0TWVzc2FnZSB9O1xuICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICBub2RlSWQ6IHRoaXMuY3VycmVudE5vZGVJZCxcbiAgICAgICAgICAgIHByZXZpb3VzTm9kZUlkOiBwcmV2Tm9kZUlkLFxuICAgICAgICAgICAgdmFyczogeyAuLi50aGlzLnZhcnMgfSxcbiAgICAgICAgICAgIGNoYW5nZWRWYXJzLFxuICAgICAgICAgICAgaXRlcmF0aW9uOiB0aGlzLml0ZXJhdGlvbixcbiAgICAgICAgICAgIHN0ZXBDb3VudDogdGhpcy5zdGVwQ291bnQsXG4gICAgICAgICAgICBicmFuY2hUYWtlbixcbiAgICAgICAgICAgIGJvdEFjdGlvbjogJ2NyYXNoJyxcbiAgICAgICAgICAgIHN0YXR1czogdGhpcy5zdGF0dXMsXG4gICAgICAgICAgICBhbGVydFRpdGxlLFxuICAgICAgICAgICAgYWxlcnRNZXNzYWdlLFxuICAgICAgICAgICAgZnJvemVuTm9kZUlkczogWy4uLnRoaXMuZnJvemVuTm9kZUlkc10sXG4gICAgICAgICAgICBib3Q6IHsgLi4udGhpcy5ib3QsIGNyYXRlc0NvbGxlY3RlZDogWy4uLnRoaXMuYm90LmNyYXRlc0NvbGxlY3RlZF0gfSxcbiAgICAgICAgICB9O1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICB0aGlzLmN1cnJlbnROb2RlSWQgPSBjaG9zZW5FZGdlLnRvO1xuICAgIH1cblxuICAgIHJldHVybiB7XG4gICAgICBub2RlSWQ6IHRoaXMuY3VycmVudE5vZGVJZCxcbiAgICAgIHByZXZpb3VzTm9kZUlkOiBwcmV2Tm9kZUlkLFxuICAgICAgdmFyczogeyAuLi50aGlzLnZhcnMgfSxcbiAgICAgIGNoYW5nZWRWYXJzLFxuICAgICAgaXRlcmF0aW9uOiB0aGlzLml0ZXJhdGlvbixcbiAgICAgIHN0ZXBDb3VudDogdGhpcy5zdGVwQ291bnQsXG4gICAgICBicmFuY2hUYWtlbixcbiAgICAgIGJvdEFjdGlvbixcbiAgICAgIHN0YXR1czogdGhpcy5zdGF0dXMsXG4gICAgICBib3Q6IHsgLi4udGhpcy5ib3QsIGNyYXRlc0NvbGxlY3RlZDogWy4uLnRoaXMuYm90LmNyYXRlc0NvbGxlY3RlZF0gfSxcbiAgICB9O1xuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUgeyBGbG93RWRnZSwgRmxvd05vZGUsIExldmVsRGVmLCBSdW5TdGF0dXMgfSBmcm9tICcuLi90eXBlcyc7XG5cbmNvbnN0IFNWR19OUyA9ICdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2Zyc7XG5cbmZ1bmN0aW9uIHN2Z0VsPEsgZXh0ZW5kcyBrZXlvZiBTVkdFbGVtZW50VGFnTmFtZU1hcD4oXG4gIHRhZzogSyxcbiAgYXR0cnM6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IG51bWJlcj4gPSB7fVxuKTogU1ZHRWxlbWVudFRhZ05hbWVNYXBbS10ge1xuICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUyhTVkdfTlMsIHRhZyk7XG4gIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGF0dHJzKSkge1xuICAgIGVsLnNldEF0dHJpYnV0ZShrLCBTdHJpbmcodikpO1xuICB9XG4gIHJldHVybiBlbDtcbn1cblxuZXhwb3J0IGNsYXNzIEZsb3djaGFydFZpZXcge1xuICBwcml2YXRlIGNvbnRhaW5lcjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3ZnOiBTVkdTVkdFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGV2ZWw6IExldmVsRGVmIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbm9kZUdyb3VwczogTWFwPHN0cmluZywgU1ZHR0VsZW1lbnQ+ID0gbmV3IE1hcCgpO1xuICBwcml2YXRlIG5vZGVUZXh0RWxzOiBNYXA8c3RyaW5nLCBTVkdUZXh0RWxlbWVudD4gPSBuZXcgTWFwKCk7XG4gIHByaXZhdGUgcGF0Y2hCYWRnZUVsczogTWFwPHN0cmluZywgU1ZHR0VsZW1lbnQ+ID0gbmV3IE1hcCgpO1xuICBwcml2YXRlIHRva2VuR3JvdXA6IFNWR0dFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgb25QYXRjaENsaWNrOiAobm9kZUlkOiBzdHJpbmcpID0+IHZvaWQ7XG5cbiAgY29uc3RydWN0b3IoY29udGFpbmVyOiBIVE1MRWxlbWVudCwgb25QYXRjaENsaWNrOiAobm9kZUlkOiBzdHJpbmcpID0+IHZvaWQpIHtcbiAgICB0aGlzLmNvbnRhaW5lciA9IGNvbnRhaW5lcjtcbiAgICB0aGlzLm9uUGF0Y2hDbGljayA9IG9uUGF0Y2hDbGljaztcbiAgfVxuXG4gIHB1YmxpYyByZW5kZXIoXG4gICAgbGV2ZWw6IExldmVsRGVmLFxuICAgIHBhdGNoZXM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4sXG4gICAgYWN0aXZlTm9kZUlkOiBzdHJpbmcsXG4gICAgZnJvemVuTm9kZUlkczogc3RyaW5nW10sXG4gICAgc3RhdHVzOiBSdW5TdGF0dXNcbiAgKTogdm9pZCB7XG4gICAgdGhpcy5sZXZlbCA9IGxldmVsO1xuICAgIHRoaXMuY29udGFpbmVyLmlubmVySFRNTCA9ICcnO1xuICAgIHRoaXMubm9kZUdyb3Vwcy5jbGVhcigpO1xuICAgIHRoaXMubm9kZVRleHRFbHMuY2xlYXIoKTtcbiAgICB0aGlzLnBhdGNoQmFkZ2VFbHMuY2xlYXIoKTtcblxuICAgIGNvbnN0IHsgd2lkdGgsIGhlaWdodCB9ID0gbGV2ZWwudmlld0JveDtcbiAgICBjb25zdCBzdmcgPSBzdmdFbCgnc3ZnJywge1xuICAgICAgdmlld0JveDogYDAgMCAke3dpZHRofSAke2hlaWdodH1gLFxuICAgICAgcHJlc2VydmVBc3BlY3RSYXRpbzogJ3hNaWRZTWlkIG1lZXQnLFxuICAgICAgY2xhc3M6ICdmbG93Y2hhcnQtc3ZnJyxcbiAgICAgIHJvbGU6ICdpbWcnLFxuICAgICAgJ2FyaWEtbGFiZWwnOiBgRmxvd2NoYXJ0IGZvciAke2xldmVsLnRpdGxlfWAsXG4gICAgfSk7XG5cbiAgICAvLyBEZWZzOiBhcnJvdyBtYXJrZXJzICsgZ2xvdyBmaWx0ZXJzXG4gICAgY29uc3QgZGVmcyA9IHN2Z0VsKCdkZWZzJyk7XG4gICAgZGVmcy5hcHBlbmRDaGlsZCh0aGlzLm1ha2VBcnJvd01hcmtlcignYXJyb3ctZGVmYXVsdCcsICcjMzhiZGY4JykpO1xuICAgIGRlZnMuYXBwZW5kQ2hpbGQodGhpcy5tYWtlQXJyb3dNYXJrZXIoJ2Fycm93LXRydWUnLCAnIzRhZGU4MCcpKTtcbiAgICBkZWZzLmFwcGVuZENoaWxkKHRoaXMubWFrZUFycm93TWFya2VyKCdhcnJvdy1mYWxzZScsICcjZjU5ZTBiJykpO1xuICAgIGRlZnMuYXBwZW5kQ2hpbGQodGhpcy5tYWtlQXJyb3dNYXJrZXIoJ2Fycm93LWxvb3AnLCAnIzgxOGNmOCcpKTtcbiAgICBkZWZzLmFwcGVuZENoaWxkKHRoaXMubWFrZUFycm93TWFya2VyKCdhcnJvdy1lcnJvcicsICcjZWY0NDQ0JykpO1xuXG4gICAgY29uc3QgZ2xvdyA9IHN2Z0VsKCdmaWx0ZXInLCB7IGlkOiAndG9rZW4tZ2xvdycsIHg6ICctNjAlJywgeTogJy02MCUnLCB3aWR0aDogJzIyMCUnLCBoZWlnaHQ6ICcyMjAlJyB9KTtcbiAgICBjb25zdCBibHVyID0gc3ZnRWwoJ2ZlR2F1c3NpYW5CbHVyJywgeyBzdGREZXZpYXRpb246ICc0JywgcmVzdWx0OiAnYmx1cicgfSk7XG4gICAgY29uc3QgbWVyZ2UgPSBzdmdFbCgnZmVNZXJnZScpO1xuICAgIG1lcmdlLmFwcGVuZENoaWxkKHN2Z0VsKCdmZU1lcmdlTm9kZScsIHsgaW46ICdibHVyJyB9KSk7XG4gICAgbWVyZ2UuYXBwZW5kQ2hpbGQoc3ZnRWwoJ2ZlTWVyZ2VOb2RlJywgeyBpbjogJ1NvdXJjZUdyYXBoaWMnIH0pKTtcbiAgICBnbG93LmFwcGVuZENoaWxkKGJsdXIpO1xuICAgIGdsb3cuYXBwZW5kQ2hpbGQobWVyZ2UpO1xuICAgIGRlZnMuYXBwZW5kQ2hpbGQoZ2xvdyk7XG4gICAgc3ZnLmFwcGVuZENoaWxkKGRlZnMpO1xuXG4gICAgLy8gMS4gRWRnZXMgbGF5ZXJcbiAgICBjb25zdCBlZGdlc0xheWVyID0gc3ZnRWwoJ2cnLCB7IGNsYXNzOiAnZmMtZWRnZXMnIH0pO1xuICAgIGZvciAoY29uc3QgZWRnZSBvZiBsZXZlbC5lZGdlcykge1xuICAgICAgdGhpcy5kcmF3RWRnZShlZGdlc0xheWVyLCBsZXZlbCwgZWRnZSwgZnJvemVuTm9kZUlkcywgc3RhdHVzKTtcbiAgICB9XG4gICAgc3ZnLmFwcGVuZENoaWxkKGVkZ2VzTGF5ZXIpO1xuXG4gICAgLy8gMi4gTm9kZXMgbGF5ZXJcbiAgICBjb25zdCBub2Rlc0xheWVyID0gc3ZnRWwoJ2cnLCB7IGNsYXNzOiAnZmMtbm9kZXMnIH0pO1xuICAgIGZvciAoY29uc3Qgbm9kZSBvZiBsZXZlbC5ub2Rlcykge1xuICAgICAgdGhpcy5kcmF3Tm9kZShub2Rlc0xheWVyLCBub2RlLCBwYXRjaGVzKTtcbiAgICB9XG4gICAgc3ZnLmFwcGVuZENoaWxkKG5vZGVzTGF5ZXIpO1xuXG4gICAgLy8gMy4gR2xvd2luZyBleGVjdXRpb24gdG9rZW4gbGF5ZXJcbiAgICBjb25zdCB0b2tlbiA9IHN2Z0VsKCdnJywgeyBjbGFzczogJ2ZjLXRva2VuJywgZmlsdGVyOiAndXJsKCN0b2tlbi1nbG93KScgfSk7XG4gICAgdG9rZW4uYXBwZW5kQ2hpbGQoXG4gICAgICBzdmdFbCgnY2lyY2xlJywge1xuICAgICAgICByOiA5LFxuICAgICAgICBmaWxsOiAnIzM4YmRmOCcsXG4gICAgICAgIHN0cm9rZTogJyNlMGYyZmUnLFxuICAgICAgICAnc3Ryb2tlLXdpZHRoJzogMi41LFxuICAgICAgICBjbGFzczogJ2ZjLXRva2VuLWNvcmUnLFxuICAgICAgfSlcbiAgICApO1xuICAgIHRva2VuLmFwcGVuZENoaWxkKFxuICAgICAgc3ZnRWwoJ2NpcmNsZScsIHtcbiAgICAgICAgcjogMTUsXG4gICAgICAgIGZpbGw6ICdub25lJyxcbiAgICAgICAgc3Ryb2tlOiAnIzM4YmRmOCcsXG4gICAgICAgICdzdHJva2Utd2lkdGgnOiAyLFxuICAgICAgICBvcGFjaXR5OiAwLjY1LFxuICAgICAgICBjbGFzczogJ2ZjLXRva2VuLXJpbmcnLFxuICAgICAgfSlcbiAgICApO1xuICAgIHN2Zy5hcHBlbmRDaGlsZCh0b2tlbik7XG4gICAgdGhpcy50b2tlbkdyb3VwID0gdG9rZW47XG5cbiAgICB0aGlzLnN2ZyA9IHN2ZztcbiAgICB0aGlzLmNvbnRhaW5lci5hcHBlbmRDaGlsZChzdmcpO1xuICAgIHRoaXMudXBkYXRlU3RhdGUoYWN0aXZlTm9kZUlkLCBwYXRjaGVzLCBmcm96ZW5Ob2RlSWRzLCBzdGF0dXMpO1xuICB9XG5cbiAgcHJpdmF0ZSBtYWtlQXJyb3dNYXJrZXIoaWQ6IHN0cmluZywgY29sb3I6IHN0cmluZyk6IFNWR01hcmtlckVsZW1lbnQge1xuICAgIGNvbnN0IG1hcmtlciA9IHN2Z0VsKCdtYXJrZXInLCB7XG4gICAgICBpZCxcbiAgICAgIHZpZXdCb3g6ICcwIDAgMTAgMTAnLFxuICAgICAgcmVmWDogOC41LFxuICAgICAgcmVmWTogNSxcbiAgICAgIG1hcmtlcldpZHRoOiA2LjUsXG4gICAgICBtYXJrZXJIZWlnaHQ6IDYuNSxcbiAgICAgIG9yaWVudDogJ2F1dG8tc3RhcnQtcmV2ZXJzZScsXG4gICAgfSk7XG4gICAgbWFya2VyLmFwcGVuZENoaWxkKHN2Z0VsKCdwYXRoJywgeyBkOiAnTSAwIDEuMiBMIDkgNSBMIDAgOC44IHonLCBmaWxsOiBjb2xvciB9KSk7XG4gICAgcmV0dXJuIG1hcmtlcjtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0Tm9kZUJvdW5kcyhub2RlOiBGbG93Tm9kZSwgcGF0Y2hlcz86IFJlY29yZDxzdHJpbmcsIHN0cmluZz4pOiB7IGh3OiBudW1iZXI7IGhoOiBudW1iZXIgfSB7XG4gICAgc3dpdGNoIChub2RlLnR5cGUpIHtcbiAgICAgIGNhc2UgJ3N0YXJ0JzpcbiAgICAgIGNhc2UgJ2VuZCc6XG4gICAgICAgIHJldHVybiB7IGh3OiA1OCwgaGg6IDE5IH07XG4gICAgICBjYXNlICdkZWNpc2lvbic6XG4gICAgICAgIHJldHVybiB7IGh3OiA5MiwgaGg6IDM4IH07XG4gICAgICBjYXNlICdwcm9jZXNzJzpcbiAgICAgIGRlZmF1bHQ6IHtcbiAgICAgICAgY29uc3QgdGV4dCA9IHBhdGNoZXMgPyB0aGlzLmZvcm1hdE5vZGVMYWJlbChub2RlLCBwYXRjaGVzKSA6IG5vZGUubGFiZWw7XG4gICAgICAgIGNvbnN0IGh3ID0gTWF0aC5tYXgoOTIsIE1hdGguY2VpbCh0ZXh0Lmxlbmd0aCAqIDQuNSkgKyAxOCk7XG4gICAgICAgIHJldHVybiB7IGh3LCBoaDogMjQgfTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdFZGdlKFxuICAgIGxheWVyOiBTVkdHRWxlbWVudCxcbiAgICBsZXZlbDogTGV2ZWxEZWYsXG4gICAgZWRnZTogRmxvd0VkZ2UsXG4gICAgZnJvemVuTm9kZUlkczogc3RyaW5nW10sXG4gICAgc3RhdHVzOiBSdW5TdGF0dXNcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgZnJvbU5vZGUgPSBsZXZlbC5ub2Rlcy5maW5kKChuKSA9PiBuLmlkID09PSBlZGdlLmZyb20pO1xuICAgIGNvbnN0IHRvTm9kZSA9IGxldmVsLm5vZGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IGVkZ2UudG8pO1xuICAgIGlmICghZnJvbU5vZGUgfHwgIXRvTm9kZSkgcmV0dXJuO1xuXG4gICAgY29uc3QgaXNFcnJvckxvb3AgPVxuICAgICAgc3RhdHVzID09PSAnaW5maW5pdGVfbG9vcCcgJiZcbiAgICAgIGVkZ2UuaXNMb29wQmFjayAmJlxuICAgICAgKGZyb3plbk5vZGVJZHMuaW5jbHVkZXMoZWRnZS5mcm9tKSB8fCBmcm96ZW5Ob2RlSWRzLmluY2x1ZGVzKGVkZ2UudG8pKTtcblxuICAgIGxldCBzdHJva2UgPSAnIzM4YmRmOCc7XG4gICAgbGV0IG1hcmtlcklkID0gJ2Fycm93LWRlZmF1bHQnO1xuICAgIGlmIChpc0Vycm9yTG9vcCkge1xuICAgICAgc3Ryb2tlID0gJyNlZjQ0NDQnO1xuICAgICAgbWFya2VySWQgPSAnYXJyb3ctZXJyb3InO1xuICAgIH0gZWxzZSBpZiAoZWRnZS5pc0xvb3BCYWNrKSB7XG4gICAgICBzdHJva2UgPSAnIzgxOGNmOCc7XG4gICAgICBtYXJrZXJJZCA9ICdhcnJvdy1sb29wJztcbiAgICB9IGVsc2UgaWYgKGVkZ2UuYnJhbmNoID09PSAndHJ1ZScpIHtcbiAgICAgIHN0cm9rZSA9ICcjNGFkZTgwJztcbiAgICAgIG1hcmtlcklkID0gJ2Fycm93LXRydWUnO1xuICAgIH0gZWxzZSBpZiAoZWRnZS5icmFuY2ggPT09ICdmYWxzZScpIHtcbiAgICAgIHN0cm9rZSA9ICcjZjU5ZTBiJztcbiAgICAgIG1hcmtlcklkID0gJ2Fycm93LWZhbHNlJztcbiAgICB9XG5cbiAgICBsZXQgcGF0aEQ6IHN0cmluZztcbiAgICBpZiAoZWRnZS5wb2ludHMgJiYgZWRnZS5wb2ludHMubGVuZ3RoID49IDIpIHtcbiAgICAgIHBhdGhEID0gZWRnZS5wb2ludHMubWFwKChwLCBpKSA9PiBgJHtpID09PSAwID8gJ00nIDogJ0wnfSAke3BbMF19ICR7cFsxXX1gKS5qb2luKCcgJyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IGZiID0gdGhpcy5nZXROb2RlQm91bmRzKGZyb21Ob2RlKTtcbiAgICAgIGNvbnN0IHRiID0gdGhpcy5nZXROb2RlQm91bmRzKHRvTm9kZSk7XG4gICAgICBjb25zdCBkeCA9IHRvTm9kZS54IC0gZnJvbU5vZGUueDtcbiAgICAgIGNvbnN0IGR5ID0gdG9Ob2RlLnkgLSBmcm9tTm9kZS55O1xuICAgICAgbGV0IHgxID0gZnJvbU5vZGUueDtcbiAgICAgIGxldCB5MSA9IGZyb21Ob2RlLnk7XG4gICAgICBsZXQgeDIgPSB0b05vZGUueDtcbiAgICAgIGxldCB5MiA9IHRvTm9kZS55O1xuXG4gICAgICBpZiAoTWF0aC5hYnMoZHgpID4gTWF0aC5hYnMoZHkpKSB7XG4gICAgICAgIHgxICs9IE1hdGguc2lnbihkeCkgKiBmYi5odztcbiAgICAgICAgeDIgLT0gTWF0aC5zaWduKGR4KSAqICh0Yi5odyArIDQpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgeTEgKz0gTWF0aC5zaWduKGR5KSAqIGZiLmhoO1xuICAgICAgICB5MiAtPSBNYXRoLnNpZ24oZHkpICogKHRiLmhoICsgNCk7XG4gICAgICB9XG4gICAgICBwYXRoRCA9IGBNICR7eDF9ICR7eTF9IEwgJHt4Mn0gJHt5Mn1gO1xuICAgIH1cblxuICAgIGNvbnN0IHBhdGggPSBzdmdFbCgncGF0aCcsIHtcbiAgICAgIGQ6IHBhdGhELFxuICAgICAgZmlsbDogJ25vbmUnLFxuICAgICAgc3Ryb2tlLFxuICAgICAgJ3N0cm9rZS13aWR0aCc6IGVkZ2UuaXNMb29wQmFjayA/IDIuNiA6IDIuMixcbiAgICAgICdzdHJva2UtZGFzaGFycmF5JzogZWRnZS5pc0xvb3BCYWNrID8gJzcgNCcgOiAnbm9uZScsXG4gICAgICAnc3Ryb2tlLWxpbmVjYXAnOiAncm91bmQnLFxuICAgICAgJ3N0cm9rZS1saW5lam9pbic6ICdyb3VuZCcsXG4gICAgICAnbWFya2VyLWVuZCc6IGB1cmwoIyR7bWFya2VySWR9KWAsXG4gICAgICBjbGFzczogZWRnZS5pc0xvb3BCYWNrID8gJ2ZjLWVkZ2UgZmMtZWRnZS1sb29wJyA6ICdmYy1lZGdlJyxcbiAgICB9KTtcbiAgICBsYXllci5hcHBlbmRDaGlsZChwYXRoKTtcblxuICAgIGlmIChlZGdlLmJyYW5jaCkge1xuICAgICAgY29uc3QgbHggPSBlZGdlLmxhYmVsUG9zID8gZWRnZS5sYWJlbFBvc1swXSA6IChmcm9tTm9kZS54ICsgdG9Ob2RlLngpIC8gMiArIDE0O1xuICAgICAgY29uc3QgbHkgPSBlZGdlLmxhYmVsUG9zID8gZWRnZS5sYWJlbFBvc1sxXSA6IChmcm9tTm9kZS55ICsgdG9Ob2RlLnkpIC8gMjtcbiAgICAgIGNvbnN0IHBpbGwgPSBzdmdFbCgncmVjdCcsIHtcbiAgICAgICAgeDogbHggLSAyMixcbiAgICAgICAgeTogbHkgLSA5LFxuICAgICAgICB3aWR0aDogNDQsXG4gICAgICAgIGhlaWdodDogMTcsXG4gICAgICAgIHJ4OiA0LFxuICAgICAgICBmaWxsOiBlZGdlLmJyYW5jaCA9PT0gJ3RydWUnID8gJyMwNTJlMTYnIDogJyM0NTFhMDMnLFxuICAgICAgICBzdHJva2U6IGVkZ2UuYnJhbmNoID09PSAndHJ1ZScgPyAnIzRhZGU4MCcgOiAnI2Y1OWUwYicsXG4gICAgICAgICdzdHJva2Utd2lkdGgnOiAxLjIsXG4gICAgICB9KTtcbiAgICAgIGNvbnN0IHR4dCA9IHN2Z0VsKCd0ZXh0Jywge1xuICAgICAgICB4OiBseCxcbiAgICAgICAgeTogbHkgKyAzLFxuICAgICAgICAndGV4dC1hbmNob3InOiAnbWlkZGxlJyxcbiAgICAgICAgZmlsbDogZWRnZS5icmFuY2ggPT09ICd0cnVlJyA/ICcjODZlZmFjJyA6ICcjZmRlNjhhJyxcbiAgICAgICAgY2xhc3M6ICdmYy1icmFuY2gtbGFiZWwnLFxuICAgICAgfSk7XG4gICAgICB0eHQudGV4dENvbnRlbnQgPSBlZGdlLmJyYW5jaCA9PT0gJ3RydWUnID8gJ1RSVUUnIDogJ0ZBTFNFJztcbiAgICAgIGxheWVyLmFwcGVuZENoaWxkKHBpbGwpO1xuICAgICAgbGF5ZXIuYXBwZW5kQ2hpbGQodHh0KTtcbiAgICB9XG5cbiAgICBpZiAoZWRnZS5pc0xvb3BCYWNrICYmIGVkZ2UucG9pbnRzICYmIGVkZ2UucG9pbnRzLmxlbmd0aCA+PSAyKSB7XG4gICAgICBjb25zdCBtaWRZID0gKGVkZ2UucG9pbnRzWzFdWzFdICsgZWRnZS5wb2ludHNbMl1bMV0pIC8gMjtcbiAgICAgIGNvbnN0IGx4ID0gZWRnZS5wb2ludHNbMV1bMF0gLSAxMjtcbiAgICAgIGNvbnN0IGxvb3BUYWcgPSBzdmdFbCgndGV4dCcsIHtcbiAgICAgICAgeDogbHgsXG4gICAgICAgIHk6IG1pZFksXG4gICAgICAgICd0ZXh0LWFuY2hvcic6ICdtaWRkbGUnLFxuICAgICAgICBmaWxsOiBpc0Vycm9yTG9vcCA/ICcjZmNhNWE1JyA6ICcjYTViNGZjJyxcbiAgICAgICAgdHJhbnNmb3JtOiBgcm90YXRlKC05MCAke2x4fSAke21pZFl9KWAsXG4gICAgICAgIGNsYXNzOiAnZmMtbG9vcC1sYWJlbCcsXG4gICAgICB9KTtcbiAgICAgIGxvb3BUYWcudGV4dENvbnRlbnQgPSAnTE9PUCc7XG4gICAgICBsYXllci5hcHBlbmRDaGlsZChsb29wVGFnKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdOb2RlKGxheWVyOiBTVkdHRWxlbWVudCwgbm9kZTogRmxvd05vZGUsIHBhdGNoZXM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4pOiB2b2lkIHtcbiAgICBjb25zdCBnID0gc3ZnRWwoJ2cnLCB7XG4gICAgICBjbGFzczogYGZjLW5vZGUgZmMtbm9kZS0ke25vZGUudHlwZX0ke25vZGUucGF0Y2ggPyAnIGZjLXBhdGNoYWJsZScgOiAnJ31gLFxuICAgICAgdHJhbnNmb3JtOiBgdHJhbnNsYXRlKCR7bm9kZS54fSwgJHtub2RlLnl9KWAsXG4gICAgICAnZGF0YS1ub2RlLWlkJzogbm9kZS5pZCxcbiAgICB9KTtcblxuICAgIGNvbnN0IHsgaHcsIGhoIH0gPSB0aGlzLmdldE5vZGVCb3VuZHMobm9kZSwgcGF0Y2hlcyk7XG5cbiAgICBpZiAobm9kZS50eXBlID09PSAnc3RhcnQnIHx8IG5vZGUudHlwZSA9PT0gJ2VuZCcpIHtcbiAgICAgIGcuYXBwZW5kQ2hpbGQoXG4gICAgICAgIHN2Z0VsKCdyZWN0Jywge1xuICAgICAgICAgIHg6IC1odyxcbiAgICAgICAgICB5OiAtaGgsXG4gICAgICAgICAgd2lkdGg6IGh3ICogMixcbiAgICAgICAgICBoZWlnaHQ6IGhoICogMixcbiAgICAgICAgICByeDogaGgsXG4gICAgICAgICAgY2xhc3M6ICdmYy1zaGFwZScsXG4gICAgICAgIH0pXG4gICAgICApO1xuICAgIH0gZWxzZSBpZiAobm9kZS50eXBlID09PSAnZGVjaXNpb24nKSB7XG4gICAgICBnLmFwcGVuZENoaWxkKFxuICAgICAgICBzdmdFbCgncG9seWdvbicsIHtcbiAgICAgICAgICBwb2ludHM6IGAwLCR7LWhofSAke2h3fSwwIDAsJHtoaH0gJHstaHd9LDBgLFxuICAgICAgICAgIGNsYXNzOiAnZmMtc2hhcGUnLFxuICAgICAgICB9KVxuICAgICAgKTtcbiAgICB9IGVsc2Uge1xuICAgICAgZy5hcHBlbmRDaGlsZChcbiAgICAgICAgc3ZnRWwoJ3JlY3QnLCB7XG4gICAgICAgICAgeDogLWh3LFxuICAgICAgICAgIHk6IC1oaCxcbiAgICAgICAgICB3aWR0aDogaHcgKiAyLFxuICAgICAgICAgIGhlaWdodDogaGggKiAyLFxuICAgICAgICAgIHJ4OiA3LFxuICAgICAgICAgIGNsYXNzOiAnZmMtc2hhcGUnLFxuICAgICAgICB9KVxuICAgICAgKTtcbiAgICB9XG5cbiAgICBjb25zdCBsYWJlbFRleHQgPSB0aGlzLmZvcm1hdE5vZGVMYWJlbChub2RlLCBwYXRjaGVzKTtcbiAgICBjb25zdCB0eHQgPSBzdmdFbCgndGV4dCcsIHtcbiAgICAgIHg6IDAsXG4gICAgICB5OiBub2RlLnN1YmxhYmVsID8gLTIgOiA0LFxuICAgICAgJ3RleHQtYW5jaG9yJzogJ21pZGRsZScsXG4gICAgICBjbGFzczogJ2ZjLW5vZGUtbGFiZWwnLFxuICAgIH0pO1xuICAgIHR4dC50ZXh0Q29udGVudCA9IGxhYmVsVGV4dDtcbiAgICBnLmFwcGVuZENoaWxkKHR4dCk7XG4gICAgdGhpcy5ub2RlVGV4dEVscy5zZXQobm9kZS5pZCwgdHh0KTtcblxuICAgIGlmIChub2RlLnN1YmxhYmVsKSB7XG4gICAgICBjb25zdCBzdWIgPSBzdmdFbCgndGV4dCcsIHtcbiAgICAgICAgeDogMCxcbiAgICAgICAgeTogMTQsXG4gICAgICAgICd0ZXh0LWFuY2hvcic6ICdtaWRkbGUnLFxuICAgICAgICBjbGFzczogJ2ZjLW5vZGUtc3VibGFiZWwnLFxuICAgICAgfSk7XG4gICAgICBzdWIudGV4dENvbnRlbnQgPSBub2RlLnN1YmxhYmVsO1xuICAgICAgZy5hcHBlbmRDaGlsZChzdWIpO1xuICAgIH1cblxuICAgIGlmIChub2RlLnBhdGNoKSB7XG4gICAgICAvLyBJbnRlcmFjdGl2ZSBcIlBBVENIXCIgcGlsbCB0YWcgb24gdG9wLXJpZ2h0IGNvcm5lciBvZiBwYXRjaGFibGUgbm9kZVxuICAgICAgY29uc3QgYmFkZ2UgPSBzdmdFbCgnZycsIHtcbiAgICAgICAgY2xhc3M6ICdmYy1wYXRjaC1iYWRnZScsXG4gICAgICAgIHRyYW5zZm9ybTogYHRyYW5zbGF0ZSgke2h3IC0gMTJ9LCAkey1oaCAtIDR9KWAsXG4gICAgICB9KTtcbiAgICAgIGJhZGdlLmFwcGVuZENoaWxkKFxuICAgICAgICBzdmdFbCgncmVjdCcsIHtcbiAgICAgICAgICB4OiAtMjYsXG4gICAgICAgICAgeTogLTksXG4gICAgICAgICAgd2lkdGg6IDUyLFxuICAgICAgICAgIGhlaWdodDogMTgsXG4gICAgICAgICAgcng6IDksXG4gICAgICAgICAgZmlsbDogJyNmNTllMGInLFxuICAgICAgICAgIHN0cm9rZTogJyNmZWYzYzcnLFxuICAgICAgICAgICdzdHJva2Utd2lkdGgnOiAxLjIsXG4gICAgICAgIH0pXG4gICAgICApO1xuICAgICAgY29uc3QgYlR4dCA9IHN2Z0VsKCd0ZXh0Jywge1xuICAgICAgICB4OiAwLFxuICAgICAgICB5OiAzLjUsXG4gICAgICAgICd0ZXh0LWFuY2hvcic6ICdtaWRkbGUnLFxuICAgICAgICBmaWxsOiAnIzBmMTcyYScsXG4gICAgICAgIGNsYXNzOiAnZmMtcGF0Y2gtYmFkZ2UtdGV4dCcsXG4gICAgICB9KTtcbiAgICAgIGJUeHQudGV4dENvbnRlbnQgPSAnUEFUQ0gnO1xuICAgICAgYmFkZ2UuYXBwZW5kQ2hpbGQoYlR4dCk7XG4gICAgICBnLmFwcGVuZENoaWxkKGJhZGdlKTtcbiAgICAgIHRoaXMucGF0Y2hCYWRnZUVscy5zZXQobm9kZS5pZCwgYmFkZ2UpO1xuXG4gICAgICBnLnN0eWxlLmN1cnNvciA9ICdwb2ludGVyJztcbiAgICAgIGcuc2V0QXR0cmlidXRlKCd0YWJpbmRleCcsICcwJyk7XG4gICAgICBnLnNldEF0dHJpYnV0ZSgncm9sZScsICdidXR0b24nKTtcbiAgICAgIGcuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgYFBhdGNoIG5vZGUgJHtsYWJlbFRleHR9YCk7XG5cbiAgICAgIGNvbnN0IHRyaWdnZXJQYXRjaCA9IChldjogRXZlbnQpID0+IHtcbiAgICAgICAgZXYucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgZXYuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICAgIHRoaXMub25QYXRjaENsaWNrKG5vZGUuaWQpO1xuICAgICAgfTtcbiAgICAgIGcuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCB0cmlnZ2VyUGF0Y2gpO1xuICAgICAgZy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGV2OiBLZXlib2FyZEV2ZW50KSA9PiB7XG4gICAgICAgIGlmIChldi5rZXkgPT09ICdFbnRlcicgfHwgZXYua2V5ID09PSAnICcpIHtcbiAgICAgICAgICB0cmlnZ2VyUGF0Y2goZXYpO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICB9XG5cbiAgICBsYXllci5hcHBlbmRDaGlsZChnKTtcbiAgICB0aGlzLm5vZGVHcm91cHMuc2V0KG5vZGUuaWQsIGcpO1xuICB9XG5cbiAgcHJpdmF0ZSBmb3JtYXROb2RlTGFiZWwobm9kZTogRmxvd05vZGUsIHBhdGNoZXM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4pOiBzdHJpbmcge1xuICAgIGlmICghbm9kZS5wYXRjaCkgcmV0dXJuIG5vZGUubGFiZWw7XG4gICAgY29uc3QgYWN0aXZlVmFsID0gcGF0Y2hlc1tub2RlLmlkXTtcbiAgICBjb25zdCBvcHQgPSBub2RlLnBhdGNoLm9wdGlvbnMuZmluZCgobykgPT4gby52YWx1ZSA9PT0gYWN0aXZlVmFsKSA/PyBub2RlLnBhdGNoLm9wdGlvbnNbMF07XG4gICAgcmV0dXJuIG5vZGUubGFiZWwucmVwbGFjZSgne3BhdGNofScsIGBbICR7b3B0LmxhYmVsfSBdYCk7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlU3RhdGUoXG4gICAgYWN0aXZlTm9kZUlkOiBzdHJpbmcsXG4gICAgcGF0Y2hlczogUmVjb3JkPHN0cmluZywgc3RyaW5nPixcbiAgICBmcm96ZW5Ob2RlSWRzOiBzdHJpbmdbXSxcbiAgICBzdGF0dXM6IFJ1blN0YXR1c1xuICApOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubGV2ZWwpIHJldHVybjtcblxuICAgIGZvciAoY29uc3Qgbm9kZSBvZiB0aGlzLmxldmVsLm5vZGVzKSB7XG4gICAgICBjb25zdCBnID0gdGhpcy5ub2RlR3JvdXBzLmdldChub2RlLmlkKTtcbiAgICAgIGlmICghZykgY29udGludWU7XG4gICAgICBjb25zdCBpc0FjdGl2ZSA9IG5vZGUuaWQgPT09IGFjdGl2ZU5vZGVJZDtcbiAgICAgIGNvbnN0IGlzRnJvemVuID0gZnJvemVuTm9kZUlkcy5pbmNsdWRlcyhub2RlLmlkKTtcblxuICAgICAgZy5jbGFzc0xpc3QudG9nZ2xlKCdpcy1hY3RpdmUnLCBpc0FjdGl2ZSAmJiAhaXNGcm96ZW4pO1xuICAgICAgZy5jbGFzc0xpc3QudG9nZ2xlKCdpcy1mcm96ZW4nLCBpc0Zyb3plbik7XG4gICAgICBnLmNsYXNzTGlzdC50b2dnbGUoJ2lzLXZpY3RvcnknLCBzdGF0dXMgPT09ICd2aWN0b3J5JyAmJiBub2RlLnR5cGUgPT09ICdlbmQnKTtcblxuICAgICAgY29uc3QgdHh0ID0gdGhpcy5ub2RlVGV4dEVscy5nZXQobm9kZS5pZCk7XG4gICAgICBpZiAodHh0ICYmIG5vZGUucGF0Y2gpIHtcbiAgICAgICAgdHh0LnRleHRDb250ZW50ID0gdGhpcy5mb3JtYXROb2RlTGFiZWwobm9kZSwgcGF0Y2hlcyk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gTW92ZSBnbG93aW5nIGV4ZWN1dGlvbiB0b2tlbiB0byB0b3AtbGVmdCBjb3JuZXIgb2YgYWN0aXZlIG5vZGVcbiAgICBpZiAodGhpcy50b2tlbkdyb3VwKSB7XG4gICAgICBjb25zdCBhY3RpdmVOb2RlID0gdGhpcy5sZXZlbC5ub2Rlcy5maW5kKChuKSA9PiBuLmlkID09PSBhY3RpdmVOb2RlSWQpO1xuICAgICAgaWYgKGFjdGl2ZU5vZGUpIHtcbiAgICAgICAgY29uc3QgeyBodywgaGggfSA9IHRoaXMuZ2V0Tm9kZUJvdW5kcyhhY3RpdmVOb2RlKTtcbiAgICAgICAgY29uc3QgdHggPSBhY3RpdmVOb2RlLnggLSBodyArIDg7XG4gICAgICAgIGNvbnN0IHR5ID0gYWN0aXZlTm9kZS50eXBlID09PSAnZGVjaXNpb24nID8gYWN0aXZlTm9kZS55IDogYWN0aXZlTm9kZS55IC0gaGggKyA2O1xuICAgICAgICB0aGlzLnRva2VuR3JvdXAuc2V0QXR0cmlidXRlKCd0cmFuc2Zvcm0nLCBgdHJhbnNsYXRlKCR7dHh9LCAke3R5fSlgKTtcbiAgICAgICAgY29uc3QgaXNFcnJvciA9IHN0YXR1cyA9PT0gJ2luZmluaXRlX2xvb3AnIHx8IHN0YXR1cyA9PT0gJ2NyYXNoZWQnO1xuICAgICAgICBjb25zdCBpc1dpbiA9IHN0YXR1cyA9PT0gJ3ZpY3RvcnknO1xuICAgICAgICB0aGlzLnRva2VuR3JvdXAuY2xhc3NMaXN0LnRvZ2dsZSgnaXMtZXJyb3InLCBpc0Vycm9yKTtcbiAgICAgICAgdGhpcy50b2tlbkdyb3VwLmNsYXNzTGlzdC50b2dnbGUoJ2lzLXZpY3RvcnknLCBpc1dpbik7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gUmUtY29sb3IgbG9vcGJhY2sgZWRnZXMgaWYgaW5maW5pdGUgbG9vcCB0cmlnZ2VyZWRcbiAgICBpZiAodGhpcy5zdmcpIHtcbiAgICAgIHRoaXMuc3ZnLmNsYXNzTGlzdC50b2dnbGUoJ2lzLWZyb3plbi1sb29wJywgc3RhdHVzID09PSAnaW5maW5pdGVfbG9vcCcpO1xuICAgIH1cbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgTGV2ZWxEZWYsIFJ1blN0YXR1cyB9IGZyb20gJy4uL3R5cGVzJztcblxuZXhwb3J0IGNsYXNzIFdhdGNoVmlldyB7XG4gIHByaXZhdGUgdGFibGVCb2R5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBpdGVyVmFsdWVFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3RlcFZhbHVlRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHN0YXR1c0JhZGdlRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHZhbHVlQ2VsbHM6IE1hcDxzdHJpbmcsIEhUTUxFbGVtZW50PiA9IG5ldyBNYXAoKTtcbiAgcHJpdmF0ZSBmbGFzaFRpbWVyczogTWFwPHN0cmluZywgbnVtYmVyPiA9IG5ldyBNYXAoKTtcblxuICBjb25zdHJ1Y3RvcihcbiAgICB0YWJsZUJvZHk6IEhUTUxFbGVtZW50LFxuICAgIGl0ZXJWYWx1ZUVsOiBIVE1MRWxlbWVudCxcbiAgICBzdGVwVmFsdWVFbDogSFRNTEVsZW1lbnQsXG4gICAgc3RhdHVzQmFkZ2VFbDogSFRNTEVsZW1lbnRcbiAgKSB7XG4gICAgdGhpcy50YWJsZUJvZHkgPSB0YWJsZUJvZHk7XG4gICAgdGhpcy5pdGVyVmFsdWVFbCA9IGl0ZXJWYWx1ZUVsO1xuICAgIHRoaXMuc3RlcFZhbHVlRWwgPSBzdGVwVmFsdWVFbDtcbiAgICB0aGlzLnN0YXR1c0JhZGdlRWwgPSBzdGF0dXNCYWRnZUVsO1xuICB9XG5cbiAgcHVibGljIGluaXRMZXZlbChsZXZlbDogTGV2ZWxEZWYsIHZhcnM6IFJlY29yZDxzdHJpbmcsIG51bWJlcj4pOiB2b2lkIHtcbiAgICB0aGlzLmNsZWFyVGltZXJzKCk7XG4gICAgdGhpcy50YWJsZUJvZHkuaW5uZXJIVE1MID0gJyc7XG4gICAgdGhpcy52YWx1ZUNlbGxzLmNsZWFyKCk7XG5cbiAgICBmb3IgKGNvbnN0IHZhck5hbWUgb2YgbGV2ZWwud2F0Y2hWYXJzKSB7XG4gICAgICBjb25zdCByb3cgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCd0cicpO1xuICAgICAgcm93LmNsYXNzTmFtZSA9ICd3YXRjaC1yb3cnO1xuXG4gICAgICBjb25zdCBuYW1lVGQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCd0ZCcpO1xuICAgICAgbmFtZVRkLmNsYXNzTmFtZSA9ICd3YXRjaC12YXItbmFtZSc7XG4gICAgICBuYW1lVGQudGV4dENvbnRlbnQgPSB2YXJOYW1lO1xuXG4gICAgICBjb25zdCB2YWxUZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3RkJyk7XG4gICAgICB2YWxUZC5jbGFzc05hbWUgPSAnd2F0Y2gtdmFyLXZhbCc7XG4gICAgICB2YWxUZC50ZXh0Q29udGVudCA9IFN0cmluZyh2YXJzW3Zhck5hbWVdID8/IDApO1xuXG4gICAgICByb3cuYXBwZW5kQ2hpbGQobmFtZVRkKTtcbiAgICAgIHJvdy5hcHBlbmRDaGlsZCh2YWxUZCk7XG4gICAgICB0aGlzLnRhYmxlQm9keS5hcHBlbmRDaGlsZChyb3cpO1xuICAgICAgdGhpcy52YWx1ZUNlbGxzLnNldCh2YXJOYW1lLCB2YWxUZCk7XG4gICAgfVxuXG4gICAgdGhpcy51cGRhdGUodmFycywgW10sIDAsIDAsICdyZWFkeScpO1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZShcbiAgICB2YXJzOiBSZWNvcmQ8c3RyaW5nLCBudW1iZXI+LFxuICAgIGNoYW5nZWRWYXJzOiBzdHJpbmdbXSxcbiAgICBpdGVyYXRpb246IG51bWJlcixcbiAgICBzdGVwQ291bnQ6IG51bWJlcixcbiAgICBzdGF0dXM6IFJ1blN0YXR1c1xuICApOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IFtrZXksIGNlbGxdIG9mIHRoaXMudmFsdWVDZWxscy5lbnRyaWVzKCkpIHtcbiAgICAgIGNvbnN0IHZhbCA9IHZhcnNba2V5XSA/PyAwO1xuICAgICAgY2VsbC50ZXh0Q29udGVudCA9IFN0cmluZyh2YWwpO1xuXG4gICAgICBpZiAoY2hhbmdlZFZhcnMuaW5jbHVkZXMoa2V5KSkge1xuICAgICAgICB0aGlzLmZsYXNoQ2VsbChrZXksIGNlbGwpO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMuaXRlclZhbHVlRWwudGV4dENvbnRlbnQgPSBTdHJpbmcoaXRlcmF0aW9uKTtcbiAgICB0aGlzLnN0ZXBWYWx1ZUVsLnRleHRDb250ZW50ID0gU3RyaW5nKHN0ZXBDb3VudCk7XG5cbiAgICBjb25zdCBzdGF0dXNNZXRhOiBSZWNvcmQ8UnVuU3RhdHVzLCB7IHRleHQ6IHN0cmluZzsgY2xzOiBzdHJpbmcgfT4gPSB7XG4gICAgICByZWFkeTogeyB0ZXh0OiAnUkVBRFknLCBjbHM6ICdiYWRnZS1yZWFkeScgfSxcbiAgICAgIHJ1bm5pbmc6IHsgdGV4dDogJ1JVTk5JTkcnLCBjbHM6ICdiYWRnZS1ydW5uaW5nJyB9LFxuICAgICAgcGF1c2VkOiB7IHRleHQ6ICdQQVVTRUQnLCBjbHM6ICdiYWRnZS1wYXVzZWQnIH0sXG4gICAgICBpbmZpbml0ZV9sb29wOiB7IHRleHQ6ICdMT09QIEZST1pFTicsIGNsczogJ2JhZGdlLWVycm9yJyB9LFxuICAgICAgY3Jhc2hlZDogeyB0ZXh0OiAnQ1JBU0hFRCcsIGNsczogJ2JhZGdlLWVycm9yJyB9LFxuICAgICAgc2hvcnRfc3RvcDogeyB0ZXh0OiAnU0hPUlQgU1RPUCcsIGNsczogJ2JhZGdlLXdhcm4nIH0sXG4gICAgICBtaXNzaW5nX2NhcmdvOiB7IHRleHQ6ICdOTyBDQVJHTycsIGNsczogJ2JhZGdlLXdhcm4nIH0sXG4gICAgICB2aWN0b3J5OiB7IHRleHQ6ICdERUxJVkVSRUQnLCBjbHM6ICdiYWRnZS12aWN0b3J5JyB9LFxuICAgIH07XG5cbiAgICBjb25zdCBtID0gc3RhdHVzTWV0YVtzdGF0dXNdO1xuICAgIHRoaXMuc3RhdHVzQmFkZ2VFbC50ZXh0Q29udGVudCA9IG0udGV4dDtcbiAgICB0aGlzLnN0YXR1c0JhZGdlRWwuY2xhc3NOYW1lID0gYHdhdGNoLXN0YXR1cy1iYWRnZSAke20uY2xzfWA7XG4gIH1cblxuICBwcml2YXRlIGZsYXNoQ2VsbChrZXk6IHN0cmluZywgY2VsbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCBleGlzdGluZyA9IHRoaXMuZmxhc2hUaW1lcnMuZ2V0KGtleSk7XG4gICAgaWYgKGV4aXN0aW5nICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQoZXhpc3RpbmcpO1xuICAgIH1cbiAgICBjZWxsLmNsYXNzTGlzdC5yZW1vdmUoJ2ZsYXNoLWdyZWVuJyk7XG4gICAgLy8gRm9yY2UgcmVmbG93IHNvIHJhcGlkIGNvbnNlY3V0aXZlIHVwZGF0ZXMgcmUtdHJpZ2dlciB0aGUgYnJpZ2h0IGdyZWVuIGdsb3dcbiAgICB2b2lkIGNlbGwub2Zmc2V0V2lkdGg7XG4gICAgY2VsbC5jbGFzc0xpc3QuYWRkKCdmbGFzaC1ncmVlbicpO1xuXG4gICAgY29uc3QgdGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBjZWxsLmNsYXNzTGlzdC5yZW1vdmUoJ2ZsYXNoLWdyZWVuJyk7XG4gICAgICB0aGlzLmZsYXNoVGltZXJzLmRlbGV0ZShrZXkpO1xuICAgIH0sIDY1MCk7XG4gICAgdGhpcy5mbGFzaFRpbWVycy5zZXQoa2V5LCB0aW1lcik7XG4gIH1cblxuICBwcml2YXRlIGNsZWFyVGltZXJzKCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgaWQgb2YgdGhpcy5mbGFzaFRpbWVycy52YWx1ZXMoKSkge1xuICAgICAgd2luZG93LmNsZWFyVGltZW91dChpZCk7XG4gICAgfVxuICAgIHRoaXMuZmxhc2hUaW1lcnMuY2xlYXIoKTtcbiAgfVxufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB0eXBlIHsgQm90VmlzdWFsU3RhdGUsIERpcmVjdGlvbiwgTGV2ZWxEZWYsIFN0ZXBFdmVudCB9IGZyb20gJy4uL3R5cGVzJztcblxuY29uc3QgRElSX0FOR0xFX0RFRzogUmVjb3JkPERpcmVjdGlvbiwgbnVtYmVyPiA9IHtcbiAgRTogMCxcbiAgUzogOTAsXG4gIFc6IDE4MCxcbiAgTjogLTkwLFxufTtcblxuZXhwb3J0IGNsYXNzIEdyaWRTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgbGV2ZWw6IExldmVsRGVmIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYm90U3RhdGU6IEJvdFZpc3VhbFN0YXRlIHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSBiZ0ltYWdlOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2UgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBib2FyZENvbnRhaW5lcjogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGJvdENvbnRhaW5lcjogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGJvdFNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYm90QmVhbTogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYm90SGFsbzogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYm90Q2FyZ29CYWRnZTogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBjcmF0ZVNwcml0ZXM6IE1hcDxzdHJpbmcsIFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZT4gPSBuZXcgTWFwKCk7XG4gIHByaXZhdGUgcGFkU3ByaXRlOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2UgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBwYWRHbG93OiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3MgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzdGF0dXNMaWdodHM6IFBoYXNlci5HYW1lT2JqZWN0cy5BcmNbXSA9IFtdO1xuICBwcml2YXRlIGZ4TGF5ZXI6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXIgfCBudWxsID0gbnVsbDtcblxuICBwcml2YXRlIHRpbGVTaXplID0gNzI7XG4gIHByaXZhdGUgb3JpZ2luWCA9IDA7XG4gIHByaXZhdGUgb3JpZ2luWSA9IDA7XG4gIHByaXZhdGUgaXNSZWFkeSA9IGZhbHNlO1xuICBwcml2YXRlIHB1bHNlVGltZSA9IDA7XG4gIHByaXZhdGUgaXNWaWN0b3J5U3Bpbm5pbmcgPSBmYWxzZTtcbiAgcHJpdmF0ZSB2aWN0b3J5Rmxhc2hUaW1lciA9IDA7XG4gIHByaXZhdGUgb25TY2VuZVJlYWR5PzogKCkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcih7IGtleTogJ0dyaWRTY2VuZScgfSk7XG4gIH1cblxuICBwdWJsaWMgc2V0UmVhZHlDYWxsYmFjayhjYjogKCkgPT4gdm9pZCk6IHZvaWQge1xuICAgIHRoaXMub25TY2VuZVJlYWR5ID0gY2I7XG4gIH1cblxuICBwdWJsaWMgcHJlbG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2NpcmN1aXRfYmcnLCAnYXNzZXRzL2JhY2tncm91bmRzL2NpcmN1aXRfYmcucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdkZWxpdmVyeV9ib3QnLCAnYXNzZXRzL3Nwcml0ZXMvZGVsaXZlcnlfYm90LnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnZGVsaXZlcnlfcGFkJywgJ2Fzc2V0cy9zcHJpdGVzL2RlbGl2ZXJ5X3BhZC5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2hhemFyZF90aWxlJywgJ2Fzc2V0cy9zcHJpdGVzL2hhemFyZF90aWxlLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnY3JhdGVfcGlja3VwJywgJ2Fzc2V0cy9zcHJpdGVzL2NyYXRlX3BpY2t1cC5wbmcnKTtcbiAgfVxuXG4gIHB1YmxpYyBjcmVhdGUoKTogdm9pZCB7XG4gICAgdGhpcy5pc1JlYWR5ID0gdHJ1ZTtcbiAgICB0aGlzLnB1bHNlVGltZSA9IDA7XG4gICAgdGhpcy5pc1ZpY3RvcnlTcGlubmluZyA9IGZhbHNlO1xuICAgIHRoaXMudmljdG9yeUZsYXNoVGltZXIgPSAwO1xuICAgIHRoaXMuY3JhdGVTcHJpdGVzLmNsZWFyKCk7XG4gICAgdGhpcy5zdGF0dXNMaWdodHMgPSBbXTtcblxuICAgIHRoaXMuYmdJbWFnZSA9IHRoaXMuYWRkLmltYWdlKDAsIDAsICdjaXJjdWl0X2JnJykuc2V0T3JpZ2luKDAuNSwgMC41KS5zZXRBbHBoYSgwLjU1KTtcbiAgICB0aGlzLmJvYXJkQ29udGFpbmVyID0gdGhpcy5hZGQuY29udGFpbmVyKDAsIDApO1xuICAgIHRoaXMuZnhMYXllciA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKTtcblxuICAgIGNvbnN0IGhhbmRsZVJlc2l6ZSA9ICgpID0+IHtcbiAgICAgIHRoaXMubGF5b3V0U2NlbmUoKTtcbiAgICB9O1xuICAgIHRoaXMuc2NhbGUub24oJ3Jlc2l6ZScsIGhhbmRsZVJlc2l6ZSk7XG4gICAgdGhpcy5ldmVudHMub25jZSgnc2h1dGRvd24nLCAoKSA9PiB7XG4gICAgICB0aGlzLmlzUmVhZHkgPSBmYWxzZTtcbiAgICAgIHRoaXMuc2NhbGUub2ZmKCdyZXNpemUnLCBoYW5kbGVSZXNpemUpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5sYXlvdXRTY2VuZSgpO1xuICAgIGlmICh0aGlzLmxldmVsICYmIHRoaXMuYm90U3RhdGUpIHtcbiAgICAgIHRoaXMuYnVpbGRMZXZlbCh0aGlzLmxldmVsLCB0aGlzLmJvdFN0YXRlKTtcbiAgICB9XG4gICAgdGhpcy5vblNjZW5lUmVhZHk/LigpO1xuICB9XG5cbiAgcHVibGljIGJ1aWxkTGV2ZWwobGV2ZWw6IExldmVsRGVmLCBib3RTdGF0ZTogQm90VmlzdWFsU3RhdGUpOiB2b2lkIHtcbiAgICB0aGlzLmxldmVsID0gbGV2ZWw7XG4gICAgdGhpcy5ib3RTdGF0ZSA9IHsgLi4uYm90U3RhdGUsIGNyYXRlc0NvbGxlY3RlZDogWy4uLmJvdFN0YXRlLmNyYXRlc0NvbGxlY3RlZF0gfTtcbiAgICB0aGlzLmlzVmljdG9yeVNwaW5uaW5nID0gZmFsc2U7XG4gICAgdGhpcy52aWN0b3J5Rmxhc2hUaW1lciA9IDA7XG5cbiAgICBpZiAoIXRoaXMuaXNSZWFkeSB8fCAhdGhpcy5ib2FyZENvbnRhaW5lcikgcmV0dXJuO1xuXG4gICAgdGhpcy50d2VlbnMua2lsbEFsbCgpO1xuICAgIHRoaXMuYm9hcmRDb250YWluZXIucmVtb3ZlQWxsKHRydWUpO1xuICAgIHRoaXMuZnhMYXllcj8ucmVtb3ZlQWxsKHRydWUpO1xuICAgIHRoaXMuY3JhdGVTcHJpdGVzLmNsZWFyKCk7XG4gICAgdGhpcy5zdGF0dXNMaWdodHMgPSBbXTtcbiAgICB0aGlzLnBhZFNwcml0ZSA9IG51bGw7XG4gICAgdGhpcy5wYWRHbG93ID0gbnVsbDtcbiAgICB0aGlzLmJvdENvbnRhaW5lciA9IG51bGw7XG4gICAgdGhpcy5ib3RTcHJpdGUgPSBudWxsO1xuICAgIHRoaXMuYm90QmVhbSA9IG51bGw7XG4gICAgdGhpcy5ib3RIYWxvID0gbnVsbDtcbiAgICB0aGlzLmJvdENhcmdvQmFkZ2UgPSBudWxsO1xuXG4gICAgdGhpcy5jb21wdXRlR3JpZE1ldHJpY3MoKTtcblxuICAgIGNvbnN0IGcgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIHRoaXMuYm9hcmRDb250YWluZXIuYWRkKGcpO1xuXG4gICAgLy8gRHJhdyBzdWJ0bGUgdHJhY2sgYmFja2luZyBmcmFtZVxuICAgIGZvciAobGV0IHJvdyA9IDA7IHJvdyA8IGxldmVsLmdyaWRSb3dzOyByb3crKykge1xuICAgICAgZm9yIChsZXQgY29sID0gMDsgY29sIDwgbGV2ZWwuZ3JpZENvbHM7IGNvbCsrKSB7XG4gICAgICAgIGNvbnN0IGtpbmQgPSBsZXZlbC50aWxlc1tyb3ddW2NvbF07XG4gICAgICAgIGNvbnN0IGN4ID0gdGhpcy5vcmlnaW5YICsgY29sICogdGhpcy50aWxlU2l6ZSArIHRoaXMudGlsZVNpemUgLyAyO1xuICAgICAgICBjb25zdCBjeSA9IHRoaXMub3JpZ2luWSArIHJvdyAqIHRoaXMudGlsZVNpemUgKyB0aGlzLnRpbGVTaXplIC8gMjtcbiAgICAgICAgY29uc3QgaGFsZiA9IHRoaXMudGlsZVNpemUgLyAyO1xuXG4gICAgICAgIGlmIChraW5kID09PSAndm9pZCcpIHtcbiAgICAgICAgICAvLyBTdWJ0bGUgYmx1ZXByaW50IGdob3N0IGNlbGxcbiAgICAgICAgICBnLmxpbmVTdHlsZSgxLCAweDFlM2E1ZiwgMC4yNSk7XG4gICAgICAgICAgZy5zdHJva2VSZWN0KGN4IC0gaGFsZiArIDQsIGN5IC0gaGFsZiArIDQsIHRoaXMudGlsZVNpemUgLSA4LCB0aGlzLnRpbGVTaXplIC0gOCk7XG4gICAgICAgICAgY29udGludWU7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBBY3RpdmUgdHJhY2sgdGlsZSBiYXNlXG4gICAgICAgIGcuZmlsbFN0eWxlKDB4MTAyMjNiLCAwLjkyKTtcbiAgICAgICAgZy5maWxsUm91bmRlZFJlY3QoY3ggLSBoYWxmICsgMywgY3kgLSBoYWxmICsgMywgdGhpcy50aWxlU2l6ZSAtIDYsIHRoaXMudGlsZVNpemUgLSA2LCA4KTtcbiAgICAgICAgZy5saW5lU3R5bGUoMS41LCAweDM4YmRmOCwgMC40NSk7XG4gICAgICAgIGcuc3Ryb2tlUm91bmRlZFJlY3QoY3ggLSBoYWxmICsgMywgY3kgLSBoYWxmICsgMywgdGhpcy50aWxlU2l6ZSAtIDYsIHRoaXMudGlsZVNpemUgLSA2LCA4KTtcblxuICAgICAgICAvLyBJbm5lciBtaWNyby1jcm9zc2hhaXJcbiAgICAgICAgZy5saW5lU3R5bGUoMSwgMHgzOGJkZjgsIDAuMTYpO1xuICAgICAgICBnLmJlZ2luUGF0aCgpO1xuICAgICAgICBnLm1vdmVUbyhjeCAtIDgsIGN5KTtcbiAgICAgICAgZy5saW5lVG8oY3ggKyA4LCBjeSk7XG4gICAgICAgIGcubW92ZVRvKGN4LCBjeSAtIDgpO1xuICAgICAgICBnLmxpbmVUbyhjeCwgY3kgKyA4KTtcbiAgICAgICAgZy5zdHJva2VQYXRoKCk7XG5cbiAgICAgICAgLy8gVGlsZSBjb29yZGluYXRlIGxhYmVsIGluIHRvcC1sZWZ0IGNvcm5lciBmb3IgZWFzeSB2YXJpYWJsZSB0cmFjaW5nXG4gICAgICAgIGNvbnN0IGNvb3JkVGV4dCA9IHRoaXMuYWRkXG4gICAgICAgICAgLnRleHQoY3ggLSBoYWxmICsgNywgY3kgLSBoYWxmICsgNSwgYCR7Y29sfSwke3Jvd31gLCB7XG4gICAgICAgICAgICBmb250RmFtaWx5OiAnXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZScsXG4gICAgICAgICAgICBmb250U2l6ZTogYCR7TWF0aC5tYXgoMTAsIE1hdGgucm91bmQodGhpcy50aWxlU2l6ZSAqIDAuMTQpKX1weGAsXG4gICAgICAgICAgICBjb2xvcjogJyM2NDc0OGInLFxuICAgICAgICAgIH0pXG4gICAgICAgICAgLnNldE9yaWdpbigwLCAwKTtcbiAgICAgICAgdGhpcy5ib2FyZENvbnRhaW5lci5hZGQoY29vcmRUZXh0KTtcblxuICAgICAgICBpZiAoa2luZCA9PT0gJ3BhZCcpIHtcbiAgICAgICAgICB0aGlzLnBhZEdsb3cgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgICAgICAgIHRoaXMucGFkR2xvdy5zZXRQb3NpdGlvbihjeCwgY3kpO1xuICAgICAgICAgIHRoaXMuYm9hcmRDb250YWluZXIuYWRkKHRoaXMucGFkR2xvdyk7XG5cbiAgICAgICAgICB0aGlzLnBhZFNwcml0ZSA9IHRoaXMuYWRkXG4gICAgICAgICAgICAuaW1hZ2UoY3gsIGN5LCAnZGVsaXZlcnlfcGFkJylcbiAgICAgICAgICAgIC5zZXREaXNwbGF5U2l6ZSh0aGlzLnRpbGVTaXplICogMC44OCwgdGhpcy50aWxlU2l6ZSAqIDAuODgpO1xuICAgICAgICAgIHRoaXMuYm9hcmRDb250YWluZXIuYWRkKHRoaXMucGFkU3ByaXRlKTtcblxuICAgICAgICAgIGNvbnN0IHBhZExhYmVsID0gdGhpcy5hZGRcbiAgICAgICAgICAgIC50ZXh0KGN4LCBjeSArIGhhbGYgLSAxMCwgJ1BBRCcsIHtcbiAgICAgICAgICAgICAgZm9udEZhbWlseTogJ1wiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWYnLFxuICAgICAgICAgICAgICBmb250U2l6ZTogYCR7TWF0aC5tYXgoMTAsIE1hdGgucm91bmQodGhpcy50aWxlU2l6ZSAqIDAuMTUpKX1weGAsXG4gICAgICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICAgICAgICBjb2xvcjogJyM0YWRlODAnLFxuICAgICAgICAgICAgICBzdHJva2U6ICcjMDIwNjE3JyxcbiAgICAgICAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiAzLFxuICAgICAgICAgICAgfSlcbiAgICAgICAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpO1xuICAgICAgICAgIHRoaXMuYm9hcmRDb250YWluZXIuYWRkKHBhZExhYmVsKTtcbiAgICAgICAgfSBlbHNlIGlmIChraW5kID09PSAnaGF6YXJkJykge1xuICAgICAgICAgIGNvbnN0IGh6ID0gdGhpcy5hZGRcbiAgICAgICAgICAgIC5pbWFnZShjeCwgY3ksICdoYXphcmRfdGlsZScpXG4gICAgICAgICAgICAuc2V0RGlzcGxheVNpemUodGhpcy50aWxlU2l6ZSAqIDAuODgsIHRoaXMudGlsZVNpemUgKiAwLjg4KTtcbiAgICAgICAgICB0aGlzLmJvYXJkQ29udGFpbmVyLmFkZChoeik7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBDcmF0ZXMgKGlmIGFueSlcbiAgICBpZiAobGV2ZWwuY3JhdGVzKSB7XG4gICAgICBmb3IgKGNvbnN0IGNyYXRlIG9mIGxldmVsLmNyYXRlcykge1xuICAgICAgICBjb25zdCBrZXkgPSBgJHtjcmF0ZS54fSwke2NyYXRlLnl9YDtcbiAgICAgICAgaWYgKGJvdFN0YXRlLmNyYXRlc0NvbGxlY3RlZC5pbmNsdWRlcyhrZXkpKSBjb250aW51ZTtcbiAgICAgICAgY29uc3QgcG9zID0gdGhpcy5ncmlkVG9Xb3JsZChjcmF0ZS54LCBjcmF0ZS55KTtcbiAgICAgICAgY29uc3Qgc3ByID0gdGhpcy5hZGRcbiAgICAgICAgICAuaW1hZ2UocG9zLngsIHBvcy55LCAnY3JhdGVfcGlja3VwJylcbiAgICAgICAgICAuc2V0RGlzcGxheVNpemUodGhpcy50aWxlU2l6ZSAqIDAuNjIsIHRoaXMudGlsZVNpemUgKiAwLjYyKTtcbiAgICAgICAgdGhpcy5ib2FyZENvbnRhaW5lci5hZGQoc3ByKTtcbiAgICAgICAgdGhpcy5jcmF0ZVNwcml0ZXMuc2V0KGtleSwgc3ByKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBEZWxpdmVyeS1Cb3QgY29udGFpbmVyXG4gICAgY29uc3Qgc3RhcnRXb3JsZCA9IHRoaXMuZ3JpZFRvV29ybGQoYm90U3RhdGUueCwgYm90U3RhdGUueSk7XG4gICAgY29uc3QgYm90Q29udGFpbmVyID0gdGhpcy5hZGQuY29udGFpbmVyKHN0YXJ0V29ybGQueCwgc3RhcnRXb3JsZC55KTtcblxuICAgIC8vIERpcmVjdGlvbmFsIGhlYWRsaWdodCBjb25lXG4gICAgY29uc3QgYmVhbSA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgYmVhbS5maWxsU3R5bGUoMHgzOGJkZjgsIDAuMjIpO1xuICAgIGJlYW0uYmVnaW5QYXRoKCk7XG4gICAgYmVhbS5tb3ZlVG8odGhpcy50aWxlU2l6ZSAqIDAuMjIsIC10aGlzLnRpbGVTaXplICogMC4xNik7XG4gICAgYmVhbS5saW5lVG8odGhpcy50aWxlU2l6ZSAqIDAuNjgsIC10aGlzLnRpbGVTaXplICogMC4zNCk7XG4gICAgYmVhbS5saW5lVG8odGhpcy50aWxlU2l6ZSAqIDAuNjgsIHRoaXMudGlsZVNpemUgKiAwLjM0KTtcbiAgICBiZWFtLmxpbmVUbyh0aGlzLnRpbGVTaXplICogMC4yMiwgdGhpcy50aWxlU2l6ZSAqIDAuMTYpO1xuICAgIGJlYW0uY2xvc2VQYXRoKCk7XG4gICAgYmVhbS5maWxsUGF0aCgpO1xuICAgIGJvdENvbnRhaW5lci5hZGQoYmVhbSk7XG4gICAgdGhpcy5ib3RCZWFtID0gYmVhbTtcblxuICAgIC8vIEhhbG8gcmluZyBmb3IgY2VsZWJyYXRvcnkgZmxhc2ggb3IgYWxlcnRcbiAgICBjb25zdCBoYWxvID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICBib3RDb250YWluZXIuYWRkKGhhbG8pO1xuICAgIHRoaXMuYm90SGFsbyA9IGhhbG87XG5cbiAgICBjb25zdCBib3RJbWcgPSB0aGlzLmFkZFxuICAgICAgLmltYWdlKDAsIDAsICdkZWxpdmVyeV9ib3QnKVxuICAgICAgLnNldERpc3BsYXlTaXplKHRoaXMudGlsZVNpemUgKiAwLjc4LCB0aGlzLnRpbGVTaXplICogMC43OCk7XG4gICAgYm90Q29udGFpbmVyLmFkZChib3RJbWcpO1xuICAgIHRoaXMuYm90U3ByaXRlID0gYm90SW1nO1xuXG4gICAgLy8gRm91ciBjb3JuZXIgY2VsZWJyYXRvcnkgTEVEIGxpZ2h0cyBvbiB0aGUgYm90XG4gICAgY29uc3QgbGVkT2Zmc2V0czogQXJyYXk8W251bWJlciwgbnVtYmVyXT4gPSBbXG4gICAgICBbLTAuMjQsIC0wLjI0XSxcbiAgICAgIFswLjI0LCAtMC4yNF0sXG4gICAgICBbLTAuMjQsIDAuMjRdLFxuICAgICAgWzAuMjQsIDAuMjRdLFxuICAgIF07XG4gICAgZm9yIChjb25zdCBbb3gsIG95XSBvZiBsZWRPZmZzZXRzKSB7XG4gICAgICBjb25zdCBsZWQgPSB0aGlzLmFkZC5jaXJjbGUoXG4gICAgICAgIG94ICogdGhpcy50aWxlU2l6ZSxcbiAgICAgICAgb3kgKiB0aGlzLnRpbGVTaXplLFxuICAgICAgICBNYXRoLm1heCgzLCB0aGlzLnRpbGVTaXplICogMC4wNTUpLFxuICAgICAgICAweDM4YmRmOCxcbiAgICAgICAgMC45XG4gICAgICApO1xuICAgICAgYm90Q29udGFpbmVyLmFkZChsZWQpO1xuICAgICAgdGhpcy5zdGF0dXNMaWdodHMucHVzaChsZWQpO1xuICAgIH1cblxuICAgIGJvdENvbnRhaW5lci5zZXRBbmdsZShESVJfQU5HTEVfREVHW2JvdFN0YXRlLmRpcl0pO1xuICAgIHRoaXMuYm9hcmRDb250YWluZXIuYWRkKGJvdENvbnRhaW5lcik7XG4gICAgdGhpcy5ib3RDb250YWluZXIgPSBib3RDb250YWluZXI7XG5cbiAgICAvLyBGbG9hdGluZyBjYXJnbyBiYWRnZSAodW5yb3RhdGVkLCBmb2xsb3dzIGJvdClcbiAgICBjb25zdCBjYXJnb0JhZGdlID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KHN0YXJ0V29ybGQueCwgc3RhcnRXb3JsZC55IC0gdGhpcy50aWxlU2l6ZSAqIDAuNDQsICcnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6IGAke01hdGgubWF4KDExLCBNYXRoLnJvdW5kKHRoaXMudGlsZVNpemUgKiAwLjE3KSl9cHhgLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6ICcjZmVmMDhhJyxcbiAgICAgICAgYmFja2dyb3VuZENvbG9yOiAnIzBmMTcyYScsXG4gICAgICAgIHBhZGRpbmc6IHsgeDogNSwgeTogMiB9LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpXG4gICAgICAuc2V0VmlzaWJsZShib3RTdGF0ZS5jYXJnbyA+IDApO1xuICAgIGlmIChib3RTdGF0ZS5jYXJnbyA+IDApIHtcbiAgICAgIGNhcmdvQmFkZ2Uuc2V0VGV4dChgQ0FSR086ICR7Ym90U3RhdGUuY2FyZ299YCk7XG4gICAgfVxuICAgIHRoaXMuYm9hcmRDb250YWluZXIuYWRkKGNhcmdvQmFkZ2UpO1xuICAgIHRoaXMuYm90Q2FyZ29CYWRnZSA9IGNhcmdvQmFkZ2U7XG4gIH1cblxuICBwdWJsaWMgYXBwbHlTdGVwRXZlbnQoZXY6IFN0ZXBFdmVudCk6IHZvaWQge1xuICAgIHRoaXMuYm90U3RhdGUgPSB7IC4uLmV2LmJvdCwgY3JhdGVzQ29sbGVjdGVkOiBbLi4uZXYuYm90LmNyYXRlc0NvbGxlY3RlZF0gfTtcbiAgICBpZiAoIXRoaXMuYm90Q29udGFpbmVyIHx8ICF0aGlzLmxldmVsKSByZXR1cm47XG5cbiAgICBjb25zdCB0YXJnZXRQb3MgPSB0aGlzLmdyaWRUb1dvcmxkKGV2LmJvdC54LCBldi5ib3QueSk7XG4gICAgY29uc3QgdGFyZ2V0QW5nbGUgPSBESVJfQU5HTEVfREVHW2V2LmJvdC5kaXJdO1xuXG4gICAgLy8gUmVtb3ZlIGFueSBjb2xsZWN0ZWQgY3JhdGVzIHdpdGggYSBwb3BcbiAgICBmb3IgKGNvbnN0IGtleSBvZiBldi5ib3QuY3JhdGVzQ29sbGVjdGVkKSB7XG4gICAgICBjb25zdCBzcHIgPSB0aGlzLmNyYXRlU3ByaXRlcy5nZXQoa2V5KTtcbiAgICAgIGlmIChzcHIpIHtcbiAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KHNwci54LCBzcHIueSwgMHgyZGQ0YmYsIDEwKTtcbiAgICAgICAgc3ByLmRlc3Ryb3koKTtcbiAgICAgICAgdGhpcy5jcmF0ZVNwcml0ZXMuZGVsZXRlKGtleSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIGNhcmdvIGJhZGdlXG4gICAgaWYgKHRoaXMuYm90Q2FyZ29CYWRnZSkge1xuICAgICAgaWYgKGV2LmJvdC5jYXJnbyA+IDApIHtcbiAgICAgICAgdGhpcy5ib3RDYXJnb0JhZGdlLnNldFZpc2libGUodHJ1ZSk7XG4gICAgICAgIHRoaXMuYm90Q2FyZ29CYWRnZS5zZXRUZXh0KGBDQVJHTzogJHtldi5ib3QuY2FyZ299YCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLmJvdENhcmdvQmFkZ2Uuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVHdlZW4gYm90IG1vdmVtZW50ICYgcm90YXRpb25cbiAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgdGFyZ2V0czogdGhpcy5ib3RDb250YWluZXIsXG4gICAgICB4OiB0YXJnZXRQb3MueCxcbiAgICAgIHk6IHRhcmdldFBvcy55LFxuICAgICAgYW5nbGU6IHRhcmdldEFuZ2xlLFxuICAgICAgZHVyYXRpb246IDIxMCxcbiAgICAgIGVhc2U6ICdDdWJpYy5lYXNlT3V0JyxcbiAgICAgIG9uVXBkYXRlOiAoKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLmJvdENhcmdvQmFkZ2UgJiYgdGhpcy5ib3RDb250YWluZXIpIHtcbiAgICAgICAgICB0aGlzLmJvdENhcmdvQmFkZ2Uuc2V0UG9zaXRpb24oXG4gICAgICAgICAgICB0aGlzLmJvdENvbnRhaW5lci54LFxuICAgICAgICAgICAgdGhpcy5ib3RDb250YWluZXIueSAtIHRoaXMudGlsZVNpemUgKiAwLjQ0XG4gICAgICAgICAgKTtcbiAgICAgICAgfVxuICAgICAgfSxcbiAgICB9KTtcblxuICAgIGlmIChldi5ib3RBY3Rpb24gPT09ICdsb2FkJykge1xuICAgICAgdGhpcy5zcGF3bkJ1cnN0KHRoaXMuYm90Q29udGFpbmVyLngsIHRoaXMuYm90Q29udGFpbmVyLnksIDB4NGFkZTgwLCA4KTtcbiAgICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICAgIHRhcmdldHM6IHRoaXMuYm90U3ByaXRlLFxuICAgICAgICBzY2FsZVg6ICh0aGlzLmJvdFNwcml0ZT8uc2NhbGVYID8/IDEpICogMS4xMixcbiAgICAgICAgc2NhbGVZOiAodGhpcy5ib3RTcHJpdGU/LnNjYWxlWSA/PyAxKSAqIDEuMTIsXG4gICAgICAgIGR1cmF0aW9uOiAxMTAsXG4gICAgICAgIHlveW86IHRydWUsXG4gICAgICAgIGVhc2U6ICdRdWFkLmVhc2VPdXQnLFxuICAgICAgfSk7XG4gICAgfSBlbHNlIGlmIChldi5ib3RBY3Rpb24gPT09ICdjcmFzaCcpIHtcbiAgICAgIHRoaXMudHJpZ2dlckNyYXNoRWZmZWN0KHRhcmdldFBvcy54LCB0YXJnZXRQb3MueSk7XG4gICAgfSBlbHNlIGlmIChldi5ib3RBY3Rpb24gPT09ICd2aWN0b3J5Jykge1xuICAgICAgdGhpcy50cmlnZ2VyVmljdG9yeUNlbGVicmF0aW9uKHRhcmdldFBvcy54LCB0YXJnZXRQb3MueSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB0cmlnZ2VyQ3Jhc2hFZmZlY3QoeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmNhbWVyYXMubWFpbi5zaGFrZSgyMjAsIDAuMDEyKTtcbiAgICB0aGlzLnNwYXduQnVyc3QoeCwgeSwgMHhlZjQ0NDQsIDE4KTtcbiAgICB0aGlzLnNwYXduQnVyc3QoeCwgeSwgMHhmNTllMGIsIDEwKTtcbiAgICBpZiAodGhpcy5ib3RTcHJpdGUpIHtcbiAgICAgIHRoaXMuYm90U3ByaXRlLnNldFRpbnQoMHhmZjQ0NDQpLnNldFRpbnRNb2RlKFBoYXNlci5UaW50TW9kZXMuRklMTCk7XG4gICAgICB0aGlzLnRpbWUuZGVsYXllZENhbGwoMjgwLCAoKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLmJvdFNwcml0ZSAmJiB0aGlzLmJvdFNwcml0ZS5hY3RpdmUpIHtcbiAgICAgICAgICB0aGlzLmJvdFNwcml0ZS5jbGVhclRpbnQoKS5zZXRUaW50TW9kZShQaGFzZXIuVGludE1vZGVzLk1VTFRJUExZKTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgfVxuICAgIGZvciAoY29uc3QgbGVkIG9mIHRoaXMuc3RhdHVzTGlnaHRzKSB7XG4gICAgICBsZWQuc2V0RmlsbFN0eWxlKDB4ZWY0NDQ0LCAxKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJWaWN0b3J5Q2VsZWJyYXRpb24oeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmlzVmljdG9yeVNwaW5uaW5nID0gdHJ1ZTtcbiAgICB0aGlzLnZpY3RvcnlGbGFzaFRpbWVyID0gMDtcbiAgICB0aGlzLnNwYXduQnVyc3QoeCwgeSwgMHg0YWRlODAsIDIyKTtcbiAgICB0aGlzLnNwYXduQnVyc3QoeCwgeSwgMHgzOGJkZjgsIDE2KTtcbiAgICB0aGlzLnNwYXduQnVyc3QoeCwgeSwgMHhmYWNjMTUsIDE0KTtcblxuICAgIGlmICh0aGlzLmJvdENvbnRhaW5lcikge1xuICAgICAgLy8gQ2VsZWJyYXRvcnkgMzYwLWRlZ3JlZSBzcGluICsgam95ZnVsIGJvdW5jZVxuICAgICAgY29uc3Qgc3RhcnRBbmdsZSA9IHRoaXMuYm90Q29udGFpbmVyLmFuZ2xlO1xuICAgICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgICAgdGFyZ2V0czogdGhpcy5ib3RDb250YWluZXIsXG4gICAgICAgIGFuZ2xlOiBzdGFydEFuZ2xlICsgMzYwLFxuICAgICAgICBkdXJhdGlvbjogNjgwLFxuICAgICAgICBlYXNlOiAnQmFjay5lYXNlSW5PdXQnLFxuICAgICAgfSk7XG4gICAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgICB0YXJnZXRzOiB0aGlzLmJvdENvbnRhaW5lcixcbiAgICAgICAgc2NhbGVYOiAxLjE4LFxuICAgICAgICBzY2FsZVk6IDEuMTgsXG4gICAgICAgIGR1cmF0aW9uOiAyNDAsXG4gICAgICAgIHlveW86IHRydWUsXG4gICAgICAgIHJlcGVhdDogMSxcbiAgICAgICAgZWFzZTogJ1NpbmUuZWFzZUluT3V0JyxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25CdXJzdCh4OiBudW1iZXIsIHk6IG51bWJlciwgY29sb3I6IG51bWJlciwgY291bnQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5meExheWVyKSByZXR1cm47XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSAoTWF0aC5QSSAqIDIgKiBpKSAvIGNvdW50ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMC40O1xuICAgICAgY29uc3QgZGlzdCA9IHRoaXMudGlsZVNpemUgKiAoMC4zNSArIE1hdGgucmFuZG9tKCkgKiAwLjU1KTtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLmFkZC5jaXJjbGUoeCwgeSwgMyArIE1hdGgucmFuZG9tKCkgKiAzLCBjb2xvciwgMSk7XG4gICAgICB0aGlzLmZ4TGF5ZXIuYWRkKHApO1xuICAgICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgICAgdGFyZ2V0czogcCxcbiAgICAgICAgeDogeCArIE1hdGguY29zKGFuZykgKiBkaXN0LFxuICAgICAgICB5OiB5ICsgTWF0aC5zaW4oYW5nKSAqIGRpc3QsXG4gICAgICAgIGFscGhhOiAwLFxuICAgICAgICBzY2FsZTogMC4yLFxuICAgICAgICBkdXJhdGlvbjogNDIwICsgTWF0aC5yYW5kb20oKSAqIDI0MCxcbiAgICAgICAgZWFzZTogJ0N1YmljLmVhc2VPdXQnLFxuICAgICAgICBvbkNvbXBsZXRlOiAoKSA9PiBwLmRlc3Ryb3koKSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGUoX3RpbWU6IG51bWJlciwgZGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oZGVsdGEsIDUwKSAvIDEwMDA7XG4gICAgdGhpcy5wdWxzZVRpbWUgKz0gZHQ7XG5cbiAgICAvLyBHZW50bGUgZ2xvd2luZyBwdWxzZSBvbiBEZWxpdmVyeSBQYWRcbiAgICBpZiAodGhpcy5wYWRHbG93KSB7XG4gICAgICBjb25zdCBwdWxzZSA9IDAuNTUgKyAwLjQ1ICogTWF0aC5zaW4odGhpcy5wdWxzZVRpbWUgKiAzLjgpO1xuICAgICAgdGhpcy5wYWRHbG93LmNsZWFyKCk7XG4gICAgICB0aGlzLnBhZEdsb3cubGluZVN0eWxlKDMsIDB4NGFkZTgwLCAwLjI1ICsgcHVsc2UgKiAwLjQ1KTtcbiAgICAgIHRoaXMucGFkR2xvdy5zdHJva2VSb3VuZGVkUmVjdChcbiAgICAgICAgLXRoaXMudGlsZVNpemUgKiAwLjQ2LFxuICAgICAgICAtdGhpcy50aWxlU2l6ZSAqIDAuNDYsXG4gICAgICAgIHRoaXMudGlsZVNpemUgKiAwLjkyLFxuICAgICAgICB0aGlzLnRpbGVTaXplICogMC45MixcbiAgICAgICAgMTBcbiAgICAgICk7XG4gICAgfVxuXG4gICAgLy8gQ2VsZWJyYXRvcnkgZmxhc2hpbmcgbGlnaHRzIG9uIHZpY3RvcnlcbiAgICBpZiAodGhpcy5pc1ZpY3RvcnlTcGlubmluZyAmJiB0aGlzLmJvdEhhbG8pIHtcbiAgICAgIHRoaXMudmljdG9yeUZsYXNoVGltZXIgKz0gZHQ7XG4gICAgICBjb25zdCBjb2xvcnMgPSBbMHg0YWRlODAsIDB4MzhiZGY4LCAweGZhY2MxNSwgMHhmNDcyYjZdO1xuICAgICAgY29uc3QgY29sb3JJZHggPSBNYXRoLmZsb29yKHRoaXMudmljdG9yeUZsYXNoVGltZXIgKiAxMCkgJSBjb2xvcnMubGVuZ3RoO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aGlzLnN0YXR1c0xpZ2h0cy5sZW5ndGg7IGkrKykge1xuICAgICAgICB0aGlzLnN0YXR1c0xpZ2h0c1tpXS5zZXRGaWxsU3R5bGUoY29sb3JzWyhjb2xvcklkeCArIGkpICUgY29sb3JzLmxlbmd0aF0sIDEpO1xuICAgICAgfVxuICAgICAgY29uc3QgciA9IHRoaXMudGlsZVNpemUgKiAoMC40NCArIDAuMDggKiBNYXRoLnNpbih0aGlzLnZpY3RvcnlGbGFzaFRpbWVyICogMTIpKTtcbiAgICAgIHRoaXMuYm90SGFsby5jbGVhcigpO1xuICAgICAgdGhpcy5ib3RIYWxvLmxpbmVTdHlsZSgzLjUsIGNvbG9yc1tjb2xvcklkeF0sIDAuODUpO1xuICAgICAgdGhpcy5ib3RIYWxvLnN0cm9rZUNpcmNsZSgwLCAwLCByKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNvbXB1dGVHcmlkTWV0cmljcygpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubGV2ZWwpIHJldHVybjtcbiAgICBjb25zdCB3ID0gdGhpcy5zY2FsZS53aWR0aDtcbiAgICBjb25zdCBoID0gdGhpcy5zY2FsZS5oZWlnaHQ7XG4gICAgY29uc3QgcGFkWCA9IDI0O1xuICAgIGNvbnN0IHBhZFkgPSAyNDtcbiAgICBjb25zdCBhdmFpbFcgPSBNYXRoLm1heCgxMjAsIHcgLSBwYWRYICogMik7XG4gICAgY29uc3QgYXZhaWxIID0gTWF0aC5tYXgoMTAwLCBoIC0gcGFkWSAqIDIpO1xuXG4gICAgdGhpcy50aWxlU2l6ZSA9IE1hdGguZmxvb3IoXG4gICAgICBNYXRoLm1pbihhdmFpbFcgLyB0aGlzLmxldmVsLmdyaWRDb2xzLCBhdmFpbEggLyB0aGlzLmxldmVsLmdyaWRSb3dzLCA5NilcbiAgICApO1xuICAgIGNvbnN0IHRvdGFsVyA9IHRoaXMudGlsZVNpemUgKiB0aGlzLmxldmVsLmdyaWRDb2xzO1xuICAgIGNvbnN0IHRvdGFsSCA9IHRoaXMudGlsZVNpemUgKiB0aGlzLmxldmVsLmdyaWRSb3dzO1xuICAgIHRoaXMub3JpZ2luWCA9IE1hdGguZmxvb3IoKHcgLSB0b3RhbFcpIC8gMik7XG4gICAgdGhpcy5vcmlnaW5ZID0gTWF0aC5mbG9vcigoaCAtIHRvdGFsSCkgLyAyKTtcbiAgfVxuXG4gIHByaXZhdGUgZ3JpZFRvV29ybGQoY29sOiBudW1iZXIsIHJvdzogbnVtYmVyKTogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHtcbiAgICByZXR1cm4ge1xuICAgICAgeDogdGhpcy5vcmlnaW5YICsgY29sICogdGhpcy50aWxlU2l6ZSArIHRoaXMudGlsZVNpemUgLyAyLFxuICAgICAgeTogdGhpcy5vcmlnaW5ZICsgcm93ICogdGhpcy50aWxlU2l6ZSArIHRoaXMudGlsZVNpemUgLyAyLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGxheW91dFNjZW5lKCk6IHZvaWQge1xuICAgIGNvbnN0IHcgPSB0aGlzLnNjYWxlLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLnNjYWxlLmhlaWdodDtcbiAgICBpZiAodGhpcy5iZ0ltYWdlKSB7XG4gICAgICB0aGlzLmJnSW1hZ2Uuc2V0UG9zaXRpb24odyAvIDIsIGggLyAyKTtcbiAgICAgIGNvbnN0IHNjYWxlID0gTWF0aC5tYXgodyAvIDEwMjQsIGggLyAxMDI0KTtcbiAgICAgIHRoaXMuYmdJbWFnZS5zZXRTY2FsZShzY2FsZSk7XG4gICAgfVxuICAgIGlmICh0aGlzLmxldmVsICYmIHRoaXMuYm90U3RhdGUpIHtcbiAgICAgIHRoaXMuYnVpbGRMZXZlbCh0aGlzLmxldmVsLCB0aGlzLmJvdFN0YXRlKTtcbiAgICB9XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBLGFBQU8sVUFBVSxXQUFXO0FBQUE7QUFBQTs7O0FDQTVCLE1BQUFBLGlCQUFtQjs7O0FDNERuQixNQUFNLDBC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SUFBSSxNQUFNO0FBQUEsTUFDN0I7QUFBQSxJQUNGO0FBQUE7QUFBQTtBQUFBO0FBQUEsSUFLQTtBQUFBLE1BQ0UsSUFBSTtBQUFBLE1BQ0osTUFBTTtBQUFBLE1BQ04sT0FBTztBQUFBLE1BQ1AsU0FBUztBQUFBLE1BQ1QsVUFBVTtBQUFBLE1BQ1YsVUFBVTtBQUFBLE1BQ1YsVUFBVTtBQUFBLE1BQ1YsT0FBTyxTQUFTLEdBQUcsR0FBRztBQUFBLFFBQ3BCLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLE9BQU87QUFBQSxRQUMzQixFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxPQUFPO0FBQUEsUUFDM0IsRUFBRSxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sT0FBTztBQUFBLFFBQzNCLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLE9BQU87QUFBQSxRQUMzQixFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxPQUFPO0FBQUEsUUFDM0IsRUFBRSxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sT0FBTztBQUFBLFFBQzNCLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLE9BQU87QUFBQSxRQUMzQixFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxPQUFPO0FBQUEsUUFDM0IsRUFBRSxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sT0FBTztBQUFBLFFBQzNCLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLE9BQU87QUFBQSxRQUMzQixFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxPQUFPO0FBQUEsUUFDM0IsRUFBRSxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sT0FBTztBQUFBLFFBQzNCLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLE1BQU07QUFBQSxRQUMxQixFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxTQUFTO0FBQUEsUUFDN0IsRUFBRSxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sU0FBUztBQUFBLE1BQy9CLENBQUM7QUFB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QUEsSUFDRjtBQUFBO0FBQUE7QUFBQTtBQUFBLElBS0E7QUFBQSxNQUNFLElBQUk7QUFBQSxNQUNKLE1BQU07QUFBQSxNQUNOLE9BQU87QUFBQSxNQUNQLFNBQVM7QUFBQSxNQUNULFVBQVU7QUFBQSxNQUNWLFVBQVU7QUFBQSxNQUNWLFVBQVU7QUFBQSxNQUNWLE9BQU8sU0FBUyxHQUFHLEdBQUc7QUFBQSxRQUNwQixFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxPQUFPO0FBQUEsUUFDM0IsRUFBRSxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sT0FBTztBQUFBLFFBQzNCLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLFNBQVM7QUFBQSxRQUM3QixFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxPQUFPO0FBQUEsUUFDM0IsRUFBRSxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sT0FBTztBQUFBLFFBQzNCLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLFNBQVM7QUFBQSxRQUM3QixFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxPQUFPO0FBQUEsUUFDM0IsRUFBRSxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sT0FBTztBQUFBLFFBQzNCLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLE9BQU87QUFBQSxRQUMzQixFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxPQUFPO0FBQUEsUUFDM0IsRUFBRSxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sT0FBTztBQUFBLFFBQzNCLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLE9BQU87QUFBQSxRQUMzQixFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxPQUFPO0FBQUEsUUFDM0IsRUFBRSxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sTUFBTTtBQUFBLFFBQzFCLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLE9BQU87QUFBQSxRQUMzQixFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxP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QUM5QjtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQUEsSUFFUSxrQkFBd0I7QUFDOUIsVUFBSSxPQUFPLE1BQU07QUFDZixlQUFPLEtBQUssUUFBUSxLQUFLLGNBQWM7QUFBQSxNQUN6QztBQUFBLElBQ0Y7QUFBQSxJQUVRLHVCQUE2QjtBQUNuQyxZQUFNLFNBQXFCO0FBQUEsUUFDekIsT0FBTyxLQUFLLGNBQWM7QUFBQSxRQUMxQixLQUFLLENBQUMsWUFBb0I7QUFDeEIsZ0JBQU0sUUFBUSxLQUFLLElBQUksR0FBRyxLQUFLLE1BQU0sVUFBVSxFQUFFLENBQUM7QUFDbEQsZ0JBQU0sS0FBSyxVQUFVO0FBQ3JCLG1CQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sS0FBSztBQUM5QixpQkFBSyxZQUFZLEVBQUU7QUFBQSxVQUNyQjtBQUNBLGVBQUssZ0JBQWdCO0FBQUEsUUFDdkI7QUFBQSxRQUNBLE9BQU8sTUFBTTtBQUNYLGVBQUssZ0JBQWdCO0FBQ3JCLGVBQUssa0JBQWtCO0FBQ3ZCLGVBQUssZ0JBQWdCO0FBQUEsUUFDdkI7QUFBQSxRQUNBLFFBQVEsTUFBTTtBQUNaLGNBQUksS0FBSyxXQUFXLGFBQWEsQ0FBQyxLQUFLLFlBQVksV0FBVyxHQUFHO0FBQy9ELGlCQUFLLGdCQUFnQjtBQUNyQixpQkFBSyxrQkFBa0I7QUFDdkIsaUJBQUssZ0JBQWdCO0FBQUEsVUFDdkI7QUFBQSxRQUNGO0FBQUEsUUFDQSxNQUFNLE1BQU0sS0FBSyxTQUFTO0FBQUEsUUFDMUIsS0FBSyxNQUFNO0FBQ1QsY0FBSSxDQUFDLEtBQUssY0FBZSxNQUFLLFVBQVU7QUFBQSxRQUMxQztBQUFBLFFBQ0EsT0FBTyxNQUFNLEtBQUssU0FBUztBQUFBLFFBQzNCLFdBQVcsQ0FBQyxVQUFrQixLQUFLLFVBQVUsT0FBTyxLQUFLO0FBQUEsUUFDekQsV0FBVyxDQUFDLFFBQWdCLFVBQW1CLEtBQUssZ0JBQWdCLFFBQVEsS0FBSztBQUFBLFFBQ2pGLFdBQVcsTUFBTSxLQUFLLFVBQVU7QUFBQSxNQUNsQztBQUNBLGFBQU8sT0FBTztBQUFBLElBQ2hCO0FBQUEsRUFDRjtBQUVBLFdBQVMsaUJBQWlCLG9CQUFvQixNQUFNO0FBQ2xELFVBQU0sV0FBVyxNQUFNO0FBQ3JCLFVBQUksYUFBYTtBQUFBLElBQ25CO0FBQ0EsUUFBSSxTQUFTLFNBQVMsU0FBUyxNQUFNLE9BQU87QUFDMUMsZUFBUyxNQUFNLE1BQU0sS0FBSyxVQUFVLFFBQVE7QUFBQSxJQUM5QyxPQUFPO0FBQ0wsZUFBUztBQUFBLElBQ1g7QUFBQSxFQUNGLENBQUM7IiwKICAibmFtZXMiOiBbImltcG9ydF9waGFzZXIiLCAiUGhhc2VyIiwgIlBoYXNlciJdCn0K
